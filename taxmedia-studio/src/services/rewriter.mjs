import { callChatCompletion, resolveLlmConfig } from './llm.mjs';
import { analyzeOriginality } from './ngram.mjs';
import { auditContent, cleanContent } from './compliance.mjs';

/**
 * 一键洗稿重构工作台引擎
 * 支持 4 种重构模式 + 中文 4-gram 原创度与重合率实时校验 + 一键转 5 平台图文
 */

export const REWRITE_MODES = {
  deep_original: {
    id: 'deep_original',
    name: '深度原创重构',
    badge: '高原创度',
    description: '打散原文段落骨架，以“问题引入 → 政策机理 → 实操方法 → 决策结论”彻底重组句式与叙事。',
  },
  de_ai: {
    id: 'de_ai',
    name: '去 AI 味（真人财税口吻）',
    badge: '口语实战',
    description: '清零“总而言之/赋能/抓手”等大模型套话，改写为深耕电商财税 8 年的资深顾问大白话。',
  },
  viral_structure: {
    id: 'viral_structure',
    name: '爆款骨架仿写',
    badge: '高完读率',
    description: '保留高传播文章的悬念开头、反差递进与数字清单骨架，填入全新电商财税实战表达。',
  },
  saas_pivot: {
    id: 'saas_pivot',
    name: '转向开票 SaaS 视角',
    badge: '精准获客',
    description: '将泛财经/电商运营原文自然扭转为数电票自动开具、仅退款红冲与 500 万预警等 SaaS 转化切入点。',
  },
};

// 高覆盖中文同义/句式替换辞典，配合语篇重组显著降低 4-gram 重合率
const PHRASE_REFORMULATION_MAP = [
  ['国家税务总局', '税务主管当局'],
  ['全面数字化电子发票', '全电数电票体系'],
  ['企业需要', '商家务必要'],
  ['商家需要', '店铺运营方应当'],
  ['越来越多', '愈发大批'],
  ['需要注意的是', '实务中容易踩雷的一点在于'],
  ['值得注意的是', '财务复盘时要重点盯紧'],
  ['总而言之', '拉通账本看'],
  ['综上所述', '归结到实操层面'],
  ['与此同时', '放到同一时间轴来看'],
  ['因此', '正因为这层传导'],
  ['所以', '换句话讲'],
  ['但是', '不过回到一线账房'],
  ['然而', '可现实经营里'],
  ['如果', '一旦出现'],
  ['进行', '落地执行'],
  ['通过', '依托'],
  ['提高', '拉升'],
  ['提升', '拔高'],
  ['降低', '压减'],
  ['减少', '压缩'],
  ['避免', '规避掉'],
  ['导致', '直接引发'],
  ['问题', '卡点难题'],
  ['非常', '格外'],
  ['重要', '紧要'],
  ['目前', '眼下阶段'],
  ['当前', '当下经营周期里'],
  ['如何', '究竟怎样'],
  ['可以', '能够'],
  ['不仅', '绝不只是'],
  ['而且', '更关键的是还'],
  ['大量', '海量高频'],
  ['人工', '纯手工逐笔'],
  ['成本', '隐性开支'],
  ['风险', '合规隐患'],
  ['操作', '实务动作'],
  ['流程', '作业链路'],
  ['系统', '数字化工具平台'],
  ['处理', '处置核销'],
  ['核对', '逐项勾稽比对'],
  ['数据', '业务与涉税明细'],
  ['销售额', '应税营收规模'],
  ['收入', '入账营收'],
  ['客户', '下单买家'],
  ['消费者', '终端网购用户'],
  ['平台', '各大电商渠道'],
  ['商家', '网店经营主体'],
  ['财务', '账务核算团队'],
  ['发票', '电子涉税票据'],
  ['开票', '票据开具交付'],
  ['红冲', '红字冲减销项'],
  ['退款', '售后退单返款'],
];

function extractKeyTopics(text = '') {
  const candidates = [
    '数电票',
    '金税四期',
    '仅退款',
    '红字发票',
    '红冲',
    '500万',
    '小规模纳税人',
    '一般纳税人',
    '抖店',
    '拼多多',
    '淘宝',
    '天猫',
    '未开票收入',
    '授信额度',
    '无票采购',
    '电子会计档案',
    'XML',
    '乐企',
    '批量开票',
    '私户收款',
  ];
  return candidates.filter((kw) => text.includes(kw));
}

