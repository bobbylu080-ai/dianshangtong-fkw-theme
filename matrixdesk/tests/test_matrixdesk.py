"""Automated test suite for MatrixDesk (矩翼通) anti-ban, compliance, DM bus, and REST APIs."""

from __future__ import annotations

import json
import tempfile
from pathlib import Path

from fastapi.testclient import TestClient

from backend.engine.antiban import (
    TokenBucketRateLimiter,
    adapt_content_for_account,
    build_staggered_schedule,
    compute_matrix_similarity,
    detect_proxy_conflicts,
    perturb_media_file,
)
from backend.engine.compliance import check_compliance
from backend.engine.dm_hub import analyze_b2b_lead
from backend.main import app


def test_compliance_blocks_offsite_wechat_and_tax_redlines():
    risky = "老板加我微信 vx_invoice888 或者打 13800138000，我们支持代开发票还能帮您避税！"
    res = check_compliance(risky, platform="douyin", scene="dm")
    assert res["passed"] is False
    assert res["risk_level"] == "blocked"
    assert res["critical_count"] >= 3
    assert "13800138000" not in res["sanitized_text"]
    assert "代开发票" not in res["sanitized_text"]
    assert "避税" not in res["sanitized_text"]

    safe = "多平台电商企业可使用合规数电票聚合开具系统，对接聚水潭ERP自动同步签收与退货红冲。"
    res_safe = check_compliance(safe, platform="douyin", scene="publish")
    assert res_safe["passed"] is True
    assert res_safe["risk_level"] == "safe"
    assert res_safe["score"] == 100


def test_proxy_conflict_detector_flags_shared_ip():
    accounts = [
        {"id": "a1", "platform": "xiaohongshu", "name": "小红书A", "proxy_ip": "121.40.77.52"},
        {"id": "a2", "platform": "xiaohongshu", "name": "小红书B", "proxy_ip": "121.40.77.52"},
        {"id": "a3", "platform": "douyin", "name": "抖音A", "proxy_ip": "103.118.42.11"},
    ]
    alerts = detect_proxy_conflicts(accounts)
    assert len(alerts) == 1
    assert alerts[0]["type"] == "ip_conflict"
    assert alerts[0]["platform"] == "xiaohongshu"
    assert set(alerts[0]["account_ids"]) == {"a1", "a2"}


def test_matrix_adaptation_and_similarity():
    title = "抖店淘宝拼多多多店铺财务月底手工开数电票太慢？聚合开票一键提效"
    body = "多平台电商企业大促后开票压力大，通过电商聚合开票系统打通ERP订单，签收自动开具数电票，退货自动提醒红冲。"
    tags = ["电商开票", "数电票", "抖店财务", "聚合开票SaaS", "电商ERP"]

    v1 = adapt_content_for_account(title, body, tags, "xiaohongshu", {"id": "a1", "name": "小红书1", "matrix_role": "行业测评号"}, 0, "image_text")
    v2 = adapt_content_for_account(title, body, tags, "gongzhonghao", {"id": "a2", "name": "公众号1", "matrix_role": "官方主号"}, 1, "article")
    v3 = adapt_content_for_account(title, body, tags, "sohu", {"id": "a3", "name": "搜狐号1", "matrix_role": "品牌背书号"}, 2, "article")

    assert len(v1["adapted_title"]) <= 20
    assert v1["adapted_title"] != v2["adapted_title"]
    assert v2["adapted_body"] != v3["adapted_body"]

    sim = compute_matrix_similarity([v1, v2, v3], threshold=0.95)
    assert len(sim["pairs"]) == 3
    assert 0.0 <= sim["max_similarity"] <= 1.0


def test_staggered_schedule_and_token_bucket():
    times = build_staggered_schedule(4, min_gap_minutes=15, max_gap_minutes=30, avoid_night_hours=False)
    assert len(times) == 4
    assert len(set(times)) == 4

    limiter = TokenBucketRateLimiter(rate_per_sec=0.01, burst=2)
    assert limiter.acquire() is True
    assert limiter.acquire() is True
    assert limiter.acquire() is False
    assert limiter.stats()["throttled"] == 1


