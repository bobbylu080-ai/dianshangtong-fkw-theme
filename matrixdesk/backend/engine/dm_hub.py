"""Aggregated Private Message (DM) Hub & B2B E-Commerce Invoicing Lead Engine.

Combines:
- Agying3/DMShoot: unified message bus, SQLite WAL idempotent deduplication, token bucket rate limiting,
  humanized reply delay, and optional OpenAI/DeepSeek-compatible AI draft generation.
- Custom B2B E-Commerce Aggregated Invoicing SaaS lead scoring, platform/ERP entity extraction,
  and pre-send anti-ban compliance interception.
"""

from __future__ import annotations

import json
import random
import re
from typing import Any, Dict, List, Optional, Tuple

from backend.adapters.platforms import get_adapter
from backend.config import PLATFORMS
from backend.database import Database, new_id, now_iso
from backend.engine.antiban import mutex_manager, rate_limiter_registry
from backend.engine.compliance import check_compliance


ECOM_PLATFORM_PATTERNS = {
    "抖店": r"(抖店|抖音小店|抖音电商)",
    "淘宝/天猫": r"(淘宝|天猫|淘系|千牛)",
    "拼多多": r"(拼多多|pdd|多多)",
    "小红书店": r"(小红书店|小红书小店|小红书商家)",
    "视频号小店": r"(视频号小店|微信小店)",
    "京东": r"(京东|京麦)",
    "快手小店": r"(快手小店|快手电商)",
}

ERP_PATTERNS = ["聚水潭", "旺店通", "管易", "吉客云", "用友", "金蝶", "万里牛", "ERP"]

HIGH_INTENT_KEYWORDS = [
    ("报价", 18), ("多少钱", 18), ("价格", 15), ("收费", 15), ("年费", 16),
    ("试用", 20), ("演示", 18), ("怎么买", 20), ("对接", 14), ("代理", 15),
    ("数电票", 12), ("批量开票", 16), ("聚合开票", 18), ("自动开票", 16),
    ("红冲", 12), ("多店铺", 15), ("多主体", 16), ("专票", 10), ("税盘", 8),
]


def analyze_b2b_lead(text: str, existing_platforms: Optional[List[str]] = None) -> Dict[str, Any]:
    """Extract B2B e-commerce invoicing lead signals from incoming private message text."""
    text = text or ""
    found_platforms = list(existing_platforms or [])
    for label, pat in ECOM_PLATFORM_PATTERNS.items():
        if re.search(pat, text, flags=re.IGNORECASE) and label not in found_platforms:
            found_platforms.append(label)

    found_erps = [erp for erp in ERP_PATTERNS if erp.lower() in text.lower()]

    score = 45
    matched_signals: List[str] = []
    for kw, weight in HIGH_INTENT_KEYWORDS:
        if kw in text:
            score += weight
            matched_signals.append(kw)

    if len(found_platforms) >= 2:
        score += 12
        matched_signals.append("多平台店铺")
    if found_erps:
        score += 10
        matched_signals.extend(found_erps)

    # Estimate monthly invoice volume if mentioned
    vol_hint = ""
    vol_match = re.search(r"(\d+[万千百]?\s*[张单份笔])", text)
    if vol_match:
        vol_hint = f"约 {vol_match.group(1)}/月"
        score += 10

    score = min(99, max(20, score))
    suggested_stage = "high_intent" if score >= 80 else "new"
    return {
        "intent_score": score,
        "ecom_platforms": found_platforms,
        "erps": found_erps,
        "monthly_invoice_est": vol_hint,
        "tags": list(dict.fromkeys(matched_signals[:5])),
        "suggested_stage": suggested_stage,
    }


def match_auto_reply_rule(
    db: Database,
    platform: str,
    message_text: str,
) -> Optional[Dict[str, Any]]:
    """Find highest-priority enabled auto-reply rule matching platform and message text."""
    with db.connect() as conn:
        rows = conn.execute(
            "SELECT * FROM auto_reply_rules WHERE enabled = 1 ORDER BY priority DESC"
        ).fetchall()

    for r in rows:
        platforms = json.loads(r["platforms_json"] or "[]")
        if platforms and platform not in platforms:
            continue
        keywords = json.loads(r["trigger_keywords_json"] or "[]")
        matched = [kw for kw in keywords if kw and kw.lower() in (message_text or "").lower()]
        if matched:
            return {
                "rule_id": r["id"],
                "rule_name": r["name"],
                "intent_category": r["intent_category"],
                "matched_keywords": matched,
                "reply_template": r["reply_template"],
                "safe_cta_hint": r["safe_cta_hint"],
                "delay_min_sec": r["delay_min_sec"],
                "delay_max_sec": r["delay_max_sec"],
            }
    return None


