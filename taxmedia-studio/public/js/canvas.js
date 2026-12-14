/**
 * HTML5 Canvas 视觉排版引擎（零外部依赖）
 * 1. 小红书 1080×1440 (3:4) 知识干货卡片（默认「电商通暖橙」品牌暖调 + 4 套备选配色）
 * 2. 微信公众号 900×383 (2.35:1) 头图封面（支持暖棕橙品牌渐变 + 动态指标卡片）
 */

const FONT_STACK =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "WenQuanYi Micro Hei", system-ui, sans-serif';

export const XHS_CARD_THEMES = {
  dst_warm: {
    id: 'dst_warm',
    name: '电商通暖橙（品牌暖调）',
    bg: '#F7EFE4',
    surface: '#FFFDF9',
    border: '#E2D2C0',
    primary: '#E0651A',
    primarySoft: '#FDF5EC',
    accent: '#3D2618',
    accentSoft: '#F6EFE6',
    text: '#22140D',
    muted: '#695040',
    badgeText: '#FFFFFF',
    headerBg: '#3D2618',
  },
  paper_gold: {
    id: 'paper_gold',
    name: '财报米纸金',
    bg: '#FAF6EE',
    surface: '#FFFFFF',
    border: '#E7DAC6',
    primary: '#B45309',
    primarySoft: '#FEF3C7',
    accent: '#1C1917',
    accentSoft: '#F5F5F4',
    text: '#1C1917',
    muted: '#57534E',
    badgeText: '#FFFFFF',
    headerBg: '#78350F',
  },
  crimson_alert: {
    id: 'crimson_alert',
    name: '避坑警示红',
    bg: '#FFFBF9',
    surface: '#FFFFFF',
    border: '#FECACA',
    primary: '#B91C1C',
    primarySoft: '#FEF2F2',
    accent: '#9A3412',
    accentSoft: '#FFF7ED',
    text: '#111827',
    muted: '#4B5563',
    badgeText: '#FFFFFF',
    headerBg: '#991B1B',
  },
  editorial_blue: {
    id: 'editorial_blue',
    name: '商务财税蓝',
    bg: '#F8FAFC',
    surface: '#FFFFFF',
    border: '#CBD5E1',
    primary: '#1D4ED8',
    primarySoft: '#EFF6FF',
    accent: '#0F766E',
    accentSoft: '#F0FDFA',
    text: '#0F172A',
    muted: '#475569',
    badgeText: '#FFFFFF',
    headerBg: '#1E3A8A',
  },
  slate_pro: {
    id: 'slate_pro',
    name: '深墨专业版',
    bg: '#0F172A',
    surface: '#1E293B',
    border: '#334155',
    primary: '#38BDF8',
    primarySoft: '#0C4A6E',
    accent: '#34D399',
    accentSoft: '#064E3B',
    text: '#F8FAFC',
    muted: '#CBD5E1',
    badgeText: '#0F172A',
    headerBg: '#0284C7',
  },
};

const WECHAT_COVER_PALETTES = {
  warm: {
    bgStart: '#3A2316',
    bgMid: '#6E3618',
    bgEnd: '#C85A18',
    accent: '#FFD3A6',
    barColor: '#E0651A',
    chipBg: 'rgba(255,248,238,0.18)',
    cardBg: 'rgba(255,253,249,0.97)',
    ink: '#22140D',
  },
  blue: {
    bgStart: '#0F2557',
    bgMid: '#183B8E',
    bgEnd: '#1D4ED8',
    accent: '#93C5FD',
    barColor: '#1D4ED8',
    chipBg: 'rgba(255,255,255,0.16)',
    cardBg: 'rgba(255,255,255,0.95)',
    ink: '#0F172A',
  },
  crimson: {
    bgStart: '#5C1111',
    bgMid: '#8C1818',
    bgEnd: '#B91C1C',
    accent: '#FCA5A5',
    barColor: '#B91C1C',
    chipBg: 'rgba(255,255,255,0.16)',
    cardBg: 'rgba(255,255,255,0.95)',
    ink: '#1F2937',
  },
  ink: {
    bgStart: '#111827',
    bgMid: '#1F2937',
    bgEnd: '#334155',
    accent: '#38BDF8',
    barColor: '#111827',
    chipBg: 'rgba(255,255,255,0.14)',
    cardBg: 'rgba(255,255,255,0.95)',
    ink: '#111827',
  },
};

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(ctx, text, maxWidth, maxLines = 10) {
  const rawParagraphs = String(text || '').split(/\r?\n/);
  const lines = [];

  for (const para of rawParagraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    let current = '';
    for (const ch of trimmed) {
      const candidate = current + ch;
      if (ctx.measureText(candidate).width > maxWidth && current) {
        lines.push(current);
        current = ch;
        if (lines.length >= maxLines) break;
      } else {
        current = candidate;
      }
    }
    if (current && lines.length < maxLines) {
      lines.push(current);
    }
    if (lines.length >= maxLines) break;
  }

  if (lines.length === maxLines && rawParagraphs.join('').length > lines.join('').length) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.slice(0, Math.max(1, last.length - 1)) + '…';
  }
  return lines;
}

