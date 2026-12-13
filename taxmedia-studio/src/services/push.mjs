import crypto from 'node:crypto';
import { getBeijingDateParts } from '../utils/env.mjs';

/**
 * 多渠道财税热点每日推送服务
 * 1. 企业微信群机器人（专属 Markdown 高亮 + 严格 4096 字节 UTF-8 自动安全分片，杜绝 errcode 40058）
 * 2. 钉钉群机器人（HMAC-SHA256 加签）
 * 3. 飞书群机器人（支持签名校验）
 * 4. Server酱（Turbo / SC3）
 */

export const WECOM_MAX_BYTES = 4096;

/**
 * 计算 UTF-8 真实字节长度（中文 3 字节、Emoji 4 字节）
 */
export function utf8ByteLength(str = '') {
  return Buffer.byteLength(String(str), 'utf8');
}

/**
 * 按最大 UTF-8 字节数安全切分单行文本（绝不截断多字节中文/Emoji，也不拆散 <font> 标签）
 */
function sliceLineByUtf8Bytes(line, maxBytes) {
  if (utf8ByteLength(line) <= maxBytes) return [line];

  // 若包含 <font ...>...</font> 内联标签，优先按完整标签原子拆分，避免留下残缺标签
  const tokens = line.match(/<font\s+color="[^"]+">[\s\S]*?<\/font>|[^<]+|</g) || [line];
  const segments = [];
  let current = '';

  const flush = () => {
    if (current) {
      segments.push(current);
      current = '';
    }
  };

  for (const token of tokens) {
    const tokenBytes = utf8ByteLength(token);
    if (utf8ByteLength(current) + tokenBytes <= maxBytes) {
      current += token;
      continue;
    }

    if (current) flush();

    if (tokenBytes <= maxBytes) {
      current = token;
      continue;
    }

    // 单个 token 仍超过 maxBytes：若是 <font> 包装，则剥壳对内部按句/码点安全切片后重包
    const fontMatch = token.match(/^(<font\s+color="[^"]+">)([\s\S]*?)(<\/font>)$/);
    const prefix = fontMatch ? fontMatch[1] : '';
    const inner = fontMatch ? fontMatch[2] : token;
    const suffix = fontMatch ? fontMatch[3] : '';
    const wrapperBytes = utf8ByteLength(prefix) + utf8ByteLength(suffix);
    const innerBudget = Math.max(16, maxBytes - wrapperBytes);

    let piece = '';
    for (const ch of inner) {
      if (utf8ByteLength(piece + ch) > innerBudget) {
        if (piece) segments.push(`${prefix}${piece}${suffix}`);
        piece = ch;
      } else {
        piece += ch;
      }
    }
    if (piece) {
      current = `${prefix}${piece}${suffix}`;
    }
  }

  flush();
  return segments;
}

/**
 * 每日推送多样性精选算法：
 * 保证每家来源网站/域名最多入选 maxPerDomain 条（默认 3 条），避免单一税务官文列表霸榜而挤掉当日新浪/东财/华尔街见闻实时快讯
 */
export function selectDiverseTopItems(candidates = [], { top = 8, maxPerDomain = 3 } = {}) {
  const picked = [];
  const overflow = [];
  const hostCounts = new Map();

  for (const item of candidates) {
    let hostKey = item.source || 'unknown';
    try {
      const h = new URL(item.url).hostname.toLowerCase();
      // 合并 chinatax.gov.cn 子域为同一官文类别配额，确保同时留足席位给当日财经快讯
      hostKey = h.endsWith('chinatax.gov.cn') ? 'chinatax.gov.cn' : h;
    } catch {
      // keep fallback key
    }

    const cnt = hostCounts.get(hostKey) || 0;
    if (cnt < maxPerDomain) {
      picked.push(item);
      hostCounts.set(hostKey, cnt + 1);
      if (picked.length >= top) break;
    } else {
      overflow.push(item);
    }
  }

  for (const item of overflow) {
    if (picked.length >= top) break;
    picked.push(item);
  }
  return picked;
}

/**
 * 将企业微信 Markdown 文本按 UTF-8 字节上限（默认 4096 字节）自动安全分片
 * - 优先按段落/条目边界（\n\n）切分，其次按换行符（\n）、标点、码点切分
 * - 自动为多片消息注入续报页眉/页脚，并严格保证每一片最终字节数 <= maxBytes（防 errcode 40058）
 */
export function splitWeComMarkdownByBytes(markdown, maxBytes = WECOM_MAX_BYTES) {
  const text = String(markdown || '').trim();
  if (!text) return [];
  if (utf8ByteLength(text) <= maxBytes) return [text];

  // 为可能添加的多片页眉/页脚预留安全字节预算（例如 "> 续报（第 10/10 条）\n\n" + "\n\n<font color=\"comment\">—— 续第 10/10 条 ——</font>" ≈ 110 字节）
  const HEADER_FOOTER_RESERVE = 128;
  const contentBudget = Math.max(256, maxBytes - HEADER_FOOTER_RESERVE);

  const paragraphs = text.split(/\n{2,}/);
  const rawChunks = [];
  let current = '';

  const pushCurrent = () => {
    if (current.trim()) {
      rawChunks.push(current.trim());
      current = '';
    }
  };

  for (const para of paragraphs) {
    const trimmedPara = para.trim();
    if (!trimmedPara) continue;

    const candidate = current ? `${current}\n\n${trimmedPara}` : trimmedPara;
    if (utf8ByteLength(candidate) <= contentBudget) {
      current = candidate;
      continue;
    }

    // 当前缓存先落盘
    pushCurrent();

    if (utf8ByteLength(trimmedPara) <= contentBudget) {
      current = trimmedPara;
      continue;
    }

    // 段落本身超限：按行拆分
    const lines = trimmedPara.split('\n');
    for (const line of lines) {
      const lineCandidate = current ? `${current}\n${line}` : line;
      if (utf8ByteLength(lineCandidate) <= contentBudget) {
        current = lineCandidate;
        continue;
      }

      pushCurrent();

      if (utf8ByteLength(line) <= contentBudget) {
        current = line;
      } else {
        // 单行超限：按句号/分号或码点安全切分
        const parts = sliceLineByUtf8Bytes(line, contentBudget);
        for (let i = 0; i < parts.length; i++) {
          if (i < parts.length - 1) {
            rawChunks.push(parts[i]);
          } else {
            current = parts[i];
          }
        }
      }
    }
  }

  pushCurrent();

  if (rawChunks.length <= 1) {
    return rawChunks;
  }

  const total = rawChunks.length;
  return rawChunks.map((chunk, idx) => {
    const partNo = idx + 1;
    const header =
      partNo === 1
        ? ''
        : `> **财税热点续报（第 ${partNo}/${total} 篇）**\n\n`;
    const footer =
      partNo < total
        ? `\n\n<font color="comment">—— 下接第 ${partNo + 1}/${total} 篇（自动4096B安全分片）——</font>`
        : `\n\n<font color="comment">—— 第 ${partNo}/${total} 篇 · 推送完毕 ——</font>`;

    const decorated = `${header}${chunk}${footer}`;
    // 二次兜底校验：确保装饰后绝对 <= maxBytes
    if (utf8ByteLength(decorated) <= maxBytes) {
      return decorated;
    }
    const tightBudget = maxBytes - utf8ByteLength(header) - utf8ByteLength(footer) - 8;
    const safeBody = sliceLineByUtf8Bytes(chunk, Math.max(64, tightBudget))[0];
    return `${header}${safeBody}${footer}`;
  });
}

/**
 * 构造企业微信群机器人专属 Markdown 日报（带 info/warning/comment 色彩高亮）
 */
export function formatWeComDailyMarkdown(
  items = [],
  { brandName = '电商通开票SaaS', dateStr } = {}
) {
  const bj = getBeijingDateParts();
  const day = dateStr || bj.dateStr;

  if (!items.length) {
    return [
      `## 📊 每日电商财税热点雷达（${day}）`,
      `<font color="comment">暂无达到评分阈值的新增财税情报，请检查 RSS 源或降低筛选分数。</font>`,
    ].join('\n\n');
  }

  const highRiskCount = items.filter((i) => i.score >= 55).length;
  const header = [
    `## 📊 每日电商财税热点与开票SaaS选题雷达（${day}）`,
    `> 共精选 **${items.length}** 条高相关动态，其中 <font color="warning">${highRiskCount} 条高优先级预警</font>｜服务品牌：<font color="info">${brandName}</font>`,
  ].join('\n');

  const bodyBlocks = items.map((item, idx) => {
    const scoreColor = item.score >= 55 ? 'warning' : 'info';
    const tags = (item.matched_keywords || []).slice(0, 5).join(' / ') || '财税合规';
    const cleanTitle = (item.title || '').replace(/[\r\n]+/g, ' ').trim();
    const safeUrl = item.url || 'https://fgk.chinatax.gov.cn/';
    const sourceLabel = (item.source || '行业动态').replace(/[\r\n]+/g, ' ').trim();
    const summarySnippet = (item.summary || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 110);

    return [
      `**${idx + 1}. [${cleanTitle}](${safeUrl})**`,
      `> 相关性：<font color="${scoreColor}">${item.score}分</font>｜分类：\`${item.topic_category || '行业动态'}\`｜来源：<font color="comment">${sourceLabel}</font>`,
      `<font color="comment">关键词：${tags}</font>`,
      summarySnippet ? `<font color="comment">摘要：${summarySnippet}${item.summary?.length > 110 ? '…' : ''}</font>` : '',
      `<font color="info">${item.saas_angle || '【SaaS切入】结合数电票自动开具与合规降本视角产出内容。'}</font>`,
    ]
      .filter(Boolean)
      .join('\n');
  });

  const footer = `<font color="comment">推送时间：${bj.dateTimeStr} (北京时间) · 由「财税媒工坊 TaxMedia Studio」自动生成，已启用 4096 字节 UTF-8 安全分片保护。</font>`;

  return [header, ...bodyBlocks, footer].join('\n\n');
}

/**
 * 构造通用纯 Markdown（适配钉钉、飞书、Server酱）
 */
export function formatPlainDailyMarkdown(
  items = [],
  { brandName = '电商通开票SaaS', dateStr } = {}
) {
  const bj = getBeijingDateParts();
  const day = dateStr || bj.dateStr;
  const lines = [
    `### 每日电商财税热点与开票SaaS选题雷达（${day}）`,
    `> 共精选 **${items.length}** 条高相关动态 · ${brandName}`,
    '',
  ];

  items.forEach((item, idx) => {
    const tags = (item.matched_keywords || []).slice(0, 5).join(' / ') || '财税合规';
    lines.push(`**${idx + 1}. [${item.title}](${item.url || 'https://www.chinatax.gov.cn/'})**`);
    lines.push(`- 相关性：**${item.score}分**｜分类：${item.topic_category}｜关键词：${tags}`);
    lines.push(`- ${item.saas_angle}`);
    lines.push('');
  });

  lines.push(`*生成时间：${bj.dateTimeStr} (北京时间) · TaxMedia Studio*`);
  return lines.join('\n');
}

/**
 * 钉钉群机器人加签算法（HMAC-SHA256 + Base64 + URL Encode）
 */
export function signDingTalkUrl(webhookUrl, secret, timestamp = Date.now()) {
  if (!secret || !secret.trim()) return webhookUrl;
  const stringToSign = `${timestamp}\n${secret.trim()}`;
  const hmac = crypto.createHmac('sha256', secret.trim()).update(stringToSign, 'utf8').digest('base64');
  const sign = encodeURIComponent(hmac);
  const sep = webhookUrl.includes('?') ? '&' : '?';
  return `${webhookUrl}${sep}timestamp=${timestamp}&sign=${sign}`;
}

/**
 * 飞书群机器人加签算法
 */
export function signFeishuPayload(secret, timestampSec = Math.floor(Date.now() / 1000)) {
  if (!secret || !secret.trim()) return {};
  const stringToSign = `${timestampSec}\n${secret.trim()}`;
  const sign = crypto.createHmac('sha256', stringToSign).update('').digest('base64');
  return {
    timestamp: String(timestampSec),
    sign,
  };
}

/**
 * 推送到企业微信群机器人（自动 4096 字节分片）
 */
export async function pushToWeCom({
  webhook,
  markdown,
  dryRun = false,
  maxBytes = WECOM_MAX_BYTES,
  delayMs = 350,
  fetchImpl = fetch,
}) {
  const chunks = splitWeComMarkdownByBytes(markdown, maxBytes);
  const chunkMeta = chunks.map((content, idx) => ({
    index: idx + 1,
    bytes: utf8ByteLength(content),
    chars: content.length,
    preview: content.slice(0, 120),
    content,
  }));

  const totalBytes = chunkMeta.reduce((acc, c) => acc + c.bytes, 0);

  if (dryRun) {
    return {
      channel: 'wecom',
      ok: true,
      dryRun: true,
      chunkCount: chunks.length,
      totalBytes,
      maxChunkBytes: Math.max(0, ...chunkMeta.map((c) => c.bytes)),
      chunks: chunkMeta,
      responses: chunks.map((_, i) => ({ chunk: i + 1, simulated: true, errcode: 0, errmsg: 'dry-run ok' })),
    };
  }

  if (!webhook || !webhook.trim()) {
    return {
      channel: 'wecom',
      ok: false,
      dryRun: false,
      error: '未配置企业微信 Webhook (WECOM_WEBHOOK)',
      chunkCount: chunks.length,
      totalBytes,
      chunks: chunkMeta,
      responses: [],
    };
  }

  const responses = [];
  let allOk = true;

  for (let i = 0; i < chunks.length; i++) {
    const content = chunks[i];
    const body = {
      msgtype: 'markdown',
      markdown: { content },
    };

    try {
      const res = await fetchImpl(webhook.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(12000),
      });
      const data = await res.json().catch(() => ({ errcode: res.status, errmsg: res.statusText }));
      const ok = res.ok && (data.errcode === 0 || data.errcode === undefined);
      if (!ok) allOk = false;
      responses.push({
        chunk: i + 1,
        bytes: utf8ByteLength(content),
        httpStatus: res.status,
        ...data,
      });
    } catch (err) {
      allOk = false;
      responses.push({
        chunk: i + 1,
        bytes: utf8ByteLength(content),
        errcode: -1,
        errmsg: err?.message || String(err),
      });
    }

    if (i < chunks.length - 1 && delayMs > 0) {
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }

  return {
    channel: 'wecom',
    ok: allOk,
    dryRun: false,
    chunkCount: chunks.length,
    totalBytes,
    maxChunkBytes: Math.max(0, ...chunkMeta.map((c) => c.bytes)),
    chunks: chunkMeta,
    responses,
  };
}

/**
 * 推送到钉钉群机器人（支持加签）
 */
export async function pushToDingTalk({
  webhook,
  secret = '',
  title,
  markdown,
  dryRun = false,
  fetchImpl = fetch,
}) {
  const signedUrl = webhook ? signDingTalkUrl(webhook.trim(), secret) : '';
  const payload = {
    msgtype: 'markdown',
    markdown: {
      title: title || '每日电商财税热点雷达',
      text: markdown,
    },
  };
  const totalBytes = utf8ByteLength(markdown);

  if (dryRun) {
    return {
      channel: 'dingtalk',
      ok: true,
      dryRun: true,
      chunkCount: 1,
      totalBytes,
      signed: Boolean(secret && secret.trim()),
      payload,
    };
  }

  if (!webhook || !webhook.trim()) {
    return { channel: 'dingtalk', ok: false, error: '未配置钉钉 Webhook' };
  }

  try {
    const res = await fetchImpl(signedUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12000),
    });
    const data = await res.json().catch(() => ({ errcode: res.status, errmsg: res.statusText }));
    return {
      channel: 'dingtalk',
      ok: res.ok && data.errcode === 0,
      chunkCount: 1,
      totalBytes,
      response: data,
    };
  } catch (err) {
    return { channel: 'dingtalk', ok: false, error: err?.message || String(err) };
  }
}

