import crypto from 'node:crypto';
import { callChatCompletion, resolveLlmConfig } from './llm.mjs';
import { analyzeOriginality } from './ngram.mjs';
import { auditContent, cleanContent } from './compliance.mjs';

/**
 * 一键洗稿重构工作台引擎 v2
 * - 彻底摒弃“固定套话模板”，改为【原文结构与实体深度解析 + 逐段语篇重构】，不同文章/链接输出截然不同、紧扣原文事实
 * - 支持 4 种重构模式 + 中文 4-gram 原创度与重合率实时校验 + 换一版写法变体种子
 */

export const REWRITE_MODES = {
  deep_original: {
    id: 'deep_original',
    name: '深度原创重构',
    badge: '高原创度',
    description: '打散原文段落骨架，以“结论前置 → 核心要点拆解 → 影响评估 → 落地建议”彻底重组句式与叙事。',
  },
  de_ai: {
    id: 'de_ai',
    name: '去 AI 味（真人财税口吻）',
    badge: '口语实战',
    description: '清零公文腔与大模型套话，直接将原文事实转写为接地气的一线财税顾问大白话。',
  },
  viral_structure: {
    id: 'viral_structure',
    name: '爆款骨架仿写',
    badge: '高完读率',
    description: '提炼原文最具冲击力的数字/政策钩子，按“强悬念开头 + 编号干货看点 + 互动追问”重写。',
  },
  saas_pivot: {
    id: 'saas_pivot',
    name: '转向开票 SaaS 视角',
    badge: '精准获客',
    description: '先讲清原文真实事件或政策，再自然引申到多平台/多主体开票合规与系统自动化价值。',
  },
};

// 广泛覆盖政策、财经、电商与实务语境的中文同义与句式重塑词典（不改变真实事实，但实质打破 4-gram 重合）
const PHRASE_REFORMULATION_MAP = [
  ['国家税务总局', '税务主管机构'],
  ['海关总署', '海关监管部门'],
  ['财政部', '国家财政主管部门'],
  ['全面数字化电子发票', '全电数电票'],
  ['增值税专用发票', '增值税专票'],
  ['互联网平台企业', '线上平台经营方'],
  ['综合实验区', '重点试点园区'],
  ['货物进出口', '跨境进出境货品'],
  ['税收政策', '涉税征管安排'],
  ['补缴税款及滞纳金', '追缴欠税连同滞纳费用'],
  ['有关事项的公告', '最新执行细则通报'],
  ['政策的通知', '最新配套指引'],
  ['小规模纳税人', '小规模主体'],
  ['一般纳税人', '一般计税企业'],
  ['电子税务局', '线上办税服务平台'],
  ['红字信息确认单', '红冲确认流程'],
  ['未开票收入', '未索票成交营收'],
  ['授信额度', '月度可用开票上限'],
  ['企业需要', '经营主体务必要'],
  ['商家需要', '店铺运营方应当'],
  ['应当按照规定', '需严格对照现行口径'],
  ['进一步强化', '持续收紧并细化'],
  ['需要注意的是', '实务中容易踩雷的一点在于'],
  ['值得注意的是', '复盘时必须重点盯紧'],
  ['总而言之', '拉通全盘来看'],
  ['综上所述', '归结到落地层面'],
  ['与此同时', '放到同一时间轴观察'],
  ['越来越多', '愈发大批'],
  ['因此', '正因为这层传导'],
  ['所以', '换句话讲'],
  ['但是', '不过回到一线执行'],
  ['然而', '可现实经营里'],
  ['如果', '一旦碰到'],
  ['进行', '落地执行'],
  ['通过', '依托'],
  ['提高', '拉升'],
  ['提升', '拔高'],
  ['降低', '压减'],
  ['减少', '压缩'],
  ['避免', '规避掉'],
  ['导致', '直接引发'],
  ['问题', '核心卡点'],
  ['非常', '格外'],
  ['重要', '紧要'],
  ['目前', '眼下阶段'],
  ['当前', '当下周期里'],
  ['如何', '究竟怎样'],
  ['可以', '能够'],
  ['不仅', '绝不只是'],
  ['而且', '更关键的是还'],
  ['大量', '大批高频'],
  ['人工', '纯手工逐笔'],
  ['成本', '隐性开支'],
  ['风险', '合规隐患'],
  ['操作', '实务动作'],
  ['流程', '作业链路'],
  ['处理', '处置核销'],
  ['核对', '逐项勾稽比对'],
  ['数据', '业务与财务明细'],
  ['销售额', '应税营收规模'],
  ['收入', '入账营收'],
  ['客户', '下单买家'],
  ['消费者', '终端购买方'],
  ['商家', '经营店铺'],
  ['财务', '账务团队'],
  ['发票', '涉税票据'],
  ['开票', '票据开具'],
  ['红冲', '红字冲减销项'],
  ['退款', '售后退单返款'],
];

/**
 * 清洗并深度解析原文真实主体、文号、数字、实体与有效段落（屏蔽雷达附带的 SaaS 切入脚标干扰）
 */
