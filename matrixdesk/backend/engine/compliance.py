"""B2B Finance/Tax & Anti-Offsite-Redirect Compliance Engine.

Inspired by hanyanghao/checkgate (Douyin/Shipinhao/XHS pre-publish self-check),
extended specifically for Chinese B2B E-Commerce Aggregated Invoicing SaaS
across both content publishing and outbound private messages (DM).
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any, Dict, List, Optional


@dataclass(frozen=True)
class ComplianceRule:
    rule_id: str
    category: str          # offsite_redirect | tax_redline | ad_law_extreme | dm_spam | custom
    category_label: str
    pattern: str
    is_regex: bool
    base_severity: str     # critical | warn | info
    reason: str
    replacement: str
    strict_platforms: tuple[str, ...] = ()


BUILTIN_RULES: List[ComplianceRule] = [
    # 1. Off-platform redirect triggers (highest ban cause on Douyin / XHS / Shipinhao!)
    ComplianceRule(
        rule_id="offsite_wechat_word",
        category="offsite_redirect",
        category_label="站外导流高危",
        pattern=r"(加[我个]?[微vV][信xX]?|[微vV][信xX]号|加[我]?[vV]|私聊[发给]微|薇信|威信|绿泡泡|地球号)",
        is_regex=True,
        base_severity="critical",
        reason="抖音/小红书/视频号强力打击引导加个人微信，正文或私信触发极易导致限流、禁私信甚至封号。",
        replacement="点击主页企业服务入口",
        strict_platforms=("douyin", "xiaohongshu", "shipinhao"),
    ),
    ComplianceRule(
        rule_id="offsite_phone_number",
        category="offsite_redirect",
        category_label="站外导流高危",
        pattern=r"(?<!\d)1[3-9]\d{9}(?!\d)",
        is_regex=True,
        base_severity="critical",
        reason="直接发送手机号属于站外导流敏感特征，小红书/抖音私信会直接屏蔽消息或触发风控处罚。",
        replacement="【请通过官方企服留资卡片对接】",
        strict_platforms=("douyin", "xiaohongshu", "shipinhao", "baijiahao"),
    ),
    ComplianceRule(
        rule_id="offsite_wechat_id_pattern",
        category="offsite_redirect",
        category_label="站外导流高危",
        pattern=r"(?:[vV][xX]|[wW][xX]|微信)[:：\s]*[a-zA-Z][a-zA-Z0-9_-]{5,19}",
        is_regex=True,
        base_severity="critical",
        reason="疑似包含微信号明文，极易被平台风控模型识别为私下引流并封禁私信功能。",
        replacement="【使用官方企业号留资组件】",
        strict_platforms=("douyin", "xiaohongshu", "shipinhao"),
    ),
    ComplianceRule(
        rule_id="offsite_external_url",
        category="offsite_redirect",
        category_label="站外导流高危",
        pattern=r"https?://[^\s]+",
        is_regex=True,
        base_severity="warn",
        reason="在短视频平台正文或私信直接发外链容易触发截流限制（公众号/百家号/搜狐号除外）。",
        replacement="官方产品主页",
        strict_platforms=("douyin", "xiaohongshu", "shipinhao"),
    ),
    ComplianceRule(
        rule_id="offsite_scan_qr",
        category="offsite_redirect",
        category_label="站外导流高危",
        pattern=r"(扫码加我|扫描二维码加|私信领资料|评论区扣1领)",
        is_regex=True,
        base_severity="warn",
        reason="强诱导互动或扫码加人话术在抖音/小红书易被判定为营销引流限流。",
        replacement="通过主页企业服务卡片了解方案",
        strict_platforms=("douyin", "xiaohongshu"),
    ),
    # 2. B2B Finance / Tax / Invoicing Red-Lines
    ComplianceRule(
        rule_id="tax_illegal_invoice",
        category="tax_redline",
        category_label="财税合规红线",
        pattern=r"(虚开|代开发票|买发票|卖发票|开票点位|发票抵扣包过)",
        is_regex=True,
        base_severity="critical",
        reason="涉税违法红线词汇，国内所有内容平台零容忍，触发必删稿甚至永久封号。",
        replacement="电商订单合规数电票聚合开具",
        strict_platforms=("douyin", "shipinhao", "gongzhonghao", "xiaohongshu", "baijiahao", "sohu"),
    ),
    ComplianceRule(
        rule_id="tax_evasion",
        category="tax_redline",
        category_label="财税合规红线",
        pattern=r"(避税|偷税|漏税|逃税|走私账|规避金税四期|躲避税务稽查)",
        is_regex=True,
        base_severity="critical",
        reason="国家严打涉税违规宣传，“避税/走私账”极易被金融财税风控专项治理封号。",
        replacement="合规财税降本增效与账票一致管理",
        strict_platforms=("douyin", "shipinhao", "gongzhonghao", "xiaohongshu", "baijiahao", "sohu"),
    ),
    # 3. Advertising Law Extreme Claims
    ComplianceRule(
        rule_id="ad_extreme_words",
        category="ad_law_extreme",
        category_label="广告法极限词",
        pattern=r"(100%通过|全网最低|行业第一|全网唯一|绝对安全|零风险|国家级|永久免费)",
        is_regex=True,
        base_severity="warn",
        reason="违反《广告法》绝对化用语规范，在抖音/小红书/百家号商业推广审核中容易被打回或限流。",
        replacement="高效稳定合规",
        strict_platforms=("douyin", "xiaohongshu", "baijiahao", "shipinhao"),
    ),
    # 4. Private Message Anti-Spam Triggers
    ComplianceRule(
        rule_id="dm_aggressive_promo",
        category="dm_spam",
        category_label="私信骚扰风控",
        pattern=r"(赶紧下单|错过再等一年|点击链接立即付费|限时抢购最后1小时)",
        is_regex=True,
        base_severity="warn",
        reason="强促销高频词在私信场景易触发用户举报与反垃圾折叠，B端高客单SaaS建议先诊断店铺痛点。",
        replacement="可为您安排1对1产品方案演示",
        strict_platforms=("douyin", "xiaohongshu", "shipinhao"),
    ),
]


def check_compliance(
    text: str,
    platform: str = "douyin",
    scene: str = "publish",  # "publish" or "dm"
    custom_banned_words: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Run platform-aware compliance scan on text for publish or DM.

    Returns score (0-100), risk_level, hits list, platform_tip, and sanitized_text.
    """
    text = text or ""
    hits: List[Dict[str, Any]] = []
    sanitized = text
    penalty = 0

    for rule in BUILTIN_RULES:
        if scene == "publish" and rule.category == "dm_spam":
            continue

        matches = list(re.finditer(rule.pattern, text, flags=re.IGNORECASE))
        if not matches:
            continue

        severity = rule.base_severity
        # Relax offsite redirect severity slightly on WeChat Official Account / Sohu long articles
        if rule.category == "offsite_redirect" and platform in ("gongzhonghao", "sohu") and scene == "publish":
            if rule.rule_id in ("offsite_external_url", "offsite_scan_qr"):
                severity = "info"
            elif severity == "critical":
                severity = "warn"
        # In DM scene on high-risk platforms, external links are critical
        if scene == "dm" and rule.rule_id == "offsite_external_url" and platform in ("douyin", "xiaohongshu", "shipinhao"):
            severity = "critical"

        for m in matches:
            hits.append(
                {
                    "rule_id": rule.rule_id,
                    "category": rule.category,
                    "category_label": rule.category_label,
                    "matched": m.group(0),
                    "start": m.start(),
                    "end": m.end(),
                    "severity": severity,
                    "reason": rule.reason,
                    "suggestion": rule.replacement,
                }
            )
            if severity == "critical":
                penalty += 32
            elif severity == "warn":
                penalty += 14
            else:
                penalty += 4

        sanitized = re.sub(rule.pattern, rule.replacement, sanitized, flags=re.IGNORECASE)

    # Custom user-defined banned words from settings
    for word in (custom_banned_words or []):
        w = (word or "").strip()
        if not w:
            continue
        idx = text.lower().find(w.lower())
        if idx != -1:
            hits.append(
                {
                    "rule_id": f"custom_{w}",
                    "category": "custom",
                    "category_label": "自定义风控词",
                    "matched": w,
                    "start": idx,
                    "end": idx + len(w),
                    "severity": "critical",
                    "reason": f"命中企业在系统防封配置中自定义的敏感词「{w}」。",
                    "suggestion": "合规表达",
                }
            )
            penalty += 25
            sanitized = re.sub(re.escape(w), "合规表达", sanitized, flags=re.IGNORECASE)

    # Extra structural check: title/DM length hints
    score = max(0, 100 - penalty)
    has_critical = any(h["severity"] == "critical" for h in hits)
    has_warn = any(h["severity"] == "warn" for h in hits)

    if has_critical or score < 55:
        risk_level = "blocked"
    elif has_warn or score < 82:
        risk_level = "caution"
    else:
        risk_level = "safe"

    return {
        "platform": platform,
        "scene": scene,
        "score": score,
        "risk_level": risk_level,
        "passed": risk_level != "blocked",
        "hit_count": len(hits),
        "critical_count": sum(1 for h in hits if h["severity"] == "critical"),
        "warn_count": sum(1 for h in hits if h["severity"] == "warn"),
        "hits": hits,
        "sanitized_text": sanitized,
    }
