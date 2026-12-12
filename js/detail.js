/* ============================================
   STAR · 详情页脚本
   编辑式非对称档案排版 · 账号区 · 代表作 · 主题档案
   ============================================ */

import { findById, CARDS, cardIdsLabel } from './data.js';
import { safeUrl } from './safe.js';
import { bindAudio, vibrate, SFX } from './audio.js';
import { initDock } from './dock.js';
import { mountCardStudio } from './cardmaker.js';
import { backendReady } from './backend.js';
import { loadCommunityCards } from './community.js';

/* 极简 Markdown 解析 —— 支持 ## / ** / - */
function parseMD(md) {
  if (!md) return '';
  // 先整体转义，再只放行 ## / ** / - 三种结构，杜绝动态内容里的 HTML 注入。
  const html = escapeHTML(md).replace(/##\s*(.+)/g, '<h3>$1</h3>').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  const lines = html.split('\n');
  let inList = false;
  const result = [];
  for (const line of lines) {
    if (line.trim().startsWith('- ')) {
      if (!inList) { result.push('<ul>'); inList = true; }
      result.push(`<li>${line.replace(/^-\s*/, '')}</li>`);
    } else {
      if (inList) { result.push('</ul>'); inList = false; }
      if (line.trim() === '') continue;
      if (!line.trim().startsWith('<')) result.push(`<p>${line}</p>`);
      else result.push(line);
    }
  }
  if (inList) result.push('</ul>');
  return result.join('\n');
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function renderInfoList(card) {
  const rows = [
    ['编号 ID', cardIdsLabel(card)],
    ['分级 Rank', card.rank],
    ['限定/专属', card.limited ? '前 100 限定' : card.exclusive ? '专属 Exclusive' : '否'],
    ['社团 Society', card.society],
    ['社团职位 Position', card.societyPosition],
    ['师承 Mentor', card.mentor],
    ['活跃时期 Active', card.activePeriod],
    ['主要方向 Direction', card.mainDirection],
    ['核心项目 Project', card.coreProject],
    ['生日 Birthday', card.birthday]
  ];
  if (card.isLocal) {
    rows.push(['来源 Source', '此设备 · IndexedDB'], ['本地记录 Local ID', card.localId]);
  }
  const parts = [];
  for (const [label, val] of rows) {
    if (!val) continue;
    parts.push(`
      <div class="detail-info-row">
        <div class="detail-info-label">${label}</div>
        <div class="detail-info-value">${escapeHTML(val)}</div>
      </div>`);
  }
  if (card.characters?.length) {
    parts.push(`
      <div class="detail-info-row">
        <div class="detail-info-label">代表角色</div>
        <div class="detail-info-value">${escapeHTML(card.characters.join(' · '))}</div>
      </div>`);
  }
  if (card.worldviews?.length) {
    parts.push(`
      <div class="detail-info-row">
        <div class="detail-info-label">代表世界观</div>
        <div class="detail-info-value">${escapeHTML(card.worldviews.join(' · '))}</div>
      </div>`);
  }
  return parts.join('');
}

function renderLinks(links) {
  if (!links?.length) return '';
  return links.map(l => {
    const href = safeUrl(l.url);
    if (!href) return '';
    return `
    <a href="${escapeHTML(href)}" class="detail-link btn-haptic" target="_blank" rel="noopener" data-sfx-hover>
      <span>${escapeHTML(l.label)}</span>
      <span style="font-size:16px">↗</span>
    </a>
  `;
  }).join('');
}

/* 账号区 —— 有截图用截图，无截图回退品牌账号卡 */
function renderAccounts(accounts) {
  if (!accounts?.length) return '';
  return accounts.map(a => {
    const brand = /^#[0-9a-f]{6}$/i.test(a.brand || '') ? a.brand : '#8A8170';
    const img = safeUrl(a.img);
    const label = escapeHTML(a.label || '');
    return `
      <figure class="account-card" data-handle="${escapeHTML(a.handle)}" title="点击复制 ${label}">
        ${img ? `<img class="account-shot" src="${escapeHTML(img)}" alt="${label}" loading="lazy" decoding="async">` : ''}
        <div class="account-band" style="background:${brand}"></div>
        <div class="account-card-body">
          <div class="account-brand-row">
            <span class="account-dot" style="background:${brand}"></span>
            <span class="account-brand-name">${label}</span>
            <span class="account-brand-en">${escapeHTML(a.labelEn || '')}</span>
          </div>
          <div class="account-handle">${escapeHTML(a.handle)}</div>
          <div class="account-note">${escapeHTML(a.note || '')}</div>
          <div class="account-plate" style="color:${brand};border-color:${brand}33;background:${brand}12">
            <span class="account-plate-glyph">${escapeHTML(a.glyph || (a.label || '').slice(0, 1))}</span>
            <span class="account-plate-cap">点击复制账号</span>
          </div>
        </div>
      </figure>
    `;
  }).join('');
}

/* 代表作 —— 作者提供的作品图 */
function renderWorks(works) {
  const list = (works || []).filter(w => w && safeUrl(w.img));
  if (!list.length) return '';
  return list.map(w => {
    const src = safeUrl(w.img);
    return `
    <figure class="work-card" data-sfx-hover>
      <img src="${escapeHTML(src)}" alt="${escapeHTML(w.alt || w.label || '代表作')}" loading="lazy" decoding="async" onerror="this.closest('.work-card').style.display='none'">
      <figcaption class="work-cap">
        <span class="work-cap-label">${escapeHTML(w.label || '代表作')}</span>
        <span class="work-cap-meta">${escapeHTML(w.caption || '')}</span>
      </figcaption>
    </figure>
  `;
  }).join('');
}

/* 关系网 —— 师承 / 社团 / 同门，可跳转网络图页面 */
function hasMentor(card) {
  return !!card.mentor && !String(card.mentor).startsWith('无');
}
function hasSociety(card) {
  return !!card.society && !String(card.society).includes('未归属');
}
function renderRelations(card) {
  const parts = [];
  const pushGroup = (label, chips) => {
    if (!chips.length) return;
    parts.push(`
      <div class="relation-group">
        <div class="relation-label">${label}</div>
        <div class="relation-chips">${chips.join('')}</div>
      </div>`);
  };
  const focus = encodeURIComponent(card.id);

  if (hasMentor(card)) {
    pushGroup('师承 · Mentor', [`<a class="relation-chip mentor" href="network.html?focus=${focus}">${card.mentor}</a>`]);
  }

  if (hasSociety(card)) {
    pushGroup('社团 · Society', [
      `<a class="relation-chip society" href="network.html?focus=${focus}">${card.society}</a>`,
      card.societyPosition ? `<span class="relation-chip soft">${card.societyPosition}</span>` : ''
    ].filter(Boolean));
  } else {
    pushGroup('社团 · Society', [`<span class="relation-chip muted">${card.society || '未归属'}</span>`]);
  }

  const sameMentor = hasMentor(card)
    ? CARDS.filter(c => c.id !== card.id && c.mentor === card.mentor)
    : [];
  if (sameMentor.length) {
    pushGroup('同门 · Same Mentor', sameMentor.map(c =>
      `<a class="relation-chip" href="detail.html?id=${encodeURIComponent(c.id)}">${c.name}</a>`));
  }

  const sameSociety = hasSociety(card)
    ? CARDS.filter(c => c.id !== card.id && c.society === card.society)
    : [];
  if (sameSociety.length) {
    pushGroup('同社 · Same Society', sameSociety.map(c =>
      `<a class="relation-chip" href="detail.html?id=${encodeURIComponent(c.id)}">${c.name}</a>`));
  }

  parts.push(`
    <a class="relation-net-link" href="network.html?focus=${focus}">
      <span>在关系网中查看 · Open Network</span><span>↗</span>
    </a>`);
  return parts.join('');
}

/* 轻提示 */
let toastTimer;
function toast(msg) {
  let el = document.querySelector('.star-toast');
  if (!el) { el = document.createElement('div'); el.className = 'star-toast'; document.body.appendChild(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

/* 主题映射：theme 字段 → body 类名 + 详情页标签文案 */
const THEME_META = {
  blackgold: { bodyClass: 'blackgold', tag: 'BLACK · GOLD · EXCLUSIVE' },
  blackyellow: { bodyClass: 'blackyellow', tag: 'BLACK · YELLOW · STAR005' },
  star002: { bodyClass: 'star002', tag: 'BLACK · PURPLE · STAR002' },
  star003: { bodyClass: 'star003', tag: 'BLACK · RED · STAR003' },
  star004: { bodyClass: 'star004', tag: 'CYAN · WHITE · STAR004' },
  redwhite: { bodyClass: 'redwhite', tag: 'RED · WHITE · STAR006' },
  blackgreen: { bodyClass: 'blackgreen', tag: 'BLACK · EMERALD · STAR007' },
  star008: { bodyClass: 'star008', tag: 'VIOLET · PINK · STAR008' },
  star009: { bodyClass: 'star009', tag: 'PAPER · INK · STAR009' },
  star010: { bodyClass: 'star010', tag: 'YELLOW · CREAM · STAR010' },
  greenwhite: { bodyClass: 'greenwhite', tag: 'GREEN · WHITE · STAR011' },
  star012: { bodyClass: 'star012', tag: 'BLACK · VIOLET · STAR012' }
};

function showLocalError(message) {
  const wrap = document.querySelector('.detail-wrap');
  const section = document.createElement('section');
  section.className = 'detail-section';
  section.innerHTML = '<h1 class="detail-title">本地档案无法打开</h1><p class="detail-lead"></p><p><a class="record-btn" href="browse.html">返回档案库</a></p>';
  section.querySelector('.detail-lead').textContent = message;
  wrap.replaceChildren(section);
  document.title = '本地档案无法打开 · LG STAR';
}

function localCardFromRecord(record) {
  const meta = record.meta || {};
  return {
    id: String(record.id),
    localId: String(record.id),
    ids: [meta.displayId || meta.cardId || String(record.id)],
    name: meta.name || meta.title || '本地档案',
    nameEn: meta.nameEn || 'LOCAL PROFILE',
    rank: meta.rank || '本地 · LOCAL',
    desc: meta.lead || meta.description || '',
    content: meta.content || meta.description || '',
    isLocal: true
  };
}

function mountLocalRecord(container, record) {
  container.innerHTML = `
    <div class="record-studio">
      <div class="record-preview-wrap"><img class="local-record-image" id="localRecordImage" decoding="async"></div>
      <div class="record-actions"><button class="record-btn primary" id="localCardExport" type="button">下载 · 作者档案卡片</button></div>
      <div class="record-hint" id="localRecordHint"></div>
    </div>
  `;

  const image = container.querySelector('#localRecordImage');
  const button = container.querySelector('#localCardExport');
  const hint = container.querySelector('#localRecordHint');
  const objectUrl = URL.createObjectURL(record.blob);
  image.src = objectUrl;
  image.alt = `${record.meta?.name || record.meta?.title || '本地档案'}的作者卡片`;
  hint.textContent = `原始 PNG · ${(record.blob.size / 1024).toFixed(1)} KB · 已保存在此设备`;
  window.addEventListener('pagehide', () => URL.revokeObjectURL(objectUrl), { once: true });

  button.addEventListener('click', async () => {
    button.disabled = true;
    hint.textContent = '正在导出作者档案卡片…';
    try {
      const { downloadBlob } = await import('./download.js');
      const target = await downloadBlob(record.blob, `${record.id}-author-card.png`);
      hint.textContent = target === 'native'
        ? '作者卡片已交给 Android 系统保存，同时保留本地缓存。'
        : '作者卡片 PNG 下载已开始，同时保留本地缓存。';
    } catch (error) {
      hint.textContent = `导出失败：${error.message}`;
    } finally {
      button.disabled = false;
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  bindAudio();
  initDock();
  await backendReady;   // 服务端数据优先，拿不到再用包内静态数据

  const params = new URLSearchParams(window.location.search);
  const id = params.get('id') || sessionStorage.getItem('currentCardId');
  const localRequested = params.get('local') === '1' || String(id || '').startsWith('local-');
  let card;
  let localRecord = null;

  if (localRequested) {
    if (!id) {
      showLocalError('链接中缺少本地档案 ID。');
      return;
    }
    try {
      const { getCard } = await import('./localdb.js');
      localRecord = await getCard(id);
    } catch (error) {
      showLocalError(`读取本地缓存失败：${error.message}`);
      return;
    }
    if (!localRecord || !(localRecord.blob instanceof Blob)) {
      showLocalError('未找到这张本地卡片，缓存可能已被清除。');
      return;
    }
    card = localCardFromRecord(localRecord);
  } else {
    card = findById(id);
    if (!card) {
      try {
        const community = await loadCommunityCards(6000);
        card = community.find(c => c.id === id);
      } catch (_) { /* 离线时继续走静态数据 */ }
    }
    if (!card) {
      document.body.innerHTML = '<div style="padding:80px;text-align:center;color:#6B6B6B">卡片未找到 / Card not found</div>';
      return;
    }
  }

  window.__STAR_CURRENT_CARD = card;

  // 主题
  const themeMeta = THEME_META[card.theme];
  if (themeMeta) document.body.classList.add(themeMeta.bodyClass);
  if (card.theme === 'custom' && card.colors && /^#[0-9a-f]{6}$/i.test(card.colors.primary) && /^#[0-9a-f]{6}$/i.test(card.colors.accent)) {
    document.body.classList.add('theme-custom');
    document.body.style.setProperty('--cc-primary', card.colors.primary);
    document.body.style.setProperty('--cc-accent', card.colors.accent);
  }

  // 短编号（水印 / 角标）
  const no = card.isLocal ? 'LOCAL' : String(card.ids?.[0] || card.id).replace(/\D/g, '').slice(-3) || '000';

  // 头像（位图优先，缺图用字母牌）
  const imgBlock = document.getElementById('detailAvatarImg');
  const monoBlock = document.getElementById('detailAvatarMono');
  if (card.avatar) {
    imgBlock.src = card.avatar;
    imgBlock.style.display = 'block';
    imgBlock.addEventListener('error', () => {
      imgBlock.style.display = 'none';
      monoBlock.textContent = card.name.slice(0, 1);
      monoBlock.style.display = 'flex';
    });
  } else {
    monoBlock.textContent = card.name.slice(0, 1);
    monoBlock.style.display = 'flex';
  }

  document.getElementById('detailID').textContent = cardIdsLabel(card);
  document.getElementById('detailNo').textContent = no;
  const head = document.getElementById('detailHead');
  if (head) head.dataset.no = no;
  document.getElementById('detailRank').textContent = card.isLocal
    ? card.rank
    : `${card.rank} 级${card.limited ? ' · 前 100 限定' : card.exclusive ? ' · 专属' : ''}`;
  document.getElementById('detailTitleCN').textContent = card.name;
  document.getElementById('detailTitleEN').textContent = card.nameEn || card.id;

  const themeTag = document.getElementById('themeTag');
  if (themeMeta) themeTag.textContent = themeMeta.tag;
  else themeTag.style.display = 'none';

  const seal = document.getElementById('detailSeal');
  if (seal) seal.textContent = card.limited ? `LIMITED · ${no}` : card.exclusive ? `EXCLUSIVE · ${no}` : cardIdsLabel(card);

  const aliases = document.getElementById('detailAliases');
  if (card.aliases?.length) aliases.innerHTML = card.aliases.map(a => `<span class="detail-alias-chip">${escapeHTML(a)}</span>`).join('');
  else aliases.style.display = 'none';

  document.getElementById('detailLead').textContent = card.desc || card.content?.split('\n\n')[0] || '';
  document.getElementById('detailInfo').innerHTML = renderInfoList(card);
  document.getElementById('detailLinks').innerHTML = renderLinks(card.links);
  const detailContent = document.getElementById('detailContent');
  if (card.isLocal) {
    detailContent.textContent = card.content || '暂无作者简介';
    detailContent.style.whiteSpace = 'pre-wrap';
  } else {
    detailContent.innerHTML = parseMD(card.content);
  }

  // 关系网仅适用于官方作者，本地档案不连接到官方关系图。
  const relMount = document.getElementById('detailRelations');
  if (relMount) {
    if (card.isLocal) relMount.closest('.detail-section').style.display = 'none';
    else relMount.innerHTML = renderRelations(card);
  }

  // 账号区
  const accWrap = document.getElementById('detailAccounts');
  accWrap.innerHTML = renderAccounts(card.accounts);
  const accSection = accWrap.closest('.detail-section');
  if (!card.accounts?.length && accSection) accSection.style.display = 'none';
  accWrap.querySelectorAll('.account-card').forEach(el => {
    // 截图缺失 → 移除，露出品牌账号卡
    const shot = el.querySelector('.account-shot');
    if (shot) shot.addEventListener('error', () => shot.remove());
    // 点击复制账号
    el.addEventListener('click', async () => {
      const handle = el.dataset.handle || '';
      vibrate([15]); SFX.click();
      try {
        await navigator.clipboard.writeText(handle);
        toast(`已复制：${handle}`);
      } catch (e) {
        toast(`账号：${handle}（请手动复制）`);
      }
    });
  });

  // 代表作
  const workWrap = document.getElementById('detailWorks');
  if (workWrap) {
    workWrap.innerHTML = renderWorks(card.works);
    const workSection = workWrap.closest('.detail-section');
    if (!card.works?.length && workSection) workSection.style.display = 'none';
  }

  // 官方作者重新绘制记录卡；本地档案直接预览并导出 IndexedDB 中的原始 PNG。
  const recordMount = document.getElementById('recordMount');
  if (recordMount) {
    if (localRecord) {
      document.querySelector('#secRecord .cn').textContent = '本地作者卡片 · 导出原始 PNG';
      mountLocalRecord(recordMount, localRecord);
    } else {
      try { mountCardStudio(recordMount, card); }
      catch (e) { recordMount.innerHTML = '<div class="record-hint">卡片工作室加载失败，请刷新重试。</div>'; }
    }
  }

  document.title = `${card.name} · ${cardIdsLabel(card)} · LG STAR`;
});