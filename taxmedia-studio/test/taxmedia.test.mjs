import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { TaxMediaDB } from '../src/db/database.mjs';
import { buildCuratedFallbackItems } from '../src/data/seeds.mjs';
import {
  parseFeedXml,
  unwrapArticleUrl,
  parseSinaRollJson,
  parseEastmoneyFastJson,
  parseWscnLivesJson,
  parseChinataxHtmlList,
} from '../src/services/rss.mjs';
import { scoreRadarItem } from '../src/services/scorer.mjs';
import {
  formatWeComDailyMarkdown,
  splitWeComMarkdownByBytes,
  utf8ByteLength,
  signDingTalkUrl,
  signFeishuPayload,
  pushToWeCom,
  pushToDingTalk,
  pushToFeishu,
  pushToServerChan,
  WECOM_MAX_BYTES,
} from '../src/services/push.mjs';
import { auditContent, cleanContent } from '../src/services/compliance.mjs';
import {
  generateFivePlatforms,
  fitXhsTitle,
  renderWechatInlineHtml,
  WECHAT_THEMES,
} from '../src/services/generator.mjs';
import {
  repairJsonText,
  extractJsonObject,
  getPublicProviderList,
  testLlmConnection,
} from '../src/services/llm.mjs';
import { analyzeOriginality } from '../src/services/ngram.mjs';
import { extractArticleFromHtml } from '../src/services/urlFetcher.mjs';
import { rewriteArticle, REWRITE_MODES } from '../src/services/rewriter.mjs';
import { createAppServer } from '../src/server.mjs';
import { buildZipUint8Array } from '../public/js/zip.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STUDIO_ROOT = path.resolve(__dirname, '..');

