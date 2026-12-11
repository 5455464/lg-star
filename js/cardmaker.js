/* ============================================
   STAR · 记录卡片导出
   两种卡片：专属记录卡片（黑金） / 普通记录卡片（备份）
   Canvas 栅格绘制（非矢量）· 毛玻璃质感 · 导出 PNG
   ============================================ */

import { CARDS, cardIdsLabel } from './data.js';
import { SFX, vibrate } from './audio.js';
import { downloadBlob } from './download.js';

const W = 720, H = 1080;

/* 面板几何 */
const PANEL = { x: 48, y: 48, w: W - 96, h: H - 96, r: 26 };

/* 专属记录卡片配色：按作者的 theme 字段选择 */
const EXCLUSIVE = {
  blackgold: {
    bg: '#0E0D0A',
    blob: ['rgba(201,162,75,0.50)', 'rgba(227,199,122,0.26)', 'rgba(96,72,24,0.55)'],
    glassTint: 'rgba(26,22,15,0.52)',
    glassEdge: 'rgba(201,162,75,0.52)',
    glassHi: 'rgba(255,238,190,0.26)',
    frame: '#C9A24B',
    frameSoft: 'rgba(201,162,75,0.30)',
    ink: '#F6F0E0', body: '#CFC4A6', faint: '#8E8060',
    brand: '#C9A24B', brandSoft: '#E3C77A',
    grain: 'rgba(255,255,255,0.05)',
    tag: '专属记录卡片', tagEn: 'EXCLUSIVE RECORD',
    seal: 'LIMITED · 001'
  },
  blackyellow: {
    bg: '#0B0A06',
    blob: ['rgba(242,196,0,0.52)', 'rgba(255,216,77,0.26)', 'rgba(110,88,0,0.55)'],
    glassTint: 'rgba(24,21,10,0.55)',
    glassEdge: 'rgba(242,196,0,0.55)',
    glassHi: 'rgba(255,232,150,0.28)',
    frame: '#F2C400',
    frameSoft: 'rgba(242,196,0,0.32)',
    ink: '#FBF6DC', body: '#DCD2A8', faint: '#8A7C46',
    brand: '#F2C400', brandSoft: '#FFD84D',
    grain: 'rgba(255,255,255,0.05)',
    tag: '专属记录卡片', tagEn: 'EXCLUSIVE RECORD',
    seal: 'STAR005 · EXCLUSIVE'
  },
  star002: {
    bg: '#0E0C15',
    blob: ['rgba(139,92,246,0.50)', 'rgba(167,139,250,0.26)', 'rgba(55,32,120,0.55)'],
    glassTint: 'rgba(26,22,48,0.52)',
    glassEdge: 'rgba(139,92,246,0.52)',
    glassHi: 'rgba(216,201,255,0.26)',
    frame: '#8B5CF6',
    frameSoft: 'rgba(139,92,246,0.30)',
    ink: '#F5F1FF', body: '#D9D2F2', faint: '#8A82C0',
    brand: '#8B5CF6', brandSoft: '#A78BFA',
    grain: 'rgba(255,255,255,0.05)',
    tag: '专属记录卡片', tagEn: 'EXCLUSIVE RECORD',
    seal: 'STAR002 · EXCLUSIVE'
  },
  star003: {
    bg: '#0D0A0A',
    blob: ['rgba(229,72,77,0.50)', 'rgba(255,107,107,0.26)', 'rgba(60,16,18,0.55)'],
    glassTint: 'rgba(30,10,12,0.52)',
    glassEdge: 'rgba(229,72,77,0.52)',
    glassHi: 'rgba(255,199,199,0.26)',
    frame: '#E5484D',
    frameSoft: 'rgba(229,72,77,0.30)',
    ink: '#FDF5F4', body: '#E9C9C9', faint: '#9E6B6B',
    brand: '#E5484D', brandSoft: '#FF6B6B',
    grain: 'rgba(255,255,255,0.05)',
    tag: '专属记录卡片', tagEn: 'EXCLUSIVE RECORD',
    seal: 'STAR003 · EXCLUSIVE'
  },
  star004: {
    bg: '#F5FBFB',
    blob: ['rgba(20,153,168,0.42)', 'rgba(60,198,214,0.26)', 'rgba(13,75,84,0.20)'],
    glassTint: 'rgba(255,255,255,0.62)',
    glassEdge: 'rgba(20,153,168,0.45)',
    glassHi: 'rgba(255,255,255,0.9)',
    frame: '#1499A8',
    frameSoft: 'rgba(20,153,168,0.30)',
    ink: '#0D2B31', body: '#2E4E54', faint: '#7A959B',
    brand: '#1499A8', brandSoft: '#3CC6D6',
    grain: 'rgba(13,43,49,0.04)',
    tag: '专属记录卡片', tagEn: 'EXCLUSIVE RECORD',
    seal: 'STAR004 · EXCLUSIVE'
  },
  redwhite: {
    bg: '#FDF7F7',
    blob: ['rgba(216,58,63,0.34)', 'rgba(255,120,120,0.22)', 'rgba(180,60,60,0.18)'],
    glassTint: 'rgba(255,255,255,0.66)',
    glassEdge: 'rgba(216,58,63,0.45)',
    glassHi: 'rgba(255,255,255,0.9)',
    frame: '#D83A3F',
    frameSoft: 'rgba(216,58,63,0.30)',
    ink: '#2A1414', body: '#5A3A3A', faint: '#A07878',
    brand: '#D83A3F', brandSoft: '#E85555',
    grain: 'rgba(216,58,63,0.04)',
    tag: '专属记录卡片', tagEn: 'EXCLUSIVE RECORD',
    seal: 'STAR006 · EXCLUSIVE'
  },
  blackgreen: {
    bg: '#0A0F0C',
    blob: ['rgba(52,211,153,0.42)', 'rgba(110,231,183,0.20)', 'rgba(16,60,44,0.55)'],
    glassTint: 'rgba(20,32,26,0.52)',
    glassEdge: 'rgba(52,211,153,0.45)',
    glassHi: 'rgba(110,231,183,0.26)',
    frame: '#34D399',
    frameSoft: 'rgba(52,211,153,0.30)',
    ink: '#F0FBF6', body: '#C9DED4', faint: '#6FA892',
    brand: '#34D399', brandSoft: '#6EE7B7',
    grain: 'rgba(255,255,255,0.05)',
    tag: '专属记录卡片', tagEn: 'EXCLUSIVE RECORD',
    seal: 'STAR007 · EXCLUSIVE'
  },
  star008: {
    bg: '#FDF7FB',
    blob: ['rgba(139,92,246,0.30)', 'rgba(167,139,250,0.22)', 'rgba(80,40,120,0.16)'],
    glassTint: 'rgba(255,255,255,0.66)',
    glassEdge: 'rgba(139,92,246,0.45)',
    glassHi: 'rgba(255,255,255,0.9)',
    frame: '#8B5CF6',
    frameSoft: 'rgba(139,92,246,0.30)',
    ink: '#2A1B2E', body: '#4A3A52', faint: '#9B8BB0',
    brand: '#8B5CF6', brandSoft: '#A78BFA',
    grain: 'rgba(80,40,120,0.04)',
    tag: '专属记录卡片', tagEn: 'EXCLUSIVE RECORD',
    seal: 'STAR008 · LIMITED'
  },
  star009: {
    bg: '#FAFBFC',
    blob: ['rgba(90,100,114,0.30)', 'rgba(140,152,165,0.20)', 'rgba(40,50,60,0.16)'],
    glassTint: 'rgba(255,255,255,0.66)',
    glassEdge: 'rgba(90,100,114,0.42)',
    glassHi: 'rgba(255,255,255,0.9)',
    frame: '#5A6472',
    frameSoft: 'rgba(90,100,114,0.30)',
    ink: '#1E252C', body: '#3A454F', faint: '#8A95A1',
    brand: '#5A6472', brandSoft: '#6C7A89',
    grain: 'rgba(30,40,50,0.04)',
    tag: '专属记录卡片', tagEn: 'EXCLUSIVE RECORD',
    seal: 'STAR009 · LIMITED'
  },
  star010: {
    bg: '#FFFDF2',
    blob: ['rgba(217,164,0,0.32)', 'rgba(232,185,35,0.22)', 'rgba(150,110,0,0.16)'],
    glassTint: 'rgba(255,255,255,0.66)',
    glassEdge: 'rgba(217,164,0,0.45)',
    glassHi: 'rgba(255,255,255,0.9)',
    frame: '#D9A400',
    frameSoft: 'rgba(217,164,0,0.30)',
    ink: '#2A2410', body: '#4A4222', faint: '#A89A68',
    brand: '#D9A400', brandSoft: '#E8B923',
    grain: 'rgba(150,110,0,0.04)',
    tag: '专属记录卡片', tagEn: 'EXCLUSIVE RECORD',
    seal: 'STAR010 · LIMITED'
  },
  greenwhite: {
    bg: '#F3FBF6',
    blob: ['rgba(22,163,74,0.30)', 'rgba(110,231,183,0.22)', 'rgba(6,78,59,0.16)'],
    glassTint: 'rgba(255,255,255,0.68)',
    glassEdge: 'rgba(22,163,74,0.42)',
    glassHi: 'rgba(255,255,255,0.92)',
    frame: '#16A34A',
    frameSoft: 'rgba(22,163,74,0.28)',
    ink: '#0F2A1A', body: '#2F5540', faint: '#7FA691',
    brand: '#16A34A', brandSoft: '#22C55E',
    grain: 'rgba(15,42,26,0.04)',
    tag: '专属记录卡片', tagEn: 'EXCLUSIVE RECORD',
    seal: 'STAR011 · EXCLUSIVE'
  },
  star012: {
    bg: '#0A0710',
    blob: ['rgba(168,85,247,0.40)', 'rgba(216,180,254,0.18)', 'rgba(58,20,92,0.55)'],
    glassTint: 'rgba(26,16,38,0.55)',
    glassEdge: 'rgba(168,85,247,0.45)',
    glassHi: 'rgba(216,180,254,0.24)',
    frame: '#A855F7',
    frameSoft: 'rgba(168,85,247,0.30)',
    ink: '#F6F0FF', body: '#D6CBEC', faint: '#8E7BB0',
    brand: '#A855F7', brandSoft: '#D8B4FE',
    grain: 'rgba(255,255,255,0.05)',
    tag: '专属记录卡片', tagEn: 'EXCLUSIVE RECORD',
    seal: 'STAR012 · LIMITED'
  }
};

