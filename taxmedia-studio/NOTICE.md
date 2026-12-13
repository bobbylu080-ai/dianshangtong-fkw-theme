# 开源声明与致谢（NOTICE）

**财税媒工坊 · TaxMedia Studio** 采用 **MIT License** 发布，核心代码均为基于 Node.js 22 零外部依赖原生实现，面向中国大陆「电商财务开票 SaaS」场景定制构建。

## 架构思路借鉴来源

本项目在产品形态与工作流设计上借鉴并改造自以下优秀 MIT 开源项目，特此致谢：

1. **`liyown/ai-trend-publish`**（MIT License）
   - 项目地址：https://github.com/liyown/ai-trend-publish
   - 借鉴思路：多源 RSS 每日行业热点聚合、定时抓取与多渠道机器人（企业微信/钉钉/飞书/Server酱）自动化推送流水线设计。
   - 本项目改造点：使用纯 Node.js 22 + 内置 `node:sqlite` 零外部依赖重构；新增中国大陆电商财税开票 SaaS 领域评分模型（聚焦国家税务总局、数电票、金税四期、抖店、拼多多、仅退款红冲、500万临界点）与企业微信 4096 字节（UTF-8）安全分片防 `errcode 40058` 机制。

2. **`threerocks/article2media`**（MIT License）
   - 项目地址：https://github.com/threerocks/article2media
   - 借鉴思路：单篇主题/文章一键裂变为多平台差异化图文、小红书卡片视觉化渲染与微信公众号防丢排版思路。
   - 本项目改造点：完整适配中国大陆五大核心 B2B/泛商业平台（小红书 1080×1440 Canvas 卡片 + 零依赖 `.zip` 打包、抖音 60 秒口播分镜/图文、微信公众号 100% 全内联 `style` + 900×383 头图、百家号百度 SEO 长尾词与合规清理、搜狐号财经观察），并新增大陆平台违禁词/AI味体检与中文 4-gram 洗稿重构工作台。

## MIT License

Copyright (c) 2026 TaxMedia Studio Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
