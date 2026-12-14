import crypto from 'node:crypto';
import { callChatCompletion, extractJsonObject, resolveLlmConfig } from './llm.mjs';
import { auditContent, cleanContent } from './compliance.mjs';

/**
 * 五平台一键图文与卡片工坊生成引擎 v2
 * - 新增「电商通暖橙」(warm) 品牌专属暖色调主题并设为默认（与 www.dianshangtong.top 保持一致）
 * - 远程大模型改为「双路并行结构化生成」（短图文视觉路 + 长文专栏路），彻底解决智谱 GLM 等单次 5 平台超大 JSON 截断与解析失败
 * - 内置免 Key 本地引擎全面升级为「输入内容驱动型 v2」：自动识别用户问答 FAQ、提及平台、产品卖点、政策文号与自定义提纲，拒绝千篇一律模板套壳
 */

export const WECHAT_THEMES = {
  warm: {
    id: 'warm',
    name: '电商通暖橙（品牌暖调）',
    primary: '#E0651A',
    primaryDeep: '#C4520E',
    primarySoft: '#FDF5EC',
    border: '#E2D2C0',
    accent: '#A85E06',
    text: '#22140D',
    muted: '#695040',
    paperBg: '#FFFDF9',
    tableHeadBg: '#3D2618',
    stripeBg: '#FAF4EC',
  },
  blue: {
    id: 'blue',
    name: '财税智库蓝',
    primary: '#1D4ED8',
    primaryDeep: '#1E40AF',
    primarySoft: '#EFF6FF',
    border: '#BFDBFE',
    accent: '#0F766E',
    text: '#1F2937',
    muted: '#6B7280',
    paperBg: '#FFFFFF',
    tableHeadBg: '#1E3A8A',
    stripeBg: '#F9FAFB',
  },
  crimson: {
    id: 'crimson',
    name: '政策研报红',
    primary: '#B91C1C',
    primaryDeep: '#991B1B',
    primarySoft: '#FEF2F2',
    border: '#FECACA',
    accent: '#9A3412',
    text: '#1F2937',
    muted: '#6B7280',
    paperBg: '#FFFFFF',
    tableHeadBg: '#991B1B',
    stripeBg: '#FFF8F8',
  },
  ink: {
    id: 'ink',
    name: '极简商务墨',
    primary: '#111827',
    primaryDeep: '#030712',
    primarySoft: '#F3F4F6',
    border: '#D1D5DB',
    accent: '#0369A1',
    text: '#1F2937',
    muted: '#6B7280',
    paperBg: '#FFFFFF',
    tableHeadBg: '#1F2937',
    stripeBg: '#F9FAFB',
  },
};

/**
 * 严格约束小红书标题不超过 20 字（按 Unicode 字符数计数）
 */
export function fitXhsTitle(rawTitle = '', fallback = '电商财税开票实操指南') {
  const clean = String(rawTitle || fallback)
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, '')
    .trim();
  const chars = [...clean];
  if (chars.length <= 20) return clean;
  const splitParts = clean.split(/[：:｜|—\-？?！!]/).filter(Boolean);
  if (splitParts.length > 0 && [...splitParts[0]].length >= 8 && [...splitParts[0]].length <= 20) {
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
export function renderWechatInlineHtml(doc, themeId = 'warm') {
  const t = WECHAT_THEMES[themeId] || WECHAT_THEMES.warm;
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
          ? `<ul style="margin:10px 0 16px 0;padding:14px 18px 14px 32px;background-color:${t.primarySoft};border-left:4px solid ${t.primary};border-radius:6px;list-style-type:disc;">${sec.bullets
              .map(
                (b) =>
                  `<li style="margin:6px 0;font-size:14.5px;line-height:1.75;color:${t.text};">${escapeHtml(b)}</li>`
              )
              .join('')}</ul>`
          : '';

      return `
        <section style="margin:26px 0 18px 0;">
          <section style="display:flex;align-items:center;margin-bottom:14px;border-bottom:1px solid ${t.border};padding-bottom:8px;">
            <span style="display:inline-block;background-color:${t.primary};color:#FFFFFF;font-size:12px;font-weight:700;padding:2px 8px;border-radius:4px;margin-right:10px;letter-spacing:1px;">${num}</span>
            <h2 style="margin:0;font-size:17px;font-weight:700;color:${t.primaryDeep || t.primary};line-height:1.4;">${escapeHtml(sec.heading)}</h2>
          </section>
          ${paras}
          ${bullets}
        </section>
      `;
    })
    .join('');

  const tableRows = (doc.comparisonRows || [])
    .map((row, idx) => {
      const bg = idx % 2 === 0 ? '#FFFFFF' : t.stripeBg || '#F9FAFB';
      return `
        <tr style="background-color:${bg};">
          <td style="padding:10px;border:1px solid ${t.border};font-size:13.5px;font-weight:600;color:${t.text};vertical-align:top;">${escapeHtml(row.dimension)}</td>
          <td style="padding:10px;border:1px solid ${t.border};font-size:13.5px;color:${t.muted};vertical-align:top;">${escapeHtml(row.manual)}</td>
          <td style="padding:10px;border:1px solid ${t.border};font-size:13.5px;color:${t.primaryDeep || t.primary};font-weight:600;vertical-align:top;">${escapeHtml(row.saas)}</td>
        </tr>
      `;
    })
    .join('');

  const tableHtml = tableRows
    ? `
      <section style="margin:24px 0;">
        <p style="margin:0 0 10px 0;font-size:15px;font-weight:700;color:${t.text};">📊 ${escapeHtml(doc.tableTitle || '实务模式核心维度对比')}</p>
        <table style="width:100%;border-collapse:collapse;table-layout:fixed;margin:0;border:1px solid ${t.border};">
          <thead>
            <tr style="background-color:${t.tableHeadBg};color:#FFFFFF;">
              <th style="padding:10px;border:1px solid ${t.tableHeadBg};font-size:13.5px;text-align:left;width:24%;color:#FFFFFF;">核心维度</th>
              <th style="padding:10px;border:1px solid ${t.tableHeadBg};font-size:13.5px;text-align:left;width:36%;color:#FFFFFF;">传统人工处理</th>
              <th style="padding:10px;border:1px solid ${t.tableHeadBg};font-size:13.5px;text-align:left;width:40%;color:#FFFFFF;">${escapeHtml(doc.brandName || '电商通开票')}方案</th>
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
      <section style="margin:24px 0;padding:16px 18px;background-color:${t.primarySoft};border:1px solid ${t.border};border-radius:8px;">
        <p style="margin:0 0 10px 0;font-size:15px;font-weight:700;color:${t.primaryDeep || t.primary};">✅ ${escapeHtml(doc.checklistTitle || '落地执行自查清单')}</p>
        ${doc.checklist
          .map(
            (item, i) =>
              `<p style="margin:6px 0;font-size:14px;line-height:1.7;color:${t.text};"><span style="color:${t.primary};font-weight:700;margin-right:6px;">${i + 1}.</span>${escapeHtml(item)}</p>`
          )
          .join('')}
      </section>
    `
      : '';

  return `<section style="font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif;max-width:680px;margin:0 auto;padding:16px 10px;color:${t.text};background-color:${t.paperBg || '#FFFFFF'};">
  <section style="padding:16px 18px;background-color:${t.primarySoft};border-left:4px solid ${t.primary};border-radius:6px;margin-bottom:22px;">
    <p style="margin:0 0 6px 0;font-size:12px;font-weight:700;color:${t.primaryDeep || t.primary};letter-spacing:1px;">实战内容拆解 · ${escapeHtml(doc.brandName || '电商通开票')}</p>
    <p style="margin:0;font-size:14.5px;line-height:1.75;color:${t.text};">${escapeHtml(doc.lead || doc.digest || '')}</p>
  </section>
  ${sectionsHtml}
  ${tableHtml}
  ${checklistHtml}
  <section style="margin-top:26px;padding:14px 16px;border-top:1px dashed ${t.border};background-color:${t.stripeBg || '#FAFAFA'};border-radius:6px;">
    <p style="margin:0 0 6px 0;font-size:13.5px;line-height:1.7;color:${t.text};font-weight:600;">${escapeHtml(doc.cta || '觉得这篇拆解实用，欢迎点个【在看】并转发给财务和运营同事备查。')}</p>
    <p style="margin:0;font-size:12px;line-height:1.6;color:${t.muted};">说明：本文结合现行公开财税管理规范与一线电商开票实务整理，供企业数字化管理参考，具体涉税申报口径以主管税务机关要求为准。</p>
  </section>
</section>`.trim();
}