/* 普通记录卡片（浅色备份版） */
const BACKUP = {
  bg: '#FBF7EE',
  blob: ['rgba(233,186,107,0.55)', 'rgba(250,231,201,0.85)', 'rgba(168,94,10,0.22)'],
  glassTint: 'rgba(255,253,246,0.58)',
  glassEdge: 'rgba(255,255,255,0.92)',
  glassHi: 'rgba(255,255,255,0.90)',
  frame: '#E4D8BF',
  frameSoft: 'rgba(46,36,18,0.10)',
  ink: '#1C1710', body: '#4A4234', faint: '#A79D8B',
  brand: '#A85E0A', brandSoft: '#C8821B',
  grain: 'rgba(46,36,18,0.035)',
  tag: '普通记录卡片', tagEn: 'ARCHIVE BACKUP',
  seal: 'ARCHIVE COPY'
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1);
  return t + '…';
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/* ---------- 背景层：纯色底 + 柔焦色块，供毛玻璃“折射” ---------- */
function buildBackdrop(T) {
  const bd = document.createElement('canvas');
  bd.width = W; bd.height = H;
  const c = bd.getContext('2d');

  c.fillStyle = T.bg;
  c.fillRect(0, 0, W, H);

  const blobs = [
    { x: 90,  y: 120, r: 300, col: T.blob[0] },
    { x: 660, y: 380, r: 260, col: T.blob[1] },
    { x: 300, y: 980, r: 340, col: T.blob[2] },
    { x: 620, y: 940, r: 200, col: T.blob[0] }
  ];
  blobs.forEach(b => {
    c.save();
    c.globalAlpha = 0.9;
    c.fillStyle = b.col;
    c.beginPath();
    c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    c.fill();
    c.restore();
  });

  // 模糊副本 —— 玻璃面板内采样到的即“磨砂”
  const blur = document.createElement('canvas');
  blur.width = W; blur.height = H;
  const bc = blur.getContext('2d');
  try { bc.filter = 'blur(46px)'; } catch (e) {}
  bc.drawImage(bd, 0, 0);
  return { sharp: bd, blur };
}