/**
 * 推送到飞书群机器人（交互卡片 + 可选签名校验）
 */
export async function pushToFeishu({
  webhook,
  secret = '',
  title,
  markdown,
  dryRun = false,
  fetchImpl = fetch,
}) {
  const authFields = signFeishuPayload(secret);
  const payload = {
    ...authFields,
    msg_type: 'interactive',
    card: {
      header: {
        title: {
          tag: 'plain_text',
          content: title || '每日电商财税热点雷达',
        },
        template: 'blue',
      },
      elements: [
        {
          tag: 'markdown',
          content: markdown,
        },
      ],
    },
  };
  const totalBytes = utf8ByteLength(markdown);

  if (dryRun) {
    return {
      channel: 'feishu',
      ok: true,
      dryRun: true,
      chunkCount: 1,
      totalBytes,
      signed: Boolean(secret && secret.trim()),
      payload,
    };
  }

  if (!webhook || !webhook.trim()) {
    return { channel: 'feishu', ok: false, error: '未配置飞书 Webhook' };
  }

  try {
    const res = await fetchImpl(webhook.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12000),
    });
    const data = await res.json().catch(() => ({ code: res.status, msg: res.statusText }));
    const ok = res.ok && (data.code === 0 || data.StatusCode === 0);
    return {
      channel: 'feishu',
      ok,
      chunkCount: 1,
      totalBytes,
      response: data,
    };
  } catch (err) {
    return { channel: 'feishu', ok: false, error: err?.message || String(err) };
  }
}

