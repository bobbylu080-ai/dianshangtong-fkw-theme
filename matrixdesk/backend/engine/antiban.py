"""7-Layer Anti-Ban, Isolation, Rate-Limiting & Matrix Adaptation Engine.

Combines proven engineering patterns from:
- Laihiujin/Prism: per-account mutex lock, browser fingerprint isolation, proxy pool binding
- Agying3/DMShoot: thread-safe Token Bucket rate limiter + human delay jitter
- dreammis/social-auto-upload: stealth JS injection + isolated persistent profiles
- wechatsync/Wechatsync & liyown/ai-trend-publish: platform-specific content adaptation
"""

from __future__ import annotations

import asyncio
import hashlib
import random
import re
import threading
import time
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse

from backend.config import PLATFORMS, UPLOADS_DIR


# ---------------------------------------------------------------------------
# 1. Per-Account Mutex Lock Manager (Single-Account Mutual Exclusion / Multi-Account Parallel)
# ---------------------------------------------------------------------------
class AccountMutexManager:
    """Ensures no two automation actions run concurrently on the same social account."""

    def __init__(self) -> None:
        self._locks: Dict[str, asyncio.Lock] = {}
        self._guard = threading.Lock()

    def get_lock(self, account_id: str) -> asyncio.Lock:
        with self._guard:
            if account_id not in self._locks:
                self._locks[account_id] = asyncio.Lock()
            return self._locks[account_id]

    def is_locked(self, account_id: str) -> bool:
        with self._guard:
            lock = self._locks.get(account_id)
            return lock.locked() if lock else False


# ---------------------------------------------------------------------------
# 2. Token Bucket Rate Limiter (Per-Account DM / Action Protection)
# ---------------------------------------------------------------------------
class TokenBucketRateLimiter:
    """Thread-safe Token Bucket limiter inspired by DMShoot."""

    def __init__(self, rate_per_sec: float = 4.0 / 60.0, burst: int = 6):
        self._rate = max(0.001, rate_per_sec)
        self._burst = max(1, burst)
        self._tokens = float(burst)
        self._last_refill = time.monotonic()
        self._lock = threading.Lock()
        self._throttled = 0
        self._acquired = 0

    def reconfigure(self, rate_per_sec: float, burst: int) -> None:
        with self._lock:
            self._rate = max(0.001, rate_per_sec)
            self._burst = max(1, burst)
            self._tokens = min(self._tokens, float(self._burst))

    def acquire(self) -> bool:
        with self._lock:
            now = time.monotonic()
            elapsed = now - self._last_refill
            self._tokens = min(float(self._burst), self._tokens + elapsed * self._rate)
            self._last_refill = now
            if self._tokens >= 1.0:
                self._tokens -= 1.0
                self._acquired += 1
                return True
            self._throttled += 1
            return False

    def stats(self) -> Dict[str, Any]:
        with self._lock:
            now = time.monotonic()
            avail = min(float(self._burst), self._tokens + (now - self._last_refill) * self._rate)
            return {
                "rate_per_min": round(self._rate * 60.0, 2),
                "burst": self._burst,
                "available_tokens": round(avail, 2),
                "sent": self._acquired,
                "throttled": self._throttled,
            }


class RateLimiterRegistry:
    def __init__(self) -> None:
        self._buckets: Dict[str, TokenBucketRateLimiter] = {}
        self._lock = threading.Lock()

    def get(self, key: str, rate_per_min: float = 4.0, burst: int = 6) -> TokenBucketRateLimiter:
        with self._lock:
            if key not in self._buckets:
                self._buckets[key] = TokenBucketRateLimiter(rate_per_min / 60.0, burst)
            else:
                self._buckets[key].reconfigure(rate_per_min / 60.0, burst)
            return self._buckets[key]


# ---------------------------------------------------------------------------
# 3. Browser Fingerprint Isolation & Stealth JS
# ---------------------------------------------------------------------------
UA_POOL = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6_1) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
]

VIEWPORT_POOL = [
    {"width": 1920, "height": 1080},
    {"width": 1680, "height": 1050},
    {"width": 1512, "height": 982},
    {"width": 1440, "height": 900},
    {"width": 1366, "height": 768},
]

WEBGL_RENDERERS = [
    "ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0)",
    "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)",
    "ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)",
    "ANGLE (Apple, ANGLE Metal Renderer: Apple M3, Unspecified Version)",
    "ANGLE (AMD, AMD Radeon RX 6600 Direct3D11 vs_5_0 ps_5_0)",
]


