import { callChatCompletion, extractJsonObject, resolveLlmConfig } from './llm.mjs';
import { auditContent, cleanContent } from './compliance.mjs';

/**
 * 五平台一键图文与卡片工坊生成引擎（借鉴 threerocks/article2media 多端适配思想）
 * 支持：小红书 / 抖音（图文+60秒口播） / 微信公众号（全内联style+900x383头图） / 百家号（百度SEO+合规清理） / 搜狐号（财经观察）
 * 既支持 DeepSeek/通义千问/Kimi/豆包/智谱GLM，又内置无 Key 立即可用的电商财税本地引擎
 */

export const WECHAT_THEMES = {
  blue: {
    id: 'blue',
    name: '财税智库蓝',
    primary: '#1D4ED8',
    primarySoft: '#EFF6FF',
    border: '#BFDBFE',
    accent: '#0F766E',
    text: '#1F2937',
    muted: '#6B7280',
    tableHeadBg: '#1E3A8A',
  },
  crimson: {
    id: 'crimson',
    name: '政策研报红',
    primary: '#B91C1C',
    primarySoft: '#FEF2F2',
    border: '#FECACA',
    accent: '#9A3412',
    text: '#1F2937',
    muted: '#6B7280',
    tableHeadBg: '#991B1B',
  },
  ink: {
    id: 'ink',
    name: '极简商务墨',
    primary: '#111827',
    primarySoft: '#F3F4F6',
    border: '#D1D5DB',
    accent: '#0369A1',
    text: '#1F2937',
    muted: '#6B7280',
    tableHeadBg: '#1F2937',
  },
};

/**
 * 严格约束小红书标题不超过 20 字（按 Unicode 字符数计数）
 */
export function fitXhsTitle(rawTitle = '', fallback = '电商数电票开票避坑指南') {
  const clean = String(rawTitle || fallback)
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, '')
    .trim();
  const chars = [...clean];
  if (chars.length <= 20) return clean;
  // 优先去掉冒号/破折号后冗余副标题再截断
  const splitParts = clean.split(/[：:｜|—\-？?！!]/).filter(Boolean);
  if (splitParts.length > 0 && [...splitParts[0]].length >= 10 && [...splitParts[0]].length <= 20) {
    return splitParts[0];
  }
  return chars.slice(0, 19).join('') + '！';
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 渲染微信公众号 100% 全内联 style HTML（复制粘贴到 mp.weixin.qq.com 绝不丢失排版）
 */
export function renderWechatInlineHtml(doc, themeId = 'blue') {
  const t = WECHAT_THEMES[themeId] || WECHAT_THEMES.blue;
  const sectionsHtml = (doc.sections || [])
    .map((sec, idx) => {
      const num = String(idx + 1).padStart(2, '0');
      const paras = (sec.paragraphs || [])
        .map(
          (p) =>
            `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.85;color:${t.text};letter-spacing:0.4px;text-align:justify;">${escapeHtml(p)}</p>`
        )
        .join('');

      const bullets =
        sec.bullets && sec.bullets.length
          ? `<ul style="margin:10px 0 16px 0;padding:14px 18px 14px 32px;background-color:${t.primarySoft};border-left:4px solid ${t.primary};border-radius:4px;list-style-type:disc;">${sec.bullets
              .map(
                (b) =>
                  `<li style="margin:6px 0;font-size:14.5px;line-height:1.75;color:${t.text};">${escapeHtml(b)}</li>`
              )
              .join('')}</ul>`
          : '';

      return `
        <section style="margin:26px 0 18px 0;">
          <section style="display:flex;align-items:center;margin-bottom:14px;border-bottom:1px solid ${t.border};padding-bottom:8px;">
            <span style="display:inline-block;background-color:${t.primary};color:#FFFFFF;font-size:12px;font-weight:700;padding:2px 8px;border-radius:3px;margin-right:10px;letter-spacing:1px;">${num}</span>
            <h2 style="margin:0;font-size:17px;font-weight:700;color:${t.primary};line-height:1.4;">${escapeHtml(sec.heading)}</h2>
          </section>
          ${paras}
          ${bullets}
        </section>
      `;
    })
    .join('');

  const tableRows = (doc.comparisonRows || [])
    .map((row, idx) => {
      const bg = idx % 2 === 0 ? '#FFFFFF' : '#F9FAFB';
      return `
        <tr style="background-color:${bg};">
          <td style="padding:10px 10px;border:1px solid #E5E7EB;font-size:13.5px;font-weight:600;color:${t.text};vertical-align:top;">${escapeHtml(row.dimension)}</td>
          <td style="padding:10px 10px;border:1px solid #E5E7EB;font-size:13.5px;color:#6B7280;vertical-align:top;">${escapeHtml(row.manual)}</td>
          <td style="padding:10px 10px;border:1px solid #E5E7EB;font-size:13.5px;color:${t.primary};font-weight:600;vertical-align:top;">${escapeHtml(row.saas)}</td>
        </tr>
      `;
    })
    .join('');

  const tableHtml = tableRows
    ? `
      <section style="margin:24px 0;">
        <p style="margin:0 0 10px 0;font-size:15px;font-weight:700;color:${t.text};">📊 人工开票 vs 聚合开票 SaaS 实务对比</p>
        <table style="width:100%;border-collapse:collapse;table-layout:fixed;margin:0;border:1px solid #E5E7EB;">
          <thead>
            <tr style="background-color:${t.tableHeadBg};color:#FFFFFF;">
              <th style="padding:10px;border:1px solid ${t.tableHeadBg};font-size:13.5px;text-align:left;width:24%;color:#FFFFFF;">核心环节</th>
              <th style="padding:10px;border:1px solid ${t.tableHeadBg};font-size:13.5px;text-align:left;width:36%;color:#FFFFFF;">传统人工处理</th>
              <th style="padding:10px;border:1px solid ${t.tableHeadBg};font-size:13.5px;text-align:left;width:40%;color:#FFFFFF;">${escapeHtml(doc.brandName || '电商开票SaaS')}方案</th>
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>
      </section>
    `
    : '';

  const checklistHtml =
    doc.checklist && doc.checklist.length
      ? `
      <section style="margin:24px 0;padding:16px 18px;background-color:#F8FAFC;border:1px solid ${t.border};border-radius:6px;">
        <p style="margin:0 0 10px 0;font-size:15px;font-weight:700;color:${t.primary};">✅ 电商财务本周可落地的自查清单</p>
        ${doc.checklist
          .map(
            (item, i) =>
              `<p style="margin:6px 0;font-size:14px;line-height:1.7;color:${t.text};"><span style="color:${t.accent};font-weight:700;margin-right:6px;">${i + 1}.</span>${escapeHtml(item)}</p>`
          )
          .join('')}
      </section>
    `
      : '';

  return `<section style="font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif;max-width:680px;margin:0 auto;padding:12px 6px;color:${t.text};background-color:#FFFFFF;">
  <section style="padding:16px 18px;background-color:${t.primarySoft};border-left:4px solid ${t.primary};border-radius:4px;margin-bottom:22px;">
    <p style="margin:0 0 6px 0;font-size:12px;font-weight:700;color:${t.primary};letter-spacing:1px;">财税实务深度拆解 · ${escapeHtml(doc.brandName || '电商通开票SaaS')}</p>
    <p style="margin:0;font-size:14.5px;line-height:1.75;color:${t.text};">${escapeHtml(doc.lead || doc.digest || '')}</p>
  </section>
  ${sectionsHtml}
  ${tableHtml}
  ${checklistHtml}
  <section style="margin-top:26px;padding:14px 16px;border-top:1px dashed #D1D5DB;background-color:#FAFAFA;border-radius:4px;">
    <p style="margin:0 0 6px 0;font-size:13.5px;line-height:1.7;color:${t.text};font-weight:600;">${escapeHtml(doc.cta || '觉得这份实操拆解有用，欢迎点个【在看】并转发给财务同事备查。')}</p>
    <p style="margin:0;font-size:12px;line-height:1.6;color:${t.muted};">免责声明：本文依据现行国家税务总局数电票与增值税公开政策及一线电商财税实操整理，仅供企业合规管理参考，具体申报口径请以主管税务机关要求为准。</p>
  </section>
</section>`.trim();
}

