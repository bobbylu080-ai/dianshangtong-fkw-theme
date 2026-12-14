import { createZipBlob } from './zip.js';
import {
  renderXhsCardToCanvas,
  renderWechatCoverToCanvas,
  canvasToUint8Array,
  downloadBlob,
} from './canvas.js';

/**
 * 电商通开票 · TaxMedia Studio 前端交互控制器（纯原生 ES Modules，零外部依赖）
 */

const state = {
  view: 'radar',
  bootstrap: null,
  radarItems: [],
  selectedRadarIds: new Set(),
  pushPreview: null,
  activeChunkIdx: 0,

  // 五平台工坊状态
  activePlatform: 'xiaohongshu',
  studioData: null, // { platforms, audits, provider, model }
  activeXhsCardIdx: 0,
  xhsThemeId: 'dst_warm',
  douyinSubMode: 'script',
  studioVariation: 0,

  // 洗稿重构状态
  rewriteMode: 'deep_original',
  lastRewrite: null,
  rewriteVariation: 0,
};

const VIEW_HEADERS = {
  radar: {
    title: '每日电商财税热点雷达 & 企业微信推送',
    subtitle: '实时聚合国税总局、上海税局、东方财富、新浪财经与华尔街见闻热点，支持 4096 字节安全分片推送',
  },
  studio: {
    title: '五平台一键图文与卡片工坊',
    subtitle: '紧扣输入标题、问答与提纲定制生成，内置电商通暖橙视觉主题，支持 13 家国产大模型双路并行创作',
  },
  rewrite: {
    title: '一键洗稿重构工作台',
    subtitle: '忠实于原文真实主题与事实，支持自动抓全文、4 种重构模式、换一版写法与中文 4-gram 原创度校验',
  },
  settings: {
    title: '模型接口、推送通道与 RSS 源配置',
    subtitle: '已预置智谱 GLM / DeepSeek / 通义千问 / Kimi / 豆包 / 文心一言 / 腾讯混元 / 讯飞星火等 14+ 引擎及多渠道机器人推送',
  },
};

const STUDIO_PRESETS = {
  qa: {
    title: '电商聚合开票：多平台多主体高频答疑',
    outline: [
      '可聚合多平台吗？答：可以聚合多平台，目前支持天猫、淘宝、京东、拼多多、抖音、小红书、得物等平台',
      '可以聚合多主体吗？答：可以聚合多主体，有中间号，24小时不掉线',
      '可以合并开票吗？答：可以合并开票，也支持超限额自动拆分与售后自动红冲',
    ].join('\n'),
  },
  refund: {
    title: '抖店拼多多仅退款已开蓝字数电票怎么红冲？财务防多缴税实操',
    outline: [
      '1. 买家仅退款后财务不知情，已开蓝票漏红冲导致白白多缴税',
      '2. 数电票取消传统作废功能，无论当月跨月均需走红字信息确认单流程',
      '3. 借助电商通开票实时监听退单状态，一键批量红冲并归档XML',
    ].join('\n'),
  },
  '500w': {
    title: '小规模电商连续12个月逼近500万临界点怎么办？金税四期避坑指南',
    outline: [
      '1. 500万不是按自然年清零，而是连续12个月滚动累计（含未开票收入）',
      '2. 供应链无票采购时被强制升一般纳税人，税负骤增如何提前测算',
      '3. 在430万设预警线，多店铺合规主体分流并用电商通开票统一盯盘',
    ].join('\n'),
  },
};

const REWRITE_SAMPLE = {
  title: '金税四期下电商财务开票的三大常见误区',
  text: `随着国家税务总局全面推进数电票和金税四期以数治税，越来越多抖店、拼多多和淘宝天猫商家发现过去的粗放财务处理已经行不通了。总而言之，很多电商企业仍然存在三大误区：第一，认为消费者不要发票就不用申报收入，长期漏报未开票收入，导致平台流水和增值税申报表差异过大；第二，遇到大促后的大量仅退款订单，财务没有及时核对已开具的蓝字数电票，忘记发起红字信息确认单进行红冲，结果白白多缴增值税；第三，小规模纳税人没有监控连续12个月500万临界点，超标后被强制转为一般纳税人，缺少进项发票导致税负大幅上升。综上所述，值得注意的是，电商商家亟需通过数字化开票系统实现深度赋能，打通订单、资金和发票全链路闭环。`,
};

// -------------------- 通用工具 --------------------

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

async function api(url, { method = 'GET', body } = {}) {
  const opts = { method, headers: {} };
  if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
  if (!res.ok && res.status !== 207) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data;
}

