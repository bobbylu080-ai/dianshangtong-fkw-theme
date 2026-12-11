"""Matrix Publishing Orchestrator with 7-layer anti-ban preflight checks and execution tracing."""

from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from backend.adapters.base import PublishPayload
from backend.adapters.platforms import get_adapter
from backend.config import PLATFORMS
from backend.database import Database, new_id, now_iso
from backend.engine.antiban import (
    adapt_content_for_account,
    build_staggered_schedule,
    compute_matrix_similarity,
    detect_proxy_conflicts,
    mutex_manager,
    perturb_media_file,
)
from backend.engine.compliance import check_compliance


def preview_matrix_adaptation(
    db: Database,
    title: str,
    body: str,
    tags: List[str],
    content_type: str,
    account_ids: List[str],
) -> Dict[str, Any]:
    """Generate per-account adapted variants, compliance scores, staggered times, and similarity matrix."""
    settings = db.get_settings()
    with db.connect() as conn:
        all_accounts = [dict(r) for r in conn.execute("SELECT * FROM accounts").fetchall()]

    account_map = {a["id"]: a for a in all_accounts}
    selected = [account_map[aid] for aid in account_ids if aid in account_map]
    proxy_conflicts = detect_proxy_conflicts(all_accounts)
    conflict_account_ids = {aid for c in proxy_conflicts if c["type"] == "ip_conflict" for aid in c["account_ids"]}

    schedule = build_staggered_schedule(
        count=len(selected),
        min_gap_minutes=int(settings.get("stagger_min_minutes", 18)),
        max_gap_minutes=int(settings.get("stagger_max_minutes", 42)),
        avoid_night_hours=bool(settings.get("avoid_night_hours", True)),
    )

    variants: List[Dict[str, Any]] = []
    for idx, acc in enumerate(selected):
        v = adapt_content_for_account(
            title=title,
            body=body,
            tags=tags,
            platform=acc["platform"],
            account=acc,
            variant_index=idx,
            content_type=content_type,
        )
        comp = check_compliance(
            f"{v['adapted_title']}\n{v['adapted_body']}",
            platform=acc["platform"],
            scene="publish",
            custom_banned_words=settings.get("custom_banned_words"),
        )
        v["compliance"] = comp
        v["scheduled_at"] = schedule[idx]
        v["has_ip_conflict"] = acc["id"] in conflict_account_ids
        v["quota_remaining"] = max(0, int(acc["daily_publish_limit"]) - int(acc["daily_publish_used"]))
        v["account_status"] = acc["status"]
        v["proxy_ip"] = acc.get("proxy_ip") or "本机直连"
        v["browser_mode"] = acc.get("browser_mode", "playwright_isolated")
        variants.append(v)

    sim_report = compute_matrix_similarity(
        variants,
        threshold=float(settings.get("similarity_warning_threshold", 0.72)),
    )
    for v in variants:
        v["max_similarity"] = sim_report["per_account_max"].get(v["account_id"], 0.0)

    return {
        "variants": variants,
        "similarity": sim_report,
        "proxy_conflicts": [c for c in proxy_conflicts if any(aid in account_ids for aid in c["account_ids"])],
    }