/**
 * 推送到 Server酱（支持 Turbo SCT... 与 SC3）
 */
export async function pushToServerChan({
  sendKey,
  title,
  markdown,
  dryRun = false,
  fetchImpl = fetch,
}) {
  const totalBytes = utf8ByteLength(markdown);
  const key = (sendKey || '').trim();
  const endpoint = key.startsWith('http')
    ? key
    : `https://sctapi.ftqq.com/${encodeURIComponent(key)}.send`;

  const body = new URLSearchParams({
    title: (title || '每日电商财税热点雷达').slice(0, 32),
    desp: markdown,
  });

  if (dryRun) {
    return {
      channel: 'serverchan',
      ok: true,
      dryRun: true,
      chunkCount: 1,
      totalBytes,
      endpoint: key ? endpoint.replace(key, '***') : '(未配置SendKey)',
    };
  }

  if (!key) {
    return { channel: 'serverchan', ok: false, error: '未配置 Server酱 SendKey' };
  }

  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: AbortSignal.timeout(12000),
    });
    const data = await res.json().catch(() => ({ code: res.status }));
    return {
      channel: 'serverchan',
      ok: res.ok && (data.code === 0 || data.errno === 0),
      chunkCount: 1,
      totalBytes,
      response: data,
    };
  } catch (err) {
    return { channel: 'serverchan', ok: false, error: err?.message || String(err) };
  }
}