test('1. node:sqlite TaxMediaDB CRUD & WAL 初始化', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'taxmedia-db-'));
  const dbPath = path.join(tmpDir, 'test.db');
  const db = new TaxMediaDB(dbPath);

  try {
    const sources = db.listRssSources();
    assert.ok(sources.length >= 4, '应预置默认 RSS 订阅源');

    const added = db.addRssSource({
      name: '测试财税源',
      url: 'https://example.com/tax.xml',
      category: '税务政策',
    });
    assert.equal(added.name, '测试财税源');
    assert.equal(db.deleteRssSource(added.id), true);

    const savedItem = db.upsertRadarItem({
      guid: 'guid-test-01',
      title: '国家税务总局数电票授信额度调整通知',
      url: 'https://fgk.chinatax.gov.cn/zcfgk/c100012/c5236067/content.html',
      source: '单元测试',
      published_at: new Date().toISOString(),
      summary: '抖店与拼多多商家关注仅退款红冲和500万临界点',
      score: 92,
      matched_keywords: ['国家税务总局', '数电票', '仅退款'],
      saas_angle: '自动开票与红冲',
      topic_category: '政策风向',
    });
    assert.equal(savedItem.score, 92);
    assert.deepEqual(savedItem.matched_keywords, ['国家税务总局', '数电票', '仅退款']);

    db.setSettings({ brand_name: '测试开票SaaS', daily_top_n: '10' });
    assert.equal(db.getSetting('brand_name'), '测试开票SaaS');
    assert.equal(db.getSetting('daily_top_n'), '10');
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('2. RSS 2.0 / Atom 解析、Bing 重定向直达还原与保底官文链接唯一性', () => {
  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
  <rss version="2.0" xmlns:News="http://www.bing.com/news"><channel><title>财税快讯</title>
    <item>
      <title><![CDATA[国家税务总局发布数电票&amp;金税四期指引]]></title>
      <link>http://www.bing.com/news/apiclick.aspx?ref=FexRss&amp;aid=&amp;url=https%3A%2F%2Fwww.yicai.com%2Fnews%2F10203040.html&amp;mkt=zh-cn</link>
      <News:Source>第一财经</News:Source>
      <description><![CDATA[<p>抖店与拼多多商家需关注<b>仅退款红冲</b>规则。</p>]]></description>
      <pubDate>Sun, 13 Dec 2026 08:00:00 GMT</pubDate>
    </item>
  </channel></rss>`;

  const rssItems = parseFeedXml(rssXml, '测试RSS');
  assert.equal(rssItems.length, 1);
  assert.equal(rssItems[0].title, '国家税务总局发布数电票&金税四期指引');
  assert.equal(rssItems[0].url, 'https://www.yicai.com/news/10203040.html');
  assert.match(rssItems[0].source, /第一财经/);
  assert.match(rssItems[0].summary, /仅退款红冲/);

  assert.equal(
    unwrapArticleUrl('https://www.bing.com/news/apiclick.aspx?url=https%3A%2F%2Ffgk.chinatax.gov.cn%2Fabc.html'),
    'https://fgk.chinatax.gov.cn/abc.html'
  );

  // 校验保底官文库每条链接互不重复且不指向官网首页
  const fallbacks = buildCuratedFallbackItems();
  const urls = fallbacks.map((x) => x.url);
  assert.equal(new Set(urls).size, fallbacks.length, '每条保底官文必须拥有独立专属链接');
  for (const u of urls) {
    assert.notEqual(u, 'https://www.chinatax.gov.cn/', '保底链接不得共用国税总局首页');
    assert.match(u, /^https:\/\/.+\.(html|shtml)$/);
  }

  const atomXml = `<?xml version="1.0" encoding="utf-8"?>
  <feed xmlns="http://www.w3.org/2005/Atom">
    <entry>
      <id>urn:uuid:atom-1</id>
      <title>小规模纳税人500万临界点政策解读</title>
      <link rel="alternate" href="https://example.com/atom1"/>
      <updated>2026-12-13T07:30:00Z</updated>
      <summary>电商多店铺逼近500万临界点注意事项</summary>
    </entry>
  </feed>`;

  const atomItems = parseFeedXml(atomXml, '测试Atom');
  assert.equal(atomItems.length, 1);
  assert.equal(atomItems[0].url, 'https://example.com/atom1');
  assert.match(atomItems[0].title, /500万临界点/);
});

test('2b. 国内实时财经 JSON（新浪/东财/华尔街见闻）与税务局官网 HTML 列表解析', () => {
  const sinaItems = parseSinaRollJson({
    result: {
      data: [
        {
          title: '多地税务局推进数电票合规开票与电商平台涉税信息核验',
          url: 'https://finance.sina.com.cn/jjxw/2026-12-13/doc-demo1.shtml',
          intro: '抖店与拼多多商家关注仅退款红冲',
          ctime: '1765612800',
          media_name: '第一财经',
        },
      ],
    },
  });
  assert.equal(sinaItems.length, 1);
  assert.equal(sinaItems[0].url, 'https://finance.sina.com.cn/jjxw/2026-12-13/doc-demo1.shtml');
  assert.match(sinaItems[0].source, /第一财经/);

  const emItems = parseEastmoneyFastJson({
    data: {
      fastNewsList: [
        {
          code: '20261213100100',
          title: '国家税务总局明确增值税进项发票抵扣新口径',
          summary: '强化电商平台企业涉税信息报送与数电发票归档',
          showTime: '2026-12-13 08:20:00',
        },
      ],
    },
  });
  assert.equal(emItems.length, 1);
  assert.equal(emItems[0].url, 'https://finance.eastmoney.com/a/20261213100100.html');

  const wscnItems = parseWscnLivesJson({
    data: {
      items: [
        {
          id: 998877,
          title: '',
          content_text: '【财政部与国家税务总局发布小微企业增值税延续政策】利好电商与零售商家减负。',
          display_time: 1765612800,
          uri: 'https://wallstreetcn.com/livenews/998877',
        },
      ],
    },
  });
  assert.equal(wscnItems.length, 1);
  assert.equal(wscnItems[0].title, '财政部与国家税务总局发布小微企业增值税延续政策');
  assert.equal(wscnItems[0].url, 'https://wallstreetcn.com/livenews/998877');

  const taxHtml = `<ul>
    <li><a href="./202612/t480001.html">增值税进项发票合规抵扣的相关热点问答</a><span>2026-12-07</span></li>
    <li><a href="./index.html">首页</a></li>
    <li><a href="../zcjd/202611/t479999.html">境内单位代扣代缴自然人增值税的相关热点问答</a><span>2026-11-10</span></li>
  </ul>`;
  const taxItems = parseChinataxHtmlList(
    taxHtml,
    'https://shanghai.chinatax.gov.cn/zcfw/rdwd/index.html',
    '上海市税务局 · 热点问答'
  );
  assert.equal(taxItems.length, 2);
  assert.equal(taxItems[0].url, 'https://shanghai.chinatax.gov.cn/zcfw/rdwd/202612/t480001.html');
  assert.equal(taxItems[1].url, 'https://shanghai.chinatax.gov.cn/zcfw/zcjd/202611/t479999.html');
});

test('3. 电商财务开票 SaaS 相关性打分与切入角度生成', () => {
  const highItem = scoreRadarItem({
    title: '国家税务总局数电票新动向：抖店拼多多仅退款红冲与金税四期500万临界点核查',
    summary: '电商财务需重点关注红字信息确认单、未开票收入与授信额度管理',
    published_at: new Date().toISOString(),
  });
  const lowItem = scoreRadarItem({
    title: '某城市周末马拉松赛事交通管制通告',
    summary: '请市民提前规划出行路线',
    published_at: new Date().toISOString(),
  });

  assert.ok(highItem.score >= 85, `高相关条目应高分，实际为 ${highItem.score}`);
  assert.ok(lowItem.score <= 15, `无关条目应低分，实际为 ${lowItem.score}`);
  assert.ok(highItem.matched_keywords.includes('数电票'));
  assert.ok(highItem.saas_angle.includes('SaaS'));
});

test('4. 企业微信 Markdown 严格 4096 字节（UTF-8）自动安全分片防 errcode 40058', async () => {
  // 构造超过 11,000 UTF-8 字节的多条中文 + Emoji 日报
  const manyItems = Array.from({ length: 24 }, (_, idx) =>
    scoreRadarItem({
      guid: `big-${idx}`,
      title: `第${idx + 1}条：国家税务总局数电票与抖店拼多多仅退款红冲实务预警🚀（连续12个月500万临界点专项排查）`,
      url: `https://www.chinatax.gov.cn/news/${idx + 1}`,
      summary:
        '大促爆单期间高频出现买家申请蓝字数电票后又发起仅退款的场景，若财务未及时发起红字信息确认单开具红字发票冲减销项，极易造成账面收入虚高与多缴税款。',
      published_at: new Date().toISOString(),
    })
  );

  const md = formatWeComDailyMarkdown(manyItems, { brandName: '电商通开票SaaS' });
  assert.ok(utf8ByteLength(md) > WECOM_MAX_BYTES * 2, '测试日报应远超 4096 字节以触发多分片');

  const chunks = splitWeComMarkdownByBytes(md, WECOM_MAX_BYTES);
  assert.ok(chunks.length >= 3, `应至少分为 3 片，实际 ${chunks.length} 片`);

  for (let i = 0; i < chunks.length; i++) {
    const bytes = utf8ByteLength(chunks[i]);
    assert.ok(
      bytes <= WECOM_MAX_BYTES,
      `第 ${i + 1} 片字节数 ${bytes} 超过企业微信 4096 字节上限！`
    );
    assert.equal(chunks[i].includes('\uFFFD'), false, '分片中不得出现残缺 UTF-8 替代字符');
    // 验证 <font> 标签成对闭合
    const openFonts = (chunks[i].match(/<font\s+color="[^"]+">/g) || []).length;
    const closeFonts = (chunks[i].match(/<\/font>/g) || []).length;
    assert.equal(openFonts, closeFonts, `第 ${i + 1} 片 <font> 标签未闭合 (${openFonts} vs ${closeFonts})`);
  }

  // 测试超长单行（含 4 字节 Emoji 与 <font> 标签）切分安全性
  const hugeLine = `<font color="warning">${'电商数电票仅退款红冲预警🔥'.repeat(220)}</font>`;
  assert.ok(utf8ByteLength(hugeLine) > 6000);
  const lineChunks = splitWeComMarkdownByBytes(hugeLine, WECOM_MAX_BYTES);
  assert.ok(lineChunks.length >= 2);
  for (const lc of lineChunks) {
    assert.ok(utf8ByteLength(lc) <= WECOM_MAX_BYTES);
    assert.equal(lc.includes('\uFFFD'), false);
    const o = (lc.match(/<font\s+color="[^"]+">/g) || []).length;
    const c = (lc.match(/<\/font>/g) || []).length;
    assert.equal(o, c);
  }

  // 模拟真实 HTTP 调用验证 pushToWeCom 分片发送
  const sentPayloads = [];
  const mockFetch = async (_url, init) => {
    sentPayloads.push(JSON.parse(init.body));
    return {
      ok: true,
      status: 200,
      json: async () => ({ errcode: 0, errmsg: 'ok' }),
    };
  };

  const pushRes = await pushToWeCom({
    webhook: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=mock-key',
    markdown: md,
    dryRun: false,
    delayMs: 0,
    fetchImpl: mockFetch,
  });

  assert.equal(pushRes.ok, true);
  assert.equal(sentPayloads.length, chunks.length);
  for (const p of sentPayloads) {
    assert.equal(p.msgtype, 'markdown');
    assert.ok(utf8ByteLength(p.markdown.content) <= WECOM_MAX_BYTES);
  }
});

