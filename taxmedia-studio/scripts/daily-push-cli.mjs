#!/usr/bin/env node
/**
 * 财税媒工坊 · 每日电商财税热点自动抓取与推送 CLI
 * 适配 GitHub Actions 定时任务（每天北京时间 08:30 / UTC 00:30）及本地 crontab
 *
 * 用法：
 *   node scripts/daily-push-cli.mjs
 *   node scripts/daily-push-cli.mjs --dry-run --top=8 --min-score=20
 *   node scripts/daily-push-cli.mjs --dry-run --offline
 */

import { loadDotEnv, getBeijingDateParts } from '../src/utils/env.mjs';
import { TaxMediaDB } from '../src/db/database.mjs';
import { refreshRadarFeeds } from '../src/services/rss.mjs';
import { dispatchDailyPush, selectDiverseTopItems } from '../src/services/push.mjs';

loadDotEnv();

function parseArgs(argv) {
  const args = {
    dryRun: process.env.DRY_RUN === 'true' || process.env.DRY_RUN === '1',
    offline: false,
    top: Number(process.env.DAILY_TOP_N || 8),
    minScore: Number(process.env.MIN_SCORE || 20),
    channels: null,
  };

  for (const token of argv) {
    if (token === '--dry-run') args.dryRun = true;
    else if (token === '--offline') args.offline = true;
    else if (token.startsWith('--top=')) args.top = Number(token.slice(6)) || 8;
    else if (token.startsWith('--min-score=')) args.minScore = Number(token.slice(12)) || 0;
    else if (token.startsWith('--channels=')) {
      args.channels = token
        .slice(11)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const bj = getBeijingDateParts();
  console.log(`[TaxMedia Daily Push] 启动时间: ${bj.dateTimeStr} (北京时间)`);
  console.log(
    `[TaxMedia Daily Push] 参数: dryRun=${args.dryRun}, offline=${args.offline}, top=${args.top}, minScore=${args.minScore}`
  );

  const db = new TaxMediaDB();

  try {
    const refreshRes = await refreshRadarFeeds(db, {
      offline: args.offline,
      includeFallback: true,
    });
    for (const s of refreshRes.sources || []) {
      console.log(`[TaxMedia RSS] ${s.name}: ${s.status}`);
    }
    console.log(
      `[TaxMedia Daily Push] 情报抓取完成: 实时条数=${refreshRes.fetchedLiveCount}, 高相关=${refreshRes.highValueLiveCount}, 保底补齐=${refreshRes.fallbackUsed}`
    );

    const candidates = db.listRadarItems({
      limit: Math.max(args.top * 5, 40),
      minScore: args.minScore,
    });
    const items = selectDiverseTopItems(candidates, { top: args.top, maxPerDomain: 3 });

    items.forEach((it, idx) => {
      console.log(
        `[TaxMedia Pick #${idx + 1}] (${it.is_fallback ? '官文保底' : '实时新闻'} | ${it.score}分 | ${it.source}) ${it.title} -> ${it.url}`
      );
    });

    if (items.length === 0) {
      console.log('[TaxMedia Daily Push] 未筛选到满足分数阈值的热点条目，跳过推送。');
      return;
    }

    const dbSettings = db.getAllSettings();
    const effectiveSettings = {
      ...dbSettings,
      brand_name: process.env.BRAND_NAME || dbSettings.brand_name || '电商通开票SaaS',
      wecom_webhook: process.env.WECOM_WEBHOOK || dbSettings.wecom_webhook || '',
      dingtalk_webhook: process.env.DINGTALK_WEBHOOK || dbSettings.dingtalk_webhook || '',
      dingtalk_secret: process.env.DINGTALK_SECRET || dbSettings.dingtalk_secret || '',
      feishu_webhook: process.env.FEISHU_WEBHOOK || dbSettings.feishu_webhook || '',
      feishu_secret: process.env.FEISHU_SECRET || dbSettings.feishu_secret || '',
      serverchan_key: process.env.SERVERCHAN_KEY || dbSettings.serverchan_key || '',
    };

    // 自动探测已配置的推送渠道（默认优先企业微信）
    let channels = args.channels;
    if (!channels || channels.length === 0) {
      channels = [];
      if (effectiveSettings.wecom_webhook) channels.push('wecom');
      if (effectiveSettings.dingtalk_webhook) channels.push('dingtalk');
      if (effectiveSettings.feishu_webhook) channels.push('feishu');
      if (effectiveSettings.serverchan_key) channels.push('serverchan');
      if (channels.length === 0) {
        if (args.dryRun) {
          channels = ['wecom'];
        } else {
          console.error(
            '[TaxMedia Daily Push] 错误：未检测到任何已配置的推送 Webhook（请在 GitHub Secrets 中配置 WECOM_WEBHOOK，或使用 --dry-run 预览）。'
          );
          process.exitCode = 1;
          return;
        }
      }
    }

    const pushRes = await dispatchDailyPush({
      db,
      items,
      channels,
      settings: effectiveSettings,
      dryRun: args.dryRun,
      brandName: effectiveSettings.brand_name,
    });

    console.log(
      `[TaxMedia Daily Push] 企微安全分片统计: 共 ${pushRes.wecomChunks.length} 片 — [${pushRes.wecomChunks
        .map((c) => `第${c.index}片:${c.bytes}B`)
        .join(', ')}]`
    );

    let hasFailure = false;
    for (const r of pushRes.results) {
      const statusTag = r.ok ? '成功' : '失败';
      console.log(
        `[TaxMedia Daily Push] 渠道=${r.channel} 状态=${statusTag} 分片数=${r.chunkCount || 1} 总字节=${r.totalBytes || 0}`
      );
      if (!r.ok) {
        hasFailure = true;
        console.error(`  详情: ${JSON.stringify(r.responses || r.response || r.error)}`);
      }
    }

    if (args.dryRun) {
      console.log('\n========== 企业微信 Markdown 预览（第 1 片） ==========\n');
      console.log(pushRes.wecomChunks[0]?.content || '');
      console.log('\n======================================================\n');
    }

    if (hasFailure) {
      process.exitCode = 1;
    }
  } finally {
    db.close();
  }
}

main().catch((err) => {
  console.error('[TaxMedia Daily Push] 未捕获异常:', err);
  process.exit(1);
});