function toast(msg, type = 'info') {
  const container = $('#toast-container');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  const stayMs = Math.min(6200, Math.max(3200, String(msg || '').length * 85));
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, stayMs);
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function copyText(text, label = '内容') {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${label}已复制到剪贴板`, 'success');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    toast(`${label}已复制到剪贴板`, 'success');
  }
}

async function copyRichHtml(html, plainText) {
  try {
    if (window.ClipboardItem && navigator.clipboard?.write) {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plainText || html.replace(/<[^>]+>/g, '')], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      toast('富文本已复制，可直接 Ctrl+V 粘贴到微信公众号后台（保留全套排版）', 'success');
      return;
    }
  } catch {
    // fallback below
  }

  // 非 HTTPS / 旧浏览器兼容：临时挂载可编辑容器选中复制
  const container = document.createElement('div');
  container.contentEditable = 'true';
  container.innerHTML = html;
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  document.body.appendChild(container);
  const range = document.createRange();
  range.selectNodeContents(container);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  document.execCommand('copy');
  sel.removeAllRanges();
  container.remove();
  toast('富文本已复制（兼容模式），可直接粘贴到公众号编辑器', 'success');
}

// -------------------- 视图切换与引导 --------------------

function switchView(viewId) {
  state.view = viewId;
  $$('.nav-item').forEach((btn) => btn.classList.toggle('active', btn.dataset.view === viewId));
  $$('.view-section').forEach((sec) => sec.classList.toggle('active', sec.id === `view-${viewId}`));
  const h = VIEW_HEADERS[viewId] || VIEW_HEADERS.radar;
  $('#page-title').textContent = h.title;
  $('#page-subtitle').textContent = h.subtitle;
  window.scrollTo({ top: 0, behavior: 'instant' });

  if (viewId === 'studio' && !state.studioData) {
    runStudioGenerate();
  }
  if (viewId === 'settings') {
    loadRssSources();
  }
}

async function loadBootstrap() {
  const data = await api('/api/bootstrap');
  state.bootstrap = data;

  $('#sidebar-engine-name').textContent = data.activeEngine.isRemote
    ? `远程模型：${data.activeEngine.providerName || data.activeEngine.provider}`
    : '内置智能引擎 v2（免Key）';
  $('#sidebar-engine-model').textContent = data.activeEngine.model;
  $('#topbar-brand-badge').textContent = `品牌：${data.brandName}`;
  $('#studio-brand').value = data.brandName;

  const studioHint = $('#studio-engine-hint');
  if (studioHint) {
    studioHint.textContent = data.activeEngine.isRemote
      ? `当前已连接远程大模型：${data.activeEngine.providerName}（${data.activeEngine.model}），已启用双路并行深度创作。`
      : '当前使用内容驱动型本地引擎 v2（免Key）；也可在左侧“模型配置”一键接入 13 家国产大模型。';
  }

  updateStats(data.stats);
  populateSettingsForm(data);
}

function updateStats(stats) {
  if (!stats) return;
  $('#stat-radar-total').textContent = stats.radarTotal ?? 0;
  $('#stat-radar-high').textContent = stats.highScoreRadar ?? 0;
  $('#stat-studio-total').textContent = stats.studioTotal ?? 0;
  $('#stat-push-total').textContent = stats.pushTotal ?? 0;
}

// -------------------- 模块一：热点雷达 & 企微推送 --------------------

async function loadRadarItems() {
  const q = encodeURIComponent($('#radar-search').value.trim());
  const cat = encodeURIComponent($('#radar-category').value);
  const minScore = $('#radar-min-score').value;
  const data = await api(`/api/radar/items?minScore=${minScore}&category=${cat}&search=${q}&limit=40`);
  state.radarItems = data.items || [];

  // 默认勾选前 6 条高分热点用于企微推送预览
  if (state.selectedRadarIds.size === 0) {
    state.radarItems.slice(0, 6).forEach((item) => state.selectedRadarIds.add(item.id));
  }
  renderRadarList();
  await refreshPushPreview();
}

function renderRadarList() {
  const listEl = $('#radar-list');
  if (!state.radarItems.length) {
    listEl.innerHTML = `<div style="padding: 28px; text-align: center; color: var(--muted);">暂无符合筛选条件的热点，可降低最低评分或点击上方“立即抓取实时热点”。</div>`;
    return;
  }

  listEl.innerHTML = state.radarItems
    .map((item) => {
      const checked = state.selectedRadarIds.has(item.id) ? 'checked' : '';
      const scoreBadgeClass =
        item.score >= 60 ? 'badge-red' : item.score >= 40 ? 'badge-amber' : 'badge-blue';
      const sourceBadge = item.is_fallback
        ? `<span class="badge badge-gray">保底研报库</span>`
        : `<span class="badge badge-green">实时热点</span>`;
      const kwHtml = (item.matched_keywords || [])
        .map((k) => `<span class="kw-chip">${escapeHtml(k)}</span>`)
        .join('');
      const dateStr = item.published_at ? item.published_at.slice(0, 16).replace('T', ' ') : '';

      return `
        <article class="radar-card" data-id="${item.id}">
          <div class="radar-card-top">
            <div class="radar-check-title">
              <input type="checkbox" class="radar-select-cb" data-id="${item.id}" ${checked} aria-label="选中推送" />
              <div>
                <h3 class="radar-title">
                  <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>
                </h3>
                <div class="radar-meta">
                  ${sourceBadge}
                  <span class="badge badge-blue">${escapeHtml(item.topic_category)}</span>
                  <span>${escapeHtml(item.source)}</span>
                  <span>${escapeHtml(dateStr)}</span>
                  ${item.is_pushed ? '<span class="badge badge-green">已推送</span>' : ''}
                </div>
              </div>
            </div>
            <span class="badge ${scoreBadgeClass}" style="flex-shrink: 0;">${item.score} 分</span>
          </div>
          ${item.summary ? `<p class="radar-summary">${escapeHtml(item.summary)}</p>` : ''}
          <div class="saas-angle-box">${escapeHtml(item.saas_angle)}</div>
          <div class="radar-card-footer">
            <div class="kw-list">${kwHtml || '<span class="kw-chip">财税合规</span>'}</div>
            <div style="display: flex; gap: 6px;">
              <button class="btn btn-soft btn-sm btn-radar-to-studio" data-id="${item.id}">一键转五平台工坊</button>
              <button class="btn btn-sm btn-radar-to-rewrite" data-id="${item.id}">去洗稿重构</button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  $$('.radar-select-cb').forEach((cb) => {
    cb.addEventListener('change', () => {
      const id = Number(cb.dataset.id);
      if (cb.checked) state.selectedRadarIds.add(id);
      else state.selectedRadarIds.delete(id);
      refreshPushPreview();
    });
  });

  $$('.btn-radar-to-studio').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = state.radarItems.find((x) => x.id === Number(btn.dataset.id));
      if (!item) return;
      state.studioVariation = 0;
      $('#studio-title').value = item.suggested_title || item.title;
      $('#studio-outline').value = [
        `热点背景：${item.title}`,
        item.summary ? `关键事实：${item.summary}` : '',
        `切入视角：${item.saas_angle}`,
      ]
        .filter(Boolean)
        .join('\n');
      switchView('studio');
      runStudioGenerate();
    });
  });

  $$('.btn-radar-to-rewrite').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const item = state.radarItems.find((x) => x.id === Number(btn.dataset.id));
      if (!item) return;
      state.rewriteVariation = 0;
      $('#rewrite-source-title').value = item.title;
      $('#rewrite-url-input').value = item.url || '';
      $('#rewrite-original').value = item.summary
        ? `${item.title}\n\n${item.summary}`
        : `${item.title}\n\n${item.saas_angle}`;
      updateRewriteCharCounters();
      switchView('rewrite');

      if (item.url && /^https?:\/\//i.test(item.url)) {
        toast('已导入热点，正在自动抓取原文正文…', 'info');
        try {
          const res = await api('/api/rewrite/fetch-url', {
            method: 'POST',
            body: { url: item.url },
          });
          if (
            $('#rewrite-url-input').value.trim() === item.url &&
            res.article?.content &&
            res.article.content.length >= 60
          ) {
            if (res.article.title) $('#rewrite-source-title').value = res.article.title;
            $('#rewrite-original').value = res.article.content;
            updateRewriteCharCounters();
            toast(`已自动抓取原文全文（${res.article.charCount} 字），可直接选择模式重构`, 'success');
            return;
          }
        } catch {
          // 某些网站反爬时保留热点摘要作为兜底素材
        }
        toast('目标网页未开放直抓，已保留热点真实摘要，可直接点击“开始洗稿重构”', 'info');
      } else {
        toast('已导入热点素材，选择重构模式后点击“开始洗稿重构”', 'info');
      }
    });
  });
}

async function refreshPushPreview() {
  const itemIds = [...state.selectedRadarIds];
  const data = await api('/api/radar/preview-push', {
    method: 'POST',
    body: { itemIds: itemIds.length ? itemIds : undefined, top: 8 },
  });
  state.pushPreview = data;
  state.activeChunkIdx = 0;
  renderPushPreview();
}