/**
 * 识别用户选题所属的电商财税细分场景，驱动本地免 Key 引擎产出高度专业化的实战内容
 */
function detectDomainScenario(title = '', outline = '') {
  const text = `${title} ${outline}`;

  if (/仅退款|红冲|红字|售后退款/.test(text)) {
    return {
      key: 'refund_red_invoice',
      tag: '仅退款红冲实务',
      corePain: '买家申请开票后又发起“仅退款”或部分退款，财务不知情导致已开蓝字数电票漏红冲，平白多缴增值税与企业所得税',
      keyData: '大促期间服饰/日百类目退货及仅退款率常达 25%–45%，单店漏红冲 300 张票即可多缴上万元税款',
      seoKeywords: [
        '抖店仅退款怎么红冲发票',
        '拼多多仅退款已开发票怎么处理',
        '数电票跨月红冲操作流程',
        '红字信息确认单怎么开',
        '电商退款自动红冲开票软件',
        '电商财务防止多缴增值税方法',
        '多店铺数电票批量红冲工具',
        '电商售后退单与开票对账',
      ],
      steps: [
        '核查退单口径：拉取抖店/拼多多/天猫近 30 天“售后成功/仅退款”订单明细，与已开蓝票表按订单号做 VLOOKUP 或系统自动匹配。',
        '区分当月与跨月：数电票不支持传统“作废”，无论当月还是跨月，只要已完成交付或入账，一律通过开具红字信息确认单后开具红字数电票冲减销项。',
        '固化售后联动机制：在开票 SaaS 中开启“订单退款自动拦截待开票 + 已开票自动发起红冲确认”规则，彻底避免人工漏看。',
      ],
      comparisonRows: [
        {
          dimension: '退单发现时效',
          manual: '月底导出平台表格手工比对，往往滞后 15–30 天甚至漏查',
          saas: 'API 实时监听抖店/拼多多退款状态，分钟级推送待红冲清单',
        },
        {
          dimension: '红冲操作效率',
          manual: '逐笔登录电子税务局填红字信息确认单，百张票耗时半天',
          saas: '一键勾选批量发起红字确认单并自动开具红字数电票',
        },
        {
          dimension: '多缴税风险',
          manual: '容易漏冲部分退款差额，造成账面收入虚高、白白多缴税',
          saas: '蓝票/红票/订单实收金额三向自动对账，误差率趋近于零',
        },
      ],
      checklist: [
        '导出一份上月“已开蓝票但订单已退款”的差异清单，优先处理大额退单。',
        '确认消费者取得的是否为个人抬头普票（个人抬头无需对方确认，可直接全额或部分红冲）。',
        '对企业抬头专票/普票，留意电子税务局 72 小时购方确认规则，避免超期作废重填。',
        '将“订单确认收货满 7 天后再自动开票”写入店铺开票策略，从源头减少无效红冲。',
      ],
    };
  }

  if (/500万|临界点|小规模|一般纳税人/.test(text)) {
    return {
      key: 'threshold_500w',
      tag: '500万临界点预警',
      corePain: '连续 12 个月累计应税销售额不知不觉突破 500 万，被强制登记为一般纳税人，而供应链无票采购导致进项严重不足，税负从 1% 骤增至 13% 口径',
      keyData: '连续 12 个月并非按自然年清零，而是滚动累计计算（含开票收入 + 未开票收入 + 稽查查补销售额）',
      seoKeywords: [
        '小规模纳税人500万临界点怎么算',
        '电商销售额超过500万强制转一般纳税人怎么办',
        '连续12个月500万滚动计算规则',
        '电商多店铺主体分流合规方案',
        '金税四期电商未开票收入申报',
        '电商小规模转一般纳税人进项缺口',
        '电商多主体聚合开票软件',
        '抖店拼多多销售额超500万预警',
      ],
      steps: [
        '算清滚动 12 个月口径：把过去 11 个月已申报销售额加上本月预计 GMV（含未开票收入），而不是只看当年 1 月起的数字。',
        '提前在 420–450 万设置预警线：评估上游供应商能否提供 13% 专票；若拿不到足够进项票，提前规划第二合规业务主体并确保业务流、资金流、货物流独立。',
        '多主体统一管控开票：通过聚合开票 SaaS 在同一后台绑定多家主体的店铺与税号，实时盯紧每个主体的滚动销售额进度条，避免误超线。',
      ],
      comparisonRows: [
        {
          dimension: '500万进度监控',
          manual: '财务靠 Excel 月底补算，发现超标时往往已经触发税务通知',
          saas: '看板实时汇总多店订单与开票额，达 80%/90% 阈值企微自动预警',
        },
        {
          dimension: '多主体开票切换',
          manual: '频繁切换不同税号登录电子税务局，极易开错主体抬头',
          saas: '店铺与主体税号自动路由绑定，订单自动归集到对应主体开票',
        },
        {
          dimension: '未开票收入核算',
          manual: '平台流水、退款、刷单补贴混在一起，申报基数难说清',
          saas: '自动剔除退款订单，精准输出已开票与未开票收入对账表',
        },
      ],
      checklist: [
        '立即拉出近 12 个月增值税申报表累计应税销售额，核对距 500 万还剩多少安全空间。',
        '盘点前 10 大供应商的开票能力，测算转一般纳税人后的实际增值税税负率。',
        '严禁简单注册“空壳主体”做无实质拆分，多主体务必保证店铺主体、货权、员工与公户收款独立。',
        '建立每月 5 号与 20 号两次滚动额度复盘机制，大促前单独做爆单压力测试。',
      ],
    };
  }

  if (/金税四期|稽查|未开票|私户|无票采购|成本票/.test(text)) {
    return {
      key: 'golden_tax_4',
      tag: '金税四期合规实战',
      corePain: '误以为“买家不要票就不用报税”或长期用个人卡收取货款，导致平台申报数据、资金流水与增值税申报表严重倒挂，触发税务预警约谈',
      keyData: '金税四期实现税务、银行、工商、电商平台涉税数据多维交叉比对，长期零申报或开票额远低于平台回款最易亮红灯',
      seoKeywords: [
        '金税四期电商查账重点有哪些',
        '电商未开票收入怎么申报最合规',
        '电商私户收款税务风险怎么化解',
        '抖店无票采购缺少成本票怎么办',
        '电商平台涉税信息报送应对',
        '电商企业业财一体化对账软件',
        '数电票四流合一财务规范',
        '直播电商财税合规自查清单',
      ],
      steps: [
        '理顺平台回款与公户入账：逐步停止个人微信/支付宝直接收取店铺提现，将主流平台提现账户切换至对公户，按真实净收款入账。',
        '规范未开票收入台账：买家未索要发票的真实成交同样属于应税收入，每月按“成交实收 - 退款 - 已开蓝票”准确填报未开票收入，后续买家补开票时再做负数冲减。',
        '补齐进项与电子归档：要求核心供应商开具合规数电专票/普票，并同步留存 XML 源文件与物流签收单，形成完整四流合一证据链。',
      ],
      comparisonRows: [
        {
          dimension: '未开票收入核对',
          manual: '手工整理多平台账单与发票台账，耗时长且口径容易前后打架',
          saas: '自动拉取各平台实收订单并匹配开票记录，一键导出未开票明细',
        },
        {
          dimension: '后期买家补票冲减',
          manual: '买家隔月补票极易重复确认收入，导致同一笔单缴两次税',
          saas: '自动标记历史已报未开票订单，补开蓝票时清晰提示冲减额',
        },
        {
          dimension: '数电票XML归档',
          manual: '只下载 PDF 发给客户，稽查抽查时缺失法定 XML 电子源文件',
          saas: '开票即自动云端同步留存 XML/PDF/OFD 全版式电子档案',
        },
      ],
      checklist: [
        '检查近 6 个月增值税申报表“未开票收入”栏是否长期为 0 而店铺销量不低。',
        '核对店铺提现银行卡是否为企业对公账户，杜绝公私混用。',
        '整理达人佣金、平台技术服务费、千川/直通车投流发票，确保合法税前扣除。',
        '建立月度“平台账单—公户流水—数电票台账”三方对账制度。',
      ],
    };
  }

  // 默认：数电票 / 抖店拼多多多店铺批量开票与额度管理
  return {
    key: 'etax_batch_invoicing',
    tag: '数电票批量开票提效',
    corePain: '同时运营抖店、拼多多、淘宝天猫等多个店铺，大促爆单后买家开票申请蜂拥而至，财务手动复制粘贴抬头、盯授信额度、逐单上传回传，不仅熬夜加班还频频超时扣店铺体验分',
    keyData: '传统人工每小时仅能核对开具 40–60 张数电票，大促单日 3,000+ 申请单往往积压 3–5 天，极易触发平台延迟开票赔付',
    seoKeywords: [
      '抖店拼多多批量开具数电票软件',
      '电商多店铺聚合自动开票SaaS',
      '数电票授信额度不足怎么临时调额',
      '电商大促自动开票回传平台',
      '淘宝天猫抖店统一开票工具',
      '数电票XML版式文件自动归档',
      '电商财务减少人工开票成本方案',
      '乐企直连与电商ERP自动开票',
    ],
    steps: [
      '大促前 7 天体检数电票授信额度：结合历史大促 GMV 与索票率，提前在电子税务局核对可用额度并申请临时调额，防止高峰期断票。',
      '打通多平台订单与开票规则：将抖店、拼多多、天猫、视频号小店接入聚合开票 SaaS，配置“确认收货自动开票 / 买家申请秒级响应 / 异常抬头自动拦截”。',
      '自动化回传与 XML 归档：数电票开具完成后自动回传平台订单页并短信/邮件触达买家，同时后台沉淀 XML+PDF 电子会计档案。',
    ],
    comparisonRows: [
      {
        dimension: '多店铺开票效率',
        manual: '逐个登录平台后台复制抬头再到税局录票，日均上限约 400 张',
        saas: '多平台订单统一汇总，支持千单级批量开具，3 分钟处理 1,000+ 申请',
      },
      {
        dimension: '平台履约时效',
        manual: '大促积压易超时，面临平台体验分扣分与延迟开票赔付',
        saas: '7×24 小时自动抓取与回传，买家申请后分钟级拿到电子发票',
      },
      {
        dimension: '额度与红冲风控',
        manual: '人工盯额度滞后，遇仅退款常忘记同步红冲已开蓝票',
        saas: '额度不足提前预警 + 售后退款自动联动红冲，闭环降错',
      },
    ],
    checklist: [
      '盘点当前所有店铺的日均索票量与大促峰值，核算人工录票隐性工时成本。',
      '检查数电票当前授信额度余额，大促前预留至少 1.5 倍峰值安全垫。',
      '统一梳理商品税收分类编码（简称）模板，避免财务手选错税率或类目。',
      '开启数电票 XML 源文件自动归档，满足最新电子会计档案留存要求。',
    ],
  };
}

