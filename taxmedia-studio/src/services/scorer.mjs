/**
 * 中国大陆「电商财务开票 SaaS」热点相关性打分与 SaaS 切入角度生成引擎
 * 核心聚焦：国家税务总局 / 数电票 / 金税四期 / 抖店 / 拼多多 / 仅退款红冲 / 500万临界点
 */

export const KEYWORD_RULES = [
  // 核心政策与数电票（权重最高）
  { word: '国家税务总局', weight: 26, group: 'policy' },
  { word: '税务总局', weight: 22, group: 'policy' },
  { word: '数电票', weight: 28, group: 'etax' },
  { word: '数电发票', weight: 28, group: 'etax' },
  { word: '全电发票', weight: 26, group: 'etax' },
  { word: '全面数字化电子发票', weight: 26, group: 'etax' },
  { word: '金税四期', weight: 28, group: 'policy' },
  { word: '以数治税', weight: 20, group: 'policy' },
  { word: '乐企', weight: 24, group: 'etax' },
  { word: '授信额度', weight: 22, group: 'etax' },
  { word: '发票额度', weight: 22, group: 'etax' },
  { word: '税务稽查', weight: 22, group: 'risk' },
  { word: '涉税信息', weight: 22, group: 'policy' },
  { word: '互联网平台企业', weight: 20, group: 'ecommerce' },

  // 电商平台核心阵地
  { word: '抖店', weight: 22, group: 'ecommerce' },
  { word: '抖音电商', weight: 20, group: 'ecommerce' },
  { word: '抖音', weight: 14, group: 'ecommerce' },
  { word: '拼多多', weight: 22, group: 'ecommerce' },
  { word: '淘天', weight: 16, group: 'ecommerce' },
  { word: '淘宝', weight: 15, group: 'ecommerce' },
  { word: '天猫', weight: 16, group: 'ecommerce' },
  { word: '京东', weight: 14, group: 'ecommerce' },
  { word: '快手电商', weight: 16, group: 'ecommerce' },
  { word: '快手', weight: 12, group: 'ecommerce' },
  { word: '视频号小店', weight: 18, group: 'ecommerce' },
  { word: '小红书电商', weight: 16, group: 'ecommerce' },
  { word: '小红书', weight: 12, group: 'ecommerce' },
  { word: '直播电商', weight: 18, group: 'ecommerce' },
  { word: '跨境电商', weight: 16, group: 'ecommerce' },
  { word: '平台经济', weight: 14, group: 'ecommerce' },
  { word: '电商', weight: 12, group: 'ecommerce' },

  // 电商开票与财税高频痛点
  { word: '仅退款红冲', weight: 30, group: 'pain' },
  { word: '仅退款', weight: 24, group: 'pain' },
  { word: '红冲', weight: 24, group: 'pain' },
  { word: '红字发票', weight: 24, group: 'pain' },
  { word: '红字信息确认单', weight: 24, group: 'pain' },
  { word: '500万临界点', weight: 30, group: 'pain' },
  { word: '500万', weight: 22, group: 'pain' },
  { word: '小规模纳税人', weight: 20, group: 'pain' },
  { word: '一般纳税人', weight: 18, group: 'pain' },
  { word: '无票采购', weight: 22, group: 'pain' },
  { word: '成本票', weight: 18, group: 'pain' },
  { word: '进项发票', weight: 18, group: 'pain' },
  { word: '进项抵扣', weight: 18, group: 'pain' },
  { word: '未开票收入', weight: 22, group: 'risk' },
  { word: '私户收款', weight: 22, group: 'risk' },
  { word: '公私不分', weight: 20, group: 'risk' },
  { word: '代扣代缴', weight: 18, group: 'policy' },
  { word: '合规开票', weight: 24, group: 'etax' },
  { word: '批量开票', weight: 22, group: 'saas' },
  { word: '自动开票', weight: 22, group: 'saas' },
  { word: '聚合开票', weight: 24, group: 'saas' },
  { word: '开票时效', weight: 20, group: 'pain' },
  { word: '大促', weight: 14, group: 'ecommerce' },
  { word: '电子会计档案', weight: 18, group: 'etax' },
  { word: 'XML', weight: 14, group: 'etax' },
  { word: '业财一体化', weight: 16, group: 'saas' },

  // 泛财税与每日政策快讯加分项
  { word: '财政部', weight: 14, group: 'policy' },
  { word: '税务局', weight: 16, group: 'policy' },
  { word: '增值税法', weight: 20, group: 'policy' },
  { word: '增值税', weight: 16, group: 'general' },
  { word: '企业所得税', weight: 14, group: 'general' },
  { word: '个人所得税', weight: 12, group: 'general' },
  { word: '汇算清缴', weight: 14, group: 'general' },
  { word: '税负率', weight: 16, group: 'risk' },
  { word: '电子发票', weight: 18, group: 'etax' },
  { word: '发票', weight: 14, group: 'etax' },
  { word: '开票', weight: 16, group: 'etax' },
  { word: '税务', weight: 12, group: 'policy' },
  { word: '税收', weight: 12, group: 'policy' },
  { word: '税费', weight: 12, group: 'policy' },
  { word: '纳税', weight: 12, group: 'policy' },
  { word: '退税', weight: 12, group: 'general' },
  { word: '抵扣', weight: 14, group: 'general' },
  { word: '小微企业', weight: 14, group: 'general' },
  { word: '个体工商户', weight: 14, group: 'general' },
  { word: '财税合规', weight: 16, group: 'risk' },
  { word: '财税', weight: 14, group: 'general' },
  { word: '财务', weight: 10, group: 'general' },
  { word: '会计', weight: 10, group: 'general' },
  { word: '商家', weight: 10, group: 'ecommerce' },
  { word: '零售', weight: 10, group: 'ecommerce' },
  { word: 'SaaS', weight: 12, group: 'saas' },
];

