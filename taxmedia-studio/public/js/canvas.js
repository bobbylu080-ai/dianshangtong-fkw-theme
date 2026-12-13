/**
 * HTML5 Canvas 视觉排版引擎（零外部依赖）
 * 1. 小红书 1080×1440 (3:4) 知识干货卡片（封面 / 痛点 / 步骤 / 对比表 / 自查清单）
 * 2. 微信公众号 900×383 (2.35:1) 头图封面
 */

const FONT_STACK =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "WenQuanYi Micro Hei", system-ui, sans-serif';

export const XHS_CARD_THEMES = {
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
  blue: {
    bgStart: '#0F2557',
    bgEnd: '#1D4ED8',
    accent: '#60A5FA',
    chipBg: 'rgba(255,255,255,0.16)',
    cardBg: 'rgba(255,255,255,0.95)',
    ink: '#0F172A',
  },
  crimson: {
    bgStart: '#5C1111',
    bgEnd: '#B91C1C',
    accent: '#FCA5A5',
    chipBg: 'rgba(255,255,255,0.16)',
    cardBg: 'rgba(255,255,255,0.95)',
    ink: '#1F2937',
  },
  ink: {
    bgStart: '#111827',
    bgEnd: '#334155',
    accent: '#38BDF8',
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
export function renderXhsCardToCanvas(canvas, card, { themeId = 'editorial_blue', totalCards = 5, brandName = '电商通开票SaaS' } = {}) {
  const W = 1080;
  const H = 1440;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const t = XHS_CARD_THEMES[themeId] || XHS_CARD_THEMES.editorial_blue;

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
  const badgeText = String(card.badge || '电商财税实战');
  const badgeW = Math.min(620, ctx.measureText(badgeText).width + 52);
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
  const footerText = card.footer || `${brandName} · 电商财务开票实战`;
  const footerLines = wrapTextLines(ctx, footerText, W - padX * 2 - 160, 1);
  ctx.fillText(footerLines[0] || '', padX, H - 102);

  // 右下角简章标记
  ctx.font = `700 24px ${FONT_STACK}`;
  ctx.fillStyle = t.primary;
  ctx.textAlign = 'right';
  ctx.fillText('TaxMedia', W - padX, H - 102);
  ctx.textAlign = 'left';
}

function drawCoverBody(ctx, card, t, W, H, padX) {
  const contentW = W - padX * 2;

  // 主视觉卡片容器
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

  // 大标题（高辨识度粗体）
  ctx.font = `800 72px ${FONT_STACK}`;
  ctx.fillStyle = t.text;
  ctx.textBaseline = 'top';
  const titleLines = wrapTextLines(ctx, card.title || '电商财税开票指南', contentW - 120, 4);
  let y = 264;
  for (const line of titleLines) {
    ctx.fillText(line, padX + 80, y);
    y += 98;
  }

  // 副标题
  y += 22;
  ctx.font = `500 36px ${FONT_STACK}`;
  ctx.fillStyle = t.muted;
  const subLines = wrapTextLines(ctx, card.subtitle || '', contentW - 120, 3);
  for (const line of subLines) {
    ctx.fillText(line, padX + 80, y);
    y += 54;
  }

  // 核心亮点标签胶囊
  const highlights = Array.isArray(card.highlights) ? card.highlights.slice(0, 3) : ['政策拆解', '实操步骤', 'SaaS提效'];
  let pillY = Math.max(y + 56, 760);
  for (let i = 0; i < highlights.length; i++) {
    const item = highlights[i];
    drawRoundedRect(ctx, padX + 56, pillY, contentW - 112, 76, 16);
    ctx.fillStyle = t.primarySoft;
    ctx.fill();

    // 编号圆点
    ctx.beginPath();
    ctx.arc(padX + 104, pillY + 38, 18, 0, Math.PI * 2);
    ctx.fillStyle = t.primary;
    ctx.fill();

    ctx.font = `700 22px ${FONT_STACK}`;
    ctx.fillStyle = t.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), padX + 104, pillY + 39);
    ctx.textAlign = 'left';

    ctx.font = `700 32px ${FONT_STACK}`;
    ctx.fillStyle = t.text;
    ctx.fillText(String(item).slice(0, 24), padX + 144, pillY + 39);
    pillY += 96;
  }

  // 封面底部提示语
  ctx.font = `600 30px ${FONT_STACK}`;
  ctx.fillStyle = t.primary;
  ctx.textBaseline = 'top';
  ctx.fillText('👉 左滑查看完整实操步骤与财务自查清单', padX + 8, 1128);
}

