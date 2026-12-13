import crypto from 'node:crypto';
import { buildCuratedFallbackItems } from '../data/seeds.mjs';
import { scoreRadarItem } from './scorer.mjs';

/**
 * 零依赖纯 Node.js 多协议财税新闻聚合抓取服务
 * 支持：
 * 1. 新浪财经/科技滚动新闻公开 JSON API (feed.mix.sina.com.cn)
 * 2. 东方财富 7×24 快讯公开 JSON API (np-weblist.eastmoney.com)
 * 3. 华尔街见闻 7×24 快讯公开 JSON API (api-one-wscn.awtmt.com)
 * 4. 国家税务总局 / 省市税务局官网政策与热点问答静态 HTML 列表直抓 (*.chinatax.gov.cn)
 * 5. 标准 RSS 2.0 / Atom XML（含 Bing 聚合链接还原）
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
  if (typeof rawDate === 'number') {
    const ms = rawDate < 1e12 ? rawDate * 1000 : rawDate;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }
  const str = stripHtmlTags(String(rawDate)).trim();
  // 处理 "2026-12-13 18:30:00"（北京时间）或 "2026-12-13"
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return new Date(`${str}T09:00:00+08:00`).toISOString();
  }
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}(:\d{2})?$/.test(str)) {
    const normalized = str.replace(/\s+/, 'T') + (str.length === 16 ? ':00' : '') + '+08:00';
    const d = new Date(normalized);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  if (/^\d{10}$/.test(str)) {
    return new Date(Number(str) * 1000).toISOString();
  }
  const parsed = new Date(str);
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
 * 适配器 1：解析新浪财经/科技滚动新闻 JSON (feed.mix.sina.com.cn/api/roll/get)
 */