// =========================================================================
// 输入内容深度解析器（彻底告别写死套话，100% 围绕用户输入的标题与提纲生成）
// =========================================================================

const KNOWN_PLATFORMS = [
  '天猫',
  '淘宝',
  '京东',
  '拼多多',
  '抖音',
  '抖店',
  '小红书',
  '得物',
  '快手',
  '视频号',
  '1688',
  '淘工厂',
  '唯品会',
  '亚马逊',
];

function parseUserOutline(outline = '') {
  const lines = String(outline || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 2);

  const items = [];
  for (const rawLine of lines) {
    const cleaned = rawLine.replace(/^[\s\-*•\d.、)）]+/, '').trim();
    if (!cleaned) continue;

    // 识别问答形态：「可聚合多平台吗？答：可以...」或「问：... 答：...」
    const qaMatch = cleaned.match(/^(?:问[:：]?\s*)?(.+?[？?])\s*(?:答[:：]?\s*)(.+)$/);
    if (qaMatch) {
      const q = qaMatch[1].trim();
      const a = qaMatch[2].trim();
      items.push({
        kind: 'qa',
        question: q,
        answer: a,
        shortLabel: q.replace(/[？?吗呢么]+$/g, '').replace(/^(可以|可|能否|是否|怎么|如何)/, '').trim() || q.slice(0, 12),
        raw: cleaned,
      });
      continue;
    }

    // 识别「要点标题：详细说明」形态
    const kvMatch = cleaned.match(/^([^：:]{2,18})[：:]\s*(.{4,})$/);
    if (kvMatch) {
      items.push({
        kind: 'point',
        heading: kvMatch[1].trim(),
        detail: kvMatch[2].trim(),
        shortLabel: kvMatch[1].trim(),
        raw: cleaned,
      });
      continue;
    }

    items.push({
      kind: 'point',
      heading: cleaned.slice(0, 16),
      detail: cleaned,
      shortLabel: cleaned.slice(0, 14),
      raw: cleaned,
    });
  }
  return items.slice(0, 8);
}

function analyzeUserBrief(title = '', outline = '') {
  const cleanTitle = String(title || '').trim() || '电商多平台多主体聚合开票实务';
  const combined = `${cleanTitle}\n${outline}`;
  const parsedItems = parseUserOutline(outline);
  const qaItems = parsedItems.filter((x) => x.kind === 'qa');
  const isQaFocused = qaItems.length >= 2 || (qaItems.length >= 1 && qaItems.length >= parsedItems.length / 2);

  const platforms = KNOWN_PLATFORMS.filter((p) => combined.includes(p));
  const docNoMatch = combined.match(/([\u4e00-\u9fa5]{1,10}(?:公告|函|税|发|财)?[〔\[（(]20\d{2}[〕\]）)][\d第]+号)/);
  const docNo = docNoMatch ? docNoMatch[1] : '';
  const numbers = [...new Set(combined.match(/\d+(?:\.\d+)?\s*(?:万|亿|%|小时|天|家|个|张|单|元|秒|倍)/g) || [])].slice(0, 5);

  // 识别细分主题（仅用于精准补充专业维度，绝不覆盖用户自己的主题与提纲！）
  let domainType = 'general_invoicing';
  if (isQaFocused) domainType = 'product_qa';
  else if (/仅退款|红冲|红字|退货退款/.test(combined)) domainType = 'refund_red';
  else if (/500万|临界点|小规模|一般纳税人/.test(combined)) domainType = 'threshold_500w';
  else if (/进出口|跨境|出口退税|保税|综合实验区|海关/.test(combined)) domainType = 'cross_border_policy';
  else if (/稽查|补缴|滞纳金|未开票|私户|虚开|风险/.test(combined)) domainType = 'audit_compliance';
  else if (/多平台|多主体|合并开票|聚合开票|中间号|不掉线/.test(combined)) domainType = 'multi_platform_saas';
  else if (/公告|通知|政策|税务总局|财政部/.test(combined)) domainType = 'policy_notice';

  const hashSeed = crypto.createHash('md5').update(combined).digest()[0];

  const contextLabelMap = {
    product_qa: platforms.length ? `${platforms.join('、')}等电商渠道` : '多平台多主体电商业务',
    refund_red: platforms.length ? `${platforms.join('、')}售后退款场景` : '抖店/拼多多等电商售后场景',
    threshold_500w: '小规模多店铺电商主体经营',
    cross_border_policy: '进出口贸易与跨境电商财税实务',
    audit_compliance: '企业财税合规排查与账票管理',
    multi_platform_saas: platforms.length ? `${platforms.join('、')}多平台经营` : '多平台多主体聚合开票场景',
    policy_notice: '最新财税新政执行与财务核算',
    general_invoicing: platforms.length ? `${platforms.join('、')}店铺开票管理` : '电商财务数电票管理',
  };

  return {
    cleanTitle,
    parsedItems,
    qaItems,
    isQaFocused,
    platforms,
    platformText: platforms.length ? platforms.join('、') : contextLabelMap[domainType] || '电商财务开票实务',
    contextLabel: contextLabelMap[domainType] || '电商财税实务',
    docNo,
    numbers,
    domainType,
    hashSeed,
  };
}