function renderPushPreview() {
  const p = state.pushPreview;
  if (!p || !p.chunks || p.chunks.length === 0) {
    $('#wecom-preview-box').textContent = '暂无可预览的推送报文';
    return;
  }

  $('#wecom-chunk-badge').textContent = `自动分 ${p.chunkCount} 片`;
  $('#wecom-byte-summary').textContent = `入选 ${p.itemCount} 条热点 · 报文总计 ${p.totalBytes.toLocaleString()} UTF-8 字节 · 单片严格 ≤ ${p.maxBytes} B（防 errcode 40058）`;

  const tabsEl = $('#wecom-chunk-tabs');
  tabsEl.innerHTML = p.chunks
    .map(
      (c, idx) =>
        `<button class="btn btn-sm ${idx === state.activeChunkIdx ? 'btn-soft' : ''}" data-chunk="${idx}">第 ${c.index} 片 (${c.bytes} B)</button>`
    )
    .join('');

  tabsEl.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeChunkIdx = Number(btn.dataset.chunk);
      renderPushPreview();
    });
  });

  const activeChunk = p.chunks[state.activeChunkIdx] || p.chunks[0];
  const ratio = Math.min(100, Math.round((activeChunk.bytes / p.maxBytes) * 100));
  $('#wecom-byte-counter').textContent = `${activeChunk.bytes.toLocaleString()} / ${p.maxBytes.toLocaleString()} B (${ratio}%)`;
  const fill = $('#wecom-byte-fill');
  fill.style.width = `${ratio}%`;
  fill.className = `meter-fill ${ratio > 92 ? 'warn' : 'ok'}`;

  $('#wecom-preview-box').textContent = activeChunk.content;
}

async function executePush(dryRun) {
  const channels = $$('#push-channels input:checked').map((i) => i.value);
  if (!channels.length) {
    toast('请至少勾选一个推送渠道', 'error');
    return;
  }
  const itemIds = [...state.selectedRadarIds];
  const btn = dryRun ? $('#btn-push-dry') : $('#btn-push-live');
  btn.disabled = true;
  try {
    const res = await api('/api/radar/push', {
      method: 'POST',
      body: {
        itemIds: itemIds.length ? itemIds : undefined,
        channels,
        dryRun,
      },
    });
    const okCount = res.results.filter((r) => r.ok).length;
    if (dryRun) {
      toast(`模拟推送完成：${okCount}/${res.results.length} 个渠道校验通过（企微共 ${res.wecomChunks.length} 片）`, 'success');
    } else if (okCount === res.results.length) {
      toast(`推送成功！共发送到 ${okCount} 个渠道`, 'success');
    } else {
      const errs = res.results.filter((r) => !r.ok).map((r) => `${r.channel}: ${r.error || '发送失败'}`).join('；');
      toast(`部分渠道未成功：${errs}`, 'error');
    }
    await loadPushLogs();
    await loadBootstrap();
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

async function loadPushLogs() {
  const data = await api('/api/radar/push-logs?limit=12');
  const tbody = $('#push-logs-tbody');
  if (!data.logs?.length) {
    tbody.innerHTML = `<tr><td colspan="4" style="color: var(--muted); text-align: center;">暂无推送记录</td></tr>`;
    return;
  }
  const chLabels = { wecom: '企业微信', dingtalk: '钉钉', feishu: '飞书', serverchan: 'Server酱' };
  tbody.innerHTML = data.logs
    .map((l) => {
      const stBadge =
        l.status === 'ok'
          ? '<span class="badge badge-green">成功</span>'
          : l.status === 'dry_run'
          ? '<span class="badge badge-blue">模拟</span>'
          : '<span class="badge badge-red">失败</span>';
      return `
        <tr>
          <td>${chLabels[l.channel] || l.channel}</td>
          <td style="font-variant-numeric: tabular-nums;">${l.chunk_count} 片 / ${l.total_bytes} B</td>
          <td>${stBadge}</td>
          <td style="color: var(--muted);">${escapeHtml((l.created_at || '').slice(5, 16))}</td>
        </tr>
      `;
    })
    .join('');
}

// -------------------- 模块二：五平台一键图文与卡片工坊 --------------------

async function runStudioGenerate(isVariant = false) {
  const title = $('#studio-title').value.trim();
  if (!title) {
    toast('请先填写选题标题或核心主题', 'error');
    return;
  }
  const btn = $('#btn-generate-studio');
  const varBtn = $('#btn-regenerate-studio-variant');
  btn.disabled = true;
  if (varBtn) varBtn.disabled = true;
  btn.textContent = isVariant ? '正在换角度重写五平台内容…' : '正在同步生成五平台内容…';

  try {
    const res = await api('/api/studio/generate', {
      method: 'POST',
      body: {
        title,
        outline: $('#studio-outline').value.trim(),
        audience: $('#studio-audience').value,
        tone: $('#studio-tone').value,
        brandName: $('#studio-brand').value.trim() || '电商通开票',
        wechatTheme: $('#studio-wechat-theme').value || 'warm',
        variation: state.studioVariation,
      },
    });
    state.studioData = res;
    state.activeXhsCardIdx = 0;
    renderStudioAll();
    loadStudioProjects();
    loadBootstrap();
    if (res.fallbackNotice) {
      toast(res.fallbackNotice, 'info');
    } else {
      toast(
        `${isVariant ? '已换一版角度重写' : '五平台图文与卡片已生成'}（引擎：${res.model}）`,
        'success'
      );
    }
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    btn.disabled = false;
    if (varBtn) varBtn.disabled = false;
    btn.textContent = '一键生成五平台图文与卡片';
  }
}

function renderStudioAll() {
  if (!state.studioData?.platforms) return;
  const p = state.studioData.platforms;

  // 1. 小红书
  $('#xhs-title-input').value = p.xiaohongshu.title || '';
  $('#xhs-body-input').value = p.xiaohongshu.body || '';
  if ($('#xhs-card-theme')) $('#xhs-card-theme').value = state.xhsThemeId;
  updateXhsTitleCounter();
  $('#xhs-tags-box').innerHTML = (p.xiaohongshu.tags || [])
    .map((t) => `<span class="badge badge-blue">${escapeHtml(t)}</span>`)
    .join('');
  renderXhsCardNavAndCanvas();

  // 2. 抖音
  const dy = p.douyin;
  $('#dy-duration-badge').textContent = `预计 ${dy.spokenScript60s.estimatedSeconds} 秒 · ${dy.spokenScript60s.totalChars} 字`;
  $('#dy-segments-tbody').innerHTML = (dy.spokenScript60s.segments || [])
    .map(
      (s) => `
      <tr>
        <td><strong>${escapeHtml(s.timeRange)}</strong></td>
        <td><span class="badge badge-blue">${escapeHtml(s.role)}</span></td>
        <td>${escapeHtml(s.spokenText)}</td>
        <td style="color: var(--primary); font-weight: 600;">${escapeHtml(s.subtitleCue)}</td>
        <td style="color: var(--muted);">${escapeHtml(s.visualCue)}</td>
      </tr>
    `
    )
    .join('');
  $('#dy-full-script').value = dy.spokenScript60s.fullScript || '';
  $('#dy-carousel-list').innerHTML = (dy.carouselSlides || [])
    .map(
      (sl) => `
      <div class="radar-card">
        <div class="badge badge-blue" style="margin-bottom: 6px;">图文第 ${sl.page} 页</div>
        <div style="font-weight: 700; margin-bottom: 4px;">${escapeHtml(sl.headline)}</div>
        <div style="color: var(--ink-secondary); white-space: pre-wrap;">${escapeHtml(sl.copy)}</div>
      </div>
    `
    )
    .join('');
  $('#dy-bgm-tip').textContent = `BGM 建议：${dy.bgmSuggestion || ''}`;
  $('#dy-tags-box').innerHTML = (dy.tags || [])
    .map((t) => `<span class="kw-chip">${escapeHtml(t)}</span>`)
    .join('');

  // 3. 微信公众号
  const wx = p.wechat;
  $('#wechat-title-input').value = wx.title || '';
  $('#wechat-live-theme').value = wx.theme || 'warm';
  $('#wechat-html-preview').innerHTML = wx.html || '';
  $('#wechat-cover-headline').value = wx.coverSpec?.headline || wx.title || '';
  $('#wechat-cover-subline').value = wx.coverSpec?.subline || '';
  redrawWechatCover();

  // 4. 百家号
  const bjh = p.baijiahao;
  $('#bjh-title-input').value = bjh.title || '';
  $('#bjh-meta-input').value = bjh.metaDescription || '';
  $('#bjh-body-input').value = bjh.body || '';
  $('#bjh-compliance-badge').textContent = `合规分 ${bjh.complianceReport?.score ?? 100} · 已自动清理 ${bjh.complianceReport?.replacedCount ?? 0} 处`;
  $('#bjh-alt-titles').innerHTML = (bjh.alternativeTitles || [])
    .map((t) => `<button class="btn btn-sm bjh-alt-btn" type="button">${escapeHtml(t)}</button>`)
    .join('');
  $$('.bjh-alt-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('#bjh-title-input').value = btn.textContent;
      toast('已替换为备选 SEO 标题', 'info');
    });
  });
  $('#bjh-seo-keywords').innerHTML = (bjh.seoKeywords || [])
    .map((k) => `<span class="badge badge-blue">${escapeHtml(k)}</span>`)
    .join('');

  // 5. 搜狐号
  const sohu = p.sohu;
  $('#sohu-title-input').value = sohu.title || '';
  $('#sohu-lead-input').value = sohu.lead || '';
  $('#sohu-body-input').value = sohu.body || '';
  $('#sohu-tags-box').innerHTML = (sohu.tags || [])
    .map((t) => `<span class="kw-chip">#${escapeHtml(t.replace(/^#/, ''))}</span>`)
    .join('');

  renderCurrentPlatformAudit();
}

