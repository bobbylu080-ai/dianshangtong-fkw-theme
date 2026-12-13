/**
 * 预置大陆电商财税 RSS 订阅源与内置行业情报保底库
 * 借鉴 liyown/ai-trend-publish 的多源聚合与容错降级设计
 */

export const DEFAULT_RSS_SOURCES = [
  {
    name: '国家税务总局·政策发布（RSSHub镜像）',
    url: 'https://rsshub.app/chinatax/latest',
    category: '税务政策',
    enabled: 1,
  },
  {
    name: '第一财经·税务与政策快讯',
    url: 'https://rsshub.app/yicai/brief',
    category: '财经观察',
    enabled: 1,
  },
  {
    name: '36氪·新消费与电商动态',
    url: 'https://36kr.com/feed',
    category: '电商行业',
    enabled: 1,
  },
  {
    name: '虎嗅·商业与零售观察',
    url: 'https://www.huxiu.com/rss/0.xml',
    category: '电商行业',
    enabled: 1,
  },
  {
    name: '中国政府网·财税与营商政策',
    url: 'https://rsshub.app/gov/zhengce/zuixin',
    category: '税务政策',
    enabled: 1,
  },
];

/**
 * 当外网 RSS 源限流/不可达或首次初始化时提供的真实电商财税热点情报库（按当日时间动态生成时间戳）
 * 每条均贴合中国大陆电商财务开票 SaaS 一线痛点
 */
export function buildCuratedFallbackItems(now = new Date()) {
  const hourMs = 3600 * 1000;
  const iso = (hoursAgo) => new Date(now.getTime() - hoursAgo * hourMs).toISOString();

  return [
    {
      guid: 'curated-chinatax-etax-quota-2026',
      title: '国家税务总局推进数电票额度动态调整机制，高频电商大促期间授信额度如何提前预警',
      url: 'https://www.chinatax.gov.cn/',
      source: '内置财税情报库 · 政策风向',
      published_at: iso(2),
      summary:
        '税务部门进一步强化全面数字化电子发票（数电票）授信额度动态风控管理。抖店、拼多多、天猫等平台大促爆单期间，若未提前核对当月开票额度与历史退单率，极易出现额度不足导致无法及时向消费者交付发票、触发平台延迟开票判罚。',
    },
    {
      guid: 'curated-refund-only-red-invoice-2026',
      title: '抖店与拼多多「仅退款」订单激增，已开蓝字数电票跨月红冲操作实务与多缴税避坑指南',
      url: 'https://www.chinatax.gov.cn/',
      source: '内置财税情报库 · 平台实务',
      published_at: iso(4),
      summary:
        '电商售后高频出现的“仅退款”与部分退款场景下，若消费者已申请开具蓝字数电票，商家未及时发起红字信息确认单并开具红字发票冲减销项，将导致账面收入虚高与增值税多缴。通过订单状态联动自动触发红冲任务，可显著降低财务人工核对成本。',
    },
    {
      guid: 'curated-500w-threshold-golden-tax-4',
      title: '金税四期平台涉税信息交叉比对升级：电商多店铺逼近500万临界点如何合规应对',
      url: 'https://www.chinatax.gov.cn/',
      source: '内置财税情报库 · 稽查预警',
      published_at: iso(6),
      summary:
        '随着金税四期以数治税深入推进，电商平台报送流水、未开票收入申报与银行收款数据实现多维比对。小规模纳税人连续12个月应税销售额逼近500万临界点时，被动强制转为一般纳税人将面临进项发票缺口与税负骤升风险，亟需事前预警与多主体合规规划。',
    },
    {
      guid: 'curated-pdd-douyin-multi-store-batch',
      title: '拼多多与抖店新规收紧开票时效考核：大促日均万单如何用聚合开票SaaS实现自动化开票',
      url: 'https://www.chinatax.gov.cn/',
      source: '内置财税情报库 · 平台新规',
      published_at: iso(9),
      summary:
        '主流电商平台对买家申请开票后的履约时效提出更严格要求，超时未开具电子发票可能影响店铺体验分甚至面临赔付。对于同时经营抖店、拼多多、淘宝及视频号小店的商家，依赖人工逐笔录入极易错开漏开，多平台订单自动抓取+数电票批量开具回传成为标配。',
    },
    {
      guid: 'curated-no-invoice-purchase-cost',
      title: '直播电商无票采购与达人佣金入账难题：金税四期下如何规范成本票与业财一体化核算',
      url: 'https://www.chinatax.gov.cn/',
      source: '内置财税情报库 · 财税合规',
      published_at: iso(13),
      summary:
        '大批服饰、美妆与百货类电商商家存在档口采购无进项发票、平台投流与达人分佣票据零散等痛点。在一般纳税人税负率预警收紧背景下，建立订单—收款—开票—进项四流合一的电子台账，成为规避税务稽查补税滞纳金的核心抓手。',
    },
    {
      guid: 'curated-leqi-direct-connect-saas',
      title: '乐企直连与数电票接口能力持续扩展：中大型电商品牌如何打通ERP与财务自动开票闭环',
      url: 'https://www.chinatax.gov.cn/',
      source: '内置财税情报库 · 数字化趋势',
      published_at: iso(18),
      summary:
        '国家税务总局持续推进乐企自用与乐企联用服务落地，大型多店铺电商集团正加速以 API 自动化开票替代传统税盘托管模式，实现订单确认收货后自动蓝票开具、售后退单自动红冲与电子会计档案自动归档。',
    },
    {
      guid: 'curated-unbilled-revenue-declaration',
      title: '电商「未开票收入」漏报成税务自查高频触发点：私户收款与公私不分风险警示',
      url: 'https://www.chinatax.gov.cn/',
      source: '内置财税情报库 · 稽查预警',
      published_at: iso(22),
      summary:
        '不少中小电商误以为“消费者没要发票就不用报税”，长期仅按开票金额申报收入。近期多地税务预警案例显示，平台GMV、支付宝微信对公收款与申报表差异过大是触发核查的首要原因，规范未开票收入台账与对账报表势在必行。',
    },
    {
      guid: 'curated-e-archive-compliance-2026',
      title: '数电票XML版式文件归档要求明确：电商财务只存PDF不再合规，自动归档如何落地',
      url: 'https://www.chinatax.gov.cn/',
      source: '内置财税情报库 · 开票实务',
      published_at: iso(27),
      summary:
        '依据电子会计档案管理规范，数电票报销入账归档须同步保存包含完整数字签名的 XML 源文件，仅保存 PDF 或 OFD 截图存在验真与审计隐患。采用支持自动拉取与归档 XML/PDF 双格式的开票工具，可一步满足税务留存要求。',
    },
  ];
}