def test_media_md5_perturbation_changes_hash():
    with tempfile.TemporaryDirectory() as td:
        mp4 = Path(td) / "demo.mp4"
        mp4.write_bytes(b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom" + b"0" * 128)
        res = perturb_media_file(mp4, "acc_test_01")
        assert res["hash_changed"] is True
        assert res["original_md5"] != res["new_md5"]
        assert Path(res["output_path"]).exists()
        Path(res["output_path"]).unlink(missing_ok=True)


def test_b2b_lead_intent_analysis():
    lead = analyze_b2b_lead("我们有5个抖店和2个拼多多，用的聚水潭ERP，每月大概开3000张数电票，请问报价怎么算？能试用吗？")
    assert lead["intent_score"] >= 85
    assert "抖店" in lead["ecom_platforms"]
    assert "拼多多" in lead["ecom_platforms"]
    assert "聚水潭" in lead["erps"]
    assert lead["suggested_stage"] == "high_intent"


def test_rest_api_end_to_end():
    client = TestClient(app)

    # 1. Health & Overview
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    ov = client.get("/api/overview").json()
    assert ov["kpis"]["total_accounts"] >= 8
    assert len(ov["platform_matrix"]) == 6
    assert ov["kpis"]["risk_alerts_count"] >= 1

    # 2. Compliance API
    comp = client.post(
        "/api/compliance/check",
        json={"text": "请加我微信13800138000领资料", "platform": "xiaohongshu", "scene": "dm"},
    ).json()
    assert comp["passed"] is False

    # 3. Matrix adaptation preview & batch immediate publish across 3 platforms
    adapt = client.post(
        "/api/content/adapt",
        json={
            "title": "多店铺电商数电票批量开具方案",
            "body": "支持抖店、淘宝、拼多多订单自动汇总开具数电票，退货自动提醒红冲。",
            "tags": ["电商开票", "数电票", "聚合开票"],
            "content_type": "article",
            "account_ids": ["acc_gzh_main", "acc_bjh_seo", "acc_sohu_brand"],
        },
    )
    assert adapt.status_code == 200
    assert len(adapt.json()["variants"]) == 3

    batch = client.post(
        "/api/publish/batch",
        json={
            "title": "多店铺电商数电票批量开具实战方案",
            "body": "支持抖店、淘宝、拼多多订单自动聚合开具数电票，签收自动触发、退货提醒红冲。",
            "tags": ["电商开票", "数电票", "聚合开票SaaS"],
            "content_type": "article",
            "account_ids": ["acc_gzh_main", "acc_bjh_seo", "acc_sohu_brand"],
            "execute_immediately": True,
            "perturb_media": True,
        },
    )
    assert batch.status_code == 200
    tasks = batch.json()["tasks"]
    assert len(tasks) == 3
    assert all(t["status"] == "published" for t in tasks)
    assert all(len(t["trace_logs"]) >= 4 for t in tasks)

    # 4. Risk-blocked publish test (tax redline must be intercepted!)
    blocked_batch = client.post(
        "/api/publish/batch",
        json={
            "title": "教你怎么代开发票避税",
            "body": "加我微信 13800138000 包过税务稽查",
            "tags": ["财税"],
            "content_type": "article",
            "account_ids": ["acc_douyin_missing", "acc_bjh_seo"],
            "execute_immediately": True,
        },
    )
    assert blocked_batch.status_code == 200
    assert blocked_batch.json()["tasks"][0]["status"] == "blocked_risk"

    # 5. Safe DM interception + AI suggestion + send + deduplicated ingest
    convs = client.get("/api/dm/conversations").json()["conversations"]
    assert len(convs) >= 5
    dy_conv = next(c for c in convs if c["platform"] == "douyin")

    blocked_reply = client.post(
        f"/api/dm/conversations/{dy_conv['id']}/reply",
        json={"content": "老板加我微信 vx_test12345 发你报价"},
    ).json()
    assert blocked_reply["ok"] is False
    assert blocked_reply["blocked_reason"] == "compliance_blocked"

    sug = client.post(f"/api/dm/conversations/{dy_conv['id']}/suggest").json()
    assert sug["compliance"]["passed"] is True
    assert len(sug["draft"]) > 20

    sent = client.post(
        f"/api/dm/conversations/{dy_conv['id']}/reply",
        json={"content": sug["draft"]},
    ).json()
    assert sent["ok"] is True
    assert sent["delivery_status"] == "sent"

    # Idempotent DM ingest test (Chrome extension webhook)
    ing1 = client.post(
        "/api/dm/ingest",
        json={
            "platform": "xiaohongshu",
            "account_id": "acc_xhs_pro",
            "contact_id": "u_xhs_test_999",
            "contact_name": "测试财务总监",
            "content": "我们天猫和抖店用旺店通每月开2000张数电票，请问报价多少？",
            "external_msg_id": "ext_unique_999",
        },
    ).json()
    assert ing1["deduplicated"] is False
    assert ing1["lead_analysis"]["intent_score"] >= 80

    ing2 = client.post(
        "/api/dm/ingest",
        json={
            "platform": "xiaohongshu",
            "account_id": "acc_xhs_pro",
            "contact_id": "u_xhs_test_999",
            "contact_name": "测试财务总监",
            "content": "重复消息",
            "external_msg_id": "ext_unique_999",
        },
    ).json()
    assert ing2["deduplicated"] is True

    # 6. Resolve IP conflict on acc_xhs_boss and verify conflict clears!
    upd = client.patch("/api/accounts/acc_xhs_boss", json={"proxy_url": "http://121.40.77.99:8812"})
    assert upd.status_code == 200
    accs_after = client.get("/api/accounts").json()
    assert len(accs_after["proxy_conflicts"]) == 0

    # 7. Cookie import test
    ck = client.post(
        "/api/accounts/acc_gzh_main/import-cookies",
        json={"cookies_json": json.dumps({"cookies": [{"name": "sid", "value": "ok"}]})},
    )
    assert ck.status_code == 200
    assert Path(ck.json()["storage_state_path"]).exists()