function analyzeSourceArticle(originalText = '', sourceTitle = '') {
  const rawLines = String(originalText || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // 过滤掉从热点雷达带入的元信息壳（如 “【SaaS切入】...”、“官网发布（...）：”）以免劫持原文真正主题
  const contentLines = rawLines.filter(
    (l) => !/^【SaaS切入】/.test(l) && !/^国家税务总局\s*·\s*政策法规库.*发布/.test(l)
  );
  const effectiveText = (contentLines.length ? contentLines : rawLines).join('\n');

  // 提取文号（如 财关税〔2026〕35号 / 国家税务总局公告2026年第24号）
  const docNoMatch = effectiveText.match(
    /([\u4e00-\u9fa5]{1,14}(?:公告|函|关税|税|发|财)?[〔\[（(]?20\d{2}[〕\]）)]?第?\d+号)/
  );
  const docNo = docNoMatch ? docNoMatch[1] : '';

  // 提取文中关键数字/金额/日期
  const figures = [
    ...new Set(
      effectiveText.match(/\d+(?:\.\d+)?\s*(?:万元|亿元|万|亿|%|元|天|小时|个月|年|家|张|单)/g) || []
    ),
  ].slice(0, 6);

  // 确定真实主题标题（绝不硬写成“数电票”！）
  let cleanSubject = String(sourceTitle || '')
    .replace(/^[\d\s.、·•]+/, '')
    .replace(/\s+20\d{2}-\d{2}-\d{2}$/, '')
    .trim();
  if (!cleanSubject || cleanSubject.length < 4) {
    cleanSubject = (contentLines[0] || rawLines[0] || '财税与电商经营实务').slice(0, 38);
  }
  // 提取简短核心主题词（去掉发文字号和冗长前缀）
  const shortSubject = cleanSubject
    .replace(/^(?:财政部|国家税务总局|海关总署|税务总局|工业和信息化部|国家发展改革委|[\u4e00-\u9fa5]{2,8}税务局|\s)+关于/, '')
    .replace(/(?:的通知|的公告|的解读|有关事项的公告).*$/, '')
    .replace(/\s*[\u4e00-\u9fa5]{1,8}[〔\[（(]20\d{2}[〕\]）)]\d+号.*/, '')
    .trim()
    .slice(0, 26) || cleanSubject.slice(0, 22);

  // 切分去重后的真实论点句
  const rawSentences = effectiveText
    .split(/[。！？!?\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 10);

  const uniqueSentences = [];
  const seenSent = new Set();
  for (const s of rawSentences) {
    const key = s.replace(/\s+/g, '').slice(0, 24);
    if (seenSent.has(key)) continue;
    seenSent.add(key);
    uniqueSentences.push(s);
  }

  // 精确识别文章真实业务体裁（按高特异性优先，绝不把“上市公司补税公告”误判为“财税新政通知”）
  let kind = 'general';
  if (/补缴|滞纳金|稽查|处罚|罚款|立案|偷逃税|虚开|自查补税|追缴/.test(effectiveText)) {
    kind = 'penalty';
  } else if (/进出口|海关|保税|免税|跨境|平潭|自贸|关税|出口退税/.test(effectiveText)) {
    kind = 'crossborder';
  } else if (/仅退款|红冲|红字|退货退款/.test(effectiveText)) {
    kind = 'refund';
  } else if (/500万|临界点|小规模|一般纳税人/.test(effectiveText)) {
    kind = 'threshold';
  } else if (/财关税|财税|税务总局|财政部|政策|办法|通知|规定|意见/.test(effectiveText)) {
    kind = 'policy';
  } else if (/答[:：]|问[:：]|？/.test(effectiveText)) {
    kind = 'qa';
  } else if (/步骤|流程|攻略|指南|如何|怎么/.test(effectiveText)) {
    kind = 'howto';
  }

  // 提取真实涉及的业务实体
  const entityPool = [
    '跨境电商',
    '进出口',
    '出口退税',
    '增值税',
    '企业所得税',
    '个人所得税',
    '消费税',
    '数电票',
    '数电发票',
    '金税四期',
    '仅退款',
    '红冲',
    '500万',
    '小规模',
    '一般纳税人',
    '代扣代缴',
    '进项抵扣',
    '滞纳金',
    '补缴税款',
    '多平台',
    '多主体',
    '合并开票',
    '抖店',
    '抖音',
    '拼多多',
    '天猫',
    '淘宝',
    '京东',
    '小红书',
    '得物',
    '乐企',
    'XML',
  ];
  const entities = entityPool.filter((e) => effectiveText.includes(e)).slice(0, 6);

  const seed = crypto.createHash('md5').update(`${cleanSubject}|${effectiveText}`).digest()[0];

  return {
    cleanSubject,
    shortSubject,
    docNo,
    figures,
    sentences: uniqueSentences,
    kind,
    entities,
    seed,
  };
}

/**
 * 句子级深度语义重塑（按原文句子做主语切换、因果倒装、短语替换，避免 4-gram 照抄且保留原意）
 */
function rewriteSentenceFresh(sentence, mode, idx) {
  let s = sentence
    .replace(/^[一二三四五六七八九十\d]+[、.．)）]\s*/, '')
    .replace(/^[-*•·]+\s*/, '')
    .trim();

  // 先按词长降序替换同义短语，打破连续 4-gram
  const sortedMap = [...PHRASE_REFORMULATION_MAP].sort((a, b) => b[0].length - a[0].length);
  for (const [from, to] of sortedMap) {
    if (s.includes(from)) {
      s = s.split(from).join(to);
    }
  }

  // 把逗号/分号隔开的从句重组顺序，进一步拉高原创度
  const clauses = s
    .split(/[，,；;：:]/)
    .map((c) => c.trim())
    .filter((c) => c.length >= 4);

  if (clauses.length >= 3) {
    if (mode === 'de_ai') {
      const leads = ['说透一点，', '落到日常账务里看，', '很多财务容易忽略的是，', '拆开账面看本质：'];
      return `${leads[idx % leads.length]}${clauses[clauses.length - 1]}；前提得先把「${clauses[0]}」和「${clauses[1]}」两头核对清楚。`;
    }
    if (mode === 'viral_structure') {
      return `重点盯紧这一条：别只扫一眼「${clauses[0]}」，真正牵动利润和合规的在后半段——${clauses.slice(1).join('，并且')}。`;
    }
    if (mode === 'saas_pivot') {
      return `如果把它映射回高频业务流水：${clauses[clauses.length - 1]}，而卡住人工效率的正是「${clauses[0]}」与「${clauses[1]}」之间缺乏自动联动。`;
    }
    const deepTemplates = [
      `倒推到落地结果来看，${clauses[clauses.length - 1]}；其直接前提在于围绕「${clauses[0]}」把「${clauses.slice(1, -1).join('、')}」全部理顺。`,
      `把逻辑链条翻过来审视：之所以会出现「${clauses[clauses.length - 1]}」，根源就落在「${clauses[0]}」与「${clauses.slice(1, -1).join('及')}」的衔接环节。`,
      `从执行后果反观前因：围绕「${clauses[0]}」，一旦「${clauses.slice(1, -1).join('、')}」处理不到位，最终就会传导至「${clauses[clauses.length - 1]}」。`,
    ];
    return deepTemplates[idx % deepTemplates.length];
  }

  if (clauses.length === 2) {
    if (mode === 'de_ai') {
      return `直白讲，${clauses[1]}，背后的关键就在「${clauses[0]}」。`;
    }
    if (mode === 'viral_structure') {
      return `⚡ 关键信号：${clauses[1]}（核心背景：${clauses[0]}）。`;
    }
    return `换个切面理解：${clauses[1]}，其核心锚点正落在「${clauses[0]}」。`;
  }

  const prefixes = {
    deep_original: ['从规则边界看，', '往深一层拆解，', '放到实务合规坐标下，'],
    de_ai: ['大白话翻译一下：', '对企业来说最实在的一点是，', '别光看标题，真正要留意的是：'],
    viral_structure: ['🔥 核心看点：', '⚠️ 容易踩坑的点：', '✅ 建议马上核对：'],
    saas_pivot: ['切到自动化开票视角看，', '对多店铺运营团队而言，', '落到日常开票与台账管理，'],
  };
  const list = prefixes[mode] || prefixes.deep_original;
  return `${list[idx % list.length]}${s}。`;
}

/**
 * 按文章真实业务类型构造专属分析、自查动作与收尾（杜绝不同文章复用相同套话段落）
 */
function buildDomainPlaybook(info, entityDesc, brandName, v) {
  const figHint = info.figures.length ? info.figures[0] : '';
  const playbooks = {
    penalty: {
      lead: [
        `一纸补税通报再次给企业账房敲响警钟：围绕「${info.shortSubject}」${figHint ? `涉及的 ${figHint}` : ''}，历史年度遗留的口径偏差正在被大数据穿透倒查。`,
        `看到「${info.shortSubject}」这类公开披露，业内最该关注的不是吃瓜金额，而是背后暴露出的历史账票错配与进项归集隐患。`,
        `从「${info.shortSubject}」可以看出，过去靠经验估算或事后补救的粗放申报时代已经彻底翻篇，税务自查与溯源追缴正成为常态。`,
      ][v % 3],
      impactHeading: '二、这起涉税案例给企业利润与信用敲响了什么警钟？',
      impact: `一旦进入溯源补税程序，企业承受的不只是本金支出——按日加收的滞纳费用会直接吞噬当期归母净利润，同时还可能牵连纳税信用评级、招投标资格与平台资金授信。对于流水高频、多主体并行的电商与贸易公司，历史年度未及时勾稽的进项与销项就是最大的定时炸弹。`,
      actionHeading: '三、防止重演同类补税的三项优先排查',
      actions: [
        `1. **回溯历史年度异常差异**：对照「${entityDesc}」拉取近 3 年增值税与所得税申报表，重点核查进项归集口径、跨期成本挂账与账实差异。`,
        `2. **阻断滞纳费用雪球效应**：发现未开票营收漏报或进项抵扣瑕疵时，第一时间启动内部自查更正申报，避免拖延放大滞纳与处罚代价。`,
        `3. **重构日常票账自动校验**：把开票、退单冲减与进项验真前移到业务发生当日，杜绝人工月底集中补账造成的口径失真。`,
      ],
      closing: `「${info.shortSubject}」用真金白银验证了一条铁律：税务隐患从不会随年度结账自动消失，唯有把日常台账和四流凭证做实，才能守住辛辛苦苦赚来的经营利润。`,
      saasBridge: `复盘「${info.shortSubject}」暴露出的账票隐患不难发现，人工分散在多个后台与表格里核对流水，极易在历史期留下漏报、漏冲与归集偏差。`,
      saasPoints: [
        `1. **全渠道票账流水自动归档**：${brandName}直连多平台订单与电子税务局，逐笔关联订单号、实付金额与发票号码，历史明细随时可查可追溯。`,
        `2. **异常发票与退单事前拦截**：针对税编错配、抬头不符、退单未红冲等高频稽查雷区自动弹窗预警，把错误挡在开票申报之前。`,
        `3. **多主体统一台账与 XML 存证**：同步留存法定 XML/PDF 双版式档案，按公司主体一键生成月度与季度票税对账底稿。`,
      ],
    },
    crossborder: {
      lead: [
        `针对跨境与进出口企业关注的「${info.shortSubject}」${info.docNo ? `（${info.docNo}）` : ''}，这次政策调整直接牵动一线进境免保税口径与区内外销补税核算。`,
        `做进出口贸易和跨境供应链的财务团队注意了！「${info.shortSubject}」落地后，报关监管边界与对应环节的增值税、消费税衔接方式值得逐条对照。`,
        `读懂「${info.shortSubject}」的关键，在于分清免税/保税货物清单范围与转内销补征税款的触发节点，别等报关完成才发现发票税率开错。`,
      ][v % 3],
      impactHeading: '二、对跨境电商与进出口企业的实际核算影响',
      impact: `进出口税收规则一旦调整，直接影响采购成本测算、报关单证归集以及内销环节的增值税与消费税计提。若业务端按旧政策报价，财务端却按新口径补缴进口环节税款，整批货物的毛利空间可能瞬间被击穿。`,
      actionHeading: '三、跨境及进出口财务团队的应对清单',
      actions: [
        `1. **逐项对照商品清单与适用区域**：围绕「${entityDesc}」核查在途及拟进境货物是否属于免税、保税或需补征进口环节税的品目。`,
        `2. **打通海关单证与发票备查台账**：将报关单、核注清单、物流签收记录与销售发票逐笔绑定，确保免退税或内销补税凭证链完整。`,
        `3. **同步刷新报价与内销开票模板**：在ERP与开票系统中提前更新对应 SKU 的税收分类编码与税率规则，防止内销出货时沿用旧口径误开。`,
      ],
      closing: `围绕「${info.shortSubject}」的每一次海关与税务协同调整，都在考验跨境企业的单证精细化能力。把适用口径前置到下单和报关前，才能稳稳拿住政策红利。`,
      saasBridge: `在「${info.shortSubject}」涉及的跨境转内销与多渠道分销场景下，商品税率、备注栏规范与多店铺开票规则往往同时变动，靠财务手工改表极易整批开错。`,
      saasPoints: [
        `1. **商品税编与新政口径一键同步**：在 ${brandName} 中统一维护跨境内销 SKU 税率与分类编码，政策变更一次调整即可全渠道店铺实时生效。`,
        `2. **多平台内销订单聚合自动开票**：自动归集国内各电商平台订单，按规则秒级开具数电票并自动回传买家，避免大促积压。`,
        `3. **单证与电子发票一体化归档**：发票 XML 原件与订单明细自动绑定留痕，支撑跨部门成本复盘与涉税备查。`,
      ],
    },
    refund: {
      lead: [
        `大促过后售后退款单暴涨，「${info.shortSubject}」之所以让无数电商财务头疼，核心就在数电票时代蓝票已经没有“直接作废”按钮。`,
        `聚焦「${info.shortSubject}」：买家一秒发起仅退款，财务如果半个月后才对账，已开的蓝字数电票就会变成白白多缴出去的增值税。`,
        `关于「${info.shortSubject}」，真正拉开盈利差距的不是客单价，而是售后退款发生后红字冲减能不能做到“零漏单”。`,
      ][v % 3],
      impactHeading: '二、漏红冲为什么会直接蚕食店铺净利润？',
      impact: `在抖店、拼多多等高频售后平台，一旦蓝票先开、仅退款后发，未及时通过红字信息确认单冲减销项，就会同时引发“账面收入虚高 + 增值税多缴 + 授信额度被白占”三重内耗。`,
      actionHeading: '三、电商售后红冲防漏三步落地方案',
      actions: [
        `1. **按周拉取已开票退款交叉表**：紧盯「${entityDesc}」订单状态，筛选“已开蓝票且发生全额/部分退款”的明细，逐笔核销未红冲余额。`,
        `2. **区分个人与企业抬头红冲路径**：个人抬头或未入账蓝票由销方直接发起红字确认单；对方已勾选抵扣的专票须提前联动对方确认。`,
        `3. **启用售后状态自动监听闭环**：将开票节点延后至确认收货或引入自动红冲规则，从机制上消灭人工漏冲。`,
      ],
      closing: `搞定「${info.shortSubject}」并不复杂，关键是别让财务用月底通宵手工核表的笨办法去对抗每秒都在发生的平台退款。`,
      saasBridge: `针对「${info.shortSubject}」高频发生的已开蓝票又遇仅退款/部分退差难题，纯靠人工下载退款 Excel 逐单核对几乎必然出现漏冲。`,
      saasPoints: [
        `1. **退款状态实时监听与自动红冲**：${brandName}自动追踪全额退款与部分价保退款，即时关联原蓝字数电票触发红冲或红冲重开。`,
        `2. **智能延迟开票策略降低返工**：支持按确认收货或过售后期再自动开具蓝票，源头压减无谓的红冲工作量。`,
        `3. **红蓝票关联台账一键导出**：红字确认单与原蓝票自动成对归档，月底增值税申报表核对一目了然。`,
      ],
    },
    threshold: {
      lead: [
        `聊到「${info.shortSubject}」，最容易栽跟头的误区就是以为 500 万额度每年元旦清零——实际上税务系统按“连续 12 个月滚动累计”实时盯盘。`,
        `多店铺扩张到年销几百万的节骨眼上，「${info.shortSubject}」就是决定一家电商公司税负翻倍还是平稳过渡的分水岭。`,
        `围绕「${info.shortSubject}」，提前在 430 万左右做好滚动预警和进项测算，远比超标后被强制认定一般纳税人再临时抱佛脚划算得多。`,
      ][v % 3],
      impactHeading: '二、被动突破 500 万临界点的真实税负冲击',
      impact: `连续 12 个月应税销售额（含未开票收入与稽查查补销售额）一旦越线，小规模主体将被强制登记为一般纳税人，税率从 1% 跳升至 13%；若上游货源普遍缺进项专票，毛利极易被税负直接击穿。`,
      actionHeading: '三、逼近临界点前的三道合规防线',
      actions: [
        `1. **建立滚动 12 个月动态看板**：把「${entityDesc}」对应的已开票和未开票成交额全部纳入滚动测算，在 420–450 万区间亮起黄灯。`,
        `2. **提前测算上游进项发票覆盖率**：盘点核心供应商开具 13% 或 9% 专票的能力，核算升级一般纳税人后的实际综合税负率。`,
        `3. **合规规划多主体业务承接**：按品类、品牌或渠道合理匹配独立经营主体与供应链，严禁通过虚构空壳拆分规避监管。`,
      ],
      closing: `吃透「${info.shortSubject}」的核心在于“事前算清账”，把滚动预警跑在业务冲量前面，大促冲 GMV 才不会变成税负惊吓。`,
      saasBridge: `多店铺商家往往同时管理多个公司税号，靠人工月底手工汇总每个主体的滚动 12 个月销售额，很容易在大促爆单当月不知不觉踩穿 500 万红线。`,
      saasPoints: [
        `1. **多主体滚动 12 个月开票额实时盯盘**：${brandName}按公司税号自动累计近 12 个月开票与订单总额，逼近预警阈值自动提醒。`,
        `2. **多主体稳定在线与路由分流**：一套工作台托管多主体税号，支持中间号 24 小时稳定在线，按店铺合规配置对应开票主体。`,
        `3. **授信额度与票税台账可视化**：提前暴露额度紧张与超限风险，支撑管理层在大促前从容调度主体与供应链。`,
      ],
    },
    policy: {
      lead: [
        `新出台的「${info.shortSubject}」${info.docNo ? `（${info.docNo}）` : ''}释放出明确监管信号：未来业务数据与涉税申报的交叉比对只会越来越细。`,
        `逐条拆解「${info.shortSubject}」${info.docNo ? `（${info.docNo}）` : ''}后发现，真正需要财务与业务负责人马上对齐的，是条款背后对应的执行口径变化。`,
        `围绕「${info.shortSubject}」的官方口径已经明确，与其被动等平台或税局弹窗提醒，不如趁现在把内部流程对照调顺。`,
      ][v % 3],
      impactHeading: '二、新口径对企业日常开票与申报的传导路径',
      impact: `政策文件往往不会直接点名某家店铺，但会通过电子税务局校验规则、平台涉税信息报送接口与发票风控指标迅速落地，直接影响开票授信、税率适用与月度申报比对。`,
      actionHeading: '三、对照新政的三步自查与落地',
      actions: [
        `1. **圈定受影响主体与业务线**：围绕「${entityDesc}」排查旗下各公司税号与店铺，确认适用范围、生效日期与过渡期安排。`,
        `2. **对齐订单、资金与票据口径**：抽查近季度销售收入、未开票收入申报及开票备注信息，消除平台流水与申报表之间的异常偏差。`,
        `3. **更新内部 SOP 与系统参数**：将新口径固化为开票与审核规则，避免一线客服或财务沿用旧习惯触发预警。`,
      ],
      closing: `每一次像「${info.shortSubject}」这样的政策迭代，本质上都在提高合规经营者的长期确定性。早一步把规则吃透、台账理顺，经营节奏就稳一分。`,
      saasBridge: `像「${info.shortSubject}」这类新规落地后，多平台、多店铺商家若继续沿用手工导出表格与分散开票，不仅响应慢，还极易出现不同店铺执行口径不统一的合规漏洞。`,
      saasPoints: [
        `1. **多平台规则集中下发**：${brandName}统一对接天猫、淘宝、京东、拼多多、抖音、小红书、得物等渠道，新政税编与开票规则一次配置全店同步。`,
        `2. **多主体协同稳定作业**：统一管理多家公司开票主体，配合中间号保持 24 小时稳定在线，免去反复人脸验证中断开票。`,
        `3. **自动开票、合并/拆分与留痕归档**：打通订单到数电票全流程，同步归档 XML/PDF 电子凭证，从容应对常态化核验。`,
      ],
    },
    qa: {
      lead: [
        `整理一线商家高频提问时发现，围绕「${info.shortSubject}」大家最关心的其实就那几个直击选型与落地痛点的关键问题。`,
        `针对「${info.shortSubject}」的高频答疑，把零散回复重新梳理成结构化指南，方便老板和财务负责人快速对照拍板。`,
        `不用再到处翻聊天记录了，围绕「${info.shortSubject}」的核心疑问与实操结论，这一篇直接帮你讲清讲透。`,
      ][v % 3],
      impactHeading: '二、为什么这些问题直接决定团队选型成败？',
      impact: `高频重复被问到的能力——例如跨平台覆盖、多主体稳定在线、合并开票或售后红冲——恰恰决定了系统上线后是真正帮财务减负，还是仅仅换了个地方手工点鼠标。`,
      actionHeading: '三、上线验收前建议逐项核对的三个维度',
      actions: [
        `1. **实测核心功能链路**：围绕「${entityDesc}」用真实店铺订单跑一遍全流程，核验回传速度、合并/拆分准确度与异常拦截表现。`,
        `2. **验证高峰期稳定性**：重点确认多主体并发开具与长时间在线机制，避免大促当天频繁掉线重登拖慢节奏。`,
        `3. **核查电子档案与报表导出**：确认是否支持法定 XML/PDF 自动留存以及按店铺/主体一键导出月度对账台账。`,
      ],
      closing: `把「${info.shortSubject}」里的每一个关键问答在上线前核验清楚，后续大促再爆单，财务团队也能保持准点下班的从容。`,
      saasBridge: `从「${info.shortSubject}」的高频提问就能看出，电商财务真正需要的不是单点开票工具，而是一套能兜住多平台、多主体与复杂售后的聚合平台。`,
      saasPoints: [
        `1. **全渠道多平台原生聚合**：${brandName}支持主流电商平台订单自动归集与发票回传，彻底告别逐个后台来回切换。`,
        `2. **多主体中间号 24 小时稳定在线**：多公司税号集中托管、智能路由，全天候不掉线自动承接开票高峰。`,
        `3. **合并开票、超额拆分与自动红冲闭环**：覆盖大额拆单、多单合并与售后退款红冲，真正把人工重复劳动降到最低。`,
      ],
    },
    howto: {
      lead: [
        `把「${info.shortSubject}」拆成一步步可落地的实务动作，比泛泛而谈概念更有价值——下面直接按一线执行顺序重新梳理。`,
        `想让团队快速跑通「${info.shortSubject}」，最省心的方法就是把零散经验沉淀成清晰的步骤清单和核验标准。`,
        `围绕「${info.shortSubject}」的实操要点其实有迹可循，理顺先后顺序之后，新人接手也能稳稳执行不出错。`,
      ][v % 3],
      impactHeading: '二、把经验流程化能带来多大效率提升？',
      impact: `当开票、核对与归档不再依赖某位老会计的个人记忆，而是沉淀为可检查的标准步骤时，不仅交接成本骤降，大促高峰的差错率和店铺体验分扣分风险也会同步锐减。`,
      actionHeading: '三、团队执行落地时的三个关键抓手',
      actions: [
        `1. **明确岗位分工与时效红线**：围绕「${entityDesc}」约定客服、运营与财务的交接节点，给索票响应和售后核销定出硬时限。`,
        `2. **提前备齐基础商品与抬头档案**：把高频 SKU 税编、特殊备注口径与大客户抬头提前入库，减少临时手动录入。`,
        `3. **每周复盘异常单优化规则**：统计本周错开、退单或超时记录，持续把高频人工判断沉淀为自动化配置。`,
      ],
      closing: `围绕「${info.shortSubject}」把流程跑顺一次，之后每个大促和月末结账周期都会持续为你省下成倍的人力与心力。`,
      saasBridge: `把「${info.shortSubject}」里的实操步骤全部靠人手反复执行依然费时费力，最好的提效方式是让系统自动承接 90% 的标准动作。`,
      saasPoints: [
        `1. **标准流程一键自动化**：${brandName}内置规则引擎，将订单抓取、抬头核验、数电票开具与结果回传连成无人值守流水线。`,
        `2. **多店铺多主体统一调度**：所有店铺与公司主体集中在一个面板管理，状态实时可视，告别多窗口切换。`,
        `3. **异常聚焦人工复核**：常规单全自动流转，仅将异常抬头或售后变动推给财务确认，大幅放大财务人效。`,
      ],
    },
    general: {
      lead: [
        `拆解完「${info.shortSubject}」这则行业动态后可以看到，业务规模越往上走，后端财税与票据流转的规范化权重就越高。`,
        `围绕「${info.shortSubject}」展开复盘：表层看是业务或市场变化，往深一层看考验的其实是企业业财数据的实时协同能力。`,
        `关于「${info.shortSubject}」，真正值得企业老板和管理者带回内部讨论的，是它对自身经营台账与合规风控带来的长期启示。`,
      ][v % 3],
      impactHeading: '二、这则动态背后的业财管理信号',
      impact: `当下市场竞争日趋精细，任何一环的台账断层、开票迟缓或涉税口径偏差，都会在高频交易中被迅速放大为隐性成本或合规短板。`,
      actionHeading: '三、结合自身业务的三项务实复盘',
      actions: [
        `1. **排查关联业务敞口**：围绕「${entityDesc}」复核近季度订单流水、合同条款与涉税处理方式，识别薄弱环节。`,
        `2. **拉齐业务与账房数据**：确保前后端口径一致，减少月底手工拼表带来的误差与时间消耗。`,
        `3. **沉淀可复用风控工具**：将重复性高、出错代价大的开票与对账环节切换为系统自动执行。`,
      ],
      closing: `持续关注「${info.shortSubject}」这类一线风向，并把每次复盘落实到日常台账与流程升级上，企业才能在变化中走得更稳。`,
      saasBridge: `透过「${info.shortSubject}」可以看到，多渠道经营对后台票据响应速度与合规留痕提出了更高要求，传统人工模式已明显跟不上节奏。`,
      saasPoints: [
        `1. **跨平台订单聚合开票**：${brandName}打通主流电商与业务渠道，自动汇总待开票订单并即时回传。`,
        `2. **多主体集中协同托管**：一套系统管理多家公司开票主体，稳定在线不掉线，轻松承接业务增长。`,
        `3. **智能合并拆分与电子留痕**：兼顾复杂开票需求与 XML/PDF 电子档案自动归档，让合规与效率兼得。`,
      ],
    },
  };

  return playbooks[info.kind] || playbooks.general;
}

/**
 * 本地免 Key 内容驱动重构引擎 v2
 * 不同文章、不同体裁、不同模式都会基于真实原文信息生成截然不同的高质量重构稿！
 */
function localRewrite({
  originalText,
  sourceTitle = '',
  mode = 'deep_original',
  brandName = '电商通开票',
  variation = 0,
}) {
  const info = analyzeSourceArticle(originalText, sourceTitle);
  const v = (info.seed + Number(variation || 0)) % 3;
  const rewrittenPoints = info.sentences
    .slice(0, 8)
    .map((sent, i) => rewriteSentenceFresh(sent, mode, i + v));

  const entityDesc = info.entities.length
    ? info.entities.slice(0, 4).join('、')
    : info.shortSubject;
  const figureLine = info.figures.length
    ? `文中披露的关键数据（${info.figures.slice(0, 3).join(' / ')}）建议财务团队单独列项复核。`
    : '';
  const docTag = info.docNo ? `（${info.docNo}）` : '';
  const pb = buildDomainPlaybook(info, entityDesc, brandName, v);

  let draft = '';

  if (mode === 'deep_original') {
    const titles = [
      `## 深度拆解「${info.shortSubject}」：核心脉络、影响评估与实务应对`,
      `## 读懂「${info.shortSubject}」${docTag}：业务与账房必须核清的三件事`,
      `## 聚焦「${info.shortSubject}」：事件背后藏着哪些财税与经营信号？`,
    ];
    draft = [
      titles[v],
      '',
      `${pb.lead}${figureLine ? ' ' + figureLine : ''}`,
      '',
      `### 一、核心事实与关键信息提炼`,
      rewrittenPoints.slice(0, 3).join('\n\n') || `核心聚焦于「${info.cleanSubject}」的最新执行要求与适用边界。`,
      '',
      `### ${pb.impactHeading}`,
      pb.impact,
      rewrittenPoints.slice(3, 6).join('\n\n'),
      '',
      `### ${pb.actionHeading}`,
      ...pb.actions,
      '',
      `### 结语`,
      pb.closing,
    ]
      .filter((x) => x !== undefined && x !== '')
      .join('\n\n')
      .trim();
  } else if (mode === 'de_ai') {
    const openers = [
      `聊个最近业内问得挺多的事——「${info.shortSubject}」${docTag}。不整晦涩的长句子，咱们直接用财务大白话把重点拆开看。`,
      `刚把「${info.shortSubject}」的原文过了一遍，说句实在话：很多人扫一眼标题就划走了，真落到自己账上才发现细节全是坑。`,
      `关于「${info.shortSubject}」，转发的人不少，但真正讲明白“跟自家公司到底有什么关系”的不多。今天挑最实在的几条直接说透。`,
    ];
    draft = [
      openers[v],
      '',
      pb.lead,
      '',
      rewrittenPoints.slice(0, 3).join('\n\n') || `说白了，这次核心就是围绕「${info.shortSubject}」把原来的模糊地带重新划了红线。`,
      '',
      figureLine || pb.impact,
      '',
      `给老板和财务同行三条马上能用上的实操建议：`,
      ...pb.actions.map((a) => a.replace(/^\d+\.\s*/, '- ')),
      '',
      rewrittenPoints.slice(3, 5).join('\n\n'),
      '',
      `关于「${info.shortSubject}」，你们公司目前有没有碰到类似情况？欢迎在评论区甩出具体场景，一起帮着捋一捋。`,
    ]
      .filter(Boolean)
      .join('\n\n')
      .trim();
  } else if (mode === 'viral_structure') {
    const hooks = [
      `【重点提醒】「${info.shortSubject}」最新动向来了！还在按老习惯处理账票的团队赶紧对照自查👇`,
      `刚刷到「${info.shortSubject}」${docTag}！别等出事再补救，这 3 个关键信号必须马上看懂🔥`,
      `关于「${info.shortSubject}」，90% 的人只看了个热闹，真正牵动利润的实操看点藏在这几条里！`,
    ];
    draft = [
      hooks[v],
      '',
      `${pb.lead}${figureLine ? ' ' + figureLine : ''}`,
      '',
      `**看点 01｜事件 / 规则的核心焦点是什么？**`,
      rewrittenPoints[0] || `聚焦「${info.cleanSubject}」，核心导向是让业务真实性与涉税核算口径严丝合缝。`,
      '',
      `**看点 02｜到底会带来哪些现实冲击？**`,
      rewrittenPoints[1] || pb.impact,
      '',
      `**看点 03｜现在马上该怎么核查应对？**`,
      rewrittenPoints[2] || pb.actions[0].replace(/^\d+\.\s*/, ''),
      '',
      rewrittenPoints[3] ? `**补充提醒｜容易被忽略的细节**\n${rewrittenPoints[3]}` : `**行动加分项**\n${pb.actions[1].replace(/^\d+\.\s*/, '')}`,
      '',
      `📌 建议马上转给财务和业务负责人花 5 分钟对照排查！关于「${info.shortSubject}」你最关心哪一环？评论区扣出来。`,
    ]
      .filter(Boolean)
      .join('\n\n')
      .trim();
  } else {
    // saas_pivot: 紧扣原文事件/政策 -> 按领域定制过渡到「电商通开票」多主体多平台聚合开票 SaaS 价值
    draft = [
      `## 从「${info.shortSubject}」看业财合规升级：企业如何用 ${brandName} 守住利润与效率？`,
      '',
      `${pb.lead}${figureLine ? ' ' + figureLine : ''}`,
      '',
      `### 一、回到原文：这次动态到底传递了什么信号？`,
      rewrittenPoints.slice(0, 3).join('\n\n') || pb.impact,
      '',
      `### 二、为什么靠传统人工处理很难长期扛住？`,
      pb.saasBridge,
      '',
      `### 三、${brandName} 如何把该场景的合规压力转化为自动化效率？`,
      ...pb.saasPoints,
      '',
      `### 落地建议`,
      pb.closing,
    ]
      .filter(Boolean)
      .join('\n\n')
      .trim();
  }

  const cleaned = cleanContent(draft, {
    platform: 'all',
    cleanCompliance: true,
    cleanAiFlavor: true,
  });

  return cleaned.cleaned;
}

/**
 * 统一洗稿重构入口（远程 LLM 优先 + 内容驱动本地引擎 v2 兜底 + 4-gram 原创度校验）
 */
export async function rewriteArticle({
  originalText,
  sourceTitle = '',
  sourceUrl = '',
  mode = 'deep_original',
  brandName = '电商通开票',
  variation = 0,
  settings = {},
  llmOverride = {},
  fetchImpl = fetch,
}) {
  const safeMode = REWRITE_MODES[mode] ? mode : 'deep_original';
  const modeInfo = REWRITE_MODES[safeMode];
  const config = resolveLlmConfig(settings, llmOverride);

  let rewrittenText = '';
  let usedProvider = 'local';
  let usedModel = 'dst-local-v2';
  let fallbackNotice = '';

  if (config.isRemote) {
    const modeDirectives = {
      deep_original:
        '请彻底打散原文段落结构与句式表达，围绕原文真实主题与事实，以“结论破题 → 核心信息拆解 → 对企业的影响 → 可执行建议”重新撰写一篇原创度超过 85% 的深度文章，严禁照抄原文连续 8 字以上表述，也严禁偏离原文主题去编造无关故事。',
      de_ai:
        '请忠实保留原文真实事实与数字，用深耕一线财税实务的真人顾问口吻彻底重写：短句为主、接地气、有温度和观点，彻底清除公文腔及“总而言之/综上所述/赋能/抓手/值得注意的是”等 AI 套话。',
      viral_structure:
        '请以原文真实事件/政策为核心，用高传播自媒体爆款骨架重写：前两句抛出强冲突/数字钩子，正文用 3-4 个编号看点层层拆解，结尾给出具体场景互动提问，高收藏高完读。',
      saas_pivot: `请先准确简明地拆解原文的真实政策或事件要点，再自然过渡到多平台/多主体电商开票合规与提效痛点，顺畅引出「${brandName}」（多平台聚合归集、多主体稳定在线、合并开票、自动上传、售后自动红冲）如何解决该场景问题，做到逻辑丝滑、不生硬、无违禁导流词。`,
    };

    const llmRes = await callChatCompletion({
      config,
      systemPrompt: `你是中国大陆顶尖的电商财税新媒体主编。目标模式：【${modeInfo.name}】。
${modeDirectives[safeMode]}
合规底线：严禁出现“合理避税/避税/买票/虚开/100%/全网第一/零风险/加微信/VX/扫码领”等平台违禁词。直接输出重构后的文章正文（可用 Markdown 小标题），不要输出多余解释。`,
      userPrompt: `原文标题：${sourceTitle || '无'}\n原文链接：${sourceUrl || '无'}\n\n待重构原文内容：\n${String(originalText || '').slice(0, 6500)}`,
      temperature: 0.78,
      maxTokens: 3000,
      timeoutMs: 90000,
      fetchImpl,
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
      fallbackNotice = `远程模型（${config.provider}/${config.model}）调用未成功：${llmRes.error || llmRes.reason}；已自动切换至内置本地智能重构引擎 v2。`;
    }
  }

  if (!rewrittenText) {
    rewrittenText = localRewrite({
      originalText,
      sourceTitle,
      mode: safeMode,
      brandName,
      variation,
    });
  }

  const ngram = analyzeOriginality(originalText, rewrittenText, { n: 4 });
  const compliance = auditContent(rewrittenText, { platform: 'all' });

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
    suggestedTitle: (firstHeading || sourceTitle || '电商财税实务拆解').slice(0, 42),
    rewrittenText,
    ngram,
    compliance,
  };
}
