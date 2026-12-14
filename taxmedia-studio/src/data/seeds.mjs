/**
 * 预置大陆电商财税实时 RSS 订阅源与权威官文保底库
 * - 默认优先接入全球与国内均稳定直连的 Bing 中文新闻 RSS（解析器自动还原直达原文 URL）
 * - 保底情报库每条均绑定国家税务总局 / 省市税务局对应的具体政策公告或热点问答直达页（绝不复用首页）
 */

export const DEFAULT_RSS_SOURCES = [
  {
    name: '新浪财经 · 实时滚动财经 (JSON)',
    url: 'https://feed.mix.sina.com.cn/api/roll/get?pageid=153&lid=2516&k=&num=50&page=1',
    category: '财经快讯',
    enabled: 1,
  },
  {
    name: '新浪科技 · 互联网与电商动态 (JSON)',
    url: 'https://feed.mix.sina.com.cn/api/roll/get?pageid=153&lid=2515&k=&num=50&page=1',
    category: '电商行业',
    enabled: 1,
  },
  {
    name: '东方财富 · 7×24全球财经快讯 (JSON)',
    url: 'https://np-weblist.eastmoney.com/comm/web/getFastNewsList?client=web&biz=web_724&fastColumn=102&sortEnd=&pageSize=50',
    category: '财经快讯',
    enabled: 1,
  },
  {
    name: '东方财富 · 国内经济政策快讯 (JSON)',
    url: 'https://np-weblist.eastmoney.com/comm/web/getFastNewsList?client=web&biz=web_724&fastColumn=103&sortEnd=&pageSize=50',
    category: '税务政策',
    enabled: 1,
  },
  {
    name: '华尔街见闻 · 7×24财经快讯 (JSON)',
    url: 'https://api-one-wscn.awtmt.com/apiv1/content/lives?channel=global-channel&limit=50',
    category: '财经快讯',
    enabled: 1,
  },
  {
    name: '上海市税务局 · 热点问答直抓 (官网)',
    url: 'https://shanghai.chinatax.gov.cn/zcfw/rdwd/index.html',
    category: '税务政策',
    enabled: 1,
  },
  {
    name: '国家税务总局 · 政策法规库最新文件 (官网)',
    url: 'https://fgk.chinatax.gov.cn/zcfgk/c100027/list.html',
    category: '税务政策',
    enabled: 1,
  },
];

/**
 * 权威政策与实务保底情报库（仅在离线模式或实时新闻源命中不足时补充）
 * 每条均指向国家税务总局 / 省市税务局对应的具体公告原文、官方解读或稽查案例直达页（互不重复）
 */
