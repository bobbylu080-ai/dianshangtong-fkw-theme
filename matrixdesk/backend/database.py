"""SQLite WAL persistence layer (inspired by DMShoot WAL resilience + Prism account isolation)."""

from __future__ import annotations

import json
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional

from backend.config import DB_PATH, DEFAULT_SETTINGS, PROFILES_DIR


def now_iso() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:10]}"


class Database:
    """Thread-safe SQLite manager configured in WAL mode with foreign keys."""

    def __init__(self, db_path: Path = DB_PATH):
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.init_schema()
        self.seed_defaults_if_empty()

    @contextmanager
    def connect(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(str(self.db_path), timeout=30.0, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA synchronous=NORMAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def init_schema(self) -> None:
        with self.connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS accounts (
                    id TEXT PRIMARY KEY,
                    platform TEXT NOT NULL,
                    name TEXT NOT NULL,
                    handle TEXT DEFAULT '',
                    matrix_role TEXT DEFAULT '官方主号',
                    status TEXT DEFAULT 'active',
                    proxy_url TEXT DEFAULT '',
                    proxy_ip TEXT DEFAULT '',
                    browser_mode TEXT DEFAULT 'playwright_isolated',
                    cdp_endpoint TEXT DEFAULT '',
                    profile_dir TEXT DEFAULT '',
                    fingerprint_json TEXT DEFAULT '{}',
                    cookie_status TEXT DEFAULT 'valid',
                    cookie_updated_at TEXT DEFAULT '',
                    daily_publish_limit INTEGER DEFAULT 3,
                    daily_publish_used INTEGER DEFAULT 0,
                    daily_dm_limit INTEGER DEFAULT 40,
                    daily_dm_used INTEGER DEFAULT 0,
                    health_score INTEGER DEFAULT 96,
                    risk_events_count INTEGER DEFAULT 0,
                    last_active_at TEXT DEFAULT '',
                    notes TEXT DEFAULT '',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS content_drafts (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    body TEXT NOT NULL,
                    content_type TEXT NOT NULL,
                    tags_json TEXT DEFAULT '[]',
                    cover_path TEXT DEFAULT '',
                    media_paths_json TEXT DEFAULT '[]',
                    industry_template TEXT DEFAULT '',
                    compliance_score INTEGER DEFAULT 100,
                    compliance_report_json TEXT DEFAULT '{}',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS publish_tasks (
                    id TEXT PRIMARY KEY,
                    draft_id TEXT DEFAULT '',
                    batch_id TEXT NOT NULL,
                    account_id TEXT NOT NULL,
                    platform TEXT NOT NULL,
                    content_type TEXT NOT NULL,
                    adapted_title TEXT NOT NULL,
                    adapted_body TEXT NOT NULL,
                    adapted_tags_json TEXT DEFAULT '[]',
                    media_paths_json TEXT DEFAULT '[]',
                    media_perturbed INTEGER DEFAULT 0,
                    similarity_score REAL DEFAULT 0.0,
                    compliance_passed INTEGER DEFAULT 1,
                    scheduled_at TEXT NOT NULL,
                    started_at TEXT DEFAULT '',
                    finished_at TEXT DEFAULT '',
                    status TEXT DEFAULT 'scheduled',
                    execution_mode TEXT DEFAULT 'dry_run',
                    remote_post_url TEXT DEFAULT '',
                    error_message TEXT DEFAULT '',
                    trace_logs_json TEXT DEFAULT '[]',
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS dm_conversations (
                    id TEXT PRIMARY KEY,
                    platform TEXT NOT NULL,
                    account_id TEXT NOT NULL,
                    contact_id TEXT NOT NULL,
                    contact_name TEXT NOT NULL,
                    contact_avatar TEXT DEFAULT '',
                    company_hint TEXT DEFAULT '',
                    ecom_platforms_json TEXT DEFAULT '[]',
                    monthly_invoice_est TEXT DEFAULT '',
                    intent_score INTEGER DEFAULT 50,
                    crm_stage TEXT DEFAULT 'new',
                    tags_json TEXT DEFAULT '[]',
                    unread_count INTEGER DEFAULT 0,
                    auto_reply_enabled INTEGER DEFAULT 1,
                    last_message_preview TEXT DEFAULT '',
                    last_message_at TEXT NOT NULL,
                    notes TEXT DEFAULT '',
                    created_at TEXT NOT NULL,
                    UNIQUE(platform, account_id, contact_id),
                    FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS dm_messages (
                    id TEXT PRIMARY KEY,
                    conversation_id TEXT NOT NULL,
                    external_msg_id TEXT UNIQUE,
                    direction TEXT NOT NULL,
                    sender_name TEXT NOT NULL,
                    content TEXT NOT NULL,
                    msg_type TEXT DEFAULT 'text',
                    is_auto_reply INTEGER DEFAULT 0,
                    compliance_checked INTEGER DEFAULT 1,
                    compliance_warnings_json TEXT DEFAULT '[]',
                    delivery_status TEXT DEFAULT 'sent',
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (conversation_id) REFERENCES dm_conversations(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS auto_reply_rules (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    platforms_json TEXT DEFAULT '[]',
                    trigger_keywords_json TEXT DEFAULT '[]',
                    intent_category TEXT DEFAULT '通用咨询',
                    reply_template TEXT NOT NULL,
                    safe_cta_hint TEXT DEFAULT '',
                    delay_min_sec INTEGER DEFAULT 4,
                    delay_max_sec INTEGER DEFAULT 10,
                    priority INTEGER DEFAULT 10,
                    enabled INTEGER DEFAULT 1,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS audit_logs (
                    id TEXT PRIMARY KEY,
                    category TEXT NOT NULL,
                    severity TEXT DEFAULT 'info',
                    account_id TEXT DEFAULT '',
                    platform TEXT DEFAULT '',
                    title TEXT NOT NULL,
                    detail TEXT DEFAULT '',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS system_settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_tasks_status ON publish_tasks(status);
                CREATE INDEX IF NOT EXISTS idx_tasks_account ON publish_tasks(account_id);
                CREATE INDEX IF NOT EXISTS idx_dm_conv_platform ON dm_conversations(platform);
                CREATE INDEX IF NOT EXISTS idx_dm_msg_conv ON dm_messages(conversation_id);
                CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
                """
            )

    def get_settings(self) -> Dict[str, Any]:
        settings = dict(DEFAULT_SETTINGS)
        with self.connect() as conn:
            rows = conn.execute("SELECT key, value FROM system_settings").fetchall()
            for r in rows:
                try:
                    settings[r["key"]] = json.loads(r["value"])
                except Exception:
                    settings[r["key"]] = r["value"]
        return settings

    def update_settings(self, updates: Dict[str, Any]) -> Dict[str, Any]:
        with self.connect() as conn:
            for k, v in updates.items():
                conn.execute(
                    "INSERT INTO system_settings(key, value) VALUES(?, ?) "
                    "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                    (k, json.dumps(v, ensure_ascii=False)),
                )
        return self.get_settings()

    def log_audit(
        self,
        category: str,
        title: str,
        detail: str = "",
        severity: str = "info",
        account_id: str = "",
        platform: str = "",
    ) -> None:
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO audit_logs(id, category, severity, account_id, platform, title, detail, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (new_id("log"), category, severity, account_id, platform, title, detail, now_iso()),
            )

    def seed_defaults_if_empty(self) -> None:
        with self.connect() as conn:
            count = conn.execute("SELECT COUNT(*) AS c FROM accounts").fetchone()["c"]
            if count > 0:
                return

            # Seed default settings
            for k, v in DEFAULT_SETTINGS.items():
                conn.execute(
                    "INSERT OR IGNORE INTO system_settings(key, value) VALUES(?, ?)",
                    (k, json.dumps(v, ensure_ascii=False)),
                )

            now = datetime.now()
            t_minus = lambda mins: (now - timedelta(minutes=mins)).strftime("%Y-%m-%d %H:%M:%S")
            t_plus = lambda mins: (now + timedelta(minutes=mins)).strftime("%Y-%m-%d %H:%M:%S")

            # Seed realistic B2B E-Commerce Aggregated Invoicing SaaS matrix accounts across all 6 platforms
            seed_accounts = [
                (
                    "acc_dy_main", "douyin", "票云通·电商开票官方蓝V", "@piaoyuntong_official",
                    "官方主号", "active", "http://103.118.42.11:8801", "103.118.42.11",
                    "cdp_fingerprint", "http://127.0.0.1:54345", str(PROFILES_DIR / "acc_dy_main"),
                    json.dumps({"ua": "Chrome/131.0 (Win10)", "viewport": "1920x1080", "webgl_seed": "DY-A01", "tz": "Asia/Shanghai"}),
                    "valid", t_minus(120), 3, 1, 45, 11, 98, 0, t_minus(15),
                    "蓝V企业号，已开通私信留资表单与主页企服组件"
                ),
                (
                    "acc_dy_ip1", "douyin", "林姐聊电商财税", "@linjie_caishui",
                    "财税IP号", "active", "http://103.118.42.29:8802", "103.118.42.29",
                    "playwright_isolated", "", str(PROFILES_DIR / "acc_dy_ip1"),
                    json.dumps({"ua": "Chrome/130.0 (MacOS)", "viewport": "1440x900", "webgl_seed": "DY-B02", "tz": "Asia/Shanghai"}),
                    "valid", t_minus(180), 3, 2, 35, 8, 94, 0, t_minus(24),
                    "独立住宅静态IP，聚焦抖店/拼多多财务避坑口播"
                ),
                (
                    "acc_sph_main", "shipinhao", "票云通数电票助手", "sph_piaoyuntong",
                    "官方主号", "active", "http://114.67.88.101:9001", "114.67.88.101",
                    "playwright_isolated", "", str(PROFILES_DIR / "acc_sph_main"),
                    json.dumps({"ua": "Chrome/131.0 (Win11)", "viewport": "1920x1080", "webgl_seed": "SPH-01", "tz": "Asia/Shanghai"}),
                    "valid", t_minus(90), 2, 1, 35, 6, 97, 0, t_minus(18),
                    "已绑定官方公众号与企业微信客服名片"
                ),
                (
                    "acc_gzh_main", "gongzhonghao", "票云通电商财税研究院", "gh_piaoyuntong",
                    "官方主号", "active", "http://114.67.88.105:9002", "114.67.88.105",
                    "extension_bridge", "", str(PROFILES_DIR / "acc_gzh_main"),
                    json.dumps({"ua": "Chrome/131.0 (MacOS)", "viewport": "1680x1050", "webgl_seed": "GZH-01", "tz": "Asia/Shanghai"}),
                    "valid", t_minus(60), 1, 0, 80, 14, 99, 0, t_minus(8),
                    "B端深度长文主阵地，支持网页版免IP白名单草稿同步"
                ),
                (
                    "acc_xhs_pro", "xiaohongshu", "电商财务效率工具箱", "xhs_ecom_tax",
                    "行业测评号", "active", "http://121.40.77.52:8811", "121.40.77.52",
                    "cdp_fingerprint", "http://127.0.0.1:54346", str(PROFILES_DIR / "acc_xhs_pro"),
                    json.dumps({"ua": "Chrome/131.0 (MacOS)", "viewport": "1512x982", "webgl_seed": "XHS-01", "tz": "Asia/Shanghai"}),
                    "valid", t_minus(240), 2, 1, 25, 9, 91, 1, t_minus(12),
                    "小红书专业号，图文笔记引流精准财务与运营主管"
                ),
                (
                    "acc_xhs_boss", "xiaohongshu", "杭州电商老周笔记", "xhs_laozhou_hz",
                    "电商老板号", "active", "http://121.40.77.52:8811", "121.40.77.52",
                    "playwright_isolated", "", str(PROFILES_DIR / "acc_xhs_boss"),
                    json.dumps({"ua": "Chrome/130.0 (Win10)", "viewport": "1366x768", "webgl_seed": "XHS-02", "tz": "Asia/Shanghai"}),
                    "valid", t_minus(300), 2, 0, 25, 4, 78, 1, t_minus(40),
                    "【演示告警】故意与另一小红书号共用代理IP，用于验证防关联IP冲突检测"
                ),
                (
                    "acc_bjh_seo", "baijiahao", "票云通企业数字化", "bjh_piaoyuntong",
                    "SEO获客号", "active", "http://182.92.114.66:8821", "182.92.114.66",
                    "playwright_isolated", "", str(PROFILES_DIR / "acc_bjh_seo"),
                    json.dumps({"ua": "Chrome/131.0 (Win11)", "viewport": "1920x1080", "webgl_seed": "BJH-01", "tz": "Asia/Shanghai"}),
                    "valid", t_minus(210), 3, 1, 50, 5, 96, 0, t_minus(35),
                    "承接百度搜索“多店铺批量开数电票”等精准商业词"
                ),
                (
                    "acc_sohu_brand", "sohu", "数电票财税观察", "sohu_shudianpiao",
                    "品牌背书号", "active", "http://182.92.114.88:8822", "182.92.114.88",
                    "extension_bridge", "", str(PROFILES_DIR / "acc_sohu_brand"),
                    json.dumps({"ua": "Chrome/131.0 (Win10)", "viewport": "1920x1080", "webgl_seed": "SH-01", "tz": "Asia/Shanghai"}),
                    "valid", t_minus(150), 3, 1, 40, 2, 95, 0, t_minus(55),
                    "搜狐号高权重收录，发布客户案例与行业解决方案长文"
                ),
            ]
            conn.executemany(
                """
                INSERT INTO accounts(
                    id, platform, name, handle, matrix_role, status, proxy_url, proxy_ip,
                    browser_mode, cdp_endpoint, profile_dir, fingerprint_json, cookie_status,
                    cookie_updated_at, daily_publish_limit, daily_publish_used, daily_dm_limit,
                    daily_dm_used, health_score, risk_events_count, last_active_at, notes, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [row + (t_minus(1440),) for row in seed_accounts],
            )

            # Seed Auto-Reply Rules tailored to B2B invoicing SaaS
            seed_rules = [
                (
                    "rule_erp_integration",
                    "ERP对接与多平台询问（高意向）",
                    json.dumps(["douyin", "shipinhao", "xiaohongshu", "gongzhonghao", "baijiahao", "sohu"]),
                    json.dumps(["聚水潭", "旺店通", "ERP", "多店铺", "抖店", "拼多多", "淘宝", "对接"]),
                    "ERP对接咨询",
                    "您好！我们原生支持抖店、淘宝天猫、拼多多、小红书、视频号小店等多平台订单聚合，并且可以直接对接聚水潭、旺店通等主流ERP，签收自动开具数电票、退款自动提醒红冲。方便告知下您目前有几家店铺、月开票量大概在什么区间吗？我给您匹配一份对应规模的方案演示。",
                    "合规提示：使用平台官方私信留资卡片/企业服务入口，勿裸发微信号",
                    4, 10, 100, 1, t_minus(1400),
                ),
                (
                    "rule_pricing_trial",
                    "报价与免费试用咨询",
                    json.dumps(["douyin", "shipinhao", "xiaohongshu", "gongzhonghao", "baijiahao", "sohu"]),
                    json.dumps(["多少钱", "价格", "报价", "收费", "试用", "怎么卖", "年费"]),
                    "商务报价咨询",
                    "您好！系统是按企业实际店铺数或开票规模灵活阶梯计费的，支持免费预约沙箱环境试用演示。您可以点击主页「企业服务」卡片留下贵司对接信息，专属财税实施顾问会发您标准报价单与7天试用账号。",
                    "合规提示：引导点击蓝V/专业号留资组件，避免触发站外导流风控",
                    5, 12, 90, 1, t_minus(1400),
                ),
                (
                    "rule_red_invoice",
                    "售后退货红冲与数电票合规",
                    json.dumps(["douyin", "shipinhao", "xiaohongshu", "gongzhonghao", "baijiahao"]),
                    json.dumps(["红冲", "退款", "数电票", "全电", "专票", "普票", "税盘", "开错"]),
                    "数电票功能咨询",
                    "您好！系统直连合规数电票通道，无需传统税控盘，支持普票/专票批量开具。针对电商最头疼的“开完票买家又退货”，系统会实时同步平台售后状态，未签收自动拦截、已开票退款自动触发红冲任务，帮财务杜绝税损。",
                    "合规提示：强调合规自动化，不使用“避税/代开”等敏感词",
                    4, 9, 80, 1, t_minus(1400),
                ),
            ]
            conn.executemany(
                """
                INSERT INTO auto_reply_rules(
                    id, name, platforms_json, trigger_keywords_json, intent_category,
                    reply_template, safe_cta_hint, delay_min_sec, delay_max_sec, priority, enabled, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                seed_rules,
            )

            # Seed realistic B2B Conversations & DMs across platforms
            convs = [
                (
                    "conv_dy_001", "douyin", "acc_dy_main", "u_dy_88312",
                    "陈总·义乌家居供应链", "陈", "义乌盛达家居电商",
                    json.dumps(["抖店", "拼多多", "淘宝"]), "约 4,500 张/月", 93, "high_intent",
                    json.dumps(["多店铺", "聚水潭ERP", "高意向"]), 2, 1,
                    "我们有8个抖店加3个拼多多，用的聚水潭，每月开票四千多张，怎么试用？",
                    t_minus(6), "核心目标客户：月开票量高，痛点明确，优先约演示", t_minus(45),
                ),
                (
                    "conv_xhs_001", "xiaohongshu", "acc_xhs_pro", "u_xhs_55201",
                    "苏苏财务笔记（美妆电商）", "苏", "杭州某国货美妆品牌",
                    json.dumps(["小红书店", "天猫", "抖店"]), "约 2,200 张/月", 87, "high_intent",
                    json.dumps(["财务决策人", "数电票红冲"]), 1, 1,
                    "博主你好，你们这个聚合开票能自动识别小红书退货并自动红冲数电票吗？月底快加班哭了",
                    t_minus(14), "美妆类目退货率高，主打售后拦截+自动红冲卖点", t_minus(50),
                ),
                (
                    "conv_sph_001", "shipinhao", "acc_sph_main", "u_sph_30918",
                    "王总监-服饰品牌电商", "王", "广州星耀服饰有限公司",
                    json.dumps(["视频号小店", "抖店", "淘宝"]), "约 8,000+ 张/月", 96, "demo_booked",
                    json.dumps(["KA大客户", "多纳税主体", "旺店通"]), 1, 0,
                    "我们3个子公司主体分别对应不同平台店铺，支持按店铺自动分主体开票吗？报价怎么算？",
                    t_minus(22), "KA线索，已预约周四下午线上产品演示，关闭自动回复改人工跟进", t_minus(120),
                ),
                (
                    "conv_gzh_001", "gongzhonghao", "acc_gzh_main", "u_gzh_77412",
                    "李明（代运营财税顾问）", "李", "深圳跨境/国内电商代运营",
                    json.dumps(["天猫", "京东", "抖店"]), "渠道代理（20+客户）", 84, "new",
                    json.dumps(["渠道合作", "多主体"]), 1, 1,
                    "看了你们公众号文章，我们是做电商代运营的，手里有二十多家品牌客户都有批量开票需求，支持代理分销吗？",
                    t_minus(38), "潜在渠道合作伙伴，转商务负责人对接", t_minus(90),
                ),
                (
                    "conv_bjh_001", "baijiahao", "acc_bjh_seo", "u_bjh_90122",
                    "青岛家电旗舰店运营", "青", "青岛海顺电商",
                    json.dumps(["京东", "天猫", "拼多多"]), "约 1,500 张/月", 76, "new",
                    json.dumps(["百度搜索来路", "专票需求"]), 0, 1,
                    "你好，企业采购客户要数电专票的比较多，支持买家扫码自助填写抬头自动开吗？",
                    t_minus(65), "已通过规则回复初步介绍自助开票码功能", t_minus(180),
                ),
            ]
            conn.executemany(
                """
                INSERT INTO dm_conversations(
                    id, platform, account_id, contact_id, contact_name, contact_avatar, company_hint,
                    ecom_platforms_json, monthly_invoice_est, intent_score, crm_stage, tags_json,
                    unread_count, auto_reply_enabled, last_message_preview, last_message_at, notes, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                convs,
            )

            seed_msgs = [
                ("msg_001", "conv_dy_001", "ext_dy_1001", "inbound", "陈总·义乌家居供应链", "刚刷到你们关于抖店批量开票的视频，确实戳中痛点了", "text", 0, 1, "[]", "received", t_minus(12)),
                ("msg_002", "conv_dy_001", "ext_dy_1002", "inbound", "陈总·义乌家居供应链", "我们有8个抖店加3个拼多多，用的聚水潭，每月开票四千多张，怎么试用？", "text", 0, 1, "[]", "received", t_minus(6)),
                ("msg_003", "conv_xhs_001", "ext_xhs_2001", "inbound", "苏苏财务笔记（美妆电商）", "博主你好，你们这个聚合开票能自动识别小红书退货并自动红冲数电票吗？月底快加班哭了", "text", 0, 1, "[]", "received", t_minus(14)),
                ("msg_004", "conv_sph_001", "ext_sph_3001", "inbound", "王总监-服饰品牌电商", "视频号看到你们的数电票聚合方案，我们用旺店通ERP", "text", 0, 1, "[]", "received", t_minus(50)),
                ("msg_005", "conv_sph_001", "ext_sph_3002", "outbound", "票云通数电票助手", "王总监您好！系统已深度打通旺店通与各大电商平台，支持多店铺订单自动拉取与数电票回传。请问您这边大概有几个公司主体和店铺？", "text", 0, 1, "[]", "sent", t_minus(42)),
                ("msg_006", "conv_sph_001", "ext_sph_3003", "inbound", "王总监-服饰品牌电商", "我们3个子公司主体分别对应不同平台店铺，支持按店铺自动分主体开票吗？报价怎么算？", "text", 0, 1, "[]", "received", t_minus(22)),
                ("msg_007", "conv_gzh_001", "ext_gzh_4001", "inbound", "李明（代运营财税顾问）", "看了你们公众号文章，我们是做电商代运营的，手里有二十多家品牌客户都有批量开票需求，支持代理分销吗？", "text", 0, 1, "[]", "received", t_minus(38)),
                ("msg_008", "conv_bjh_001", "ext_bjh_5001", "inbound", "青岛家电旗舰店运营", "你好，企业采购客户要数电专票的比较多，支持买家扫码自助填写抬头自动开吗？", "text", 0, 1, "[]", "received", t_minus(70)),
                ("msg_009", "conv_bjh_001", "ext_bjh_5002", "outbound", "票云通企业数字化", "您好！支持专属自助开票码和订单自动触发两种模式，买家填写企业抬头后自动校验税号并开具数电专票/普票，减少客服反复核对。", "text", 1, 1, "[]", "sent", t_minus(65)),
            ]
            conn.executemany(
                """
                INSERT INTO dm_messages(
                    id, conversation_id, external_msg_id, direction, sender_name, content,
                    msg_type, is_auto_reply, compliance_checked, compliance_warnings_json, delivery_status, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                seed_msgs,
            )

            # Seed sample publish tasks showing completed & staggered scheduled runs
            seed_tasks = [
                (
                    "task_demo_01", "draft_demo_01", "batch_init_01", "acc_dy_main", "douyin", "video",
                    "电商老板别再手工开数电票了！多平台聚合自动开票演示",
                    "抖店+淘宝+拼多多统一拉单，签收自动开票、退货提醒红冲，点主页企业服务卡片了解演示。",
                    json.dumps(["电商开票", "数电票", "抖店财务"]), "[]", 1, 0.34, 1,
                    t_minus(95), t_minus(95), t_minus(94), "published", "dry_run",
                    "https://creator.douyin.com/creator-micro/content/manage", "",
                    json.dumps([
                        {"step": "preflight", "status": "ok", "msg": "账号互斥锁获取成功，代理IP 103.118.42.11 独立无冲突"},
                        {"step": "compliance", "status": "ok", "msg": "合规检测 98/100，未命中站外导流与财税红线词"},
                        {"step": "media_md5", "status": "ok", "msg": "视频元数据已擦除并生成唯一特征指纹"},
                        {"step": "publish", "status": "ok", "msg": "抖音创作者后台发布完成（Dry-Run 校验模式）"},
                    ]),
                    t_minus(100),
                ),
                (
                    "task_demo_02", "draft_demo_01", "batch_init_01", "acc_gzh_main", "gongzhonghao", "article",
                    "多平台电商财务月底开3000张票怎么办？数电票聚合开票落地方案",
                    "本文拆解抖店、淘系、拼多多跨平台订单聚合开票与ERP对接的完整实施路径...",
                    json.dumps(["电商财税", "数电票", "聚合开票SaaS"]), "[]", 0, 0.28, 1,
                    t_minus(65), t_minus(65), t_minus(64), "published", "dry_run",
                    "https://mp.weixin.qq.com/", "",
                    json.dumps([
                        {"step": "preflight", "status": "ok", "msg": "微信公众号网页版会话校验通过"},
                        {"step": "compliance", "status": "ok", "msg": "合规检测 100/100"},
                        {"step": "publish", "status": "ok", "msg": "已推送至公众号草稿箱并完成排版校验"},
                    ]),
                    t_minus(98),
                ),
                (
                    "task_demo_03", "draft_demo_01", "batch_init_01", "acc_xhs_pro", "xiaohongshu", "image_text",
                    "电商财务亲测：告别手工开票！",
                    "多店铺月底开数电票再也不用熬夜复制抬头了！整理了抖店/小红书/天猫聚合开票避坑清单...",
                    json.dumps(["电商财务", "数电票", "小红书商家", "财务效率", "开票软件"]), "[]", 1, 0.41, 1,
                    t_plus(24), "", "", "scheduled", "dry_run", "", "",
                    json.dumps([
                        {"step": "schedule", "status": "ok", "msg": "已按防封错峰策略排期（距上一账号间隔 +24 分钟，避免同频爆发）"},
                    ]),
                    t_minus(30),
                ),
                (
                    "task_demo_04", "draft_demo_01", "batch_init_01", "acc_bjh_seo", "baijiahao", "article",
                    "电商聚合开票软件怎么选？多店铺数电票批量开具实战指南",
                    "针对同时运营抖店、淘宝、拼多多、京东的成长型电商企业，详解数电票自动开具与ERP对接关键指标...",
                    json.dumps(["电商聚合开票", "数电票接口", "电商ERP"]), "[]", 0, 0.31, 1,
                    t_plus(52), "", "", "scheduled", "dry_run", "", "",
                    json.dumps([
                        {"step": "schedule", "status": "ok", "msg": "已排入百家号 SEO 长文发布队列"},
                    ]),
                    t_minus(28),
                ),
            ]
            conn.executemany(
                """
                INSERT INTO publish_tasks(
                    id, draft_id, batch_id, account_id, platform, content_type, adapted_title,
                    adapted_body, adapted_tags_json, media_paths_json, media_perturbed,
                    similarity_score, compliance_passed, scheduled_at, started_at, finished_at,
                    status, execution_mode, remote_post_url, error_message, trace_logs_json, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                seed_tasks,
            )

            # Seed initial audit logs
            seed_logs = [
                (
                    "log_001", "antiban", "warn", "acc_xhs_boss", "xiaohongshu",
                    "检测到同平台代理 IP 冲突",
                    "账号「杭州电商老周笔记」与「电商财务效率工具箱」共用出口 IP 121.40.77.52，小红书高风控平台存在矩阵关联风险，建议立即更换独立静态IP。",
                    t_minus(10),
                ),
                (
                    "log_002", "dm", "info", "acc_dy_main", "douyin",
                    "识别到高意向 B2B 电商开票线索（93分）",
                    "用户「陈总·义乌家居供应链」提及 8个抖店+3个拼多多、聚水潭ERP、月开票4500张，已自动标记为高意向客户。",
                    t_minus(6),
                ),
                (
                    "log_003", "publish", "info", "acc_dy_main", "douyin",
                    "矩阵错峰调度完成",
                    "批次 batch_init_01 已按 18-42 分钟随机抖动完成 4 个平台排期，矩阵文案两两最大相似度 41%（安全阈值 < 72%）。",
                    t_minus(28),
                ),
            ]
            conn.executemany(
                """
                INSERT INTO audit_logs(id, category, severity, account_id, platform, title, detail, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                seed_logs,
            )