test('5. 钉钉 HMAC-SHA256 加签、飞书加签与 Server酱适配', async () => {
  const signed = signDingTalkUrl(
    'https://oapi.dingtalk.com/robot/send?access_token=abc',
    'SECtestsecret123',
    1700000000000
  );
  assert.match(signed, /timestamp=1700000000000/);
  assert.match(signed, /sign=[A-Za-z0-9%]+/);

  const fsSign = signFeishuPayload('feishu-sec', 1700000000);
  assert.equal(fsSign.timestamp, '1700000000');
  assert.ok(fsSign.sign.length > 20);

  const dtDry = await pushToDingTalk({
    webhook: 'https://oapi.dingtalk.com/robot/send?access_token=abc',
    secret: 'SECtest',
    title: '测试',
    markdown: '内容',
    dryRun: true,
  });
  assert.equal(dtDry.ok, true);
  assert.equal(dtDry.signed, true);

  const fsDry = await pushToFeishu({
    webhook: 'https://open.feishu.cn/open-apis/bot/v2/hook/abc',
    secret: 'sec',
    title: '测试',
    markdown: '内容',
    dryRun: true,
  });
  assert.equal(fsDry.ok, true);

  const scDry = await pushToServerChan({
    sendKey: 'SCT12345',
    title: '测试',
    markdown: '内容',
    dryRun: true,
  });
  assert.equal(scDry.ok, true);
});