export function parseSinaRollJson(payload, sourceName = '新浪财经') {
  const list = payload?.result?.data;
  if (!Array.isArray(list)) return [];
  const items = [];
  for (const row of list) {
    const title = stripHtmlTags(row.title || row.stitle || '');
    const url = String(row.url || row.wapurl || '').trim();
    if (!title || !/^https?:\/\//i.test(url)) continue;
    const media = stripHtmlTags(row.media_name || row.author || '');
    const summary = stripHtmlTags(row.intro || row.summary || title).slice(0, 360);
    items.push({
      guid: makeGuid(url, title),
      title,
      url,
      source: media ? `${media}（新浪财经）` : sourceName,
      published_at: normalizePublishedDate(row.ctime || row.intime),
      summary,
      is_fallback: false,
    });
  }
  return items;
}

/**
 * 适配器 2：解析东方财富 7×24 快讯 JSON (np-weblist.eastmoney.com/comm/web/getFastNewsList)
 */
export function parseEastmoneyFastJson(payload, sourceName = '东方财富快讯') {
  const list = payload?.data?.fastNewsList;
  if (!Array.isArray(list)) return [];
  const items = [];
  for (const row of list) {
    const title = stripHtmlTags(row.title || '');
    const summary = stripHtmlTags(row.summary || title).slice(0, 360);
    const displayTitle = title || summary.slice(0, 48);
    const code = String(row.code || '').trim();
    const rawUrl = String(row.url || row.artUrl || '').trim();
    const url = /^https?:\/\//i.test(rawUrl)
      ? rawUrl
      : code
      ? `https://finance.eastmoney.com/a/${code}.html`
      : '';
    if (!displayTitle || !url) continue;
    items.push({
      guid: makeGuid(url, displayTitle),
      title: displayTitle,
      url,
      source: sourceName,
      published_at: normalizePublishedDate(row.showTime),
      summary,
      is_fallback: false,
    });
  }
  return items;
}

/**
 * 适配器 3：解析华尔街见闻 7×24 快讯 JSON (api-one-wscn.awtmt.com/apiv1/content/lives)
 */
export function parseWscnLivesJson(payload, sourceName = '华尔街见闻') {
  const list = payload?.data?.items;
  if (!Array.isArray(list)) return [];
  const items = [];
  for (const row of list) {
    const rawContent = stripHtmlTags(row.content_text || row.content || '');
    let title = stripHtmlTags(row.title || '');
    if (!title && rawContent) {
      const bracket = rawContent.match(/^【([^】]{4,60})】/);
      title = bracket ? bracket[1] : rawContent.slice(0, 56);
    }
    const rawUri = String(row.uri || '').trim();
    const url = /^https?:\/\//i.test(rawUri)
      ? rawUri
      : row.id
      ? `https://wallstreetcn.com/livenews/${row.id}`
      : '';
    if (!title || !url) continue;
    items.push({
      guid: makeGuid(url, title),
      title,
      url,
      source: sourceName,
      published_at: normalizePublishedDate(row.display_time),
      summary: rawContent.slice(0, 360),
      is_fallback: false,
    });
  }
  return items;
}

/**
 * 适配器 4：解析国家税务总局 / 省市税务局官网政策与热点问答静态 HTML 列表页 (*.chinatax.gov.cn)
 */
export function parseChinataxHtmlList(htmlText = '', baseUrl = '', sourceName = '税务局官网') {
  const html = String(htmlText || '');
  const items = [];
  const seen = new Set();

  // 匹配列表页中带文章链接的 <a> 标签，并在前后窗口捕捉发布日期 YYYY-MM-DD
  const linkRegex = /<a\b[^>]*href=["']([^"'#]+?\.(?:s?html))["'][^>]*>([\s\S]*?)<\/a>/gi;
  const maxAgeMs = 180 * 24 * 3600 * 1000;
  let match;
  while ((match = linkRegex.exec(html)) !== null) {
    const rawHref = decodeHtmlEntities(match[1]).trim();
    const rawTitle = stripHtmlTags(match[2]);
    if (!rawTitle || rawTitle.length < 8) continue;
    // 跳过导航、翻页与索引页链接
    if (/index\.s?html$|list(_\d+)?\.s?html$/i.test(rawHref)) continue;
    if (/^(首页|上一页|下一页|尾页|更多|网站地图|关于我们)$/.test(rawTitle)) continue;

    let absUrl = '';
    try {
      absUrl = new URL(rawHref, baseUrl).toString();
    } catch {
      continue;
    }
    if (!/^https?:\/\//i.test(absUrl) || seen.has(absUrl)) continue;
    seen.add(absUrl);

    // 优先从标题尾部或链接附近 260 字符上下文提取日期
    const ctxStart = Math.max(0, match.index - 80);
    const ctxEnd = Math.min(html.length, match.index + match[0].length + 220);
    const snippet = html.slice(ctxStart, ctxEnd);
    const dateMatch =
      rawTitle.match(/(20\d{2}[-/.]\d{1,2}[-/.]\d{1,2})/) ||
      snippet.match(/(20\d{2}[-/.]\d{1,2}[-/.]\d{1,2})/);
    const dateStr = dateMatch ? dateMatch[1].replace(/[/.]/g, '-') : '';
    const pubIso = normalizePublishedDate(dateStr);

    // 跳过超过 180 天的历史清理/归档文件（避免 2010 年老文件混入每日热点）
    if (dateStr && Date.now() - new Date(pubIso).getTime() > maxAgeMs) {
      continue;
    }

    // 清洗标题：去掉列表自带的序号、圆点、重复发文字号尾部日期
    const cleanTitle = rawTitle
      .replace(/^[·•▪●\-\s]+/, '')
      .replace(/^\d{1,3}[\s.、]+/, '')
      .replace(/\s+20\d{2}[-/.]\d{1,2}[-/.]\d{1,2}\s*$/, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleanTitle.length < 6) continue;

    items.push({
      guid: makeGuid(absUrl, cleanTitle),
      title: cleanTitle,
      url: absUrl,
      source: sourceName,
      published_at: pubIso,
      summary: `${sourceName}发布（${dateStr || '最新'}）：${cleanTitle}`,
      is_fallback: false,
    });

    if (items.length >= 25) break;
  }

  return items;
}

/**
 * 适配器 5：解析标准 RSS 2.0 或 Atom XML 字符串为标准化条目列表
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
 * 抓取单个订阅源（自动识别 JSON API / 税务局官文 HTML / 标准 RSS XML）
 */
export async function fetchSingleFeed(source, { timeoutMs = 12000 } = {}) {
  let reqUrl = String(source.url || '').trim();
  const headers = {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    Accept: 'application/json, application/rss+xml, application/xml, text/html;q=0.9, */*;q=0.8',
    'Accept-Language': 'zh-CN,zh;q=0.9',
  };

  if (reqUrl.includes('eastmoney.com')) {
    headers.Referer = 'https://kuaixun.eastmoney.com/';
    if (!reqUrl.includes('req_trace=')) {
      const sep = reqUrl.includes('?') ? '&' : '?';
      reqUrl = `${reqUrl}${sep}req_trace=${crypto.randomUUID()}`;
    }
  } else if (reqUrl.includes('sina.com.cn')) {
    headers.Referer = 'https://finance.sina.com.cn/';
  } else if (reqUrl.includes('awtmt.com')) {
    headers.Referer = 'https://wallstreetcn.com/';
  }

  try {
    const res = await fetch(reqUrl, {
      method: 'GET',
      headers,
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

    const bodyText = await res.text();
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    let items = [];

    if (
      contentType.includes('application/json') ||
      reqUrl.includes('feed.mix.sina.com.cn') ||
      reqUrl.includes('np-weblist.eastmoney.com') ||
      reqUrl.includes('api-one-wscn.awtmt.com')
    ) {
      try {
        const json = JSON.parse(bodyText);
        if (json?.result?.data) {
          items = parseSinaRollJson(json, source.name);
        } else if (json?.data?.fastNewsList) {
          items = parseEastmoneyFastJson(json, source.name);
        } else if (json?.data?.items) {
          items = parseWscnLivesJson(json, source.name);
        }
      } catch {
        // fallback to XML/HTML below
      }
    }

    if (items.length === 0 && reqUrl.includes('chinatax.gov.cn') && !bodyText.trimStart().startsWith('<?xml')) {
      items = parseChinataxHtmlList(bodyText, reqUrl, source.name);
    }

    if (items.length === 0) {
      items = parseFeedXml(bodyText, source.name);
    }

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
 * 聚合抓取全部启用的情报源，完成财税相关性打分并写入 SQLite
 * 优先推送当日实时财经/税务新闻；仅在离线模式或实时高相关条目不足 4 条时补充权威官文保底库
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

  // 按链接与归一化标题去重，防止多个实时快讯源返回同一条新闻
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

  // 对所有实时条目打分，过滤完全无关的普通行情噪声，仅保留财税/电商/政策/宏观相关条目入库
  const scoredLiveAll = dedupedLive
    .map((item) => scoreRadarItem(item))
    .sort((a, b) => b.score - a.score);
  const relevantLive = scoredLiveAll.filter((x) => x.score >= 12).slice(0, 60);
  const highValueLiveCount = relevantLive.filter((x) => x.score >= 20).length;

  let fallbackUsed = false;
  const finalBatch = [...relevantLive];

  // 若处于离线模式，或外部实时源高相关条目不足 4 条，补充权威官文保底库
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
    fetchedLiveCount: dedupedLive.length,
    relevantLiveCount: relevantLive.length,
    highValueLiveCount,
    fallbackUsed,
    savedCount,
    sources: fetchReport,
    topItems: db.listRadarItems({ limit: 15, minScore: 0 }),
  };
}
