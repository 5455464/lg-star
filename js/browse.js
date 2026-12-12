/* ============================================
   STAR · 浏览页脚本
   头像使用位图（无矢量绘图）· 黑金主题 · 侧边工具坞
   ============================================ */

import { CARDS, searchCards, filterByRank, getLimitedCards, filterByTag, cardIdsLabel, TAG_TYPES } from './data.js';
import { escapeHTML, safeUrl } from './safe.js';
import { bindAudio, SFX, vibrate } from './audio.js';
import { initDock } from './dock.js';
import { backendReady, status as backendStatus } from './backend.js';

// 头像：有位图用位图，没有则用字母牌（纯 CSS）
function avatarHTML(card) {
  const src = safeUrl(card.avatar);
  if (src) {
    return `<img src="${escapeHTML(src)}" alt="${escapeHTML(card.name)}" loading="lazy" decoding="async" onerror="this.style.display='none'">`;
  }
  return `<div class="card-avatar-mono">${escapeHTML((card.name || '?').slice(0, 1))}</div>`;
}

function renderCard(card, index) {
  const rank = ['S', 'A', 'B', 'C'].includes(card.rank) ? card.rank : 'C';
  const rankColor = `rank-${rank}`;
  const limited = card.limited ? 'limited' : '';
  const exclusive = card.exclusive ? 'exclusive' : '';
  const custom = card.theme === 'custom' && card.colors && /^#[0-9a-f]{6}$/i.test(card.colors.primary) && /^#[0-9a-f]{6}$/i.test(card.colors.accent);
  const themeCls = custom ? 'theme-custom' : (card.theme && /^[a-z0-9]+$/.test(card.theme) ? `theme-${card.theme}` : '');
  const customStyle = custom ? ` style="--cc-primary:${card.colors.primary};--cc-accent:${card.colors.accent}"` : '';
  const elite = (rank === 'S' || rank === 'A') ? 'elite' : '';
  const desc = card.desc || card.content?.split('\n\n')[0]?.replace(/[#*\-]/g, '')?.trim() || '';
  const tagsArr = card.tags || [];

  return `
    <article class="author-card card ${themeCls} ${limited} ${exclusive} ${elite} anim-fade-up delay-${((index % 8) + 1)}"${customStyle}
             data-id="${escapeHTML(card.id)}" data-sfx-hover>
      ${elite ? '<div class="holo-sheen" aria-hidden="true"></div>' : ''}
      <div class="card-number-bar">
        <span class="card-number">${escapeHTML(cardIdsLabel(card))}</span>
        <span class="card-rank-badge ${rankColor}">${escapeHTML(rank)}</span>
      </div>
      <div class="card-body">
        <div class="card-avatar-area">${avatarHTML(card)}</div>
        <h3 class="card-name">${escapeHTML(card.name)}</h3>
        <div class="card-name-en">${escapeHTML(card.nameEn || '')}</div>
        ${exclusive ? '<span class="exclusive-tag">专属 · EXCLUSIVE</span>' : ''}
        <p class="card-desc">${escapeHTML(desc)}</p>
        ${tagsArr.length ? `<div class="card-tags">${tagsArr.map(t => `<span class="card-tag">${escapeHTML(t)}</span>`).join('')}</div>` : ''}
      </div>
    </article>
  `;
}

/* 陀螺仪 3D 倾斜（DeviceOrientation）；无陀螺仪设备回退鼠标跟随 */
const TILT_MAX = 8;
let tiltTarget = null;
let gyroOn = false;

function applyTilt(card, rx, ry) {
  card.classList.add('is-tilting');
  card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`;
}
function clearTilt(card) {
  card.classList.remove('is-tilting');
  card.style.transform = '';
}

window.addEventListener('deviceorientation', (e) => {
  if (e.gamma == null && e.beta == null) return;
  gyroOn = true;
  const card = tiltTarget;
  if (!card) return;
  const gamma = e.gamma || 0;   // 左右倾斜 -90..90
  const beta = e.beta || 0;     // 前后倾斜 -180..180
  const ry = Math.max(-1, Math.min(1, gamma / 22)) * TILT_MAX;
  const rx = Math.max(-1, Math.min(1, (beta - 35) / 22)) * TILT_MAX;
  applyTilt(card, rx, ry);
});

// iOS 13+ 需要用户手势授权陀螺仪
document.addEventListener('pointerdown', () => {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' &&
        typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().catch(() => {});
    }
  } catch (_) {}
}, { passive: true });

function bindTilt(card) {
  card.addEventListener('pointerenter', () => { tiltTarget = card; });
  card.addEventListener('pointerdown', () => { tiltTarget = card; });
  card.addEventListener('pointerleave', () => {
    if (tiltTarget === card && !gyroOn) clearTilt(card);
  });
  // 无陀螺仪时的鼠标回退
  card.addEventListener('pointermove', (e) => {
    if (gyroOn) return;
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    card.style.setProperty('--x', (px * 100) + '%');
    card.style.setProperty('--y', (py * 100) + '%');
    applyTilt(card, (0.5 - py) * 2 * TILT_MAX, (px - 0.5) * 2 * TILT_MAX);
  });
}

let state = { filter: 'all', tag: 'all', searchType: 'name', searchQuery: '' };

function applyFilters() {
  let cards = CARDS;
  if (state.filter === 'limited') cards = getLimitedCards();
  else if (['S', 'A', 'B', 'C'].includes(state.filter)) cards = filterByRank(state.filter);
  if (state.tag !== 'all') cards = filterByTag(state.tag);
  if (state.searchQuery) cards = searchCards(state.searchQuery, state.searchType);
  return cards;
}

function render() {
  const cards = applyFilters();
  const grid = document.getElementById('cardGrid');
  const count = document.getElementById('resultCount');
  const empty = document.getElementById('emptyState');

  count.textContent = `共 ${cards.length} 位作者`;

  if (cards.length === 0) {
    grid.innerHTML = '';
    empty.style.display = 'block';
    return;
  }

  empty.style.display = 'none';
  grid.innerHTML = cards.map((c, i) => renderCard(c, i)).join('');

  grid.querySelectorAll('.author-card').forEach(card => {
    bindTilt(card);
    card.addEventListener('click', () => {
      const id = card.dataset.id;
      sessionStorage.setItem('currentCardId', id);
      SFX.open(); vibrate([40, 60]);
      setTimeout(() => window.location.href = `detail.html?id=${encodeURIComponent(id)}`, 260);
    });
  });
}

/* 收录进度条（全量 ROSTER，不随筛选变化） */
function initRosterProgress() {
  const total = CARDS.length;
  const cap = 100;
  const count = document.getElementById('rosterCount');
  const pct = document.getElementById('rosterPct');
  const bar = document.getElementById('rosterBar');
  if (!count || !bar) return;
  count.textContent = total;
  pct.textContent = Math.round(total / cap * 100) + '%';
  requestAnimationFrame(() => { bar.style.width = (total / cap * 100) + '%'; });
}

/* 数据源状态：服务器数据库 / 本地静态数据，点一下重连 */
function renderDataSource() {
  const btn = document.getElementById('dataSource');
  if (!btn) return;
  const text = btn.querySelector('.data-source-text');
  const paint = () => {
    const online = backendStatus.source === 'api';
    btn.classList.toggle('is-online', online);
    btn.title = online ? `服务器：${backendStatus.base}` : `本地兜底：${backendStatus.base}（${backendStatus.error || '未连接'}）`;
    if (text) {
      text.textContent = online
        ? `服务器数据 · ${backendStatus.count} 张`
        : `本地数据 · ${backendStatus.count} 张`;
    }
  };
  paint();
  btn.addEventListener('click', async () => {
    if (text) text.textContent = '重连中…';
    const { reconnect } = await import('./backend.js');
    await reconnect();
    paint();
    initRosterProgress();
    render();
    toast(`数据源：${backendStatus.source === 'api' ? '服务器' : '本地'}`);
  });
}

function toast(message) {
  let el = document.getElementById('browseToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'browseToast';
    el.className = 'browse-toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 1600);
}

document.addEventListener('DOMContentLoaded', async () => {
  bindAudio();
  initDock();
  await backendReady;   // 服务端数据优先，拿不到再用包内静态数据
  initRosterProgress();
  render();
  renderDataSource();

  // 社区档案是后到的：先在 1.5 秒内把 12 位静态作者画出来，到了再刷新。
  let communityRefreshed = false;
  window.addEventListener('lgstar:community', () => {
    if (communityRefreshed) return;
    communityRefreshed = true;
    initRosterProgress();
    render();
    renderDataSource();
  });

  // 官方 CARDS 首次渲染后再挂载本地收件箱；传输模块保持按需加载。
  const cardGrid = document.getElementById('cardGrid');
  import('./inbox.js')
    .then(({ mountInbox }) => mountInbox(cardGrid))
    .catch(error => console.warn('本地收件箱挂载失败：', error));
  import('./devpanel.js')
    .then(({ initDevPanel }) => initDevPanel())
    .catch(error => console.warn('开发面板初始化失败：', error));

  // 对外接入接口：window.STAR。模块保持按需加载，不增加首屏依赖。
  import('./api.js')
    .then(({ installStarAPI }) => installStarAPI())
    .catch(error => console.warn('接入接口初始化失败：', error));

  // 搜索类型
  document.querySelectorAll('.search-type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.search-type-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.searchType = btn.dataset.type;
    });
  });

  const searchInput = document.getElementById('searchInput');
  document.getElementById('searchBtn').addEventListener('click', () => {
    state.searchQuery = searchInput.value.trim(); render();
  });
  searchInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') { state.searchQuery = searchInput.value.trim(); render(); }
  });
  let debounce;
  searchInput.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => { state.searchQuery = searchInput.value.trim(); render(); }, 300);
  });

  document.querySelectorAll('#filterTabs .filter-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('#filterTabs .filter-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      state.filter = tab.dataset.filter;
      render();
    });
  });

  // 分级（RANKS）走 filter；绘画类型走 tag
  const rankTags = document.getElementById('rankTags');
  if (rankTags) {
    rankTags.querySelectorAll('.tag-item').forEach(item => {
      item.addEventListener('click', () => {
        rankTags.querySelectorAll('.tag-item').forEach(i => i.classList.remove('active'));
        item.classList.add('active');
        state.filter = item.dataset.tag || 'all';
        state.tag = 'all';
        document.querySelectorAll('#drawStyleTags .tag-item').forEach(i => i.classList.remove('active'));
        const allStyle = document.querySelector('#drawStyleTags .tag-item[data-tag="all"]');
        if (allStyle) allStyle.classList.add('active');
        document.querySelectorAll('#filterTabs .filter-tab').forEach(t => {
          t.classList.toggle('active', t.dataset.filter === state.filter);
        });
        render();
      });
    });
  }

  document.querySelectorAll('.tag-list').forEach(group => {
    if (group.id === 'rankTags') return;
    group.querySelectorAll('.tag-item').forEach(item => {
      item.addEventListener('click', () => {
        group.querySelectorAll('.tag-item').forEach(i => i.classList.remove('active'));
        item.classList.add('active');
        state.tag = item.dataset.tag || 'all';
        render();
      });
    });
  });

  // 移动端侧边栏
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  const toggle = document.getElementById('sidebarToggle');
  const close = document.getElementById('sidebarClose');

  if (toggle) toggle.addEventListener('click', () => { sidebar.classList.add('open'); overlay.classList.add('active'); SFX.open(); });
  if (close) close.addEventListener('click', () => { sidebar.classList.remove('open'); overlay.classList.remove('active'); });
  if (overlay) overlay.addEventListener('click', () => { sidebar.classList.remove('open'); overlay.classList.remove('active'); });

  if (window.innerWidth <= 900) {
    const mh = document.querySelector('.mobile-header');
    if (mh) mh.style.display = 'flex';
  }
});
