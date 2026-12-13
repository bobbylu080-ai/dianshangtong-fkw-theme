import net from 'node:net';
import { decodeHtmlEntities } from './rss.mjs';

/**
 * 零依赖网页文章抓取与正文抽取器（支持公众号 #js_content / 常见新闻与专栏正文提取）
 * 内置基础 SSRF 防护，拒绝请求本机回环及内网保留 IP
 */

function isPrivateHost(hostname = '') {
  const h = hostname.toLowerCase().trim();
  if (!h) return true;
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return true;

  const ipVersion = net.isIP(h);
  if (ipVersion === 4) {
    const parts = h.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
  } else if (ipVersion === 6) {
    if (h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80')) {
      return true;
    }
  }
  return false;
}

export function extractArticleFromHtml(html = '', url = '') {
  const raw = String(html || '');

  // 提取标题（优先 og:title / 公众号 activity-name / <title>）
  const ogTitle = raw.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1];
  const wxTitle = raw.match(/<h1[^>]*id=["']activity-name["'][^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  const htmlTitle = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const title = decodeHtmlEntities(wxTitle || ogTitle || htmlTitle || '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  // 清除噪音标签
  let cleaned = raw
    .replace(/<script[\s\S]*?<\/script>/gi, '\n')
    .replace(/<style[\s\S]*?<\/style>/gi, '\n')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '\n')
    .replace(/<!--[\s\S]*?-->/g, '\n')
    .replace(/<(?:header|footer|nav|aside)[\s\S]*?<\/(?:header|footer|nav|aside)>/gi, '\n');

  // 尝试命中主流正文容器
  const containers = [
    /<div[^>]*id=["']js_content["'][^>]*>([\s\S]*?)<\/div>/i,
    /<article\b[^>]*>([\s\S]*?)<\/article>/i,
    /<main\b[^>]*>([\s\S]*?)<\/main>/i,
    /<div[^>]*class=["'][^"']*(?:article[-_]?content|post[-_]?content|rich_media_content|entry[-_]?content|content[-_]?body)[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
  ];

  let mainHtml = '';
  for (const re of containers) {
    const m = cleaned.match(re);
    if (m && m[1] && m[1].replace(/<[^>]+>/g, '').trim().length > 120) {
      mainHtml = m[1];
      break;
    }
  }

  if (!mainHtml) {
    // 退化为提取所有 <p> / <h2> / <h3> 段落
    const pMatches = [...cleaned.matchAll(/<(?:p|h1|h2|h3|li)\b[^>]*>([\s\S]*?)<\/(?:p|h1|h2|h3|li)>/gi)];
    if (pMatches.length > 0) {
      mainHtml = pMatches.map((m) => `<p>${m[1]}</p>`).join('\n');
    } else {
      mainHtml = cleaned;
    }
  }

  const text = decodeHtmlEntities(
    mainHtml
      .replace(/<\/(?:p|div|h1|h2|h3|h4|li|tr|blockquote|section)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  )
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 6)
    .join('\n\n')
    .slice(0, 12000);

  return {
    url,
    title: title || '已抓取网页文章',
    content: text,
    charCount: text.length,
  };
}

export async function fetchArticleByUrl(rawUrl, { timeoutMs = 12000 } = {}) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('请输入有效的 http:// 或 https:// 文章链接');
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('仅支持 http 或 https 协议链接');
  }

  if (process.env.ALLOW_PRIVATE_FETCH !== 'true' && isPrivateHost(parsed.hostname)) {
    throw new Error('出于安全限制，不允许抓取本机或内网保留地址');
  }

  const res = await fetch(parsed.toString(), {
    method: 'GET',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    throw new Error(`目标页面返回 HTTP ${res.status}，请改用直接粘贴原文`);
  }

  const html = await res.text();
  const extracted = extractArticleFromHtml(html, parsed.toString());
  if (!extracted.content || extracted.content.length < 30) {
    throw new Error('未能从该页面提取到有效正文（可能存在动态渲染或登录墙），建议复制原文后直接粘贴。');
  }
  return extracted;
}
