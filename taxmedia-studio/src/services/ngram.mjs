/**
 * 中文 4-gram 原创度与重合率精准计算引擎
 * - 忽略标点、空格、Markdown 语法，专注中文汉字与数字英文词素
 * - 输出原创度(%)、重合率(%)、Jaccard 相似度(%) 以及合并后的连续重合短语列表，供前端高亮对比
 */

export function normalizeForNgram(text = '') {
  return String(text || '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/[#>*`~\-_|\[\]()（）【】「」『』《》“”‘’"'.,，。！？!?;；:：、\s]/g, '')
    .toLowerCase();
}

export function extractNgrams(normalizedText, n = 4) {
  const chars = [...normalizedText];
  if (chars.length === 0) return [];
  if (chars.length < n) return [chars.join('')];
  const grams = [];
  for (let i = 0; i <= chars.length - n; i++) {
    grams.push(chars.slice(i, i + n).join(''));
  }
  return grams;
}

/**
 * 在重构稿原文中定位与参考原文重合的连续片段（用于可视化高亮）
 */
function findMergedOverlappingPhrases(originalSet, rewrittenNorm, n = 4) {
  const chars = [...rewrittenNorm];
  if (chars.length < n) return [];

  const matchedFlags = new Array(chars.length).fill(false);
  for (let i = 0; i <= chars.length - n; i++) {
    const gram = chars.slice(i, i + n).join('');
    if (originalSet.has(gram)) {
      for (let k = i; k < i + n; k++) {
        matchedFlags[k] = true;
      }
    }
  }

  const phrases = [];
  let start = -1;
  for (let i = 0; i <= matchedFlags.length; i++) {
    if (matchedFlags[i] && start === -1) {
      start = i;
    } else if (!matchedFlags[i] && start !== -1) {
      const seg = chars.slice(start, i).join('');
      if ([...seg].length >= n) {
        phrases.push(seg);
      }
      start = -1;
    }
  }

  // 去重并按长度降序，保留最具代表性的重合短语
  const freq = new Map();
  for (const p of phrases) {
    freq.set(p, (freq.get(p) || 0) + 1);
  }
  return [...freq.entries()]
    .map(([phrase, count]) => ({ phrase, length: [...phrase].length, count }))
    .sort((a, b) => b.length - a.length || b.count - a.count)
    .slice(0, 20);
}

/**
 * 计算中文 n-gram（默认 4-gram）原创度与重合率
 */
export function analyzeOriginality(originalText = '', rewrittenText = '', { n = 4 } = {}) {
  const normOrig = normalizeForNgram(originalText);
  const normRew = normalizeForNgram(rewrittenText);

  const origGrams = extractNgrams(normOrig, n);
  const rewGrams = extractNgrams(normRew, n);

  if (origGrams.length === 0 || rewGrams.length === 0) {
    return {
      n,
      originalCharCount: [...normOrig].length,
      rewrittenCharCount: [...normRew].length,
      totalOriginalNgrams: origGrams.length,
      totalRewrittenNgrams: rewGrams.length,
      matchedNgrams: 0,
      overlapRate: 0,
      originalityRate: 100,
      jaccardSimilarity: 0,
      grade: '待比对',
      overlappingPhrases: [],
    };
  }

  const origSet = new Set(origGrams);
  const rewSet = new Set(rewGrams);

  let matchedCount = 0;
  for (const g of rewGrams) {
    if (origSet.has(g)) matchedCount += 1;
  }

  // 集合交集用于计算 Jaccard 相似度
  let uniqueIntersection = 0;
  for (const g of rewSet) {
    if (origSet.has(g)) uniqueIntersection += 1;
  }
  const unionSize = origSet.size + rewSet.size - uniqueIntersection;

  const overlapRatio = matchedCount / rewGrams.length;
  const overlapRate = Number((overlapRatio * 100).toFixed(1));
  const originalityRate = Number(Math.max(0, 100 - overlapRate).toFixed(1));
  const jaccardSimilarity = Number(
    (unionSize > 0 ? (uniqueIntersection / unionSize) * 100 : 0).toFixed(1)
  );

  const overlappingPhrases = findMergedOverlappingPhrases(origSet, normRew, n);

  let grade = '高度原创（适合全平台首发）';
  if (originalityRate < 60) grade = '重合率偏高（建议再次深度重构）';
  else if (originalityRate < 80) grade = '中度原创（建议微调重合片段）';

  return {
    n,
    originalCharCount: [...normOrig].length,
    rewrittenCharCount: [...normRew].length,
    totalOriginalNgrams: origGrams.length,
    totalRewrittenNgrams: rewGrams.length,
    matchedNgrams: matchedCount,
    overlapRate,
    originalityRate,
    jaccardSimilarity,
    grade,
    overlappingPhrases,
  };
}