async def create_and_dispatch_batch(
    db: Database,
    title: str,
    body: str,
    tags: List[str],
    content_type: str,
    account_ids: List[str],
    media_paths: Optional[List[str]] = None,
    custom_variants: Optional[List[Dict[str, Any]]] = None,
    execute_immediately: bool = False,
    perturb_media: bool = True,
    draft_only: bool = False,
) -> Dict[str, Any]:
    """Create a staggered publish batch and optionally execute tasks immediately."""
    settings = db.get_settings()
    batch_id = new_id("batch")
    draft_id = new_id("draft")
    ts = now_iso()

    preview = preview_matrix_adaptation(db, title, body, tags, content_type, account_ids)
    variants = preview["variants"]

    # Merge any user-edited title/body overrides per account
    override_map = {v["account_id"]: v for v in (custom_variants or []) if "account_id" in v}

    # Persist master draft
    base_comp = check_compliance(f"{title}\n{body}", platform="douyin", scene="publish", custom_banned_words=settings.get("custom_banned_words"))
    with db.connect() as conn:
        conn.execute(
            """
            INSERT INTO content_drafts(
                id, title, body, content_type, tags_json, cover_path, media_paths_json,
                industry_template, compliance_score, compliance_report_json, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, '', ?, '', ?, ?, ?, ?)
            """,
            (
                draft_id, title, body, content_type,
                json.dumps(tags, ensure_ascii=False),
                json.dumps(media_paths or [], ensure_ascii=False),
                base_comp["score"],
                json.dumps(base_comp, ensure_ascii=False),
                ts, ts,
            ),
        )

    created_tasks: List[Dict[str, Any]] = []
    exec_mode = settings.get("execution_mode", "dry_run")

    for v in variants:
        acc_id = v["account_id"]
        ov = override_map.get(acc_id, {})
        final_title = ov.get("adapted_title", v["adapted_title"])
        final_body = ov.get("adapted_body", v["adapted_body"])
        final_tags = ov.get("adapted_tags", v["adapted_tags"])
        final_sched = ov.get("scheduled_at", v["scheduled_at"])

        comp = check_compliance(
            f"{final_title}\n{final_body}",
            platform=v["platform"],
            scene="publish",
            custom_banned_words=settings.get("custom_banned_words"),
        )

        task_id = new_id("task")
        traces: List[Dict[str, str]] = [
            {
                "step": "schedule",
                "status": "ok",
                "msg": f"错峰排期已生成：{final_sched} | 切入角度：{v['angle']} | 最大矩阵相似度 {int(v['max_similarity'] * 100)}%",
            }
        ]

        # Media MD5 perturbation per matrix account
        task_media: List[str] = []
        perturbed_flag = 0
        for mp in (media_paths or []):
            p = Path(mp)
            if p.exists() and perturb_media and settings.get("auto_perturb_media", True):
                res = perturb_media_file(p, acc_id)
                task_media.append(res["output_path"])
                perturbed_flag = 1
                traces.append(
                    {
                        "step": "media_md5",
                        "status": "ok",
                        "msg": f"防搬运去重完成 ({res['method']})：MD5 {res['original_md5'][:8]} → {res['new_md5'][:8]}",
                    }
                )
            elif p.exists():
                task_media.append(str(p))

        initial_status = "scheduled"
        err_msg = ""
        if v["account_status"] == "circuit_broken":
            initial_status = "blocked_risk"
            err_msg = "账号处于防封熔断暂停状态，任务已拦截。"
            traces.append({"step": "circuit_breaker", "status": "error", "msg": err_msg})
        elif v["quota_remaining"] <= 0:
            initial_status = "blocked_risk"
            err_msg = "该账号今日发文配额已耗尽，防止高频发文被限流。"
            traces.append({"step": "quota_guard", "status": "error", "msg": err_msg})
        elif not comp["passed"] and settings.get("block_high_risk_publish", True):
            initial_status = "blocked_risk"
            err_msg = f"命中 {comp['critical_count']} 项平台高危合规红线，已拦截发布（合规分 {comp['score']}）。"
            traces.append({"step": "compliance_guard", "status": "error", "msg": err_msg})
        else:
            traces.append({"step": "compliance_guard", "status": "ok", "msg": f"合规自检通过（{comp['score']}/100）"})

        if v["has_ip_conflict"]:
            traces.append(
                {
                    "step": "proxy_warn",
                    "status": "warn",
                    "msg": f"防封警告：当前账号代理 IP ({v['proxy_ip']}) 与同平台其他矩阵号重复，建议发布前更换独立IP。",
                }
            )

        with db.connect() as conn:
            conn.execute(
                """
                INSERT INTO publish_tasks(
                    id, draft_id, batch_id, account_id, platform, content_type,
                    adapted_title, adapted_body, adapted_tags_json, media_paths_json,
                    media_perturbed, similarity_score, compliance_passed, scheduled_at,
                    started_at, finished_at, status, execution_mode, remote_post_url,
                    error_message, trace_logs_json, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', ?, ?, '', ?, ?, ?)
                """,
                (
                    task_id, draft_id, batch_id, acc_id, v["platform"], v["content_type"],
                    final_title, final_body, json.dumps(final_tags, ensure_ascii=False),
                    json.dumps(task_media, ensure_ascii=False),
                    perturbed_flag, v["max_similarity"], 1 if comp["passed"] else 0,
                    final_sched, initial_status, exec_mode, err_msg,
                    json.dumps(traces, ensure_ascii=False), ts,
                ),
            )

        if execute_immediately and initial_status == "scheduled":
            task_out = await execute_publish_task(db, task_id, draft_only=draft_only)
        else:
            with db.connect() as conn:
                task_out = dict(conn.execute("SELECT * FROM publish_tasks WHERE id = ?", (task_id,)).fetchone())
        created_tasks.append(task_out)

    db.log_audit(
        category="publish",
        severity="info",
        title=f"创建矩阵发布批次 {batch_id}（{len(created_tasks)} 个账号）",
        detail=f"模式: {'立即执行' if execute_immediately else '防封错峰定时'} | 内容类型: {content_type} | 最大文案相似度: {int(preview['similarity']['max_similarity'] * 100)}%",
    )

    return {
        "batch_id": batch_id,
        "draft_id": draft_id,
        "similarity": preview["similarity"],
        "tasks": created_tasks,
    }


