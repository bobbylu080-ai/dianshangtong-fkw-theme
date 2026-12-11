"""Concrete adapters for all 6 Chinese B2B self-media platforms:
1. 抖音 (Douyin) — video + image_text + DM
2. 微信视频号 (Shipinhao) — video + DM
3. 微信公众号 (Gongzhonghao) — long-form article + follower DM
4. 小红书 (Xiaohongshu) — image_text + video + DM
5. 百家号 (Baijiahao) — article + video + fan DM
6. 搜狐号 (Sohu) — article + video + comment/DM
"""

from __future__ import annotations

from typing import Any, Dict, List

from backend.adapters.base import BasePlatformAdapter, PublishPayload


class DouyinAdapter(BasePlatformAdapter):
    """Douyin Creator Studio adapter (reference: dreammis/social-auto-upload & Agying3/DMShoot)."""

    platform_id = "douyin"

    async def _live_steps(self, page: Any, account: Dict[str, Any], payload: PublishPayload, traces: List[Dict[str, str]]) -> str:
        url = await super()._live_steps(page, account, payload, traces)
        if payload.media_paths:
            file_input = page.locator("input[type='file']").first
            await file_input.set_input_files(payload.media_paths[0] if payload.content_type == "video" else payload.media_paths)
            traces.append({"step": "upload_media", "status": "ok", "msg": f"已上传抖音媒体素材 ({len(payload.media_paths)} 项)"})
            await self._human_delay(2.0, 4.0)
        title_box = page.locator("input[placeholder*='作品标题'], .semi-input").first
        if await title_box.count() > 0:
            await self._human_type(title_box, payload.title)
        desc_box = page.locator(".zone-container, [contenteditable='true']").first
        if await desc_box.count() > 0:
            await self._human_type(desc_box, payload.body)
        traces.append({"step": "fill_form", "status": "ok", "msg": "已完成抖音标题、正文与话题标签填写"})
        if not payload.draft_only:
            btn = page.get_by_role("button", name="发布").first
            if await btn.count() > 0:
                await btn.click()
                await self._human_delay(1.5, 3.0)
        return page.url or url


class ShipinhaoAdapter(BasePlatformAdapter):
    """WeChat Channels (视频号) adapter (reference: dreammis/social-auto-upload tencent_uploader)."""

    platform_id = "shipinhao"

    async def _live_steps(self, page: Any, account: Dict[str, Any], payload: PublishPayload, traces: List[Dict[str, str]]) -> str:
        url = await super()._live_steps(page, account, payload, traces)
        if payload.media_paths:
            file_input = page.locator("input[type='file']").first
            await file_input.set_input_files(payload.media_paths[0])
            traces.append({"step": "upload_video", "status": "ok", "msg": "视频号视频素材已提交上传"})
            await self._human_delay(2.5, 4.5)
        editor = page.locator(".input-editor, [contenteditable='true']").first
        if await editor.count() > 0:
            await self._human_type(editor, f"{payload.title}\n{payload.body}")
        traces.append({"step": "fill_desc", "status": "ok", "msg": "已完成视频号描述与话题填写"})
        if not payload.draft_only:
            btn = page.get_by_role("button", name="发表").first
            if await btn.count() > 0:
                await btn.click()
                await self._human_delay(1.5, 3.0)
        return page.url or url


class GongzhonghaoAdapter(BasePlatformAdapter):
    """WeChat Official Account web-editor adapter (reference: liyown/ai-trend-publish & Wechatsync).
    Uses web session directly — no AppSecret or server IP whitelist required!
    """

    platform_id = "gongzhonghao"

    async def _live_steps(self, page: Any, account: Dict[str, Any], payload: PublishPayload, traces: List[Dict[str, str]]) -> str:
        url = await super()._live_steps(page, account, payload, traces)
        # Navigate to new graphic article draft in mp.weixin.qq.com
        title_box = page.locator("#title, input[placeholder*='请在这里输入标题']").first
        if await title_box.count() > 0:
            await self._human_type(title_box, payload.title)
        body_box = page.locator(".ProseMirror, #edui1_iframeholder, [contenteditable='true']").first
        if await body_box.count() > 0:
            await self._human_type(body_box, payload.body)
        traces.append({"step": "wechat_draft", "status": "ok", "msg": "已注入公众号网页版图文编辑器（建议先保存草稿后手机扫码群发以保证风控安全）"})
        return page.url or url