async def generate_smart_reply_draft(
    db: Database,
    conversation: Dict[str, Any],
    recent_messages: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Generate a compliant B2B invoicing SaaS reply using configured LLM API or built-in rule intelligence."""
    settings = db.get_settings()
    platform = conversation["platform"]
    platform_spec = PLATFORMS.get(platform, PLATFORMS["douyin"])
    last_inbound = next(
        (m["content"] for m in reversed(recent_messages) if m["direction"] == "inbound"),
        conversation.get("last_message_preview", ""),
    )

    # 1. If user configured an OpenAI/DeepSeek-compatible API key, call it
    api_key = (settings.get("llm_api_key") or "").strip()
    api_base = (settings.get("llm_api_base") or "").strip().rstrip("/")
    model = (settings.get("llm_model") or "deepseek-chat").strip()
    if api_key and api_base:
        try:
            import httpx

            system_prompt = (
                "你是中国领先的「电商聚合开票 SaaS 系统」高级B2B售前顾问。"
                f"当前正在【{platform_spec['name']}】后台回复企业客户私信。"
                f"平台风控要求：{platform_spec['safe_cta_tip']} "
                "严禁在回复中出现微信号、手机号、外链、代开发票、避税等高危词。"
                "请用专业、真诚、简洁（90-140字）的口吻解答客户关于多平台数电票自动开具、ERP对接或售后红冲的问题，并自然询问店铺数量/月开票量或引导使用平台合规留资卡片。"
            )
            msgs = [{"role": "system", "content": system_prompt}]
            for m in recent_messages[-6:]:
                role = "user" if m["direction"] == "inbound" else "assistant"
                msgs.append({"role": role, "content": m["content"]})

            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post(
                    f"{api_base}/chat/completions",
                    headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                    json={"model": model, "messages": msgs, "temperature": 0.5, "max_tokens": 240},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    draft = data["choices"][0]["message"]["content"].strip()
                    comp = check_compliance(draft, platform=platform, scene="dm", custom_banned_words=settings.get("custom_banned_words"))
                    return {
                        "source": f"llm:{model}",
                        "draft": comp["sanitized_text"] if not comp["passed"] else draft,
                        "compliance": comp,
                        "matched_rule": None,
                        "safe_cta_tip": platform_spec["safe_cta_tip"],
                    }
        except Exception:
            pass  # Gracefully fall back to deterministic B2B rule intelligence

    # 2. Match built-in B2B Auto-Reply Rules
    matched_rule = match_auto_reply_rule(db, platform, last_inbound)
    if matched_rule:
        draft = matched_rule["reply_template"]
        source = f"rule:{matched_rule['rule_name']}"
    else:
        ecoms = json.loads(conversation.get("ecom_platforms_json") or "[]")
        ecom_str = "、".join(ecoms) if ecoms else "多平台电商店铺"
        draft = (
            f"您好！我们专注服务{ecom_str}商家的数电票聚合开具与售后自动红冲，"
            "支持多店铺订单自动汇聚、主流ERP对接和批量回传，帮财务把每月数天开票压缩到几分钟。"
            "方便了解下您目前有几家店铺、月开票大概多少张吗？可以按贵司规模安排专属演示。"
        )
        source = "builtin_b2b_advisor"

    comp = check_compliance(
        draft,
        platform=platform,
        scene="dm",
        custom_banned_words=settings.get("custom_banned_words"),
    )
    return {
        "source": source,
        "draft": comp["sanitized_text"] if not comp["passed"] else draft,
        "compliance": comp,
        "matched_rule": matched_rule,
        "safe_cta_tip": platform_spec["safe_cta_tip"],
    }


def ingest_inbound_dm(
    db: Database,
    platform: str,
    account_id: str,
    contact_id: str,
    contact_name: str,
    content: str,
    external_msg_id: Optional[str] = None,
    company_hint: str = "",
) -> Dict[str, Any]:
    """Ingest an incoming DM from Playwright poller or Chrome Extension bridge with idempotent deduplication."""
    ext_id = external_msg_id or new_id("ext")
    ts = now_iso()

    with db.connect() as conn:
        # Deduplication guard (inspired by DMShoot unique index)
        existing_msg = conn.execute(
            "SELECT id, conversation_id FROM dm_messages WHERE external_msg_id = ?",
            (ext_id,),
        ).fetchone()
        if existing_msg:
            return {"deduplicated": True, "conversation_id": existing_msg["conversation_id"], "message_id": existing_msg["id"]}

        conv = conn.execute(
            "SELECT * FROM dm_conversations WHERE platform = ? AND account_id = ? AND contact_id = ?",
            (platform, account_id, contact_id),
        ).fetchone()

        existing_ecoms = json.loads(conv["ecom_platforms_json"]) if conv else []
        lead = analyze_b2b_lead(content, existing_platforms=existing_ecoms)

        if conv:
            conv_id = conv["id"]
            new_score = max(int(conv["intent_score"]), int(lead["intent_score"]))
            old_tags = json.loads(conv["tags_json"] or "[]")
            merged_tags = list(dict.fromkeys(old_tags + lead["tags"]))[:6]
            vol = lead["monthly_invoice_est"] or conv["monthly_invoice_est"]
            stage = conv["crm_stage"]
            if stage == "new" and new_score >= 80:
                stage = "high_intent"
            conn.execute(
                """
                UPDATE dm_conversations
                SET contact_name = ?, ecom_platforms_json = ?, monthly_invoice_est = ?,
                    intent_score = ?, crm_stage = ?, tags_json = ?,
                    unread_count = unread_count + 1, last_message_preview = ?, last_message_at = ?
                WHERE id = ?
                """,
                (
                    contact_name or conv["contact_name"],
                    json.dumps(lead["ecom_platforms"], ensure_ascii=False),
                    vol,
                    new_score,
                    stage,
                    json.dumps(merged_tags, ensure_ascii=False),
                    content[:120],
                    ts,
                    conv_id,
                ),
            )
        else:
            conv_id = new_id("conv")
            avatar = (contact_name or "客")[0]
            conn.execute(
                """
                INSERT INTO dm_conversations(
                    id, platform, account_id, contact_id, contact_name, contact_avatar, company_hint,
                    ecom_platforms_json, monthly_invoice_est, intent_score, crm_stage, tags_json,
                    unread_count, auto_reply_enabled, last_message_preview, last_message_at, notes, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?, '', ?)
                """,
                (
                    conv_id, platform, account_id, contact_id, contact_name, avatar, company_hint,
                    json.dumps(lead["ecom_platforms"], ensure_ascii=False),
                    lead["monthly_invoice_est"],
                    lead["intent_score"],
                    lead["suggested_stage"],
                    json.dumps(lead["tags"], ensure_ascii=False),
                    content[:120],
                    ts,
                    ts,
                ),
            )

        msg_id = new_id("msg")
        conn.execute(
            """
            INSERT INTO dm_messages(
                id, conversation_id, external_msg_id, direction, sender_name, content,
                msg_type, is_auto_reply, compliance_checked, compliance_warnings_json, delivery_status, created_at
            ) VALUES (?, ?, ?, 'inbound', ?, ?, 'text', 0, 1, '[]', 'received', ?)
            """,
            (msg_id, conv_id, ext_id, contact_name, content, ts),
        )

    if lead["intent_score"] >= 80:
        db.log_audit(
            category="dm",
            severity="info",
            account_id=account_id,
            platform=platform,
            title=f"新入高意向 B2B 私信线索（{lead['intent_score']}分）",
            detail=f"用户「{contact_name}」在 {PLATFORMS.get(platform, {}).get('name', platform)} 咨询：{content[:80]}",
        )

    return {
        "deduplicated": False,
        "conversation_id": conv_id,
        "message_id": msg_id,
        "lead_analysis": lead,
    }


async def send_safe_dm_reply(
    db: Database,
    conversation_id: str,
    content: str,
    is_auto_reply: bool = False,
    force_sanitize: bool = False,
) -> Dict[str, Any]:
    """Send an outbound DM through compliance guard, token bucket rate limiter, daily quota, and account mutex lock."""
    settings = db.get_settings()

    with db.connect() as conn:
        conv = conn.execute("SELECT * FROM dm_conversations WHERE id = ?", (conversation_id,)).fetchone()
        if not conv:
            raise ValueError("会话不存在")
        acc = conn.execute("SELECT * FROM accounts WHERE id = ?", (conv["account_id"],)).fetchone()
        if not acc:
            raise ValueError("关联矩阵账号不存在")
        conv_dict = dict(conv)
        acc_dict = dict(acc)

    platform = conv_dict["platform"]
    if acc_dict["status"] == "circuit_broken":
        return {
            "ok": False,
            "blocked_reason": "circuit_broken",
            "message": f"账号「{acc_dict['name']}」已触发防封熔断暂停，请先在账号中心解除风控后再发私信。",
        }

    # 1. Pre-send Anti-Ban Compliance Check
    comp = check_compliance(
        content,
        platform=platform,
        scene="dm",
        custom_banned_words=settings.get("custom_banned_words"),
    )
    final_text = content
    if not comp["passed"]:
        if force_sanitize:
            final_text = comp["sanitized_text"]
        elif settings.get("block_high_risk_dm", True):
            db.log_audit(
                category="antiban",
                severity="warn",
                account_id=acc_dict["id"],
                platform=platform,
                title="私信高危防封拦截生效",
                detail=f"拦截发往「{conv_dict['contact_name']}」的高危私信，命中 {comp['critical_count']} 条红线规则（如站外微信号/手机号/涉税敏感词）。",
            )
            return {
                "ok": False,
                "blocked_reason": "compliance_blocked",
                "compliance": comp,
                "message": "私信内容命中平台高危防封红线（如微信号/手机号/涉税敏感词），已自动拦截。可使用「一键合规改写」后发送。",
            }

    # 2. Daily DM Quota Guard
    if int(acc_dict["daily_dm_used"]) >= int(acc_dict["daily_dm_limit"]):
        return {
            "ok": False,
            "blocked_reason": "daily_quota_exceeded",
            "message": f"账号「{acc_dict['name']}」今日私信发送已达防封上限（{acc_dict['daily_dm_limit']}条），请切换其他矩阵号或明日再发。",
        }

    # 3. Token Bucket Rate Limiter (DMShoot pattern)
    limiter = rate_limiter_registry.get(
        f"dm:{acc_dict['id']}",
        rate_per_min=float(settings.get("dm_token_rate_per_min", 4.0)),
        burst=int(settings.get("dm_token_burst", 6)),
    )
    if not limiter.acquire():
        return {
            "ok": False,
            "blocked_reason": "rate_limited",
            "rate_stats": limiter.stats(),
            "message": "触发单账号私信令牌桶限流保护，请间隔几秒后再发送以防平台判定为机器人群发。",
        }

    # 4. Per-Account Mutex Lock + Adapter Dispatch
    delay_sec = random.randint(
        int(settings.get("dm_reply_delay_min_sec", 4)),
        int(settings.get("dm_reply_delay_max_sec", 12)),
    )
    lock = mutex_manager.get_lock(acc_dict["id"])
    async with lock:
        adapter = get_adapter(platform)
        exec_mode = settings.get("execution_mode", "dry_run")
        dispatch = await adapter.send_dm(
            account=acc_dict,
            contact_id=conv_dict["contact_id"],
            contact_name=conv_dict["contact_name"],
            content=final_text,
            execution_mode=exec_mode,
        )

    ts = now_iso()
    msg_id = new_id("msg")
    delivery_status = "sent" if dispatch["ok"] else "failed"

    with db.connect() as conn:
        conn.execute(
            """
            INSERT INTO dm_messages(
                id, conversation_id, external_msg_id, direction, sender_name, content,
                msg_type, is_auto_reply, compliance_checked, compliance_warnings_json, delivery_status, created_at
            ) VALUES (?, ?, ?, 'outbound', ?, ?, 'text', ?, 1, ?, ?, ?)
            """,
            (
                msg_id,
                conversation_id,
                new_id("out"),
                acc_dict["name"],
                final_text,
                1 if is_auto_reply else 0,
                json.dumps(comp["hits"], ensure_ascii=False),
                delivery_status,
                ts,
            ),
        )
        conn.execute(
            """
            UPDATE dm_conversations
            SET unread_count = 0, last_message_preview = ?, last_message_at = ?
            WHERE id = ?
            """,
            (final_text[:120], ts, conversation_id),
        )
        if dispatch["ok"]:
            conn.execute(
                "UPDATE accounts SET daily_dm_used = daily_dm_used + 1, last_active_at = ? WHERE id = ?",
                (ts, acc_dict["id"]),
            )

    return {
        "ok": dispatch["ok"],
        "message_id": msg_id,
        "content": final_text,
        "delivery_status": delivery_status,
        "humanized_delay_plan_sec": delay_sec,
        "compliance": comp,
        "rate_stats": limiter.stats(),
        "dispatch_detail": dispatch.get("detail", ""),
    }
