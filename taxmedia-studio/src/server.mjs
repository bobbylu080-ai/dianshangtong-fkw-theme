import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadDotEnv, PROJECT_ROOT, getBeijingDateParts } from './utils/env.mjs';
import { TaxMediaDB } from './db/database.mjs';
import { buildCuratedFallbackItems } from './data/seeds.mjs';
import { scoreRadarItem } from './services/scorer.mjs';
import { refreshRadarFeeds } from './services/rss.mjs';
import {
  dispatchDailyPush,
  formatWeComDailyMarkdown,
  splitWeComMarkdownByBytes,
  utf8ByteLength,
  WECOM_MAX_BYTES,
} from './services/push.mjs';
import {
  generateFivePlatforms,
  renderWechatInlineHtml,
  WECHAT_THEMES,
} from './services/generator.mjs';
import { auditContent, cleanContent } from './services/compliance.mjs';
import { getPublicProviderList, resolveLlmConfig, testLlmConnection } from './services/llm.mjs';
import { fetchArticleByUrl } from './services/urlFetcher.mjs';
import { rewriteArticle, REWRITE_MODES } from './services/rewriter.mjs';
import { analyzeOriginality } from './services/ngram.mjs';

loadDotEnv();

const __filename = fileURLToPath(import.meta.url);
const PUBLIC_DIR = path.join(PROJECT_ROOT, 'public');
const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2MB

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

const SECRET_KEYS = [
  'llm_api_key',
  'wecom_webhook',
  'dingtalk_webhook',
  'dingtalk_secret',
  'feishu_webhook',
  'feishu_secret',
  'serverchan_key',
];

function maskSecret(val = '') {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 10) return '****';
  return `${s.slice(0, 6)}••••${s.slice(-4)}`;
}

function buildPublicSettingsView(rawSettings) {
  const masked = { ...rawSettings };
  const configured = {};
  for (const k of SECRET_KEYS) {
    configured[k] = Boolean(rawSettings[k] && rawSettings[k].trim());
    masked[k] = maskSecret(rawSettings[k]);
  }
  return { settings: masked, configured };
}

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function readJsonBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) {
      throw Object.assign(new Error('请求体超过 2MB 限制'), { statusCode: 413 });
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw Object.assign(new Error('无效的 JSON 请求体'), { statusCode: 400 });
  }
}

function serveStatic(req, res, pathname) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const fullPath = path.resolve(PUBLIC_DIR, `.${safePath}`);
  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  let target = fullPath;
  if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    // SPA 回退
    target = path.join(PUBLIC_DIR, 'index.html');
  }

  const ext = path.extname(target).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const content = fs.readFileSync(target);
  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
  });
  res.end(content);
}

/**
 * 首次启动若数据库暂无热点记录，自动灌入已评分的内置电商财税情报，保证开箱即用
 */
function ensureInitialRadarData(db) {
  const existing = db.listRadarItems({ limit: 1 });
  if (existing.length > 0) return;
  const nowIso = new Date().toISOString();
  const seeds = buildCuratedFallbackItems(new Date()).map((item) =>
    scoreRadarItem({ ...item, is_fallback: true })
  );
  for (const item of seeds) {
    db.upsertRadarItem({ ...item, fetched_at: nowIso });
  }
}