class XiaohongshuAdapter(BasePlatformAdapter):
    """Xiaohongshu Creator Studio adapter (reference: dreammis/social-auto-upload & Laihiujin/Prism)."""

    platform_id = "xiaohongshu"

    async def _live_steps(self, page: Any, account: Dict[str, Any], payload: PublishPayload, traces: List[Dict[str, str]]) -> str:
        url = await super()._live_steps(page, account, payload, traces)
        if payload.content_type == "image_text":
            tab = page.get_by_text("上传图文").first
            if await tab.count() > 0:
                await tab.click()
                await self._human_delay(0.8, 1.6)
        if payload.media_paths:
            file_input = page.locator("input[type='file']").first
            await file_input.set_input_files(payload.media_paths)
            traces.append({"step": "upload_xhs_media", "status": "ok", "msg": f"小红书素材上传完成 ({len(payload.media_paths)} 项)"})
            await self._human_delay(2.0, 3.5)
        title_box = page.locator("input[placeholder*='填写标题']").first
        if await title_box.count() > 0:
            await self._human_type(title_box, payload.title[:20])
        body_box = page.locator("#post-textarea, .ql-editor, [contenteditable='true']").first
        if await body_box.count() > 0:
            await self._human_type(body_box, payload.body)
        traces.append({"step": "fill_xhs_note", "status": "ok", "msg": "已完成小红书20字短标题与正文话题填充"})
        if not payload.draft_only:
            btn = page.get_by_role("button", name="发布").first
            if await btn.count() > 0:
                await btn.click()
        return page.url or url


class BaijiahaoAdapter(BasePlatformAdapter):
    """Baidu Baijiahao adapter (reference: Wechatsync baijiahao.ts & social-auto-upload baijiahao_uploader)."""

    platform_id = "baijiahao"

    async def _live_steps(self, page: Any, account: Dict[str, Any], payload: PublishPayload, traces: List[Dict[str, str]]) -> str:
        url = await super()._live_steps(page, account, payload, traces)
        if payload.content_type == "video" and payload.media_paths:
            file_input = page.locator("input[type='file']").first
            await file_input.set_input_files(payload.media_paths[0])
            await self._human_delay(2.0, 4.0)
        title_box = page.locator("textarea[placeholder*='请输入标题'], input[placeholder*='标题']").first
        if await title_box.count() > 0:
            await self._human_type(title_box, payload.title)
        body_box = page.locator(".edui-body-container, [contenteditable='true']").first
        if await body_box.count() > 0:
            await self._human_type(body_box, payload.body)
        traces.append({"step": "fill_baijiahao", "status": "ok", "msg": "已完成百家号 SEO 标题与正文写入"})
        return page.url or url


class SohuAdapter(BasePlatformAdapter):
    """Sohu MP adapter (reference: Wechatsync sohu.ts & liyown/ai-trend-publish editor injection)."""

    platform_id = "sohu"

    async def _live_steps(self, page: Any, account: Dict[str, Any], payload: PublishPayload, traces: List[Dict[str, str]]) -> str:
        url = await super()._live_steps(page, account, payload, traces)
        title_box = page.locator("input[placeholder*='标题'], .title-input input").first
        if await title_box.count() > 0:
            await self._human_type(title_box, payload.title)
        body_box = page.locator(".ql-editor, .edui-body-container, [contenteditable='true']").first
        if await body_box.count() > 0:
            await self._human_type(body_box, payload.body)
        traces.append({"step": "fill_sohu", "status": "ok", "msg": "已完成搜狐号长文编辑器内容注入"})
        return page.url or url


ADAPTER_REGISTRY: Dict[str, BasePlatformAdapter] = {
    "douyin": DouyinAdapter(),
    "shipinhao": ShipinhaoAdapter(),
    "gongzhonghao": GongzhonghaoAdapter(),
    "xiaohongshu": XiaohongshuAdapter(),
    "baijiahao": BaijiahaoAdapter(),
    "sohu": SohuAdapter(),
}


def get_adapter(platform: str) -> BasePlatformAdapter:
    if platform not in ADAPTER_REGISTRY:
        raise ValueError(f"Unsupported platform: {platform}")
    return ADAPTER_REGISTRY[platform]