def generate_fingerprint(seed_key: str) -> Dict[str, Any]:
    """Deterministically generate a realistic isolated browser fingerprint per account."""
    digest = hashlib.sha256(seed_key.encode("utf-8")).hexdigest()
    rng = random.Random(int(digest[:12], 16))
    vp = rng.choice(VIEWPORT_POOL)
    return {
        "ua": rng.choice(UA_POOL),
        "viewport": f"{vp['width']}x{vp['height']}",
        "width": vp["width"],
        "height": vp["height"],
        "webgl_renderer": rng.choice(WEBGL_RENDERERS),
        "webgl_seed": f"FP-{digest[:8].upper()}",
        "hardware_concurrency": rng.choice([4, 8, 12, 16]),
        "device_memory": rng.choice([8, 16]),
        "tz": "Asia/Shanghai",
        "locale": "zh-CN",
    }


def build_stealth_init_script(fingerprint: Dict[str, Any]) -> str:
    """Anti-detection JS init script injected into Playwright persistent contexts."""
    hc = int(fingerprint.get("hardware_concurrency", 8))
    mem = int(fingerprint.get("device_memory", 8))
    return f"""
    (() => {{
      Object.defineProperty(navigator, 'webdriver', {{ get: () => undefined }});
      Object.defineProperty(navigator, 'languages', {{ get: () => ['zh-CN', 'zh', 'en'] }});
      Object.defineProperty(navigator, 'hardwareConcurrency', {{ get: () => {hc} }});
      Object.defineProperty(navigator, 'deviceMemory', {{ get: () => {mem} }});
      if (!window.chrome) {{
        window.chrome = {{ runtime: {{}} }};
      }}
      const origQuery = window.navigator.permissions && window.navigator.permissions.query;
      if (origQuery) {{
        window.navigator.permissions.query = (parameters) => (
          parameters.name === 'notifications'
            ? Promise.resolve({{ state: Notification.permission }})
            : origQuery(parameters)
        );
      }}
    }})();
    """


# ---------------------------------------------------------------------------
# 4. Proxy IP Isolation & Conflict Detector
# ---------------------------------------------------------------------------
def extract_proxy_host(proxy_url: str) -> str:
    proxy_url = (proxy_url or "").strip()
    if not proxy_url:
        return ""
    try:
        parsed = urlparse(proxy_url if "://" in proxy_url else f"http://{proxy_url}")
        return parsed.hostname or ""
    except Exception:
        return ""