/**
 * 渲染单张小红书 1080×1440 (3:4) 卡片到指定 Canvas
 */
export function renderXhsCardToCanvas(
  canvas,
  card,
  { themeId = 'dst_warm', totalCards = 5, brandName = '电商通开票' } = {}
) {
  const W = 1080;
  const H = 1440;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const t = XHS_CARD_THEMES[themeId] || XHS_CARD_THEMES.dst_warm;

  // 背景底色
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, W, H);

  // 顶部细色带
  ctx.fillStyle = t.primary;
  ctx.fillRect(0, 0, W, 14);

  // 外框极细纸张边界线
  ctx.strokeStyle = t.border;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 44, 48, W - 88, H - 96, 28);
  ctx.stroke();

  // 顶部页眉栏：角标 + 页码
  const padX = 84;
  ctx.font = `700 28px ${FONT_STACK}`;
  const badgeText = String(card.badge || '电商通开票 · 实战');
  const badgeW = Math.min(640, ctx.measureText(badgeText).width + 52);
  drawRoundedRect(ctx, padX, 88, badgeW, 56, 12);
  ctx.fillStyle = t.primary;
  ctx.fill();

  ctx.fillStyle = t.badgeText;
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, padX + 26, 117);

  // 页码指示器 01 / 05
  const pageText = `${String(card.index || 1).padStart(2, '0')} / ${String(totalCards).padStart(2, '0')}`;
  ctx.font = `700 28px ${FONT_STACK}`;
  ctx.fillStyle = t.muted;
  ctx.textAlign = 'right';
  ctx.fillText(pageText, W - padX, 117);
  ctx.textAlign = 'left';

  if (card.type === 'cover') {
    drawCoverBody(ctx, card, t, W, H, padX);
  } else if (card.type === 'comparison') {
    drawComparisonBody(ctx, card, t, W, H, padX);
  } else {
    drawListCardBody(ctx, card, t, W, H, padX);
  }

  // 底部品牌页脚栏
  ctx.strokeStyle = t.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, H - 150);
  ctx.lineTo(W - padX, H - 150);
  ctx.stroke();

  ctx.font = `600 26px ${FONT_STACK}`;
  ctx.fillStyle = t.muted;
  ctx.textBaseline = 'middle';
  const footerText = card.footer || `${brandName} · 多主体多平台聚合开票`;
  const footerLines = wrapTextLines(ctx, footerText, W - padX * 2 - 210, 1);
  ctx.fillText(footerLines[0] || '', padX, H - 102);

  ctx.font = `700 24px ${FONT_STACK}`;
  ctx.fillStyle = t.primary;
  ctx.textAlign = 'right';
  ctx.fillText(brandName.slice(0, 8), W - padX, H - 102);
  ctx.textAlign = 'left';
}