function updateXhsTitleCounter() {
  const val = $('#xhs-title-input').value || '';
  const len = [...val].length;
  const badge = $('#xhs-title-counter');
  badge.textContent = `${len} / 20 字`;
  badge.className = `badge ${len > 20 ? 'badge-red' : 'badge-green'}`;
  // 同步更新封面卡片标题
  if (state.studioData?.platforms?.xiaohongshu?.cards?.[0]) {
    state.studioData.platforms.xiaohongshu.cards[0].title = val;
    if (state.activeXhsCardIdx === 0) renderXhsCardNavAndCanvas();
  }
}

function renderXhsCardNavAndCanvas() {
  const cards = state.studioData?.platforms?.xiaohongshu?.cards || [];
  if (!cards.length) return;
  const nav = $('#xhs-card-nav');
  nav.innerHTML = cards
    .map(
      (c, i) =>
        `<button class="btn btn-sm ${i === state.activeXhsCardIdx ? 'btn-soft' : ''}" data-card-idx="${i}">卡片 ${i + 1}${i === 0 ? ' 封面' : ''}</button>`
    )
    .join('');
  nav.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeXhsCardIdx = Number(btn.dataset.cardIdx);
      renderXhsCardNavAndCanvas();
    });
  });

  const activeCard = cards[state.activeXhsCardIdx] || cards[0];
  renderXhsCardToCanvas($('#xhs-canvas'), activeCard, {
    themeId: state.xhsThemeId,
    totalCards: cards.length,
    brandName: $('#studio-brand').value.trim() || '电商通开票',
  });
}

function redrawWechatCover() {
  const wx = state.studioData?.platforms?.wechat;
  const spec = {
    ...(wx?.coverSpec || {}),
    headline: $('#wechat-cover-headline').value || wx?.title || '多公司多平台聚合开票指南',
    subline: $('#wechat-cover-subline').value || '',
    metrics: wx?.coverSpec?.metrics,
    brandName: $('#studio-brand').value.trim() || '电商通开票',
    theme: $('#wechat-live-theme').value || 'warm',
  };
  renderWechatCoverToCanvas($('#wechat-cover-canvas'), spec);
}

