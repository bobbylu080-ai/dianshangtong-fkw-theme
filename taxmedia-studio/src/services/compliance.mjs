/**
 * 中国大陆自媒体平台违禁词 / 财税合规红线 / 站外导流 / AI 味体检与一键清理引擎
 * 针对小红书、抖音、微信公众号、百家号、搜狐号电商财税开票 SaaS 场景深度定制
 */

export const COMPLIANCE_RULES = [
  // ---------- 1. 财税合规红线（高危） ----------
  {
    category: '财税红线',
    severity: 'high',
    word: '合理避税',
    replacement: '合规税务筹划',
    reason: '税法语境下“避税”属高敏词，平台审核易直接限流或下架，建议改为合规税务筹划。',
  },
  {
    category: '财税红线',
    severity: 'high',
    word: '避税',
    replacement: '合规降税负',
    reason: '涉及税务合规红线表述，易触发财税类账号风控。',
  },
  {
    category: '财税红线',
    severity: 'high',
    word: '逃税',
    replacement: '涉税违规风险',
    reason: '除反面政策警示外，建议中性化表达。',
  },
  {
    category: '财税红线',
    severity: 'high',
    word: '偷税漏税',
    replacement: '少缴税款风险',
    reason: '涉税违法敏感词，建议用“少缴税款风险/申报异常”替代。',
  },
  {
    category: '财税红线',
    severity: 'high',
    word: '买票',
    replacement: '无真实交易取得发票（严禁）',
    reason: '严禁暗示任何发票买卖行为，平台极易封号。',
  },
  {
    category: '财税红线',
    severity: 'high',
    word: '卖票',
    replacement: '虚开发票风险（严禁）',
    reason: '涉嫌违法表述，需改为合规警示语。',
  },
  {
    category: '财税红线',
    severity: 'high',
    word: '做两套账',
    replacement: '内外账不规范风险',
    reason: '易触发平台涉税违规词拦截。',
  },
  {
    category: '财税红线',
    severity: 'high',
    word: '走私账',
    replacement: '非对公账户收款风险',
    reason: '建议用规范财税术语替代口语敏感词。',
  },
  {
    category: '财税红线',
    severity: 'high',
    word: '绕过金税四期',
    replacement: '顺应金税四期合规管理',
    reason: '严禁任何对抗税务监管的误导表述。',
  },

  // ---------- 2. 广告法极限词（中高危） ----------
  {
    category: '广告法极限词',
    severity: 'medium',
    word: '全网第一',
    replacement: '行业领先',
    reason: '违反《广告法》绝对化用语规范。',
  },
  {
    category: '广告法极限词',
    severity: 'medium',
    word: '行业唯一',
    replacement: '业内少见',
    reason: '绝对化用语，易被小红书/抖音/百家号判定违规。',
  },
  {
    category: '广告法极限词',
    severity: 'medium',
    word: '国家级',
    replacement: '高标准',
    reason: '违反广告法禁用极限词。',
  },
  {
    category: '广告法极限词',
    severity: 'medium',
    word: '100%通过',
    replacement: '高合规通过率',
    reason: '承诺性绝对化用语易触发审核拦截。',
  },
  {
    category: '广告法极限词',
    severity: 'medium',
    word: '100%',
    replacement: '极高比例',
    reason: '绝对化百分比承诺存在广告法风险。',
  },
  {
    category: '广告法极限词',
    severity: 'medium',
    word: '绝对安全',
    replacement: '规范可控',
    reason: '绝对化承诺词。',
  },
  {
    category: '广告法极限词',
    severity: 'medium',
    word: '零风险',
    replacement: '显著降低合规风险',
    reason: '财税领域严禁承诺“零风险”。',
  },
  {
    category: '广告法极限词',
    severity: 'medium',
    word: '包过',
    replacement: '助力高效应对',
    reason: '承诺性违禁词。',
  },
  {
    category: '广告法极限词',
    severity: 'medium',
    word: '最便宜',
    replacement: '更具性价比',
    reason: '最高级广告极限词。',
  },
  {
    category: '广告法极限词',
    severity: 'medium',
    word: '最强',
    replacement: '实力出众',
    reason: '最高级广告极限词。',
  },
  {
    category: '广告法极限词',
    severity: 'medium',
    word: '顶级',
    replacement: '高阶',
    reason: '最高级广告极限词。',
  },
  {
    category: '广告法极限词',
    severity: 'medium',
    word: '永久免费',
    replacement: '支持免费体验',
    reason: '易触发虚假宣传审核预警。',
  },
  {
    category: '广告法极限词',
    severity: 'medium',
    word: '稳赚不赔',
    replacement: '提升经营确定性',
    reason: '金融财经类收益保证违禁词。',
  },

  // ---------- 3. 平台站外导流敏感词（小红书/抖音/百家号极严） ----------
  {
    category: '站外导流敏感词',
    severity: 'high',
    word: '加微信',
    replacement: '评论区留言交流',
    reason: '小红书、抖音、百家号严禁明示站外加微，极易限流或扣信用分。',
  },
  {
    category: '站外导流敏感词',
    severity: 'high',
    word: '加我微信',
    replacement: '评论区扣关键词交流',
    reason: '站外导流高危触发词。',
  },
  {
    category: '站外导流敏感词',
    severity: 'high',
    word: '微信号',
    replacement: '主页交流通道',
    reason: '小红书/抖音/百家号站外导流拦截词。',
  },
  {
    category: '站外导流敏感词',
    severity: 'high',
    word: '加V',
    replacement: '评论区互动',
    reason: '谐音导流词同样会被平台机审命中。',
  },
  {
    category: '站外导流敏感词',
    severity: 'high',
    word: 'V信',
    replacement: '评论区交流',
    reason: '谐音导流敏感词。',
  },
  {
    category: '站外导流敏感词',
    severity: 'high',
    word: 'VX',
    replacement: '评论区交流',
    reason: '英文缩写导流敏感词。',
  },
  {
    category: '站外导流敏感词',
    severity: 'high',
    word: '扫码领取',
    replacement: '收藏本文备查',
    reason: '百家号、小红书、抖音均严控二维码导流话术。',
  },
  {
    category: '站外导流敏感词',
    severity: 'high',
    word: '扫下方二维码',
    replacement: '关注后续实操更新',
    reason: '非微信生态平台严禁引导扫码。',
  },
  {
    category: '站外导流敏感词',
    severity: 'medium',
    word: '点击下方链接',
    replacement: '查看主页更多财税干货',
    reason: '除官方挂载组件外，外链引导易降权。',
  },
  {
    category: '站外导流敏感词',
    severity: 'medium',
    word: '私信发你联系方式',
    replacement: '评论区一起探讨实操细节',
    reason: '诱导私信留资联系方式易触发小红书/抖音风控。',
  },

  // ---------- 4. AI 味高频套话 ----------
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '总而言之',
    replacement: '说到底',
    reason: '典型大模型总结腔，降低真人实操可信度。',
  },
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '综上所述',
    replacement: '拉通来看',
    reason: '论文式 AI 总结套话，新媒体完读率低。',
  },
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '值得注意的是',
    replacement: '实操里最容易踩坑的是',
    reason: '高频 AI 过渡句。',
  },
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '不可否认的是',
    replacement: '客观说',
    reason: '典型翻译腔 / AI 过渡句。',
  },
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '不可否认',
    replacement: '客观讲',
    reason: 'AI 高频过渡词。',
  },
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '显而易见',
    replacement: '明摆着',
    reason: '书面 AI 腔。',
  },
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '毋庸置疑',
    replacement: '可以肯定',
    reason: '高频 AI 强调词。',
  },
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '众所周知',
    replacement: '做电商的都清楚',
    reason: '空泛开场 AI 套话。',
  },
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '在这个快节奏的时代',
    replacement: '今年大促节奏越来越密',
    reason: '高度明显的 AI 开头套话。',
  },
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '让我们一起',
    replacement: '下面直接拆解',
    reason: '常见 AI 号召口吻。',
  },
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '深度赋能',
    replacement: '切实帮财务减负',
    reason: '空洞互联网黑话 / AI 味重。',
  },
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '赋能',
    replacement: '助力',
    reason: '过度泛滥的黑话与 AI 味词汇。',
  },
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '核心抓手',
    replacement: '关键落脚点',
    reason: 'AI 汇报腔词汇。',
  },
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '全链路闭环',
    replacement: '从订单到开票自动衔接',
    reason: '抽象黑话，建议换成具体业务动作。',
  },
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '由此可见',
    replacement: '这么算下来',
    reason: 'AI 推理衔接套话。',
  },
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '正如前文所述',
    replacement: '就像前面提到的',
    reason: '公文式 AI 衔接腔。',
  },
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '至关重要',
    replacement: '特别关键',
    reason: '高频 AI 形容词，连续出现显得生硬。',
  },
  {
    category: 'AI味套话',
    severity: 'ai',
    word: '不仅如此',
    replacement: '更麻烦的是',
    reason: '高频 AI 递进连接词。',
  },
];