function drawCoverBody(ctx, card, t, W, H, padX) {
  const contentW = W - padX * 2;

  drawRoundedRect(ctx, padX, 200, contentW, 860, 28);
  ctx.fillStyle = t.surface;
  ctx.fill();
  ctx.strokeStyle = t.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 左侧竖向装饰条
  drawRoundedRect(ctx, padX + 44, 260, 12, 132, 6);
  ctx.fillStyle = t.primary;
  ctx.fill();

  // 大标题
  ctx.font = `800 70px ${FONT_STACK}`;
  ctx.fillStyle = t.text;
  ctx.textBaseline = 'top';
  const titleLines = wrapTextLines(ctx, card.title || '电商聚合开票实战指南', contentW - 120, 4);
  let y = 264;
  for (const line of titleLines) {
    ctx.fillText(line, padX + 80, y);
    y += 96;
  }

  // 副标题
  y += 20;
  ctx.font = `500 35px ${FONT_STACK}`;
  ctx.fillStyle = t.muted;
  const subLines = wrapTextLines(ctx, card.subtitle || '', contentW - 120, 3);
  for (const line of subLines) {
    ctx.fillText(line, padX + 80, y);
    y += 52;
  }

  // 核心亮点标签胶囊
  const highlights = Array.isArray(card.highlights)
    ? card.highlights.slice(0, 3)
    : ['多平台聚合', '多主体协同', '自动开票红冲'];
  let pillY = Math.max(y + 52, 748);
  for (let i = 0; i < highlights.length; i++) {
    const item = highlights[i];
    drawRoundedRect(ctx, padX + 56, pillY, contentW - 112, 78, 16);
    ctx.fillStyle = t.primarySoft;
    ctx.fill();
    ctx.strokeStyle = t.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(padX + 104, pillY + 39, 19, 0, Math.PI * 2);
    ctx.fillStyle = t.primary;
    ctx.fill();

    ctx.font = `700 22px ${FONT_STACK}`;
    ctx.fillStyle = t.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), padX + 104, pillY + 40);
    ctx.textAlign = 'left';

    ctx.font = `700 31px ${FONT_STACK}`;
    ctx.fillStyle = t.text;
    const hLine = wrapTextLines(ctx, String(item), contentW - 280, 1)[0] || '';
    ctx.fillText(hLine, padX + 144, pillY + 40);
    pillY += 98;
  }

  ctx.font = `600 30px ${FONT_STACK}`;
  ctx.fillStyle = t.primary;
  ctx.textBaseline = 'top';
  ctx.fillText('👉 左滑查看核心拆解、对比与自查清单', padX + 8, 1128);
}