function buildDynamicComparisonRows(brief, brandName) {
  const rows = [];
  const text = `${brief.cleanTitle} ${brief.parsedItems.map((x) => x.raw).join(' ')}`;

  if (/多平台|天猫|淘宝|京东|拼多多|抖音|小红书|得物/.test(text)) {
    rows.push({
      dimension: '多平台订单归集',
      manual: `财务需逐个登录${brief.platforms.slice(0, 4).join('/') || '各电商'}后台导出表格、人工粘贴抬头`,
      saas: `官方接口统一接入${brief.platformText}，全渠道开票申请自动汇聚同一队列`,
    });
  }
  if (/多主体|多公司|中间号|不掉线|税号/.test(text)) {
    rows.push({
      dimension: '多主体与在线稳定',
      manual: '多家公司税号频繁切换、反复人脸/短信验证，人走号掉无法连续作业',
      saas: '一套后台绑定多主体税号，支持中间号保持 24 小时在线不掉线，自动按店铺路由开票主体',
    });
  }
  if (/合并开票|拆分|超限额|组合装/.test(text)) {
    rows.push({
      dimension: '合并/拆分灵活开票',
      manual: '同一买家多笔订单或超额订单需手工计算汇总/拆单，极易算错税额',
      saas: '支持关联多笔订单一键合并开票及超单张限额自动拆分，价税精准匹配',
    });
  }
  if (/仅退款|红冲|红字|售后/.test(text)) {
    rows.push({
      dimension: '售后退款红冲闭环',
      manual: '月底才核对退款表，已开蓝票漏红冲导致平白多缴增值税',
      saas: '实时监听全额/部分退款状态，自动关联原蓝票发起红字确认单与红冲重开',
    });
  }
  if (/500万|临界点|小规模|一般纳税人/.test(text)) {
    rows.push({
      dimension: '500万滚动阈值监控',
      manual: '靠 Excel 月底补算，超标收到税务通知时已措手不及',
      saas: '多主体滚动 12 个月开票与未开票总额实时看板，达预警线自动推送企微',
    });
  }
  if (/进出口|跨境|出口退税|海关|政策|公告/.test(text) && rows.length < 3) {
    rows.push({
      dimension: '新政口径快速适配',
      manual: '税率、税收分类编码与备注栏规则靠人工记忆，政策微调易整批开错',
      saas: '统一维护商品税编与政策规则模板，新口径一次配置即可全店铺同步生效',
    });
  }

  // 若输入要点较少，补足至 3 行紧扣主题的对比
  const defaults = [
    {
      dimension: '开票与回传时效',
      manual: '大促爆单人工逐笔开具再下载 PDF 手动上传，易超时扣店铺体验分',
      saas: `${brandName}支持规则自动秒开并即时回传平台订单页与买家邮箱，杜绝超时赔付`,
    },
    {
      dimension: '票税台账与XML归档',
      manual: '发票与订单分散在各店铺，只存 PDF 缺少法定 XML 源文件，月末对账耗时数天',
      saas: '开票即自动留存 XML/PDF 双版式电子档案，按主体/店铺一键导出月度票税报表',
    },
    {
      dimension: '异常与合规拦截',
      manual: '抬头缺失、税号有误、价保差额全靠肉眼排查，错开后红冲返工成本高',
      saas: '开票前自动校验抬头、金额与售后状态，异常单自动标出拦截审核',
    },
  ];

  for (const d of defaults) {
    if (rows.length >= 3) break;
    rows.push(d);
  }
  return rows.slice(0, 4);
}

function buildDynamicSeoKeywords(brief, brandName) {
  const kws = [];
  const t = brief.cleanTitle.replace(/[？?！!。，,：:]/g, '');
  if (t.length >= 4 && t.length <= 22) kws.push(t);

  for (const qa of brief.qaItems) {
    const cleanQ = qa.question.replace(/[？?]/g, '');
    if (cleanQ.length >= 4) kws.push(`${brief.cleanTitle.slice(0, 8)}${cleanQ}`.slice(0, 22));
  }
  if (brief.platforms.length >= 2) {
    kws.push(`${brief.platforms.slice(0, 3).join('')}聚合自动开票软件`);
  }
  if (/多主体|中间号|不掉线/.test(`${brief.cleanTitle} ${brief.parsedItems.map((x) => x.raw).join('')}`)) {
    kws.push('多主体电商开票中间号24小时不掉线');
    kws.push('多公司多店铺统一开具数电票工具');
  }
  if (/合并开票/.test(`${brief.cleanTitle} ${brief.parsedItems.map((x) => x.raw).join('')}`)) {
    kws.push('电商多笔订单怎么合并开具数电发票');
  }
  if (/仅退款|红冲/.test(`${brief.cleanTitle} ${brief.parsedItems.map((x) => x.raw).join('')}`)) {
    kws.push('抖店拼多多仅退款已开蓝票怎么红冲');
  }
  if (/500万|小规模/.test(`${brief.cleanTitle} ${brief.parsedItems.map((x) => x.raw).join('')}`)) {
    kws.push('小规模纳税人500万临界点滚动计算与预警');
  }
  if (brief.docNo) {
    kws.push(`${brief.docNo}政策解读与电商影响`);
  }

  const fallbackPool = [
    `${brandName}多平台数电票自动开具`,
    '电商多店铺聚合开票SaaS怎么选',
    '数电发票自动上传平台防超时赔付',
    '电商财务售后退款自动红冲系统',
    '电商企业业财一体化电子档案XML归档',
    '多平台网店批量开票软件推荐',
  ];
  for (const f of fallbackPool) {
    if (kws.length >= 8) break;
    if (!kws.includes(f)) kws.push(f);
  }
  return [...new Set(kws)].slice(0, 8);
}

function getToneProfile(tone = '专业实战', variant = 0) {
  const map = {
    犀利避坑: {
      xhsOpeners: [
        '别再被旧办法坑惨了！关于「{TITLE}」，这篇直接把底层逻辑和实操答案摊开讲透👇',
        '做多店电商最怕在这事上踩雷！围绕「{TITLE}」，一次性把老板和财务最关心的硬核问题答明白💥',
      ],
      dyHook: '做多平台电商的老板先停 3 秒！关于「{TITLE}」，如果你还在靠财务手工硬扛，下面这几条实操答案能直接帮你省掉大半人工和冤枉钱！',
      wechatBadge: '犀利避坑实录',
    },
    大白话科普: {
      xhsOpeners: [
        '不讲晦涩术语，3 分钟用大白话把「{TITLE}」讲得明明白白，财务和运营都能直接看懂📌',
        '好多商家私下反复问「{TITLE}」到底怎么落地，今天直接整理成一看就懂的白话清单👇',
      ],
      dyHook: '今天不绕弯子，60 秒用大白话把「{TITLE}」讲透，不管你是刚起步还是十几个店铺的团队，听完直接能对照落地！',
      wechatBadge: '白话实务科普',
    },
    爆款种草: {
      xhsOpeners: [
        '财务准点下班的秘密藏不住了！围绕「{TITLE}」，这套真实跑通的实操方案建议直接收藏✨',
        '大促爆单居然不用财务熬通宵？把「{TITLE}」里的这几个关键能力吃透，人效直接翻倍🚀',
      ],
      dyHook: '同样是大促日均几百上千单，为什么别人家财务准点下班？秘密就藏在「{TITLE}」这几个关键动作里！',
      wechatBadge: '提效种草实测',
    },
    专业实战: {
      xhsOpeners: [
        '一线电商财税实务拆解：围绕「{TITLE}」，把核心要点、选型标准和落地细节一次理清📋',
        '写给电商财务与老板的实操参考：「{TITLE}」常见高频疑问与标准化落地方案整理好了👇',
      ],
      dyHook: '多店铺经营进入精细化阶段，「{TITLE}」已经不是可选项而是必答题。用 60 秒帮你把核心要点和落地路径一次理顺！',
      wechatBadge: '深度实务拆解',
    },
  };
  const cfg = map[tone] || map['专业实战'];
  return {
    xhsOpener: cfg.xhsOpeners[variant % cfg.xhsOpeners.length],
    dyHook: cfg.dyHook,
    wechatBadge: cfg.wechatBadge,
  };
}

/**
 * 本地免 Key 智能引擎 v2：100% 围绕用户输入的标题、问答/提纲要点、提及平台与语调动态生成五平台差异化内容
 */