function parseOutlineBullets(outline = '') {
  return String(outline || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s\-*•\d.、)）]+/, '').trim())
    .filter((line) => line.length >= 2)
    .slice(0, 6);
}

/**
 * 本地免 Key 引擎：根据标题、提纲、受众与品牌生成五平台高质量实战内容
 */
function buildLocalFivePlatformOutput({
  title,
  outline = '',
  audience = '电商老板与财务主管',
  tone = '专业实战',
  brandName = '电商通开票SaaS',
  wechatTheme = 'blue',
}) {
  const cleanTitle = (title || '抖店拼多多大促数电票批量开票与合规避坑指南').trim();
  const userPoints = parseOutlineBullets(outline);
  const scenario = detectDomainScenario(cleanTitle, outline);

  const mergedSteps =
    userPoints.length >= 2
      ? userPoints.slice(0, 4).map((pt, i) => `第${i + 1}步：${pt}`)
      : scenario.steps;

  // ---------- 1. 小红书（≤20字标题 + 5张 1080x1440 Canvas 卡片蓝图） ----------
  const xhsTitle = fitXhsTitle(cleanTitle, `电商财务必看：${scenario.tag}避坑`);
  const xhsBodyLines = [
    `做电商财务这几年，大促一过最头疼的根本不是算提成，而是「${scenario.tag}」💥`,
    '',
    `很多${audience}还在硬扛：${scenario.corePain}。`,
    `实务数据参考：${scenario.keyData}。`,
    '',
    `整理了一套直接能抄作业的实操动作👇`,
    ...mergedSteps.map((s, i) => `${['1️⃣', '2️⃣', '3️⃣', '4️⃣'][i] || '✅'} ${s}`),
    '',
    `💡 提效小建议：店铺超过 2 家、月开票超过 300 张的团队，建议尽早把抖店/拼多多/天猫订单接到像【${brandName}】这样的聚合开票工具里，订单自动同步、数电票批量开具、售后退款联动红冲，省下来的工时够财务早下班两小时。`,
    '',
    `📌 建议先点赞收藏，月底结账和大促前照着第 5 张图逐项自查！你们店目前每天要开多少张票？评论区聊聊👇`,
  ];
  const xhsTags = [
    '#电商财务',
    '#数电票',
    '#电商开票',
    '#金税四期',
    '#抖店运营',
    '#拼多多商家',
    '#财税合规',
  ];

  const xhsCards = [
    {
      index: 1,
      type: 'cover',
      badge: `${scenario.tag} · 实战手册`,
      title: xhsTitle,
      subtitle: `写给${audience}的避坑与提效SOP`,
      highlights: ['政策口径拆解', '3步落地实操', '人工vsSaaS对比'],
      footer: `${brandName} · 财税实务卡片`,
    },
    {
      index: 2,
      type: 'pain',
      badge: '01 / 真实踩坑场景',
      title: '为什么80%的电商财务在这里反复踩坑？',
      subtitle: scenario.keyData,
      points: [
        `核心痛点：${scenario.corePain}`,
        '人工在多个平台与电子税务局之间来回切换，错开抬头、漏看退款几乎难以避免',
        '一旦遇到平台考核开票时效或税务数据比对异常，补救成本远高于事前预防',
      ],
      footer: '向右滑动查看 3 步实操拆解 →',
    },
    {
      index: 3,
      type: 'steps',
      badge: '02 / 实操三步法',
      title: '财务直接照做的合规落地流程',
      subtitle: '把高频重复动作标准化，先止血再提效',
      points: mergedSteps,
      footer: '建议截图发给财务与运营负责人同步执行',
    },
    {
      index: 4,
      type: 'comparison',
      badge: '03 / 效率与风控对比',
      title: '传统手开 vs 聚合开票SaaS',
      subtitle: '同样是大促爆单，差距拉在哪里？',
      rows: scenario.comparisonRows,
      footer: `${brandName} · 多店铺订单自动开票方案`,
    },
    {
      index: 5,
      type: 'checklist',
      badge: '04 / 结账前自查清单',
      title: '建议打印贴桌面的 4 条硬核自查项',
      subtitle: '每月关账与大促前逐项打勾',
      points: scenario.checklist,
      footer: '点赞收藏防走丢 · 评论区留言讨论你的开票难题',
    },
  ];

  // ---------- 2. 抖音（图文轮播 + 60秒口播脚本，严格控制在 ~240-265 字 / ~60秒语速） ----------
  const shortStep1 = (mergedSteps[0] || scenario.steps[0]).replace(/^第\d步：/, '').slice(0, 34);
  const shortStep2 = (mergedSteps[1] || scenario.steps[1]).replace(/^第\d步：/, '').slice(0, 34);
  const douyinSegments = [
    {
      timeRange: '0-5秒',
      role: '黄金3秒钩子',
      spokenText: `做抖店、拼多多的老板先别划走！「${scenario.tag}」处理不好，大促卖得越爆，冤枉税交得越多！`,
      subtitleCue: `大字弹出：【${scenario.tag}】别白交冤枉税`,
      visualCue: '中近景直视镜头，手势干脆，背景配订单开票画面',
    },
    {
      timeRange: '5-20秒',
      role: '痛点放大共鸣',
      spokenText: `很多团队还在靠财务月底手工对表格：买家退单漏红冲、多店开票超时扣体验分，或者一不留神踩到税务预警红线，补救成本高得吓人。`,
      subtitleCue: '红黄大字：退单漏冲 / 超时扣分 / 税负飙升',
      visualCue: '切换 B-roll：财务加班核对 Excel + 平台开票超时提醒',
    },
    {
      timeRange: '20-45秒',
      role: '实操3步法+SaaS演示',
      spokenText: `记住三招马上理顺：第一，${shortStep1}；第二，${shortStep2}；第三，店铺超过两家直接上【${brandName}】聚合开票工具，订单自动同步、数电票批量秒开、退单联动红冲，财务准点下班。`,
      subtitleCue: '屏幕左侧依次弹出【① 核口径】【② 控红线】【③ 自动开票】',
      visualCue: '录屏快剪：多店铺订单一键批量开数电票 + 自动红冲界面',
    },
    {
      timeRange: '45-60秒',
      role: '合规互动引导',
      spokenText: `你家店铺现在同时运营几个平台、每月大概开多少张票？评论区打个数字，我按你的体量给你拆解最省心的方案！`,
      subtitleCue: '结尾引导：评论区扣【店铺数+月开票量】',
      visualCue: '回到主讲人微笑收尾，字幕条提示关注主页看更多财税实操',
    },
  ];

  const douyinFullScript = douyinSegments.map((s) => `【${s.timeRange}｜${s.role}】${s.spokenText}`).join('\n');
  const douyinTotalChars = douyinSegments.reduce((acc, s) => acc + s.spokenText.length, 0);
  const douyinEstimatedSec = Math.round(douyinTotalChars / 4.2);

  const douyinCarouselSlides = [
    { page: 1, headline: xhsTitle, copy: `电商老板与财务主管必看，3 分钟理清${scenario.tag}。` },
    { page: 2, headline: '先看真实损失点', copy: scenario.corePain },
    { page: 3, headline: '实操第一步与第二步', copy: mergedSteps.slice(0, 2).join('\n') },
    { page: 4, headline: '大促千单如何提效？', copy: `用${brandName}打通抖店/拼多多/天猫订单，数电票批量自动开具+售后自动红冲。` },
    { page: 5, headline: '评论区互动', copy: '你家店铺目前开票最大的卡点是什么？留言一起拆解！' },
  ];

  // ---------- 3. 微信公众号（全内联 style + 900x383 头图规格） ----------
  const wechatDoc = {
    title: cleanTitle,
    digest: `面向${audience}的实战拆解：围绕${scenario.tag}，讲透政策口径、常见多缴税盲区与多店铺数电票自动化落地路径。`,
    lead: `近期不少${audience}在复盘大促利润时发现，前端流量算得清清楚楚，后端却在开票与税务环节暗暗失血。今天围绕「${cleanTitle}」，结合一线电商财税实务，把风险点、实操步骤和工具化落地方案一次讲透。`,
    brandName,
    theme: wechatTheme,
    sections: [
      {
        heading: `一、为什么「${scenario.tag}」成了电商利润的隐形黑洞？`,
        paragraphs: [
          `在全面数字化电子发票（数电票）全面普及、金税四期数据交叉比对持续深化的背景下，电商行业的财税管理已经彻底告别“月底糊涂账”时代。`,
          `一线调研中，最突出的卡点集中在：${scenario.corePain}。${scenario.keyData}。不少团队前期只顾着冲 GMV，等到收到平台延迟开票判罚或税务风险提示函时，才发现基础台账缺失、人工补救难度极大。`,
        ],
        bullets: userPoints.length ? userPoints : undefined,
      },
      {
        heading: '二、财务与运营可直接落地的三步实务操作',
        paragraphs: [
          `解决这类问题不能光靠财务人员“多加几天班”，核心在于把政策要求转化为可执行、可核对的日常动作：`,
        ],
        bullets: mergedSteps,
      },
      {
        heading: `三、从人工硬扛到系统自动闭环：${brandName}如何帮团队提效降错`,
        paragraphs: [
          `当单店或多店月开票量超过 300 张、或同时经营抖店、拼多多、淘宝天猫与视频号小店时，人工复制粘贴开票的边际错误率会指数级上升。`,
          `通过接入像「${brandName}」这类专为电商场景设计的聚合开票 SaaS，财务团队可以把“多平台抓单—智能匹配税收分类编码—数电票批量开具回传—售后仅退款自动联动红冲—XML/PDF双格式归档”串成一条自动化流水线，不仅守住平台体验分，更让每一分销项税和成本票清清楚楚。`,
        ],
      },
    ],
    comparisonRows: scenario.comparisonRows,
    checklist: scenario.checklist,
    cta: `如果您的团队正在处理抖店、拼多多或多店铺数电票开票与红冲对账难题，欢迎将本文转发给财务与运营负责人，一起对照清单查漏补缺。`,
    coverSpec: {
      width: 900,
      height: 383,
      badge: `${scenario.tag} · 深度实务`,
      headline: cleanTitle.slice(0, 26),
      subline: `写给${audience}的数电票自动化与合规避坑指南`,
      brandName,
      theme: wechatTheme,
    },
  };
  wechatDoc.html = renderWechatInlineHtml(wechatDoc, wechatTheme);

  // ---------- 4. 百家号（百度 SEO 长尾词 + 合规清理） ----------
  const bjhRawBody = [
    `近年来，随着国家税务总局数电票全面推行以及抖店、拼多多、淘宝天猫等主流电商平台开票时效考核趋严，“${cleanTitle}”成为众多电商商家与财务人员高频检索的实务难题。本文将结合现行财税管理口径与一线电商操作经验，系统拆解处理步骤与避坑要点。`,
    '',
    `## 一、核心痛点解析：为什么电商商家容易在此环节吃亏？`,
    `在实际经营中，${scenario.corePain}。行业实务数据显示，${scenario.keyData}。如果依然停留在手工逐笔核对订单、月底突击补票的粗放模式，不仅财务人力消耗巨大，还容易引发税负异常波动。`,
    '',
    `## 二、分步实操指南：电商财务标准化处理流程`,
    ...mergedSteps.map((s, idx) => `${idx + 1}. **${s.split('：')[0] || `步骤${idx + 1}`}**：${s}`),
    '',
    `## 三、多店铺商家如何借助聚合开票 SaaS 提升效率？`,
    `对于同时布局多个电商平台的团队而言，依靠单一人工窗口逐单录票难以应对大促洪峰。通过引入支持多平台订单自动同步、数电票批量开具回传、仅退款自动红冲以及 XML 电子档案自动留存的${brandName}类数字化工具，可将原本耗时数日的开票与对账工作压缩至分钟级完成，同时降低错开、漏红冲风险。`,
    '',
    `## 四、常见问题解答（FAQ）`,
    `**问：数电票开错或者遇到买家仅退款，可以直接作废吗？**`,
    `答：数电票全面取消了传统纸质/税控发票的“作废”功能。无论是否跨月，只要发生退货、仅退款或抬头有误，均应通过电子税务局或合规开票系统发起红字信息确认单，按流程开具红字数电票进行冲减。`,
    '',
    `**问：小规模电商企业哪些收入需要计入 500 万滚动销售额？**`,
    `答：连续 12 个月（或 4 个季度）内的全部应税销售额，包括已开具发票收入、未开具发票的真实成交收入以及税务稽查查补销售额，均需纳入累计核算。`,
    '',
    `（本文内容依据公开财税政策与电商财务通用实务整理，供企业内部合规管理参考。）`,
  ].join('\n');

  const bjhCleaned = cleanContent(bjhRawBody, {
    platform: 'baijiahao',
    cleanCompliance: true,
    cleanAiFlavor: true,
    stripUrls: true,
  });

  const baijiahao = {
    title: `${cleanTitle}（附2026电商财务实操步骤与自查清单）`,
    alternativeTitles: [
      `${scenario.seoKeywords[0]}？电商财务一文讲清处理流程`,
      `收藏！${cleanTitle}：抖店拼多多商家避坑实务`,
      `数电票时代电商怎么开票更省心？${scenario.tag}全解析`,
    ],
    seoKeywords: scenario.seoKeywords,
    metaDescription: `详解${cleanTitle}：涵盖${scenario.seoKeywords.slice(0, 3).join('、')}等一线实操流程，帮助${audience}规避多缴税与超时风险，实现数电票高效合规管理。`.slice(
      0,
      140
    ),
    body: bjhCleaned.cleaned,
    complianceReport: {
      replacedCount: bjhCleaned.replacedCount,
      applied: bjhCleaned.applied,
      score: bjhCleaned.afterAudit.complianceScore,
      verdict: bjhCleaned.afterAudit.verdict,
    },
  };

  // ---------- 5. 搜狐号（财经观察口吻） ----------
  const sohu = {
    title: `财经观察｜${cleanTitle}：数电票与强合规周期下，电商财务数字化进入深水区`,
    lead: `在平台经济监管常态化与全面数字化电子发票（数电票）加速渗透的双重驱动下，电商企业的竞争正从前端流量投放延伸至后端业财合规效率。围绕「${scenario.tag}」暴露出的行业痛点，折射出中小电商品牌向精细化财税治理转型的迫切需求。`,
    body: [
      `在平台经济监管常态化与数电票全面落地的背景下，中国电商行业正经历一场深刻的“后端基础设施重塑”。长期以来，不少高增长电商卖家将资源集中于直播投流与供应链测款，而财务与开票环节却仍停留在人工导表、逐笔核验的半手工阶段。`,
      '',
      `### 一、行业透视：流量红利见顶后，财税损耗正在吞噬电商净利`,
      `近期多地财税实务案例与平台治理动向显示，${scenario.corePain}。结合行业样本观察，${scenario.keyData}。当行业整体毛利率趋于收敛，一笔遗漏的红冲发票、一次因未及时监控 500 万滚动阈值引发的税负跳升，都可能直接吞噬掉商家数月的经营净利。`,
      '',
      `### 二、治理破局：从“事后补救”转向“业财前置风控”`,
      `多位资深电商财税观察人士指出，面对金税四期“以数治税”的多维比对逻辑，企业必须建立制度化与系统化并行的防线：`,
      ...mergedSteps.map((s) => `- ${s}`),
      '',
      `### 三、趋势研判：聚合开票 SaaS 成多平台商家标配基础设施`,
      `从产业演进视角看，同时布局抖店、拼多多、淘宝天猫及私域渠道已成为电商常态，单靠扩充财务人手显然不具规模经济性。以「${brandName}」为代表的垂类电商开票 SaaS，通过直连多平台订单流与数电票接口，正在帮助成长型商家打通“订单成交—自动开票—售后红冲—XML归档”的数字化底座。`,
      '',
      `### 观察结语`,
      `合规不再只是大型品牌企业的成本项，而是决定电商企业能否穿越周期、稳健扩张的核心护城河。谁能率先完成前端订单与后端财税的数据协同，谁就能在存量竞争时代握紧更扎实的利润安全垫。`,
    ].join('\n'),
    tags: ['电商财经观察', '数电票', '财税数字化', '企业服务SaaS', '金税四期'],
  };

  return {
    scenario: scenario.tag,
    xiaohongshu: {
      title: xhsTitle,
      titleLength: [...xhsTitle].length,
      body: xhsBodyLines.join('\n'),
      tags: xhsTags,
      cards: xhsCards,
    },
    douyin: {
      title: cleanTitle,
      spokenScript60s: {
        totalChars: douyinTotalChars,
        estimatedSeconds: douyinEstimatedSec,
        segments: douyinSegments,
        fullScript: douyinFullScript,
      },
      carouselSlides: douyinCarouselSlides,
      bgmSuggestion: '节奏明快的商务轻电子/干货节拍（BPM 105–115），音量压至人声 12%',
      tags: ['#电商财务', '#抖店开票', '#数电票', '#电商干货', '#老板财税课'],
    },
    wechat: wechatDoc,
    baijiahao,
    sohu,
  };
}