export function createAppServer({ dbPath } = {}) {
  const db = new TaxMediaDB(dbPath);
  ensureInitialRadarData(db);

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;
    const method = (req.method || 'GET').toUpperCase();

    // 基础 CORS（便于本地开发调试）
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      // ---------- 系统健康与引导 ----------
      if (method === 'GET' && pathname === '/api/health') {
        const settings = db.getAllSettings();
        const llm = resolveLlmConfig(settings);
        return sendJson(res, 200, {
          ok: true,
          service: '电商通开票 · TaxMedia Studio',
          nodeVersion: process.version,
          beijingTime: getBeijingDateParts().dateTimeStr,
          activeEngine: {
            provider: llm.provider,
            providerName: llm.providerName,
            model: llm.model,
            isRemote: llm.isRemote,
          },
          stats: db.getDashboardStats(),
        });
      }

      if (method === 'GET' && pathname === '/api/bootstrap') {
        const rawSettings = db.getAllSettings();
        const llm = resolveLlmConfig(rawSettings);
        const { settings, configured } = buildPublicSettingsView(rawSettings);
        return sendJson(res, 200, {
          ok: true,
          brandName: rawSettings.brand_name || '电商通开票',
          activeEngine: {
            provider: llm.provider,
            providerName: llm.providerName,
            model: llm.model,
            isRemote: llm.isRemote,
          },
          providers: getPublicProviderList(),
          rewriteModes: Object.values(REWRITE_MODES),
          wechatThemes: Object.values(WECHAT_THEMES),
          wecomMaxBytes: WECOM_MAX_BYTES,
          settings,
          configured,
          stats: db.getDashboardStats(),
        });
      }

      // ---------- 模块一：热点雷达与多渠道推送 ----------
      if (method === 'GET' && pathname === '/api/radar/items') {
        const minScore = Number(reqUrl.searchParams.get('minScore') || 0);
        const limit = Number(reqUrl.searchParams.get('limit') || 50);
        const category = reqUrl.searchParams.get('category') || '';
        const search = reqUrl.searchParams.get('search') || '';
        const items = db.listRadarItems({ minScore, limit, category, search });
        return sendJson(res, 200, { ok: true, items, total: items.length });
      }

      if (method === 'POST' && pathname === '/api/radar/refresh') {
        const body = await readJsonBody(req);
        const result = await refreshRadarFeeds(db, {
          offline: Boolean(body.offline),
          includeFallback: body.includeFallback !== false,
        });
        return sendJson(res, 200, { ok: true, ...result });
      }

      if (method === 'GET' && pathname === '/api/radar/sources') {
        return sendJson(res, 200, { ok: true, sources: db.listRssSources() });
      }

      if (method === 'POST' && pathname === '/api/radar/sources') {
        const body = await readJsonBody(req);
        if (!body.name || !body.url) {
          return sendJson(res, 400, { ok: false, error: '订阅源名称与 URL 不能为空' });
        }
        const source = db.addRssSource({
          name: body.name,
          url: body.url,
          category: body.category || '财税动态',
          enabled: body.enabled !== false,
        });
        return sendJson(res, 201, { ok: true, source });
      }

      const sourceMatch = pathname.match(/^\/api\/radar\/sources\/(\d+)$/);
      if (sourceMatch) {
        const id = Number(sourceMatch[1]);
        if (method === 'PATCH') {
          const body = await readJsonBody(req);
          const updated = db.updateRssSource(id, body);
          if (!updated) return sendJson(res, 404, { ok: false, error: '未找到该订阅源' });
          return sendJson(res, 200, { ok: true, source: updated });
        }
        if (method === 'DELETE') {
          const deleted = db.deleteRssSource(id);
          return sendJson(res, deleted ? 200 : 404, { ok: deleted });
        }
      }

      if (method === 'POST' && pathname === '/api/radar/preview-push') {
        const body = await readJsonBody(req);
        const settings = db.getAllSettings();
        const items = resolvePushItems(db, body);
        const markdown = formatWeComDailyMarkdown(items, {
          brandName: body.brandName || settings.brand_name || '电商通开票',
        });
        const maxBytes = Number(body.maxBytes) || WECOM_MAX_BYTES;
        const chunks = splitWeComMarkdownByBytes(markdown, maxBytes).map((c, idx) => ({
          index: idx + 1,
          bytes: utf8ByteLength(c),
          chars: c.length,
          content: c,
        }));
        return sendJson(res, 200, {
          ok: true,
          itemCount: items.length,
          maxBytes,
          totalBytes: utf8ByteLength(markdown),
          chunkCount: chunks.length,
          markdown,
          chunks,
        });
      }

      if (method === 'POST' && pathname === '/api/radar/push') {
        const body = await readJsonBody(req);
        const settings = db.getAllSettings();
        const items = resolvePushItems(db, body);
        if (items.length === 0) {
          return sendJson(res, 400, { ok: false, error: '没有可推送的热点条目' });
        }
        const channels =
          Array.isArray(body.channels) && body.channels.length ? body.channels : ['wecom'];
        const mergedSettings = {
          ...settings,
          ...(body.wecomWebhook ? { wecom_webhook: body.wecomWebhook } : {}),
          ...(body.dingtalkWebhook ? { dingtalk_webhook: body.dingtalkWebhook } : {}),
          ...(body.dingtalkSecret ? { dingtalk_secret: body.dingtalkSecret } : {}),
          ...(body.feishuWebhook ? { feishu_webhook: body.feishuWebhook } : {}),
          ...(body.feishuSecret ? { feishu_secret: body.feishuSecret } : {}),
          ...(body.serverchanKey ? { serverchan_key: body.serverchanKey } : {}),
        };

        const pushRes = await dispatchDailyPush({
          db,
          items,
          channels,
          settings: mergedSettings,
          dryRun: Boolean(body.dryRun),
          brandName: body.brandName || mergedSettings.brand_name,
        });

        const allOk = pushRes.results.every((r) => r.ok);
        return sendJson(res, allOk ? 200 : 207, { ok: allOk, ...pushRes });
      }

      if (method === 'GET' && pathname === '/api/radar/push-logs') {
        const limit = Number(reqUrl.searchParams.get('limit') || 30);
        return sendJson(res, 200, { ok: true, logs: db.listPushLogs(limit) });
      }

      // ---------- 模块二：五平台图文与卡片工坊 ----------
      if (method === 'POST' && pathname === '/api/studio/generate') {
        const body = await readJsonBody(req);
        const title = String(body.title || '').trim();
        if (!title) {
          return sendJson(res, 400, { ok: false, error: '请先输入选题标题或核心主题' });
        }
        const settings = db.getAllSettings();
        const brandName = body.brandName || settings.brand_name || '电商通开票';
        const audience = body.audience || '电商老板与财务主管';
        const tone = body.tone || '专业实战';
        const wechatTheme = body.wechatTheme || 'warm';
        const variation = Number(body.variation || 0);

        const result = await generateFivePlatforms({
          title,
          outline: body.outline || '',
          audience,
          tone,
          brandName,
          wechatTheme,
          variation,
          settings,
          llmOverride: body.llmOverride || {},
        });

        const saved = db.saveStudioProject({
          title,
          outline: body.outline || '',
          audience,
          tone,
          brandName,
          provider: result.provider,
          model: result.model,
          payload: result.platforms,
          audit: result.audits,
        });

        return sendJson(res, 200, {
          ok: true,
          projectId: saved.id,
          ...result,
        });
      }

      if (method === 'POST' && pathname === '/api/studio/render-wechat') {
        const body = await readJsonBody(req);
        if (!body.wechatDoc) {
          return sendJson(res, 400, { ok: false, error: '缺少公众号文档结构 wechatDoc' });
        }
        const theme = body.theme || 'warm';
        const html = renderWechatInlineHtml(body.wechatDoc, theme);
        return sendJson(res, 200, { ok: true, theme, html });
      }

      if (method === 'GET' && pathname === '/api/studio/projects') {
        const limit = Number(reqUrl.searchParams.get('limit') || 20);
        return sendJson(res, 200, { ok: true, projects: db.listStudioProjects(limit) });
      }

      const projMatch = pathname.match(/^\/api\/studio\/projects\/(\d+)$/);
      if (projMatch) {
        const id = Number(projMatch[1]);
        if (method === 'GET') {
          const project = db.getStudioProjectById(id);
          if (!project) return sendJson(res, 404, { ok: false, error: '未找到该项目' });
          return sendJson(res, 200, { ok: true, project });
        }
        if (method === 'DELETE') {
          const ok = db.deleteStudioProject(id);
          return sendJson(res, ok ? 200 : 404, { ok });
        }
      }

      // ---------- 违禁词 / AI 味体检与一键清理 ----------
      if (method === 'POST' && pathname === '/api/compliance/audit') {
        const body = await readJsonBody(req);
        const audit = auditContent(body.text || '', { platform: body.platform || 'all' });
        return sendJson(res, 200, { ok: true, audit });
      }

      if (method === 'POST' && pathname === '/api/compliance/clean') {
        const body = await readJsonBody(req);
        const result = cleanContent(body.text || '', {
          platform: body.platform || 'all',
          cleanCompliance: body.cleanCompliance !== false,
          cleanAiFlavor: body.cleanAiFlavor !== false,
          stripUrls: Boolean(body.stripUrls),
        });
        return sendJson(res, 200, { ok: true, ...result });
      }

      // ---------- 模块三：一键洗稿重构工作台 ----------
      if (method === 'POST' && pathname === '/api/rewrite/fetch-url') {
        const body = await readJsonBody(req);
        const article = await fetchArticleByUrl(body.url);
        return sendJson(res, 200, { ok: true, article });
      }

      if (method === 'POST' && pathname === '/api/rewrite/run') {
        const body = await readJsonBody(req);
        const originalText = String(body.originalText || '').trim();
        if (originalText.length < 20) {
          return sendJson(res, 400, { ok: false, error: '请先输入或抓取至少 20 字的原文内容' });
        }
        const settings = db.getAllSettings();
        const result = await rewriteArticle({
          originalText,
          sourceTitle: body.sourceTitle || '',
          sourceUrl: body.sourceUrl || '',
          mode: body.mode || 'deep_original',
          brandName: body.brandName || settings.brand_name || '电商通开票',
          variation: Number(body.variation || 0),
          settings,
          llmOverride: body.llmOverride || {},
        });

        const saved = db.saveRewriteRecord({
          sourceUrl: body.sourceUrl || '',
          sourceTitle: body.sourceTitle || result.suggestedTitle,
          originalText,
          mode: result.mode,
          rewrittenText: result.rewrittenText,
          originalityRate: result.ngram.originalityRate,
          overlapRate: result.ngram.overlapRate,
          ngramStats: result.ngram,
          provider: result.provider,
        });

        return sendJson(res, 200, {
          ok: true,
          recordId: saved.id,
          ...result,
        });
      }

      if (method === 'POST' && pathname === '/api/rewrite/analyze-ngram') {
        const body = await readJsonBody(req);
        const ngram = analyzeOriginality(body.originalText || '', body.rewrittenText || '', {
          n: Number(body.n) || 4,
        });
        const compliance = auditContent(body.rewrittenText || '', { platform: 'all' });
        return sendJson(res, 200, { ok: true, ngram, compliance });
      }

      if (method === 'GET' && pathname === '/api/rewrite/history') {
        const limit = Number(reqUrl.searchParams.get('limit') || 20);
        return sendJson(res, 200, { ok: true, history: db.listRewriteHistory(limit) });
      }

      const rewMatch = pathname.match(/^\/api\/rewrite\/history\/(\d+)$/);
      if (rewMatch && method === 'GET') {
        const record = db.getRewriteById(Number(rewMatch[1]));
        if (!record) return sendJson(res, 404, { ok: false, error: '未找到洗稿记录' });
        return sendJson(res, 200, { ok: true, record });
      }

      // ---------- 系统设置 ----------
      if (method === 'GET' && pathname === '/api/settings') {
        const raw = db.getAllSettings();
        const llm = resolveLlmConfig(raw);
        return sendJson(res, 200, {
          ok: true,
          ...buildPublicSettingsView(raw),
          activeEngine: {
            provider: llm.provider,
            providerName: llm.providerName,
            model: llm.model,
            isRemote: llm.isRemote,
          },
        });
      }

      if (method === 'PUT' && pathname === '/api/settings') {
        const body = await readJsonBody(req);
        const allowedKeys = [
          'brand_name',
          'llm_provider',
          'llm_api_key',
          'llm_base_url',
          'llm_model',
          'wecom_webhook',
          'dingtalk_webhook',
          'dingtalk_secret',
          'feishu_webhook',
          'feishu_secret',
          'serverchan_key',
          'daily_top_n',
          'min_score',
        ];
        const toSave = {};
        for (const k of allowedKeys) {
          if (body[k] === undefined) continue;
          const v = String(body[k]);
          // 如果前端回传的是脱敏占位值，则跳过保持原密钥不变；空串表示显式清空
          if (SECRET_KEYS.includes(k) && v.includes('••••')) continue;
          toSave[k] = v.trim();
        }
        const updated = db.setSettings(toSave);
        const llm = resolveLlmConfig(updated);
        return sendJson(res, 200, {
          ok: true,
          ...buildPublicSettingsView(updated),
          activeEngine: {
            provider: llm.provider,
            providerName: llm.providerName,
            model: llm.model,
            isRemote: llm.isRemote,
          },
        });
      }

      if (method === 'POST' && pathname === '/api/settings/test-llm') {
        const body = await readJsonBody(req);
        const rawSettings = db.getAllSettings();
        const override = {};
        if (body.provider !== undefined) override.provider = String(body.provider).trim();
        if (body.baseUrl !== undefined) override.baseUrl = String(body.baseUrl).trim();
        if (body.model !== undefined) override.model = String(body.model).trim();
        if (body.apiKey !== undefined) {
          const rawKey = String(body.apiKey).trim();
          if (rawKey && !rawKey.includes('••••')) {
            override.apiKey = rawKey;
          }
        }
        const config = resolveLlmConfig(rawSettings, override);
        if (config.requestedProvider !== 'local' && !config.isRemote) {
          return sendJson(res, 200, {
            ok: false,
            provider: config.requestedProvider,
            model: config.model,
            error: '请先填写 API Key、Base URL 与模型名称后再测试连通性（未填 Key 将自动回退内置引擎）',
          });
        }
        const result = await testLlmConnection(config);
        return sendJson(res, 200, result);
      }

      // 静态前端资源
      if (method === 'GET' && !pathname.startsWith('/api/')) {
        return serveStatic(req, res, pathname);
      }

      return sendJson(res, 404, { ok: false, error: `接口不存在: ${method} ${pathname}` });
    } catch (err) {
      const code = err?.statusCode || 500;
      return sendJson(res, code, {
        ok: false,
        error: err?.message || '服务器内部错误',
      });
    }
  });

  server.on('close', () => {
    try {
      db.close();
    } catch {
      // ignore double close
    }
  });

  return { server, db };
}

function resolvePushItems(db, body = {}) {
  if (Array.isArray(body.itemIds) && body.itemIds.length > 0) {
    return body.itemIds.map((id) => db.getRadarItemById(Number(id))).filter(Boolean);
  }
  const settings = db.getAllSettings();
  const limit = Number(body.top || settings.daily_top_n || 8);
  const minScore = Number(body.minScore ?? settings.min_score ?? 20);
  return db.listRadarItems({ limit, minScore });
}

// 仅当直接运行 src/server.mjs 时启动监听
const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const PORT = Number(process.env.PORT || 3860);
  const HOST = process.env.HOST || '0.0.0.0';
  const { server } = createAppServer();

  server.listen(PORT, HOST, () => {
    console.log(`\n┌──────────────────────────────────────────────────────────────┐`);
    console.log(`│  电商通开票 · TaxMedia Studio 已启动（零外部依赖 · Node 22） │`);
    console.log(`│  访问地址: http://localhost:${String(PORT).padEnd(33)}│`);
    console.log(`└──────────────────────────────────────────────────────────────┘\n`);
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