test('6. 五平台一键图文生成（免 Key 本地引擎）及专项规范校验', async () => {
  const longTitle = '抖店拼多多大促后买家仅退款导致已开蓝字数电票跨月红冲多缴税全流程实操避坑指南';
  assert.ok([...fitXhsTitle(longTitle)].length <= 20, '小红书标题必须严格 <= 20 字');

  const res = await generateFivePlatforms({
    title: longTitle,
    outline: '1. 仅退款不红冲白缴税\n2. 个人与企业抬头红冲区别\n3. 开票SaaS自动联动红冲',
    brandName: '电商通开票SaaS',
    wechatTheme: 'crimson',
  });

  assert.equal(res.provider, 'local');
  const p = res.platforms;

  // 小红书
  assert.ok([...p.xiaohongshu.title].length <= 20);
  assert.ok(p.xiaohongshu.cards.length >= 4);

  // 抖音
  assert.equal(p.douyin.spokenScript60s.segments.length, 4);
  assert.ok(p.douyin.carouselSlides.length >= 4);

  // 微信公众号全内联 style（无 <style> 标签）
  assert.equal(p.wechat.html.includes('<style'), false, '公众号 HTML 不得依赖 <style> 标签');
  assert.match(p.wechat.html, /style="[^"]*font-family:/);
  assert.equal(p.wechat.coverSpec.width, 900);
  assert.equal(p.wechat.coverSpec.height, 383);

  const blueHtml = renderWechatInlineHtml(p.wechat, 'blue');
  assert.match(blueHtml, /#1D4ED8/);

  // 百家号 SEO + 合规清理
  assert.ok(p.baijiahao.seoKeywords.length >= 6);
  assert.equal(/https?:\/\//.test(p.baijiahao.body), false, '百家号正文不得含外链');

  // 搜狐号财经观察
  assert.match(p.sohu.title, /财经观察/);
});

test('7. 大陆平台违禁词 / AI 味体检与一键清理', () => {
  const riskyText =
    '总而言之，我们全网第一的开票工具能帮你合理避税，100%通过金税四期稽查！加微信 13800138000 或访问 https://evil.example.com 扫码领取，深度赋能全链路闭环！';

  const audit = auditContent(riskyText, { platform: 'baijiahao' });
  assert.ok(audit.complianceScore < 50, '高风险文案合规分应显著偏低');
  assert.ok(audit.aiFlavorIndex >= 25, '应检出 AI 味');
  assert.ok(audit.issues.some((i) => i.word === '合理避税'));
  assert.ok(audit.issues.some((i) => i.word === '加微信'));

  const cleaned = cleanContent(riskyText, {
    platform: 'baijiahao',
    cleanCompliance: true,
    cleanAiFlavor: true,
    stripUrls: true,
  });

  assert.ok(cleaned.replacedCount >= 6);
  assert.equal(cleaned.cleaned.includes('合理避税'), false);
  assert.equal(cleaned.cleaned.includes('13800138000'), false);
  assert.equal(cleaned.cleaned.includes('https://evil.example.com'), false);
  assert.equal(cleaned.cleaned.includes('总而言之'), false);
  assert.ok(cleaned.afterAudit.complianceScore > audit.complianceScore);
});

test('8. 中文 4-gram 原创度计算、HTML 正文抽取与 4 模式洗稿重构', async () => {
  const sample =
    '随着国家税务总局全面推进数电票和金税四期以数治税，越来越多抖店和拼多多商家发现过去的粗放财务处理已经行不通了。总而言之，遇到大促后的大量仅退款订单，财务如果没有及时核对已开具的蓝字数电票并红冲，就会白白多缴增值税。';

  // 自身比对重合率应为 100%，原创度 0%
  const selfCheck = analyzeOriginality(sample, sample, { n: 4 });
  assert.equal(selfCheck.overlapRate, 100);
  assert.equal(selfCheck.originalityRate, 0);

  // 4 种重构模式全部验证
  for (const mode of Object.keys(REWRITE_MODES)) {
    const res = await rewriteArticle({
      originalText: sample,
      sourceTitle: '电商财务数电票误区',
      mode,
      brandName: '电商通开票SaaS',
    });
    assert.equal(res.mode, mode);
    assert.ok(res.rewrittenText.length >= 120);
    assert.ok(
      res.ngram.originalityRate >= 70,
      `模式 ${mode} 原创度应 >= 70%，实际为 ${res.ngram.originalityRate}%`
    );
  }

  // HTML 正文抽取测试（模拟微信公众号 #js_content）
  const mockHtml = `<html><head><title>测试公众号文章</title></head><body>
    <nav>导航菜单</nav>
    <h1 id="activity-name">抖店仅退款红冲实务拆解</h1>
    <div id="js_content">
      <p>第一段：数电票取消了传统作废功能，抖店和拼多多商家遇到买家仅退款必须走红字信息确认单流程，避免白白多缴增值税与企业所得税。</p>
      <p>第二段：通过多店铺聚合开票SaaS监听售后单状态，可在确认收货后自动蓝票开具、退单后自动触发红冲任务并归档XML源文件。</p>
    </div>
    <script>console.log("noise")</script>
  </body></html>`;
  const extracted = extractArticleFromHtml(mockHtml, 'https://mp.weixin.qq.com/s/demo');
  assert.equal(extracted.title, '抖店仅退款红冲实务拆解');
  assert.match(extracted.content, /红字信息确认单/);
  assert.equal(extracted.content.includes('console.log'), false);
});

test('9. 零依赖纯 JS ZIP 打包器（UTF-8 中文文件名 + CRC32 真实解压验证）', () => {
  const fakePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
  const zipBytes = buildZipUint8Array([
    { name: '01_小红书卡片_cover.png', data: fakePng },
    { name: '00_小红书文案与标签.txt', data: '抖店仅退款数电票红冲指南\n#电商财务 #数电票' },
  ]);

  // 校验 ZIP 头部魔数 PK\x03\x04
  assert.equal(zipBytes[0], 0x50);
  assert.equal(zipBytes[1], 0x4b);
  assert.equal(zipBytes[2], 0x03);
  assert.equal(zipBytes[3], 0x04);

  // 写入临时文件并用 Python 标准库 zipfile 校验 CRC32 与 UTF-8 文件名解码
  const tmpFile = path.join(os.tmpdir(), `taxmedia-test-${Date.now()}.zip`);
  fs.writeFileSync(tmpFile, zipBytes);
  try {
    const pyOut = execFileSync(
      'python3',
      [
        '-c',
        `import zipfile, json, sys
with zipfile.ZipFile(sys.argv[1], 'r') as zf:
    assert zf.testzip() is None, 'CRC check failed'
    names = zf.namelist()
    txt = zf.read('00_小红书文案与标签.txt').decode('utf-8')
    print(json.dumps({'names': names, 'txt': txt}, ensure_ascii=False))`,
        tmpFile,
      ],
      { encoding: 'utf8' }
    );
    const parsed = JSON.parse(pyOut);
    assert.deepEqual(parsed.names, ['01_小红书卡片_cover.png', '00_小红书文案与标签.txt']);
    assert.match(parsed.txt, /抖店仅退款/);
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
});

test('10. HTTP API 集成测试与前端静态资源服务', async () => {
  const { server } = createAppServer({ dbPath: ':memory:' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const health = await fetch(`${base}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.activeEngine.provider, 'local');

    const radar = await fetch(`${base}/api/radar/items`).then((r) => r.json());
    assert.equal(radar.ok, true);
    assert.ok(radar.items.length >= 6, '首次启动应自动初始化内置电商财税情报');

    const preview = await fetch(`${base}/api/radar/preview-push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ top: 8 }),
    }).then((r) => r.json());
    assert.equal(preview.ok, true);
    assert.ok(preview.chunks.every((c) => c.bytes <= WECOM_MAX_BYTES));

    const dryPush = await fetch(`${base}/api/radar/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channels: ['wecom', 'dingtalk'], dryRun: true }),
    }).then((r) => r.json());
    assert.equal(dryPush.ok, true);
    assert.equal(dryPush.results.length, 2);

    const studio = await fetch(`${base}/api/studio/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: '500万临界点电商多店铺合规开票指南',
        outline: '滚动12个月计算\n进项测算\n聚合开票SaaS预警',
      }),
    }).then((r) => r.json());
    assert.equal(studio.ok, true);
    assert.ok(studio.projectId > 0);
    assert.ok([...studio.platforms.xiaohongshu.title].length <= 20);

    const rewrite = await fetch(`${base}/api/rewrite/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        originalText:
          '电商商家在金税四期下要重视数电票额度管理，抖店与拼多多仅退款订单已开发票必须及时红冲，避免多缴增值税。',
        mode: 'saas_pivot',
      }),
    }).then((r) => r.json());
    assert.equal(rewrite.ok, true);
    assert.ok(rewrite.ngram.originalityRate >= 65);

    // 验证配置保存与密钥脱敏返回
    const saveSettings = await fetch(`${base}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        brand_name: '电商通Pro',
        wecom_webhook: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=1234567890abcdef',
      }),
    }).then((r) => r.json());
    assert.equal(saveSettings.ok, true);
    assert.equal(saveSettings.configured.wecom_webhook, true);
    assert.match(saveSettings.settings.wecom_webhook, /••••/);

    // 静态页面验证
    const html = await fetch(`${base}/`).then((r) => r.text());
    assert.match(html, /电商通开票/);
    assert.match(html, /电商通暖橙/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('11. CLI 脚本 daily-push-cli.mjs --dry-run --offline 端到端验证', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'taxmedia-cli-'));
  const tmpDb = path.join(tmpDir, 'cli.db');
  try {
    const out = execFileSync(
      process.execPath,
      ['--no-warnings=ExperimentalWarning', 'scripts/daily-push-cli.mjs', '--dry-run', '--offline', '--top=8'],
      {
        cwd: STUDIO_ROOT,
        env: { ...process.env, TAXMEDIA_DB_PATH: tmpDb },
        encoding: 'utf8',
      }
    );
    assert.match(out, /企微安全分片统计/);
    assert.match(out, /渠道=wecom 状态=成功/);
    assert.match(out, /每日电商财税热点与开票SaaS选题雷达/);
  } finally {
    fs.rmSync(tmpDir, { force: true, recursive: true });
  }
});