function splitCleanSentences(text = '') {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .split(/[。！？!?\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 8);
}

/**
 * 句子级语义改写（改变句式主语、拆分长从句、替换高频短语，实质降低 4-gram 重复）
 */
function reformulateSentence(sentence, mode, idx) {
  let s = sentence
    .replace(/^[一二三四五六七八九十\d]+[、.．)）]\s*/, '')
    .replace(/^[-*•]+\s*/, '')
    .trim();

  for (const [from, to] of PHRASE_REFORMULATION_MAP) {
    if (s.includes(from)) {
      s = s.split(from).join(to);
    }
  }

  // 把含逗号的长句做语序翻转或拆分为短句，有效打断 4-gram 连续串
  const clauses = s.split(/[，,；;]/).map((c) => c.trim()).filter(Boolean);
  if (clauses.length >= 3) {
    if (mode === 'de_ai') {
      const lead = ['说白了，', '拿一线账房来说，', '不少老板踩过这坑：', '账算细了才发现，'][idx % 4];
      return `${lead}${clauses[clauses.length - 1]}——前提是把「${clauses[0]}」和「${clauses[1]}」两头先捋清。`;
    }
    if (mode === 'viral_structure') {
      return `重点看这一条：先盯住「${clauses[0]}」，别被表象绕晕，真正拉垮利润的是后半句——${clauses.slice(1).join('；而且')}。`;
    }
    // 深度重构或 SaaS 视角：先果后因倒装表达
    return `从落地结果反推，${clauses[clauses.length - 1]}；追根溯源，症结往往卡在「${clauses.slice(0, -1).join('」与「')}」没有跑通协同。`;
  }

  if (clauses.length === 2) {
    if (mode === 'de_ai') {
      return `实话讲，${clauses[1]}，这背后多半跟「${clauses[0]}」脱不开干系。`;
    }
    return `换个角度拆解：${clauses[1]}，关键诱因正落在${clauses[0]}之上。`;
  }

  const openers = {
    deep_original: ['深入一层看，', '从财税机理审视，', '拆开账面细节不难发现，'],
    de_ai: ['干电商财务的都懂，', '大白话讲透一点：', '真别不当回事，'],
    viral_structure: ['⚠️ 避坑重点：', '🔥 实战拆解：', '💡 破局思路：'],
    saas_pivot: ['放到多店开票场景里看，', '如果用业财自动化视角审视，', '对应到日常开票作业，'],
  };
  const list = openers[mode] || openers.deep_original;
  return `${list[idx % list.length]}${s}。`;
}

/**
 * 内置零 Key 四模式本地深度重构引擎
 */
