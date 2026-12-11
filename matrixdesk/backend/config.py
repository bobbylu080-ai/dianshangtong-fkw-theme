"""Configuration and platform specifications for MatrixDesk (矩翼通)."""

from pathlib import Path
from typing import Dict, Any, List

BASE_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = BASE_DIR / "backend"
DATA_DIR = BACKEND_DIR / "data"
UPLOADS_DIR = BACKEND_DIR / "uploads"
PROFILES_DIR = BACKEND_DIR / "profiles"
FRONTEND_DIST_DIR = BASE_DIR / "frontend" / "dist"
DB_PATH = DATA_DIR / "matrixdesk.db"

for _d in (DATA_DIR, UPLOADS_DIR, PROFILES_DIR):
    _d.mkdir(parents=True, exist_ok=True)


# Platform metadata distilled from GitHub open-source ecosystem:
# - dreammis/social-auto-upload (Douyin, Shipinhao, Xiaohongshu, Baijiahao, WeChat)
# - wechatsync/Wechatsync & liyown/ai-trend-publish (Gongzhonghao, Baijiahao, Sohu)
# - Agying3/DMShoot (Douyin / Xiaohongshu DM polling & rate-limit patterns)
PLATFORMS: Dict[str, Dict[str, Any]] = {
    "douyin": {
        "id": "douyin",
        "name": "抖音",
        "short_name": "抖音",
        "color": "#111827",
        "badge_bg": "#F1F5F9",
        "badge_text": "#0F172A",
        "creator_url": "https://creator.douyin.com/creator-micro/content/upload",
        "dm_url": "https://creator.douyin.com/creator-micro/data/following/chat",
        "login_check_url": "https://creator.douyin.com/creator-micro/home",
        "supported_types": ["video", "image_text"],
        "title_max_len": 30,
        "body_max_len": 1000,
        "max_tags": 5,
        "risk_level": "high",
        "supports_dm": True,
        "dm_mode": "creator_chat",
        "recommended_daily_publish": 3,
        "recommended_daily_dm": 40,
        "safe_cta_tip": "建议使用抖音蓝V企业号留资组件、私信欢迎卡片或主页合规转化组件，严禁在正文/私信裸发微信号与手机号。",
        "reference_repos": ["dreammis/social-auto-upload", "Laihiujin/Prism", "Agying3/DMShoot"],
    },
    "shipinhao": {
        "id": "shipinhao",
        "name": "微信视频号",
        "short_name": "视频号",
        "color": "#EA580C",
        "badge_bg": "#FFF7ED",
        "badge_text": "#C2410C",
        "creator_url": "https://channels.weixin.qq.com/platform/post/create",
        "dm_url": "https://channels.weixin.qq.com/platform/private_msg",
        "login_check_url": "https://channels.weixin.qq.com/platform",
        "supported_types": ["video"],
        "title_max_len": 30,
        "body_max_len": 1000,
        "max_tags": 5,
        "risk_level": "high",
        "supports_dm": True,
        "dm_mode": "channels_private_msg",
        "recommended_daily_publish": 2,
        "recommended_daily_dm": 35,
        "safe_cta_tip": "视频号天然打通微信生态，可合规关联公众号文章、企业微信客服名片或预约直播，避免硬广外链。",
        "reference_repos": ["dreammis/social-auto-upload", "hanliang97/MatrixMedia"],
    },
    "gongzhonghao": {
        "id": "gongzhonghao",
        "name": "微信公众号",
        "short_name": "公众号",
        "color": "#059669",
        "badge_bg": "#ECFDF5",
        "badge_text": "#047857",
        "creator_url": "https://mp.weixin.qq.com/",
        "dm_url": "https://mp.weixin.qq.com/cgi-bin/message?t=message/list",
        "login_check_url": "https://mp.weixin.qq.com/",
        "supported_types": ["article", "image_text"],
        "title_max_len": 64,
        "body_max_len": 20000,
        "max_tags": 5,
        "risk_level": "medium",
        "supports_dm": True,
        "dm_mode": "mp_follower_msg",
        "recommended_daily_publish": 1,
        "recommended_daily_dm": 80,
        "safe_cta_tip": "公众号适合B2B深度财税干货与客户案例沉淀，支持关键词自动回复与底部企业微信获客二维码/阅读原文落地页。",
        "reference_repos": ["wechatsync/Wechatsync", "liyown/ai-trend-publish", "dreammis/social-auto-upload"],
    },
    "xiaohongshu": {
        "id": "xiaohongshu",
        "name": "小红书",
        "short_name": "小红书",
        "color": "#E11D48",
        "badge_bg": "#FFF1F2",
        "badge_text": "#BE123C",
        "creator_url": "https://creator.xiaohongshu.com/publish/publish",
        "dm_url": "https://creator.xiaohongshu.com/creator/message",
        "login_check_url": "https://creator.xiaohongshu.com/creator/home",
        "supported_types": ["image_text", "video"],
        "title_max_len": 20,
        "body_max_len": 1000,
        "max_tags": 8,
        "risk_level": "high",
        "supports_dm": True,
        "dm_mode": "creator_and_pro_dm",
        "recommended_daily_publish": 2,
        "recommended_daily_dm": 25,
        "safe_cta_tip": "小红书对站外引流极度敏感！标题限20字内，正文与私信禁止出现微信/vx/手机号/二维码，B端务必开通专业号私信留资组件。",
        "reference_repos": ["dreammis/social-auto-upload", "Laihiujin/Prism", "liyown/ai-trend-publish"],
    },
    "baijiahao": {
        "id": "baijiahao",
        "name": "百家号",
        "short_name": "百家号",
        "color": "#2563EB",
        "badge_bg": "#EFF6FF",
        "badge_text": "#1D4ED8",
        "creator_url": "https://baijiahao.baidu.com/builder/rc/edit?type=news",
        "video_url": "https://baijiahao.baidu.com/builder/rc/edit?type=videoV2",
        "dm_url": "https://baijiahao.baidu.com/builder/rc/interact/message",
        "login_check_url": "https://baijiahao.baidu.com/builder/rc/home",
        "supported_types": ["article", "video", "image_text"],
        "title_max_len": 40,
        "body_max_len": 15000,
        "max_tags": 5,
        "risk_level": "medium",
        "supports_dm": True,
        "dm_mode": "baijiahao_fan_msg",
        "recommended_daily_publish": 3,
        "recommended_daily_dm": 50,
        "safe_cta_tip": "百家号承接百度搜索B端精准词（如“抖店怎么批量开数电票”“电商多店铺自动开票软件”），重点做SEO标题与专业长文。",
        "reference_repos": ["wechatsync/Wechatsync", "dreammis/social-auto-upload", "liyown/ai-trend-publish"],
    },
    "sohu": {
        "id": "sohu",
        "name": "搜狐号",
        "short_name": "搜狐号",
        "color": "#D97706",
        "badge_bg": "#FFFBEB",
        "badge_text": "#B45309",
        "creator_url": "https://mp.sohu.com/mpfe/v3/main/first/page?newsType=1",
        "video_url": "https://mp.sohu.com/mpfe/v3/main/first/page?newsType=2",
        "dm_url": "https://mp.sohu.com/mpfe/v3/main/interact/comment",
        "login_check_url": "https://mp.sohu.com/",
        "supported_types": ["article", "video"],
        "title_max_len": 45,
        "body_max_len": 15000,
        "max_tags": 5,
        "risk_level": "low",
        "supports_dm": True,
        "dm_mode": "sohu_interact_msg",
        "recommended_daily_publish": 3,
        "recommended_daily_dm": 40,
        "safe_cta_tip": "搜狐号百度/搜狗搜索引擎收录权重高，适合发布行业解决方案、客户案例和品牌背书新闻稿，抢占B端搜索首屏。",
        "reference_repos": ["wechatsync/Wechatsync", "liyown/ai-trend-publish"],
    },
}