test('12. LLM JSON 状态机容错修复（裸换行/推理标签/尾逗号/轻微截断）与 14+ 国产大模型预置', () => {
  const providers = getPublicProviderList();
  assert.ok(providers.length >= 15, `应预置至少 15 个引擎入口，实际为 ${providers.length}`);
  const ids = new Set(providers.map((p) => p.id));
  for (const required of [
    'local',
    'zhipu',
    'deepseek',
    'qwen',
    'kimi',
    'doubao',
    'ernie',
    'hunyuan',
    'spark',
    'minimax',
    'stepfun',
    'baichuan',
    'siliconflow',
    'yi',
    'custom',
  ]) {
    assert.ok(ids.has(required), `缺少预置模型厂商: ${required}`);
  }

  // 模拟智谱 GLM / 推理模型返回带 <think>、代码块、字符串内裸换行与尾逗号的非标准 JSON
  const messyJson = `<think>先分析用户需求并组织五平台结构...</think>
\`\`\`json
{
  "title": "电商聚合开票实操",
  "body": "第一行核心结论
第二行带\t缩进细节",
  "tags": ["#数电票", "#电商通开票",],
}
\`\`\``;
  const parsed = extractJsonObject(messyJson);
  assert.ok(parsed, '应成功解析含推理标签与裸换行的非标准 JSON');
  assert.equal(parsed.title, '电商聚合开票实操');
  assert.match(parsed.body, /第一行核心结论\n第二行带\t缩进细节/);
  assert.deepEqual(parsed.tags, ['#数电票', '#电商通开票']);

  // 模拟轻微 max_tokens 截断闭合修复
  const truncated = '{"wechat":{"title":"合并开票攻略","checklist":["多平台归集","自动红冲"';
  const repaired = repairJsonText(truncated);
  const parsedTruncated = JSON.parse(repaired);
  assert.equal(parsedTruncated.wechat.title, '合并开票攻略');
  assert.equal(parsedTruncated.wechat.checklist.length, 2);
});

