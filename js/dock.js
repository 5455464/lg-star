/* ============================================
   STAR · 侧边工具坞（精简版）
   记录卡片生成（选择作者） / 亮光模式
   ============================================ */

import { SFX, vibrate } from './audio.js';

// 面板按需加载：只有打开卡片面板才加载绘制代码
const loaders = {
  card: async (card) => (await import('./cardmaker.js'))
    .mountCardStudio(document.getElementById('starPanelBody'), card, { withPicker: true })
};

const PANELS = {
  card: { title: '记录卡片', sub: 'Card Studio · 选择作者生成', load: loaders.card }
};

export function initDock() {
  if (document.querySelector('.star-dock')) return;

  // 亮光模式：恢复持久化状态（仅黑底主题页翻转，浅色页不受影响）
  const LIGHT_KEY = 'star:light';
  const applyLight = (on) => {
    document.body.classList.toggle('light', on);
    try { localStorage.setItem(LIGHT_KEY, on ? '1' : '0'); } catch (_) {}
    const b = dock?.querySelector('.dock-btn[data-panel="light"]');
    if (b) b.classList.toggle('is-light', on);
  };
  try { if (localStorage.getItem(LIGHT_KEY) === '1') document.body.classList.add('light'); } catch (_) {}

  const dock = document.createElement('div');
  dock.className = 'star-dock';
  dock.id = 'starDock';
  dock.innerHTML = `
    <button class="dock-btn" data-panel="card" type="button" data-sfx-hover><span class="dock-glyph">▤</span>卡片</button>
    <button class="dock-btn" data-panel="light" type="button" data-sfx-hover><span class="dock-glyph">☀</span>亮光</button>
  `;

  const panel = document.createElement('div');
  panel.className = 'star-panel';
  panel.id = 'starPanel';
  panel.innerHTML = `
    <div class="star-panel-head">
      <div class="star-panel-title"><span id="starPanelTitle">记录卡片</span><small id="starPanelSub">Card Studio</small></div>
      <button class="star-panel-close" id="starPanelClose" type="button" data-sfx="click">✕</button>
    </div>
    <div class="star-panel-body" id="starPanelBody"></div>
  `;

  // 同步亮光按钮初始状态
  if (document.body.classList.contains('light')) {
    const lb = dock.querySelector('.dock-btn[data-panel="light"]');
    if (lb) lb.classList.add('is-light');
  }

  document.body.appendChild(dock);
  document.body.appendChild(panel);

  const body = panel.querySelector('#starPanelBody');
  const titleEl = panel.querySelector('#starPanelTitle');
  const subEl = panel.querySelector('#starPanelSub');
  let current = null, cleanup = null, mounting = null;

  async function open(name) {
    // 亮光模式：非面板，直接切换
    if (name === 'light') {
      const on = !document.body.classList.contains('light');
      SFX.click(); vibrate([10, 14, 20]);
      applyLight(on);
      return;
    }
    const cfg = PANELS[name];
    if (!cfg || mounting) return;
    if (cleanup) { try { cleanup(); } catch (_) {} cleanup = null; }
    if (current !== name) body.innerHTML = '';
    current = name;
    titleEl.textContent = cfg.title;
    subEl.textContent = cfg.sub;
    panel.classList.add('open');
    dock.querySelectorAll('.dock-btn').forEach(b => b.classList.toggle('active', b.dataset.panel === name));
    SFX.open(); vibrate([15]);

    const card = window.__STAR_CURRENT_CARD || (await import('./data.js')).CARDS[0];
    mounting = name;
    body.classList.add('mounting');
    try {
      const inst = await cfg.load(card);
      if (mounting !== name) return; // 打开期间被切换/关闭
      if (inst && typeof inst.destroy === 'function') cleanup = inst.destroy;
    } catch (e) {
      body.innerHTML = `<div style="padding:20px;font-size:12px;color:#B44">面板加载失败，请刷新重试。</div>`;
    } finally {
      if (mounting === name) body.classList.remove('mounting');
      mounting = null;
    }
  }

  function close() {
    panel.classList.remove('open');
    dock.querySelectorAll('.dock-btn').forEach(b => b.classList.remove('active'));
    if (cleanup) { try { cleanup(); } catch (_) {} cleanup = null; }
    current = null; mounting = null;
  }

  function toggle(name) {
    if (current === name && panel.classList.contains('open')) close();
    else open(name);
  }

  dock.querySelectorAll('.dock-btn').forEach(btn => {
    btn.addEventListener('click', () => { SFX.click(); toggle(btn.dataset.panel); });
  });
  panel.querySelector('#starPanelClose').addEventListener('click', close);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  window.addEventListener('star:open-panel', e => open(e.detail?.panel));

  window.STARDock = { open, close, toggle };
}

// data-dock 属性自动绑定
export function bindDockTriggers() {
  document.querySelectorAll('[data-dock]').forEach(el => {
    if (el.__starDockBound) return;
    el.__starDockBound = true;
    el.addEventListener('click', () => {
      SFX.click();
      window.STARDock?.toggle(el.dataset.dock);
    });
  });
}
