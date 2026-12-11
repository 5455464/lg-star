/* ============================================
   STAR · 关系网（作者 / 师承 / 社团）
   纯前端 SVG 力导向图，无第三方依赖
   ============================================ */

import { CARDS, cardIdsLabel, TAG_TYPES } from './data.js';
import { escapeHTML, safeUrl } from './safe.js';
import { backendReady } from './backend.js';
import { bindAudio, SFX, vibrate } from './audio.js';

const W = 1200, H = 820;

const hasMentor = (c) => !!c.mentor && !String(c.mentor).startsWith('无');
const hasSociety = (c) => !!c.society && !String(c.society).includes('未归属');
/* LG 专属版：关系图只收 LG社团 成员，其他社团/未归属作者不入图 */
const LG_ONLY = 'LG社团';
const isLG = (c) => c && c.society === LG_ONLY;
const wsCards = () => CARDS.filter(isLG);

function buildGraph() {
  const nodes = [];
  const links = [];
  const map = new Map();
  const authors = new Map();

  const addNode = (id, data) => {
    const n = { id, degree: 0, ...data };
    nodes.push(n); map.set(id, n);
    return n;
  };
  const addLink = (source, target, type) => {
    if (!source || !target || source === target) return;
    if (links.some(l => l.source === source && l.target === target && l.type === type)) return;
    links.push({ source, target, type });
    source.degree++; target.degree++;
  };

  // 作者节点（仅 LG社团）
  wsCards().forEach(c => {
    authors.set(c.id, addNode(`a-${c.id}`, {
      type: 'author',
      label: c.name,
      sub: cardIdsLabel(c),
      rank: c.rank,
      ref: c
    }));
  });

  // 社团节点：LG 专属版只保留 LG 一个社团节点
  addNode(`s-${LG_ONLY}`, { type: 'society', label: LG_ONLY, ref: LG_ONLY });
  wsCards().forEach(c => {
    if (!c.id) return;
    addLink(authors.get(c.id), map.get(`s-${LG_ONLY}`), 'society');
  });

  // 师承节点：若师承人是站内 LG 作者则直接连作者
  wsCards().forEach(c => {
    if (!hasMentor(c) || !c.id) return;
    const name = String(c.mentor).trim();
    const mentorAuthor = wsCards().find(o => o.name === name || (o.aliases || []).includes(name));
    const target = mentorAuthor
      ? authors.get(mentorAuthor.id)
      : (map.get(`m-${name}`) || addNode(`m-${name}`, { type: 'mentor', label: name, ref: name }));
    addLink(authors.get(c.id), target, 'mentor');
  });

  return { nodes, links, authors };
}

/* ---------- 力导向布局（一次性计算，结果稳定） ---------- */
function layout(nodes, links) {
  nodes.forEach((n, i) => {
    const a = (i / Math.max(1, nodes.length)) * Math.PI * 2;
    const r = 240 + (i % 3) * 70;
    n.x = W / 2 + Math.cos(a) * r;
    n.y = H / 2 + Math.sin(a) * r;
    n.vx = 0; n.vy = 0;
  });

  const REP = 11000, LINK = 150, GRAV = 0.010;

  for (let it = 0; it < 340; it++) {
    nodes.forEach(n => { n.vx *= 0.84; n.vy *= 0.84; });

    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        let dx = b.x - a.x, dy = b.y - a.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 1) d2 = 1;
        const d = Math.sqrt(d2);
        const f = REP / d2;
        const fx = (dx / d) * f, fy = (dy / d) * f;
        a.vx -= fx; a.vy -= fy;
        b.vx += fx; b.vy += fy;
      }
    }

    links.forEach(l => {
      const a = l.source, b = l.target;
      let dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const f = (d - LINK) * 0.014;
      const fx = (dx / d) * f, fy = (dy / d) * f;
      a.vx += fx; a.vy += fy;
      b.vx -= fx; b.vy -= fy;
    });

    nodes.forEach(n => {
      n.vx += (W / 2 - n.x) * GRAV;
      n.vy += (H / 2 - n.y) * GRAV;
      const sp = Math.hypot(n.vx, n.vy);
      if (sp > 40) { n.vx = (n.vx / sp) * 40; n.vy = (n.vy / sp) * 40; }
      n.x += n.vx; n.y += n.vy;
    });
  }

  // 自适应缩放：把整张图装进画布
  const padX = 120, padY = 110;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  nodes.forEach(n => {
    minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x);
    minY = Math.min(minY, n.y); maxY = Math.max(maxY, n.y);
  });
  const spanX = Math.max(1, maxX - minX), spanY = Math.max(1, maxY - minY);
  const scale = Math.min((W - padX * 2) / spanX, (H - padY * 2) / spanY, 1.35);
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  nodes.forEach(n => {
    n.x = W / 2 + (n.x - cx) * scale;
    n.y = H / 2 + (n.y - cy) * scale;
  });
}

