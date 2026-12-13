import crypto from 'node:crypto';
import { buildCuratedFallbackItems } from '../data/seeds.mjs';
import { scoreRadarItem } from './scorer.mjs';

/**
 * 零依赖纯 Node.js RSS 2.0 / Atom 解析与聚合抓取服务
 */

export function decodeHtmlEntities(str = '') {
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

export function stripHtmlTags(html = '') {
  return decodeHtmlEntities(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTagContent(block, tagNames) {
  for (const tag of tagNames) {
    const escaped = tag.replace(':', '\\:');
    const regex = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i');
    const match = block.match(regex);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return '';
}

function extractAtomLink(block) {
  const alternate = block.match(
    /<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["'][^>]*\/?>/i
  );
  if (alternate) return decodeHtmlEntities(alternate[1]).trim();

  const hrefFirst = block.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
  if (hrefFirst) return decodeHtmlEntities(hrefFirst[1]).trim();

  const tagLink = extractTagContent(block, ['link']);
  return stripHtmlTags(tagLink);
}

function normalizePublishedDate(rawDate) {
  if (!rawDate) return new Date().toISOString();
  const parsed = new Date(stripHtmlTags(rawDate));
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString();
  }
  return parsed.toISOString();
}

/**
 * 还原聚合新闻跳转链接为真实原文直达 URL（例如 Bing News RSS 的 apiclick.aspx?...&url=...）
 */
export function unwrapArticleUrl(rawUrl = '') {
  const cleaned = decodeHtmlEntities(String(rawUrl || '')).trim();
  if (!cleaned) return '';
  try {
    const parsed = new URL(cleaned);
    if (
      parsed.hostname.endsWith('bing.com') &&
      parsed.pathname.toLowerCase().includes('/news/apiclick')
    ) {
      const target = parsed.searchParams.get('url');
      if (target && /^https?:\/\//i.test(target)) {
        return target.trim();
      }
    }
    return cleaned;
  } catch {
    return cleaned;
  }
}

export function makeGuid(url, title) {
  const seed = (url && url.trim()) || title.trim();
  return crypto.createHash('sha256').update(seed).digest('hex').slice(0, 24);
}

/**
 * 解析 RSS 2.0 或 Atom XML 字符串为标准化条目列表
 */
export function parseFeedXml(xmlText = '', sourceName = 'RSS订阅源') {
  const xml = String(xmlText || '');
  const items = [];

  // RSS 2.0 <item>
  const rssMatches = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)];
  for (const m of rssMatches) {
    const block = m[1];
    const title = stripHtmlTags(extractTagContent(block, ['title']));
    const rawUrl = extractAtomLink(block);
    const url = unwrapArticleUrl(rawUrl);
    const publisher = stripHtmlTags(extractTagContent(block, ['News:Source', 'source']));
    const rawSummary = extractTagContent(block, [
      'description',
      'content:encoded',
      'summary',
    ]);
    const summary = stripHtmlTags(rawSummary).slice(0, 360);
    const pubRaw = extractTagContent(block, ['pubDate', 'dc:date', 'published', 'updated']);
    const guidRaw = stripHtmlTags(extractTagContent(block, ['guid']));

    if (!title || !url) continue;
    items.push({
      guid: makeGuid(url || guidRaw, title),
      title,
      url,
      source: publisher ? `${publisher}（实时新闻）` : sourceName,
      published_at: normalizePublishedDate(pubRaw),
      summary,
      is_fallback: false,
    });
  }

  // Atom <entry>（若未解析到 RSS item）
  if (items.length === 0) {
    const atomMatches = [...xml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi)];
    for (const m of atomMatches) {
      const block = m[1];
      const title = stripHtmlTags(extractTagContent(block, ['title']));
      const url = unwrapArticleUrl(extractAtomLink(block));
      const rawSummary = extractTagContent(block, ['summary', 'content']);
      const summary = stripHtmlTags(rawSummary).slice(0, 360);
      const pubRaw = extractTagContent(block, ['updated', 'published']);
      const idRaw = stripHtmlTags(extractTagContent(block, ['id']));

      if (!title || !url) continue;
      items.push({
        guid: makeGuid(url || idRaw, title),
        title,
        url,
        source: sourceName,
        published_at: normalizePublishedDate(pubRaw),
        summary,
        is_fallback: false,
      });
    }
  }

  return items;
}

/**
 * 抓取单个 RSS 源
 */
export async function fetchSingleFeed(source, { timeoutMs = 12000 } = {}) {
  try {
    const res = await fetch(source.url, {
      method: 'GET',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      return {
        ok: false,
        source: source.name,
        status: `HTTP ${res.status}`,
        items: [],
      };
    }

    const xml = await res.text();
    const items = parseFeedXml(xml, source.name);
    return {
      ok: true,
      source: source.name,
      status: `OK (${items.length} 条)`,
      items,
    };
  } catch (err) {
    return {
      ok: false,
      source: source.name,
      status: `失败: ${(err?.message || 'timeout').slice(0, 60)}`,
      items: [],
    };
  }
}

/**
 * 聚合抓取全部启用的 RSS 源，完成财税相关性打分并写入 SQLite
 * 当启用 includeFallback 或外网高相关条目不足时，自动补充内置电商财税热点情报库以保证业务连续性
 */
export async function refreshRadarFeeds(
  db,
  { offline = false, includeFallback = true, timeoutMs = 12000 } = {}
) {
  const sources = db.listRssSources().filter((s) => s.enabled);
  const fetchReport = [];
  const collected = [];

  if (!offline && sources.length > 0) {
    const results = await Promise.all(
      sources.map((src) => fetchSingleFeed(src, { timeoutMs }))
    );

    const nowIso = new Date().toISOString();
    for (let i = 0; i < sources.length; i++) {
      const src = sources[i];
      const res = results[i];
      db.updateRssSource(src.id, {
        last_fetched_at: nowIso,
        last_status: res.status,
      });
      fetchReport.push({
        id: src.id,
        name: src.name,
        url: src.url,
        ok: res.ok,
        status: res.status,
        count: res.items.length,
      });
      collected.push(...res.items);
    }
  }

  // 按链接与归一化标题去重，防止多个聚合新闻源返回同一篇报道
  const seenKeys = new Set();
  const dedupedLive = [];
  for (const item of collected) {
    const normTitle = (item.title || '').replace(/\s+/g, '').toLowerCase();
    const urlKey = (item.url || '').trim().toLowerCase();
    if (!normTitle || seenKeys.has(normTitle) || seenKeys.has(urlKey)) continue;
    seenKeys.add(normTitle);
    if (urlKey) seenKeys.add(urlKey);
    dedupedLive.push(item);
  }

  // 对抓到的所有条目进行打分
  const scoredLive = dedupedLive.map((item) => scoreRadarItem(item));
  const highValueLiveCount = scoredLive.filter((x) => x.score >= 25).length;

  let fallbackUsed = false;
  const finalBatch = [...scoredLive];

  // 若处于离线模式，或外部 RSS 未抓到足够高相关的财税条目，补充权威官文保底库
  if (includeFallback && (offline || highValueLiveCount < 4)) {
    fallbackUsed = true;
    const curated = buildCuratedFallbackItems(new Date()).map((item) =>
      scoreRadarItem({ ...item, is_fallback: true })
    );
    finalBatch.push(...curated);
  }

  const nowIso = new Date().toISOString();
  let savedCount = 0;
  for (const item of finalBatch) {
    db.upsertRadarItem({
      ...item,
      fetched_at: nowIso,
    });
    savedCount += 1;
  }

  return {
    fetchedLiveCount: collected.length,
    highValueLiveCount,
    fallbackUsed,
    savedCount,
    sources: fetchReport,
    topItems: db.listRadarItems({ limit: 15, minScore: 0 }),
  };
}