// 额外检测手机号、微信号正则（用于百家号/小红书/抖音导流合规）
const PHONE_REGEX = /(?<!\d)1[3-9]\d{9}(?!\d)/g;
const URL_REGEX = /https?:\/\/[^\s<>")]+/gi;

/**
 * 执行违禁词与 AI 味全面体检
 */
export function auditContent(text = '', { platform = 'all' } = {}) {
  const source = String(text || '');
  const issues = [];

  for (const rule of COMPLIANCE_RULES) {
    // 微信公众号允许适当引导关注/扫码，站外导流词仅在非微信平台标记高危，在微信标为提示
    const regex = new RegExp(escapeRegExp(rule.word), 'gi');
    const matches = [...source.matchAll(regex)];
    if (matches.length > 0) {
      let severity = rule.severity;
      if (platform === 'wechat' && rule.category === '站外导流敏感词') {
        severity = 'low';
      }
      issues.push({
        word: rule.word,
        category: rule.category,
        severity,
        count: matches.length,
        replacement: rule.replacement,
        reason: rule.reason,
        positions: matches.slice(0, 5).map((m) => m.index),
      });
    }
  }

  // 检查明文手机号
  const phoneMatches = [...source.matchAll(PHONE_REGEX)];
  if (phoneMatches.length > 0) {
    issues.push({
      word: phoneMatches[0][0],
      category: '站外导流敏感词',
      severity: 'high',
      count: phoneMatches.length,
      replacement: '[已脱敏联系方式]',
      reason: '正文包含疑似 11 位手机号码，几乎所有大陆自媒体平台均会直接判定违规导流。',
      positions: phoneMatches.slice(0, 5).map((m) => m.index),
    });
  }

  // 百家号/小红书/抖音检查外部 URL
  if (['baijiahao', 'xiaohongshu', 'douyin'].includes(platform)) {
    const urlMatches = [...source.matchAll(URL_REGEX)];
    if (urlMatches.length > 0) {
      issues.push({
        word: urlMatches[0][0].slice(0, 48),
        category: '站外导流敏感词',
        severity: 'high',
        count: urlMatches.length,
        replacement: '',
        reason: `${platform} 平台正文严禁夹带外部网址链接，建议清理。`,
        positions: urlMatches.slice(0, 5).map((m) => m.index),
      });
    }
  }

  // 统计分项与得分
  let highCount = 0;
  let mediumCount = 0;
  let aiCount = 0;

  for (const item of issues) {
    if (item.severity === 'high') highCount += item.count;
    else if (item.severity === 'medium') mediumCount += item.count;
    else if (item.severity === 'ai') aiCount += item.count;
  }

  // 检测机械排比 / AI 句式结构（如连续“首先...其次...最后...”）
  const hasMechanicalSequence =
    source.includes('首先') && source.includes('其次') && source.includes('最后');
  if (hasMechanicalSequence) {
    aiCount += 2;
    issues.push({
      word: '首先…其次…最后…',
      category: 'AI味套话',
      severity: 'ai',
      count: 1,
      replacement: '改用“第一坑 / 实操步骤 / 财务核对点”等具体小标题',
      reason: '典型 AI 八股文递进模板，建议改用具体业务场景拆分。',
      positions: [source.indexOf('首先')],
    });
  }

  const compliancePenalty = highCount * 18 + mediumCount * 8 + aiCount * 3;
  const complianceScore = Math.max(0, Math.min(100, 100 - compliancePenalty));

  const charLen = Math.max(source.replace(/\s+/g, '').length, 1);
  const aiDensityRaw = Math.min(100, Math.round((aiCount / (charLen / 180)) * 22 + aiCount * 7));
  const aiFlavorIndex = Math.max(0, Math.min(100, aiCount === 0 ? 5 : aiDensityRaw));

  let verdict = '通过（可直接发布）';
  if (highCount > 0) verdict = '存在高危红线词，建议先一键清理再发布';
  else if (mediumCount > 0) verdict = '存在广告法/导流风险词，建议微调优化';
  else if (aiFlavorIndex >= 45) verdict = '合规安全，但 AI 味偏重，建议一键去 AI 味';

  return {
    platform,
    complianceScore,
    aiFlavorIndex,
    verdict,
    summary: {
      totalIssues: issues.length,
      highCount,
      mediumCount,
      aiCount,
    },
    issues,
  };
}

/**
 * 一键合规与去 AI 味清理
 */
export function cleanContent(
  text = '',
  { platform = 'all', cleanCompliance = true, cleanAiFlavor = true, stripUrls = false } = {}
) {
  let cleaned = String(text || '');
  const applied = [];

  // 先按词长降序替换，防止短词破坏长词（如先换“合理避税”再换“避税”）
  const sortedRules = [...COMPLIANCE_RULES].sort((a, b) => b.word.length - a.word.length);

  for (const rule of sortedRules) {
    const isAi = rule.severity === 'ai';
    if (isAi && !cleanAiFlavor) continue;
    if (!isAi && !cleanCompliance) continue;
    if (platform === 'wechat' && rule.category === '站外导流敏感词') continue;

    const regex = new RegExp(escapeRegExp(rule.word), 'gi');
    const matches = cleaned.match(regex);
    if (matches && matches.length > 0) {
      cleaned = cleaned.replace(regex, rule.replacement);
      applied.push({
        from: rule.word,
        to: rule.replacement,
        category: rule.category,
        count: matches.length,
      });
    }
  }

  if (cleanCompliance) {
    const phoneMatches = cleaned.match(PHONE_REGEX);
    if (phoneMatches && phoneMatches.length > 0) {
      cleaned = cleaned.replace(PHONE_REGEX, '[已脱敏联系方式]');
      applied.push({
        from: '手机号码',
        to: '[已脱敏联系方式]',
        category: '站外导流敏感词',
        count: phoneMatches.length,
      });
    }

    if (stripUrls || ['baijiahao', 'xiaohongshu', 'douyin'].includes(platform)) {
      const urlMatches = cleaned.match(URL_REGEX);
      if (urlMatches && urlMatches.length > 0) {
        cleaned = cleaned.replace(URL_REGEX, '').replace(/[ \t]{2,}/g, ' ');
        applied.push({
          from: '外部URL链接',
          to: '(已移除)',
          category: '站外导流敏感词',
          count: urlMatches.length,
        });
      }
    }
  }

  const beforeAudit = auditContent(text, { platform });
  const afterAudit = auditContent(cleaned, { platform });

  return {
    original: text,
    cleaned,
    replacedCount: applied.reduce((acc, x) => acc + x.count, 0),
    applied,
    beforeAudit,
    afterAudit,
  };
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