test('13. 智谱 GLM 双路并行五平台生成（含字符串内裸换行 JSON 容错）无降级验收', async () => {
  let callCount = 0;
  const mockZhipuFetch = async (url, init) => {
    callCount += 1;
    assert.match(url, /open\.bigmodel\.cn\/api\/paas\/v4\/chat\/completions/);
    const reqBody = JSON.parse(init.body);
    assert.equal(reqBody.model, 'glm-4-plus');
    const userPrompt = reqBody.messages[1].content;

    if (userPrompt.includes('"xiaohongshu"')) {
      // 故意在字符串中嵌入裸换行与尾逗号，验证无需降级到本地引擎
      const batchA = `{
  "xiaohongshu": {
    "title": "多店铺聚合开票太香了",
    "body": "很多电商老板每天都在问：多平台怎么一起开票？
其实天猫、淘宝、京东、拼多多、抖音、小红书、得物现在一套系统就能统一聚合！",
    "tags": ["#电商通开票", "#聚合开票", "#数电票"],
    "cards": [
      {"type":"cover","badge":"智谱实测","title":"多店铺聚合开票太香了","subtitle":"7大平台一站搞定"},
      {"type":"pain","badge":"高频痛点","title":"切后台开票太崩溃","points":["多平台来回登录","中间号频繁掉线","退单漏红冲"]},
      {"type":"steps","badge":"落地方案","title":"三步跑通聚合开票","steps":["接入多平台店铺","开启中间号24小时在线","启用合并开票与自动红冲"]}
    ]
  },
  "douyin": {
    "title": "多平台多主体怎么稳定开票？",
    "segments": [
      {"timeRange":"0-5秒","role":"强钩子","spokenText":"开五家网店的老板注意了，还在一个个后台切着开票吗？","subtitleCue":"别再切后台开票","visualCue":"切后台录屏"},
      {"timeRange":"5-30秒","role":"核心答疑","spokenText":"支持天猫京东拼多多抖音小红书得物多平台聚合，多主体配中间号24小时不掉线，还能合并开票。","subtitleCue":"24小时不掉线+合并开票","visualCue":"系统功能演示"}
    ],
    "carouselSlides": [
      {"page":1,"headline":"多平台能聚合吗？","copy":"支持天猫、淘宝、京东、拼多多、抖音、小红书、得物"},
      {"page":2,"headline":"多主体会掉线吗？","copy":"独立中间号保持24小时稳定在线"},
      {"page":3,"headline":"支持合并开票吗？","copy":"同买家多笔订单一键合并开具"}
    ],
    "bgmSuggestion": "轻快商务节奏",
    "tags": ["#电商财务", "#聚合开票"]
  },
}`;
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ model: 'glm-4-plus', choices: [{ message: { content: batchA }, finish_reason: 'stop' }] }),
      };
    }

    const batchB = `\`\`\`json
{
  "wechat": {
    "title": "多平台多主体电商聚合开票深度答疑",
    "digest": "一次讲透7大电商平台聚合、中间号24小时在线与合并开票实务。",
    "lead": "经营多店铺的电商团队，最头疼的莫过于跨平台切后台和主体频繁掉线。",
    "sections": [
      {"heading":"一、多平台聚合覆盖哪些渠道","paragraphs":["目前可直接聚合天猫、淘宝、京东、拼多多、抖音、小红书与得物订单。"],"bullets":["统一抓取开票申请","自动回传发票"]}
    ],
    "comparisonRows": [
      {"dimension":"多主体在线","manual":"频繁人脸扫码掉线","saas":"中间号24小时稳定在线"},
      {"dimension":"合并开票","manual":"手工核对金额易错","saas":"系统一键合并开票"}
    ],
    "checklist": ["核对多平台授权", "开启中间号托管", "配置合并开票规则"],
    "cta": "欢迎留言交流你的多店铺开票场景。"
  },
  "baijiahao": {
    "title": "电商聚合开票软件怎么选？多平台多主体合并开票指南",
    "alternativeTitles": ["多平台聚合开票支持哪些电商渠道？"],
    "seoKeywords": ["电商聚合开票", "多主体开票不掉线", "合并开票", "抖店数电票", "拼多多自动开票", "电商通开票"],
    "metaDescription": "详解天猫淘宝京东拼多多抖音小红书得物多平台聚合开票与多主体中间号稳定方案。",
    "body": "## 多平台聚合能力\\n支持主流7大电商平台自动抓单与回传。\\n## 多主体与合并开票\\n配合中间号24小时在线，支持同抬头合并开票。"
  },
  "sohu": {
    "title": "财经观察｜多平台多主体聚合开票如何成为电商财税新基建",
    "lead": "跨平台经营常态化背景下，开票效率正直接决定店铺体验分与财税合规底线。",
    "body": "### 行业透视\\n全渠道商家往往同时运营天猫、抖音、小红书与得物店铺，传统人工切主体开票已难以为继。",
    "tags": ["财经观察", "电商财税", "数电票"]
  }
}
\`\`\``;
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ model: 'glm-4-plus', choices: [{ message: { content: batchB }, finish_reason: 'stop' }] }),
    };
  };

  const res = await generateFivePlatforms({
    title: '电商聚合开票',
    outline: '可聚合多平台吗？答：支持天猫淘宝京东拼多多抖音小红书得物\n可以聚合多主体吗？答：有中间号24小时不掉线\n可以合并开票吗？答：可以合并开票',
    brandName: '电商通开票',
    wechatTheme: 'warm',
    settings: {
      llm_provider: 'zhipu',
      llm_api_key: 'mock-zhipu-key',
      llm_model: 'glm-4-plus',
    },
    fetchImpl: mockZhipuFetch,
  });

  assert.equal(callCount, 2, '应使用双路并行（A路+B路共2次调用）生成五平台内容');
  assert.equal(res.provider, 'zhipu', '不应错误降级为 local');
  assert.equal(res.fallbackNotice, '', '智谱成功返回时不应出现降级提示');
  assert.equal(res.platforms.xiaohongshu.title, '多店铺聚合开票太香了');
  assert.match(res.platforms.xiaohongshu.body, /小红书、得物/);
  assert.match(res.platforms.wechat.html, /#E0651A/, '默认暖橙主题主色应生效');
  assert.match(res.platforms.wechat.html, /#FDF5EC/, '默认暖橙主题浅底色应生效');
  assert.match(res.platforms.sohu.title, /财经观察/);
});