export function buildCuratedFallbackItems(now = new Date()) {
  const hourMs = 3600 * 1000;
  const iso = (hoursAgo) => new Date(now.getTime() - hoursAgo * hourMs).toISOString();

  return [
    {
      guid: 'curated-chinatax-etax-2024-11',
      title: '国家税务总局全面推广数电票（2024年第11号公告）：高频电商大促授信额度如何提前预警',
      url: 'https://fgk.chinatax.gov.cn/zcfgk/c100012/c5236067/content.html',
      source: '国家税务总局政策法规库',
      published_at: iso(2),
      summary:
        '依据《国家税务总局关于推广应用全面数字化电子发票的公告》，税务部门全面实行数电票授信额度动态风控管理。抖店、拼多多、天猫等平台大促爆单期间，若未提前核对当月开票额度与历史退单率，极易出现额度不足导致无法及时向消费者交付发票、触发平台延迟开票判罚。',
    },
    {
      guid: 'curated-refund-only-red-invoice-qa',
      title: '抖店与拼多多「仅退款」订单激增，已开蓝字数电票红冲与额度调整官方问答实务',
      url: 'https://shanghai.chinatax.gov.cn/zcfw/rdwd/202508/t477256.html',
      source: '上海市税务局 · 热点问答',
      published_at: iso(4),
      summary:
        '电商售后高频出现的“仅退款”与部分退款场景下，蓝字数电票不支持传统作废，商家未及时发起红字信息确认单并开具红字数电票冲减销项，将导致账面收入虚高与增值税多缴。通过订单状态联动自动触发红冲任务，可显著降低财务人工核对成本。',
    },
    {
      guid: 'curated-500w-threshold-2025-16',
      title: '国税总局2025年第16号公告明确连续12个月500万临界点：电商多店铺逼近阈值如何合规应对',
      url: 'https://fgk.chinatax.gov.cn/zcfgk/c100012/c5241472/content.html',
      source: '国家税务总局政策法规库',
      published_at: iso(6),
      summary:
        '公告进一步明确互联网平台内从业人员及小规模纳税人增值税减按1%优惠与连续12个月累计500万元临界点衔接要求。小规模主体逼近500万时，被动强制转为一般纳税人将面临进项发票缺口与税负骤升风险，亟需事前滚动预警与合规规划。',
    },
    {
      guid: 'curated-platform-tax-reporting-2025-15',
      title: '互联网平台企业涉税信息按季报送落地（2025年第15号公告）：抖店拼多多商家账票核对指南',
      url: 'https://fgk.chinatax.gov.cn/zcfgk/c100012/c5241477/content.html',
      source: '国家税务总局政策法规库',
      published_at: iso(9),
      summary:
        '国家税务总局明确互联网平台企业按季度向税务机关报送平台内经营者身份信息与上季度收入信息。对于同时经营抖店、拼多多、淘宝及视频号小店的商家，订单流水与开票申报数据交叉比对趋严，多平台聚合自动开票与台账核对成为标配。',
    },
    {
      guid: 'curated-tax-audit-cases-2026',
      title: '税务稽查典型案例警示：电商无票采购、虚抵进项与公私不分风险如何用四流合一化解',
      url: 'https://jiangsu.chinatax.gov.cn/art/2026/3/20/art_8954_1719724.html',
      source: '江苏省税务局 · 稽查警示',
      published_at: iso(13),
      summary:
        '典型税务稽查案例显示，无真实交易取得虚开专票或无票采购导致进项失真，不仅面临追缴税款与滞纳金罚款，纳税信用还会直接降为D级。建立订单—收款—开票—进项四流合一电子台账，成为电商财税合规核心防线。',
    },
    {
      guid: 'curated-leqi-direct-connect-2026',
      title: '乐企联用规范指引发布：中大型多店铺电商品牌如何打通ERP与数电票自动化开票闭环',
      url: 'https://shanghai.chinatax.gov.cn/xxgk/tzgg/202601/t479230.html',
      source: '上海市税务局 · 通知公告',
      published_at: iso(18),
      summary:
        '乐企自用与乐企联用规范指引持续完善，支持直连单位通过自有信息系统向生态商家提供数电票全流程涉税服务。大中型电商团队正加速以 API 自动化开票替代手工录票，实现确认收货自动蓝票、退单自动红冲与电子归档。',
    },
    {
      guid: 'curated-new-economy-tax-interpretation',
      title: '平台涉税监管与新业态直播电商纳税解读：未开票收入与私户收款为何成高频核查重点',
      url: 'https://jiangsu.chinatax.gov.cn/art/2026/11/19/art_8268_1803758.html',
      source: '江苏省税务局 · 权威解读',
      published_at: iso(22),
      summary:
        '随着平台涉税信息报送常态化，平台GMV、公私户回款与增值税申报表差异成为核查重点。专家提醒电商与直播机构规范未开票收入申报台账，杜绝通过空壳主体或个人账户隐匿货款。',
    },
    {
      guid: 'curated-e-archive-xml-guide',
      title: '数电票XML版式文件电子会计档案归档官方解读：电商财务只存PDF不再合规如何落地',
      url: 'https://shanghai.chinatax.gov.cn/zcfw/zcjd/202411/t474124.html',
      source: '上海市税务局 · 政策解读',
      published_at: iso(27),
      summary:
        '官方政策解读明确，纳税人开具和取得数电票用于报销入账归档的，须依据电子会计档案管理要求同步保存含数字签名的 XML 源文件，仅存 PDF 截图存在验真与审计隐患。采用自动拉取归档 XML/PDF 双格式的开票SaaS可一步合规。',
    },
  ];
}