/**
 * 统一多渠道分发入口并记录推送日志到 SQLite
 */
export async function dispatchDailyPush({
  db,
  items,
  channels = ['wecom'],
  settings = {},
  dryRun = false,
  brandName,
}) {
  const bj = getBeijingDateParts();
  const brand = brandName || settings.brand_name || '电商通开票SaaS';
  const title = `每日电商财税热点雷达（${bj.dateStr}）`;

  const wecomMd = formatWeComDailyMarkdown(items, { brandName: brand, dateStr: bj.dateStr });
  const plainMd = formatPlainDailyMarkdown(items, { brandName: brand, dateStr: bj.dateStr });

  const results = [];
  for (const ch of channels) {
    let res;
    if (ch === 'wecom') {
      res = await pushToWeCom({
        webhook: settings.wecom_webhook || process.env.WECOM_WEBHOOK || '',
        markdown: wecomMd,
        dryRun,
      });
    } else if (ch === 'dingtalk') {
      res = await pushToDingTalk({
        webhook: settings.dingtalk_webhook || process.env.DINGTALK_WEBHOOK || '',
        secret: settings.dingtalk_secret || process.env.DINGTALK_SECRET || '',
        title,
        markdown: plainMd,
        dryRun,
      });
    } else if (ch === 'feishu') {
      res = await pushToFeishu({
        webhook: settings.feishu_webhook || process.env.FEISHU_WEBHOOK || '',
        secret: settings.feishu_secret || process.env.FEISHU_SECRET || '',
        title,
        markdown: plainMd,
        dryRun,
      });
    } else if (ch === 'serverchan') {
      res = await pushToServerChan({
        sendKey: settings.serverchan_key || process.env.SERVERCHAN_KEY || '',
        title,
        markdown: plainMd,
        dryRun,
      });
    } else {
      res = { channel: ch, ok: false, error: `不支持的推送渠道: ${ch}` };
    }

    results.push(res);

    if (db) {
      db.addPushLog({
        channel: ch,
        title,
        itemCount: items.length,
        chunkCount: res.chunkCount || 1,
        totalBytes: res.totalBytes || 0,
        dryRun,
        status: res.ok ? (dryRun ? 'dry_run' : 'ok') : 'failed',
        response: res,
      });
    }
  }

  if (db && !dryRun && results.some((r) => r.ok)) {
    db.markRadarItemsPushed(items.map((i) => i.id).filter(Boolean));
  }

  return {
    title,
    date: bj.dateStr,
    itemCount: items.length,
    wecomMarkdown: wecomMd,
    wecomChunks: splitWeComMarkdownByBytes(wecomMd).map((c, i) => ({
      index: i + 1,
      bytes: utf8ByteLength(c),
      content: c,
    })),
    results,
  };
}
