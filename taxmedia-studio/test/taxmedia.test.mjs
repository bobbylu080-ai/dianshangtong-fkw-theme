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
} from '../src/services/generator.mjs';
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
    assert.match(html, /财税媒工坊/);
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
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
