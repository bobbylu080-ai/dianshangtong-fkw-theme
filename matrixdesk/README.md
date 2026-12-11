# MatrixDesk（矩翼通）— 电商聚合开票 SaaS 自媒体矩阵发布与私信工作台

面向中国国内 B2B 电商聚合开票 SaaS 企业获客场景，深度融合 GitHub 开源生态最佳实践打造的自托管六平台矩阵防封发布与聚合私信 CRM 工作台。

## 覆盖平台（图文 + 短视频 + 后台私信）

| 平台 | 支持内容类型 | 创作者入口 | 防封与引流定位 |
|---|---|---|---|
| **抖音** | 短视频 / 图文 | `creator.douyin.com` | 蓝V主号 + 财税IP矩阵短视频获客，私信组件留资 |
| **微信视频号** | 短视频 | `channels.weixin.qq.com` | 微信生态天然打通公众号与企微客服名片 |
| **微信公众号** | 深度长文 / 图文 | `mp.weixin.qq.com` | 网页版免 AppSecret/IP 白名单草稿同步，深度案例转化 |
| **小红书** | 种草图文 / 视频 | `creator.xiaohongshu.com` | 20字短标题强适配 + 严防站外导流拦截，精准触达财务/运营 |
| **百家号** | SEO 长文 / 视频 | `baijiahao.baidu.com` | 抢占百度搜索“多店铺数电票自动开票”精准采购词 |
| **搜狐号** | 品牌长文 / 视频 | `mp.sohu.com` | 搜索引擎高权重收录，沉淀 B2B 品牌背书案例 |

## 架构借鉴来源（GitHub 开源项目研究）

- **`dreammis/social-auto-upload` (★17.4k)**：Playwright 多平台视频/图文发布流程、`stealth` 反检测注入与 Cookie 持久化方案。
- **`wechatsync/Wechatsync` (★6.7k) & `leaperone/MultiPost-Extension` (★4.0k)**：公众号、百家号、搜狐号长文同步接口与 Chrome 扩展真实浏览器会话桥接。
- **`liyown/ai-trend-publish` (★3.3k)**：公众号网页版无 IP 白名单方案与高风控平台指纹浏览器隔离实践。
- **`Laihiujin/Prism`**：单账号互斥锁（单号串行/多号并行）、浏览器指纹与独立代理池隔离。
- **`Agying3/DMShoot`**：多平台聚合私信消息总线、SQLite WAL 持久化、幂等去重、Token Bucket 令牌桶限流与拟人延迟回复。
- **`hanyanghao/checkgate`**：发文/私信前置合规自检（针对中国国内财税开票与站外导流红线专项增强）。

## 快速启动

```bash
# 1. 安装后端依赖（如需真实浏览器模式，额外执行 playwright install chromium）
pip install -r requirements.txt

# 2. 构建前端并启动一体化工作台（默认监听 8765 端口）
chmod +x start.sh
./start.sh
```

### 安装 Chrome / Edge 真实会话桥接扩展（推荐高风控平台使用）
1. 在 Chrome / Edge 地址栏打开 `chrome://extensions`，开启「开发者模式」。
2. 点击「加载已解压的扩展程序」，选择本仓库中的 `extension/` 目录。
3. 在真实浏览器（或比特浏览器 / AdsPower 指纹浏览器）登录各平台创作者后台，点击扩展一键将真实登录态安全同步至 MatrixDesk。

## 运行测试

```bash
PYTHONPATH=. pytest -v tests/test_matrixdesk.py
```