/* ---------- 渲染 ---------- */
function render(graph) {
  const svg = document.getElementById('netCanvas');
  const side = document.getElementById('netSide');
  const wrap = document.getElementById('netCanvasWrap');
  if (!svg) return null;

  const { nodes, links, authors } = graph;
  const nodeById = new Map(nodes.map(n => [n.id, n]));

  const safeId = s => String(s).replace(/[^\w-]/g, '_');
  const defs = nodes.filter(n => n.type === 'author' && n.ref.avatar).map(n => `
    <clipPath id="clip-${safeId(n.id)}"><circle r="24"/></clipPath>`).join('');

  const edgeHTML = links.map(l => `
    <line class="net-edge ${l.type}" data-type="${l.type}"
      data-a="${l.source.id}" data-b="${l.target.id}"
      x1="${l.source.x.toFixed(1)}" y1="${l.source.y.toFixed(1)}"
      x2="${l.target.x.toFixed(1)}" y2="${l.target.y.toFixed(1)}"></line>`).join('');

  const nodeHTML = nodes.map(n => {
    const pos = `translate(${n.x.toFixed(1)},${n.y.toFixed(1)})`;
    if (n.type === 'author') {
      const avatar = safeUrl(n.ref.avatar);
      return `
        <g class="net-node author rank-${n.rank}" data-id="${escapeHTML(n.id)}" data-type="author" transform="${pos}">
          <circle class="net-halo" r="31"></circle>
          ${avatar
            ? `<image class="net-avatar" href="${escapeHTML(avatar)}" x="-24" y="-24" width="48" height="48" clip-path="url(#clip-${safeId(n.id)})" preserveAspectRatio="xMidYMid slice"></image>`
            : `<circle class="net-mono" r="24"></circle><text class="net-mono-t" y="6">${escapeHTML((n.label || '?').slice(0, 1))}</text>`}
          <circle class="net-ring" r="25"></circle>
          <text class="net-label" y="44">${escapeHTML(n.label)}</text>
        </g>`;
    }
    if (n.type === 'society') {
      return `
        <g class="net-node society" data-id="${escapeHTML(n.id)}" data-type="society" transform="${pos}">
          <circle class="net-halo" r="38"></circle>
          <circle class="net-society-fill" r="31"></circle>
          <text class="net-glyph" y="7">社</text>
          <text class="net-label" y="50">${escapeHTML(n.label)}</text>
        </g>`;
    }
    return `
      <g class="net-node mentor" data-id="${escapeHTML(n.id)}" data-type="mentor" transform="${pos}">
        <circle class="net-halo" r="24"></circle>
        <circle class="net-mentor-fill" r="19"></circle>
        <text class="net-glyph small" y="5">师</text>
        <text class="net-label" y="36">${escapeHTML(n.label)}</text>
      </g>`;
  }).join('');

  svg.innerHTML = `
    <defs>${defs}</defs>
    <g class="net-edges">${edgeHTML}</g>
    <g class="net-nodes">${nodeHTML}</g>
  `;

  const nodeEls = [...svg.querySelectorAll('.net-node')];
  const edgeEls = [...svg.querySelectorAll('.net-edge')];

  const clearHighlight = () => {
    nodeEls.forEach(el => el.classList.remove('is-active', 'is-dim'));
    edgeEls.forEach(el => el.classList.remove('is-active', 'is-dim'));
  };

  const highlight = (id) => {
    const related = new Set([id]);
    links.forEach(l => {
      if (l.source.id === id) related.add(l.target.id);
      if (l.target.id === id) related.add(l.source.id);
    });
    nodeEls.forEach(el => {
      const on = related.has(el.dataset.id);
      el.classList.toggle('is-active', on);
      el.classList.toggle('is-dim', !on);
    });
    edgeEls.forEach(el => {
      const on = el.dataset.a === id || el.dataset.b === id;
      el.classList.toggle('is-active', on);
      el.classList.toggle('is-dim', !on);
    });
  };

  /* ---------- 右侧信息面板 ---------- */
  const authorDetail = (card) => {
    const avatar = safeUrl(card.avatar);
    return `
    <div class="net-side-kicker">作者 · Author</div>
    <div class="net-side-head">
      ${avatar ? `<img src="${escapeHTML(avatar)}" alt="${escapeHTML(card.name)}" loading="lazy" decoding="async">` : `<span class="net-side-mono">${escapeHTML((card.name || '?').slice(0, 1))}</span>`}
      <div>
        <h2>${escapeHTML(card.name)}</h2>
        <p>${escapeHTML(cardIdsLabel(card))} · ${escapeHTML(card.rank)} 级${card.limited ? ' · 前 100 限定' : ''}</p>
      </div>
    </div>
    <div class="net-side-rows">
      <div><span>所属社团</span><b>${escapeHTML(card.society || '—')}</b></div>
      <div><span>社团职位</span><b>${escapeHTML(card.societyPosition || '—')}</b></div>
      <div><span>师承</span><b>${escapeHTML(card.mentor || '—')}</b></div>
      <div><span>主要方向</span><b>${escapeHTML(card.mainDirection || '—')}</b></div>
    </div>
    <a class="net-side-btn" href="detail.html?id=${encodeURIComponent(card.id)}">打开作者档案 ↗</a>
  `;
  };

  const societyDetail = (name) => {
    const members = CARDS.filter(c => c.society === name || (c.tags || []).includes(name));
    return `
      <div class="net-side-kicker">社团 · Society</div>
      <h2 class="net-side-title">${escapeHTML(name)}</h2>
      <p class="net-side-sub">共 ${members.length} 位作者</p>
      <div class="net-side-chips">
        ${members.map(c => `<a href="detail.html?id=${encodeURIComponent(c.id)}">${escapeHTML(c.name)}</a>`).join('') || '<span>暂无成员</span>'}
      </div>
    `;
  };

  const mentorDetail = (name) => {
    const students = CARDS.filter(c => String(c.mentor || '').trim() === name);
    return `
      <div class="net-side-kicker">师承 · Mentor</div>
      <h2 class="net-side-title">${escapeHTML(name)}</h2>
      <p class="net-side-sub">门下 ${students.length} 位作者</p>
      <div class="net-side-chips">
        ${students.map(c => `<a href="detail.html?id=${encodeURIComponent(c.id)}">${escapeHTML(c.name)}</a>`).join('')}
      </div>
    `;
  };

  const showDetail = (node) => {
    if (!side) return;
    if (!node) {
      side.innerHTML = `
        <div class="net-side-kicker">阅读方式 · How to read</div>
        <h2 class="net-side-title">柴圈关系图谱</h2>
        <p class="net-side-sub">悬停或点击节点，查看师承与社团关系。</p>
        <div class="net-side-stats">
          <div><b>${nodes.filter(n => n.type === 'author').length}</b><span>作者</span></div>
          <div><b>${nodes.filter(n => n.type === 'society').length}</b><span>社团</span></div>
          <div><b>${nodes.filter(n => n.type === 'mentor').length}</b><span>师承人</span></div>
          <div><b>${links.length}</b><span>关系</span></div>
        </div>
        <p class="net-side-note">实线 = 社团归属，虚线 = 师承关系。只想画个柴已退出 LG社团，因此不再与 LG 节点相连。</p>
      `;
      return;
    }
    if (node.type === 'author') side.innerHTML = authorDetail(node.ref);
    else if (node.type === 'society') side.innerHTML = societyDetail(node.label);
    else side.innerHTML = mentorDetail(node.label);
  };

  const findNodeByAuthorId = (id) => nodes.find(n => n.type === 'author' && n.ref.id === id);

  let current = null;

  nodeEls.forEach(el => {
    const node = nodeById.get(el.dataset.id);
    el.addEventListener('pointerenter', () => {
      highlight(node.id);
      if (node.type !== 'author') showDetail(node);
    });
    el.addEventListener('pointerleave', () => {
      clearHighlight();
      showDetail(current);
    });
    el.addEventListener('click', () => {
      current = node;
      vibrate([12]); SFX.click();
      highlight(node.id);
      showDetail(node);
    });
  });

  showDetail(null);

  /* ---------- 筛选 ---------- */
  const filters = document.querySelectorAll('.net-filter');
  filters.forEach(btn => {
    btn.addEventListener('click', () => {
      filters.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const type = btn.dataset.type;
      svg.classList.toggle('filter-mentor', type === 'mentor');
      svg.classList.toggle('filter-society', type === 'society');
      clearHighlight();
      showDetail(current);
    });
  });

  // 高亮指定作者（从详情页跳转 ?focus=）
  const focus = new URLSearchParams(location.search).get('focus');
  if (focus) {
    const node = findNodeByAuthorId(focus);
    if (node) {
      current = node;
      highlight(node.id);
      showDetail(node);
      setTimeout(() => nodeEls.find(el => el.dataset.id === node.id)?.classList.add('is-focus'), 300);
    }
  }

  wrap?.classList.add('ready');
  return { nodes, links };
}

document.addEventListener('DOMContentLoaded', async () => {
  bindAudio();
  await backendReady;   // 服务端数据优先，拿不到再用包内静态数据
  const graph = buildGraph();
  layout(graph.nodes, graph.links);
  render(graph);
});