PLATFORM_ORDER: List[str] = [
    "douyin",
    "shipinhao",
    "gongzhonghao",
    "xiaohongshu",
    "baijiahao",
    "sohu",
]

# B2B E-Commerce Aggregated Invoicing SaaS built-in content templates
B2B_CONTENT_TEMPLATES: List[Dict[str, Any]] = [
    {
        "id": "tpl_multi_shop_pain",
        "name": "痛点破局：多平台电商财务月底开票加班",
        "content_type": "article",
        "target_audience": "电商财务主管 / 多店老板",
        "title": "抖店、淘宝、拼多多开20家店，财务月底手工开3000张数电票差点崩溃，换了聚合开票后省出3个人力",
        "body": (
            "做多平台电商的老板和财务都知道，大促爆单固然开心，但一到月底批量开票就是一场噩梦。\n\n"
            "【真实痛点拆解】\n"
            "1. 平台分散：抖店、天猫淘宝、拼多多、小红书小店各自一套后台，财务每天要反复切换账号导出订单表；\n"
            "2. 售后错开风险高：消费者刚申请开票又发起退货退款，手工核对极易漏红冲，产生税务风险与客诉；\n"
            "3. 数电票抬头校验繁琐：企业专票、个人普票混杂，税号填错一位就得重开作废。\n\n"
            "【合规聚合开票方案】\n"
            "通过电商聚合开票 SaaS，将多店铺订单与主流 ERP（如聚水潭、旺店通）打通：\n"
            "- 消费者在店铺端申请开票，系统自动校验订单实付金额与退款状态；\n"
            "- 确认签收过售后期后，通过合规数电票接口自动批量开具并回传至平台；\n"
            "- 发生部分退款或退货时，自动触发红字发票提醒与一键红冲，账票税一致。\n\n"
            "如果你的团队每月开票量超过500张，或者同时运营3个以上电商平台店铺，欢迎在评论区或主页企业服务入口留言你的店铺平台组合，我们整理了一份《电商多店铺数电票自动开票落地方案清单》供财税团队参考。"
        ),
        "tags": ["电商开票", "数电票", "电商财务", "聚合开票SaaS", "抖店运营", "电商财税合规"],
    },
    {
        "id": "tpl_short_video_script",
        "name": "短视频口播脚本：30秒讲清电商自动开票防红冲错开",
        "content_type": "video",
        "target_audience": "抖店/小红书商家老板",
        "title": "电商商家别再人工一张张开数电票了！多店铺订单自动聚合开票实操演示",
        "body": (
            "开抖店、淘宝、小红书店的老板注意看！\n"
            "大促过后上千条开票申请堆在后台，财务熬夜复制到手软，最怕的是票刚开完顾客就秒退款，忘了红冲直接亏税点！\n"
            "现在用电商聚合开票系统，所有店铺订单统一汇总到一个工作台：\n"
            "第一，自动识别已签收未退款订单，自动拦截异常售后单；\n"
            "第二，一键批量开具数电普票/专票，自动回传给买家；\n"
            "第三，退货自动提醒红冲，财务对账报表一键导出。\n"
            "想知道你们的店铺ERP能不能直接对接？点主页企业服务卡片看完整实操演示！"
        ),
        "tags": ["电商开票软件", "抖店财务", "数电票自动开具", "电商ERP", "企业财税效率"],
    },
    {
        "id": "tpl_seo_guide",
        "name": "百度/搜狐 SEO 干货：2026电商企业数电票合规聚合开票选型指南",
        "content_type": "article",
        "target_audience": "搜索精准词 B端采购决策人",
        "title": "电商聚合开票软件怎么选？多平台店铺数电票批量开具与ERP对接实战指南",
        "body": (
            "随着全电发票（数电票）全面普及以及电商平台涉税信息规范化，越来越多同时布局抖音电商、淘宝天猫、拼多多、京东和小红书的企业，开始面临跨平台开票效率低、业财税数据割裂的难题。\n\n"
            "一、为什么传统手工开票已经不适合成长期电商企业？\n"
            "当月单量突破3000单、开票申请率达到15%-30%时，人工登录电子税务局逐张复制抬头与明细不仅耗费大量财务工时，还极易出现拆单金额核对错误、跨月退款未红冲、多主体开票混淆等问题。\n\n"
            "二、挑选电商聚合开票 SaaS 的四个核心指标\n"
            "1. 全渠道订单聚合能力：是否原生支持抖店、淘系、拼多多、小红书、视频号小店及主流ERP（聚水潭/旺店通等）订单同步；\n"
            "2. 多纳税主体分流管理：支持集团/矩阵多公司主体按店铺规则自动匹配开票抬头与税收分类编码；\n"
            "3. 售后联动与自动红冲：与平台退款状态实时同步，避免“已退款仍开票”造成的直接税损；\n"
            "4. 业财一体报表：开票流水与订单结算自动核销，辅助企业合规完成月度纳税申报。\n\n"
            "结语：选对聚合开票工具，本质上是在为电商企业建立低成本、可扩展的财税自动化基础设施。需要多平台对接清单与试用演示的电商财务负责人，可通过官方企服通道预约1对1架构顾问咨询。"
        ),
        "tags": ["电商聚合开票", "数电票接口", "电商财税SaaS", "多店铺批量开票", "企业财税数字化"],
    },
]

DEFAULT_SETTINGS: Dict[str, Any] = {
    "execution_mode": "dry_run",  # "dry_run" (safe verification) or "live_browser" (real Playwright/CDP)
    "stagger_min_minutes": 18,
    "stagger_max_minutes": 42,
    "avoid_night_hours": True,  # avoid 01:00 - 07:00 bot-like publish window
    "similarity_warning_threshold": 0.72,
    "dm_token_rate_per_min": 4.0,
    "dm_token_burst": 6,
    "dm_reply_delay_min_sec": 4,
    "dm_reply_delay_max_sec": 12,
    "circuit_breaker_risk_limit": 3,
    "auto_perturb_media": True,
    "block_high_risk_publish": True,
    "block_high_risk_dm": True,
    "custom_banned_words": ["免费破解", "刷单", "代开发票", "私下转账"],
    "llm_api_base": "https://api.deepseek.com/v1",
    "llm_model": "deepseek-chat",
    "llm_api_key": "",
}