function buildLocalFivePlatformOutput({
  title,
  outline = '',
  audience = '电商老板与财务主管',
  tone = '专业实战',
  brandName = '电商通开票',
  wechatTheme = 'warm',
  variation = 0,
}) {
  const brief = analyzeUserBrief(title, outline);
  const variantIdx = (brief.hashSeed + Number(variation || 0)) % 4;
  const toneCfg = getToneProfile(tone, variantIdx);
  const comparisonRows = buildDynamicComparisonRows(brief, brandName);
  const seoKeywords = buildDynamicSeoKeywords(brief, brandName);

  // 为用户提纲里的每一条要点构造自然展开段落
  const expandedPoints =
    brief.parsedItems.length > 0
      ? brief.parsedItems.map((item) => {
          if (item.kind === 'qa') {
            return {
              heading: item.question,
              short: item.shortLabel,
              body: `${item.answer}。在实际多店作业中，这意味着财务无需再手工反复切后台或逐单搬运，直接在同一工作台内即可完成标准化流转与合规留痕。`,
              concise: `${item.question} → ${item.answer}`,
            };
          }
          return {
            heading: item.heading,
            short: item.shortLabel,
            body: `${item.detail}。建议将这一要求固化为店铺日常 SOP，并在大促高峰前完成规则校验，避免人工遗漏引发平台扣分或涉税误差。`,
            concise: item.raw,
          };
        })
      : [
          {
            heading: `理清「${brief.cleanTitle}」核心业务口径`,
            short: '核清核心口径',
            body: `结合${brief.platformText}等店铺的实际订单流与开票要求，先把主体归属、票种税率与售后退款规则拉齐，避免财务与运营各算各的账。`,
            concise: `核清「${brief.cleanTitle}」的平台规则、税编口径与售后联动要求`,
          },
          {
            heading: '打通订单到数电票自动化流转',
            short: '全链路自动开票',
            body: `依托${brandName}将多平台开票申请自动汇聚，按店铺路由对应公司税号，支持规则自动开具与即时回传，告别人工逐笔复制粘贴。`,
            concise: `用${brandName}实现多平台订单归集、自动开具与结果自动上传`,
          },
          {
            heading: '建立售后红冲与月度票税台账防线',
            short: '红冲与台账闭环',
            body: '针对仅退款、部分退款和换货补差场景建立自动红冲联动，同时云端留存法定 XML/PDF 电子发票档案，月末一键导出对账报表。',
            concise: '售后退款自动联动红冲，同步留存 XML 电子档案便于月度对账',
          },
        ];

  // ---------- 1. 小红书（严格 ≤20字标题 + 内容定制化正文 + 动态 5 张 1080×1440 Canvas 卡片） ----------
  let rawXhsTitle = brief.cleanTitle;
  if ([...brief.cleanTitle].length <= 10) {
    rawXhsTitle = brief.isQaFocused
      ? `${brief.cleanTitle}必看${brief.qaItems.length}问！一篇讲透`
      : `${brief.cleanTitle}实操干货，${audience.slice(0, 4)}必看`;
  }
  const xhsTitle = fitXhsTitle(rawXhsTitle, `${brief.cleanTitle.slice(0, 14)}避坑指南`);

  const xhsDomainTipMap = {
    product_qa: [
      `💡 选型实操贴士：对接【${brandName}】前，先把上面 ${brief.qaItems.length || 3} 个核心问答拿去对照自家店铺体量，重点核验${brief.platforms.slice(0, 3).join('/') || '多平台'}自动归集与稳定在线体验。`,
      `📌 建议直接存图备用！你家目前运营几个平台、最看重哪一项开票能力？评论区留言一起交流👇`,
    ],
    refund_red: [
      `💡 防多缴税关键动作：每周必核“已开蓝票 + 售后仅退款”交叉表，或接入【${brandName}】实时监听退单自动触发红字确认单，彻底堵住人工漏冲。`,
      `📌 财务姐妹赶紧收藏！你们大促后仅退款红冲都是手工翻表还是系统自动冲？评论区说说👇`,
    ],
    threshold_500w: [
      `💡 提前避坑提醒：别等突破 500 万红线才临时找进项！430 万左右就用【${brandName}】把多主体滚动 12 个月销售额实时盯起来，从容规划主体与进项结构。`,
      `📌 建议先点赞转发给老板！你们现在离 500 万临界点还剩多少空间？欢迎聊聊真实困扰👇`,
    ],
    cross_border_policy: [
      `💡 跨境财务落地提示：新政口径变动最怕业务按老税率报价、账房按新规则补税；提前把报关单证、SKU 税编与【${brandName}】内销数电票规则对齐最省心。`,
      `📌 做进出口和跨境电商的财务建议存下对照！这次政策调整对你们哪类货品影响最大？评论区交流👇`,
    ],
    audit_compliance: [
      `💡 守住利润底线：事后补税与滞纳费用代价太高，趁早用【${brandName}】把订单流、收款流与数电票 XML 档案四流对齐，让账面随时经得起核查。`,
      `📌 建议转发给合伙人和财务主管花 3 分钟自查！大家平时最怕查哪块账务细节？评论区聊聊👇`,
    ],
    policy_notice: [
      `💡 新政落地要点：把官方口径拆解成日常开票与申报检查项，借助【${brandName}】一次同步商品税编与电子台账规则，避免全店沿用旧标准出错。`,
      `📌 赶紧收藏这份新政笔记！关于「${brief.cleanTitle.slice(0, 14)}」还有哪条细则拿不准？留言拆解👇`,
    ],
    multi_platform_saas: [
      `💡 提效落地参考：多店运营最耗人力的就是反复切后台与手工传票，用【${brandName}】统一承接订单聚合、自动开票回传与售后红冲，财务人效立竿见影。`,
      `📌 收藏起来选型对照不踩坑！你们现在每天人工开票要花几小时？评论区晒一下👇`,
    ],
    general_invoicing: [
      `💡 实务提效建议：围绕「${expandedPoints[0]?.short || brief.cleanTitle.slice(0, 10)}」，建议把高频重复动作交给【${brandName}】按规则自动跑通，财务只盯异常复核。`,
      `📌 建议先赞藏备用，月底结账前翻出来核对一遍！你们在「${brief.cleanTitle.slice(0, 12)}」上遇到过哪些卡点？评论区聊👇`,
    ],
  };
  const [xhsTip, xhsCta] =
    xhsDomainTipMap[brief.domainType] || xhsDomainTipMap.general_invoicing;

  const xhsBodyLines = [
    toneCfg.xhsOpener.replace('{TITLE}', brief.cleanTitle),
    '',
    ...(brief.isQaFocused
      ? [
          `很多${audience}在评估「${brief.cleanTitle}」时，最常卡在下面这 ${brief.qaItems.length} 个核心问题上：`,
          '',
          ...brief.qaItems.flatMap((qa, i) => [
            `${['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣'][i] || '🔹'} 问：${qa.question}`,
            `✅ 答：${qa.answer}`,
            '',
          ]),
        ]
      : [
          `针对「${brief.cleanTitle}」，结合${brief.contextLabel}一线经验，整理出可直接对照落地的重点：`,
          '',
          ...expandedPoints.slice(0, 5).map(
            (pt, i) => `${['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣'][i] || '✅'} ${pt.concise}`
          ),
          '',
        ]),
    xhsTip,
    '',
    xhsCta,
  ];

  const xhsTags = [
    ...(brief.domainType === 'cross_border_policy' ? ['#跨境财税', '#进出口政策'] : ['#电商开票', '#电商财务']),
    '#数电票',
    ...(brief.platforms.slice(0, 3).map((p) => `#${p}商家`)),
    `#${brandName.replace(/\s+/g, '')}`,
    '#财税合规',
  ].slice(0, 8);

  // 动态卡片高亮标签（严格从用户输入提炼！）
  const coverHighlights = expandedPoints.slice(0, 3).map((pt) => {
    const label = pt.kind === 'qa' ? pt.short : pt.heading;
    return String(label || pt.short).slice(0, 18);
  });
  while (coverHighlights.length < 3) {
    coverHighlights.push(['多平台自动归集', '合规降本提效', '人工vs系统对比'][coverHighlights.length]);
  }

  const checklistItems = [
    `核对当前运营的${brief.platformText}店铺，统计每月人工开票、上传和查退款的真实工时。`,
    ...(brief.qaItems.length
      ? brief.qaItems.slice(0, 2).map((q) => `选型核验项：确认系统是否原生支持「${q.shortLabel}」（${q.answer.slice(0, 28)}）。`)
      : expandedPoints.slice(0, 2).map((p) => `落地核查项：${p.concise.slice(0, 42)}。`)),
    '大促与月底结账前核查数电票授信额度余额，并开启 XML + PDF 双格式电子档案自动留存。',
  ].slice(0, 4);

  const xhsCards = [
    {
      index: 1,
      type: 'cover',
      badge: `${brief.isQaFocused ? '高频答疑' : toneCfg.wechatBadge} · ${brandName}`,
      title: xhsTitle,
      subtitle: `写给${audience}的「${brief.cleanTitle.slice(0, 18)}」实战手册`,
      highlights: coverHighlights,
      footer: `${brandName} · 多主体多平台聚合开票`,
    },
    {
      index: 2,
      type: 'pain',
      badge: brief.isQaFocused ? '01 / 核心高频问答' : '01 / 核心要点拆解',
      title: brief.isQaFocused ? `关于「${brief.cleanTitle.slice(0, 12)}」大家问最多的事` : `围绕「${brief.cleanTitle.slice(0, 12)}」先抓住这几条`,
      subtitle: `覆盖场景：${brief.platformText}${brief.numbers.length ? ` · 关键数据 ${brief.numbers.slice(0, 2).join(' / ')}` : ''}`,
      points: expandedPoints.slice(0, 3).map((pt) => pt.concise),
      footer: '左滑查看深度落地与对比详情 →',
    },
    {
      index: 3,
      type: 'steps',
      badge: '02 / 实务落地怎么跑',
      title: `把「${brief.cleanTitle.slice(0, 12)}」落到日常账房`,
      subtitle: '把重复人工操作交给规则引擎，财务只管异常复核',
      points: expandedPoints.slice(0, 3).map((pt, i) => `要点 ${i + 1}（${pt.short}）：${pt.body.slice(0, 72)}`),
      footer: '建议截图发给财务与运营负责人同步对齐',
    },
    {
      index: 4,
      type: 'comparison',
      badge: '03 / 传统手开 vs 聚合方案',
      title: `同样处理「${brief.cleanTitle.slice(0, 10)}」，差距在哪？`,
      subtitle: '多店铺经营后，工具选型直接决定财务人效上限',
      rows: comparisonRows.slice(0, 3),
      footer: `${brandName} · 效率与合规对比`,
    },
    {
      index: 5,
      type: 'checklist',
      badge: '04 / 选型与自查清单',
      title: '建议收藏对照的 4 条落地核验项',
      subtitle: '照着逐项打勾，少走 90% 弯路',
      points: checklistItems,
      footer: '点赞收藏防走丢 · 评论区留言讨论你的店铺开票场景',
    },
  ];

  // ---------- 2. 抖音（60 秒口播分镜脚本 + 5 页图文轮播，紧扣用户输入） ----------
  const point1Speech = expandedPoints[0] ? expandedPoints[0].concise.slice(0, 48) : `理清${brief.cleanTitle}的核心口径`;
  const point2Speech = expandedPoints[1] ? expandedPoints[1].concise.slice(0, 48) : '多主体多店铺统一路由开票';
  const point3Speech = expandedPoints[2] ? expandedPoints[2].concise.slice(0, 44) : '售后退款自动联动红冲防多缴税';

  const douyinSegments = [
    {
      timeRange: '0-5秒',
      role: '黄金3秒钩子',
      spokenText: toneCfg.dyHook.replace('{TITLE}', brief.cleanTitle),
      subtitleCue: `大字弹出：【${brief.cleanTitle.slice(0, 14)}】实操必看`,
      visualCue: '中近景直视镜头，语速干脆，画面上方弹出醒目关键词条',
    },
    {
      timeRange: '5-20秒',
      role: '直击痛点/核心疑问',
      spokenText: brief.isQaFocused
        ? `最近好多${audience}在问：${brief.qaItems.slice(0, 2).map((q) => q.question).join('')}其实靠人工切后台硬扛根本跑不长，既费人力又怕超时扣分！`
        : `很多团队在「${brief.cleanTitle}」上反复踩坑，核心就是店铺一多、平台一杂，财务每天在${brief.platformText}和电子税务局之间来回切号，错开漏冲防不胜防。`,
      subtitleCue: '痛点关键词标亮：多平台切号 / 掉线重登 / 漏红冲',
      visualCue: '切 B-roll：财务反复登录不同平台后台复制抬头 + Excel 对账画面',
    },
    {
      timeRange: '20-45秒',
      role: '逐条拆解+工具演示',
      spokenText: `直接给实操答案：第一，${point1Speech}；第二，${point2Speech}；第三，${point3Speech}。像【${brandName}】把这些能力串到一套系统里，订单自动归集、秒级自动开票回传，财务轻松一大截。`,
      subtitleCue: `依次弹出要点卡：① ${expandedPoints[0]?.short || '多平台'} ② ${expandedPoints[1]?.short || '多主体'} ③ ${expandedPoints[2]?.short || '自动流转'}`,
      visualCue: `录屏快剪：展示「${brandName}」统一待开票队列、一键合并开具与自动回传界面`,
    },
    {
      timeRange: '45-60秒',
      role: '合规互动引导',
      spokenText: `你现在同时做哪几个电商平台、有几家开票主体？评论区打个数字，我按你的店铺结构给你拆解最省心的配置思路！`,
      subtitleCue: '结尾引导：评论区留言【平台数+主体数】',
      visualCue: '切回主讲人微笑收尾，字幕提示关注主页获取更多电商开票实操',
    },
  ];

  const douyinFullScript = douyinSegments
    .map((s) => `【${s.timeRange}｜${s.role}】${s.spokenText}`)
    .join('\n');
  const douyinTotalChars = douyinSegments.reduce((acc, s) => acc + s.spokenText.length, 0);
  const douyinEstimatedSec = Math.round(douyinTotalChars / 4.2);

  const douyinCarouselSlides = [
    { page: 1, headline: xhsTitle, copy: `面向${audience}的「${brief.cleanTitle}」实战拆解。` },
    ...expandedPoints.slice(0, 3).map((pt, idx) => ({
      page: idx + 2,
      headline: pt.heading.slice(0, 20),
      copy: pt.body,
    })),
    {
      page: Math.min(5, expandedPoints.slice(0, 3).length + 2),
      headline: '评论区交流你的场景',
      copy: `你家在${brief.platformText}开票最卡哪一步？评论区留言一起拆解！`,
    },
  ];

  // ---------- 3. 微信公众号（100% 全内联 style + 电商通暖橙默认配色 + 动态 900×383 头图） ----------
  const wechatSections = [
    {
      heading: brief.isQaFocused
        ? `一、关于「${brief.cleanTitle}」，${audience}最关心的核心问答拆解`
        : `一、深入拆解「${brief.cleanTitle}」：为什么越早规范越省钱？`,
      paragraphs: [
        `在多平台经营与全面数字化电子发票（数电票）深度普及的背景下，越来越多${audience}开始把「${brief.cleanTitle}」提上优先议程。`,
        brief.isQaFocused
          ? `结合近期一线电商团队咨询频率最高的问题，我们将涉及${brief.platformText}等多渠道协同的核心疑问逐一整理如下，方便财务与运营直接对照评估：`
          : `尤其当团队同时布局${brief.platformText}等渠道后，传统分散手开模式很容易在大促、换主体和售后退单环节集中暴雷。下面结合您关注的重点逐项展开：`,
      ],
      bullets: expandedPoints.map((pt) => pt.concise),
    },
    ...expandedPoints.slice(0, 3).map((pt, idx) => ({
      heading: `${['二', '三', '四'][idx] || `${idx + 2}`}、实务深挖：${pt.heading}`,
      paragraphs: [
        pt.body,
        idx === 0
          ? `以「${brandName}」服务成长型多店商家的实践来看，把这部分规则前置到系统层，比单纯增加财务人手更稳健，也能避免节假日或人员交接导致的断档风险。`
          : `建议在落地前先拿近 30 天的真实订单明细做一轮全链路跑测，核验抬头校验、税编匹配、合并/拆分规则以及平台回传状态是否全部达标。`,
      ],
    })),
  ];

  const coverMetrics = expandedPoints.slice(0, 3).map((pt, i) => ({
    label: pt.short.slice(0, 9) || ['多平台聚合', '多主体在线', '自动化开票'][i],
    val: ['一站直连', '稳定可控', '合规提效'][i],
    ratio: [0.92, 0.86, 0.8][i],
  }));
  while (coverMetrics.length < 3) {
    coverMetrics.push({ label: '数电票自动化', val: '实时归档', ratio: 0.84 });
  }

  const wechatDoc = {
    title:
      brief.cleanTitle.length <= 12
        ? `${brief.cleanTitle}全解析：${expandedPoints[0]?.short || '多平台多主体'}实务与避坑指南`
        : brief.cleanTitle,
    digest: `面向${audience}的「${brief.cleanTitle}」深度拆解，涵盖${expandedPoints
      .slice(0, 3)
      .map((p) => p.short)
      .join('、')}与落地对比清单。`,
    lead: `围绕「${brief.cleanTitle}」，本文结合${brief.platformText}一线电商财务与开票实务，将您最关注的${
      brief.parsedItems.length ? `${brief.parsedItems.length}大核心要点` : '关键业务卡点'
    }、人工与系统对比及落地自查项一次讲清。`,
    brandName,
    theme: wechatTheme,
    tableTitle: `围绕「${brief.cleanTitle}」：人工模式 vs ${brandName} 对比`,
    checklistTitle: `「${brief.cleanTitle}」上线与月结自查清单`,
    sections: wechatSections,
    comparisonRows,
    checklist: checklistItems,
    cta: `如果您的团队正在评估「${brief.cleanTitle}」或多平台数电票自动化方案，欢迎转发给财务与运营负责人一起对照清单盘点需求。`,
    coverSpec: {
      width: 900,
      height: 383,
      badge: `${toneCfg.wechatBadge} · ${brandName}`,
      headline: brief.cleanTitle.slice(0, 26),
      subline: expandedPoints
        .slice(0, 2)
        .map((p) => p.short)
        .join(' · ')
        .slice(0, 34),
      brandName,
      theme: wechatTheme,
      metrics: coverMetrics,
    },
  };
  wechatDoc.html = renderWechatInlineHtml(wechatDoc, wechatTheme);

  // ---------- 4. 百家号（紧扣用户输入的百度 SEO 长尾词 + 问答 FAQ + 合规清理） ----------
  const bjhFaqLines = brief.qaItems.length
    ? brief.qaItems.flatMap((qa) => [`**问：${qa.question}**`, `答：${qa.answer}。`, ''])
    : [
        `**问：中小多店商家在落地「${brief.cleanTitle}」时最应优先解决什么？**`,
        `答：优先打通${brief.platformText}订单统一抓取与多主体税号路由，再同步配置售后退款自动红冲与数电票 XML 归档，避免错开、漏红冲和超时赔付。`,
        '',
        `**问：数电发票开具后遇到买家仅退款或抬头有误如何处理？**`,
        `答：数电发票已取消传统作废功能，无论当月还是跨月，均需按规范发起红字信息确认单并开具红字数电发票进行冲减。`,
      ];

  const bjhRawBody = [
    `随着多平台电商经营成为常态以及数电发票全面普及，“${brief.cleanTitle}”成为大量${audience}在百度高频搜索的实务焦点。本文结合${brief.platformText}等主流渠道的真实开票流程，系统解答核心疑问并梳理标准化落地方案。`,
    '',
    `## 一、「${brief.cleanTitle}」核心要点与实务拆解`,
    ...expandedPoints.map((pt, i) => `${i + 1}. **${pt.heading}**：${pt.body}`),
    '',
    `## 二、传统人工开票与「${brandName}」聚合方案对比`,
    ...comparisonRows.map(
      (r) => `- **${r.dimension}**：传统模式常见卡点是「${r.manual}」；而采用${brandName}等聚合方案可实现「${r.saas}」。`
    ),
    '',
    `## 三、落地执行建议`,
    ...checklistItems.map((c, i) => `${i + 1}. ${c}`),
    '',
    `## 四、常见高频问题解答（FAQ）`,
    ...bjhFaqLines,
    `（本文依据公开财税管理规范及一线电商开票实务整理，供企业内部数字化选型与合规管理参考。）`,
  ].join('\n');

  const bjhCleaned = cleanContent(bjhRawBody, {
    platform: 'baijiahao',
    cleanCompliance: true,
    cleanAiFlavor: true,
    stripUrls: true,
  });

  const baijiahao = {
    title:
      brief.cleanTitle.length <= 16
        ? `${brief.cleanTitle}怎么落地？2026多平台电商财务实操与选型全解`
        : `${brief.cleanTitle}（2026实务拆解与避坑清单）`,
    alternativeTitles: [
      `${seoKeywords[0]}？电商财务一文讲清关键细节`,
      `${brief.cleanTitle}常见高频问答：${expandedPoints[0]?.short || '多平台多主体'}怎么实现`,
      `收藏！${brief.cleanTitle}：${audience}必看的提效与合规指南`,
    ],
    seoKeywords,
    metaDescription: `系统解析「${brief.cleanTitle}」：围绕${expandedPoints
      .slice(0, 3)
      .map((p) => p.short)
      .join('、')}等核心问题给出实操方案，覆盖${brief.platformText}，助力电商财务合规降本。`.slice(0, 140),
    body: bjhCleaned.cleaned,
    complianceReport: {
      replacedCount: bjhCleaned.replacedCount,
      applied: bjhCleaned.applied,
      score: bjhCleaned.afterAudit.complianceScore,
      verdict: bjhCleaned.afterAudit.verdict,
    },
  };

  // ---------- 5. 搜狐号（围绕用户主题的财经观察口吻） ----------
  const sohu = {
    title: `财经观察｜从「${brief.cleanTitle}」看电商后端数字化：多平台业财协同进入提速期`,
    lead: `当线上零售从单平台流量红利走向全域多店并跑，围绕「${brief.cleanTitle}」浮现出的高频经营诉求，正倒逼电商品牌重构后端财务与开票基础设施。`,
    body: [
      `近年来，越来越多成长型电商企业同时布局${brief.platformText}等多个线上阵地，并伴随多主体、多公司协同运营。在此背景下，「${brief.cleanTitle}」正从边缘性的财务操作细节，演变为直接影响履约体验分、人力成本与税务合规安全的关键议题。`,
      '',
      `### 一、一线业务透视：围绕「${brief.cleanTitle}」的真实诉求`,
      ...expandedPoints.map((pt) => `- **${pt.heading}**：${pt.body}`),
      '',
      `### 二、效率与合规再平衡：传统手工作业为何难以为继`,
      `对比分析显示，${comparisonRows
        .slice(0, 2)
        .map((r) => `在${r.dimension}环节，传统模式普遍存在“${r.manual}”的瓶颈，而数字化聚合体系已能实现“${r.saas}”`)
        .join('；')}。在行业毛利率趋于收敛的周期里，后端票税损耗与隐性人工开支正成为拉开盈利差距的重要变量。`,
      '',
      `### 三、产业观察：垂类聚合开票 SaaS 迈向基础设施化`,
      `以「${brandName}」为代表的电商垂类聚合开票中台，正在将多平台接口归集、多主体在线稳定协同、智能合并/拆分以及售后自动红冲沉淀为标准化服务，使中小与中大型电商团队无需自建庞大研发团队即可拥有合规高效的财税底座。`,
      '',
      `### 观察结语`,
      `全域电商时代，前端拼投放与供应链，后端拼业财自动化与合规韧性。率先把「${brief.cleanTitle}」跑通标准化与自动化的商家，将在存量竞争中沉淀出更稳健的经营安全垫。`,
    ].join('\n'),
    tags: ['电商财经观察', brief.cleanTitle.slice(0, 10), '数电票', '财税数字化', brandName],
  };

  return {
    scenario: brief.isQaFocused ? '高频问答定制' : brief.cleanTitle.slice(0, 14),
    xiaohongshu: {
      title: xhsTitle,
      titleLength: [...xhsTitle].length,
      body: xhsBodyLines.join('\n'),
      tags: xhsTags,
      cards: xhsCards,
    },
    douyin: {
      title: brief.cleanTitle,
      spokenScript60s: {
        totalChars: douyinTotalChars,
        estimatedSeconds: douyinEstimatedSec,
        segments: douyinSegments,
        fullScript: douyinFullScript,
      },
      carouselSlides: douyinCarouselSlides,
      bgmSuggestion: '节奏轻快的现代商务/干货科普节拍（BPM 105–115），音量压至人声 12%',
      tags: ['#电商开票', '#电商财务', '#数电票', '#电商干货', `#${brandName.replace(/\s+/g, '')}`],
    },
    wechat: wechatDoc,
    baijiahao,
    sohu,
  };
}