/**
 * 统一五平台内容生成入口：优先按配置调用大模型，未配置或调用异常时自动无缝回退至内置本地财税引擎
 */
export async function generateFivePlatforms({
  title,
  outline = '',
  audience = '电商老板与财务主管',
  tone = '专业实战',
  brandName = '电商通开票SaaS',
  wechatTheme = 'blue',
  settings = {},
  llmOverride = {},
}) {
  const config = resolveLlmConfig(settings, llmOverride);
  // 先构建一份完备的本地基准稿件，便于远程模型缺字段时补全或失败时无缝回退
  const localBase = buildLocalFivePlatformOutput({
    title,
    outline,
    audience,
    tone,
    brandName,
    wechatTheme,
  });

  let finalOutput = localBase;
  let usedProvider = 'local';
  let usedModel = 'taxmedia-local-v1';
  let fallbackNotice = '';

  if (config.isRemote) {
    const systemPrompt = `你是中国大陆顶尖的「电商财务开票 SaaS」内容营销总监兼注册税务师顾问。
请根据用户提供的主题与提纲，同时输出适配 5 个中国大陆自媒体平台的差异化高质量内容，严格以单个合法 JSON 对象返回（不要包裹 Markdown 说明文字）。
约束红线：
1. 严禁出现“避税/买票/虚开/100%/全网第一/加微信/VX/扫码领”等大陆平台违禁词与站外导流词；
2. 严禁使用“总而言之/综上所述/值得注意的是/赋能/抓手”等 AI 套话；
3. 小红书 title 必须严格 <= 20 个汉字；
4. 抖音口播脚本控制在 200-260 字（约 60 秒语速），包含 4 段带时间轴的分镜脚本；
5. 百家号必须提供 6-8 个真实百度 SEO 长尾词，无外链无导流；
6. 搜狐号必须为客观专业的“财经观察”媒体评论口吻。`;

    const userPrompt = `主题：${title}
框架思路/提纲：${outline || '围绕抖店/拼多多/淘宝数电票实务与开票SaaS降本增效展开'}
目标受众：${audience}
语调风格：${tone}
软植入品牌名：${brandName}

请严格按如下 JSON 结构输出：
{
  "xiaohongshu": {
    "title": "不超过20字",
    "body": "正文",
    "tags": ["#标签1", "#标签2"],
    "cards": [
      {"index":1,"type":"cover","badge":"标签","title":"大标题","subtitle":"副标题","highlights":["亮点1","亮点2","亮点3"],"footer":"页脚"},
      {"index":2,"type":"pain","badge":"01/痛点","title":"标题","subtitle":"副标","points":["点1","点2","点3"],"footer":"页脚"},
      {"index":3,"type":"steps","badge":"02/实操","title":"标题","subtitle":"副标","points":["步骤1","步骤2","步骤3"],"footer":"页脚"},
      {"index":4,"type":"checklist","badge":"03/清单","title":"标题","subtitle":"副标","points":["清单1","清单2","清单3","清单4"],"footer":"页脚"}
    ]
  },
  "douyin": {
    "title": "标题",
    "segments": [
      {"timeRange":"0-5秒","role":"黄金钩子","spokenText":"口播词","subtitleCue":"字幕提示","visualCue":"画面建议"},
      {"timeRange":"5-20秒","role":"痛点共鸣","spokenText":"口播词","subtitleCue":"字幕提示","visualCue":"画面建议"},
      {"timeRange":"20-45秒","role":"实操方法","spokenText":"口播词","subtitleCue":"字幕提示","visualCue":"画面建议"},
      {"timeRange":"45-60秒","role":"评论互动","spokenText":"口播词","subtitleCue":"字幕提示","visualCue":"画面建议"}
    ],
    "carouselSlides": [{"page":1,"headline":"标题","copy":"短文案"}],
    "tags": ["#标签1"]
  },
  "wechat": {
    "title": "公众号标题",
    "digest": "摘要",
    "lead": "导语",
    "sections": [{"heading":"小标题","paragraphs":["段落1","段落2"],"bullets":["要点1","要点2"]}],
    "checklist": ["自查1","自查2","自查3"],
    "cta": "结尾互动语"
  },
  "baijiahao": {
    "title": "SEO标题",
    "alternativeTitles": ["备选1","备选2"],
    "seoKeywords": ["长尾词1","长尾词2","长尾词3","长尾词4","长尾词5","长尾词6"],
    "metaDescription": "120字以内搜索摘要",
    "body": "Markdown结构化正文"
  },
  "sohu": {
    "title": "财经观察｜标题",
    "lead": "导语",
    "body": "财经观察正文",
    "tags": ["标签1","标签2"]
  }
}`;

    const llmRes = await callChatCompletion({
      config,
      systemPrompt,
      userPrompt,
      temperature: 0.65,
      maxTokens: 3800,
      expectJson: true,
    });

    if (llmRes.ok) {
      const parsed = extractJsonObject(llmRes.content);
      if (parsed && typeof parsed === 'object') {
        usedProvider = config.provider;
        usedModel = llmRes.model || config.model;
        finalOutput = mergeRemoteWithBase(parsed, localBase, { brandName, wechatTheme });
      } else {
        fallbackNotice = `远程模型（${config.provider}）返回非标准 JSON，已自动切换至内置本地财税引擎补全。`;
      }
    } else {
      fallbackNotice = `远程模型（${config.provider}）调用失败（${llmRes.reason}），已自动回退至内置本地财税引擎。`;
    }
  }

  // 自动执行五平台合规与 AI 味体检
  const audits = {
    xiaohongshu: auditContent(`${finalOutput.xiaohongshu.title}\n${finalOutput.xiaohongshu.body}`, {
      platform: 'xiaohongshu',
    }),
    douyin: auditContent(
      `${finalOutput.douyin.title}\n${finalOutput.douyin.spokenScript60s.fullScript}`,
      { platform: 'douyin' }
    ),
    wechat: auditContent(
      `${finalOutput.wechat.title}\n${finalOutput.wechat.lead}\n${(finalOutput.wechat.sections || [])
        .map((s) => `${s.heading}\n${(s.paragraphs || []).join('\n')}`)
        .join('\n')}`,
      { platform: 'wechat' }
    ),
    baijiahao: auditContent(`${finalOutput.baijiahao.title}\n${finalOutput.baijiahao.body}`, {
      platform: 'baijiahao',
    }),
    sohu: auditContent(`${finalOutput.sohu.title}\n${finalOutput.sohu.body}`, {
      platform: 'sohu',
    }),
  };

  return {
    provider: usedProvider,
    model: usedModel,
    fallbackNotice,
    platforms: finalOutput,
    audits,
  };
}