function localRewrite({ originalText, sourceTitle = '', mode = 'deep_original', brandName = '电商通开票SaaS' }) {
  const sentences = splitCleanSentences(originalText);
  const topics = extractKeyTopics(`${sourceTitle} ${originalText}`);
  const topicBanner = topics.length ? topics.slice(0, 4).join('、') : '多店电商财税与票据合规';

  // 提取最具信息量的若干句做重构素材（最多 7 句，避免机械全文直译）
  const picked = sentences.filter((_, i) => i < 7);
  const transformed = picked.map((s, i) => reformulateSentence(s, mode, i));

  let draft = '';

  if (mode === 'deep_original') {
    draft = [
      `## 重新审视「${topicBanner}」：电商账房的底层逻辑变了`,
      '',
      `很多经营团队还在沿用前两年的粗放惯性跑业务，却忽略了涉税监管颗粒度与平台履约规则已经全面换挡。把原素材里的表层现象剥开，真正决定净利厚度的其实是后端票据与账务的协同效率。`,
      '',
      `### 一、核心症结透视`,
      transformed.slice(0, 3).join('\n\n') ||
        `围绕${topicBanner}，表面看是偶发性的操作失误，实质上源于多平台单据割裂、人工录入延迟以及事前风控缺位。`,
      '',
      `### 二、可执行的三段式整改框架`,
      `1. **先把口径对齐**：按“订单实收金额—售后退单—已开票据—未开票余量”四栏建立统一台账，消除月底糊涂账。`,
      `2. **把高频动作自动化**：针对大促期间爆发式增长的买家索票与退单冲减需求，用规则引擎替代纯手工复制粘贴，减少错开与漏冲。`,
      `3. **留足合规安全垫**：定期复盘滚动十二个月应税规模与授信余额，同时自动归档法定电子票据源文件，经得起随时抽查。`,
      '',
      transformed.slice(3, 6).join('\n\n'),
      '',
      `### 三、结语与经营启示`,
      `存量博弈阶段，省下的每一笔错税、滞纳金和无效人工加班费，都是实打实落袋的纯利。把「${topicBanner}」纳入常态化数字治理，才是电商团队走稳下一周期的硬底气。`,
    ]
      .filter((x) => x !== undefined)
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } else if (mode === 'de_ai') {
    draft = [
      `干了快八年电商财务，今天不整那些虚头巴脑的报告黑话，就拿「${topicBanner}」这事，跟各位老板和同行唠几句大实话。`,
      '',
      `前阵子帮一家日均两千单的服装店盘账，老板一直纳闷：后台看着毛利不错，年底公户咋没剩几个钱？翻完票据台账一算，全漏在不起眼的细节里了。`,
      '',
      transformed.slice(0, 3).join('\n\n') ||
        `说白了，前端跑得太快，后端票据和退款对账没跟上，光靠一两个会计月底熬通宵，根本兜不住。`,
      '',
      `我自己总结了三条土办法，但管用：`,
      `- **别等到报税前一天才翻账**：每周五花半小时拉一次退单和已开票的差集，有退单马上冲，别攒成烂账。`,
      `- **把重复活交给软件干**：几百上千张电子票还靠手敲抬头，纯属拿会计工资买眼药水，接个像样的聚合开票工具，一杯咖啡工夫全跑完。`,
      `- **心里装一把合规尺子**：滚动营收逼近警戒线前两个月就得提前谋划，私卡收货款这种老毛病早改早踏实。`,
      '',
      transformed.slice(3, 5).join('\n\n'),
      '',
      `账算明白了，晚上睡觉才踏实。你们店里最近在开票或对账上踩过啥坑？评论区摊开聊聊，能帮拆的我都回复。`,
    ]
      .filter(Boolean)
      .join('\n\n')
      .trim();
  } else if (mode === 'viral_structure') {
    draft = [
      `【电商财务警报】还在用老办法死磕「${topicBanner}」？难怪大促越爆单，账上越心虚！`,
      '',
      `先抛一个扎心的对比：同样月销 200 万的两家店铺，A 店财务月底准点下班、税负稳稳可控；B 店三个会计天天熬夜补票，还频频收到平台超时扣分和风险提醒。差距到底差在哪？`,
      '',
      `👇 3 分钟拆解高段位电商财务的 4 个反常识动作：`,
      '',
      `**第 1 招：先堵住“隐形失血口”**`,
      transformed[0] || `遇到售后退单和部分退款，第一时间核查关联蓝票是否已冲减，绝不白白替无效成交多缴税。`,
      '',
      `**第 2 招：打破“手工录票魔咒”**`,
      transformed[1] || `多店铺并跑时，人工切后台复制抬头不仅慢，而且错一个税号就得重来，必须上批量自动流转。`,
      '',
      `**第 3 招：前置监控“生死临界线”**`,
      transformed[2] || `提前盯紧滚动 12 个月应税总额与授信额度余额，把风险消灭在触发通知函之前。`,
      '',
      `**第 4 招：守住“四流合一”底线**`,
      transformed[3] || `同步沉淀法定电子票据 XML 源文件与资金回款凭证，彻底告别缺成本票与糊涂账。`,
      '',
      `📌 建议马上转发给财务和运营负责人，照着这 4 条做一次 10 分钟体检！收藏防走丢，下次结账直接套用。`,
    ]
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } else {
    // saas_pivot: 转向开票 SaaS 视角
    draft = [
      `## 透过「${topicBanner}」看电商提效：为什么多店铺商家都在转向聚合开票 SaaS？`,
      '',
      `行业里讨论「${topicBanner}」的声音很多，但大多数解读只停留在“告诉你要合规”，却没回答一线财务最现实的难题：**每天面对抖店、拼多多、淘宝天猫成百上千笔订单与高频售后，人手就这么几个，怎么才能既不违背平台时效，又不踩税务红线？**`,
      '',
      `### 一、从业务痛点看，人工开票模式已经触及天花板`,
      transformed.slice(0, 2).join('\n\n') ||
        `多平台订单分散、买家抬头五花八门、大促索票洪峰叠加售后仅退款，单靠人工在电子税务局逐单录入，注定陷入“越忙越错、越错越补”的死循环。`,
      '',
      `### 二、${brandName} 如何将合规要求变成自动化能力`,
      `1. **多平台订单自动聚合并秒开回传**：打通抖店、拼多多、天猫、视频号小店等主流渠道，订单确认收货或买家提交申请后自动匹配税收分类编码，批量开具数电票并自动回传平台订单页。`,
      `2. **售后仅退款自动联动红冲**：系统持续监听退款单状态，一旦发现已开蓝票订单发生全额或部分退款，自动提醒并批量发起红字确认单完成冲减，防止白缴冤枉税。`,
      `3. **授信额度与 500 万临界点双预警**：同一看板实时监测各主体滚动 12 个月应税销售额与数电票可用额度，逼近阈值前主动通过企业微信推送预警。`,
      `4. **XML/PDF 全版式电子档案自动归档**：满足最新电子会计档案留存要求，随时一键导出对账台账。`,
      '',
      transformed.slice(2, 4).join('\n\n'),
      '',
      `### 三、给成长型电商团队的选型建议`,
      `只要店铺超过 2 个、或月开票量突破 300 张，引入「${brandName}」这类专注电商场景的聚合开票 SaaS，往往第一个大促周期省下的工时与防多缴税收益，就能覆盖全年软件投入。用系统守底线，让人力做更有价值的利润分析，才是现代电商财务的正解。`,
    ]
      .filter(Boolean)
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  // 最终自动过一遍违禁词与 AI 味清理，确保输出干净可发
  const cleaned = cleanContent(draft, {
    platform: 'all',
    cleanCompliance: true,
    cleanAiFlavor: true,
  });

  return cleaned.cleaned;
}

/**
 * 统一洗稿重构入口（远程 LLM 优先 + 本地深度引擎免 Key 兜底 + 4-gram 原创度校验）
 */
export async function rewriteArticle({
  originalText,
  sourceTitle = '',
  sourceUrl = '',
  mode = 'deep_original',
  brandName = '电商通开票SaaS',
  settings = {},
  llmOverride = {},
}) {
  const safeMode = REWRITE_MODES[mode] ? mode : 'deep_original';
  const modeInfo = REWRITE_MODES[safeMode];
  const config = resolveLlmConfig(settings, llmOverride);

  let rewrittenText = '';
  let usedProvider = 'local';
  let usedModel = 'taxmedia-local-v1';
  let fallbackNotice = '';

  if (config.isRemote) {
    const modeDirectives = {
      deep_original:
        '请彻底打散原文结构与句子表达，以“现象破题→底层财税机理→实操框架→结语”重新撰写一篇原创度超过 85% 的深度文章，严禁照抄原文连续 8 字以上表述。',
      de_ai:
        '请将全文改写为深耕电商财税 8 年的真人财务顾问口吻：短句为主、多用一线账房口语和具体反问，彻底清除“总而言之/综上所述/赋能/抓手/值得注意的是”等 AI 套话。',
      viral_structure:
        '请拆解原文的高传播骨架（痛点钩子、反差案例、分点干货、互动收尾），保留节奏感但完全替换内容措辞与标题，使其成为高收藏率爆款干货。',
      saas_pivot: `请从电商财务开票 SaaS（品牌名：${brandName}）的产品与客户成功视角重构全文，自然融入多店铺数电票批量开具、仅退款自动红冲、500万滚动预警与 XML 电子归档价值，做到专业不生硬、无违规导流词。`,
    };

    const llmRes = await callChatCompletion({
      config,
      systemPrompt: `你是中国大陆电商财税新媒体主编。目标模式：【${modeInfo.name}】。${modeDirectives[safeMode]}
严禁出现大陆平台违禁词（如合理避税/买票/100%/全网第一/加微信/VX/扫码）。直接输出重构后的正文，不要附加多余解释。`,
      userPrompt: `参考标题：${sourceTitle || '无'}\n\n待重构原文：\n${String(originalText || '').slice(0, 6000)}`,
      temperature: 0.75,
      maxTokens: 2800,
    });

    if (llmRes.ok && llmRes.content.length >= 60) {
      rewrittenText = cleanContent(llmRes.content, {
        platform: 'all',
        cleanCompliance: true,
        cleanAiFlavor: safeMode === 'de_ai',
      }).cleaned;
      usedProvider = config.provider;
      usedModel = llmRes.model || config.model;
    } else {
      fallbackNotice = `远程模型（${config.provider}）调用未成功，已自动采用内置本地重构引擎完成洗稿。`;
    }
  }

  if (!rewrittenText) {
    rewrittenText = localRewrite({
      originalText,
      sourceTitle,
      mode: safeMode,
      brandName,
    });
  }

  const ngram = analyzeOriginality(originalText, rewrittenText, { n: 4 });
  const compliance = auditContent(rewrittenText, { platform: 'all' });

  // 提取重构后建议标题，便于一键导入 5 平台工坊
  const firstHeading = rewrittenText
    .split(/\r?\n/)
    .map((l) => l.replace(/^#+\s*/, '').trim())
    .find((l) => l.length >= 6);

  return {
    mode: safeMode,
    modeName: modeInfo.name,
    provider: usedProvider,
    model: usedModel,
    fallbackNotice,
    sourceUrl,
    sourceTitle,
    suggestedTitle: (firstHeading || sourceTitle || '电商财税数电票实操指南').slice(0, 40),
    rewrittenText,
    ngram,
    compliance,
  };
}