// =========================================================================
// 远程大模型「双路并行」高质量创作（彻底解决智谱 GLM JSON 截断/解析失败并提升创作深度）
// =========================================================================

async function callRemoteJsonWithRetry({ config, systemPrompt, userPrompt, maxTokens, fetchImpl }) {
  const first = await callChatCompletion({
    config,
    systemPrompt,
    userPrompt,
    temperature: 0.7,
    maxTokens,
    expectJson: true,
    timeoutMs: 90000,
    fetchImpl,
  });

  if (first.ok) {
    const parsed = extractJsonObject(first.content);
    if (parsed) {
      return { ok: true, data: parsed, model: first.model || config.model };
    }
  }

  // 若首次未拿到合法 JSON（非认证/余额错误），自动用精简严格 JSON 指令重试一次
  if (first.reason === 'http_401' || first.reason === 'http_429') {
    return { ok: false, reason: first.reason, error: first.error };
  }

  const retry = await callChatCompletion({
    config,
    systemPrompt: `${systemPrompt}\n\n【格式强约束】你必须只输出一个合法、完整的 JSON 对象，字符串内的换行全部写成 \\n，不得出现任何 JSON 之外的解释或 Markdown 标题。`,
    userPrompt,
    temperature: 0.45,
    maxTokens,
    expectJson: true,
    timeoutMs: 90000,
    fetchImpl,
  });

  if (retry.ok) {
    const parsed = extractJsonObject(retry.content);
    if (parsed) {
      return { ok: true, data: parsed, model: retry.model || config.model };
    }
    return {
      ok: false,
      reason: 'invalid_json',
      error: `模型输出未能解析为标准 JSON（前80字：${retry.content.slice(0, 80).replace(/\s+/g, ' ')}）`,
    };
  }
  return { ok: false, reason: retry.reason || first.reason, error: retry.error || first.error };
}