function drawListCardBody(ctx, card, t, W, H, padX) {
  const contentW = W - padX * 2;

  // 标题
  ctx.font = `800 54px ${FONT_STACK}`;
  ctx.fillStyle = t.text;
  ctx.textBaseline = 'top';
  const titleLines = wrapTextLines(ctx, card.title || '', contentW, 2);
  let y = 186;
  for (const line of titleLines) {
    ctx.fillText(line, padX, y);
    y += 74;
  }

  // 副标题 / 数据说明块
  if (card.subtitle) {
    y += 10;
    ctx.font = `500 30px ${FONT_STACK}`;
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
    y += boxH + 34;
  } else {
    y += 28;
  }

  // 要点卡片列表
  const points = Array.isArray(card.points) ? card.points.slice(0, 4) : [];
  const availableH = H - 175 - y;
  const gap = 24;
  const maxItemH = Math.floor((availableH - gap * Math.max(0, points.length - 1)) / Math.max(1, points.length));

  points.forEach((pt, idx) => {
    ctx.font = `500 31px ${FONT_STACK}`;
    const lines = wrapTextLines(ctx, pt, contentW - 140, 4);
    const itemH = Math.min(Math.max(lines.length * 46 + 48, 130), maxItemH);

    drawRoundedRect(ctx, padX, y, contentW, itemH, 20);
    ctx.fillStyle = t.surface;
    ctx.fill();
    ctx.strokeStyle = t.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    // 序号徽章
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

    // 正文
    ctx.font = `500 31px ${FONT_STACK}`;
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
  ctx.font = `800 54px ${FONT_STACK}`;
  ctx.fillStyle = t.text;
  ctx.textBaseline = 'top';
  const titleLines = wrapTextLines(ctx, card.title || '传统手开 vs 聚合开票SaaS', contentW, 2);
  let y = 186;
  for (const line of titleLines) {
    ctx.fillText(line, padX, y);
    y += 74;
  }

  if (card.subtitle) {
    ctx.font = `500 30px ${FONT_STACK}`;
    ctx.fillStyle = t.muted;
    ctx.fillText(card.subtitle, padX, y + 4);
    y += 66;
  } else {
    y += 24;
  }

  // 表头
  const col1W = Math.floor(contentW * 0.24);
  const col2W = Math.floor(contentW * 0.37);
  const col3W = contentW - col1W - col2W;

  drawRoundedRect(ctx, padX, y, contentW, 74, 14);
  ctx.fillStyle = t.headerBg;
  ctx.fill();

  ctx.font = `700 28px ${FONT_STACK}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.fillText('核心维度', padX + 20, y + 37);
  ctx.fillText('传统人工模式', padX + col1W + 20, y + 37);
  ctx.fillText('聚合开票 SaaS', padX + col1W + col2W + 20, y + 37);
  y += 92;

  const rows = Array.isArray(card.rows) ? card.rows.slice(0, 4) : [];
  for (const row of rows) {
    ctx.font = `500 27px ${FONT_STACK}`;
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

    // 右列高亮底色
    drawRoundedRect(ctx, padX + col1W + col2W, y + 2, col3W - 2, rowH - 4, 14);
    ctx.fillStyle = t.primarySoft;
    ctx.fill();

    ctx.textBaseline = 'top';
    ctx.font = `700 28px ${FONT_STACK}`;
    ctx.fillStyle = t.text;
    dLines.forEach((l, i) => ctx.fillText(l, padX + 18, y + 24 + i * 40));

    ctx.font = `500 26px ${FONT_STACK}`;
    ctx.fillStyle = t.muted;
    mLines.forEach((l, i) => ctx.fillText(l, padX + col1W + 18, y + 24 + i * 40));

    ctx.font = `700 26px ${FONT_STACK}`;
    ctx.fillStyle = t.primary;
    sLines.forEach((l, i) => ctx.fillText(l, padX + col1W + col2W + 18, y + 24 + i * 40));

    y += rowH + 22;
  }
}

/**
 * 渲染微信公众号 900×383 (2.35:1) 头图封面
 */
export function renderWechatCoverToCanvas(canvas, spec = {}) {
  const W = 900;
  const H = 383;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const pal = WECHAT_COVER_PALETTES[spec.theme] || WECHAT_COVER_PALETTES.blue;

  // 背景斜向渐变
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, pal.bgStart);
  grad.addColorStop(1, pal.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // 柔和建筑感圆弧装饰（克制、克莱因蓝/财经封面风格）
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(W - 80, H + 40, 290, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(W - 220, -40, 170, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 左侧内容区
  const padX = 54;
  const leftW = 520;

  // 顶部标签
  const badge = String(spec.badge || '电商财税深度实务');
  ctx.font = `700 17px ${FONT_STACK}`;
  const bw = Math.min(340, ctx.measureText(badge).width + 32);
  drawRoundedRect(ctx, padX, 42, bw, 34, 8);
  ctx.fillStyle = pal.chipBg;
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.fillText(badge, padX + 16, 60);

  // 主标题
  ctx.font = `800 38px ${FONT_STACK}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'top';
  const headLines = wrapTextLines(ctx, spec.headline || '数电票批量开票与合规避坑指南', leftW, 3);
  let y = 98;
  for (const line of headLines) {
    ctx.fillText(line, padX, y);
    y += 52;
  }

  // 副标题
  ctx.font = `500 19px ${FONT_STACK}`;
  ctx.fillStyle = 'rgba(255,255,255,0.86)';
  const subLines = wrapTextLines(ctx, spec.subline || '多店铺订单自动同步 · 仅退款智能红冲', leftW, 2);
  y += 10;
  for (const line of subLines) {
    ctx.fillText(line, padX, y);
    y += 30;
  }

  // 底部品牌条
  ctx.font = `700 16px ${FONT_STACK}`;
  ctx.fillStyle = pal.accent;
  ctx.fillText(`${spec.brandName || '电商通开票SaaS'}  ｜  财税媒工坊出品`, padX, H - 46);

  // 右侧抽象“数电票与自动化对账卡片”视觉图形
  const cardX = 616;
  const cardY = 58;
  const cardW = 232;
  const cardH = 266;

  // 背后叠卡阴影层
  ctx.save();
  ctx.globalAlpha = 0.22;
  drawRoundedRect(ctx, cardX + 16, cardY + 14, cardW, cardH, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // 前景电子票卡片
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fillStyle = pal.cardBg;
  ctx.fill();

  // 电子票顶条
  ctx.fillStyle = pal.bgEnd;
  drawRoundedRect(ctx, cardX + 18, cardY + 20, 96, 26, 6);
  ctx.fill();
  ctx.font = `700 13px ${FONT_STACK}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.fillText('数电票 · XML', cardX + 27, cardY + 33);

  // 合规对勾印章
  ctx.beginPath();
  ctx.arc(cardX + cardW - 36, cardY + 34, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#059669';
  ctx.fill();
  ctx.font = `800 18px ${FONT_STACK}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText('✓', cardX + cardW - 36, cardY + 35);
  ctx.textAlign = 'left';

  // 模拟指标条
  const metrics = [
    { label: '多店自动开票', val: '秒级回传', ratio: 0.92 },
    { label: '仅退款联动红冲', val: '防多缴税', ratio: 0.84 },
    { label: '500万阈值预警', val: '实时监控', ratio: 0.76 },
  ];
  let my = cardY + 72;
  for (const m of metrics) {
    ctx.font = `700 14px ${FONT_STACK}`;
    ctx.fillStyle = pal.ink;
    ctx.textBaseline = 'top';
    ctx.fillText(m.label, cardX + 18, my);

    ctx.font = `600 12px ${FONT_STACK}`;
    ctx.fillStyle = pal.bgEnd;
    ctx.textAlign = 'right';
    ctx.fillText(m.val, cardX + cardW - 18, my + 2);
    ctx.textAlign = 'left';

    drawRoundedRect(ctx, cardX + 18, my + 24, cardW - 36, 9, 5);
    ctx.fillStyle = '#E2E8F0';
    ctx.fill();

    drawRoundedRect(ctx, cardX + 18, my + 24, Math.round((cardW - 36) * m.ratio), 9, 5);
    ctx.fillStyle = pal.bgEnd;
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