async function exportXhsZip() {
  const xhs = state.studioData?.platforms?.xiaohongshu;
  if (!xhs?.cards?.length) {
    toast('请先生成小红书卡片', 'error');
    return;
  }
  const btn = $('#btn-export-xhs-zip');
  btn.disabled = true;
  btn.textContent = '正在零依赖打包 ZIP…';

  try {
    const offscreen = document.createElement('canvas');
    const files = [];
    const brandName = $('#studio-brand').value.trim() || '电商通开票';

    for (let i = 0; i < xhs.cards.length; i++) {
      renderXhsCardToCanvas(offscreen, xhs.cards[i], {
        themeId: state.xhsThemeId,
        totalCards: xhs.cards.length,
        brandName,
      });
      const pngBytes = await canvasToUint8Array(offscreen);
      files.push({
        name: `0${i + 1}_小红书卡片_${xhs.cards[i].type || 'slide'}.png`,
        data: pngBytes,
      });
    }

    const captionTxt = [
      `【小红书标题（≤20字）】`,
      $('#xhs-title-input').value.trim(),
      '',
      `【正文】`,
      $('#xhs-body-input').value.trim(),
      '',
      `【标签】`,
      (xhs.tags || []).join(' '),
    ].join('\n');

    files.push({ name: '00_小红书文案与标签.txt', data: captionTxt });

    const zipBlob = createZipBlob(files);
    const safeName = ($('#xhs-title-input').value || '小红书财税卡片').replace(/[\\/:*?"<>|]/g, '').slice(0, 16);
    downloadBlob(zipBlob, `${safeName}_1080x1440全套.zip`);
    toast(`已打包 ${xhs.cards.length} 张 1080×1440 PNG 卡片与文案为 .zip！`, 'success');
  } catch (err) {
    toast(`ZIP 打包失败：${err.message}`, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = '一键打包全套卡片 + 文案 (.zip)';
  }
}

function getCurrentPlatformText() {
  if (state.activePlatform === 'xiaohongshu') {
    return `${$('#xhs-title-input').value}\n${$('#xhs-body-input').value}`;
  }
  if (state.activePlatform === 'douyin') {
    return $('#dy-full-script').value;
  }
  if (state.activePlatform === 'wechat') {
    return `${$('#wechat-title-input').value}\n${$('#wechat-html-preview').innerText}`;
  }
  if (state.activePlatform === 'baijiahao') {
    return `${$('#bjh-title-input').value}\n${$('#bjh-body-input').value}`;
  }
  return `${$('#sohu-title-input').value}\n${$('#sohu-lead-input').value}\n${$('#sohu-body-input').value}`;
}

function renderAuditUI(audit) {
  if (!audit) return;
  const scoreBadge = $('#audit-score-badge');
  scoreBadge.textContent = `合规分 ${audit.complianceScore}`;
  scoreBadge.className = `badge ${audit.complianceScore >= 85 ? 'badge-green' : audit.complianceScore >= 60 ? 'badge-amber' : 'badge-red'}`;

  const aiBadge = $('#audit-ai-badge');
  aiBadge.textContent = `AI味指数 ${audit.aiFlavorIndex}%`;
  aiBadge.className = `badge ${audit.aiFlavorIndex <= 25 ? 'badge-green' : audit.aiFlavorIndex <= 50 ? 'badge-amber' : 'badge-red'}`;

  $('#audit-verdict-text').textContent = audit.verdict;

  const listEl = $('#audit-issue-list');
  if (!audit.issues?.length) {
    listEl.classList.add('hidden');
    listEl.innerHTML = '';
    return;
  }
  listEl.classList.remove('hidden');
  listEl.innerHTML = audit.issues
    .map((iss) => {
      const sevClass =
        iss.severity === 'high' ? 'badge-red' : iss.severity === 'medium' ? 'badge-amber' : 'badge-blue';
      return `
        <div class="issue-item">
          <div>
            <span class="badge ${sevClass}">${escapeHtml(iss.category)}</span>
            <strong style="margin: 0 6px;">“${escapeHtml(iss.word)}”</strong>
            <span style="color: var(--muted);">×${iss.count} · ${escapeHtml(iss.reason)}</span>
          </div>
          <div style="color: var(--success); font-weight: 600;">建议改为：${escapeHtml(iss.replacement || '(移除)')}</div>
        </div>
      `;
    })
    .join('');
}

async function renderCurrentPlatformAudit() {
  const text = getCurrentPlatformText();
  if (!text.trim()) return;
  const res = await api('/api/compliance/audit', {
    method: 'POST',
    body: { text, platform: state.activePlatform },
  });
  renderAuditUI(res.audit);
}

async function cleanCurrentPlatformContent() {
  const plat = state.activePlatform;
  if (plat === 'wechat') {
    // 对公众号正文结构做清理并重渲染内联 HTML
    const wx = state.studioData?.platforms?.wechat;
    if (!wx) return;
    let totalReplaced = 0;
    const cleanField = async (str) => {
      const r = await api('/api/compliance/clean', { method: 'POST', body: { text: str, platform: 'wechat' } });
      totalReplaced += r.replacedCount;
      return r.cleaned;
    };
    wx.title = await cleanField($('#wechat-title-input').value);
    wx.lead = await cleanField(wx.lead || '');
    for (const sec of wx.sections || []) {
      sec.heading = await cleanField(sec.heading || '');
      sec.paragraphs = await Promise.all((sec.paragraphs || []).map((p) => cleanField(p)));
    }
    const rerender = await api('/api/studio/render-wechat', {
      method: 'POST',
      body: { wechatDoc: wx, theme: $('#wechat-live-theme').value },
    });
    wx.html = rerender.html;
    $('#wechat-title-input').value = wx.title;
    $('#wechat-html-preview').innerHTML = wx.html;
    await renderCurrentPlatformAudit();
    toast(`公众号文案已一键清理 ${totalReplaced} 处风险/AI味表述`, 'success');
    return;
  }

  const targetMap = {
    xiaohongshu: '#xhs-body-input',
    douyin: '#dy-full-script',
    baijiahao: '#bjh-body-input',
    sohu: '#sohu-body-input',
  };
  const el = $(targetMap[plat]);
  if (!el) return;
  const res = await api('/api/compliance/clean', {
    method: 'POST',
    body: { text: el.value, platform: plat, stripUrls: plat === 'baijiahao' || plat === 'xiaohongshu' },
  });
  el.value = res.cleaned;
  renderAuditUI(res.afterAudit);
  toast(
    res.replacedCount > 0
      ? `已一键清理 ${res.replacedCount} 处敏感词或 AI 味套话`
      : '当前文案非常干净，未发现需要清理的词条',
    'success'
  );
}

async function loadStudioProjects() {
  const data = await api('/api/studio/projects?limit=15');
  const tbody = $('#studio-projects-tbody');
  if (!data.projects?.length) {
    tbody.innerHTML = `<tr><td colspan="4" style="color: var(--muted); text-align: center;">暂无历史档案</td></tr>`;
    return;
  }
  tbody.innerHTML = data.projects
    .map(
      (p) => `
      <tr>
        <td><strong>${escapeHtml(p.title)}</strong></td>
        <td><span class="badge badge-blue">${escapeHtml(p.model)}</span></td>
        <td style="color: var(--muted);">${escapeHtml((p.created_at || '').slice(0, 16))}</td>
        <td>
          <button class="btn btn-sm btn-load-project" data-id="${p.id}">载入</button>
          <button class="btn btn-danger-soft btn-sm btn-del-project" data-id="${p.id}">删除</button>
        </td>
      </tr>
    `
    )
    .join('');

  $$('.btn-load-project').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const res = await api(`/api/studio/projects/${btn.dataset.id}`);
      const proj = res.project;
      $('#studio-title').value = proj.title;
      $('#studio-outline').value = proj.outline || '';
      $('#studio-brand').value = proj.brand_name || '电商通开票';
      state.studioData = {
        platforms: proj.payload,
        audits: proj.audit,
        provider: proj.provider,
        model: proj.model,
      };
      state.activeXhsCardIdx = 0;
      renderStudioAll();
      toast('已载入历史五平台项目', 'success');
    });
  });

  $$('.btn-del-project').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await api(`/api/studio/projects/${btn.dataset.id}`, { method: 'DELETE' });
      loadStudioProjects();
      toast('已删除项目记录', 'info');
    });
  });
}

// -------------------- 模块三：一键洗稿重构工作台 --------------------

function updateRewriteCharCounters() {
  $('#rewrite-orig-len').textContent = `${($('#rewrite-original').value || '').length} 字`;
  $('#rewrite-out-len').textContent = `${($('#rewrite-output').value || '').length} 字`;
}