function drawListCardBody(ctx, card, t, W, H, padX) {
  const contentW = W - padX * 2;

  ctx.font = `800 52px ${FONT_STACK}`;
  ctx.fillStyle = t.text;
  ctx.textBaseline = 'top';
  const titleLines = wrapTextLines(ctx, card.title || '', contentW, 2);
  let y = 186;
  for (const line of titleLines) {
    ctx.fillText(line, padX, y);
    y += 72;
  }

  if (card.subtitle) {
    y += 10;
    ctx.font = `500 29px ${FONT_STACK}`;
    ctx.textBaseline = 'top';
    const subLines = wrapTextLines(ctx, card.subtitle, contentW - 56, 3);
    const lineStep = 46;
    const boxH = subLines.length * lineStep + 40;
    drawRoundedRect(ctx, padX, y, contentW, boxH, 16);
    ctx.fillStyle = t.primarySoft;
    ctx.fill();
    ctx.fillStyle = t.primary;
    let sy = y + 24;
    for (const sl of subLines) {
      ctx.fillText(sl, padX + 28, sy);
      sy += lineStep;
    }
    y += boxH + 32;
  } else {
    y += 28;
  }

  const points = Array.isArray(card.points) ? card.points.slice(0, 4) : [];
  const availableH = H - 175 - y;
  const gap = 24;
  const maxItemH = Math.floor(
    (availableH - gap * Math.max(0, points.length - 1)) / Math.max(1, points.length)
  );

  points.forEach((pt, idx) => {
    ctx.font = `500 30px ${FONT_STACK}`;
    const lines = wrapTextLines(ctx, pt, contentW - 140, 4);
    const itemH = Math.min(Math.max(lines.length * 46 + 48, 130), maxItemH);

    drawRoundedRect(ctx, padX, y, contentW, itemH, 20);
    ctx.fillStyle = t.surface;
    ctx.fill();
    ctx.strokeStyle = t.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    const marker = card.type === 'checklist' ? '✓' : String(idx + 1).padStart(2, '0');
    drawRoundedRect(ctx, padX + 28, y + 28, 64, 64, 16);
    ctx.fillStyle = card.type === 'checklist' ? t.accent : t.primary;
    ctx.fill();

    ctx.font = `800 28px ${FONT_STACK}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(marker, padX + 60, y + 61);
    ctx.textAlign = 'left';

    ctx.font = `500 30px ${FONT_STACK}`;
    ctx.fillStyle = t.text;
    ctx.textBaseline = 'top';
    let ly = y + 28;
    for (const l of lines) {
      ctx.fillText(l, padX + 114, ly);
      ly += 46;
    }

    y += itemH + gap;
  });
}

function drawComparisonBody(ctx, card, t, W, H, padX) {
  const contentW = W - padX * 2;
  ctx.font = `800 52px ${FONT_STACK}`;
  ctx.fillStyle = t.text;
  ctx.textBaseline = 'top';
  const titleLines = wrapTextLines(ctx, card.title || '传统手开 vs 聚合开票方案', contentW, 2);
  let y = 186;
  for (const line of titleLines) {
    ctx.fillText(line, padX, y);
    y += 72;
  }

  if (card.subtitle) {
    ctx.font = `500 29px ${FONT_STACK}`;
    ctx.fillStyle = t.muted;
    ctx.fillText(card.subtitle, padX, y + 4);
    y += 64;
  } else {
    y += 24;
  }

  const col1W = Math.floor(contentW * 0.24);
  const col2W = Math.floor(contentW * 0.37);
  const col3W = contentW - col1W - col2W;

  drawRoundedRect(ctx, padX, y, contentW, 74, 14);
  ctx.fillStyle = t.headerBg;
  ctx.fill();

  ctx.font = `700 27px ${FONT_STACK}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.fillText('核心维度', padX + 20, y + 37);
  ctx.fillText('传统人工模式', padX + col1W + 20, y + 37);
  ctx.fillText('聚合开票方案', padX + col1W + col2W + 20, y + 37);
  y += 92;

  const rows = Array.isArray(card.rows) ? card.rows.slice(0, 4) : [];
  for (const row of rows) {
    ctx.font = `500 26px ${FONT_STACK}`;
    const mLines = wrapTextLines(ctx, row.manual || '', col2W - 36, 5);
    const sLines = wrapTextLines(ctx, row.saas || '', col3W - 36, 5);
    const dLines = wrapTextLines(ctx, row.dimension || '', col1W - 28, 3);
    const maxL = Math.max(mLines.length, sLines.length, dLines.length, 2);
    const rowH = maxL * 40 + 48;

    drawRoundedRect(ctx, padX, y, contentW, rowH, 16);
    ctx.fillStyle = t.surface;
    ctx.fill();
    ctx.strokeStyle = t.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    drawRoundedRect(ctx, padX + col1W + col2W, y + 2, col3W - 2, rowH - 4, 14);
    ctx.fillStyle = t.primarySoft;
    ctx.fill();

    ctx.textBaseline = 'top';
    ctx.font = `700 27px ${FONT_STACK}`;
    ctx.fillStyle = t.text;
    dLines.forEach((l, i) => ctx.fillText(l, padX + 18, y + 24 + i * 40));

    ctx.font = `500 25px ${FONT_STACK}`;
    ctx.fillStyle = t.muted;
    mLines.forEach((l, i) => ctx.fillText(l, padX + col1W + 18, y + 24 + i * 40));

    ctx.font = `700 25px ${FONT_STACK}`;
    ctx.fillStyle = t.primary;
    sLines.forEach((l, i) => ctx.fillText(l, padX + col1W + col2W + 18, y + 24 + i * 40));

    y += rowH + 22;
  }
}

/**
 * 渲染微信公众号 900×383 (2.35:1) 头图封面（默认电商通暖橙品牌色调 + 动态指标卡片）
 */
export function renderWechatCoverToCanvas(canvas, spec = {}) {
  const W = 900;
  const H = 383;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const pal = WECHAT_COVER_PALETTES[spec.theme] || WECHAT_COVER_PALETTES.warm;

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, pal.bgStart);
  grad.addColorStop(0.55, pal.bgMid || pal.bgEnd);
  grad.addColorStop(1, pal.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = '#FFFDF9';
  ctx.beginPath();
  ctx.arc(W - 80, H + 40, 290, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(W - 220, -40, 170, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const padX = 54;
  const leftW = 520;

  const badge = String(spec.badge || '电商通开票 · 深度实务');
  ctx.font = `700 17px ${FONT_STACK}`;
  const bw = Math.min(360, ctx.measureText(badge).width + 32);
  drawRoundedRect(ctx, padX, 42, bw, 34, 8);
  ctx.fillStyle = pal.chipBg;
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.fillText(badge, padX + 16, 60);

  ctx.font = `800 38px ${FONT_STACK}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'top';
  const headLines = wrapTextLines(ctx, spec.headline || '多公司多平台聚合开票指南', leftW, 3);
  let y = 98;
  for (const line of headLines) {
    ctx.fillText(line, padX, y);
    y += 52;
  }

  ctx.font = `500 19px ${FONT_STACK}`;
  ctx.fillStyle = 'rgba(255,250,243,0.88)';
  const subLines = wrapTextLines(
    ctx,
    spec.subline || '多主体聚合 · 自动开票 · 自动上传 · 自动红冲',
    leftW,
    2
  );
  y += 10;
  for (const line of subLines) {
    ctx.fillText(line, padX, y);
    y += 30;
  }

  ctx.font = `700 16px ${FONT_STACK}`;
  ctx.fillStyle = pal.accent;
  ctx.fillText(`${spec.brandName || '电商通开票'}  ｜  多主体 · 多平台聚合开票SaaS`, padX, H - 46);

  // 右侧动态数电票卡片视觉图形
  const cardX = 616;
  const cardY = 58;
  const cardW = 232;
  const cardH = 266;

  ctx.save();
  ctx.globalAlpha = 0.22;
  drawRoundedRect(ctx, cardX + 16, cardY + 14, cardW, cardH, 16);
  ctx.fillStyle = '#FFFDF9';
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fillStyle = pal.cardBg;
  ctx.fill();

  ctx.fillStyle = pal.barColor || pal.bgEnd;
  drawRoundedRect(ctx, cardX + 18, cardY + 20, 102, 26, 6);
  ctx.fill();
  ctx.font = `700 13px ${FONT_STACK}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.fillText('数电票 · 合规', cardX + 27, cardY + 33);

  ctx.beginPath();
  ctx.arc(cardX + cardW - 36, cardY + 34, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#246B3E';
  ctx.fill();
  ctx.font = `800 18px ${FONT_STACK}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText('✓', cardX + cardW - 36, cardY + 35);
  ctx.textAlign = 'left';

  const metrics =
    Array.isArray(spec.metrics) && spec.metrics.length >= 3
      ? spec.metrics.slice(0, 3)
      : [
          { label: '多平台聚合', val: '自动归集', ratio: 0.92 },
          { label: '多主体在线', val: '稳定不掉线', ratio: 0.86 },
          { label: '合并与红冲', val: '自动闭环', ratio: 0.8 },
        ];
  let my = cardY + 72;
  for (const m of metrics) {
    ctx.font = `700 14px ${FONT_STACK}`;
    ctx.fillStyle = pal.ink;
    ctx.textBaseline = 'top';
    ctx.fillText(String(m.label || '').slice(0, 10), cardX + 18, my);

    ctx.font = `600 12px ${FONT_STACK}`;
    ctx.fillStyle = pal.barColor || pal.bgEnd;
    ctx.textAlign = 'right';
    ctx.fillText(String(m.val || ''), cardX + cardW - 18, my + 2);
    ctx.textAlign = 'left';

    drawRoundedRect(ctx, cardX + 18, my + 24, cardW - 36, 9, 5);
    ctx.fillStyle = '#EFE4D6';
    ctx.fill();

    drawRoundedRect(ctx, cardX + 18, my + 24, Math.round((cardW - 36) * (m.ratio || 0.85)), 9, 5);
    ctx.fillStyle = pal.barColor || pal.bgEnd;
    ctx.fill();
    my += 56;
  }
}

export function canvasToUint8Array(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) return reject(new Error('Canvas 导出 PNG 失败'));
      const buf = await blob.arrayBuffer();
      resolve(new Uint8Array(buf));
    }, 'image/png');
  });
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 500);
}