def detect_proxy_conflicts(accounts: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Detect same-platform IP sharing or missing static proxies across matrix accounts."""
    alerts: List[Dict[str, Any]] = []
    by_platform: Dict[str, List[Dict[str, Any]]] = {}
    for acc in accounts:
        by_platform.setdefault(acc["platform"], []).append(acc)

    for platform, accs in by_platform.items():
        ip_map: Dict[str, List[Dict[str, Any]]] = {}
        missing_proxy: List[Dict[str, Any]] = []
        for a in accs:
            ip = (a.get("proxy_ip") or extract_proxy_host(a.get("proxy_url", ""))).strip()
            if not ip:
                missing_proxy.append(a)
            else:
                ip_map.setdefault(ip, []).append(a)

        for ip, group in ip_map.items():
            if len(group) > 1:
                alerts.append(
                    {
                        "type": "ip_conflict",
                        "severity": "critical" if PLATFORMS.get(platform, {}).get("risk_level") == "high" else "warn",
                        "platform": platform,
                        "platform_name": PLATFORMS.get(platform, {}).get("name", platform),
                        "proxy_ip": ip,
                        "account_ids": [g["id"] for g in group],
                        "account_names": [g["name"] for g in group],
                        "message": f"{PLATFORMS.get(platform, {}).get('name', platform)} 存在 {len(group)} 个矩阵号共用出口 IP ({ip})，极易触发关联限流或连坐封号！",
                        "recommendation": "为每个同平台矩阵号绑定独立住宅静态 IP（一机一IP一环境）或切换至比特浏览器/AdsPower独立代理。",
                    }
                )

        if len(accs) > 1 and missing_proxy:
            alerts.append(
                {
                    "type": "missing_proxy",
                    "severity": "warn",
                    "platform": platform,
                    "platform_name": PLATFORMS.get(platform, {}).get("name", platform),
                    "proxy_ip": "",
                    "account_ids": [m["id"] for m in missing_proxy],
                    "account_names": [m["name"] for m in missing_proxy],
                    "message": f"{PLATFORMS.get(platform, {}).get('name', platform)} 多账号矩阵中有 {len(missing_proxy)} 个账号未配置独立代理，默认共用本机宽带出口 IP。",
                    "recommendation": "若在同一台设备运行多账号，建议至少对矩阵子号配置独立静态代理。",
                }
            )

    return alerts


# ---------------------------------------------------------------------------
# 5. Matrix Content Deduplication, Platform Adaptation & Similarity Scoring
# ---------------------------------------------------------------------------
MATRIX_HOOKS = [
    ("财务加班痛点视角", "月底财务核对数电票加班到凌晨？多平台电商老板一定要看："),
    ("老板降本增效视角", "同时开着抖店、淘宝和拼多多，用聚合开票直接省下2名财务开票工时："),
    ("售后防红冲避坑视角", "电商最怕“票刚开完顾客就退款”，漏红冲直接亏税点！实测解决思路："),
    ("ERP业财一体视角", "聚水潭/旺店通订单怎么自动同步开数电票？一线电商财税实操拆解："),
    ("合规升级指南视角", "数电票全面普及后，多店铺多主体电商企业如何做到账票税一致："),
]

PLATFORM_SAFE_CTAS = {
    "douyin": "想了解贵司店铺与ERP能否直连自动开票，可点击主页「企业服务」卡片预约演示。",
    "shipinhao": "需要《多店铺数电票聚合开票实施清单》，可点击下方公众号卡片或企业客服名片获取。",
    "gongzhonghao": "如您的电商团队月开票量超过500张，欢迎点击文末「预约演示」或通过官方企微顾问通道获取7天沙箱试用。",
    "xiaohongshu": "同款多店铺数电票管理清单已整理好，有需要的财务姐妹/电商老板可在评论区交流你们目前用的店铺平台~",
    "baijiahao": "了解更多电商聚合开票 SaaS 对接聚水潭/旺店通实操方案，欢迎关注本号并在后台留言企业店铺规模。",
    "sohu": "关于多平台电商企业数电票批量开具、自动红冲与多主体财税合规方案，欢迎关注「数电票财税观察」获取后续深度案例。",
}


def _bigrams(text: str) -> set[str]:
    clean = re.sub(r"[\s\W_]+", "", text or "")
    if len(clean) < 2:
        return {clean} if clean else set()
    return {clean[i : i + 2] for i in range(len(clean) - 1)}


def text_similarity(a: str, b: str) -> float:
    """Compute Chinese-friendly 2-gram Jaccard similarity in [0.0, 1.0]."""
    sa, sb = _bigrams(a), _bigrams(b)
    if not sa or not sb:
        return 0.0
    return round(len(sa & sb) / len(sa | sb), 4)


def adapt_content_for_account(
    title: str,
    body: str,
    tags: List[str],
    platform: str,
    account: Dict[str, Any],
    variant_index: int = 0,
    content_type: str = "article",
) -> Dict[str, Any]:
    """Adapt title, body, hashtags, and hook angle per platform & matrix account to prevent duplicate-content throttling."""
    spec = PLATFORMS.get(platform, PLATFORMS["douyin"])
    role = account.get("matrix_role") or "官方主号"
    angle_name, hook_prefix = MATRIX_HOOKS[variant_index % len(MATRIX_HOOKS)]

    clean_title = (title or "").strip()
    clean_body = (body or "").strip()
    clean_tags = [t.strip().lstrip("#") for t in (tags or []) if t and t.strip()]

    # Diversify tag order per account variant so matrix accounts never emit identical hashtag signatures
    if clean_tags:
        shift = variant_index % len(clean_tags)
        rotated_tags = clean_tags[shift:] + clean_tags[:shift]
    else:
        rotated_tags = ["电商开票", "数电票", "电商财务"]
    adapted_tags = rotated_tags[: spec["max_tags"]]

    # Platform-specific formatting & title compression
    title_limit = spec["title_max_len"]
    if platform == "xiaohongshu":
        # XHS requires <= 20 chars punchy title and airy bullet layout
        prefix_variants = ["财务必看｜", "电商避坑｜", "实测效率｜", "老板收藏｜"]
        pfx = prefix_variants[variant_index % len(prefix_variants)]
        short_core = re.sub(r"[，。！？：；].*$", "", clean_title)
        candidate = f"{pfx}{short_core}" if len(short_core) <= title_limit - len(pfx) else short_core
        adapted_title = candidate[:title_limit]
        paragraphs = [p.strip() for p in clean_body.splitlines() if p.strip()]
        adapted_body = (
            f"{hook_prefix}\n\n"
            + "\n".join(f"• {p}" if not p.startswith(("1.", "2.", "3.", "-", "【")) else p for p in paragraphs)
            + f"\n\n{PLATFORM_SAFE_CTAS['xiaohongshu']}\n"
            + " ".join(f"#{t}" for t in adapted_tags)
        )
    elif platform in ("douyin", "shipinhao"):
        hook_titles = ["", "干货｜", "避坑｜", "实操｜"]
        pfx = hook_titles[variant_index % len(hook_titles)]
        adapted_title = (f"{pfx}{clean_title}")[:title_limit]
        # Keep caption crisp for short video / image_text
        summary_lines = [p.strip() for p in clean_body.splitlines() if p.strip()][:5]
        adapted_body = (
            f"{hook_prefix}\n"
            + "\n".join(summary_lines)
            + f"\n{PLATFORM_SAFE_CTAS[platform]}\n"
            + " ".join(f"#{t}" for t in adapted_tags)
        )
    elif platform == "gongzhonghao":
        adapted_title = clean_title[:title_limit]
        adapted_body = (
            f"【{role} · {angle_name}】\n{hook_prefix}\n\n"
            + clean_body
            + f"\n\n——\n{PLATFORM_SAFE_CTAS['gongzhonghao']}"
        )
    else:  # baijiahao / sohu (SEO long-form friendly)
        seo_suffixes = ["（附实操指南）", "：多店铺效率方案", "全流程解析", "选型与避坑"]
        sfx = seo_suffixes[variant_index % len(seo_suffixes)]
        base_t = clean_title[: max(10, title_limit - len(sfx))]
        adapted_title = (base_t + sfx)[:title_limit] if len(clean_title) + len(sfx) <= title_limit + 6 else clean_title[:title_limit]
        adapted_body = (
            f"导读（{angle_name}）：{hook_prefix}\n\n"
            + clean_body
            + f"\n\n结语：{PLATFORM_SAFE_CTAS.get(platform, '')}"
        )

    adapted_body = adapted_body[: spec["body_max_len"]]
    return {
        "account_id": account["id"],
        "account_name": account["name"],
        "platform": platform,
        "platform_name": spec["name"],
        "matrix_role": role,
        "angle": angle_name,
        "content_type": content_type if content_type in spec["supported_types"] else spec["supported_types"][0],
        "adapted_title": adapted_title,
        "adapted_body": adapted_body,
        "adapted_tags": adapted_tags,
        "title_len": len(adapted_title),
        "title_max_len": title_limit,
    }


def compute_matrix_similarity(variants: List[Dict[str, Any]], threshold: float = 0.72) -> Dict[str, Any]:
    """Calculate pairwise similarity across matrix variants and flag high-overlap pairs."""
    pairs = []
    max_sim = 0.0
    per_account_max: Dict[str, float] = {v["account_id"]: 0.0 for v in variants}

    for i in range(len(variants)):
        for j in range(i + 1, len(variants)):
            va, vb = variants[i], variants[j]
            sim = text_similarity(
                va["adapted_title"] + "\n" + va["adapted_body"],
                vb["adapted_title"] + "\n" + vb["adapted_body"],
            )
            max_sim = max(max_sim, sim)
            per_account_max[va["account_id"]] = max(per_account_max[va["account_id"]], sim)
            per_account_max[vb["account_id"]] = max(per_account_max[vb["account_id"]], sim)
            pairs.append(
                {
                    "a_account": va["account_name"],
                    "b_account": vb["account_name"],
                    "a_platform": va["platform_name"],
                    "b_platform": vb["platform_name"],
                    "similarity": sim,
                    "warning": sim >= threshold,
                }
            )

    return {
        "max_similarity": round(max_sim, 4),
        "threshold": threshold,
        "passed": max_sim < threshold or len(variants) <= 1,
        "per_account_max": per_account_max,
        "pairs": pairs,
    }


# ---------------------------------------------------------------------------
# 6. Staggered Matrix Scheduler (Anti-Burst Random Jitter)
# ---------------------------------------------------------------------------
def build_staggered_schedule(
    count: int,
    start_time: Optional[datetime] = None,
    min_gap_minutes: int = 18,
    max_gap_minutes: int = 42,
    avoid_night_hours: bool = True,
) -> List[str]:
    """Generate randomized staggered publish timestamps so matrix accounts never burst simultaneously."""
    cursor = start_time or datetime.now()
    schedule: List[str] = []
    min_g = max(1, int(min_gap_minutes))
    max_g = max(min_g, int(max_gap_minutes))

    for idx in range(count):
        if idx > 0:
            cursor = cursor + timedelta(minutes=random.randint(min_g, max_g), seconds=random.randint(5, 55))
        if avoid_night_hours and 1 <= cursor.hour < 7:
            cursor = cursor.replace(hour=8, minute=random.randint(5, 45), second=random.randint(0, 59))
        schedule.append(cursor.strftime("%Y-%m-%d %H:%M:%S"))
    return schedule


# ---------------------------------------------------------------------------
# 7. Real Media Fingerprint / MD5 Perturbation (Anti-Duplicate Video/Image Shadowban)
# ---------------------------------------------------------------------------
def file_md5(path: Path) -> str:
    h = hashlib.md5()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def perturb_media_file(source_path: Path, account_id: str) -> Dict[str, Any]:
    """Create a unique per-account perturbed copy of an image or video with a brand-new MD5 hash.

    - Images: strips EXIF metadata, applies imperceptible 1px crop/resize and slight quality jitter via Pillow.
    - Videos / other binaries: appends safe trailing metadata comment bytes (or uses ffmpeg if available) to alter hash cleanly.
    """
    if not source_path.exists():
        raise FileNotFoundError(f"Media file not found: {source_path}")

    orig_md5 = file_md5(source_path)
    out_dir = UPLOADS_DIR / "perturbed"
    out_dir.mkdir(parents=True, exist_ok=True)
    stamp = f"{account_id}_{int(time.time() * 1000)}_{random.randint(100, 999)}"
    out_path = out_dir / f"{source_path.stem}_{stamp}{source_path.suffix}"

    ext = source_path.suffix.lower()
    method = "binary_metadata_salt"
    if ext in (".jpg", ".jpeg", ".png", ".webp"):
        try:
            from PIL import Image, ImageEnhance

            with Image.open(source_path) as img:
                w, h = img.size
                # Subtle 1-2px micro-crop if large enough, then restore dimensions & apply 1% brightness jitter
                if w > 40 and h > 40:
                    dx = random.randint(1, 2)
                    dy = random.randint(1, 2)
                    img = img.crop((dx, dy, w - dx, h - dy)).resize((w, h))
                enhancer = ImageEnhance.Brightness(img.convert("RGB") if ext in (".jpg", ".jpeg") else img)
                img = enhancer.enhance(random.uniform(0.985, 1.015))
                if ext in (".jpg", ".jpeg"):
                    img.save(out_path, format="JPEG", quality=random.randint(88, 94), optimize=True)
                elif ext == ".png":
                    img.save(out_path, format="PNG", compress_level=random.randint(5, 8))
                else:
                    img.save(out_path, quality=random.randint(86, 93))
            method = "pillow_pixel_exif_strip"
        except Exception:
            data = source_path.read_bytes()
            out_path.write_bytes(data + f"\n<!-- mdx:{stamp} -->".encode("utf-8"))
    else:
        # For MP4/MOV/etc., keep valid structure by appending a harmless free/uuid box or comment salt
        data = source_path.read_bytes()
        salt = f"mdx_{stamp}".encode("ascii")
        if ext in (".mp4", ".mov"):
            # Valid MP4 'free' atom: 4-byte big-endian size + b'free' + payload
            atom_size = 8 + len(salt)
            free_atom = atom_size.to_bytes(4, "big") + b"free" + salt
            out_path.write_bytes(data + free_atom)
            method = "mp4_free_atom_hash_shift"
        else:
            out_path.write_bytes(data + salt)

    new_md5 = file_md5(out_path)
    return {
        "source_path": str(source_path),
        "output_path": str(out_path),
        "original_md5": orig_md5,
        "new_md5": new_md5,
        "hash_changed": orig_md5 != new_md5,
        "method": method,
    }


mutex_manager = AccountMutexManager()
rate_limiter_registry = RateLimiterRegistry()