function mergeRemoteWithBase(remote, base, { brandName, wechatTheme }) {
  const xhsTitle = fitXhsTitle(remote?.xiaohongshu?.title || base.xiaohongshu.title);
  const xhs = {
    ...base.xiaohongshu,
    ...(remote.xiaohongshu || {}),
    title: xhsTitle,
    titleLength: [...xhsTitle].length,
    cards:
      Array.isArray(remote?.xiaohongshu?.cards) && remote.xiaohongshu.cards.length >= 3
        ? remote.xiaohongshu.cards
        : base.xiaohongshu.cards,
  };

  const dySegs =
    Array.isArray(remote?.douyin?.segments) && remote.douyin.segments.length >= 2
      ? remote.douyin.segments
      : base.douyin.spokenScript60s.segments;
  const dyFull = dySegs.map((s) => `【${s.timeRange}｜${s.role}】${s.spokenText}`).join('\n');
  const dyChars = dySegs.reduce((acc, s) => acc + (s.spokenText || '').length, 0);

  const douyin = {
    ...base.douyin,
    title: remote?.douyin?.title || base.douyin.title,
    spokenScript60s: {
      totalChars: dyChars,
      estimatedSeconds: Math.round(dyChars / 4.2),
      segments: dySegs,
      fullScript: dyFull,
    },
    carouselSlides:
      Array.isArray(remote?.douyin?.carouselSlides) && remote.douyin.carouselSlides.length >= 3
        ? remote.douyin.carouselSlides
        : base.douyin.carouselSlides,
    tags: Array.isArray(remote?.douyin?.tags) && remote.douyin.tags.length ? remote.douyin.tags : base.douyin.tags,
  };

  const wechatMerged = {
    ...base.wechat,
    ...(remote.wechat || {}),
    brandName,
    theme: wechatTheme,
    comparisonRows: base.wechat.comparisonRows,
    coverSpec: {
      ...base.wechat.coverSpec,
      headline: (remote?.wechat?.title || base.wechat.title).slice(0, 26),
      theme: wechatTheme,
    },
  };
  wechatMerged.html = renderWechatInlineHtml(wechatMerged, wechatTheme);

  const bjhRaw = remote?.baijiahao?.body || base.baijiahao.body;
  const bjhCleaned = cleanContent(bjhRaw, {
    platform: 'baijiahao',
    cleanCompliance: true,
    cleanAiFlavor: true,
    stripUrls: true,
  });
  const baijiahao = {
    ...base.baijiahao,
    ...(remote.baijiahao || {}),
    body: bjhCleaned.cleaned,
    complianceReport: {
      replacedCount: bjhCleaned.replacedCount,
      applied: bjhCleaned.applied,
      score: bjhCleaned.afterAudit.complianceScore,
      verdict: bjhCleaned.afterAudit.verdict,
    },
  };

  const sohu = {
    ...base.sohu,
    ...(remote.sohu || {}),
  };

  return {
    scenario: base.scenario,
    xiaohongshu: xhs,
    douyin,
    wechat: wechatMerged,
    baijiahao,
    sohu,
  };
}