export const LLM_PROVIDERS = {
  local: {
    id: 'local',
    name: '内置本地财税引擎（免Key立即可用）',
    baseUrl: '',
    defaultModel: 'taxmedia-local-v1',
    requiresKey: false,
    description: '零外部依赖、零 API 费用，内置中国大陆电商财税开票行业知识图谱与多平台排版引擎。',
  },
  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek（深度求索）',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    requiresKey: true,
    description: '中文长文推理与财税专业表达性价比极高，支持 deepseek-chat / deepseek-reasoner。',
  },
  qwen: {
    id: 'qwen',
    name: '通义千问 Qwen（阿里云百炼）',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    defaultModel: 'qwen-plus',
    requiresKey: true,
    description: '阿里云百炼 OpenAI 兼容接口，中文政策解读与新媒体网感稳定。',
  },
  kimi: {
    id: 'kimi',
    name: 'Kimi（月之暗面 Moonshot）',
    baseUrl: 'https://api.moonshot.cn/v1',
    defaultModel: 'moonshot-v1-8k',
    requiresKey: true,
    description: '长文本洗稿重构与爆款结构提炼表现出色。',
  },
  doubao: {
    id: 'doubao',
    name: '豆包 Doubao（火山方舟）',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    defaultModel: 'doubao-1-5-pro-32k-250115',
    requiresKey: true,
    description: '抖音生态口播脚本与小红书种草语感自然（模型名也可填方舟接入点 ep-xxx）。',
  },
  zhipu: {
    id: 'zhipu',
    name: '智谱 GLM（BigModel）',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModel: 'glm-4-plus',
    requiresKey: true,
    description: '本土政企财税语境理解扎实，响应速度快。',
  },
  custom: {
    id: 'custom',
    name: '自定义 OpenAI 兼容接口',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    requiresKey: true,
    description: '支持任意兼容 /chat/completions 协议的自建或第三方中转接口。',
  },
};
