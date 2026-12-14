# 电商通开票 · TaxMedia Studio

面向中国大陆 **「电商财务开票 SaaS」** 行业打造的零外部依赖多平台自媒体内容生产与每日财税热点推送工作台（采用与 `www.dianshangtong.top` 统一的暖米白/暖橙品牌视觉体系）。

基于开源项目 [`liyown/ai-trend-publish`](https://github.com/liyown/ai-trend-publish)（每日热点聚合与多渠道推送工作流）与 [`threerocks/article2media`](https://github.com/threerocks/article2media)（一文转多平台自媒体图文卡片思路）设计改造，采用 **纯 Node.js 22 零外部 npm 依赖 + 内置 `node:sqlite`** 架构，无需 `npm install`、不填任何 API Key 亦可开箱运行。

---

## 核心特性

### 1. 每日电商财税热点雷达 & 企业微信每日推送
- **多源国内实时财经/税务直连 + RSS 2.0/Atom**：内置新浪财经、新浪科技、东方财富 7×24、华尔街见闻、上海市税务局热点问答与国家税务总局政策法规库等 7 大稳定直连源，同时支持自定义 RSS；外网限流时自动启用内置官文保底库。
- **电商开票 SaaS 专属相关性打分与切入角度**：围绕 **国家税务总局、数电票、金税四期、抖店、拼多多、仅退款红冲、500万临界点、乐企直连、未开票收入、XML 归档** 等关键词加权评分，并自动生成 SaaS 内容切入角度与推荐选题标题。
- **企业微信群机器人专属 Markdown 高亮 + 4096 字节（UTF-8）自动安全分片**：
  - 精准按 `Buffer.byteLength(chunk, 'utf8') <= 4096` 在段落/换行/完整 `<font>` 标签及 Unicode 码点边界切分，绝不截断 3 字节汉字或 4 字节 Emoji，彻底避免企业微信接口返回 **`errcode: 40058`**。
  - 自动生成多片续报页眉/页脚，并在界面提供实时字节进度条与分片预览。
- **多渠道兼容**：同步支持 **钉钉群机器人（HMAC-SHA256 加签）**、**飞书群机器人（支持签名校验）** 与 **Server酱**。
- **支持一键直达创作**：热点卡片可一键导入「五平台图文卡片工坊」或「洗稿重构工作台」（自动抓取原网页全文）。

### 2. 五平台一键图文与卡片工坊（v2 双路并行 + 内容驱动引擎）
输入选题标题或框架思路/问答清单，一次性生成紧扣您输入内容的 5 大中国大陆核心自媒体平台差异化作品：

| 平台 | 专项适配能力 | 导出 / 交付形式 |
|---|---|---|
| **小红书** | 严格约束标题 **≤ 20 字**（实时字数校验）、围绕用户提纲/问答定制种草分段 | **1080×1440 (3:4)** 5 套配色 Canvas 卡片（默认「电商通暖橙」品牌暖调）+ **零依赖纯 JS `.zip` 一键打包下载** |
| **抖音** | **60 秒口播分镜脚本**（含时间轴/字幕/镜头提示/字数与时长估算）+ **抖音图文轮播文案** + BGM 建议 | 一键复制提词器口播稿 / 图文页文案 |
| **微信公众号** | **100% 全内联 `style="..."` 富文本排版**（默认「电商通暖橙」+ 3 套经典配色实时切换），粘贴至 `mp.weixin.qq.com` 绝不丢格式 | 一键复制富文本 + 复制 HTML + **900×383 头图 Canvas 实时生成导出 PNG** |
| **百家号** | 自动产出主副 SEO 标题、**8 个动态百度 SEO 长尾词**、Meta 摘要与 FAQ 问答块，自动清理外链与违规导流 | 一键复制合规 SEO 全文 |
| **搜狐号** | 客观深度的 **财经观察口吻**（行业透视 → 实务破局 → 趋势研判 → 观察结语） | 一键复制品牌专栏稿 |

- **大陆平台违禁词 / AI 味体检与一键清理**：覆盖财税红线词（如“合理避税/买票/走私账”）、广告法极限词（如“100%/全网第一/零风险”）、站外导流敏感词（如“加微信/VX/扫码/手机号/外链”）及 AI 味套话（如“总而言之/综上所述/赋能/抓手”），支持一键自动替换清理。
- **13 家主流国产大模型 + 自定义/Ollama + 免 Key 本地引擎 v2**：预置 **智谱 GLM、DeepSeek、通义千问 (Qwen)、Kimi (Moonshot)、豆包 (Doubao)、文心一言 (百度千帆 v2)、腾讯混元、讯飞星火、MiniMax、阶跃星辰、百川智能、硅基流动、零一万物** 及自定义/本地 Ollama；采用 **双路并行结构化生成 + 状态机 JSON 自动修复 + 一键连通性测试**，彻底解决智谱 GLM 等模型的长 JSON 截断与解析失败问题。

### 3. 一键洗稿重构工作台（v2 内容忠实引擎）
- **双输入方式**：支持输入网页 URL 自动抓取提取正文（兼容公众号 `#js_content`、`<article>` 等容器，内置基础 SSRF 防护），或直接粘贴原文；从热点雷达跳转时自动尝试抓取原文全文。
- **4 种重构模式 + 换一版写法**：
  1. **深度原创重构**：紧扣原文真实主题、文号与数据，打散段落骨架与句式逻辑，追求高原创度。
  2. **去 AI 味（真人财税口吻）**：清除公文腔与大模型套话，改写为一线电商财税顾问大白话。
  3. **爆款骨架仿写**：提炼原文最具冲击力的数字/政策钩子，按编号看点重写高完读稿。
  4. **转向开票 SaaS 视角**：先讲清原文真实事件，再自然过渡到多平台/多主体聚合开票与自动红冲价值。
- **中文 4-gram 原创度与重合率计算**：实时展示原创度(%)、4-gram 重合率(%)、Jaccard 相似度(%)，并在重构稿中**黄色高亮标出所有连续重合片段**；支持手动修改后重算，一键转入「五平台图文工坊」。

---

## 快速开始（零 `npm install`）

> 运行环境要求：**Node.js >= 22.5.0**（使用原生 `node:sqlite` 与原生 `fetch`）

### Linux / macOS
```bash
cd taxmedia-studio
chmod +x start.sh
./start.sh
```

### Windows
双击运行 `taxmedia-studio\start.bat`，或在终端执行：
```cmd
cd taxmedia-studio
start.bat
```

启动后浏览器访问：`http://localhost:3860`

### Docker / Docker Compose 部署
```bash
cd taxmedia-studio
cp .env.example .env   # 按需填写 WECOM_WEBHOOK 或大模型 API Key（不填也可直接用）
docker compose up -d --build
```
SQLite 数据库文件会持久化在 `./data/taxmedia.db`。

---

## GitHub Actions 每日定时推送企业微信（北京时间 08:30）

仓库根目录已配置 `.github/workflows/daily-finance-news.yml`，每天 **北京时间 08:30（UTC `30 0 * * *`）** 自动在 `taxmedia-studio/` 目录执行 `node scripts/daily-push-cli.mjs`。

### 配置步骤
1. 在企业微信群中右键 →「添加群机器人」→ 复制 Webhook 地址（形如 `https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xxxx`）。
2. 打开本 GitHub 仓库 → **Settings → Secrets and variables → Actions → New repository secret**。
3. 新增 Secret：
   - Name: `WECOM_WEBHOOK`
   - Secret: 粘贴你的企业微信群机器人 Webhook 地址
   - （可选）如需同步推送钉钉/飞书/Server酱，可额外配置 `DINGTALK_WEBHOOK`、`DINGTALK_SECRET`、`FEISHU_WEBHOOK`、`FEISHU_SECRET`、`SERVERCHAN_KEY`、`BRAND_NAME`。
4. 在 GitHub 仓库 **Actions → 每日电商财税热点推送（企业微信）** 中可点击 **Run workflow** 手动触发测试（支持勾选 `dry_run` 仅在日志预览分片结果而不真实发群）。

### 本地命令行手动测试推送
```bash
cd taxmedia-studio

# 模拟运行（不发真实 HTTP 请求，在终端打印企业微信 Markdown 与 4096B 分片统计）
node scripts/daily-push-cli.mjs --dry-run

# 离线使用保底情报库模拟运行
node scripts/daily-push-cli.mjs --dry-run --offline

# 配置环境变量后真实推送至企业微信群
WECOM_WEBHOOK="https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=你的KEY" \
  node scripts/daily-push-cli.mjs
```

---

## 运行自动化测试

```bash
cd taxmedia-studio
npm test
# 或直接运行：
node --no-warnings=ExperimentalWarning --test test/*.test.mjs
```

---

## 目录结构

```text
taxmedia-studio/
├── package.json                 # 零外部依赖声明（Node 22 ESM）
├── start.sh / start.bat         # Linux/macOS/Windows 一键启动脚本
├── Dockerfile                   # Node 22 Alpine 极简镜像
├── docker-compose.yml           # 一键编排与 SQLite 持久化挂载
├── .env.example                 # 环境变量模板
├── README.md                    # 中文使用手册
├── NOTICE.md                    # 开源致谢与许可声明
├── scripts/
│   └── daily-push-cli.mjs       # GitHub Actions / cron 每日推送 CLI
├── src/
│   ├── server.mjs               # 纯 Node HTTP API 与静态托管服务
│   ├── db/database.mjs          # 内置 node:sqlite (WAL) 持久化层
│   ├── data/seeds.mjs           # 预置 RSS 源、保底情报库、国产模型预设
│   ├── utils/env.mjs            # 零依赖 .env 加载与北京时间工具
│   └── services/
│       ├── rss.mjs              # 零依赖 RSS 2.0 / Atom XML 解析与抓取
│       ├── scorer.mjs           # 电商财税开票 SaaS 相关性评分与切入角度
│       ├── push.mjs             # 企微 4096B UTF-8 安全分片 & 钉钉/飞书/Server酱
│       ├── llm.mjs              # DeepSeek/通义千问/Kimi/豆包/智谱统一接口
│       ├── compliance.mjs       # 大陆平台违禁词 / AI 味体检与一键清理
│       ├── generator.mjs        # 五平台内容生成与公众号全内联 HTML 渲染
│       ├── ngram.mjs            # 中文 4-gram 原创度与重合片段检测
│       ├── urlFetcher.mjs       # 零依赖网页文章抓取与正文抽取
│       └── rewriter.mjs         # 四模式洗稿重构引擎
├── public/
│   ├── index.html               # 单页工作台入口
│   ├── css/styles.css           # 财经编辑风 SaaS 界面样式
│   └── js/
│       ├── app.js               # 前端交互控制器
│       ├── canvas.js            # 小红书 1080×1440 & 公众号 900×383 Canvas 引擎
│       └── zip.js               # 零依赖纯 JS ZIP 打包器（CRC32 + UTF-8）
└── test/
    └── taxmedia.test.mjs        # 单元与 API 集成测试套件
```

---

## 开源致谢与许可证

本项目采用 **MIT License** 开源，详细致谢与改造说明见 [NOTICE.md](./NOTICE.md)。