/* ---------- 玻璃面板 ---------- */
function drawGlass(ctx, T, backdrop, path) {
  ctx.save();
  path(ctx);
  ctx.clip();
  // 磨砂底：模糊背景
  ctx.drawImage(backdrop.blur, 0, 0);
  // 玻璃染色
  ctx.fillStyle = T.glassTint;
  ctx.fillRect(PANEL.x - 4, PANEL.y - 4, PANEL.w + 8, PANEL.h + 8);
  ctx.restore();

  // 玻璃边缘 & 顶部高光
  ctx.save();
  path(ctx);
  ctx.strokeStyle = T.glassEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  path(ctx);
  ctx.clip();
  ctx.strokeStyle = T.glassHi;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(PANEL.x + PANEL.r, PANEL.y + 2);
  ctx.lineTo(PANEL.x + PANEL.w - PANEL.r, PANEL.y + 2);
  ctx.stroke();
  ctx.restore();
}

/* ---------- 颗粒质感 ---------- */
function drawGrain(ctx, T) {
  ctx.save();
  ctx.fillStyle = T.grain;
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.restore();
}

/* ---------- 绘制主逻辑 ---------- */
async function drawCard(card, themeKey, withPhoto = true) {
  const T = themeKey === 'backup' ? BACKUP : (EXCLUSIVE[themeKey] || BACKUP);
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');

  try { await document.fonts.ready; } catch (e) {}

  const serif = '"Playfair Display", "Noto Serif SC", serif';
  const sans = 'Inter, "Noto Serif SC", sans-serif';

  const panelPath = (c) => roundRect(c, PANEL.x, PANEL.y, PANEL.w, PANEL.h, PANEL.r);
  const backdrop = buildBackdrop(T);

  // 背景（清晰版）
  ctx.drawImage(backdrop.sharp, 0, 0);

  // 外框 + 四角
  ctx.strokeStyle = T.frame;
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, W - 44, H - 44);
  ctx.strokeStyle = T.frameSoft;
  ctx.lineWidth = 1;
  ctx.strokeRect(34, 34, W - 68, H - 68);
  ctx.fillStyle = T.brand;
  const cs = 12;
  [[22, 22], [W - 22 - cs, 22], [22, H - 22 - cs], [W - 22 - cs, H - 22 - cs]].forEach(([x, y]) => {
    ctx.fillRect(x, y, cs, 2.5); ctx.fillRect(x, y, 2.5, cs);
  });

  // 毛玻璃面板
  drawGlass(ctx, T, backdrop, panelPath);

  const cx = W / 2;

  // 顶部品牌行
  ctx.textAlign = 'left';
  ctx.fillStyle = T.brand;
  ctx.font = `italic 700 27px ${serif}`;
  ctx.fillText('STAR', 84, 104);

  ctx.textAlign = 'right';
  ctx.fillStyle = T.faint;
  ctx.font = `700 12px ${sans}`;
  ctx.fillText(T.tagEn, W - 84, 98);
  ctx.fillText('火柴人作者档案 · STICKMAN AUTHOR ROSTER', W - 84, 118);

  // 上分隔线
  ctx.strokeStyle = T.frameSoft;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(84, 136); ctx.lineTo(W - 84, 136); ctx.stroke();

  // 编号（同属一人的两个编号并列显示）
  ctx.textAlign = 'left';
  const cardIdList = (card.ids && card.ids.length ? card.ids : [card.id]).filter(Boolean);
  ctx.fillStyle = T.ink;
  ctx.font = `700 52px ${serif}`;
  ctx.fillText(cardIdList[0], 84, 198);
  if (cardIdList.length > 1) {
    const w0 = ctx.measureText(cardIdList[0]).width;
    ctx.fillStyle = T.brandSoft;
    ctx.font = `italic 700 22px ${serif}`;
    ctx.fillText(cardIdList[1], 84 + w0 + 14, 198);
  }
  ctx.fillStyle = T.body;
  ctx.font = `500 14px ${sans}`;
  const archiveKind = card.limited ? '前 100 限定' : card.exclusive ? '专属档案' : '常规档案';
  ctx.fillText(`${card.rank} 级 · ${archiveKind} · ${T.tag}`, 86, 228);

  // 编号印章
  ctx.save();
  ctx.textAlign = 'right';
  ctx.fillStyle = T.brand;
  ctx.font = `italic 700 13px ${serif}`;
  ctx.fillText(T.seal, W - 86, 176);
  ctx.strokeStyle = T.frameSoft;
  ctx.lineWidth = 1;
  const sw = ctx.measureText(T.seal).width + 26;
  roundRect(ctx, W - 86 - sw, 150, sw, 36, 8);
  ctx.stroke();
  ctx.restore();

  // 头像
  const cy = 372, r = 104;
  ctx.beginPath(); ctx.arc(cx, cy, r + 9, 0, Math.PI * 2);
  ctx.fillStyle = T.glassTint; ctx.fill();

  const img = withPhoto ? await loadImage(card.avatar) : null;
  if (img) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#FBFAF7'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    const s = Math.min(img.width, img.height);
    ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  } else {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = T.glassTint; ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = T.brand;
    ctx.font = `italic 700 80px ${serif}`;
    ctx.fillText(card.name.slice(0, 1), cx, cy + 28);
    ctx.textAlign = 'left';
  }
  // 金环
  ctx.beginPath(); ctx.arc(cx, cy, r + 9, 0, Math.PI * 2);
  ctx.strokeStyle = T.brand; ctx.lineWidth = 2; ctx.stroke();

  // 姓名
  ctx.textAlign = 'center';
  ctx.fillStyle = T.ink;
  ctx.font = `700 44px ${serif}`;
  ctx.fillText(card.name, cx, 558);

  ctx.fillStyle = T.faint;
  ctx.font = `500 14px ${sans}`;
  ctx.fillText(fitText(ctx, (card.aliases || []).join(' · '), W - 180), cx, 592);

  // 分隔线
  ctx.strokeStyle = T.frameSoft; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(92, 622); ctx.lineTo(W - 92, 622); ctx.stroke();

  // 信息两列
  const rows = [
    ['编号 ID', (card.ids && card.ids.length ? card.ids : [card.id]).join(' · ')],
    ['分级 Rank', `${card.rank} · ${card.limited ? 'Limited' : card.exclusive ? 'Exclusive' : 'Archive'}`],
    ['活跃时期', card.activePeriod],
    ['所属社团', card.society],
    ['社团职位', card.societyPosition],
    ['师承', card.mentor],
    ['主要方向', card.mainDirection],
    ['生日', card.birthday],
    ['代表角色', (card.characters || []).join(' · ')],
    ['代表世界观', (card.worldviews || []).join(' · ')]
  ];

  const colX = [84, 392];
  const top = 658;
  const rowH = 64;
  ctx.textAlign = 'left';
  rows.forEach((row, i) => {
    const x = colX[i % 2];
    const y = top + Math.floor(i / 2) * rowH;
    ctx.fillStyle = T.faint;
    ctx.font = `700 10px ${sans}`;
    ctx.fillText(row[0], x, y);
    ctx.fillStyle = T.ink;
    ctx.font = `500 17px ${sans}`;
    ctx.fillText(fitText(ctx, row[1] || '—', 280), x, y + 24);
  });

  // 底部栏
  ctx.strokeStyle = T.frameSoft; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(92, 964); ctx.lineTo(W - 92, 964); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = T.brand;
  ctx.font = `italic 700 18px ${serif}`;
  ctx.fillText(T.tag, 84, 998);

  ctx.textAlign = 'right';
  ctx.fillStyle = T.faint;
  ctx.font = `500 11px ${sans}`;
  ctx.fillText('Stickman Author Roster · 火柴人作者档案', W - 84, 994);
  ctx.fillText(`Generated ${new Date().toLocaleDateString('zh-CN')}`, W - 84, 1012);

  // 专属水印
  if (themeKey !== 'backup') {
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-Math.PI / 9);
    ctx.textAlign = 'center';
    ctx.fillStyle = T.brand;
    ctx.font = `italic 700 160px ${serif}`;
    ctx.fillText('STAR', 0, 0);
    ctx.restore();
  }

  // 精英级（S/A）静态镭射斜纹水印 + HOLOGRAPHIC 小印章 —— 导出 PNG 可见
  if (card.rank === 'S' || card.rank === 'A') {
    const holo = ['#FF5D8F', '#FFB86B', '#F4E26B', '#6EE7B7', '#6BB8FF', '#B58CFF'];
    ctx.save();
    panelPath(ctx);
    ctx.clip();
    ctx.globalAlpha = 0.055;
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-Math.PI / 7);
    for (let i = -7; i <= 7; i++) {
      ctx.fillStyle = holo[(i + 7) % holo.length];
      ctx.fillRect(-W, i * 46 - 22, W * 2, 13);
    }
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'right';
    ctx.font = `700 10px ${sans}`;
    const label = 'ELITE · HOLOGRAPHIC';
    const sw2 = ctx.measureText(label).width + 20;
    ctx.strokeStyle = T.frameSoft;
    ctx.lineWidth = 1;
    roundRect(ctx, W - 86 - sw2, 196, sw2, 26, 8);
    ctx.stroke();
    ctx.fillStyle = T.brand;
    ctx.fillText(label, W - 96, 213);
    ctx.restore();
  }

  // 颗粒质感
  drawGrain(ctx, T);
  // 玻璃再压一层极淡高光，强化“玻璃覆面”
  ctx.save();
  panelPath(ctx);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  ctx.fillRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h * 0.4);
  ctx.restore();

  return cv;
}