function renderNgramAnalysis(ngram, rewrittenText) {
  if (!ngram) return;
  $('#ngram-originality').textContent = `${ngram.originalityRate}%`;
  $('#ngram-overlap').textContent = `${ngram.overlapRate}%`;
  $('#ngram-jaccard').textContent = `${ngram.jaccardSimilarity}%`;
  $('#ngram-grade').textContent = ngram.grade || '已完成校验';

  const phrases = ngram.overlappingPhrases || [];
  $('#ngram-phrases-summary').textContent = phrases.length
    ? `检测到 ${phrases.length} 处 ≥4 字连续重合短语`
    : '未检测到连续 ≥4 字重合片段（高原创）';

  // 在重构稿中高亮重合短语
  let html = escapeHtml(rewrittenText || '');
  for (const item of phrases.slice(0, 15)) {
    const escapedPhrase = escapeHtml(item.phrase);
    if (!escapedPhrase) continue;
    const regex = new RegExp(escapedPhrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    html = html.replace(regex, (m) => `<mark class="overlap-highlight">${m}</mark>`);
  }
  $('#rewrite-highlight-box').innerHTML = html || '暂无输出';
}

async function runRewrite(isVariant = false) {
  const originalText = $('#rewrite-original').value.trim();
  if (originalText.length < 20) {
    toast('请先粘贴至少 20 字的原文，或点击右上角填入示例原文', 'error');
    return;
  }
  const btn = $('#btn-run-rewrite');
  const varBtn = $('#btn-rewrite-variant');
  btn.disabled = true;
  if (varBtn) varBtn.disabled = true;
  btn.textContent = isVariant ? '正在换一版写法重构…' : '正在重构并计算 4-gram…';

  try {
    const res = await api('/api/rewrite/run', {
      method: 'POST',
      body: {
        originalText,
        sourceTitle: $('#rewrite-source-title').value.trim(),
        sourceUrl: $('#rewrite-url-input').value.trim(),
        mode: state.rewriteMode,
        brandName: $('#studio-brand').value.trim() || '电商通开票',
        variation: state.rewriteVariation,
      },
    });
    state.lastRewrite = res;
    $('#rewrite-output').value = res.rewrittenText;
    $('#rewrite-suggested-title').value = res.suggestedTitle;
    updateRewriteCharCounters();
    renderNgramAnalysis(res.ngram, res.rewrittenText);
    if (res.fallbackNotice) {
      toast(res.fallbackNotice, 'info');
    } else {
      toast(
        `${isVariant ? '已换一版写法重构' : '重构完成'}（${res.modeName} · ${res.model}），4-gram 原创度 ${res.ngram.originalityRate}%`,
        'success'
      );
    }
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    btn.disabled = false;
    if (varBtn) varBtn.disabled = false;
    btn.textContent = '开始洗稿重构';
  }
}

// -------------------- 模块四：系统设置与 RSS 管理 --------------------

function renderProviderMeta(providerId) {
  const prov = (state.bootstrap?.providers || []).find((p) => p.id === providerId);
  const descBox = $('#provider-desc-box');
  const chipsBox = $('#recommended-model-chips');
  if (!prov) return;

  if (descBox) {
    const jsonTag = prov.supportsJsonMode ? ' · 支持结构化双路并行输出' : '';
    descBox.textContent = `${prov.description || ''}${jsonTag}`;
  }

  if (chipsBox) {
    const currentModel = $('#set-llm-model').value.trim();
    const models = prov.recommendedModels || (prov.defaultModel ? [prov.defaultModel] : []);
    chipsBox.innerHTML = models
      .map(
        (m) =>
          `<button type="button" class="model-chip ${m === currentModel ? 'active' : ''}" data-model="${escapeHtml(m)}">${escapeHtml(m)}</button>`
      )
      .join('');

    chipsBox.querySelectorAll('.model-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        $('#set-llm-model').value = chip.dataset.model;
        chipsBox.querySelectorAll('.model-chip').forEach((c) => c.classList.toggle('active', c === chip));
      });
    });
  }
}

function populateSettingsForm(boot) {
  const provSel = $('#set-llm-provider');
  provSel.innerHTML = (boot.providers || [])
    .map((p) => `<option value="${p.id}">${escapeHtml(p.name)}</option>`)
    .join('');

  const s = boot.settings || {};
  const c = boot.configured || {};

  $('#set-brand-name').value = s.brand_name || '电商通开票';
  provSel.value = s.llm_provider || 'local';
  const activeProv = (boot.providers || []).find((p) => p.id === provSel.value);
  $('#set-llm-base-url').value = s.llm_base_url || activeProv?.baseUrl || '';
  $('#set-llm-model').value = s.llm_model || activeProv?.defaultModel || '';
  $('#set-llm-key').value = '';
  $('#hint-llm-key').textContent = c.llm_api_key ? `已配置 (${s.llm_api_key})，留空保留原值` : '未配置（默认免Key本地引擎）';
  renderProviderMeta(provSel.value);

  $('#set-wecom-webhook').value = '';
  $('#set-wecom-webhook').placeholder = c.wecom_webhook
    ? `已配置 (${s.wecom_webhook})，输入新地址覆盖`
    : 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=...';
  updateConfigBadge('#status-wecom', c.wecom_webhook);

  $('#set-dingtalk-webhook').value = '';
  updateConfigBadge('#status-dingtalk', c.dingtalk_webhook);
  $('#set-dingtalk-secret').value = '';

  $('#set-feishu-webhook').value = '';
  updateConfigBadge('#status-feishu', c.feishu_webhook);
  $('#set-feishu-secret').value = '';

  $('#set-serverchan-key').value = '';
  updateConfigBadge('#status-serverchan', c.serverchan_key);
}

function updateConfigBadge(sel, isConfigured) {
  const el = $(sel);
  el.textContent = isConfigured ? '已配置' : '未配置';
  el.className = `badge ${isConfigured ? 'badge-green' : 'badge-gray'}`;
}

async function loadRssSources() {
  const data = await api('/api/radar/sources');
  const tbody = $('#rss-sources-tbody');
  tbody.innerHTML = (data.sources || [])
    .map(
      (s) => `
      <tr>
        <td><strong>${escapeHtml(s.name)}</strong></td>
        <td style="font-family: var(--font-mono); font-size: 11.5px; color: var(--muted); word-break: break-all;">${escapeHtml(s.url)}</td>
        <td><span class="badge badge-blue">${escapeHtml(s.category)}</span></td>
        <td style="font-size: 12px;">${escapeHtml(s.last_status || '待抓取')}</td>
        <td><input type="checkbox" class="rss-toggle-cb" data-id="${s.id}" ${s.enabled ? 'checked' : ''} /></td>
        <td><button class="btn btn-danger-soft btn-sm rss-del-btn" data-id="${s.id}">删除</button></td>
      </tr>
    `
    )
    .join('');

  $$('.rss-toggle-cb').forEach((cb) => {
    cb.addEventListener('change', async () => {
      await api(`/api/radar/sources/${cb.dataset.id}`, {
        method: 'PATCH',
        body: { enabled: cb.checked },
      });
      toast('订阅源状态已更新', 'info');
    });
  });

  $$('.rss-del-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await api(`/api/radar/sources/${btn.dataset.id}`, { method: 'DELETE' });
      loadRssSources();
      toast('已移除 RSS 订阅源', 'info');
    });
  });
}

// -------------------- 事件绑定 --------------------

