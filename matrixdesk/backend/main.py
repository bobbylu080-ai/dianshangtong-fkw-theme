"""FastAPI application for MatrixDesk (矩翼通) — Self-Media Matrix Publishing & DM Workbench."""

from __future__ import annotations

import json
import random
import shutil
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from backend.config import (
    B2B_CONTENT_TEMPLATES,
    FRONTEND_DIST_DIR,
    PLATFORM_ORDER,
    PLATFORMS,
    PROFILES_DIR,
    UPLOADS_DIR,
)
from backend.database import Database, new_id, now_iso
from backend.engine.antiban import (
    detect_proxy_conflicts,
    extract_proxy_host,
    generate_fingerprint,
    perturb_media_file,
    rate_limiter_registry,
)
from backend.engine.compliance import check_compliance
from backend.engine.dm_hub import (
    generate_smart_reply_draft,
    ingest_inbound_dm,
    send_safe_dm_reply,
)
from backend.engine.publisher import (
    create_and_dispatch_batch,
    execute_publish_task,
    preview_matrix_adaptation,
)

app = FastAPI(
    title="MatrixDesk (矩翼通) API",
    description="面向 B2B 电商聚合开票 SaaS 的六平台矩阵防封发布与聚合私信工作台",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

db = Database()


# ---------------------------------------------------------------------------
# Request Schemas
# ---------------------------------------------------------------------------
class AccountCreate(BaseModel):
    platform: str
    name: str
    handle: str = ""
    matrix_role: str = "官方主号"
    proxy_url: str = ""
    browser_mode: str = "playwright_isolated"  # playwright_isolated | cdp_fingerprint | extension_bridge
    cdp_endpoint: str = ""
    daily_publish_limit: Optional[int] = None
    daily_dm_limit: Optional[int] = None
    notes: str = ""


class AccountUpdate(BaseModel):
    name: Optional[str] = None
    handle: Optional[str] = None
    matrix_role: Optional[str] = None
    status: Optional[str] = None
    proxy_url: Optional[str] = None
    browser_mode: Optional[str] = None
    cdp_endpoint: Optional[str] = None
    cookie_status: Optional[str] = None
    daily_publish_limit: Optional[int] = None
    daily_dm_limit: Optional[int] = None
    notes: Optional[str] = None


class CookieImportPayload(BaseModel):
    cookies_json: str
    source: str = "manual_or_extension"


class ComplianceCheckPayload(BaseModel):
    text: str
    platform: str = "douyin"
    scene: str = "publish"


class AdaptPreviewPayload(BaseModel):
    title: str
    body: str
    tags: List[str] = Field(default_factory=list)
    content_type: str = "article"
    account_ids: List[str]


class PublishBatchPayload(BaseModel):
    title: str
    body: str
    tags: List[str] = Field(default_factory=list)
    content_type: str = "article"
    account_ids: List[str]
    media_paths: List[str] = Field(default_factory=list)
    custom_variants: List[Dict[str, Any]] = Field(default_factory=list)
    execute_immediately: bool = False
    perturb_media: bool = True
    draft_only: bool = False


class DmReplyPayload(BaseModel):
    content: str
    is_auto_reply: bool = False
    force_sanitize: bool = False


class DmConversationUpdate(BaseModel):
    crm_stage: Optional[str] = None
    company_hint: Optional[str] = None
    monthly_invoice_est: Optional[str] = None
    auto_reply_enabled: Optional[bool] = None
    tags: Optional[List[str]] = None
    notes: Optional[str] = None


class DmIngestPayload(BaseModel):
    platform: str
    account_id: str
    contact_id: str
    contact_name: str
    content: str
    external_msg_id: Optional[str] = None
    company_hint: str = ""


class AutoReplyRulePayload(BaseModel):
    name: str
    platforms: List[str] = Field(default_factory=lambda: list(PLATFORM_ORDER))
    trigger_keywords: List[str]
    intent_category: str = "通用咨询"
    reply_template: str
    safe_cta_hint: str = ""
    delay_min_sec: int = 4
    delay_max_sec: int = 10
    priority: int = 50
    enabled: bool = True


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _serialize_account(row: Dict[str, Any]) -> Dict[str, Any]:
    out = dict(row)
    try:
        out["fingerprint"] = json.loads(out.get("fingerprint_json") or "{}")
    except Exception:
        out["fingerprint"] = {}
    out["platform_info"] = PLATFORMS.get(out["platform"], {})
    out["dm_rate_stats"] = rate_limiter_registry.get(f"dm:{out['id']}").stats()
    return out


def _serialize_task(row: Dict[str, Any], account_map: Dict[str, Dict[str, Any]]) -> Dict[str, Any]:
    out = dict(row)
    out["adapted_tags"] = json.loads(out.get("adapted_tags_json") or "[]")
    out["media_paths"] = json.loads(out.get("media_paths_json") or "[]")
    out["trace_logs"] = json.loads(out.get("trace_logs_json") or "[]")
    acc = account_map.get(out["account_id"], {})
    out["account_name"] = acc.get("name", out["account_id"])
    out["matrix_role"] = acc.get("matrix_role", "")
    out["platform_name"] = PLATFORMS.get(out["platform"], {}).get("name", out["platform"])
    return out


def _serialize_conversation(row: Dict[str, Any], account_map: Dict[str, Dict[str, Any]]) -> Dict[str, Any]:
    out = dict(row)
    out["ecom_platforms"] = json.loads(out.get("ecom_platforms_json") or "[]")
    out["tags"] = json.loads(out.get("tags_json") or "[]")
    out["auto_reply_enabled"] = bool(out.get("auto_reply_enabled"))
    acc = account_map.get(out["account_id"], {})
    out["account_name"] = acc.get("name", out["account_id"])
    out["platform_name"] = PLATFORMS.get(out["platform"], {}).get("name", out["platform"])
    return out


# ---------------------------------------------------------------------------
# Health, Metadata & Overview
# ---------------------------------------------------------------------------
@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    return {"status": "ok", "service": "MatrixDesk", "time": now_iso()}


@app.get("/api/platforms")
def list_platforms() -> Dict[str, Any]:
    return {
        "platforms": [PLATFORMS[pid] for pid in PLATFORM_ORDER],
        "templates": B2B_CONTENT_TEMPLATES,
    }


@app.get("/api/overview")
def get_overview() -> Dict[str, Any]:
    with db.connect() as conn:
        accounts = [dict(r) for r in conn.execute("SELECT * FROM accounts ORDER BY created_at DESC").fetchall()]
        tasks = [dict(r) for r in conn.execute("SELECT * FROM publish_tasks ORDER BY created_at DESC LIMIT 50").fetchall()]
        convs = [dict(r) for r in conn.execute("SELECT * FROM dm_conversations ORDER BY last_message_at DESC").fetchall()]
        logs = [dict(r) for r in conn.execute("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 12").fetchall()]

    conflicts = detect_proxy_conflicts(accounts)
    acc_map = {a["id"]: a for a in accounts}

    # Platform breakdown
    platform_matrix = []
    for pid in PLATFORM_ORDER:
        spec = PLATFORMS[pid]
        p_accs = [a for a in accounts if a["platform"] == pid]
        p_convs = [c for c in convs if c["platform"] == pid]
        p_tasks = [t for t in tasks if t["platform"] == pid]
        platform_matrix.append(
            {
                "platform": pid,
                "name": spec["name"],
                "short_name": spec["short_name"],
                "supported_types": spec["supported_types"],
                "risk_level": spec["risk_level"],
                "account_count": len(p_accs),
                "active_accounts": sum(1 for a in p_accs if a["status"] == "active"),
                "published_count": sum(1 for t in p_tasks if t["status"] == "published"),
                "scheduled_count": sum(1 for t in p_tasks if t["status"] == "scheduled"),
                "unread_dms": sum(int(c["unread_count"]) for c in p_convs),
                "high_intent_leads": sum(1 for c in p_convs if int(c["intent_score"]) >= 80),
                "avg_health": round(sum(int(a["health_score"]) for a in p_accs) / len(p_accs), 1) if p_accs else 0,
            }
        )

    avg_health = round(sum(int(a["health_score"]) for a in accounts) / len(accounts), 1) if accounts else 100.0
    return {
        "kpis": {
            "total_accounts": len(accounts),
            "active_accounts": sum(1 for a in accounts if a["status"] == "active"),
            "published_tasks": sum(1 for t in tasks if t["status"] == "published"),
            "scheduled_tasks": sum(1 for t in tasks if t["status"] == "scheduled"),
            "blocked_risk_tasks": sum(1 for t in tasks if t["status"] == "blocked_risk"),
            "unread_dms": sum(int(c["unread_count"]) for c in convs),
            "total_conversations": len(convs),
            "high_intent_leads": sum(1 for c in convs if int(c["intent_score"]) >= 80),
            "avg_health_score": avg_health,
            "risk_alerts_count": len(conflicts),
        },
        "platform_matrix": platform_matrix,
        "proxy_conflicts": conflicts,
        "recent_tasks": [_serialize_task(t, acc_map) for t in tasks[:8]],
        "recent_leads": [_serialize_conversation(c, acc_map) for c in convs[:6]],
        "recent_logs": logs,
        "settings": db.get_settings(),
    }


# ---------------------------------------------------------------------------
# Accounts & Anti-Ban Isolation Center
# ---------------------------------------------------------------------------
@app.get("/api/accounts")
def list_accounts(platform: Optional[str] = None) -> Dict[str, Any]:
    with db.connect() as conn:
        if platform and platform != "all":
            rows = conn.execute("SELECT * FROM accounts WHERE platform = ? ORDER BY created_at DESC", (platform,)).fetchall()
        else:
            rows = conn.execute("SELECT * FROM accounts ORDER BY created_at DESC").fetchall()
        all_rows = conn.execute("SELECT * FROM accounts").fetchall()

    accounts = [_serialize_account(dict(r)) for r in rows]
    conflicts = detect_proxy_conflicts([dict(r) for r in all_rows])
    return {"accounts": accounts, "proxy_conflicts": conflicts}


@app.post("/api/accounts")
def create_account(payload: AccountCreate) -> Dict[str, Any]:
    if payload.platform not in PLATFORMS:
        raise HTTPException(status_code=400, detail=f"不支持的平台: {payload.platform}")

    acc_id = new_id(f"acc_{payload.platform[:3]}")
    spec = PLATFORMS[payload.platform]
    proxy_ip = extract_proxy_host(payload.proxy_url)
    fp = generate_fingerprint(f"{acc_id}:{payload.name}")
    profile_dir = str(PROFILES_DIR / acc_id)
    Path(profile_dir).mkdir(parents=True, exist_ok=True)
    ts = now_iso()

    with db.connect() as conn:
        conn.execute(
            """
            INSERT INTO accounts(
                id, platform, name, handle, matrix_role, status, proxy_url, proxy_ip,
                browser_mode, cdp_endpoint, profile_dir, fingerprint_json, cookie_status,
                cookie_updated_at, daily_publish_limit, daily_publish_used, daily_dm_limit,
                daily_dm_used, health_score, risk_events_count, last_active_at, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, 'pending_qr', '', ?, 0, ?, 0, 95, 0, ?, ?, ?)
            """,
            (
                acc_id,
                payload.platform,
                payload.name.strip(),
                payload.handle.strip(),
                payload.matrix_role,
                payload.proxy_url.strip(),
                proxy_ip,
                payload.browser_mode,
                payload.cdp_endpoint.strip(),
                profile_dir,
                json.dumps(fp, ensure_ascii=False),
                payload.daily_publish_limit or spec["recommended_daily_publish"],
                payload.daily_dm_limit or spec["recommended_daily_dm"],
                ts,
                payload.notes.strip(),
                ts,
            ),
        )
        row = dict(conn.execute("SELECT * FROM accounts WHERE id = ?", (acc_id,)).fetchone())

    db.log_audit(
        category="account",
        severity="info",
        account_id=acc_id,
        platform=payload.platform,
        title=f"新增矩阵账号：{payload.name}",
        detail=f"隔离模式: {payload.browser_mode} | 独立指纹: {fp['webgl_seed']} | 代理IP: {proxy_ip or '未绑定'}",
    )
    return {"account": _serialize_account(row)}


@app.patch("/api/accounts/{account_id}")
def update_account(account_id: str, payload: AccountUpdate) -> Dict[str, Any]:
    with db.connect() as conn:
        row = conn.execute("SELECT * FROM accounts WHERE id = ?", (account_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="账号不存在")
        data = payload.model_dump(exclude_none=True)
        if "proxy_url" in data:
            data["proxy_ip"] = extract_proxy_host(data["proxy_url"])
        if data:
            set_clause = ", ".join(f"{k} = ?" for k in data.keys())
            conn.execute(f"UPDATE accounts SET {set_clause} WHERE id = ?", (*data.values(), account_id))
        updated = dict(conn.execute("SELECT * FROM accounts WHERE id = ?", (account_id,)).fetchone())

    return {"account": _serialize_account(updated)}


@app.delete("/api/accounts/{account_id}")
def delete_account(account_id: str) -> Dict[str, Any]:
    with db.connect() as conn:
        row = conn.execute("SELECT * FROM accounts WHERE id = ?", (account_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="账号不存在")
        conn.execute("DELETE FROM accounts WHERE id = ?", (account_id,))
    return {"deleted": True, "account_id": account_id}


@app.post("/api/accounts/{account_id}/refresh-fingerprint")
def refresh_fingerprint(account_id: str) -> Dict[str, Any]:
    with db.connect() as conn:
        row = conn.execute("SELECT * FROM accounts WHERE id = ?", (account_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="账号不存在")
        fp = generate_fingerprint(f"{account_id}:{now_iso()}:{random.randint(1000, 9999)}")
        conn.execute("UPDATE accounts SET fingerprint_json = ? WHERE id = ?", (json.dumps(fp, ensure_ascii=False), account_id))
        updated = dict(conn.execute("SELECT * FROM accounts WHERE id = ?", (account_id,)).fetchone())
    db.log_audit("antiban", f"重置独立浏览器指纹：{updated['name']}", f"新指纹特征: {fp['webgl_seed']} ({fp['viewport']})", account_id=account_id, platform=updated["platform"])
    return {"account": _serialize_account(updated)}


@app.post("/api/accounts/{account_id}/import-cookies")
def import_cookies(account_id: str, payload: CookieImportPayload) -> Dict[str, Any]:
    with db.connect() as conn:
        row = conn.execute("SELECT * FROM accounts WHERE id = ?", (account_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="账号不存在")
        acc = dict(row)
        try:
            parsed = json.loads(payload.cookies_json)
            if not isinstance(parsed, (list, dict)):
                raise ValueError("Cookie JSON 需为数组或 storage_state 对象")
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Cookie JSON 格式无效：{exc}")

        profile_dir = Path(acc["profile_dir"] or (PROFILES_DIR / account_id))
        profile_dir.mkdir(parents=True, exist_ok=True)
        cookie_file = profile_dir / "storage_state.json"
        cookie_file.write_text(json.dumps(parsed, ensure_ascii=False, indent=2), encoding="utf-8")

        ts = now_iso()
        conn.execute(
            "UPDATE accounts SET cookie_status = 'valid', cookie_updated_at = ?, status = 'active', last_active_at = ? WHERE id = ?",
            (ts, ts, account_id),
        )
        updated = dict(conn.execute("SELECT * FROM accounts WHERE id = ?", (account_id,)).fetchone())

    db.log_audit("account", f"更新账号登录态 Cookie：{updated['name']}", f"来源: {payload.source} | 已写入隔离目录 {cookie_file.name}", account_id=account_id, platform=updated["platform"])
    return {"account": _serialize_account(updated), "storage_state_path": str(cookie_file)}


@app.post("/api/accounts/{account_id}/reset-health")
def reset_account_health(account_id: str) -> Dict[str, Any]:
    with db.connect() as conn:
        row = conn.execute("SELECT * FROM accounts WHERE id = ?", (account_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="账号不存在")
        conn.execute(
            "UPDATE accounts SET status = 'active', health_score = 95, risk_events_count = 0 WHERE id = ?",
            (account_id,),
        )
        updated = dict(conn.execute("SELECT * FROM accounts WHERE id = ?", (account_id,)).fetchone())
    db.log_audit("antiban", f"已解除熔断并恢复健康状态：{updated['name']}", "手动确认环境安全后重置风控计数", account_id=account_id, platform=updated["platform"])
    return {"account": _serialize_account(updated)}


# ---------------------------------------------------------------------------
# Compliance, Content Adaptation & Media MD5 Perturbation
# ---------------------------------------------------------------------------
@app.post("/api/compliance/check")
def api_check_compliance(payload: ComplianceCheckPayload) -> Dict[str, Any]:
    settings = db.get_settings()
    result = check_compliance(
        text=payload.text,
        platform=payload.platform,
        scene=payload.scene,
        custom_banned_words=settings.get("custom_banned_words"),
    )
    result["safe_cta_tip"] = PLATFORMS.get(payload.platform, {}).get("safe_cta_tip", "")
    return result


@app.post("/api/content/adapt")
def api_adapt_content(payload: AdaptPreviewPayload) -> Dict[str, Any]:
    if not payload.account_ids:
        raise HTTPException(status_code=400, detail="请至少选择一个发布矩阵账号")
    return preview_matrix_adaptation(
        db=db,
        title=payload.title,
        body=payload.body,
        tags=payload.tags,
        content_type=payload.content_type,
        account_ids=payload.account_ids,
    )


@app.post("/api/media/upload")
async def upload_media(file: UploadFile = File(...)) -> Dict[str, Any]:
    safe_name = f"{new_id('med')}_{Path(file.filename or 'asset.bin').name}"
    target = UPLOADS_DIR / safe_name
    with target.open("wb") as out:
        shutil.copyfileobj(file.file, out)
    size_bytes = target.stat().st_size
    return {
        "filename": file.filename,
        "saved_path": str(target),
        "size_bytes": size_bytes,
    }


@app.post("/api/media/perturb")
def api_perturb_media(file_path: str = Query(...), account_id: str = Query("acc_demo")) -> Dict[str, Any]:
    p = Path(file_path)
    if not p.exists():
        raise HTTPException(status_code=404, detail="媒体文件不存在")
    return perturb_media_file(p, account_id)


# ---------------------------------------------------------------------------
# Publishing Tasks & Queue
# ---------------------------------------------------------------------------
@app.post("/api/publish/batch")
async def api_publish_batch(payload: PublishBatchPayload) -> Dict[str, Any]:
    if not payload.account_ids:
        raise HTTPException(status_code=400, detail="请选择至少一个目标矩阵账号")
    if not payload.title.strip() or not payload.body.strip():
        raise HTTPException(status_code=400, detail="标题与正文不能为空")
    res = await create_and_dispatch_batch(
        db=db,
        title=payload.title,
        body=payload.body,
        tags=payload.tags,
        content_type=payload.content_type,
        account_ids=payload.account_ids,
        media_paths=payload.media_paths,
        custom_variants=payload.custom_variants,
        execute_immediately=payload.execute_immediately,
        perturb_media=payload.perturb_media,
        draft_only=payload.draft_only,
    )
    with db.connect() as conn:
        acc_map = {r["id"]: dict(r) for r in conn.execute("SELECT * FROM accounts").fetchall()}
    res["tasks"] = [_serialize_task(t, acc_map) for t in res["tasks"]]
    return res


@app.get("/api/tasks")
def list_tasks(status: Optional[str] = None, platform: Optional[str] = None) -> Dict[str, Any]:
    clauses = []
    params: List[Any] = []
    if status and status != "all":
        clauses.append("status = ?")
        params.append(status)
    if platform and platform != "all":
        clauses.append("platform = ?")
        params.append(platform)
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    with db.connect() as conn:
        rows = conn.execute(f"SELECT * FROM publish_tasks {where} ORDER BY created_at DESC LIMIT 100", params).fetchall()
        acc_map = {r["id"]: dict(r) for r in conn.execute("SELECT * FROM accounts").fetchall()}

    return {"tasks": [_serialize_task(dict(r), acc_map) for r in rows]}


@app.post("/api/tasks/{task_id}/execute")
async def api_execute_task(task_id: str, draft_only: bool = False) -> Dict[str, Any]:
    try:
        task = await execute_publish_task(db, task_id, draft_only=draft_only)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    with db.connect() as conn:
        acc_map = {r["id"]: dict(r) for r in conn.execute("SELECT * FROM accounts").fetchall()}
    return {"task": _serialize_task(task, acc_map)}


@app.post("/api/tasks/{task_id}/cancel")
def cancel_task(task_id: str) -> Dict[str, Any]:
    with db.connect() as conn:
        row = conn.execute("SELECT * FROM publish_tasks WHERE id = ?", (task_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="任务不存在")
        conn.execute("UPDATE publish_tasks SET status = 'cancelled' WHERE id = ?", (task_id,))
        updated = dict(conn.execute("SELECT * FROM publish_tasks WHERE id = ?", (task_id,)).fetchone())
        acc_map = {r["id"]: dict(r) for r in conn.execute("SELECT * FROM accounts").fetchall()}
    return {"task": _serialize_task(updated, acc_map)}


# ---------------------------------------------------------------------------
# Aggregated Private Message (DM) Hub & B2B CRM
# ---------------------------------------------------------------------------
@app.get("/api/dm/conversations")
def list_conversations(
    platform: Optional[str] = None,
    stage: Optional[str] = None,
    unread_only: bool = False,
    q: Optional[str] = None,
) -> Dict[str, Any]:
    clauses = []
    params: List[Any] = []
    if platform and platform != "all":
        clauses.append("platform = ?")
        params.append(platform)
    if stage and stage != "all":
        clauses.append("crm_stage = ?")
        params.append(stage)
    if unread_only:
        clauses.append("unread_count > 0")
    if q and q.strip():
        clauses.append("(contact_name LIKE ? OR company_hint LIKE ? OR last_message_preview LIKE ?)")
        like = f"%{q.strip()}%"
        params.extend([like, like, like])

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with db.connect() as conn:
        rows = conn.execute(
            f"SELECT * FROM dm_conversations {where} ORDER BY unread_count DESC, last_message_at DESC",
            params,
        ).fetchall()
        acc_map = {r["id"]: dict(r) for r in conn.execute("SELECT * FROM accounts").fetchall()}

    return {"conversations": [_serialize_conversation(dict(r), acc_map) for r in rows]}


@app.get("/api/dm/conversations/{conv_id}")
def get_conversation_detail(conv_id: str, mark_read: bool = True) -> Dict[str, Any]:
    with db.connect() as conn:
        row = conn.execute("SELECT * FROM dm_conversations WHERE id = ?", (conv_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="会话不存在")
        if mark_read and int(row["unread_count"]) > 0:
            conn.execute("UPDATE dm_conversations SET unread_count = 0 WHERE id = ?", (conv_id,))
            row = conn.execute("SELECT * FROM dm_conversations WHERE id = ?", (conv_id,)).fetchone()
        msgs = [
            {
                **dict(m),
                "is_auto_reply": bool(m["is_auto_reply"]),
                "compliance_warnings": json.loads(m["compliance_warnings_json"] or "[]"),
            }
            for m in conn.execute(
                "SELECT * FROM dm_messages WHERE conversation_id = ? ORDER BY created_at ASC",
                (conv_id,),
            ).fetchall()
        ]
        acc_map = {r["id"]: dict(r) for r in conn.execute("SELECT * FROM accounts").fetchall()}

    conv = _serialize_conversation(dict(row), acc_map)
    acc = acc_map.get(conv["account_id"], {})
    conv["account_dm_quota"] = {
        "used": acc.get("daily_dm_used", 0),
        "limit": acc.get("daily_dm_limit", 40),
        "rate_stats": rate_limiter_registry.get(f"dm:{conv['account_id']}").stats(),
    }
    conv["platform_safe_cta_tip"] = PLATFORMS.get(conv["platform"], {}).get("safe_cta_tip", "")
    return {"conversation": conv, "messages": msgs}


@app.patch("/api/dm/conversations/{conv_id}")
def update_conversation(conv_id: str, payload: DmConversationUpdate) -> Dict[str, Any]:
    with db.connect() as conn:
        row = conn.execute("SELECT * FROM dm_conversations WHERE id = ?", (conv_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="会话不存在")
        updates: Dict[str, Any] = {}
        if payload.crm_stage is not None:
            updates["crm_stage"] = payload.crm_stage
        if payload.company_hint is not None:
            updates["company_hint"] = payload.company_hint
        if payload.monthly_invoice_est is not None:
            updates["monthly_invoice_est"] = payload.monthly_invoice_est
        if payload.auto_reply_enabled is not None:
            updates["auto_reply_enabled"] = 1 if payload.auto_reply_enabled else 0
        if payload.tags is not None:
            updates["tags_json"] = json.dumps(payload.tags, ensure_ascii=False)
        if payload.notes is not None:
            updates["notes"] = payload.notes
        if updates:
            clause = ", ".join(f"{k} = ?" for k in updates.keys())
            conn.execute(f"UPDATE dm_conversations SET {clause} WHERE id = ?", (*updates.values(), conv_id))
        updated = dict(conn.execute("SELECT * FROM dm_conversations WHERE id = ?", (conv_id,)).fetchone())
        acc_map = {r["id"]: dict(r) for r in conn.execute("SELECT * FROM accounts").fetchall()}
    return {"conversation": _serialize_conversation(updated, acc_map)}


@app.post("/api/dm/conversations/{conv_id}/reply")
async def api_reply_dm(conv_id: str, payload: DmReplyPayload) -> Dict[str, Any]:
    if not payload.content.strip():
        raise HTTPException(status_code=400, detail="私信回复内容不能为空")
    try:
        return await send_safe_dm_reply(
            db=db,
            conversation_id=conv_id,
            content=payload.content.strip(),
            is_auto_reply=payload.is_auto_reply,
            force_sanitize=payload.force_sanitize,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/dm/conversations/{conv_id}/suggest")
async def api_suggest_dm(conv_id: str) -> Dict[str, Any]:
    with db.connect() as conn:
        row = conn.execute("SELECT * FROM dm_conversations WHERE id = ?", (conv_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="会话不存在")
        msgs = [
            dict(m)
            for m in conn.execute(
                "SELECT * FROM dm_messages WHERE conversation_id = ? ORDER BY created_at ASC",
                (conv_id,),
            ).fetchall()
        ]
    return await generate_smart_reply_draft(db, dict(row), msgs)


@app.post("/api/dm/ingest")
def api_ingest_dm(payload: DmIngestPayload) -> Dict[str, Any]:
    """Webhook endpoint used by the Chrome/Edge Extension Bridge or Playwright poller to push live DMs."""
    if payload.platform not in PLATFORMS:
        raise HTTPException(status_code=400, detail=f"不支持的平台: {payload.platform}")
    return ingest_inbound_dm(
        db=db,
        platform=payload.platform,
        account_id=payload.account_id,
        contact_id=payload.contact_id,
        contact_name=payload.contact_name,
        content=payload.content,
        external_msg_id=payload.external_msg_id,
        company_hint=payload.company_hint,
    )


@app.post("/api/dm/sync")
def api_sync_dms() -> Dict[str, Any]:
    """Trigger unified multi-platform DM sync (in dry_run mode, ingests a realistic B2B inquiry sample for testing)."""
    sample_pool = [
        (
            "douyin", "acc_dy_ip1", "u_dy_new_01", "周老板·佛山灯具天猫抖店", "佛山亮诚照明电商",
            "林姐，我们天猫+抖店+拼多多一共6个店，每月大促要开五千多张数电票，聚水潭ERP能直接连你们系统自动开票吗？报价发我看看",
        ),
        (
            "xiaohongshu", "acc_xhs_pro", "u_xhs_new_02", "小鹿电商财务", "上海轻食食品品牌",
            "请问小红书小店和视频号小店的订单能一起聚合开票吗？最怕客户申请完发票又退款忘了红冲",
        ),
        (
            "sohu", "acc_sohu_brand", "u_sohu_new_03", "华东母婴供应链财务总监", "苏州安贝贸易有限公司",
            "在搜狐看到你们数电票聚合开票方案，我们4个主体公司对接旺店通，想预约一次产品演示和试用",
        ),
    ]
    with db.connect() as conn:
        existing_accounts = {r["id"] for r in conn.execute("SELECT id FROM accounts").fetchall()}
        existing_count = conn.execute("SELECT COUNT(*) AS c FROM dm_messages").fetchone()["c"]

    pick = sample_pool[existing_count % len(sample_pool)]
    platform, acc_id, contact_id, cname, comp_hint, text = pick
    if acc_id not in existing_accounts:
        with db.connect() as conn:
            any_acc = conn.execute("SELECT id, platform FROM accounts LIMIT 1").fetchone()
            if not any_acc:
                return {"synced": 0, "message": "暂无可同步账号"}
            acc_id, platform = any_acc["id"], any_acc["platform"]

    res = ingest_inbound_dm(
        db=db,
        platform=platform,
        account_id=acc_id,
        contact_id=f"{contact_id}_{existing_count}",
        contact_name=cname,
        content=text,
        company_hint=comp_hint,
    )
    return {"synced": 1, "ingested": res, "message": f"已同步来自 {PLATFORMS[platform]['name']} 的最新 B2B 客户私信"}


# ---------------------------------------------------------------------------
# Auto-Reply Rules, Settings & Audit Logs
# ---------------------------------------------------------------------------
@app.get("/api/rules/auto-reply")
def list_auto_reply_rules() -> Dict[str, Any]:
    with db.connect() as conn:
        rows = conn.execute("SELECT * FROM auto_reply_rules ORDER BY priority DESC, created_at DESC").fetchall()
    rules = []
    for r in rows:
        d = dict(r)
        d["platforms"] = json.loads(d.get("platforms_json") or "[]")
        d["trigger_keywords"] = json.loads(d.get("trigger_keywords_json") or "[]")
        d["enabled"] = bool(d.get("enabled"))
        rules.append(d)
    return {"rules": rules}


@app.post("/api/rules/auto-reply")
def create_auto_reply_rule(payload: AutoReplyRulePayload) -> Dict[str, Any]:
    rid = new_id("rule")
    ts = now_iso()
    with db.connect() as conn:
        conn.execute(
            """
            INSERT INTO auto_reply_rules(
                id, name, platforms_json, trigger_keywords_json, intent_category,
                reply_template, safe_cta_hint, delay_min_sec, delay_max_sec, priority, enabled, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                rid,
                payload.name.strip(),
                json.dumps(payload.platforms, ensure_ascii=False),
                json.dumps(payload.trigger_keywords, ensure_ascii=False),
                payload.intent_category,
                payload.reply_template.strip(),
                payload.safe_cta_hint.strip(),
                payload.delay_min_sec,
                payload.delay_max_sec,
                payload.priority,
                1 if payload.enabled else 0,
                ts,
            ),
        )
    return {"rule_id": rid, "ok": True}


@app.delete("/api/rules/auto-reply/{rule_id}")
def delete_auto_reply_rule(rule_id: str) -> Dict[str, Any]:
    with db.connect() as conn:
        conn.execute("DELETE FROM auto_reply_rules WHERE id = ?", (rule_id,))
    return {"deleted": True, "rule_id": rule_id}


@app.get("/api/settings")
def api_get_settings() -> Dict[str, Any]:
    return {"settings": db.get_settings()}


@app.put("/api/settings")
def api_update_settings(updates: Dict[str, Any]) -> Dict[str, Any]:
    updated = db.update_settings(updates)
    db.log_audit("system", "更新防封策略与系统配置", f"执行模式: {updated.get('execution_mode')} | 错峰间隔: {updated.get('stagger_min_minutes')}-{updated.get('stagger_max_minutes')}分钟")
    return {"settings": updated}


@app.get("/api/audit-logs")
def api_list_audit_logs(limit: int = 30) -> Dict[str, Any]:
    with db.connect() as conn:
        rows = conn.execute("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?", (min(100, limit),)).fetchall()
    return {"logs": [dict(r) for r in rows]}


# ---------------------------------------------------------------------------
# Serve Built Frontend SPA (when available)
# ---------------------------------------------------------------------------
if (FRONTEND_DIST_DIR / "assets").exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST_DIR / "assets")), name="assets")


@app.get("/{full_path:path}")
def serve_spa(full_path: str):
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API endpoint not found")
    index_file = FRONTEND_DIST_DIR / "index.html"
    if index_file.exists():
        candidate = FRONTEND_DIST_DIR / full_path
        if full_path and candidate.exists() and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(index_file))
    return {"message": "MatrixDesk API running. Start frontend dev server or build frontend/dist."}