test('14. 本地五平台引擎 v2 内容差异化验证（自定义问答 FAQ vs 政策专题，拒绝千篇一律）', async () => {
  const faqRes = await generateFivePlatforms({
    title: '电商聚合开票',
    outline: [
      '可聚合多平台吗？答：可以聚合多平台，目前支持天猫、淘宝、京东、拼多多、抖音、小红书、得物等平台',
      '可以聚合多主体吗？答：可以聚合多主体，有中间号，24小时不掉线',
      '可以合并开票吗？答：可以合并开票',
    ].join('\n'),
    brandName: '电商通开票',
    wechatTheme: 'warm',
    tone: '爆款种草',
  });

  const policyRes = await generateFivePlatforms({
    title: '平潭综合实验区货物进出口税收政策解读',
    outline: [
      '1. 财政部、海关总署、税务总局联合调整平潭货物进出口免税保税口径',
      '2. 跨境电商与贸易企业须严格核对报关单与进出境涉税凭证',
      '3. 财务团队提前建立跨境单证与数电票电子台账',
    ].join('\n'),
    brandName: '电商通开票',
    wechatTheme: 'warm',
    tone: '专业实战',
  });

  // 验证 FAQ 场景忠实反映用户输入的问答、平台与卖点
  assert.match(faqRes.platforms.xiaohongshu.body, /得物/);
  assert.match(faqRes.platforms.xiaohongshu.body, /中间号/);
  assert.match(faqRes.platforms.xiaohongshu.body, /合并开票/);
  assert.match(faqRes.platforms.wechat.html, /24小时不掉线/);
  assert.match(faqRes.platforms.baijiahao.body, /天猫/);
  assert.match(faqRes.platforms.douyin.spokenScript60s.fullScript, /合并开票/);

  // 验证政策专题场景忠实反映平潭进出口主题，绝不串台出现无关卖点
  assert.match(policyRes.platforms.xiaohongshu.body, /平潭/);
  assert.match(policyRes.platforms.wechat.html, /平潭/);
  assert.equal(policyRes.platforms.xiaohongshu.body.includes('中间号'), false, '不同选题不应串台出现中间号');
  assert.equal(policyRes.platforms.xiaohongshu.body.includes('得物'), false, '不同选题不应串台出现得物');

  // 两篇产出之间 4-gram 重合度应明显偏低（真正做到按内容定制）
  const crossCheck = analyzeOriginality(
    faqRes.platforms.xiaohongshu.body,
    policyRes.platforms.xiaohongshu.body,
    { n: 4 }
  );
  assert.ok(
    crossCheck.overlapRate < 30,
    `两篇不同选题的小红书正文不应高度雷同，当前重合率 ${crossCheck.overlapRate}%`
  );

  // 同选题切换 variation 变体应产生不同开头与角度
  const faqVar1 = await generateFivePlatforms({
    title: '电商聚合开票',
    outline: '可聚合多平台吗？答：支持天猫淘宝京东拼多多抖音小红书得物\n可以合并开票吗？答：可以合并开票',
    brandName: '电商通开票',
    variation: 1,
  });
  assert.notEqual(
    faqVar1.platforms.xiaohongshu.body,
    faqRes.platforms.xiaohongshu.body,
    '点击“换一版角度重写”后内容应发生变化'
  );
});