/**
 * 统一五平台内容生成入口：
 * - 远程模型：双路并行（A路：小红书+抖音；B路：公众号+百家号+搜狐号），速度快、深度高、绝不因单次超长 JSON 截断！
 * - 本地免 Key：内容驱动型 v2 引擎，100% 围绕用户标题/提纲/问答动态创作。
 */
export async function generateFivePlatforms({
  title,
  outline = '',
  audience = '电商老板与财务主管',
  tone = '专业实战',
  brandName = '电商通开票',
  wechatTheme = 'warm',
  variation = 0,
  settings = {},
  llmOverride = {},
  fetchImpl = fetch,
}) {
  const config = resolveLlmConfig(settings, llmOverride);
  const localBase = buildLocalFivePlatformOutput({
    title,
    outline,
    audience,
    tone,
    brandName,
    wechatTheme,
    variation,
  });

  let finalOutput = localBase;
  let usedProvider = 'local';
  let usedModel = 'dst-local-v2';
  let fallbackNotice = '';

  if (config.isRemote) {
    const sharedContext = `【用户选题】${title}
【框架思路/核心提纲】
${outline || '围绕上述选题结合中国大陆电商财税开票实务深度展开'}
【目标受众】${audience}
【指定语调】${tone}
【软植入品牌】${brandName}
【严格要求】
1. 每一段内容、问答、案例、卡片要点都必须紧紧围绕用户输入的【选题】和【框架思路】真实展开，严禁套用无关模板或编造偏题故事！如果用户给了问答（如多平台/多主体/中间号/合并开票），必须把每个问答的真实细节写透、扩写到位。
2. 严禁出现大陆平台违禁词（合理避税/避税/买票/虚开/100%/全网第一/绝对/零风险/加微信/VX/扫码领）与 AI 套话（总而言之/综上所述/值得注意的是/赋能/抓手/闭环）。
3. 严格只输出合法 JSON 对象，字符串内部换行请用 \\n 转义，不要输出任何额外说明文字。`;

    // A 路：短图文与短视频视觉平台（小红书 + 抖音）
    const sysA = `你是中国大陆顶级的 B2B 电商财税 SaaS 新媒体爆款主编，极度擅长小红书高收藏图文卡片与抖音高完播 60 秒口播脚本。`;
    const userA = `${sharedContext}

请输出包含 xiaohongshu 和 douyin 的单个 JSON 对象：
{
  "xiaohongshu": {
    "title": "吸引点击且严格不超过20个汉字的标题",
    "body": "真实有网感的小红书正文（400-650字，分段清晰，带适度emoji，紧扣用户提纲与问答，自然软植入${brandName}，结尾合规引导评论区互动）",
    "tags": ["#标签1", "#标签2", "#标签3", "#标签4", "#标签5", "#标签6"],
    "cards": [
      {"index":1,"type":"cover","badge":"顶角标","title":"封面主标题(<=20字)","subtitle":"副标题","highlights":["从用户提纲提炼亮点1","亮点2","亮点3"],"footer":"${brandName} · 实战卡片"},
      {"index":2,"type":"pain","badge":"01 / 核心痛点或问答","title":"卡片标题","subtitle":"副标","points":["紧扣输入要点1","紧扣输入要点2","紧扣输入要点3"],"footer":"左滑继续看 →"},
      {"index":3,"type":"steps","badge":"02 / 实务落地拆解","title":"卡片标题","subtitle":"副标","points":["实操步骤1","实操步骤2","实操步骤3"],"footer":"建议转发财务同事"},
      {"index":4,"type":"comparison","badge":"03 / 人工vs系统对比","title":"对比标题","subtitle":"副标","rows":[{"dimension":"维度1","manual":"人工痛点","saas":"${brandName}方案"},{"dimension":"维度2","manual":"人工痛点","saas":"${brandName}方案"},{"dimension":"维度3","manual":"人工痛点","saas":"${brandName}方案"}],"footer":"${brandName}"},
      {"index":5,"type":"checklist","badge":"04 / 自查清单","title":"清单标题","subtitle":"副标","points":["自查项1","自查项2","自查项3","自查项4"],"footer":"点赞收藏防走丢"}
    ]
  },
  "douyin": {
    "title": "抖音高点击标题",
    "segments": [
      {"timeRange":"0-5秒","role":"黄金3秒钩子","spokenText":"口语化抓人钩子(30-45字)","subtitleCue":"大字字幕","visualCue":"镜头建议"},
      {"timeRange":"5-20秒","role":"痛点/场景共鸣","spokenText":"真实场景共鸣(60-80字)","subtitleCue":"重点字幕","visualCue":"B-roll画面"},
      {"timeRange":"20-45秒","role":"核心干货/卖点拆解","spokenText":"紧扣用户提纲讲透方案并自然带出${brandName}(90-120字)","subtitleCue":"分点字幕","visualCue":"系统演示画面"},
      {"timeRange":"45-60秒","role":"合规评论引导","spokenText":"自然引导评论区互动(35-50字)","subtitleCue":"互动字幕","visualCue":"出镜收尾"}
    ],
    "carouselSlides": [
      {"page":1,"headline":"第1页标题","copy":"简短有力文案"},
      {"page":2,"headline":"第2页标题","copy":"简短有力文案"},
      {"page":3,"headline":"第3页标题","copy":"简短有力文案"},
      {"page":4,"headline":"第4页标题","copy":"简短有力文案"},
      {"page":5,"headline":"第5页标题","copy":"评论区互动引导"}
    ],
    "bgmSuggestion": "具体的BGM风格与节奏建议",
    "tags": ["#标签1", "#标签2", "#标签3", "#标签4", "#标签5"]
  }
}`;

    // B 路：长文深度与搜索引擎平台（微信公众号 + 百家号 + 搜狐号）
    const sysB = `你是资深中国大陆财经专栏主编、注册税务师内容顾问及百度 SEO 专家，擅长产出有行业深度、结构清晰、零 AI 套话的长文。`;
    const userB = `${sharedContext}

请输出包含 wechat、baijiahao 和 sohu 的单个 JSON 对象：
{
  "wechat": {
    "title": "有吸引力的微信公众号长文标题",
    "digest": "60-90字摘要",
    "lead": "100-150字切入导语（紧扣用户选题）",
    "sections": [
      {"heading":"一、小标题","paragraphs":["深度段落1","深度段落2"],"bullets":["关键要点1","关键要点2","关键要点3"]},
      {"heading":"二、小标题","paragraphs":["紧扣用户提纲/问答的深度展开段落1","段落2"]},
      {"heading":"三、小标题","paragraphs":["结合${brandName}的落地实务段落1","段落2"]}
    ],
    "comparisonRows": [
      {"dimension":"核心维度1","manual":"传统人工方式","saas":"${brandName}自动化方案"},
      {"dimension":"核心维度2","manual":"传统人工方式","saas":"${brandName}自动化方案"},
      {"dimension":"核心维度3","manual":"传统人工方式","saas":"${brandName}自动化方案"}
    ],
    "checklist": ["可落地自查1","可落地自查2","可落地自查3","可落地自查4"],
    "cta": "合规自然的结尾互动语"
  },
  "baijiahao": {
    "title": "含核心搜索词的百度SEO主标题",
    "alternativeTitles": ["问答式SEO备选标题1","痛点式SEO备选标题2","清单式SEO备选标题3"],
    "seoKeywords": ["长尾词1","长尾词2","长尾词3","长尾词4","长尾词5","长尾词6","长尾词7","长尾词8"],
    "metaDescription": "100-130字百度搜索摘要",
    "body": "700-1000字结构化正文（含 ## 小标题与 ## 常见问题解答FAQ，紧扣用户提纲，无任何外链、手机号或加微导流）"
  },
  "sohu": {
    "title": "财经观察｜客观专业的媒体评论标题",
    "lead": "100-140字财经观察导语与行业研判",
    "body": "700-1000字财经专栏观察正文（含 ### 行业透视 / ### 实务破局 / ### 趋势研判 / ### 观察结语，客观第三方视角自然提及${brandName}）",
    "tags": ["标签1","标签2","标签3","标签4","标签5"]
  }
}`;

    const [resA, resB] = await Promise.all([
      callRemoteJsonWithRetry({
        config,
        systemPrompt: sysA,
        userPrompt: userA,
        maxTokens: 2800,
        fetchImpl,
      }),
      callRemoteJsonWithRetry({
        config,
        systemPrompt: sysB,
        userPrompt: userB,
        maxTokens: 3600,
        fetchImpl,
      }),
    ]);

    const mergedRemote = {};
    const notices = [];

    if (resA.ok) {
      Object.assign(mergedRemote, resA.data);
      usedProvider = config.provider;
      usedModel = resA.model || config.model;
    } else {
      notices.push(`小红书/抖音路失败（${resA.error || resA.reason}）`);
    }

    if (resB.ok) {
      Object.assign(mergedRemote, resB.data);
      usedProvider = config.provider;
      usedModel = resB.model || config.model;
    } else {
      notices.push(`公众号/百家号/搜狐号路失败（${resB.error || resB.reason}）`);
    }

    if (resA.ok || resB.ok) {
      finalOutput = mergeRemoteWithBase(mergedRemote, localBase, { brandName, wechatTheme });
      if (notices.length > 0) {
        fallbackNotice = `远程模型（${config.provider}）部分成功：${notices.join('；')}，失败部分已用本地智能引擎自动补齐。`;
      }
    } else {
      fallbackNotice = `远程模型（${config.provider}/${config.model}）调用未成功：${resA.error || resA.reason}；已自动切换至本地智能引擎 v2 生成。`;
    }
  }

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
        ? remote.xiaohongshu.cards.map((c, idx) => ({ index: idx + 1, ...c }))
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
    bgmSuggestion: remote?.douyin?.bgmSuggestion || base.douyin.bgmSuggestion,
    tags:
      Array.isArray(remote?.douyin?.tags) && remote.douyin.tags.length
        ? remote.douyin.tags
        : base.douyin.tags,
  };

  const wechatMerged = {
    ...base.wechat,
    ...(remote.wechat || {}),
    brandName,
    theme: wechatTheme,
    comparisonRows:
      Array.isArray(remote?.wechat?.comparisonRows) && remote.wechat.comparisonRows.length >= 2
        ? remote.wechat.comparisonRows
        : base.wechat.comparisonRows,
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