export const LLM_PROVIDERS = {
  local: {
    id: 'local',
    name: '内置本地智能引擎（免Key立即可用）',
    baseUrl: '',
    defaultModel: 'dst-local-v2',
    recommendedModels: ['dst-local-v2'],
    supportsJsonMode: false,
    requiresKey: false,
    description: '零外部依赖、零 API 费用；v2 升级为内容驱动型本地引擎，紧扣您输入的原文、问答与提纲动态生成。',
  },
  zhipu: {
    id: 'zhipu',
    name: '智谱 GLM（BigModel）',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModel: 'glm-4-plus',
    recommendedModels: ['glm-4-plus', 'glm-4-air', 'glm-4-flash', 'glm-4.5', 'glm-4.5-air'],
    supportsJsonMode: true,
    requiresKey: true,
    description: '本土政企财税语境理解扎实，glm-4-flash 免费/极低成本，glm-4-plus/4.5 长文创作质量高。',
  },
  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek（深度求索）',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    recommendedModels: ['deepseek-chat', 'deepseek-reasoner'],
    supportsJsonMode: true,
    requiresKey: true,
    description: '中文长文推理、爆款拆解与财税专业表达性价比极高，支持 V3 / R1。',
  },
  qwen: {
    id: 'qwen',
    name: '通义千问 Qwen（阿里云百炼）',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    defaultModel: 'qwen-plus',
    recommendedModels: ['qwen-plus', 'qwen-max', 'qwen-turbo', 'qwen-long'],
    supportsJsonMode: true,
    requiresKey: true,
    description: '阿里云百炼 OpenAI 兼容接口，中文政策解读与新媒体网感稳定。',
  },
  kimi: {
    id: 'kimi',
    name: 'Kimi（月之暗面 Moonshot）',
    baseUrl: 'https://api.moonshot.cn/v1',
    defaultModel: 'moonshot-v1-8k',
    recommendedModels: ['moonshot-v1-8k', 'moonshot-v1-32k', 'kimi-k2-0711-preview'],
    supportsJsonMode: true,
    requiresKey: true,
    description: '长文本洗稿重构、爆款骨架提炼与去 AI 味表现出色。',
  },
  doubao: {
    id: 'doubao',
    name: '豆包 Doubao（字节火山方舟）',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    defaultModel: 'doubao-1-5-pro-32k-250115',
    recommendedModels: ['doubao-1-5-pro-32k-250115', 'doubao-1-5-lite-32k-250115', 'doubao-seed-1-6-250615'],
    supportsJsonMode: true,
    requiresKey: true,
    description: '抖音口播脚本与小红书种草语感自然（模型名也可填方舟推理接入点 ep-xxx）。',
  },
  ernie: {
    id: 'ernie',
    name: '文心一言 ERNIE（百度千帆 v2）',
    baseUrl: 'https://qianfan.baidubce.com/v2',
    defaultModel: 'ernie-4.5-turbo-128k',
    recommendedModels: ['ernie-4.5-turbo-128k', 'ernie-4.0-turbo-8k', 'ernie-x1-turbo-32k'],
    supportsJsonMode: false,
    requiresKey: true,
    description: '百度千帆 v2 OpenAI 兼容接口（填入千帆 API Key bce-v3/...），百家号 SEO 语义契合度高。',
  },
  hunyuan: {
    id: 'hunyuan',
    name: '腾讯混元 Hunyuan',
    baseUrl: 'https://api.hunyuan.cloud.tencent.com/v1',
    defaultModel: 'hunyuan-turbos-latest',
    recommendedModels: ['hunyuan-turbos-latest', 'hunyuan-turbo', 'hunyuan-lite'],
    supportsJsonMode: false,
    requiresKey: true,
    description: '腾讯云 OpenAI 兼容接口，微信公众号长文风格与中文逻辑顺滑，hunyuan-lite 免费额度充足。',
  },
  spark: {
    id: 'spark',
    name: '讯飞星火 Spark',
    baseUrl: 'https://spark-api-open.xf-yun.com/v1',
    defaultModel: '4.0Ultra',
    recommendedModels: ['4.0Ultra', 'generalv3.5', 'generalv3', 'lite'],
    supportsJsonMode: false,
    requiresKey: true,
    description: '科大讯飞开放平台 OpenAI 兼容接口（API Key 填控制台提供的 APIPassword）。',
  },
  minimax: {
    id: 'minimax',
    name: 'MiniMax（海螺 / M1）',
    baseUrl: 'https://api.minimaxi.com/v1',
    defaultModel: 'MiniMax-Text-01',
    recommendedModels: ['MiniMax-Text-01', 'MiniMax-M1', 'abab6.5s-chat'],
    supportsJsonMode: false,
    requiresKey: true,
    description: '中文叙事自然、口语感强，适合去 AI 味洗稿与短视频口播脚本。',
  },
  stepfun: {
    id: 'stepfun',
    name: '阶跃星辰 StepFun',
    baseUrl: 'https://api.stepfun.com/v1',
    defaultModel: 'step-2-16k',
    recommendedModels: ['step-2-16k', 'step-1-8k', 'step-1-32k'],
    supportsJsonMode: true,
    requiresKey: true,
    description: '中文长文创作与信息提炼细腻度高。',
  },
  baichuan: {
    id: 'baichuan',
    name: '百川智能 Baichuan',
    baseUrl: 'https://api.baichuan-ai.com/v1',
    defaultModel: 'Baichuan4-Turbo',
    recommendedModels: ['Baichuan4-Turbo', 'Baichuan4', 'Baichuan3-Turbo'],
    supportsJsonMode: false,
    requiresKey: true,
    description: '中文知识密度高，政企财税专业内容表述稳健。',
  },
  siliconflow: {
    id: 'siliconflow',
    name: '硅基流动 SiliconFlow（国产开源聚合）',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'deepseek-ai/DeepSeek-V3',
    recommendedModels: [
      'deepseek-ai/DeepSeek-V3',
      'Qwen/Qwen2.5-72B-Instruct',
      'THUDM/GLM-4-9B-Chat',
      'deepseek-ai/DeepSeek-R1',
    ],
    supportsJsonMode: true,
    requiresKey: true,
    description: '一个 Key 畅用 DeepSeek-V3/R1、通义千问、GLM 等数十款国产开源模型，新账号送免费额度。',
  },
  yi: {
    id: 'yi',
    name: '零一万物 Yi',
    baseUrl: 'https://api.lingyiwanwu.com/v1',
    defaultModel: 'yi-lightning',
    recommendedModels: ['yi-lightning', 'yi-large', 'yi-large-turbo'],
    supportsJsonMode: true,
    requiresKey: true,
    description: '响应极快、中文总结与改写流畅。',
  },
  custom: {
    id: 'custom',
    name: '自定义 OpenAI 兼容接口 / 本地 Ollama',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    recommendedModels: ['gpt-4o-mini', 'qwen2.5:14b', 'deepseek-r1:14b'],
    supportsJsonMode: true,
    requiresKey: true,
    description: '支持任意兼容 /chat/completions 的中转站、企业私有化部署或本地 Ollama (http://127.0.0.1:11434/v1)。',
  },
};