test('15. 本地洗稿引擎 v2 内容忠实与四模式差异化验证（彻底消除固定套话）', async () => {
  const pingtanArticle = `关于调整平潭综合实验区货物进出口税收政策的通知（财关税〔2026〕8号）
为进一步支持平潭综合实验区高水平开放，财政部、海关总署、税务总局联合印发通知，明确对经平潭一线进境并符合条件的生产性货物继续实施免税或保税监管，对区内外销环节按规定补征进口环节增值税和消费税。

【SaaS切入】建议对接数电票自动开票。`;

  const xinhuaduArticle = `新华都公告称，下属子公司在例行税务自查中发现历史年度账务及进项归集口径存在偏差，需补缴税款及滞纳金共计5507.67万元，目前相关款项已按要求缴纳入库，预计将计入当期损益并对归母净利润产生阶段性影响。`;

  const bannedCannedPhrases = ['干了快八年服装店盘账', '月销200万', 'A店B店'];

  for (const mode of Object.keys(REWRITE_MODES)) {
    const resA = await rewriteArticle({
      originalText: pingtanArticle,
      sourceTitle: '关于调整平潭综合实验区货物进出口税收政策的通知',
      mode,
      brandName: '电商通开票',
    });
    const resB = await rewriteArticle({
      originalText: xinhuaduArticle,
      sourceTitle: '新华都：子公司补缴税款及滞纳金5507.67万元',
      mode,
      brandName: '电商通开票',
    });

    for (const banned of bannedCannedPhrases) {
      assert.equal(resA.rewrittenText.includes(banned), false, `模式 ${mode} 不应残留旧版套话 ${banned}`);
      assert.equal(resB.rewrittenText.includes(banned), false, `模式 ${mode} 不应残留旧版套话 ${banned}`);
    }

    assert.match(resA.rewrittenText, /平潭/, `平潭政策洗稿(${mode})必须保留真实核心主题“平潭”`);
    assert.match(resB.rewrittenText, /新华都|5507\.67万元/, `新华都补税洗稿(${mode})必须保留真实主体与关键金额`);

    const cross = analyzeOriginality(resA.rewrittenText, resB.rewrittenText, { n: 4 });
    assert.ok(
      cross.overlapRate < 45,
      `两篇完全不同文章在模式 ${mode} 下洗稿输出不应雷同，当前重合率 ${cross.overlapRate}%`
    );
  }

  // 验证同一文章在不同模式间输出显著不同
  const m1 = await rewriteArticle({ originalText: xinhuaduArticle, mode: 'deep_original', brandName: '电商通开票' });
  const m2 = await rewriteArticle({ originalText: xinhuaduArticle, mode: 'de_ai', brandName: '电商通开票' });
  const m3 = await rewriteArticle({ originalText: xinhuaduArticle, mode: 'viral_structure', brandName: '电商通开票' });
  const m4 = await rewriteArticle({ originalText: xinhuaduArticle, mode: 'saas_pivot', brandName: '电商通开票' });
  assert.equal(new Set([m1.rewrittenText, m2.rewrittenText, m3.rewrittenText, m4.rewrittenText]).size, 4);
});

test('16. HTTP API v2 扩展验证（暖橙主题默认、15个模型引擎、/api/settings/test-llm）', async () => {
  const prevBrandEnv = process.env.BRAND_NAME;
  delete process.env.BRAND_NAME;
  const { server } = createAppServer({ dbPath: ':memory:' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const boot = await fetch(`${base}/api/bootstrap`).then((r) => r.json());
    assert.equal(boot.ok, true);
    assert.equal(boot.brandName, '电商通开票');
    assert.ok(boot.providers.length >= 15);
    assert.equal(boot.wechatThemes[0].id, 'warm');

    // 本地模式连通性测试应直接 ok
    const localTest = await fetch(`${base}/api/settings/test-llm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'local' }),
    }).then((r) => r.json());
    assert.equal(localTest.ok, true);
    assert.equal(localTest.provider, 'local');

    // 未填 Key 测试远程模型应给出友好错误提示
    const missingKeyTest = await fetch(`${base}/api/settings/test-llm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'zhipu', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-plus' }),
    }).then((r) => r.json());
    assert.equal(missingKeyTest.ok, false);
    assert.match(missingKeyTest.error, /API Key/);

    // 默认生成公众号暖橙主题
    const studio = await fetch(`${base}/api/studio/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: '电商聚合开票答疑',
        outline: '可以合并开票吗？答：可以合并开票',
      }),
    }).then((r) => r.json());
    assert.equal(studio.ok, true);
    assert.equal(studio.platforms.wechat.theme, 'warm');
    assert.match(studio.platforms.wechat.html, /#E0651A/);

    // 校验 WECHAT_THEMES.warm 配色常量
    assert.equal(WECHAT_THEMES.warm.primary, '#E0651A');
    const connMock = await testLlmConnection(
      { isRemote: true, provider: 'zhipu', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash', apiKey: 'k' },
      {
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ model: 'glm-4-flash', choices: [{ message: { content: 'OK' } }] }),
        }),
      }
    );
    assert.equal(connMock.ok, true);
    assert.match(connMock.message, /连接成功/);
  } finally {
    if (prevBrandEnv !== undefined) process.env.BRAND_NAME = prevBrandEnv;
    await new Promise((resolve) => server.close(resolve));
  }
});

