/*! 电商通开票 · 浅棕暖橙全站升级脚本 v10 (立即恢复 v7 完整6项双列+10大平台胶囊表单样式 + 自动桥接凡科单字段表单实时入库与短信提醒 + 多字段自动切换原生全量入库) */
(function () {
  try {
    if (/(^|\.)jz\.fkw\.com$/i.test(location.hostname)) return;
    if (/[?&]dst_raw=1\b/.test(location.search)) return;
    if (window.__DST_FKW_LOADED__) return;
    window.__DST_FKW_LOADED__ = true;

    /* =========================================================================
       ★ 全站文字修改区（以后要改页面上的任何文字，直接改下面引号里的中文即可）★
       注意事项：只修改引号 "..." 里面的文字，不要删除引号、逗号和括号！
       ========================================================================= */
    var SITE = {
      /* 【1. 品牌与联系方式】 */
      brandName: "电商通开票",
      brandSub: "多主体 · 多平台聚合开票SaaS",
      phoneDisplay: "176-1215-4069",
      phoneAll: "176-1215-4069 / 186-1630-0080",
      phoneTel: "17612154069",
      serviceTime: "周一至周五 09:00 – 18:00",
      topBtnText: "免费预约演示",

      /* 【2. 行业资讯栏目配置（直连凡科后台「文章管理」全量文章页 /nr.jsp）】 */
      newsNavName: "行业资讯",
      newsUrl: "/nr.jsp",
      newsTitle: "行业资讯",
      newsLead: "聚焦数电发票政策解读、电商财税合规动态与多平台自动开票实务分享。",

      /* 【3. 首屏主标题与核心卖点】 */
      heroKicker: "E-COMMERCE AGGREGATED INVOICING SAAS · 数电票全自动合规通道",
      heroTitleLine1: "多公司多平台开票，",
      heroTitleLine2: "一套系统全自动搞定",
      heroDesc: "专注服务多主体、多平台、多店铺电商商家。官方接口直连10大主流电商平台与电子税务局，实现<strong>订单自动归集、秒级自动开票、结果自动上传、售后自动红冲</strong>，告别人工逐单复制与超时赔付风险。",
      heroPills: ["多主体聚合", "自动开票", "自动上传", "自动红冲"],
      heroBtnPrimary: "申请免费试用 →",
      heroBtnSecondary: "测算省人效率账本",
      heroTrust: ["官方授权接口 · 零爬虫防封控", "无盘数电票直连 · 当天配置可用", "上市企业实力护航"],

      /* 【4. 首屏底部 4 项核心数据指标】 */
      metrics: [
        { num: "10", unit: "+", label: "主流电商平台官方直连", sub: "天猫/淘宝/抖音/拼多多/京东等一站归集" },
        { num: "90", unit: "%", label: "人工开票与回传耗时降幅", sub: "日均200单从6小时缩短至5分钟复核" },
        { num: "7×24", unit: "h", label: "秒级自动开具与售后红冲", sub: "大促爆单不停机，彻底杜绝超时赔付" },
        { num: "1", unit: "天", label: "专属实施陪跑上线可用", sub: "一对一售后对接群，商品税编快速匹配" }
      ],

      /* 【5. 平台接入标题与加粗接口提醒】 */
      platTitle: "官方授权直连 10 大电商平台，多店铺统一接入",
      platNote: "可提供接口对接自有商城、对接第三方财务系统和ERP系统",

      /* 【6. 6 大行业痛点】 */
      painTitle: "多公司、多平台经营，开票为什么总成为财务瓶颈？",
      painLead: "店铺数量一增加，分散在各平台后台的开票申请、退款售后和主体切换，就会迅速拖垮财务与客服人效。",
      pains: [
        ["01", "多主体切换难", 0, "多家公司多店铺，账号反复登录", "商家同时运营多家公司主体及十余家平台店铺，财务每天需在各平台与电子税务局间反复扫码验证、切号开票。"],
        ["02", "平台强考核", 1, "开票不及时，面临超时赔付与扣分", "平台对开票时效要求越来越严，大促爆单或节假日漏看申请，极易触发自动赔付、店铺体验分下滑甚至限流。"],
        ["03", "人效低下", 0, "客服登记+财务手开，复制粘贴易出错", "人工核对抬头、税号、商品名称与金额，开完还要逐单下载PDF再上传回平台后台，重复劳动占满工作时间。"],
        ["04", "涉税风险", 1, "退款售后不同步，红冲遗漏账目混乱", "已开票订单发生仅退款、退货退款或价保补差，若未及时翻找对应蓝票进行红冲重开，极易造成多缴税款与对账不平。"],
        ["05", "复杂票面", 0, "赠品、运费、组合装及国补单难拆分", "电商订单常见满减折扣、赠品分摊、组合套装、大额超限额及国补专项要求，人工计算拆分极易开错税率与金额。"],
        ["06", "报表归档难", 0, "分散在各平台，票税台账统计耗时", "月底结账报税时，需要从十几个店铺逐一导出订单和发票明细手工汇总核对，跨主体、跨店铺经营数据难以实时掌握。"]
      ],

      /* 【7. 8 大核心产品能力】 */
      capTitle: "八大核心能力，覆盖电商开票全生命周期",
      capLead: "把财务与客服每天重复的操作全面交给系统，统一规范多主体、多平台、多票种与售后红冲业务流。",
      caps: [
        ["<rect x='3' y='3' width='7' height='7' rx='1.5'/><rect x='14' y='3' width='7' height='7' rx='1.5'/><rect x='3' y='14' width='7' height='7' rx='1.5'/><rect x='14' y='14' width='7' height='7' rx='1.5'/>", "多平台订单聚合归集", "官方接口直连天猫、淘宝、抖音、拼多多、京东、1688、小红书、得物、视频号、淘工厂，统一进入待开票队列。", "支持10大主流电商平台"],
        ["<path d='M3 21h18'/><path d='M5 21V7l8-4v18'/><path d='M19 21V11l-6-4'/>", "多主体多公司智能路由", "一套系统绑定多家企业税号与多个店铺，订单按店铺自动路由至对应开票主体，登录一次全主体协同管理。", "多税号分权限在线协同"],
        ["<path d='M13 2L3 14h9l-1 8 10-12h-9l1-8z'/>", "7×24h 规则自动开票", "支持确认收货自动开、付款即开、H5扫码自助开票及Excel批量导入开票；自动校验抬头与商品税收编码。", "秒级响应大促海量订单"],
        ["<path d='M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'/><polyline points='17 8 12 3 7 8'/><line x1='12' y1='3' x2='12' y2='15'/>", "开票完成自动上传回传", "发票开具成功后，系统按各平台规则自动上传至商家后台并推送买家邮箱与订单页，客服无需再手工上传。", "回传状态实时追踪可查"],
        ["<polyline points='1 4 1 10 7 10'/><path d='M3.51 15a9 9 0 1 0 2.13-9.36L1 10'/>", "售后退款自动红冲重开", "自动监听全额退款、部分退款及换货场景，关联原蓝票自动触发红字确认单与红冲重开，搜订单号即查全链路。", "自动闭环防多缴税风险"],
        ["<path d='M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z'/><polyline points='14 2 14 8 20 8'/>", "数电票全支持与智能拆分", "全面适配无盘数电普票/数电专票及线下开票；超单张限额订单自动拆分，关联多笔订单支持一键合并开票。", "无需反复登录电子税局"],
        ["<path d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'/><path d='M9 12l2 2 4-4'/>", "国补与复杂订单规则引擎", "一键同步平台商品档案与组合装，精准处理国补订单、赠品分摊、运费及满减折扣；补差/价保/定制款自动拦截审核。", "商品税编一次匹配复用"],
        ["<line x1='18' y1='20' x2='18' y2='10'/><line x1='12' y1='20' x2='12' y2='4'/><line x1='6' y1='20' x2='6' y2='14'/>", "赔付预警与票税多维报表", "内置开票时效超时预警、异常金额拦截及税局在线状态提醒；按公司、店铺或商品维度一键导出月/季/年度台账。", "防超时赔付 · 对账省时80%"]
      ],

      /* 【8. 5 步自动开票流程】 */
      wfTitle: "从订单同步到回传红冲，五步跑通全自动流水线",
      wfLead: "打通「电商平台 → 电商通智能开票中台 → 国家电子税务局」全链路，让财务从繁琐执行转向异常管控与经营复盘。",
      steps: [
        ["01", "授权接入店铺主体", "官方接口一键授权多平台店铺，绑定对应开票公司税号与角色权限。"],
        ["02", "订单自动同步归集", "全平台开票申请与时限自动汇总到一个统一队列，无需逐个后台巡检。"],
        ["03", "规则校验与税编匹配", "自动匹配商品简称、税率、套装拆分及国补备注，异常单自动标出拦截。"],
        ["04", "自动开具并回传平台", "自动完成数电票开具，结果即时上传至电商后台并同步买家邮箱下载。"],
        ["05", "售后红冲与台账复盘", "退款单自动进入红冲重开队列，月末按公司或店铺一键导出票税报表。"]
      ],

      /* 【9. 9 维方案对比表】 */
      compTitle: "聚合开票 VS 传统分平台开票，逐项对比",
      compLead: "同样的开票合规动作，差距在于是否需要来回切号、售后退款能否自动红冲、以及多人多主体能否同时在线。",
      compRows: [
        ["平台聚合管理", "10大主流电商平台统一归集在一个工作台", "需在各电商后台逐个登录、反复切换巡检"],
        ["多公司主体管理", "一套系统绑定多家公司税号，按店铺自动路由开具", "不同公司需分别登录电子税务局，扫码验证繁琐"],
        ["自动审核与开具", "7×24h 按预设规则秒级自动开具，无需手工复制", "人工逐单复制抬头金额，大促高峰积压严重"],
        ["发票上传回传", "出票后按平台规则自动上传，买家实时可下载", "开票后逐张下载PDF再手工上传，耗时且易传错"],
        ["售后退款红冲", "自动同步售后状态，一键红冲/作废/重开形成闭环", "人工翻找原订单与原蓝票，遗漏红冲导致多缴税"],
        ["复杂订单处理", "支持国补订单、超限额自动拆分、赠品/组合装税编匹配", "人工核对拆分与手工填备注，极易出现税率差错"],
        ["多人协同权限", "财务、客服、运营分角色同时在线，权责清晰可追溯", "主账号共用受限，跨部门靠表格/微信群传递信息"],
        ["超时赔付预警", "开票时效预警 + 税局在线提醒 + 异常金额拦截", "缺乏全局监控，发现遗漏时往往已产生平台赔付"],
        ["票税数据报表", "按公司/店铺维度一键导出月度、季度、年度汇总表", "月底从多平台导出零散表格，手工合并对账耗时数天"]
      ],

      /* 【10. 客户案例与更多合作品牌（横滑品牌墙）】 */
      caseTitle: "不同行业的电商商家，同一套高效开票方式",
      caseLead: "覆盖五金电器、美妆个护、母婴食品、鞋类服饰、汽车用品及数码科技产品等高频开票与多平台经营类目。",
      caseStat: "已沉淀电商全品类行业落地方案",
      cases: [
        { logoText: "德力西", logoBg: "#fdf2ea", logoFg: "#c4520e", name: "德力西", sub: "企业采购高频开票", cat: "五金电器", desc: "五金电器类目B端企业采购占比高、专票与普票并行且SKU繁杂。接入电商通后多平台订单进入统一待开票队列，按规则自动开具回传，售后订单可检索、红冲、重开，实现协同办公与数据可视化。", tags: ["天猫", "京东", "拼多多", "抖音电商"] },
        { logoText: "飞利浦", logoBg: "#fdf2ea", logoFg: "#56341f", name: "飞利浦", sub: "大促爆单与国补场景", cat: "美妆个护", desc: "大促期间直播间与旗舰店并发订单极高，赠品与套餐组合多。通过规则引擎自动处理赠品分摊与高并发数电开票，实现大促期间零超时赔付。", tags: ["天猫", "京东", "抖音电商"] },
        { logoImg: 2, name: "养道商贸（臻牧）", sub: "多税率与多店铺协同", cat: "母婴食品", desc: "涉及不同食品品类的税收分类编码与多店统一财务核算。上线后客服不再手工建表登记，订单开具与退款红冲全部由系统自动闭环。", tags: ["天猫", "京东", "拼多多"] },
        { logoText: "crocs", logoBg: "#f4ebe0", logoFg: "#261810", name: "crocs洞洞鞋", sub: "多平台多店铺集中开票", cat: "鞋类服饰", desc: "天猫、淘宝、京东、抖音等全平台运营，大促爆单与高频退换零售单并存。电商通一套系统统一承接多主体聚合开票与高频退货自动红冲，彻底理顺鞋服类目票账。", tags: ["天猫", "淘宝", "京东", "抖音电商"] },
        { logoImg: 4, name: "徕本 Helloleiboo", sub: "多品牌多店铺集中管控", cat: "汽车用品", desc: "车品客单价及企业报销开票率高，对开票时效与抬头准确率要求严苛。通过自动开票与回传，财务从每日繁琐贴票中解放，按店导出报表一目了然。", tags: ["天猫", "京东", "抖音电商"] },
        { logoText: "科大讯飞", logoBg: "#fdf2ea", logoFg: "#56341f", name: "科大讯飞", sub: "跨平台自动化提效", cat: "数码科技产品", desc: "打通多平台店铺订单与电子税务局数电通道，实现订单审核、蓝票开具、自动回传、国补专项规则及价保补差拦截全流程线上化，大幅降低客服协作沟通成本。", tags: ["多平台聚合", "自动回传", "自动红冲"] }
      ],
      moreBrandsTitle: "更多知名品牌共同信赖",
      moreBrandsSub: "覆盖家电、出行、快消、母婴、建材卫浴等全品类",
      moreBrands: [
        ["奥克斯", "AUX"],
        ["雅迪", "YADEA"],
        ["王老吉", "WANGLAOJI"],
        ["蒙牛", "MENGNIU"],
        ["皇家美素佳儿", "FRISO PRESTIGE"],
        ["雀巢", "NESTLÉ"],
        ["立邦", "NIPPON PAINT"],
        ["三棵树", "SKSHU"],
        ["博世", "BOSCH"],
        ["九牧居家", "JOMOO"],
        ["志高", "CHIGO"]
      ],

      /* 【11. 企业实力背书与服务承诺】 */
      aboutTitle: "上市企业实力护航，把电商开票做成看得见的流水线",
      aboutLead: "依托深厚的财税数字化积淀与一对一专属实施服务，确保每一家多主体电商企业买得放心、当天上线、长期稳定。",
      pillars: [
        ["01", "电子票证领域年度获奖品牌", "荣获 2022 年度电子票证领域评选奖项，深耕电商财税自动化与数电票合规通道，持续同步国家税务政策与平台规则升级。"],
        ["02", "上市企业实力全权保障", "北京旋极信息技术股份有限公司全权扶持，银行级数据传输加密与官方授权接口直连，无爬虫风险，大促高并发稳定运行。"],
        ["03", "专属售后对接群 · 当天可用", "每位客户配备专属一对一服务对接群，协助完成店铺授权、多主体绑定与商品税收编码匹配，实施培训当天配置上线可用。"]
      ],
      commits: [
        ["实施培训当天配置可用", "网页端免繁琐部署，快速跑通首单"],
        ["商品税编快速智能匹配", "支持套装、赠品与多税率灵活配置"],
        ["专属售后问题即时响应", "财务与技术顾问双轨支撑，问题有人接"],
        ["持续跟进国补与新平台", "平台规则与数电接口迭代自动升级"]
      ],

      /* 【12. 常见问题 FAQ】 */
      faqs: [
        ["一套系统能同时管理多家公司主体和多个电商平台店铺吗？", "完全可以。电商通开票核心优势就是多主体多店铺聚合：您可以在同一账号下绑定多家公司税号及10大主流电商平台的任意数量店铺，按店铺预设对应开票主体，登录一家即可统一处理所有公司的开票、回传、红冲与报表导出，并支持给财务、客服、运营分配独立操作权限。"],
        ["退款订单、国补订单以及补差/价保等特殊订单怎么处理？", "已开票订单发生全额或部分退款时，系统会自动同步售后状态并转入红冲流程，支持自动或一键红冲重开；针对国补订单支持独立专项开票规则；针对补差、价保、赠品分摊及定制款订单，可配置自动备注或规则拦截，由财务集中审核后再开具。"],
        ["对接各电商平台和电子税务局安全吗？需要安装税控盘吗？", "系统采用各电商平台官方正规授权接口直连，零爬虫技术，全程加密传输，彻底杜绝店铺风控隐患；已全面适配国家无盘数电发票（普票/专票），无需采购和维护物理税控盘，也兼容线下批量导入开票场景。"],
        ["免费试用怎么开通？配置上线需要多长时间？", "在下方表单提交您的店铺平台与联系方式，或直接致电 176-1215-4069，专属顾问将为您开通试用并拉建一对一售后对接群，全程协助完成平台授权与商品税编匹配，通常当天即可配置完成投入使用。"]
      ],

      /* 【13. 联系区、二维码与页脚文案】 */
      contactTitle: "聊聊您的店铺结构，<br/>获取专属聚合开票方案",
      contactDesc: "提交后 15 分钟内（工作日）专属财税顾问回电，免费提供线上系统演示、多主体架构诊断及限时试用权益。",
      qrPreTitle: "扫码添加售前顾问咨询",
      qrPreSub: "1对1解答 · 快速开通",
      qrAfterTitle: "扫码添加售后顾问支持",
      qrAfterSub: "专属对接 · 响应及时",
      qrMpTitle: "关注电商通公众号",
      qrMpSub: "获取数电票政策动态与开票实务干货",
      formTitle: "申请免费试用 / 预约系统演示",
      formDesc: "填写基础经营情况，顾问将提前按您的平台与主体结构准备演示环境。",
      footerDesc: "专注服务多公司、多平台、多店铺电商商家的聚合开票SaaS系统。一套系统实现订单自动归集、数电自动开票、结果自动上传与售后自动红冲。",
      copyright: "© 2026 电商通开票 · 安徽百望数电科技有限公司 版权所有"
    };
    /* ==================== 以上为全部可修改中文文案区 ==================== */

    document.documentElement.classList.add('dst-boot');
    setTimeout(function () {
      if (!document.getElementById('dst-app')) {
        document.documentElement.classList.remove('dst-boot');
      }
    }, 5000);

    var CSS = [
      'html.dst-boot #jzRoot{opacity:0!important;pointer-events:none!important}',
      'html.dst-ready{margin:0!important;padding:0!important;height:auto!important;max-height:none!important;overflow-y:auto!important;overflow-x:clip!important;scroll-behavior:smooth!important;background:#fffdf9!important;zoom:1!important;transform:none!important}',
      'html.dst-ready body{margin:0!important;padding:0!important;width:100%!important;max-width:none!important;height:auto!important;min-height:100%!important;max-height:none!important;overflow:visible!important;position:static!important;background:#fffdf9!important;zoom:1!important;transform:none!important;filter:none!important;pointer-events:auto!important}',
      'html.dst-ready,html.dst-ready #jzRoot,body>#dst-app{--theme-color:#e0651a!important;--theme-color-rgb:224,101,26!important}',
      /* 阶段A（水合等待期）：不改写#jzRoot任何子节点、不设display:none，让凡科Vue 2 SSR Hydration与异步模块完整挂载 */
      'html.dst-ready:not(.dst-form-hydrated) #jzRoot{position:fixed!important;top:0!important;left:0!important;width:100%!important;height:100vh!important;opacity:0!important;pointer-events:none!important;overflow:hidden!important;z-index:-1!important}',
      /* 阶段B（水合完成期）：释放#jzRoot零占位透明宿主，确保AI智能体、隐私协议弹窗、手机端弹窗全部可用 */
      'html.dst-ready.dst-form-hydrated #jzRoot,html.dst-ready.dst-form-hydrated #jz_web,html.dst-ready.dst-form-hydrated #jzWebContainer{position:static!important;width:100%!important;height:0!important;min-height:0!important;max-height:none!important;margin:0!important;padding:0!important;overflow:visible!important;opacity:1!important;pointer-events:none!important;background:transparent!important;z-index:auto!important;transform:none!important}',
      'html.dst-ready.dst-form-hydrated #jzFullScreenPagination,html.dst-ready.dst-form-hydrated #jzWebContainer>:not(.p_popup_layer):not(.p_popup_win):not(.p_popup_container){display:none!important}',
      'html.dst-ready .s_aiAgent__wrap{z-index:250!important;pointer-events:auto!important;opacity:1!important;visibility:visible!important}',
      /* 凡科下拉框(body>.select_list_wrap)、校验/提交提示(.c_popup)、隐私协议(#formProtocol)、移动端弹窗置顶且暖橙适配 */
      'html.dst-ready #formProtocol,html.dst-ready #jzRoot .p_popup_layer,html.dst-ready #jzRoot .p_popup_win,html.dst-ready #jzRoot .p_popup_container,html.dst-ready body>.select_list_wrap,html.dst-ready body>.c_popup{z-index:999999!important;pointer-events:auto!important}',
      'html.dst-ready body>.select_list_wrap{border:1px solid #cfb8a0!important;border-radius:10px!important;box-shadow:0 12px 28px -8px rgba(61,38,24,.18)!important;background:#fffdf9!important;padding:6px!important}',
      'html.dst-ready body>.select_list_wrap .select_item{color:#3b2619!important;font-size:14px!important;border-radius:6px!important}',
      'html.dst-ready body>.select_list_wrap .select_item:hover{background:#fdf5ec!important;color:#c4520e!important}',
      'html.dst-ready body>.select_list_wrap .select_item.active,html.dst-ready body>.select_list_wrap .select_item.selected,html.dst-ready body>.select_list_wrap .select_item.select_active{background:#fceada!important;color:#c4520e!important;font-weight:700!important}',
      /* 主容器 #dst-app 直接挂在 document.body，独立于凡科 Vue 树，绝不被隐藏或冲掉 */
      'body>#dst-app,#dst-app{--iv:#fffdf9;--sd:#f6efe6;--tn:#efe4d6;--es:#3d2618;--co:#2c1b11;--o7:#c4520e;--o6:#e0651a;--o1:#fceada;--o0:#fdf5ec;--i9:#22140d;--i8:#3b2619;--i6:#4e382a;--i5:#695040;--bd:#e2d2c0;--bs:#cfb8a0;--g7:#246b3e;--g0:#ebf6ee;--y7:#a85e06;--y0:#fdf2da;display:block!important;opacity:1!important;visibility:visible!important;pointer-events:auto!important;position:relative!important;z-index:10!important;width:100%!important;min-height:100vh!important;font-family:"Microsoft YaHei","PingFang SC","Hiragino Sans GB","Noto Sans SC",-apple-system,sans-serif!important;font-size:16px!important;line-height:1.7!important;color:var(--i9);background:var(--iv);text-align:left;text-rendering:optimizeLegibility;transform:none!important;zoom:1!important}',
      '#dst-app *,#dst-app *::before,#dst-app *::after{box-sizing:border-box}',
      '#dst-app a{color:inherit;text-decoration:none}',
      '#dst-app img{max-width:100%;display:block}',
      '#dst-app section[id]{scroll-margin-top:78px}',
      '#dst-app .w{width:100%;max-width:1200px;margin:0 auto;padding:0 24px}',
      '#dst-app .tn{font-variant-numeric:tabular-nums}',
      '#dst-app .kk{font-size:13px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--o7);margin:0 0 10px}',
      '#dst-app .h1{margin:0;font-size:46px;line-height:1.22;letter-spacing:-.015em;font-weight:700;color:var(--i9)}',
      '#dst-app .h2{margin:0;font-size:34px;line-height:1.3;letter-spacing:-.01em;font-weight:700;color:var(--i9)}',
      '#dst-app .h3{margin:0;font-size:19px;line-height:1.4;font-weight:700;color:var(--i9)}',
      '#dst-app .ld{margin:12px 0 0;font-size:16px;line-height:1.75;color:var(--i6)}',
      '#dst-app .ac{color:var(--o6)}',
      '#dst-app .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;font-family:inherit;font-size:15px;font-weight:600;border-radius:10px;padding:12px 24px;cursor:pointer;border:1px solid transparent;transition:background-color .18s ease,border-color .18s ease,color .18s ease}',
      '#dst-app .bp{background:var(--o6);color:#fff;box-shadow:0 6px 16px -6px rgba(224,101,26,.55)}',
      '#dst-app .bp:hover{background:var(--o7)}',
      '#dst-app .bo{background:var(--iv);color:var(--i9);border-color:var(--bs)}',
      '#dst-app .bo:hover{background:var(--sd);border-color:var(--o6);color:var(--o7)}',
      '#dst-app .hd{position:fixed;top:0;left:0;right:0;z-index:200;background:#fffdf9;border-bottom:1px solid var(--bd);box-shadow:0 2px 10px -6px rgba(61,38,24,.12)}',
      '#dst-app .hdi{height:72px;display:flex;align-items:center;justify-content:space-between;gap:16px}',
      '#dst-app .br{display:flex;align-items:center;gap:12px;flex-shrink:0}',
      '#dst-app .br img{height:34px;width:auto;object-fit:contain}',
      '#dst-app .bn{font-size:18px;font-weight:700;color:var(--i9);line-height:1.2}',
      '#dst-app .bs{font-size:13px;color:var(--i5);margin-top:2px}',
      '#dst-app .nv{display:flex;align-items:center;gap:24px;font-size:15px;font-weight:600;color:var(--i8);white-space:nowrap}',
      '#dst-app .nv a{position:relative;padding:6px 0;transition:color .16s ease}',
      '#dst-app .nv a:hover,#dst-app .nv a.active{color:var(--o6)}',
      '#dst-app .nv a.active::after{content:"";position:absolute;left:0;right:0;bottom:-2px;height:2px;border-radius:2px;background:var(--o6)}',
      '#dst-app .ha{display:flex;align-items:center;gap:14px;flex-shrink:0}',
      '#dst-app .mb{display:none;background:transparent;border:1px solid var(--bd);border-radius:8px;padding:7px 11px;font-size:18px;color:var(--i8);cursor:pointer}',
      '#dst-app .mn{display:none;border-top:1px solid var(--bd);background:var(--iv);padding:12px 24px 16px}',
      '#dst-app .mn.open{display:block}',
      '#dst-app .mn a{display:block;padding:10px 0;font-size:15px;font-weight:600;color:var(--i8);border-bottom:1px solid #f2e8dc}',
      '#dst-app .mn a.active{color:var(--o6)}',
      '#dst-app .sec{padding:76px 0;border-bottom:1px solid var(--bd)}',
      '#dst-app .bi{background:var(--iv)}',
      '#dst-app .bsd{background:var(--sd)}',
      '#dst-app .bh{background:radial-gradient(56% 52% at 84% 16%,rgba(224,101,26,.10),transparent 70%),radial-gradient(48% 48% at 10% 88%,rgba(168,122,82,.10),transparent 72%),linear-gradient(180deg,#f7efe4 0%,#fbf6ee 52%,#fffdf9 100%);padding:132px 0 64px;border-bottom:1px solid var(--bd)}',
      '#dst-app .be{background:linear-gradient(135deg,#3a2316 0%,#4f301e 55%,#623b23 100%);color:#fffaf3;border-bottom:none}',
      '#dst-app .hg{display:grid;grid-template-columns:1.04fr .96fr;gap:42px;align-items:center}',
      '#dst-app .hds{margin:20px 0 0;font-size:17px;line-height:1.78;color:var(--i6)}',
      '#dst-app .hds strong{color:var(--i9);font-weight:700}',
      '#dst-app .pr{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:24px}',
      '#dst-app .pl{background:var(--iv);border:1px solid var(--bd);border-radius:10px;padding:10px 10px;font-size:14px;font-weight:600;color:var(--i8);display:flex;align-items:center;gap:6px;white-space:nowrap}',
      '#dst-app .pl span{color:var(--o6);font-weight:700;font-size:13px}',
      '#dst-app .cr{display:flex;flex-wrap:wrap;gap:14px;margin-top:26px}',
      '#dst-app .ti{display:flex;flex-wrap:wrap;gap:18px;margin-top:22px;font-size:14px;font-weight:500;color:var(--i6)}',
      '#dst-app .cn{background:var(--iv);border:1px solid var(--bs);border-radius:16px;box-shadow:0 18px 40px -20px rgba(61,38,24,.20),0 4px 12px rgba(61,38,24,.06);overflow:hidden}',
      '#dst-app .cnh{background:var(--sd);padding:14px 18px;border-bottom:1px solid var(--bd);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}',
      '#dst-app .cnt{font-size:14px;font-weight:700;color:var(--i9);display:flex;align-items:center;gap:8px}',
      '#dst-app .onl{background:var(--g0);color:var(--g7);border:1px solid #b8dfc4;border-radius:6px;padding:2px 8px;font-size:13px;font-weight:700}',
      '#dst-app .ctb{padding:11px 16px;border-bottom:1px solid #f0e6da;display:flex;gap:8px;overflow-x:auto;background:var(--iv)}',
      '#dst-app .dt{border:none;background:transparent;color:var(--i6);font-family:inherit;font-size:13px;font-weight:700;padding:7px 13px;border-radius:8px;cursor:pointer;white-space:nowrap}',
      '#dst-app .dt:hover{background:var(--sd);color:var(--i9)}',
      '#dst-app .dt.active{background:var(--o6);color:#fff}',
      '#dst-app .cnb{padding:15px 16px;display:flex;flex-direction:column;gap:10px;min-height:278px}',
      '#dst-app .qr{background:#fbf7f1;border:1px solid #e7d8c7;border-radius:10px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:12px}',
      '#dst-app .ql{display:flex;align-items:center;gap:10px;min-width:0}',
      '#dst-app .pt{padding:4px 9px;border-radius:6px;font-size:13px;font-weight:700;flex-shrink:0}',
      '#dst-app .qo{font-size:14px;font-weight:700;color:var(--i9);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '#dst-app .qe{font-size:13px;color:var(--i5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}',
      '#dst-app .qrr{text-align:right;flex-shrink:0}',
      '#dst-app .st{display:inline-block;margin-top:4px;padding:2px 8px;border-radius:5px;font-size:13px;font-weight:700}',
      '#dst-app .cnf{background:var(--sd);padding:12px 18px;border-top:1px solid var(--bd);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:13px;font-weight:600;color:var(--i6)}',
      '#dst-app .mg{margin-top:50px;padding-top:32px;border-top:1px solid var(--bd);display:grid;grid-template-columns:repeat(4,1fr);gap:24px}',
      '#dst-app .mnm{font-size:36px;font-weight:700;color:var(--i9);line-height:1.15}',
      '#dst-app .mnm span{color:var(--o6)}',
      '#dst-app .ml{font-size:16px;font-weight:700;color:var(--i8);margin-top:6px}',
      '#dst-app .ms{font-size:13px;color:var(--i5);margin-top:4px;line-height:1.55}',
      '#dst-app .sh{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:36px;flex-wrap:wrap}',
      '#dst-app .shn{max-width:100%;margin-bottom:36px}',
      '#dst-app .api-callout{display:inline-flex;align-items:center;gap:8px;background:var(--o0);border:1px solid #efc298;border-left:4px solid var(--o6);color:var(--i9);font-size:15px;font-weight:700;padding:9px 16px;border-radius:8px;line-height:1.5}',
      '#dst-app .pg{display:grid;grid-template-columns:repeat(10,1fr);gap:10px}',
      '#dst-app .pc{background:var(--sd);border:1px solid var(--bd);border-radius:12px;padding:14px 6px;text-align:center;transition:border-color .18s ease,background-color .18s ease}',
      '#dst-app .pc:hover{background:var(--iv);border-color:var(--o6)}',
      '#dst-app .pb{width:38px;height:38px;margin:0 auto;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700}',
      '#dst-app .pn{font-size:14px;font-weight:700;color:var(--i9);margin-top:8px}',
      '#dst-app .pa{font-size:13px;color:var(--o7);margin-top:3px;font-weight:600}',
      '#dst-app .g3{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}',
      '#dst-app .g4{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}',
      '#dst-app .g5{display:grid;grid-template-columns:repeat(5,1fr);gap:14px}',
      '#dst-app .cd{background:var(--iv);border:1px solid var(--bd);border-radius:14px;padding:24px;box-shadow:0 1px 3px rgba(61,38,24,.05),0 8px 22px -12px rgba(61,38,24,.09);display:flex;flex-direction:column;justify-content:space-between;transition:border-color .2s ease}',
      '#dst-app .cd:hover{border-color:#d9a77e}',
      '#dst-app .cp{margin:10px 0 0;font-size:15px;line-height:1.72;color:var(--i6)}',
      '#dst-app .ptp{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}',
      '#dst-app .ptg{background:var(--o1);color:var(--o7);font-size:13px;font-weight:700;padding:4px 10px;border-radius:6px}',
      '#dst-app .ptg2{background:var(--y0);color:var(--y7)}',
      '#dst-app .icb{width:46px;height:46px;border-radius:12px;background:var(--o1);color:var(--o7);display:flex;align-items:center;justify-content:center;margin-bottom:16px}',
      '#dst-app .cf{margin-top:16px;padding-top:12px;border-top:1px solid #f0e6da;font-size:13px;font-weight:700;color:var(--o7)}',
      '#dst-app .acard{background:rgba(255,248,238,.08);border:1px solid rgba(255,224,194,.18);border-radius:14px;padding:22px}',
      '#dst-app .acard.hl{background:rgba(224,101,26,.24);border-color:rgba(240,124,43,.58)}',
      '#dst-app .scard{background:rgba(255,248,238,.08);border:1px solid rgba(255,224,194,.16);border-radius:12px;padding:20px}',
      '#dst-app .rb{background:var(--sd);border:1px solid var(--bd);border-radius:16px;padding:36px;margin-bottom:54px}',
      '#dst-app .rg{display:grid;grid-template-columns:.92fr 1.08fr;gap:32px;align-items:center}',
      '#dst-app .sg{margin-top:18px}',
      '#dst-app .sgh{display:flex;justify-content:space-between;font-size:15px;font-weight:700;margin-bottom:8px;color:var(--i8)}',
      '#dst-app input[type=range].rng{-webkit-appearance:none;appearance:none;width:100%;height:7px;border-radius:999px;background:#d8c4ae;outline:none}',
      '#dst-app input[type=range].rng::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:22px;height:22px;border-radius:50%;background:var(--o6);border:3px solid #fffdf9;box-shadow:0 2px 8px rgba(196,82,14,.42);cursor:pointer}',
      '#dst-app .rc{background:var(--iv);border:1px solid var(--bd);border-radius:12px;padding:20px}',
      '#dst-app .rc.ro{border-color:#e9a374;background:var(--o0)}',
      '#dst-app .rc.rd{background:var(--es);border-color:var(--es);color:#fffdf9}',
      '#dst-app .tw{overflow-x:auto;border:1px solid var(--bd);border-radius:16px;background:var(--iv)}',
      '#dst-app .tb{width:100%;min-width:680px;border-collapse:collapse;text-align:left;font-size:15px}',
      '#dst-app .tb th{padding:16px 20px;background:var(--sd);border-bottom:1px solid var(--bd);font-size:15px;font-weight:700;color:var(--i8)}',
      '#dst-app .tb th.hl{background:var(--o1);color:var(--o7)}',
      '#dst-app .tb td{padding:15px 20px;border-bottom:1px solid #f2e8dc;color:var(--i6);line-height:1.65}',
      '#dst-app .tb tr:last-child td{border-bottom:none}',
      '#dst-app .tb td:first-child{font-weight:700;color:var(--i9);width:180px}',
      '#dst-app .tb td.hl{background:var(--o0);color:var(--i9);font-weight:600}',
      '#dst-app .ch{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}',
      '#dst-app .cb{display:flex;align-items:center;gap:12px;min-width:0}',
      '#dst-app .clw{width:64px;height:42px;border-radius:8px;background:#fff;border:1px solid var(--bd);padding:4px 6px;display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden}',
      '#dst-app .clw img{max-width:100%;max-height:100%;object-fit:contain}',
      '#dst-app .clt{font-size:13px;font-weight:800;letter-spacing:-.02em;white-space:nowrap}',
      '#dst-app .cc{background:var(--tn);color:var(--i8);font-size:13px;font-weight:700;padding:4px 10px;border-radius:6px;flex-shrink:0}',
      '#dst-app .ct{margin-top:16px;padding-top:12px;border-top:1px solid #f0e6da;display:flex;flex-wrap:wrap;gap:6px}',
      '#dst-app .ct span{background:var(--o0);border:1px solid #f5d8bd;color:var(--o7);font-size:13px;font-weight:600;padding:3px 9px;border-radius:5px}',
      /* 更多合作品牌横滑整行墙 */
      '#dst-app .bw{margin-top:26px;background:var(--iv);border:1px solid var(--bd);border-radius:14px;padding:18px 22px 20px;box-shadow:0 1px 3px rgba(61,38,24,.04),0 8px 20px -14px rgba(61,38,24,.08)}',
      '#dst-app .bwh{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;flex-wrap:wrap}',
      '#dst-app .bwt{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
      '#dst-app .bwbadge{background:var(--o1);color:var(--o7);font-size:12px;font-weight:700;padding:3px 9px;border-radius:6px}',
      '#dst-app .bwctrl{display:flex;align-items:center;gap:8px}',
      '#dst-app .bwbtn{width:34px;height:34px;border-radius:8px;border:1px solid var(--bs);background:var(--iv);color:var(--i8);font-size:18px;line-height:1;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:all .16s ease}',
      '#dst-app .bwbtn:hover{background:var(--o6);border-color:var(--o6);color:#fff}',
      '#dst-app .bwmask{position:relative;overflow:hidden}',
      '#dst-app .bwmask::before,#dst-app .bwmask::after{content:"";position:absolute;top:0;bottom:0;width:32px;z-index:2;pointer-events:none}',
      '#dst-app .bwmask::before{left:0;background:linear-gradient(90deg,var(--iv) 0%,rgba(255,253,249,0) 100%)}',
      '#dst-app .bwmask::after{right:0;background:linear-gradient(270deg,var(--iv) 0%,rgba(255,253,249,0) 100%)}',
      '#dst-app .bwtrack{display:flex;flex-wrap:nowrap;gap:14px;overflow-x:auto;scrollbar-width:none;-ms-overflow-style:none;padding:4px 8px;cursor:grab;user-select:none}',
      '#dst-app .bwtrack::-webkit-scrollbar{display:none}',
      '#dst-app .bwtrack.dragging{cursor:grabbing}',
      '#dst-app .bwitem{flex:0 0 auto;min-width:154px;height:66px;padding:0 18px;border-radius:10px;background:var(--sd);border:1px solid var(--bd);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;transition:border-color .18s ease,background-color .18s ease,transform .18s ease}',
      '#dst-app .bwitem:hover{background:var(--o0);border-color:var(--o6);transform:translateY(-1px)}',
      '#dst-app .bwn{font-size:16px;font-weight:800;color:var(--i9);letter-spacing:.02em;line-height:1.2;white-space:nowrap}',
      '#dst-app .bwe{font-size:11px;font-weight:700;color:var(--i5);letter-spacing:.08em;margin-top:4px;white-space:nowrap}',
      '#dst-app .pil{background:var(--sd);border:1px solid var(--bd);border-radius:16px;padding:28px}',
      '#dst-app .cm{background:var(--iv);border:1px solid var(--bd);border-radius:12px;padding:18px 20px;display:flex;align-items:flex-start;gap:10px}',
      '#dst-app .dot{width:9px;height:9px;border-radius:50%;background:var(--o6);margin-top:8px;flex-shrink:0}',
      '#dst-app .fl{max-width:900px;margin:0 auto;display:flex;flex-direction:column;gap:14px}',
      '#dst-app .fi{background:var(--iv);border:1px solid var(--bd);border-radius:12px;padding:20px 24px}',
      '#dst-app .fi summary{display:flex;align-items:center;justify-content:space-between;cursor:pointer;list-style:none;font-size:16px;font-weight:700;color:var(--i9)}',
      '#dst-app .fi summary::-webkit-details-marker{display:none}',
      '#dst-app .fi p{margin:12px 0 0;font-size:15px;line-height:1.75;color:var(--i6)}',
      '#dst-app .cg{display:grid;grid-template-columns:.88fr 1.12fr;gap:32px;align-items:stretch}',
      '#dst-app .cl{border-radius:16px;background:linear-gradient(145deg,#3c2416 0%,#56341f 62%,#6d4125 100%);color:#fffdf9;padding:34px;display:flex;flex-direction:column;justify-content:space-between}',
      '#dst-app .ci{margin-top:26px;padding-top:20px;border-top:1px solid rgba(255,224,194,.18);display:flex;flex-direction:column;gap:14px}',
      '#dst-app .qrg{margin-top:26px;padding-top:20px;border-top:1px solid rgba(255,224,194,.18);display:grid;grid-template-columns:1fr 1fr;gap:14px}',
      '#dst-app .qrc{background:rgba(255,248,240,.1);border:1px solid rgba(255,224,194,.22);border-radius:12px;padding:16px;text-align:center}',
      '#dst-app .qrf{width:136px;height:136px;margin:0 auto;border-radius:10px;background:#fff;padding:6px;display:flex;align-items:center;justify-content:center;overflow:hidden}',
      '#dst-app .qrf img{width:100%;height:100%;object-fit:contain}',
      '#dst-app .crr{background:var(--iv);border:1px solid var(--bd);border-radius:16px;padding:32px;box-shadow:0 1px 3px rgba(61,38,24,.05),0 8px 22px -12px rgba(61,38,24,.09)}',
      /* 凡科原生表单 v9 皮肤：自动还原 v7 双列网格 + 暖橙胶囊多选平台标签 + 高质感按钮（兼容 s_0 与 s_2 全部凡科风格） */
      '#dst-native-form-slot,#dst-native-form-slot *{pointer-events:auto!important;visibility:visible!important}',
      '#dst-native-form-slot .animateModule,#dst-native-form-slot .jz_module,#dst-native-form-slot .module_wrap,#dst-native-form-slot .module_content,#dst-native-form-slot .m_online_form_content,#dst-native-form-slot .m_form{display:block!important;position:relative!important;width:100%!important;max-width:100%!important;height:auto!important;margin:0!important;padding:0!important;background:transparent!important;border:none!important;box-shadow:none!important;opacity:1!important;transform:none!important}',
      '#dst-native-form-slot .form_title{display:none!important}',
      '#dst-native-form-slot .form_container{display:flex!important;flex-wrap:wrap!important;align-items:flex-start!important;gap:0 14px!important;width:100%!important;margin:0!important;padding:0!important;list-style:none!important;background:transparent!important;border:none!important;box-shadow:none!important}',
      '#dst-native-form-slot .form_item_wrap{display:block!important;float:none!important;flex:0 0 100%!important;width:100%!important;order:2!important;margin:0 0 14px 0!important;padding:0!important;list-style:none!important}',
      '#dst-native-form-slot .form_item_wrap.dst-nf-short{order:1!important}',
      '#dst-native-form-slot .form_item_wrap.dst-nf-half{flex:0 0 calc(50% - 7px)!important;width:calc(50% - 7px)!important}',
      '#dst-native-form-slot .form_item_wrap.dst-nf-chips{order:2!important}',
      '#dst-native-form-slot .form_item_wrap.dst-nf-area{order:3!important}',
      '#dst-native-form-slot .form_item_wrap.dst-nf-verify,#dst-native-form-slot .form_item_wrap.formitem_verifyCode{order:4!important}',
      '#dst-native-form-slot .form_item_wrap.formitem_formProtocol{order:5!important;margin-bottom:12px!important}',
      '#dst-native-form-slot .form_item_wrap.formitem_submit{order:6!important;margin-bottom:0!important}',
      '#dst-native-form-slot .form_item,#dst-native-form-slot .form_item .content{position:relative!important;width:100%!important;margin:0!important;padding:0!important}',
      '#dst-native-form-slot h3.title,#dst-native-form-slot .form_item_title,#dst-native-form-slot .item_title{display:block!important;font-size:14px!important;font-weight:700!important;color:#3b2619!important;margin:0 0 6px 0!important;padding:0!important;line-height:1.45!important;text-align:left!important}',
      '#dst-native-form-slot h3.title .required_icon{position:static!important;display:inline!important;margin-left:3px!important;color:#e0651a!important;font-weight:700!important;line-height:1!important}',
      '#dst-native-form-slot .content .required_icon{position:absolute!important;left:10px!important;top:50%!important;transform:translateY(-50%)!important;color:#e0651a!important;line-height:1!important;pointer-events:none!important}',
      '#dst-native-form-slot .item_type_textarea .content .required_icon{top:16px!important;transform:none!important}',
      '#dst-native-form-slot .form_item_wrap.formitem_submit h3{display:none!important}',
      '#dst-native-form-slot .phone_number_area,#dst-native-form-slot .phone_number_wrap{width:100%!important;display:block!important}',
      '#dst-native-form-slot .input_style,#dst-native-form-slot .textarea_style,#dst-native-form-slot .select_input{width:100%!important;border:1px solid #cfb8a0!important;border-radius:9px!important;background:#fff!important;color:#22140d!important;font-family:inherit!important;font-size:15px!important;padding:10px 13px!important;height:auto!important;min-height:44px!important;line-height:1.48!important;box-shadow:none!important;transition:border-color .16s ease,box-shadow .16s ease!important}',
      '#dst-native-form-slot .dst-nf-inreq .input_style,#dst-native-form-slot .dst-nf-inreq .textarea_style,#dst-native-form-slot .dst-nf-inreq .select_input{padding-left:22px!important}',
      '#dst-native-form-slot .textarea_style{min-height:88px!important;height:88px!important;resize:vertical!important}',
      '#dst-native-form-slot .input_style:focus,#dst-native-form-slot .textarea_style:focus,#dst-native-form-slot .select_input:focus{border-color:#e0651a!important;box-shadow:0 0 0 3px rgba(224,101,26,.14)!important;outline:none!important}',
      '#dst-native-form-slot .select_input_wrapper{position:relative!important;display:flex!important;align-items:center!important;width:100%!important;cursor:pointer!important}',
      '#dst-native-form-slot .select_input_wrapper .select_input{padding-right:36px!important;cursor:pointer!important}',
      '#dst-native-form-slot .select_input_wrapper .arrow{position:absolute!important;right:12px!important;top:50%!important;transform:translateY(-50%)!important;color:#5c4333!important;cursor:pointer!important}',
      /* 多选平台 / 单选选项直接呈现为 v7 同款暖橙胶囊标签按钮 */
      '#dst-native-form-slot .item_type_checkbox .checkbox_style,#dst-native-form-slot .item_type_radio .radio_style{display:flex!important;flex-wrap:wrap!important;gap:8px!important;padding:2px 0!important;margin:0!important;list-style:none!important}',
      '#dst-native-form-slot .item_type_checkbox .checkbox_item,#dst-native-form-slot .item_type_radio .radio_item{display:inline-flex!important;align-items:center!important;justify-content:center!important;float:none!important;width:auto!important;max-width:100%!important;height:auto!important;min-height:0!important;padding:6px 13px!important;margin:0!important;border-radius:8px!important;border:1px solid #cfb8a0!important;background:#fffdf9!important;color:#3b2619!important;font-size:14px!important;font-weight:500!important;line-height:1.4!important;cursor:pointer!important;list-style:none!important;user-select:none!important;transition:all .15s ease!important}',
      '#dst-native-form-slot .item_type_checkbox .checkbox_item:hover,#dst-native-form-slot .item_type_radio .radio_item:hover{border-color:#e0651a!important;color:#c4520e!important;background:#fdf5ec!important}',
      '#dst-native-form-slot .item_type_checkbox .checkbox_item.checkbox_active,#dst-native-form-slot .item_type_radio .radio_item.radio_active{background:#fceada!important;border-color:#e0651a!important;color:#c4520e!important;font-weight:700!important}',
      '#dst-native-form-slot .item_type_checkbox .checkbox_item .checkbox_inner,#dst-native-form-slot .item_type_radio .radio_item .radio_inner{display:none!important}',
      '#dst-native-form-slot .item_type_checkbox .checkbox_item .checkbox_inner_text,#dst-native-form-slot .item_type_radio .radio_item .radio_inner_text{color:inherit!important;font-weight:inherit!important}',
      /* 隐私协议勾选框保留经典方框打钩样式（零蓝色） */
      '#dst-native-form-slot .form_protocol{display:flex!important;align-items:center!important;gap:6px!important;flex-wrap:wrap!important;cursor:pointer!important;font-size:13px!important;color:#5c4333!important;margin-top:2px!important}',
      '#dst-native-form-slot .form_protocol .checkbox_style{display:inline-flex!important;margin:0!important;padding:0!important;list-style:none!important}',
      '#dst-native-form-slot .form_protocol .checkbox_item{display:inline-flex!important;align-items:center!important;margin:0!important;padding:0!important;border:none!important;background:transparent!important;cursor:pointer!important;list-style:none!important}',
      '#dst-native-form-slot .form_protocol .checkbox_item .checkbox_inner{width:17px!important;height:17px!important;min-width:17px!important;border-radius:4px!important;border:1.5px solid #c9b29a!important;background:#fff!important;color:#fff!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;transition:background-color .15s ease,border-color .15s ease!important}',
      '#dst-native-form-slot .form_protocol .checkbox_item.checkbox_active .checkbox_inner{background:#e0651a!important;border-color:#e0651a!important;color:#fff!important}',
      '#dst-native-form-slot .form_protocol .checkbox_item .checkbox_inner svg{width:12px!important;height:12px!important;display:block!important}',
      '#dst-native-form-slot .form_protocol_title{color:#c4520e!important;font-weight:600!important;cursor:pointer!important}',
      '#dst-native-form-slot .form_protocol_title:hover{text-decoration:underline!important}',
      /* 兼容 s_0 按钮外层容器 effect_btn_container 与直接 button.form_submit */
      '#dst-native-form-slot .effect_btn_container{width:100%!important;max-width:100%!important;height:auto!important;display:block!important;margin:4px 0 0 0!important;padding:0!important;background:transparent!important;border:none!important}',
      '#dst-native-form-slot .effect_btn_container .after{display:none!important}',
      '#dst-native-form-slot button.form_submit,#dst-native-form-slot .form_submit{width:100%!important;height:48px!important;border-radius:10px!important;background:#e0651a!important;border:1px solid #e0651a!important;color:#fff!important;font-family:inherit!important;font-size:16px!important;font-weight:700!important;box-shadow:0 6px 16px -6px rgba(224,101,26,.55)!important;cursor:pointer!important;transition:background-color .16s ease!important}',
      '#dst-native-form-slot button.form_submit:hover,#dst-native-form-slot .form_submit:hover{background:#c4520e!important;border-color:#c4520e!important}',
      '#dst-app .dst-form-loading{padding:36px 20px;text-align:center;font-size:14px;color:var(--i5);background:var(--sd);border:1px dashed var(--bs);border-radius:12px}',
      /* 凡科单字段表单离屏桥接容器（保持 Vue 2 实时活跃与可提交，零占位不影响排版） */
      '#dst-app #dst-native-form-slot #dst-native-bridge-host{position:fixed!important;left:-9999px!important;top:0!important;width:360px!important;height:1px!important;overflow:hidden!important;opacity:0!important;pointer-events:none!important;z-index:-1!important}',
      /* v7 同款完整 6 项双列 + 10 大平台胶囊表单样式（桥接模式 & 兜底模式共用） */
      '#dst-app .df-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}',
      '#dst-app .df-fld{margin-bottom:14px}',
      '#dst-app .df-lbl{display:block;font-size:14px;font-weight:700;color:var(--i8);margin-bottom:6px}',
      '#dst-app .df-in,#dst-app .df-sel,#dst-app .df-ta{width:100%;padding:10px 13px;border:1px solid var(--bs);border-radius:9px;background:#fff;font-family:inherit;font-size:15px;color:var(--i9);outline:none;transition:border-color .16s ease,box-shadow .16s ease}',
      '#dst-app .df-in:focus,#dst-app .df-sel:focus,#dst-app .df-ta:focus{border-color:var(--o6);box-shadow:0 0 0 3px rgba(224,101,26,.14)}',
      '#dst-app .df-chips{display:flex;flex-wrap:wrap;gap:8px}',
      '#dst-app .df-chip{padding:6px 12px;border-radius:8px;border:1px solid var(--bs);background:var(--iv);color:var(--i8);font-family:inherit;font-size:14px;font-weight:500;cursor:pointer;transition:all .15s ease}',
      '#dst-app .df-chip:hover{border-color:var(--o6);color:var(--o7);background:var(--o0)}',
      '#dst-app .df-chip.active{background:var(--o1);border-color:var(--o6);color:var(--o7);font-weight:700}',
      '#dst-app .df-foot{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-top:8px}',
      '#dst-app .df-fb{display:none;margin-top:14px;padding:14px 16px;border-radius:10px;background:var(--g0);border:1px solid #b8dfc4;color:var(--g7);font-size:14px;line-height:1.65}',
      '#dst-app .df-fb.df-err{background:var(--o0);border-color:#e9a374;color:var(--o7)}',
      /* 行业资讯列表页(/nr.jsp, /sys-nr/) & 文章详情页(/sys-nd/*.html, /h-nd-*.html) 暖棕暖橙皮肤 */
      '#dst-app .nh{background:radial-gradient(56% 52% at 84% 16%,rgba(224,101,26,.10),transparent 70%),linear-gradient(180deg,#f7efe4 0%,#fbf6ee 58%,#fffdf9 100%);padding:130px 0 48px;border-bottom:1px solid var(--bd)}',
      '#dst-app .nhi{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;flex-wrap:wrap}',
      '#dst-app .nbody{padding:48px 0 76px;background:var(--sd);min-height:520px}',
      '#dst-app .ncard{background:var(--iv);border:1px solid var(--bd);border-radius:16px;padding:32px;box-shadow:0 1px 3px rgba(61,38,24,.05),0 10px 26px -14px rgba(61,38,24,.10)}',
      '#dst-app .acard-wrap{max-width:940px;margin:0 auto}',
      '#dst-app .bc{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:22px;font-size:14px;color:var(--i5)}',
      '#dst-app .bc a:hover{color:var(--o6)}',
      '#dst-app .nempty{text-align:center;padding:56px 24px;background:var(--sd);border:1px dashed var(--bs);border-radius:14px}',
      '#dst-app .nempty-ic{width:56px;height:56px;margin:0 auto 16px;border-radius:14px;background:var(--o1);color:var(--o7);display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700}',
      '#dst-app .actabanner{margin-top:32px;border-radius:16px;background:linear-gradient(135deg,#3c2416 0%,#56341f 62%,#6d4125 100%);color:#fffdf9;padding:28px 32px;display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap}',
      '#dst-news-slot,#dst-news-slot *,#dst-article-slot,#dst-article-slot *{pointer-events:auto!important;visibility:visible!important}',
      '#dst-news-slot .jz_module,#dst-news-slot .module_wrap,#dst-news-slot .module_content,#dst-news-slot .module_news_result_content,#dst-news-slot .module_news_list_content,#dst-article-slot .jz_module,#dst-article-slot .module_wrap,#dst-article-slot .module_content,#dst-article-slot .module_news_detail_content{display:block!important;position:relative!important;width:100%!important;max-width:100%!important;height:auto!important;margin:0!important;padding:0!important;background:transparent!important;border:none!important;box-shadow:none!important;opacity:1!important;transform:none!important;font-family:"Microsoft YaHei","PingFang SC","Hiragino Sans GB","Noto Sans SC",-apple-system,sans-serif!important}',
      '#dst-news-slot .module_header,#dst-news-slot .jz_module_title,#dst-news-slot .module_title_wrap,#dst-news-slot .formBanner{display:none!important}',
      '#dst-news-slot .news_result_item_line{position:relative!important;display:flex!important;align-items:flex-start!important;gap:20px!important;padding:22px 24px!important;margin:0 0 14px 0!important;background:#fffdf9!important;border:1px solid #e2d2c0!important;border-radius:12px!important;transition:border-color .18s ease,box-shadow .18s ease!important}',
      '#dst-news-slot .news_result_item_line:hover{border-color:#e0651a!important;box-shadow:0 8px 22px -12px rgba(61,38,24,.14)!important}',
      '#dst-news-slot .news_result_item_line:hover .news_result_item_title{color:#e0651a!important}',
      '#dst-news-slot .news_result_item_link{position:absolute!important;inset:0!important;z-index:2!important}',
      '#dst-news-slot .news_result_img_box{width:184px!important;height:118px!important;border-radius:10px!important;overflow:hidden!important;flex-shrink:0!important;background:#f6efe6!important}',
      '#dst-news-slot .news_result_img{width:100%!important;height:100%!important;background-size:cover!important;background-position:center!important}',
      '#dst-news-slot .news_result_item_content{flex:1!important;min-width:0!important}',
      '#dst-news-slot .news_result_item_header{display:flex!important;align-items:baseline!important;justify-content:space-between!important;gap:16px!important;flex-wrap:wrap!important}',
      '#dst-news-slot .news_result_item_title{margin:0!important;font-size:19px!important;font-weight:700!important;color:#22140d!important;line-height:1.45!important;transition:color .16s ease!important}',
      '#dst-news-slot .news_result_item_date{font-size:13px!important;color:#695040!important;font-variant-numeric:tabular-nums!important;flex-shrink:0!important}',
      '#dst-news-slot .news_result_item_summery{margin-top:8px!important;font-size:15px!important;line-height:1.72!important;color:#4e382a!important}',
      '#dst-news-slot .news_result_item_ext_line{margin-top:12px!important;display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important}',
      '#dst-news-slot .news_result_item_group_item{position:relative!important;z-index:3!important;display:inline-block!important;background:#fdf5ec!important;border:1px solid #f5d8bd!important;color:#c4520e!important;font-size:12px!important;font-weight:600!important;padding:3px 10px!important;border-radius:6px!important}',
      '#dst-news-slot .news_result_item_group_item:hover{background:#fceada!important;border-color:#e0651a!important}',
      '#dst-news-slot .news_result_parting_line{display:none!important}',
      '#dst-news-slot .news_list_card_item,#dst-news-slot .news_list_column_item{border-color:#e2d2c0!important;border-radius:12px!important;transition:border-color .18s ease!important}',
      '#dst-news-slot .news_list_card_item:hover,#dst-news-slot .news_list_column_item:hover{border-color:#e0651a!important}',
      '#dst-news-slot a:hover,#dst-article-slot a:hover{color:#e0651a!important}',
      '#dst-article-slot .news_detail_title{font-size:28px!important;line-height:1.38!important;font-weight:700!important;color:#22140d!important;margin:0 0 14px!important}',
      '#dst-article-slot .news_detail_info{color:#695040!important;font-size:14px!important;padding-bottom:18px!important;margin-bottom:22px!important;border-bottom:1px solid #e2d2c0!important}',
      '#dst-article-slot .news_detail_content_wrap{font-size:16px!important;line-height:1.85!important;color:#3b2619!important}',
      '#dst-article-slot .news_detail_content_wrap img{max-width:100%!important;height:auto!important;border-radius:10px!important;margin:14px auto!important}',
      '#dst-article-slot a{color:#c4520e!important}',
      /* 页脚（左侧新增公众号二维码优雅排版） */
      '#dst-app .ft{background:var(--co);color:#e2d3c6;padding:50px 0 38px}',
      '#dst-app .fg{display:grid;grid-template-columns:1.45fr .75fr 1.1fr;gap:32px;padding-bottom:30px;border-bottom:1px solid rgba(255,226,198,.14);align-items:start}',
      '#dst-app .fmp{display:inline-flex;align-items:center;gap:14px;margin-top:18px;padding:12px 14px;border-radius:12px;background:rgba(255,248,240,.07);border:1px solid rgba(255,224,194,.18);max-width:380px}',
      '#dst-app .fmp-qr{width:86px;height:86px;border-radius:8px;background:#fff;padding:5px;flex-shrink:0;display:flex;align-items:center;justify-content:center;overflow:hidden}',
      '#dst-app .fmp-qr img{width:100%;height:100%;object-fit:contain}',
      '#dst-app .ft ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:9px;font-size:14px;color:#d0beae}',
      '#dst-app .ft ul a:hover{color:#f6b27e}',
      '#dst-app .fb{padding-top:22px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;font-size:13px;color:#b8a391}',
      '#dst-app .fc{position:fixed;right:24px;bottom:92px;z-index:190;background:var(--o6);color:#fff;font-size:14px;font-weight:700;padding:11px 18px;border-radius:999px;white-space:nowrap;box-shadow:0 10px 24px -6px rgba(196,82,14,.55)}',
      '#dst-app .fc:hover{background:var(--o7)}',
      '@media(max-width:1080px){#dst-app .nv{gap:16px;font-size:14px}}',
      '@media(max-width:1024px){#dst-app .h1{font-size:38px}#dst-app .hg,#dst-app .rg,#dst-app .cg{grid-template-columns:1fr}#dst-app .pg{grid-template-columns:repeat(5,1fr)}#dst-app .g4,#dst-app .g5,#dst-app .mg{grid-template-columns:repeat(2,1fr)}}',
      '@media(max-width:768px){#dst-app .h1{font-size:30px}#dst-app .h2{font-size:25px}#dst-app .sec{padding:54px 0}#dst-app .nv{display:none}#dst-app .mb{display:inline-flex}#dst-app .pr,#dst-app .pg{grid-template-columns:repeat(2,1fr)}#dst-app .g3,#dst-app .g4,#dst-app .g5,#dst-app .fg,#dst-app .df-grid{grid-template-columns:1fr}#dst-app .rb,#dst-app .cl,#dst-app .crr,#dst-app .ncard{padding:22px}#dst-app .bw{padding:16px 14px}#dst-app .bwitem{min-width:136px;height:60px}#dst-native-form-slot .form_item_wrap.dst-nf-half{flex:0 0 100%!important;width:100%!important}#dst-news-slot .news_result_item_line{flex-direction:column!important;padding:18px 16px!important}#dst-news-slot .news_result_img_box{width:100%!important;height:170px!important}}'
    ].join('');

    var st = document.createElement('style');
    st.id = 'dst-fkw-style';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);

    var CDN = 'https://34524489.s21i.faiusr.com/4/';
    /* 售前顾问企业微信二维码（高清无损 1-bit PNG） */
    var WECOM_QR = 'data:image/png;base64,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';
    /* 售后顾问支持企业微信二维码（高清无损 1-bit PNG） */
    var AFTERSALES_QR = 'data:image/png;base64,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';

    var A = {
      logo: CDN + 'ABUIABAEGAAg4Yyx2AYotOqpJzCADzjDBQ.png',
      qrPre: WECOM_QR,
      qrAfter: AFTERSALES_QR,
      qrMp: CDN + 'ABUIABAEGAAgpJCx2AYo1MqpQjCCAjiCAg.png',
      c: [
        CDN + 'ABUIABAEGAAgvPuw2AYo6OSVsAYwwgM4yAE.png.webp',
        CDN + 'ABUIABAEGAAgwvuw2AYo4N7O3AYwwgM4yAE.png.webp',
        CDN + 'ABUIABAEGAAgyPuw2AYojKix3QUwwgM4yAE.png.webp',
        CDN + 'ABUIABAEGAAgzfuw2AYovZusgAQwwgM4yAE.png.webp',
        CDN + 'ABUIABAEGAAg0-uw2AYo29TlxgIwwgM4yAE.png.webp',
        CDN + 'ABUIABAEGAAg2fuw2AYooIG9xAcwwgM4yAE.png.webp'
      ]
    };
    var PLATS = [
      ['天猫', '猫', '#fde8e4', '#c93822'], ['淘宝', '淘', '#fceada', '#d95b16'],
      ['抖音电商', '抖', '#2f2017', '#fffdf9'], ['拼多多', '拼', '#fde6e8', '#c82841'],
      ['京东', '京', '#fbe5e2', '#b42b1c'], ['1688', '1688', '#fbe8d8', '#bf4f0e'],
      ['小红书', '红', '#fce4e6', '#cc2941'], ['视频号', '微', '#e9f5ec', '#2c7a48'],
      ['得物', '得', '#efe4d6', '#5c3d28'], ['淘工厂', '厂', '#fdf1d8', '#b06808']
    ];
    var DEMO = {
      auto: [['天猫', '#fde8e4', '#c93822', 'TM202612079812', '杭州优品商贸有限公司', '¥1,298.00', '已自动开票并回传', '#ebf6ee', '#246b3e'], ['抖音', '#3d2618', '#fffdf9', 'DY202612075431', '上海星辰供应链有限公司', '¥459.00', '已自动开票并回传', '#ebf6ee', '#246b3e'], ['京东', '#fbe5e2', '#b42b1c', 'JD202612073190', '杭州优品商贸有限公司', '¥2,860.00', '数电专票 · 自动出票中', '#fceada', '#c4520e'], ['拼多多', '#fde6e8', '#c82841', 'PDD202612071042', '深圳智选科技有限公司', '¥188.50', '已自动开票并回传', '#ebf6ee', '#246b3e']],
      entity: [['主体A', '#fceada', '#c4520e', '杭州优品商贸（绑定4店）', '天猫旗舰店 / 京东自营 / 淘宝店', '今日 642 张', '电子税局在线', '#ebf6ee', '#246b3e'], ['主体B', '#fceada', '#c4520e', '上海星辰供应链（绑定5店）', '抖音官旗 / 小红书 / 视频号', '今日 518 张', '电子税局在线', '#ebf6ee', '#246b3e'], ['主体C', '#fceada', '#c4520e', '深圳智选科技（绑定3店）', '拼多多 / 1688 / 得物专营店', '今日 322 张', '电子税局在线', '#ebf6ee', '#246b3e']],
      red: [['天猫', '#fde8e4', '#c93822', 'TM202612058821 · 全额退款', '自动关联蓝票 #263300019283', '-¥699.00', '已自动红冲完成', '#fdf2da', '#a85e06'], ['抖音', '#3d2618', '#fffdf9', 'DY202612064109 · 价保补差', '自动红冲原票并按实付重开', '-¥50.00', '红冲+重开已回传', '#ebf6ee', '#246b3e'], ['拼多多', '#fde6e8', '#c82841', 'PDD202612067732 · 部分退货', '系统同步售后金额，自动校验', '-¥129.00', '已自动红冲完成', '#fdf2da', '#a85e06']],
      alert: [['时效', '#fdf2da', '#a85e06', '天猫旗舰店 · 距最晚开票剩4h', '系统已优先调度至高速队列', '3 笔待处理', '已自动防赔付', '#fceada', '#c4520e'], ['异常', '#fde8e4', '#c93822', 'JD202612078841 · 税号位数异常', '自动拦截并通知客服核实抬头', '¥4,520.00', '待人工确认', '#fdf2da', '#a85e06'], ['国补', '#efe4d6', '#5c3d28', 'TM202612076610 · 国补专项单', '自动按国补备注规则校验通过', '¥3,199.00', '合规校验通过', '#ebf6ee', '#246b3e']]
    };

    function detectPageMode() {
      var p = (location.pathname || '').toLowerCase();
      if (/\/(h-nd-\d+|sys-nd\/\d+)\.html$/i.test(p) || /\/nd\.jsp$/i.test(p) ||
          document.querySelector('#jzRoot .module_news_detail_content, #jzRoot .jz_module_style_4')) {
        return 'article';
      }
      if (p === SITE.newsUrl.toLowerCase() || /\/(nr\.jsp|h-nr-|sys-nr(\/|$))/i.test(p) ||
          document.querySelector('#jzRoot .module_news_result_content, #jzRoot .module_news_list_content, #jzRoot .jz_module_style_5, #jzRoot .jz_module_style_17')) {
        return 'news';
      }
      return 'home';
    }

    function buildHeaderHTML(mode) {
      var isHome = mode === 'home';
      var isNews = mode === 'news' || mode === 'article';
      var pre = isHome ? '' : '/';
      var nav =
        '<a href="' + (isHome ? '#dst-top' : '/') + '"' + (isHome ? ' class="active"' : '') + '>首页</a>' +
        '<a href="' + pre + '#dst-capabilities">产品能力</a>' +
        '<a href="' + pre + '#dst-workflow">开票流程</a>' +
        '<a href="' + pre + '#dst-cases">客户案例</a>' +
        '<a href="' + pre + '#dst-about">关于我们</a>' +
        '<a href="' + pre + '#dst-contact">联系我们</a>' +
        '<a href="' + SITE.newsUrl + '"' + (isNews ? ' class="active"' : '') + '>' + SITE.newsNavName + '</a>';
      return '<header class="hd"><div class="w hdi">' +
        '<a href="' + (isHome ? '#dst-top' : '/') + '" class="br"><img src="' + A.logo + '" alt="' + SITE.brandName + '"/><div><div class="bn">' + SITE.brandName + '</div><div class="bs">' + SITE.brandSub + '</div></div></a>' +
        '<nav class="nv">' + nav + '</nav>' +
        '<div class="ha"><a href="' + pre + '#dst-contact" class="btn bp" style="padding:9px 18px;font-size:14px">' + SITE.topBtnText + '</a><button id="dst-mb" type="button" class="mb" aria-label="展开导航">☰</button></div>' +
        '</div><div id="dst-mn" class="mn">' + nav + '</div></header>';
    }

    function buildFooterHTML(mode) {
      var pre = mode === 'home' ? '' : '/';
      return '<footer class="ft"><div class="w"><div class="fg">' +
        '<div>' +
          '<div style="font-size:18px;font-weight:700;color:#fffdf9">' + SITE.brandName + '</div>' +
          '<p style="margin:12px 0 0;font-size:14px;line-height:1.7;color:#d0beae;max-width:380px">' + SITE.footerDesc + '</p>' +
          '<div class="fmp">' +
            '<div class="fmp-qr"><img src="' + A.qrMp + '" alt="' + SITE.qrMpTitle + '"/></div>' +
            '<div><div style="font-size:15px;font-weight:700;color:#fffdf9">' + SITE.qrMpTitle + '</div><div style="font-size:13px;color:#d0beae;margin-top:4px;line-height:1.55">' + SITE.qrMpSub + '</div></div>' +
          '</div>' +
        '</div>' +
        '<div><div style="font-size:14px;font-weight:700;color:#fffdf9;margin-bottom:12px">产品导航</div><ul>' +
          '<li><a href="' + pre + '#dst-capabilities">八大产品能力</a></li>' +
          '<li><a href="' + pre + '#dst-workflow">五步自动开票流程</a></li>' +
          '<li><a href="' + pre + '#dst-roi">ROI人效算账与方案对比</a></li>' +
          '<li><a href="' + pre + '#dst-cases">行业客户案例</a></li>' +
          '<li><a href="' + SITE.newsUrl + '">' + SITE.newsNavName + '</a></li>' +
        '</ul></div>' +
        '<div><div style="font-size:14px;font-weight:700;color:#fffdf9;margin-bottom:12px">联系与服务保障</div><ul>' +
          '<li>咨询热线：<span class="tn" style="color:#fffdf9;font-weight:700">' + SITE.phoneAll + '</span></li>' +
          '<li>服务时间：' + SITE.serviceTime + '</li>' +
          '<li>安全合规：官方平台接口直连 · 无盘数电票通道</li>' +
        '</ul></div>' +
        '</div><div class="fb"><div>' + SITE.copyright + '</div><div>多主体 · 多平台 · 自动开票 · 自动上传 · 自动红冲</div></div></div></footer>' +
        '<a href="' + pre + '#dst-contact" class="fc">免费试用</a>';
    }

    function buildCaseLogo(c) {
      if (c.logoText) {
        return '<div class="clw" style="background:' + c.logoBg + ';border-color:#e8cfb8"><span class="clt" style="color:' + c.logoFg + '">' + c.logoText + '</span></div>';
      }
      return '<div class="clw"><img src="' + A.c[c.logoImg] + '" alt="' + c.name + '"/></div>';
    }

    function buildBrandWallHTML() {
      var items = SITE.moreBrands.map(function (b) {
        return '<div class="bwitem"><div class="bwn">' + b[0] + '</div><div class="bwe">' + b[1] + '</div></div>';
      }).join('');
      return '<div class="bw">' +
        '<div class="bwh">' +
          '<div class="bwt"><span class="bwbadge">全品类覆盖</span><span style="font-size:15px;font-weight:700;color:#22140d">' + SITE.moreBrandsTitle + '</span><span style="font-size:13px;color:#695040">' + SITE.moreBrandsSub + '</span></div>' +
          '<div class="bwctrl"><button type="button" id="dst-bw-prev" class="bwbtn" aria-label="向左滑动">‹</button><button type="button" id="dst-bw-next" class="bwbtn" aria-label="向右滑动">›</button></div>' +
        '</div>' +
        '<div class="bwmask"><div id="dst-bw-track" class="bwtrack">' + items + items + '</div></div>' +
      '</div>';
    }

    function buildHomeHTML() {
      return buildHeaderHTML('home') +
        '<section id="dst-top" class="bh"><div class="w"><div class="hg"><div><div class="kk">' + SITE.heroKicker + '</div><h1 class="h1">' + SITE.heroTitleLine1 + '<br/><span class="ac">' + SITE.heroTitleLine2 + '</span></h1><p class="hds">' + SITE.heroDesc + '</p><div class="pr">' +
        SITE.heroPills.map(function (t, i) { return '<div class="pl"><span>0' + (i + 1) + '</span>' + t + '</div>'; }).join('') +
        '</div><div class="cr"><a href="#dst-contact" class="btn bp">' + SITE.heroBtnPrimary + '</a><a href="#dst-roi" class="btn bo">' + SITE.heroBtnSecondary + '</a></div><div class="ti">' +
        SITE.heroTrust.map(function (t) { return '<span>✓ ' + t + '</span>'; }).join('') + '</div></div>' +
        '<div class="cn"><div class="cnh"><div class="cnt">' + SITE.brandName + ' · 多主体自动开票工作台 <span class="onl">税局在线</span></div><div class="tn" style="font-size:13px;color:#5c4333;font-weight:600">已绑定 4 家主体 · 12 家店铺</div></div><div class="ctb"><button type="button" class="dt active" data-d="auto">自动开票与回传</button><button type="button" class="dt" data-d="entity">多主体路由</button><button type="button" class="dt" data-d="red">售后自动红冲</button><button type="button" class="dt" data-d="alert">赔付风险预警</button></div><div id="dst-db" class="cnb"></div><div class="cnf"><span>今日已自动开具并回传 <strong class="ac tn">1,482</strong> 张数电发票</span><span style="color:#246b3e;font-weight:700">超时赔付预警：0 笔</span></div></div></div>' +
        '<div class="mg">' + SITE.metrics.map(function (m) { return '<div><div class="mnm tn">' + m.num + '<span>' + m.unit + '</span></div><div class="ml">' + m.label + '</div><div class="ms">' + m.sub + '</div></div>'; }).join('') + '</div></div></section>' +
        '<section class="sec bi" style="padding:52px 0"><div class="w"><div class="sh" style="margin-bottom:26px;align-items:center"><div><div class="kk">MULTI-PLATFORM CONNECTIVITY</div><h2 class="h2" style="font-size:26px">' + SITE.platTitle + '</h2></div><div class="api-callout"><strong>★ ' + SITE.platNote + '</strong></div></div><div class="pg">' +
        PLATS.map(function (p) { return '<a href="#dst-contact" data-pick="' + p[0] + '" class="pc"><div class="pb" style="background:' + p[2] + ';color:' + p[3] + ';' + (p[1].length > 2 ? 'font-size:12px' : '') + '">' + p[1] + '</div><div class="pn">' + p[0] + '</div><div class="pa">点击试用</div></a>'; }).join('') +
        '</div></div></section>' +
        '<section class="sec bsd"><div class="w"><div class="shn"><div class="kk">PAIN POINTS &amp; CHALLENGES</div><h2 class="h2">' + SITE.painTitle + '</h2><p class="ld">' + SITE.painLead + '</p></div><div class="g3">' +
        SITE.pains.map(function (p) { return '<div class="cd"><div><div class="ptp"><span class="ptg' + (p[2] ? ' ptg2' : '') + '">痛点 ' + p[0] + '</span><span style="font-size:13px;font-weight:600;color:#695040">' + p[1] + '</span></div><h3 class="h3">' + p[3] + '</h3><p class="cp">' + p[4] + '</p></div></div>'; }).join('') +
        '</div></div></section>' +
        '<section id="dst-capabilities" class="sec bi"><div class="w"><div class="sh"><div><div class="kk">PRODUCT CAPABILITIES</div><h2 class="h2">' + SITE.capTitle + '</h2><p class="ld">' + SITE.capLead + '</p></div><a href="#dst-contact" class="ac" style="font-size:15px;font-weight:700">获取详细功能清单 →</a></div><div class="g4">' +
        SITE.caps.map(function (c) { return '<div class="cd"><div><div class="icb"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' + c[0] + '</svg></div><h3 class="h3">' + c[1] + '</h3><p class="cp">' + c[2] + '</p></div><div class="cf">' + c[3] + '</div></div>'; }).join('') +
        '</div></div></section>' +
        '<section id="dst-workflow" class="sec be"><div class="w"><div class="shn"><div class="kk" style="color:#f6b27e">END-TO-END WORKFLOW</div><h2 class="h2" style="color:#fffdf9">' + SITE.wfTitle + '</h2><p class="ld" style="color:#ebdace">' + SITE.wfLead + '</p></div>' +
        '<div class="g3" style="margin-bottom:28px"><div class="acard"><div style="font-size:13px;font-weight:700;color:#f6b27e;margin-bottom:6px">上游 · 业务订单源</div><div style="font-size:17px;font-weight:700">10大电商平台 + 线下/ERP订单</div><p style="margin:8px 0 0;font-size:14px;line-height:1.7;color:#efe0d2">实时拉取开票申请、订单明细、商品SKU、退款售后事件及平台最晚开票倒计时。</p></div><div class="acard hl"><div style="font-size:13px;font-weight:700;color:#ffd8b5;margin-bottom:6px">核心 · 电商通聚合开票中台</div><div style="font-size:17px;font-weight:700">主体路由 · 规则校验 · 智能拆分 · 预警中心</div><p style="margin:8px 0 0;font-size:14px;line-height:1.7;color:#fff4ea">自动匹配开票主体与税收编码，处理赠品/运费/国补规则，拦截异常单并调度自动开票与红冲。</p></div><div class="acard"><div style="font-size:13px;font-weight:700;color:#a5e0b8;margin-bottom:6px">下游 · 电子税务局 &amp; 交付回传</div><div style="font-size:17px;font-weight:700">数电蓝票/红票开具 + 平台自动回传</div><p style="margin:8px 0 0;font-size:14px;line-height:1.7;color:#efe0d2">直连电子税务局秒级出票，自动上传回电商后台并推送买家，同步归集至公司/店铺票税台账。</p></div></div>' +
        '<div class="g5">' + SITE.steps.map(function (s) { return '<div class="scard"><div class="tn" style="font-size:24px;font-weight:700;color:#f4a261">' + s[0] + '</div><div style="font-size:16px;font-weight:700;margin-top:10px">' + s[1] + '</div><p style="margin:8px 0 0;font-size:14px;line-height:1.65;color:#e8d8ca">' + s[2] + '</p></div>'; }).join('') + '</div></div></section>' +
        '<section id="dst-roi" class="sec bi"><div class="w"><div class="rb"><div class="rg"><div><div class="kk">ROI EFFICIENCY CALCULATOR</div><h2 class="h2">算一笔账：上线电商通能省多少人力？</h2><p class="ld">拖动下方滑块输入您的实际经营规模，实时测算手工分平台开票与电商通全自动聚合开票的效率差。</p><div class="sg"><div class="sgh"><span>日均开票订单量</span><span id="dst-ov" class="ac tn">300 单/天</span></div><input id="dst-oi" type="range" min="50" max="2000" step="50" value="300" class="rng"/></div><div class="sg"><div class="sgh"><span>经营店铺 / 公司主体总数</span><span id="dst-sv" class="ac tn">8 家</span></div><input id="dst-si" type="range" min="2" max="50" step="1" value="8" class="rng"/></div></div>' +
        '<div class="g3"><div class="rc"><div style="font-size:13px;font-weight:700;color:#5c4333">传统手工开票+回传耗时</div><div id="dst-rm" class="tn" style="font-size:26px;font-weight:700;margin-top:8px">11.6 小时/天</div><div style="font-size:13px;color:#5c4333;margin-top:8px;line-height:1.55">含跨平台切号、手填抬头、下载上传与红冲翻找</div></div><div class="rc ro"><div style="font-size:13px;font-weight:700;color:#c4520e">使用电商通自动处理耗时</div><div id="dst-ra" class="tn" style="font-size:26px;font-weight:700;color:#c4520e;margin-top:8px">13 分钟/天</div><div style="font-size:13px;color:#246b3e;font-weight:700;margin-top:8px;line-height:1.55">仅需复核系统拦截的少量异常/特殊订单</div></div><div class="rc rd"><div style="font-size:13px;font-weight:700;color:#f6b27e">预计年度节省人力成本</div><div id="dst-rs" class="tn" style="font-size:26px;font-weight:700;margin-top:8px">¥14.3 万/年</div><div style="font-size:13px;color:#e6d6c8;margin-top:8px;line-height:1.55">效率提升 90%+，同时规避超时开票赔付损失</div></div></div></div></div>' +
        '<div class="shn" style="margin-bottom:26px"><div class="kk">COMPARISON</div><h2 class="h2">' + SITE.compTitle + '</h2><p class="ld">' + SITE.compLead + '</p></div>' +
        '<div class="tw"><table class="tb"><thead><tr><th>对比维度</th><th class="hl">电商通聚合开票（推荐）</th><th>传统分平台手工开票</th></tr></thead><tbody>' +
        SITE.compRows.map(function (r) { return '<tr><td>' + r[0] + '</td><td class="hl">' + r[1] + '</td><td>' + r[2] + '</td></tr>'; }).join('') +
        '</tbody></table></div></div></section>' +
        '<section id="dst-cases" class="sec bsd"><div class="w"><div class="sh"><div><div class="kk">CUSTOMER CASES</div><h2 class="h2">' + SITE.caseTitle + '</h2><p class="ld">' + SITE.caseLead + '</p></div><div style="font-size:14px;font-weight:700;color:#4e382a">' + SITE.caseStat + '</div></div><div class="g3">' +
        SITE.cases.map(function (c) { return '<div class="cd"><div><div class="ch"><div class="cb">' + buildCaseLogo(c) + '<div><div class="h3" style="font-size:17px">' + c.name + '</div><div style="font-size:13px;color:#5c4333;margin-top:2px">' + c.sub + '</div></div></div><span class="cc">' + c.cat + '</span></div><p class="cp">' + c.desc + '</p></div><div class="ct">' + c.tags.map(function (t) { return '<span>' + t + '</span>'; }).join('') + '</div></div>'; }).join('') +
        '</div>' + buildBrandWallHTML() + '</div></section>' +
        '<section id="dst-about" class="sec bi"><div class="w"><div class="shn"><div class="kk">ABOUT &amp; TRUST SERVICE</div><h2 class="h2">' + SITE.aboutTitle + '</h2><p class="ld">' + SITE.aboutLead + '</p></div>' +
        '<div class="g3" style="margin-bottom:24px">' + SITE.pillars.map(function (p) { return '<div class="pil"><div class="tn ac" style="font-size:34px;font-weight:700;line-height:1">' + p[0] + '</div><h3 class="h3" style="margin-top:16px">' + p[1] + '</h3><p class="cp">' + p[2] + '</p></div>'; }).join('') + '</div>' +
        '<div class="g4">' + SITE.commits.map(function (c) { return '<div class="cm"><span class="dot"></span><div><div style="font-size:15px;font-weight:700;color:#22140d">' + c[0] + '</div><div style="font-size:13px;color:#5c4333;margin-top:3px">' + c[1] + '</div></div></div>'; }).join('') + '</div></div></section>' +
        '<section class="sec bsd"><div class="w"><div style="text-align:center;margin-bottom:36px"><div class="kk">FREQUENTLY ASKED QUESTIONS</div><h2 class="h2">常见问题解答</h2></div><div class="fl">' +
        SITE.faqs.map(function (f, i) { return '<details' + (i === 0 ? ' open' : '') + ' class="fi"><summary><span>' + f[0] + '</span><span class="ac" style="font-size:18px;margin-left:12px">▾</span></summary><p>' + f[1] + '</p></details>'; }).join('') +
        '</div></div></section>' +
        '<section id="dst-contact" class="sec bi"><div class="w"><div class="cg"><div class="cl"><div><div class="kk" style="color:#f6b27e">BOOK A FREE DEMO</div><h2 class="h2" style="color:#fffdf9;font-size:29px">' + SITE.contactTitle + '</h2><p style="margin:12px 0 0;font-size:15px;line-height:1.72;color:#ebdace">' + SITE.contactDesc + '</p><div class="ci"><div><div style="font-size:13px;color:#e0cbb8">专属咨询热线</div><div class="tn" style="font-size:18px;font-weight:700;margin-top:3px">' + SITE.phoneAll + '</div></div><div><div style="font-size:13px;color:#e0cbb8">顾问服务时间</div><div style="font-size:16px;font-weight:600;margin-top:3px">' + SITE.serviceTime + '</div></div></div></div>' +
        '<div class="qrg"><div class="qrc"><div class="qrf"><img src="' + A.qrPre + '" alt="' + SITE.qrPreTitle + '"/></div><div style="font-size:14px;font-weight:700;margin-top:10px">' + SITE.qrPreTitle + '</div><div style="font-size:13px;color:#e0cbb8;margin-top:2px">' + SITE.qrPreSub + '</div></div><div class="qrc"><div class="qrf"><img src="' + A.qrAfter + '" alt="' + SITE.qrAfterTitle + '"/></div><div style="font-size:14px;font-weight:700;margin-top:10px">' + SITE.qrAfterTitle + '</div><div style="font-size:13px;color:#e0cbb8;margin-top:2px">' + SITE.qrAfterSub + '</div></div></div></div>' +
        '<div class="crr"><div style="margin-bottom:20px"><h3 class="h3" style="font-size:22px">' + SITE.formTitle + '</h3><p style="margin:6px 0 0;font-size:14px;color:#5c4333">' + SITE.formDesc + '</p></div><div id="dst-native-form-slot"><div class="dst-form-loading">正在连接凡科官方在线表单，请稍候…</div></div></div></div></div></section>' +
        buildFooterHTML('home');
    }

    function buildNewsPageHTML() {
      return buildHeaderHTML('news') +
        '<section class="nh"><div class="w nhi">' +
          '<div><div class="kk">INDUSTRY INSIGHTS &amp; NEWS</div><h1 class="h1" style="font-size:38px">' + SITE.newsTitle + '</h1><p class="ld">' + SITE.newsLead + '</p></div>' +
          '<a href="/#dst-contact" class="btn bp">' + SITE.topBtnText + ' →</a>' +
        '</div></section>' +
        '<section class="nbody"><div class="w"><div class="ncard">' +
          '<div id="dst-news-slot"><div class="dst-form-loading">正在同步行业资讯文章列表，请稍候…</div></div>' +
          '<div id="dst-news-empty" class="nempty" style="display:none">' +
            '<div class="nempty-ic">讯</div>' +
            '<h3 class="h3">行业资讯内容持续更新中</h3>' +
            '<p class="cp" style="max-width:520px;margin:10px auto 22px">我们将持续分享数电发票政策解读、多平台电商开票规则与财税自动化实践干货，敬请期待。</p>' +
            '<div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap"><a href="/" class="btn bo">返回产品首页</a><a href="/#dst-contact" class="btn bp">预约专属顾问演示 →</a></div>' +
          '</div>' +
        '</div></div></section>' +
        buildFooterHTML('news');
    }

    function buildArticlePageHTML() {
      return buildHeaderHTML('article') +
        '<section class="nh" style="padding:108px 0 28px"><div class="w acard-wrap">' +
          '<div class="bc" style="margin-bottom:0">' +
            '<div><a href="/">首页</a> &nbsp;/&nbsp; <a href="' + SITE.newsUrl + '">' + SITE.newsNavName + '</a> &nbsp;/&nbsp; <span style="color:#22140d;font-weight:600">正文详情</span></div>' +
            '<a href="' + SITE.newsUrl + '" class="ac" style="font-weight:700">← 返回' + SITE.newsNavName + '列表</a>' +
          '</div>' +
        '</div></section>' +
        '<section class="nbody" style="padding-top:34px"><div class="w acard-wrap">' +
          '<div class="ncard"><div id="dst-article-slot"><div class="dst-form-loading">正在加载文章正文，请稍候…</div></div></div>' +
          '<div class="actabanner">' +
            '<div><div style="font-size:13px;font-weight:700;color:#f6b27e;margin-bottom:4px">MULTI-ENTITY INVOICING SAAS</div><div style="font-size:21px;font-weight:700">想让多公司、多平台店铺自动开票、自动回传、自动红冲？</div><div style="font-size:14px;color:#ebdace;margin-top:4px">预约专属财税顾问免费线上演示，当天配置即可上线。</div></div>' +
            '<a href="/#dst-contact" class="btn bp">申请免费试用 →</a>' +
          '</div>' +
        '</div></section>' +
        buildFooterHTML('article');
    }

    /* 递归唤醒凡科 Vue 2 全部懒水合组件（兼容 JzLazyHydrate 与匿名 vue-lazy-hydration + DOM .hydrate()） */
    function forceHydrateTree(vm, seen) {
      if (!vm || typeof vm !== 'object') return;
      if (!seen) seen = [];
      if (seen.indexOf(vm) !== -1) return;
      seen.push(vm);
      try {
        if (typeof vm.markHydrateReady === 'function') vm.markHydrateReady();
        if (typeof vm.hydrate === 'function') vm.hydrate();
        if (vm.$el && typeof vm.$el.hydrate === 'function') vm.$el.hydrate();
      } catch (e) {}
      try {
        if (vm.$children && vm.$children.length) {
          for (var i = 0; i < vm.$children.length; i++) {
            forceHydrateTree(vm.$children[i], seen);
          }
        }
      } catch (e) {}
    }

    function wakeAncestorsHydrate(el) {
      var cur = el;
      while (cur && cur !== document.body) {
        if (typeof cur.hydrate === 'function') {
          try { cur.hydrate(); } catch (e) {}
        }
        cur = cur.parentElement;
      }
    }

    function getRootVue() {
      var r = document.getElementById('jzRoot');
      if (r && r.__vue__) return r.__vue__;
      var w = document.getElementById('jz_web');
      if (w && w.__vue__) return w.__vue__;
      return null;
    }

    /* 精准判断 .m_online_form_content 是否已完成 Vue 2 水合且包含有效表单字段（过滤 200px 空白未绑定占位模块） */
    function isHydratedOnlineForm(nf) {
      if (!nf) return false;
      var hasControls = !!nf.querySelector('input, textarea, .form_submit, .checkbox_item');
      if (!hasControls) return false;
      if (nf.__vue__ && (typeof nf.__vue__.submit === 'function' || typeof nf.__vue__._submit === 'function')) {
        return true;
      }
      var sub = nf.querySelector('.m_form');
      if (sub && sub.__vue__ && (typeof sub.__vue__.submit === 'function' || typeof sub.__vue__._submit === 'function')) {
        return true;
      }
      if (getRootVue() && nf.querySelector('.form_submit')) {
        var all = nf.querySelectorAll('*');
        for (var i = 0; i < all.length; i++) {
          if (all[i].__vue__) return true;
        }
      }
      return false;
    }

    /* 遍历全页所有在线表单模块，优先匹配字段最丰富且已完成水合的凡科原生表单 */
    function findBestHydratedOnlineForm() {
      var nodes = document.querySelectorAll('#jzWebContainer .m_online_form_content, #jzRoot .m_online_form_content');
      var best = null;
      var bestScore = -1;
      for (var i = 0; i < nodes.length; i++) {
        var nf = nodes[i];
        wakeAncestorsHydrate(nf);
        if (isHydratedOnlineForm(nf)) {
          var score = nf.querySelectorAll('.form_item_wrap').length;
          if (score > bestScore) { bestScore = score; best = nf; }
        }
      }
      return best;
    }

    /* 不破坏 Vue DOM 树的前提下，用纯 CSS 类把凡科原生表单自动排版成 v7 同款双列+胶囊多选+底部多行文本布局 */
    function enhanceNativeFormLayout(mod) {
      if (!mod) return;
      var items = mod.querySelectorAll('li.form_item_wrap');
      var shortItems = [];
      for (var i = 0; i < items.length; i++) {
        var li = items[i];
        if (li.classList.contains('fixed_item') || li.classList.contains('formitem_formProtocol') || li.classList.contains('formitem_submit')) {
          continue;
        }
        li.classList.remove('dst-nf-short', 'dst-nf-half', 'dst-nf-chips', 'dst-nf-area', 'dst-nf-verify', 'dst-nf-inreq');
        if (li.querySelector('.content .required_icon')) {
          li.classList.add('dst-nf-inreq');
        }
        if (li.classList.contains('formitem_verifyCode') || li.querySelector('.item_type_verifyCode, .verify_code')) {
          li.classList.add('dst-nf-verify');
        } else if (li.querySelector('.item_type_checkbox, .checkbox_style, .item_type_radio, .radio_style')) {
          li.classList.add('dst-nf-chips');
        } else if (li.querySelector('textarea, .item_type_textarea')) {
          li.classList.add('dst-nf-area');
        } else if (li.querySelector('input, select, .select_input_wrapper, .select_input, .item_type_select')) {
          li.classList.add('dst-nf-short');
          shortItems.push(li);
        }
      }
      /* 仅当短字段 >= 2 个时成对排两列，奇数末尾项自动铺满整行避免留白 */
      var pairCount = shortItems.length >= 2 ? (shortItems.length - (shortItems.length % 2)) : 0;
      for (var j = 0; j < pairCount; j++) {
        shortItems[j].classList.add('dst-nf-half');
      }
    }

    function isHydratedFkwModule(el) {
      if (!el) return false;
      if (el.__vue__) return true;
      if (getRootVue()) {
        var mod = el.closest ? el.closest('.jz_module') : null;
        if (mod && mod.__vue__) return true;
        var all = el.querySelectorAll('*');
        for (var i = 0; i < all.length; i++) {
          if (all[i].__vue__) return true;
        }
      }
      return false;
    }

    function unlockScroll(app) {
      function strip() {
        var cl = document.documentElement.classList;
        cl.remove('dst-boot', 'jz_full_screen_scrolling', 'full_screen_col', 'jz_transition_narrow');
        cl.add('dst-ready');
        if (document.body) {
          document.body.style.setProperty('overflow', 'visible', 'important');
          document.body.style.setProperty('height', 'auto', 'important');
        }
      }
      strip();
      var clsObs = new MutationObserver(function () {
        if (document.documentElement.classList.contains('jz_full_screen_scrolling') ||
            document.documentElement.classList.contains('full_screen_col')) {
          strip();
        }
      });
      clsObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

      ['wheel', 'mousewheel', 'DOMMouseScroll', 'touchmove'].forEach(function (evt) {
        window.addEventListener(evt, function (e) {
          if (app && app.contains(e.target)) e.stopImmediatePropagation();
        }, { capture: true, passive: true });
      });
    }

    function escHtml(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function countNativeFields(mod) {
      if (!mod) return 0;
      var items = mod.querySelectorAll('li.form_item_wrap');
      var count = 0;
      for (var i = 0; i < items.length; i++) {
        var li = items[i];
        if (li.classList.contains('fixed_item') || li.classList.contains('formitem_formProtocol') || li.classList.contains('formitem_submit') || li.classList.contains('formitem_verifyCode')) {
          continue;
        }
        if (li.querySelector('input, textarea, select, .select_input, .checkbox_item, .radio_item')) {
          count++;
        }
      }
      return count;
    }

    function findSingleNativeInput(mod) {
      if (!mod) return null;
      var items = mod.querySelectorAll('li.form_item_wrap');
      for (var i = 0; i < items.length; i++) {
        var li = items[i];
        if (li.classList.contains('fixed_item') || li.classList.contains('formitem_formProtocol') || li.classList.contains('formitem_submit') || li.classList.contains('formitem_verifyCode')) {
          continue;
        }
        var el = li.querySelector('input.input_style, textarea.textarea_style, input[type="tel"], input[type="text"], input, textarea');
        if (el) return el;
      }
      return null;
    }

    function setNativeValue(el, val) {
      if (!el) return;
      try { el.composing = false; } catch (e) {}
      try {
        var proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
        var desc = proto ? Object.getOwnPropertyDescriptor(proto, 'value') : null;
        if (desc && desc.set) desc.set.call(el, val);
        else el.value = val;
      } catch (e) {
        el.value = val;
      }
      ['input', 'change', 'blur'].forEach(function (type) {
        try {
          el.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
        } catch (e) {
          try {
            var ev = document.createEvent('Event');
            ev.initEvent(type, true, true);
            el.dispatchEvent(ev);
          } catch (_) {}
        }
      });
    }

    function renderFallbackForm(app, nativeMod) {
      var slot = app.querySelector('#dst-native-form-slot');
      if (!slot) return;
      if (!nativeMod && (slot.querySelector('#dst-custom-form') || slot.querySelector('.m_online_form_content input, .m_online_form_content textarea, .m_online_form_content .form_submit'))) return;

      var nativeInput = nativeMod ? findSingleNativeInput(nativeMod) : null;
      var nativeSubmit = nativeMod ? nativeMod.querySelector('button.form_submit, .form_submit') : null;
      var isBridged = !!(nativeMod && nativeInput && nativeSubmit);
      var isPhoneField = !!(nativeMod && (nativeMod.querySelector('.item_type_phone, .phone_number_wrap') || (nativeInput && nativeInput.getAttribute('maxlength') === '11')));

      if (!isBridged) {
        try { console.warn('[电商通] 当前凡科页面未检测到已绑定字段的原生在线表单模块，已自动切换为前端临时兜底表单。请在凡科编辑器首页绑定在线表单并保存。'); } catch (e) {}
      }

      var platNames = PLATS.map(function (p) { return p[0]; });
      slot.innerHTML =
        '<form id="dst-custom-form">' +
          '<div class="df-grid">' +
            '<div class="df-fld"><label class="df-lbl">您的称呼 <span class="ac">*</span></label><input id="df-name" type="text" required placeholder="例如：张经理 / 王会计" class="df-in"/></div>' +
            '<div class="df-fld"><label class="df-lbl">手机号 / 微信 <span class="ac">*</span></label><input id="df-phone" type="tel" required placeholder="请输入11位手机号码" class="df-in"/></div>' +
          '</div>' +
          '<div class="df-grid">' +
            '<div class="df-fld"><label class="df-lbl">公司 / 店铺名称</label><input id="df-company" type="text" placeholder="选填，便于提前了解类目" class="df-in"/></div>' +
            '<div class="df-fld"><label class="df-lbl">店铺 / 公司主体数量</label><select id="df-scale" class="df-sel"><option value="2–5 个店铺/主体">2–5 个店铺 / 主体</option><option value="6–10 个店铺/主体">6–10 个店铺 / 主体</option><option value="10 个以上">10 个以上（多主体集团/代运营）</option><option value="1 个店铺/主体">1 个店铺 / 主体</option></select></div>' +
          '</div>' +
          '<div class="df-fld"><label class="df-lbl">经营平台（可多选）</label><div class="df-chips">' +
            platNames.map(function (n, i) { return '<button type="button" data-plat="' + n + '" class="df-chip' + (i === 0 || i === 2 ? ' active' : '') + '">' + n + '</button>'; }).join('') +
          '</div></div>' +
          '<div class="df-fld"><label class="df-lbl">核心需求说明 <span class="ac">*</span></label><textarea id="df-note" rows="3" required placeholder="示例：目前有3家公司、天猫+抖音+京东共8家店铺，需要自动开票、自动回传及退款自动红冲" class="df-ta"></textarea></div>' +
          '<div class="df-foot">' +
            '<label style="display:inline-flex;align-items:center;gap:6px;font-size:13px;color:#5c4333;cursor:pointer"><input id="df-agree" type="checkbox" checked required style="accent-color:#e0651a"/> 我已阅读并同意《隐私保护协议》</label>' +
            '<button id="df-submit" type="submit" class="btn bp">提交咨询，预约免费演示</button>' +
          '</div>' +
          '<div id="df-fb" class="df-fb"></div>' +
        '</form>';

      if (isBridged) {
        var bridgeHost = document.createElement('div');
        bridgeHost.id = 'dst-native-bridge-host';
        bridgeHost.setAttribute('aria-hidden', 'true');
        bridgeHost.appendChild(nativeMod);
        slot.appendChild(bridgeHost);
      }

      slot.querySelectorAll('.df-chip').forEach(function (c) { c.addEventListener('click', function () { c.classList.toggle('active'); }); });
      var form = slot.querySelector('#dst-custom-form'), fb = slot.querySelector('#df-fb'), submitBtn = slot.querySelector('#df-submit');
      var submitting = false;
      if (form && fb) {
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          if (submitting) return;
          var nameEl = slot.querySelector('#df-name');
          var phoneEl = slot.querySelector('#df-phone');
          var compEl = slot.querySelector('#df-company');
          var scaleEl = slot.querySelector('#df-scale');
          var noteEl = slot.querySelector('#df-note');

          var nameVal = nameEl ? nameEl.value.trim() : '';
          var phoneRaw = phoneEl ? phoneEl.value.trim() : '';
          var phoneDigits = phoneRaw.replace(/\D/g, '');
          var compVal = compEl ? compEl.value.trim() : '';
          var scaleVal = scaleEl ? scaleEl.value : '';
          var noteVal = noteEl ? noteEl.value.trim() : '';

          if (isBridged && isPhoneField && !/^1[3-9]\d{9}$/.test(phoneDigits)) {
            fb.className = 'df-fb df-err';
            fb.innerHTML = '<strong>请填写正确的 11 位手机号码</strong>（例如：13800138000），以便提交至官方系统并由专属顾问回电。';
            fb.style.display = 'block';
            if (phoneEl && typeof phoneEl.focus === 'function') phoneEl.focus();
            return;
          }

          var picked = [];
          slot.querySelectorAll('.df-chip.active').forEach(function (c) { picked.push(c.getAttribute('data-plat')); });
          var summary = '【电商通开票免费试用】称呼：' + nameVal + '｜电话：' + (phoneDigits || phoneRaw) + '｜公司/店铺：' + (compVal || '未填') + '｜规模：' + scaleVal + '｜平台：' + (picked.join('、') || '未指定') + '｜需求：' + noteVal;
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(summary).catch(function () {});

          if (isBridged) {
            submitting = true;
            if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = '正在提交…'; }
            var ml = parseInt(nativeInput.getAttribute('maxlength') || '0', 10);
            var payload = isPhoneField ? phoneDigits : (ml > 0 ? summary.slice(0, ml) : summary);
            setNativeValue(nativeInput, payload);
            var protoBox = nativeMod.querySelector('.form_protocol .checkbox_item');
            if (protoBox && !protoBox.classList.contains('checkbox_active')) {
              try { protoBox.click(); } catch (_) {}
            }
            setTimeout(function () {
              try { nativeSubmit.click(); } catch (_) {}
              fb.className = 'df-fb';
              fb.innerHTML = '<strong>已提交成功！</strong>专属财税顾问将在 15 分钟内（工作日）致电 <strong>' + escHtml(phoneDigits || phoneRaw) + '</strong> 为您安排系统演示。<br/>' + escHtml(summary) + '<br/><span style="color:#c4520e;font-weight:700">以上需求已同时复制到剪贴板，如需加急也可扫码添加左侧售前顾问微信直接粘贴发送。</span>';
              fb.style.display = 'block';
              setTimeout(function () {
                submitting = false;
                if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = '提交咨询，预约免费演示'; }
                if (nameEl) nameEl.value = '';
                if (phoneEl) phoneEl.value = '';
                if (compEl) compEl.value = '';
                if (noteEl) noteEl.value = '';
              }, 1200);
            }, 60);
          } else {
            fb.className = 'df-fb';
            fb.innerHTML = '<strong>已复制您的需求单！</strong><br/>' + escHtml(summary) + '<br/><span style="color:#c4520e;font-weight:700">请直接扫码添加左侧售前顾问微信粘贴发送，或致电 ' + SITE.phoneDisplay + '。</span>';
            fb.style.display = 'block';
          }
        });
      }
    }

    function attachHydratedNativeForm(app) {
      var slot = app.querySelector('#dst-native-form-slot');
      if (!slot) return false;
      if (slot.querySelector('#dst-custom-form') || slot.querySelector('.m_online_form_content input, .m_online_form_content textarea, .m_online_form_content .form_submit')) return true;

      var rootVm = getRootVue();
      if (rootVm) forceHydrateTree(rootVm);

      var nf = findBestHydratedOnlineForm();
      if (!nf) return false;

      var mod = nf.closest('.jz_module') || nf;
      mod.classList.remove('animateModule');
      mod.style.setProperty('display', 'block', 'important');
      mod.style.setProperty('opacity', '1', 'important');
      mod.style.setProperty('visibility', 'visible', 'important');
      mod.style.setProperty('pointer-events', 'auto', 'important');
      mod.style.setProperty('margin', '0', 'important');
      mod.querySelectorAll('.animateModule').forEach(function (el) { el.classList.remove('animateModule'); });

      var fieldCount = countNativeFields(mod);
      var hasVerify = !!mod.querySelector('.formitem_verifyCode, .item_type_verifyCode, .verify_code');
      var singleInput = findSingleNativeInput(mod);
      var nativeSubmit = mod.querySelector('button.form_submit, .form_submit');

      /* 若凡科后台仅配置了 1 个字段（且无图形验证码），自动启用 v7 完整 6 项样式并离屏桥接原生表单入库与短信提醒；一旦后台配齐 >=2 个字段，自动切回全字段原生双列样式 */
      if (fieldCount === 1 && !hasVerify && singleInput && nativeSubmit) {
        renderFallbackForm(app, mod);
        document.documentElement.classList.add('dst-form-hydrated');
        return true;
      }

      slot.innerHTML = '';
      slot.appendChild(mod);
      enhanceNativeFormLayout(mod);
      document.documentElement.classList.add('dst-form-hydrated');

      setTimeout(function () {
        if (slot.querySelector('#dst-custom-form')) return;
        enhanceNativeFormLayout(mod);
        var inp = slot.querySelector('input, textarea');
        if (!inp || slot.getBoundingClientRect().height < 100) {
          renderFallbackForm(app);
        }
      }, 400);

      return true;
    }

    function syncNewsEmptyState(app) {
      var slot = app.querySelector('#dst-news-slot');
      var empty = app.querySelector('#dst-news-empty');
      if (!slot || !empty) return;
      var hasArticles = !!slot.querySelector('.news_result_item_line, .news_result_item_link, a[href*="sys-nd/"], a[href*="h-nd-"], a[href*="nd.jsp"], .news_list_card_item, .news_list_column_item, .news_list_card_link, .fk-newsList-item');
      var txt = (slot.textContent || '').replace(/正在同步行业资讯文章列表，请稍候…/g, '').replace(/文章筛选结果/g, '').trim();
      var hasRealContent = hasArticles || txt.length > 20;
      empty.style.display = hasRealContent ? 'none' : 'block';
    }

    function attachHydratedNewsModule(app, mode, allowEmptyFallback) {
      var slotSel = mode === 'article' ? '#dst-article-slot' : '#dst-news-slot';
      var modSel = mode === 'article'
        ? '#jzRoot .module_news_detail_content, #jzRoot .jz_module_style_4'
        : '#jzRoot .module_news_result_content, #jzRoot .module_news_list_content, #jzRoot .jz_module_style_5, #jzRoot .jz_module_style_17';
      var slot = app.querySelector(slotSel);
      if (!slot) return false;
      if (slot.querySelector('.jz_module, .module_news_result_content, .module_news_list_content, .module_news_detail_content')) return true;

      var rootVm = getRootVue();
      if (rootVm) forceHydrateTree(rootVm);

      var target = document.querySelector(modSel);
      if (!target) return false;
      wakeAncestorsHydrate(target);
      if (!isHydratedFkwModule(target) && !(allowEmptyFallback && rootVm)) return false;

      var mod = target.closest('.jz_module') || target;
      mod.classList.remove('animateModule');
      mod.style.setProperty('display', 'block', 'important');
      mod.style.setProperty('opacity', '1', 'important');
      mod.style.setProperty('visibility', 'visible', 'important');
      mod.style.setProperty('pointer-events', 'auto', 'important');
      mod.style.setProperty('margin', '0', 'important');
      mod.querySelectorAll('.animateModule').forEach(function (el) { el.classList.remove('animateModule'); });

      slot.innerHTML = '';
      slot.appendChild(mod);
      document.documentElement.classList.add('dst-form-hydrated');

      if (mode === 'news') {
        syncNewsEmptyState(app);
        var obs = new MutationObserver(function () { syncNewsEmptyState(app); });
        obs.observe(slot, { childList: true, subtree: true, characterData: true });
        setTimeout(function () { syncNewsEmptyState(app); }, 600);
      }
      return true;
    }

    function bindBrandWall(app) {
      var track = app.querySelector('#dst-bw-track');
      var prev = app.querySelector('#dst-bw-prev');
      var next = app.querySelector('#dst-bw-next');
      if (!track) return;

      var paused = false;
      var dragging = false;
      var startX = 0;
      var startScroll = 0;
      var pauseTimer = null;

      function pauseTemporarily(ms) {
        paused = true;
        if (pauseTimer) clearTimeout(pauseTimer);
        pauseTimer = setTimeout(function () { paused = false; }, ms || 2200);
      }

      if (prev) {
        prev.addEventListener('click', function () {
          pauseTemporarily(2500);
          var half = track.scrollWidth / 2;
          if (track.scrollLeft <= 10 && half > 0) track.scrollLeft = half;
          track.scrollBy({ left: -340, behavior: 'smooth' });
        });
      }
      if (next) {
        next.addEventListener('click', function () {
          pauseTemporarily(2500);
          var half = track.scrollWidth / 2;
          if (half > 0 && track.scrollLeft >= half) track.scrollLeft -= half;
          track.scrollBy({ left: 340, behavior: 'smooth' });
        });
      }

      track.addEventListener('mouseenter', function () { paused = true; });
      track.addEventListener('mouseleave', function () { dragging = false; track.classList.remove('dragging'); paused = false; });
      track.addEventListener('touchstart', function () { paused = true; }, { passive: true });
      track.addEventListener('touchend', function () { pauseTemporarily(1800); }, { passive: true });
      track.addEventListener('mousedown', function (e) {
        dragging = true;
        paused = true;
        startX = e.pageX;
        startScroll = track.scrollLeft;
        track.classList.add('dragging');
      });
      window.addEventListener('mousemove', function (e) {
        if (!dragging) return;
        track.scrollLeft = startScroll - (e.pageX - startX);
      });
      window.addEventListener('mouseup', function () {
        if (!dragging) return;
        dragging = false;
        track.classList.remove('dragging');
        pauseTemporarily(1500);
      });

      if (typeof window.requestAnimationFrame === 'function') {
        var step = function () {
          if (!paused && !dragging) {
            var half = track.scrollWidth / 2;
            if (half > 0) {
              track.scrollLeft += 0.65;
              if (track.scrollLeft >= half) track.scrollLeft -= half;
            }
          }
          window.requestAnimationFrame(step);
        };
        window.requestAnimationFrame(step);
      }
    }

    function bind(app, mode) {
      app.querySelectorAll('a[href^="#dst-"]').forEach(function (a) {
        a.addEventListener('click', function (e) {
          var el = app.querySelector(a.getAttribute('href'));
          if (el) { e.preventDefault(); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
          var p = a.getAttribute('data-pick');
          if (p) {
            var chip = app.querySelector('.df-chip[data-plat="' + p + '"]');
            if (chip && !chip.classList.contains('active')) chip.classList.add('active');
            app.querySelectorAll('#dst-native-form-slot .item_type_checkbox .checkbox_item').forEach(function (item) {
              if ((item.textContent || '').trim() === p && !item.classList.contains('checkbox_active')) {
                item.click();
              }
            });
          }
        });
      });
      var mb = app.querySelector('#dst-mb'), mn = app.querySelector('#dst-mn');
      if (mb && mn) {
        mb.addEventListener('click', function () { mn.classList.toggle('open'); });
        mn.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { mn.classList.remove('open'); }); });
      }
      if (mode !== 'home') return;

      var db = app.querySelector('#dst-db');
      function draw(k) {
        if (!db) return;
        db.innerHTML = (DEMO[k] || DEMO.auto).map(function (r) {
          return '<div class="qr"><div class="ql"><span class="pt" style="background:' + r[1] + ';color:' + r[2] + '">' + r[0] + '</span><div style="min-width:0"><div class="qo tn">' + r[3] + '</div><div class="qe">' + r[4] + '</div></div></div><div class="qrr"><div class="tn" style="font-size:14px;font-weight:700">' + r[5] + '</div><span class="st" style="background:' + r[7] + ';color:' + r[8] + '">' + r[6] + '</span></div></div>';
        }).join('');
      }
      draw('auto');
      app.querySelectorAll('.dt').forEach(function (b) {
        b.addEventListener('click', function () {
          app.querySelectorAll('.dt').forEach(function (x) { x.classList.remove('active'); });
          b.classList.add('active');
          draw(b.getAttribute('data-d'));
        });
      });
      var oi = app.querySelector('#dst-oi'), si = app.querySelector('#dst-si'), ov = app.querySelector('#dst-ov'), sv = app.querySelector('#dst-sv'), rm = app.querySelector('#dst-rm'), ra = app.querySelector('#dst-ra'), rs = app.querySelector('#dst-rs');
      function roi() {
        var o = +oi.value, s = +si.value;
        ov.textContent = o + ' 单/天'; sv.textContent = s + ' 家';
        var h = (o * 2.1 + s * 8) / 60, m = Math.max(5, Math.round(o * 0.03 + s * 0.5)), w = (Math.max(0.5, h - m / 60) * 300 * 42) / 10000;
        rm.textContent = h.toFixed(1) + ' 小时/天'; ra.textContent = m + ' 分钟/天'; rs.textContent = '¥' + w.toFixed(1) + ' 万/年';
      }
      if (oi && si) { oi.addEventListener('input', roi); si.addEventListener('input', roi); roi(); }

      bindBrandWall(app);
    }

    function mount() {
      if (document.getElementById('dst-app')) return true;
      var root = document.getElementById('jzRoot');
      if (!document.body || !root || !root.classList.contains('jz_visitor_web')) return false;

      /* 若访问空白模板旧新闻页且其内部确实为文章列表模块，自动跳转到全量文章页 /nr.jsp */
      if (/^\/h-col-103\.html$/i.test(location.pathname || '') &&
          document.querySelector('#jzRoot .module_news_list_content, #jzRoot .jz_module_style_17') &&
          SITE.newsUrl !== '/h-col-103.html') {
        location.replace(SITE.newsUrl);
        return true;
      }

      var mode = detectPageMode();
      var app = document.createElement('div');
      app.id = 'dst-app';
      if (mode === 'article') app.innerHTML = buildArticlePageHTML();
      else if (mode === 'news') app.innerHTML = buildNewsPageHTML();
      else app.innerHTML = buildHomeHTML();
      document.body.appendChild(app);

      unlockScroll(app);
      bind(app, mode);

      if (mode === 'home') {
        if (!attachHydratedNativeForm(app)) {
          var tries = 0;
          var clickedLastDot = false;
          var timer = setInterval(function () {
            if (attachHydratedNativeForm(app)) {
              clearInterval(timer);
              return;
            }
            tries++;
            if (tries === 8 && !clickedLastDot && getRootVue()) {
              clickedLastDot = true;
              var dots = document.querySelectorAll('#jzFullScreenPagination .pagination_item');
              if (dots && dots.length) {
                try { dots[dots.length - 1].click(); } catch (e) {}
              }
            }
            if (tries >= 50) {
              clearInterval(timer);
              document.documentElement.classList.add('dst-form-hydrated');
              if (!app.querySelector('#dst-native-form-slot .m_online_form_content input, #dst-native-form-slot .m_online_form_content textarea, #dst-native-form-slot .m_online_form_content .form_submit')) {
                renderFallbackForm(app);
              }
            }
          }, 150);
        }

        var map = { '/h-col-103.html': '#dst-capabilities', '/h-col-104.html': '#dst-cases', '/h-col-101.html': '#dst-about', '/h-col-102.html': '#dst-contact' };
        var id = map[location.pathname] || (/^#dst-/.test(location.hash) ? location.hash : '');
        if (id) setTimeout(function () { var el = app.querySelector(id); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 180);
      } else {
        if (!attachHydratedNewsModule(app, mode, false)) {
          var ntries = 0;
          var ntimer = setInterval(function () {
            ntries++;
            if (attachHydratedNewsModule(app, mode, ntries >= 10) || ntries >= 40) {
              clearInterval(ntimer);
              document.documentElement.classList.add('dst-form-hydrated');
              if (mode === 'news') syncNewsEmptyState(app);
            }
          }, 150);
        }
      }

      return true;
    }

    function boot() {
      if (mount()) return;
      var ob = new MutationObserver(function () { if (mount()) ob.disconnect(); });
      ob.observe(document.documentElement, { childList: true, subtree: true });
      setTimeout(function () { ob.disconnect(); }, 6000);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  } catch (e) {
    try { document.documentElement.classList.remove('dst-boot'); } catch (_) {}
  }
})();