const ANGLE_PRESETS = [
  {
    match: ['仅退款', '红冲', '红字发票', '红字信息确认单'],
    category: '开票实务',
    angle:
      '【SaaS切入】直击抖店/拼多多“仅退款已开蓝票忘红冲导致多缴税”痛点，强调通过开票SaaS监听售后退款单状态，自动生成红字确认单并一键批量红冲，守住毛利。',
    titlePrefix: '抖店拼多多仅退款已开票怎么红冲？财务防多缴税实操清单',
  },
  {
    match: ['500万', '500万临界点', '小规模纳税人', '一般纳税人'],
    category: '稽查预警',
    angle:
      '【SaaS切入】围绕连续12个月应税销售额500万临界点预警，讲解多店铺汇总监控看板、进项缺口提前测算与多主体分流合规开票方案，避免被动强制升一般纳税人。',
    titlePrefix: '电商多店铺逼近500万临界点怎么办？金税四期下合规预警指南',
  },
  {
    match: ['数电票', '全电发票', '授信额度', '发票额度', '乐企', 'XML', '电子会计档案'],
    category: '政策风向',
    angle:
      '【SaaS切入】结合数电票授信额度动态管理与XML归档新规，切入大促前额度自动预警、多店铺聚合批量开具数电票及XML/PDF双版式自动归档能力。',
    titlePrefix: '数电票额度收紧+XML归档新规：电商大促防断票与自动归档全攻略',
  },
  {
    match: ['金税四期', '税务稽查', '未开票收入', '私户收款', '公私不分', '无票采购', '涉税信息'],
    category: '稽查预警',
    angle:
      '【SaaS切入】从金税四期平台流水与申报表交叉比对切入，拆解未开票收入漏报与无票采购风险，突出业财一体化台账与订单—资金—发票自动对账价值。',
    titlePrefix: '金税四期交叉比对收紧：电商未开票收入与私户收款自查避坑表',
  },
  {
    match: ['抖店', '拼多多', '批量开票', '自动开票', '开票时效', '大促', '聚合开票'],
    category: '平台新规',
    angle:
      '【SaaS切入】针对抖店/拼多多/天猫开票履约时效考核，对比人工逐单录票与SaaS多店订单自动同步、一键批量开具回传的效率差距，用“大促万单不加班”引发财务共鸣。',
    titlePrefix: '抖店拼多多开票时效收紧：日均千单商家如何实现订单自动开票',
  },
];

/**
 * 计算单条热点的电商财税开票 SaaS 相关性得分、分类与切入角度
 */
export function scoreRadarItem(item) {
  const text = `${item.title || ''} ${item.summary || ''}`;
  const lower = text.toLowerCase();

  const matchedKeywords = [];
  const hitGroups = new Set();
  let rawScore = 0;

  for (const rule of KEYWORD_RULES) {
    const target = rule.word.toLowerCase();
    if (lower.includes(target)) {
      matchedKeywords.push(rule.word);
      hitGroups.add(rule.group);
      // 标题命中给予额外 1.25x 加权
      const inTitle = (item.title || '').toLowerCase().includes(target);
      rawScore += inTitle ? Math.round(rule.weight * 1.25) : rule.weight;
    }
  }

  // 跨维度协同加分：政策/数电票 + 电商平台/痛点同时命中，说明与电商开票SaaS高度相关
  if ((hitGroups.has('policy') || hitGroups.has('etax')) && hitGroups.has('ecommerce')) {
    rawScore += 14;
  }
  if ((hitGroups.has('etax') || hitGroups.has('policy')) && hitGroups.has('pain')) {
    rawScore += 12;
  }
  if (hitGroups.has('ecommerce') && hitGroups.has('pain')) {
    rawScore += 10;
  }

  // 仅当命中了至少一个领域关键词时叠加时效加权，避免无关热点凭“新鲜度”混入高分榜
  if (rawScore > 0) {
    const pubTime = new Date(item.published_at || Date.now()).getTime();
    const ageHours = Math.max(0, (Date.now() - pubTime) / (3600 * 1000));
    if (ageHours <= 24) rawScore += 16;
    else if (ageHours <= 72) rawScore += 8;
    else if (ageHours > 24 * 90) rawScore -= 28;
    else if (ageHours > 24 * 30) rawScore -= 12;
  }

  const score = Math.min(100, Math.max(0, rawScore));

  // 匹配最贴合的 SaaS 切入角度与分类
  let topicCategory = '一般动态';
  let saasAngle =
    '【SaaS切入】结合行业动态延伸至电商商家日常订单核对、数电票批量开具与财税合规降本增效视角。';
  let suggestedTitle = item.title || '电商财税开票实务拆解';

  for (const preset of ANGLE_PRESETS) {
    if (preset.match.some((kw) => lower.includes(kw.toLowerCase()))) {
      topicCategory = preset.category;
      saasAngle = preset.angle;
      suggestedTitle = preset.titlePrefix;
      break;
    }
  }

  // 去重并按权重优先保留前 8 个关键词标签
  const uniqueKeywords = [...new Set(matchedKeywords)].slice(0, 8);

  return {
    ...item,
    score,
    matched_keywords: uniqueKeywords,
    topic_category: topicCategory,
    saas_angle: saasAngle,
    suggested_title: suggestedTitle,
  };
}