/* ---------- 导出 ---------- */
async function exportCard(cv, filename) {
  try {
    const blob = await new Promise((resolve, reject) => {
      cv.toBlob(value => value ? resolve(value) : reject(new Error('卡片 Blob 生成失败')), 'image/png');
    });
    await downloadBlob(blob, filename);
    return true;
  } catch (error) {
    console.warn('卡片导出失败：', error);
    return false;
  }
}

/* ---------- 侧栏卡片工作室 ---------- */
const THEME_LABEL = {
  blackgold: '黑金 · 复杂版',
  blackyellow: '黑黄 · 简版',
  star002: '黑紫 · STAR002',
  star003: '黑红 · STAR003',
  star004: '青白 · STAR004',
  redwhite: '红白 · STAR006',
  blackgreen: '翠绿 · STAR007',
  star008: '紫粉 · STAR008',
  star009: '灰纸墨 · STAR009',
  star010: '淡黄 · STAR010',
  greenwhite: '绿白 · STAR011'
};

export function mountCardStudio(container, card, opts = {}) {
  const withPicker = !!opts.withPicker;
  let author = card || CARDS[0];
  let destroyed = false;
  let latestMode = 'backup';

  container.innerHTML = `
    ${withPicker ? `
      <div class="card-picker">
        <label class="card-picker-label" for="rcAuthor">选择作者 · Select Author</label>
        <select class="card-picker-select" id="rcAuthor">
          ${CARDS.map(c => `<option value="${c.id}">${cardIdsLabel(c)} · ${c.name}${c.rank ? ' · ' + c.rank + '级' : ''}</option>`).join('')}
        </select>
        <div class="card-picker-hint">选择后会自动生成该人物的专属记录卡片</div>
      </div>` : ''}
    <div class="record-studio">
      <div class="record-tilt-bar">
        <button class="record-tilt-btn" id="rcTilt" type="button" aria-pressed="false">3D 翻转 · ON</button>
        <span class="record-tilt-hint" id="rcTiltHint">手机陀螺仪左右上下倾斜卡片</span>
      </div>
      <div class="record-preview-wrap"><div class="record-3d" id="rc3d"><canvas id="rcPreview"></canvas><div class="record-glare" id="rcGlare"></div></div></div>
      <div class="record-actions" id="rcActions"></div>
      <div class="record-hint" id="rcHint"></div>
    </div>
  `;

  const stage3d = container.querySelector('#rc3d');
  const glareEl = container.querySelector('#rcGlare');
  const previewCv = container.querySelector('#rcPreview');
  let tilt = null;
  if (stage3d) {
    let enabled = opts.tilt !== false;
    let raf = 0, targetX = 0, targetY = 0, curX = 0, curY = 0;
    let base = null, baseSet = false;
    const MAX = 12;

    const apply = () => {
      raf = 0;
      curX += (targetX - curX) * 0.16;
      curY += (targetY - curY) * 0.16;
      stage3d.style.transform = `rotateX(${curX.toFixed(2)}deg) rotateY(${curY.toFixed(2)}deg) translateZ(${(Math.abs(curX) + Math.abs(curY)) * 0.55}px)`;
      if (glareEl) {
        const a = Math.min(1, (Math.abs(curX) + Math.abs(curY)) / (MAX * 2));
        glareEl.style.opacity = (a * 0.42).toFixed(3);
        glareEl.style.backgroundPosition = `${50 - curY * 4}% ${50 + curX * 4}%`;
      }
      if (Math.abs(targetX - curX) > 0.05 || Math.abs(targetY - curY) > 0.05) raf = requestAnimationFrame(apply);
    };
    const push = (x, y) => { targetX = x; targetY = y; if (!raf) raf = requestAnimationFrame(apply); };

    const onOrient = (e) => {
      if (!enabled) return;
      let beta = e.beta, gamma = e.gamma;
      if (beta == null || gamma == null) return;
      if (!baseSet) { base = { beta, gamma }; baseSet = true; return; }
      const dB = beta - base.beta;
      const dG = gamma - base.gamma;
      push(Math.max(-MAX, Math.min(MAX, -dB / 6)), Math.max(-MAX, Math.min(MAX, dG / 5)));
    };
    const onMove = (e) => {
      if (!enabled) return;
      const r = stage3d.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      const ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
      push(Math.max(-MAX, Math.min(MAX, -ny * MAX)), Math.max(-MAX, Math.min(MAX, nx * MAX)));
    };

    const enable = (on) => {
      enabled = on;
      stage3d.style.transition = on ? '' : 'transform .35s cubic-bezier(.2,.8,.2,1)';
      if (!on) { targetX = 0; targetY = 0; push(0, 0); }
      const btn = container.querySelector('#rcTilt');
      if (btn) { btn.textContent = on ? '3D 翻转 · ON' : '3D 翻转 · OFF'; btn.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    };
    const askPermission = () => {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        DeviceOrientationEvent.requestPermission().then(st => {
          if (st === 'granted') { baseSet = false; window.addEventListener('deviceorientation', onOrient, true); }
        }).catch(() => {});
      } else {
        baseSet = false;
        window.addEventListener('deviceorientation', onOrient, true);
      }
    };
    const btn = container.querySelector('#rcTilt');
    if (btn) btn.addEventListener('click', () => { SFX.switch(); vibrate([10]); enable(!enabled); });
    stage3d.addEventListener('pointerdown', () => { if (!baseSet && enabled) askPermission(); }, { once: true });
    stage3d.addEventListener('pointermove', (e) => { if (!('ontouchstart' in window)) onMove(e); });
    stage3d.addEventListener('pointerleave', () => { targetX = 0; targetY = 0; if (!raf) raf = requestAnimationFrame(apply); });
    askPermission();
    tilt = { enable: enable, destroy() { window.removeEventListener('deviceorientation', onOrient, true); } };
  }

  const actionsEl = container.querySelector('#rcActions');
  const hintEl = container.querySelector('#rcHint');
  const picker = container.querySelector('#rcAuthor');
  if (picker) picker.value = author.id;

  const paint = async (mode, usePhoto = true) => {
    if (destroyed) return null;
    latestMode = mode;
    const full = await drawCard(author, mode, usePhoto);
    if (destroyed) return null;
    previewCv.width = W; previewCv.height = H;
    const pctx = previewCv.getContext('2d');
    pctx.clearRect(0, 0, W, H);
    pctx.drawImage(full, 0, 0);
    return full;
  };

  const doExport = async (themeKey) => {
    SFX.enter(); vibrate([30, 20, 30]);
    let full = await drawCard(author, themeKey, true);
    let ok = await exportCard(full, `${author.id}-${themeKey}-card.png`);
    if (!ok) {
      // 离线 file:// 下图片会污染画布，退化为无图版本再导
      full = await drawCard(author, themeKey, false);
      ok = await exportCard(full, `${author.id}-${themeKey}-card.png`);
    }
    if (!ok) alert('导出失败，请检查存储空间后重试。浏览器版请通过本地服务器或 HTTPS 打开。');
  };

  const doShare = async (button) => {
    if (destroyed) return;
    button.disabled = true;
    button.textContent = '分享中…';
    try {
      const full = await drawCard(author, latestMode, true);
      const blob = await new Promise((resolve, reject) => {
        try {
          full.toBlob(value => value ? resolve(value) : reject(new Error('卡片 Blob 生成失败')), 'image/png');
        } catch (error) { reject(error); }
      });
      // 按需加载，不在卡片工作室顶部静态引入传输模块。
      const { sendCard } = await import('./transport.js');
      await sendCard(blob, {
        id: `${author.id}-${Date.now()}`,
        cardId: author.id,
        name: author.name,
        theme: latestMode,
        roomOrCode: author.id
      });
    } catch (error) {
      const detail = error.detail ? `\n${error.detail}` : '';
      alert(`${error.message || '传输失败：同一 Wi-Fi 下重试'}${detail}\n可在浏览页环境自检中进入连接开发台完成局域网配对。`);
    } finally {
      button.disabled = false;
      button.textContent = '分享 · 传输卡片';
    }
  };

  function rebuild() {
    const exKey = author.theme && EXCLUSIVE[author.theme] ? author.theme : null;
    const exLabel = exKey ? THEME_LABEL[exKey] || '专属' : '专属';
    actionsEl.innerHTML = `
      ${exKey ? '<button class="record-btn primary" id="rcExclusive" type="button">下载 · 专属记录卡片</button>' : ''}
      <button class="record-btn" id="rcBackup" type="button">下载 · 普通记录卡片</button>
      <button class="record-btn" id="rcShare" type="button">分享 · 传输卡片</button>
    `;
    hintEl.innerHTML = `
      当前生成：<b>${author.name}</b>（${cardIdsLabel(author)} · ${author.rank} 级）<br>
      专属卡片：${exLabel}配色 + 毛玻璃质感 · 普通卡片：浅色备份版 · 导出 PNG。<br>
      预览支持陀螺仪 3D 翻转（无陀螺仪时用鼠标/手指拖动倾斜）。
    `;
    const exBtn = actionsEl.querySelector('#rcExclusive');
    if (exBtn) exBtn.addEventListener('click', () => doExport(exKey));
    actionsEl.querySelector('#rcBackup').addEventListener('click', () => doExport('backup'));
    const shareBtn = actionsEl.querySelector('#rcShare');
    shareBtn.addEventListener('click', () => doShare(shareBtn));
    const currentMode = exKey || 'backup';
    paint(currentMode).then(full => {
      if (!full) return;
      try { full.getContext('2d').getImageData(0, 0, 1, 1); }
      catch (e) { paint(currentMode, false); }
    });
  }

  if (picker) {
    picker.addEventListener('change', () => {
      author = CARDS.find(c => c.id === picker.value) || CARDS[0];
      SFX.switch(); vibrate([10]);
      rebuild();
    });
  }

  rebuild();

  return {
    export: doExport,
    destroy() { destroyed = true; if (tilt) tilt.destroy(); }
  };
}