function bindEvents() {
  // 侧边栏导航
  $$('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  $('#btn-goto-settings').addEventListener('click', () => switchView('settings'));
  $('#btn-quick-studio').addEventListener('click', () => switchView('studio'));

  // 模块一事件
  $('#radar-search').addEventListener('input', debounce(loadRadarItems, 260));
  $('#radar-category').addEventListener('change', loadRadarItems);
  $('#radar-min-score').addEventListener('change', loadRadarItems);

  $('#btn-refresh-rss').addEventListener('click', async () => {
    const btn = $('#btn-refresh-rss');
    btn.disabled = true;
    btn.textContent = '抓取中…';
    try {
      const res = await api('/api/radar/refresh', { method: 'POST', body: { offline: false } });
      toast(
        `抓取完成：实时 ${res.fetchedLiveCount} 条（高相关 ${res.highValueLiveCount} 条）${res.fallbackUsed ? '，已补齐保底情报' : ''}`,
        'success'
      );
      state.selectedRadarIds.clear();
      await loadRadarItems();
      await loadBootstrap();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = '立即抓取实时热点';
    }
  });

  $('#btn-refresh-offline').addEventListener('click', async () => {
    await api('/api/radar/refresh', { method: 'POST', body: { offline: true } });
    state.selectedRadarIds.clear();
    await loadRadarItems();
    toast('已刷新电商财税官文保底库', 'success');
  });

  $('#btn-preview-push').addEventListener('click', refreshPushPreview);
  $('#btn-copy-wecom').addEventListener('click', () => {
    if (!state.pushPreview?.markdown) return;
    copyText(state.pushPreview.markdown, '企业微信 Markdown 日报');
  });
  $('#btn-push-dry').addEventListener('click', () => executePush(true));
  $('#btn-push-live').addEventListener('click', () => executePush(false));
  $('#btn-reload-logs').addEventListener('click', loadPushLogs);

  // 模块二事件
  $$('.studio-preset').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = STUDIO_PRESETS[btn.dataset.preset];
      if (!preset) return;
      state.studioVariation = 0;
      $('#studio-title').value = preset.title;
      $('#studio-outline').value = preset.outline;
      runStudioGenerate(false);
    });
  });

  $('#btn-generate-studio').addEventListener('click', () => {
    state.studioVariation = 0;
    runStudioGenerate(false);
  });
  $('#btn-regenerate-studio-variant')?.addEventListener('click', () => {
    state.studioVariation += 1;
    runStudioGenerate(true);
  });
  $('#btn-run-audit').addEventListener('click', renderCurrentPlatformAudit);
  $('#btn-clean-current').addEventListener('click', cleanCurrentPlatformContent);
  $('#btn-reload-projects').addEventListener('click', loadStudioProjects);

  $$('.platform-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.activePlatform = tab.dataset.platform;
      $$('.platform-tab').forEach((t) => t.classList.toggle('active', t === tab));
      $$('.platform-pane').forEach((p) => p.classList.toggle('hidden', p.id !== `pane-${state.activePlatform}`));
      renderCurrentPlatformAudit();
    });
  });

  // 小红书交互
  $('#xhs-title-input').addEventListener('input', updateXhsTitleCounter);
  $('#xhs-card-theme').addEventListener('change', (e) => {
    state.xhsThemeId = e.target.value;
    renderXhsCardNavAndCanvas();
  });
  $('#btn-copy-xhs').addEventListener('click', () => {
    const tags = (state.studioData?.platforms?.xiaohongshu?.tags || []).join(' ');
    copyText(`${$('#xhs-title-input').value}\n\n${$('#xhs-body-input').value}\n\n${tags}`, '小红书图文文案');
  });
  $('#btn-download-xhs-png').addEventListener('click', async () => {
    const bytes = await canvasToUint8Array($('#xhs-canvas'));
    downloadBlob(new Blob([bytes], { type: 'image/png' }), `小红书卡片_0${state.activeXhsCardIdx + 1}_1080x1440.png`);
    toast('当前 1080×1440 卡片 PNG 已下载', 'success');
  });
  $('#btn-export-xhs-zip').addEventListener('click', exportXhsZip);

  // 抖音交互
  $('#btn-dy-mode-script').addEventListener('click', () => {
    state.douyinSubMode = 'script';
    $('#dy-script-view').classList.remove('hidden');
    $('#dy-carousel-view').classList.add('hidden');
    $('#btn-dy-mode-script').className = 'btn btn-soft btn-sm';
    $('#btn-dy-mode-carousel').className = 'btn btn-sm';
  });
  $('#btn-dy-mode-carousel').addEventListener('click', () => {
    state.douyinSubMode = 'carousel';
    $('#dy-script-view').classList.add('hidden');
    $('#dy-carousel-view').classList.remove('hidden');
    $('#btn-dy-mode-carousel').className = 'btn btn-soft btn-sm';
    $('#btn-dy-mode-script').className = 'btn btn-sm';
  });
  $('#btn-copy-douyin').addEventListener('click', () => {
    if (state.douyinSubMode === 'script') {
      copyText($('#dy-full-script').value, '抖音60秒口播脚本');
    } else {
      const slides = state.studioData?.platforms?.douyin?.carouselSlides || [];
      copyText(slides.map((s) => `【第${s.page}页】${s.headline}\n${s.copy}`).join('\n\n'), '抖音图文轮播文案');
    }
  });

  // 微信公众号交互
  const applyWechatTheme = async (theme) => {
    $('#studio-wechat-theme').value = theme;
    $('#wechat-live-theme').value = theme;
    const wx = state.studioData?.platforms?.wechat;
    if (!wx) return;
    wx.theme = theme;
    const res = await api('/api/studio/render-wechat', { method: 'POST', body: { wechatDoc: wx, theme } });
    wx.html = res.html;
    $('#wechat-html-preview').innerHTML = wx.html;
    redrawWechatCover();
  };
  $('#wechat-live-theme').addEventListener('change', (e) => applyWechatTheme(e.target.value));
  $('#studio-wechat-theme').addEventListener('change', (e) => applyWechatTheme(e.target.value));
  $('#wechat-cover-headline').addEventListener('input', redrawWechatCover);
  $('#wechat-cover-subline').addEventListener('input', redrawWechatCover);
  $('#btn-copy-wechat-rich').addEventListener('click', () => {
    const html = state.studioData?.platforms?.wechat?.html || $('#wechat-html-preview').innerHTML;
    copyRichHtml(html, $('#wechat-html-preview').innerText);
  });
  $('#btn-copy-wechat-html').addEventListener('click', () => {
    const html = state.studioData?.platforms?.wechat?.html || $('#wechat-html-preview').innerHTML;
    copyText(html, '公众号全内联 HTML 源码');
  });
  $('#btn-export-wechat-cover').addEventListener('click', async () => {
    const bytes = await canvasToUint8Array($('#wechat-cover-canvas'));
    downloadBlob(new Blob([bytes], { type: 'image/png' }), '微信公众号头图_900x383.png');
    toast('900×383 公众号头图 PNG 已导出', 'success');
  });

  // 百家号 & 搜狐号复制
  $('#btn-copy-bjh').addEventListener('click', () => {
    copyText(`${$('#bjh-title-input').value}\n\n${$('#bjh-body-input').value}`, '百家号 SEO 全文');
  });
  $('#btn-copy-sohu').addEventListener('click', () => {
    copyText(
      `${$('#sohu-title-input').value}\n\n${$('#sohu-lead-input').value}\n\n${$('#sohu-body-input').value}`,
      '搜狐号财经观察全文'
    );
  });

  // 模块三：洗稿重构交互
  $('#btn-fill-rewrite-sample').addEventListener('click', () => {
    state.rewriteVariation = 0;
    $('#rewrite-source-title').value = REWRITE_SAMPLE.title;
    $('#rewrite-original').value = REWRITE_SAMPLE.text;
    updateRewriteCharCounters();
    toast('已填入示例原文，点击“开始洗稿重构”即可体验 4-gram 原创度校验', 'info');
  });

  $('#btn-fetch-url').addEventListener('click', async () => {
    const url = $('#rewrite-url-input').value.trim();
    if (!url) {
      toast('请先输入文章链接 URL', 'error');
      return;
    }
    const btn = $('#btn-fetch-url');
    btn.disabled = true;
    btn.textContent = '抓取中…';
    try {
      const res = await api('/api/rewrite/fetch-url', { method: 'POST', body: { url } });
      state.rewriteVariation = 0;
      $('#rewrite-source-title').value = res.article.title;
      $('#rewrite-original').value = res.article.content;
      updateRewriteCharCounters();
      toast(`抓取成功，共提取 ${res.article.charCount} 字正文`, 'success');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = '抓取网页正文';
    }
  });

  $$('#rewrite-mode-selector .mode-card').forEach((card) => {
    card.addEventListener('click', () => {
      state.rewriteMode = card.dataset.mode;
      $$('#rewrite-mode-selector .mode-card').forEach((c) => c.classList.toggle('active', c === card));
    });
  });

  $('#rewrite-original').addEventListener('input', updateRewriteCharCounters);
  $('#rewrite-output').addEventListener('input', updateRewriteCharCounters);
  $('#btn-run-rewrite').addEventListener('click', () => {
    state.rewriteVariation = 0;
    runRewrite(false);
  });
  $('#btn-rewrite-variant')?.addEventListener('click', () => {
    state.rewriteVariation += 1;
    runRewrite(true);
  });

  $('#btn-recalc-ngram').addEventListener('click', async () => {
    const originalText = $('#rewrite-original').value.trim();
    const rewrittenText = $('#rewrite-output').value.trim();
    if (!originalText || !rewrittenText) {
      toast('请确保原文与重构稿均不为空', 'error');
      return;
    }
    const res = await api('/api/rewrite/analyze-ngram', {
      method: 'POST',
      body: { originalText, rewrittenText },
    });
    renderNgramAnalysis(res.ngram, rewrittenText);
    toast(`4-gram 原创度更新为 ${res.ngram.originalityRate}%`, 'success');
  });

  $('#btn-clean-rewrite').addEventListener('click', async () => {
    const text = $('#rewrite-output').value;
    if (!text.trim()) return;
    const res = await api('/api/compliance/clean', { method: 'POST', body: { text, platform: 'all' } });
    $('#rewrite-output').value = res.cleaned;
    updateRewriteCharCounters();
    toast(`已清理 ${res.replacedCount} 处敏感词/AI味套话`, 'success');
  });

  $('#btn-copy-rewrite').addEventListener('click', () => {
    copyText($('#rewrite-output').value, '重构稿件');
  });

  $('#btn-send-to-studio').addEventListener('click', () => {
    const rewritten = $('#rewrite-output').value.trim();
    if (!rewritten) {
      toast('请先完成洗稿重构再转入五平台工坊', 'error');
      return;
    }
    const title = $('#rewrite-suggested-title').value.trim() || $('#rewrite-source-title').value.trim() || '电商财税数电票实务指南';
    const bullets = rewritten
      .split(/\r?\n/)
      .map((l) => l.replace(/^#+\s*/, '').trim())
      .filter((l) => l.length >= 12)
      .slice(0, 4)
      .join('\n');
    state.studioVariation = 0;
    $('#studio-title').value = title;
    $('#studio-outline').value = bullets;
    switchView('studio');
    runStudioGenerate(false);
  });

  // 模块四：设置页交互
  $('#set-llm-provider').addEventListener('change', (e) => {
    const prov = (state.bootstrap?.providers || []).find((p) => p.id === e.target.value);
    if (!prov) return;
    $('#set-llm-base-url').value = prov.baseUrl || '';
    $('#set-llm-model').value = prov.defaultModel || '';
    renderProviderMeta(prov.id);
  });

  $('#set-llm-model').addEventListener('input', () => {
    const val = $('#set-llm-model').value.trim();
    $$('#recommended-model-chips .model-chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.model === val);
    });
  });

  $('#btn-save-settings-llm').addEventListener('click', async () => {
    const payload = {
      brand_name: $('#set-brand-name').value.trim(),
      llm_provider: $('#set-llm-provider').value,
      llm_base_url: $('#set-llm-base-url').value.trim(),
      llm_model: $('#set-llm-model').value.trim(),
    };
    const key = $('#set-llm-key').value.trim();
    if (key) payload.llm_api_key = key;
    await api('/api/settings', { method: 'PUT', body: payload });
    await loadBootstrap();
    toast('模型与品牌配置已保存', 'success');
  });

  $('#btn-test-llm')?.addEventListener('click', async () => {
    const btn = $('#btn-test-llm');
    btn.disabled = true;
    btn.textContent = '正在测试连通性…';
    try {
      const res = await api('/api/settings/test-llm', {
        method: 'POST',
        body: {
          provider: $('#set-llm-provider').value,
          baseUrl: $('#set-llm-base-url').value.trim(),
          model: $('#set-llm-model').value.trim(),
          apiKey: $('#set-llm-key').value.trim() || undefined,
        },
      });
      if (res.ok) {
        toast(res.message || `连通性正常（${res.model}，耗时 ${res.latencyMs}ms）`, 'success');
      } else {
        toast(`模型测试未通过：${res.error || '请检查 API Key / 模型名'}`, 'error');
      }
    } catch (err) {
      toast(`测试失败：${err.message}`, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = '一键测试模型连通性';
    }
  });

  $('#btn-save-settings-push').addEventListener('click', async () => {
    const payload = {};
    const fields = [
      ['wecom_webhook', '#set-wecom-webhook'],
      ['dingtalk_webhook', '#set-dingtalk-webhook'],
      ['dingtalk_secret', '#set-dingtalk-secret'],
      ['feishu_webhook', '#set-feishu-webhook'],
      ['feishu_secret', '#set-feishu-secret'],
      ['serverchan_key', '#set-serverchan-key'],
    ];
    for (const [k, sel] of fields) {
      const val = $(sel).value.trim();
      if (val) payload[k] = val;
    }
    if (Object.keys(payload).length === 0) {
      toast('未填写新的 Webhook 或密钥（已有配置已保留）', 'info');
      return;
    }
    await api('/api/settings', { method: 'PUT', body: payload });
    await loadBootstrap();
    toast('推送渠道配置已保存', 'success');
  });

  $('#btn-add-rss').addEventListener('click', async () => {
    const name = $('#new-rss-name').value.trim();
    const url = $('#new-rss-url').value.trim();
    const category = $('#new-rss-cat').value.trim() || '财税动态';
    if (!name || !url) {
      toast('请填写订阅源名称与 URL', 'error');
      return;
    }
    try {
      await api('/api/radar/sources', { method: 'POST', body: { name, url, category } });
      $('#new-rss-name').value = '';
      $('#new-rss-url').value = '';
      loadRssSources();
      toast('RSS 订阅源已添加', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  });
}

function debounce(fn, wait = 250) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

// -------------------- 启动 --------------------

async function init() {
  bindEvents();
  try {
    await loadBootstrap();
    await Promise.all([loadRadarItems(), loadPushLogs(), loadStudioProjects()]);
  } catch (err) {
    toast(`初始化加载失败：${err.message}`, 'error');
  }
}

init();