async def execute_publish_task(db: Database, task_id: str, draft_only: bool = False) -> Dict[str, Any]:
    """Execute a single publish task under per-account mutex lock with full trace logging."""
    settings = db.get_settings()
    with db.connect() as conn:
        row = conn.execute("SELECT * FROM publish_tasks WHERE id = ?", (task_id,)).fetchone()
        if not row:
            raise ValueError("任务不存在")
        task = dict(row)
        acc_row = conn.execute("SELECT * FROM accounts WHERE id = ?", (task["account_id"],)).fetchone()
        if not acc_row:
            raise ValueError("关联账号不存在")
        account = dict(acc_row)

    traces = json.loads(task["trace_logs_json"] or "[]")
    if task["status"] == "blocked_risk":
        return task

    if account["status"] == "circuit_broken":
        err = "账号已熔断，无法执行发布"
        traces.append({"step": "circuit_breaker", "status": "error", "msg": err})
        with db.connect() as conn:
            conn.execute(
                "UPDATE publish_tasks SET status = 'blocked_risk', error_message = ?, trace_logs_json = ? WHERE id = ?",
                (err, json.dumps(traces, ensure_ascii=False), task_id),
            )
            return dict(conn.execute("SELECT * FROM publish_tasks WHERE id = ?", (task_id,)).fetchone())

    lock = mutex_manager.get_lock(account["id"])
    started = now_iso()
    traces.append({"step": "mutex_lock", "status": "ok", "msg": f"获取单账号互斥锁成功 ({account['id']})，保证单账号串行无并发冲突"})

    with db.connect() as conn:
        conn.execute(
            "UPDATE publish_tasks SET status = 'running', started_at = ?, trace_logs_json = ? WHERE id = ?",
            (started, json.dumps(traces, ensure_ascii=False), task_id),
        )

    async with lock:
        adapter = get_adapter(task["platform"])
        payload = PublishPayload(
            task_id=task_id,
            content_type=task["content_type"],
            title=task["adapted_title"],
            body=task["adapted_body"],
            tags=json.loads(task["adapted_tags_json"] or "[]"),
            media_paths=json.loads(task["media_paths_json"] or "[]"),
            draft_only=draft_only,
        )
        exec_mode = settings.get("execution_mode", "dry_run")
        result = await adapter.publish(account, payload, execution_mode=exec_mode)

    traces.extend(result.trace_logs)
    finished = now_iso()
    final_status = "published" if result.success else "failed"

    with db.connect() as conn:
        conn.execute(
            """
            UPDATE publish_tasks
            SET status = ?, execution_mode = ?, finished_at = ?, remote_post_url = ?,
                error_message = ?, trace_logs_json = ?
            WHERE id = ?
            """,
            (
                final_status,
                exec_mode,
                finished,
                result.remote_post_url,
                result.error_message,
                json.dumps(traces, ensure_ascii=False),
                task_id,
            ),
        )
        if result.success:
            conn.execute(
                "UPDATE accounts SET daily_publish_used = daily_publish_used + 1, last_active_at = ? WHERE id = ?",
                (finished, account["id"]),
            )
        else:
            new_risks = int(account["risk_events_count"]) + 1
            threshold = int(settings.get("circuit_breaker_risk_limit", 3))
            new_status = "circuit_broken" if new_risks >= threshold else account["status"]
            new_health = max(20, int(account["health_score"]) - 12)
            conn.execute(
                "UPDATE accounts SET risk_events_count = ?, health_score = ?, status = ? WHERE id = ?",
                (new_risks, new_health, new_status, account["id"]),
            )
            if new_status == "circuit_broken":
                db.log_audit(
                    category="antiban",
                    severity="critical",
                    account_id=account["id"],
                    platform=account["platform"],
                    title=f"触发防封熔断：{account['name']}",
                    detail=f"连续异常达到阈值 ({new_risks}/{threshold})，系统已自动暂停该账号后续发布与私信任务。",
                )

        updated = dict(conn.execute("SELECT * FROM publish_tasks WHERE id = ?", (task_id,)).fetchone())

    return updated
