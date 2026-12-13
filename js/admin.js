/* LG STAR · 审核台
   密码只保存在 sessionStorage，所有数据通过 Supabase RPC 校验；
   页面本身不存任何密钥，anon key 是公开的，真正的权限在数据库函数里。 */
const { createClient } = window.supabase;
import { escapeHTML, safeUrl } from './safe.js';

document.documentElement.classList.add('in-app');

const cfg = window.LGSTAR_SUPABASE || {};
const sb = cfg.url && cfg.anonKey ? createClient(cfg.url, cfg.anonKey) : null;

const $ = (sel, root = document) => root.querySelector(sel);
const STATUS_LABEL = { pending: '待审核', approved: '已通过', rejected: '已拒绝' };
const PLATFORM_LABEL = { qq: 'QQ', wechat: '微信', douyin: '抖音', bilibili: 'B站', xhs: '小红书', email: '邮箱', other: '其他' };

let password = '';
let accessKey = '';
let rows = [];
let filter = 'pending';
let search = '';
let configured = false;

const el = {
  booting: $('#adminBooting'),
  login: $('#adminLogin'),
  dash: $('#adminDash'),
  loginForm: $('#loginForm'),
  password: $('#adminPassword'),
  password2: $('#adminPassword2'),
  setupFields: $('#setupFields'),
  setupNote: $('#adminSetupNote'),
  loginSub: $('#adminLoginSub'),
  loginBtn: $('#loginBtn'),
  error: $('#adminError'),
  logout: $('#adminLogout'),
  refresh: $('#adminRefresh'),
  stats: $('#adminStats'),
  list: $('#adminList'),
  empty: $('#adminEmpty'),
  search: $('#adminSearch'),
  tabs: Array.from(document.querySelectorAll('.admin-tab')),
  detail: $('#adminDetail'),
  detailBody: $('#detailBody'),
  detailClose: $('#detailClose'),
  confirm: $('#adminConfirm'),
  confirmText: $('#confirmText'),
  confirmTitle: $('#confirmTitle'),
  confirmOk: $('#confirmOk'),
  confirmCancel: $('#confirmCancel'),
  toast: $('#adminToast'),
  resetForm: $('#accountResetForm'),
  resetUser: $('#resetUser'),
  resetPass: $('#resetPass'),
  resetError: $('#resetError'),
  resetBtn: $('#resetBtn')
};

function readKeyFromLocation() {
  const m = location.hash.match(/(?:^#|&)k=([^&]+)/);
  if (!m) return '';
  try { return decodeURIComponent(m[1]); } catch (_) { return m[1]; }
}

accessKey = readKeyFromLocation() || localStorage.getItem('lg_admin_key') || '';
if (accessKey) {
  localStorage.setItem('lg_admin_key', accessKey);
  sessionStorage.setItem('lg_admin_pw', accessKey);
}

let confirmCallback = null;
let toastTimer = 0;

function dataOf(row) {
  if (!row) return {};
  if (typeof row.data === 'string') {
    try { return JSON.parse(row.data) || {}; } catch (_) { return {}; }
  }
  return row.data || {};
}

function tagsOf(data) {
  if (Array.isArray(data.tags)) return data.tags.filter(Boolean);
  return String(data.tags || '').split(/[,，、]/).map(s => s.trim()).filter(Boolean);
}

function kindLabel(data) {
  return data && (data.kind === 'intro' || data.kind === 'role') ? '作者介绍卡' : '作者档案';
}

function fmtDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
  }).format(d);
}

function showError(msg) {
  if (el.error) el.error.textContent = msg || '';
}

function toast(msg, bad = false) {
  clearTimeout(toastTimer);
  el.toast.textContent = msg;
  el.toast.classList.toggle('bad', !!bad);
  el.toast.hidden = false;
  toastTimer = setTimeout(() => { el.toast.hidden = true; }, 3200);
}

function rpc(name, args) {
  if (!sb) return Promise.reject(new Error('missing-supabase-config'));
  return sb.rpc(name, args).then(({ data, error }) => {
    if (error) throw error;
    return data;
  });
}

function isMissingFunction(err) {
  const msg = String(err?.message || err || '');
  return err?.code === 'PGRST202' || /could not find the function|function .* does not exist/i.test(msg);
}

function showLogin() {
  el.booting.hidden = true;
  el.dash.hidden = true;
  el.login.hidden = false;
  el.logout.hidden = true;
  el.setupFields.hidden = true;
  el.setupNote.hidden = true;
  el.loginBtn.textContent = '进入审核台';
  el.loginSub.textContent = '输入管理员密码，查看待审核投稿并决定是否公开。';
  el.password.value = '';
  el.password2.value = '';
  showError('');
  setTimeout(() => el.password.focus(), 120);
}

function showSetup() {
  el.booting.hidden = true;
  el.dash.hidden = true;
  el.login.hidden = false;
  el.logout.hidden = true;
  el.setupFields.hidden = false;
  el.setupNote.hidden = false;
  el.loginBtn.textContent = '设置密码并进入';
  el.loginSub.textContent = '这是第一次使用审核台。先设置一个管理员密码，之后凭它进入。';
  showError('');
  setTimeout(() => el.password.focus(), 120);
}

function showDash() {
  el.booting.hidden = true;
  el.login.hidden = true;
  el.dash.hidden = false;
  el.logout.hidden = false;
  showError('');
}

function signOut(message = '') {
  password = '';
  rows = [];
  sessionStorage.removeItem('lg_admin_pw');
  showLogin();
  if (message) showError(message);
}

function fail(err) {
  const msg = String(err?.message || err || '未知错误');
  if (/unauthorized|jwt|invalid.*password|28000/i.test(msg)) {
    signOut('密码已失效，请重新输入。');
    return;
  }
  if (isMissingFunction(err)) {
    showError('后台函数还没安装：请先在 Supabase SQL Editor 执行最新的 supabase/schema.sql。');
    return;
  }
  toast(msg, true);
}

async function boot() {
  if (accessKey) { await autoEnter(); return; }
  if (!sb) {
    showError('缺少 Supabase 配置，请检查 js/supabase-config.js。');
    return;
  }
  try {
    const state = await rpc('lg_admin_state');
    configured = !!state?.configured;
  } catch (err) {
    if (isMissingFunction(err)) {
      showError('后台函数还没安装：请先在 Supabase SQL Editor 执行最新的 supabase/schema.sql。');
      return;
    }
    fail(err);
    return;
  }
  if (!configured) { showSetup(); return; }
  const saved = sessionStorage.getItem('lg_admin_pw') || '';
  if (!saved) { showLogin(); return; }
  el.password.value = saved;
  await doLogin(saved, true);
}

async function autoEnter() {
  el.booting.hidden = false;
  try {
    const state = await rpc('lg_admin_state');
    configured = !!state?.configured;
    if (!configured) {
      await rpc('lg_admin_setup', { p_password: accessKey });
      configured = true;
    }
    const ok = await rpc('lg_admin_login', { p_password: accessKey });
    if (!ok) {
      accessKey = '';
      localStorage.removeItem('lg_admin_key');
      sessionStorage.removeItem('lg_admin_pw');
      showLogin();
      showError('管理员密钥失效，请重新输入密码，或换用带密钥的链接。');
      return;
    }
    password = accessKey;
    showDash();
    await loadAll();
  } catch (err) {
    showLogin();
    if (isMissingFunction(err)) {
      showError('后台函数还没安装：请先在 Supabase SQL Editor 执行最新的 supabase/schema.sql。');
    } else {
      fail(err);
    }
  }
}

async function doLogin(pw, silent = false) {
  showError('');
  el.loginBtn.disabled = true;
  try {
    if (!configured) {
      const pw2 = el.password2.value;
      if (pw.length < 10) { showError('密码至少 10 位。'); return; }
      if (pw !== pw2) { showError('两次输入的密码不一致。'); return; }
      await rpc('lg_admin_setup', { p_password: pw });
      configured = true;
    }
    const ok = await rpc('lg_admin_login', { p_password: pw });
    if (!ok) { showError('密码不对，再试一次。'); return; }
    password = pw;
    sessionStorage.setItem('lg_admin_pw', pw);
    showDash();
    await loadAll();
    if (!silent) toast('已进入审核台');
  } catch (err) {
    if (isMissingFunction(err)) {
      showError('后台函数还没安装：请先在 Supabase SQL Editor 执行最新的 supabase/schema.sql。');
    } else if (String(err?.message || '').includes('already configured')) {
      configured = true;
      showLogin();
      showError('管理员密码已经设置过了，请直接登录。');
    } else {
      fail(err);
    }
  } finally {
    el.loginBtn.disabled = false;
  }
}

async function loadAll() {
  if (!password) return;
  el.refresh.disabled = true;
  try {
    const status = filter === 'all' ? null : filter;
    const [list, stats] = await Promise.all([
      rpc('lg_admin_list', { p_password: password, p_status: status }),
      rpc('lg_admin_stats', { p_password: password })
    ]);
    rows = Array.isArray(list) ? list : [];
    renderStats(stats || {});
    renderList();
  } catch (err) {
    fail(err);
  } finally {
    el.refresh.disabled = false;
  }
}

function renderStats(stats) {
  el.stats.innerHTML = `
    <div class="admin-stat is-pending"><span>待审核</span><strong>${Number(stats.pending || 0)}</strong></div>
    <div class="admin-stat is-approved"><span>已通过</span><strong>${Number(stats.approved || 0)}</strong></div>
    <div class="admin-stat is-rejected"><span>已拒绝</span><strong>${Number(stats.rejected || 0)}</strong></div>`;
}

function avatarHTML(data, cls) {
  const src = safeUrl(data.avatar);
  if (src) {
    return `<img class="${cls}" src="${escapeHTML(src)}" alt="" loading="lazy" referrerpolicy="no-referrer">`;
  }
  const initial = escapeHTML(String(data.name || '?').slice(0, 1).toUpperCase());
  return `<span class="${cls}" aria-hidden="true">${initial}</span>`;
}

function matches(row) {
  if (!search) return true;
  const data = dataOf(row);
  const text = [row.id, row.name, data.name, data.desc, data.content, kindLabel(data), tagsOf(data).join(' ')].join(' ').toLowerCase();
  return text.includes(search.toLowerCase());
}

function renderList() {
  const list = rows.filter(matches);
  if (!list.length) {
    el.list.innerHTML = '';
    el.empty.hidden = false;
    el.empty.querySelector('p').textContent = search ? '没有匹配的档案。' : (filter === 'pending' ? '没有待审核的档案。' : '这里暂时没有档案。');
    return;
  }
  el.empty.hidden = true;
  el.list.innerHTML = list.map(row => {
    const data = dataOf(row);
    const status = row.status || 'pending';
    const desc = String(data.desc || data.content || '').replace(/\s+/g, ' ').slice(0, 120);
    const tags = tagsOf(data).slice(0, 3);
    const meta = [kindLabel(data), data.society, data.mainDirection, fmtDate(row.created_at)].filter(Boolean).join(' · ');
    return `
      <article class="admin-row" data-id="${escapeHTML(row.id)}">
        ${avatarHTML(data, 'admin-avatar')}
        <div class="admin-row-main">
          <div class="admin-row-top">
            <h3 class="admin-row-name">${escapeHTML(data.name || row.name || '未命名')}</h3>
            <span class="admin-badge ${escapeHTML(status)}">${STATUS_LABEL[status] || escapeHTML(status)}</span>
            <span class="admin-id">${escapeHTML(row.id)}</span>
          </div>
          <p class="admin-row-desc">${escapeHTML(desc || '（没有填写简介）')}</p>
          <div class="admin-row-meta">${escapeHTML(meta)}${tags.length ? ` · ${tags.map(t => escapeHTML(t)).join(' / ')}` : ''}</div>
        </div>
        <div class="admin-row-actions">
          <button class="admin-action ghost" type="button" data-act="view" data-id="${escapeHTML(row.id)}">查看</button>
          ${status === 'pending'
            ? `<button class="admin-action ok" type="button" data-act="approve" data-id="${escapeHTML(row.id)}">通过</button>
               <button class="admin-action no" type="button" data-act="reject" data-id="${escapeHTML(row.id)}">拒绝</button>`
            : `<button class="admin-action" type="button" data-act="pending" data-id="${escapeHTML(row.id)}">设为待审</button>`}
        </div>
      </article>`;
  }).join('');
}

function openDetail(id) {
  const row = rows.find(r => r.id === id);
  if (!row) return;
  const data = dataOf(row);
  const status = row.status || 'pending';
  const accounts = Array.isArray(data.accounts) ? data.accounts : [];
  const works = Array.isArray(data.works) ? data.works : [];
  const links = Array.isArray(data.links) ? data.links : [];
  const tags = tagsOf(data);

  el.detailBody.innerHTML = `
    <div class="admin-detail-head">
      ${avatarHTML(data, 'admin-detail-avatar')}
      <div>
        <p class="admin-kicker">${escapeHTML(row.id)} · ${kindLabel(data)} · ${STATUS_LABEL[status] || escapeHTML(status)}</p>
        <h2 id="detailTitle">${escapeHTML(data.name || row.name || '未命名')}</h2>
        <p class="admin-detail-sub">${escapeHTML([data.nameEn, data.society, data.societyPosition, data.activePeriod].filter(Boolean).join(' · '))}</p>
      </div>
    </div>
    <div class="admin-detail-section">
      <h3>一句话简介</h3>
      <p class="admin-detail-desc">${escapeHTML(data.desc || '（没有填写）')}</p>
    </div>
    ${tags.length ? `<div class="admin-detail-section"><h3>标签</h3><div class="admin-detail-tags">${tags.map(t => `<span class="admin-detail-tag">${escapeHTML(t)}</span>`).join('')}</div></div>` : ''}
    <div class="admin-detail-section">
      <h3>详细介绍</h3>
      <div class="admin-detail-content">${escapeHTML(data.content || '（没有填写）')}</div>
    </div>
    ${accounts.length ? `<div class="admin-detail-section"><h3>联系方式</h3><div class="admin-accounts">${accounts.map(a => `
      <div class="admin-account"><b>${escapeHTML(PLATFORM_LABEL[a.platform] || a.platform || '其他')}</b><span>${escapeHTML(a.handle || '')}</span></div>`).join('')}</div></div>` : ''}
    ${works.length ? `<div class="admin-detail-section"><h3>代表作</h3><div class="admin-works">${works.map(w => {
      const src = safeUrl(w.img);
      return `<figure class="admin-work">${src ? `<img src="${escapeHTML(src)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<figcaption>${escapeHTML(w.label || '')}${w.caption ? `<br>${escapeHTML(w.caption)}` : ''}</figcaption></figure>`;
    }).join('')}</div></div>` : ''}
    ${links.length ? `<div class="admin-detail-section"><h3>链接</h3><div class="admin-accounts">${links.map(l => {
      const href = safeUrl(l.url);
      return `<div class="admin-account"><b>${escapeHTML(l.label || '链接')}</b>${href ? `<a href="${escapeHTML(href)}" target="_blank" rel="noopener">${escapeHTML(l.url)}</a>` : `<span>${escapeHTML(l.url || '')}</span>`}</div>`;
    }).join('')}</div></div>` : ''}
    <div class="admin-detail-section">
      <h3>审核</h3>
      <p class="admin-detail-sub">提交于 ${escapeHTML(fmtDate(row.created_at))}${row.reviewed_at ? ` · 审核于 ${escapeHTML(fmtDate(row.reviewed_at))}` : ''}</p>
      <div class="admin-detail-actions">
        <button class="admin-action ghost" type="button" data-act="edit" data-id="${escapeHTML(row.id)}">编辑档案</button>
        ${status !== 'approved' ? `<button class="admin-action ok" type="button" data-act="approve" data-id="${escapeHTML(row.id)}">通过并公开</button>` : ''}
        ${status !== 'rejected' ? `<button class="admin-action no" type="button" data-act="reject" data-id="${escapeHTML(row.id)}">拒绝</button>` : ''}
        ${status !== 'pending' ? `<button class="admin-action ghost" type="button" data-act="pending" data-id="${escapeHTML(row.id)}">设为待审核</button>` : ''}
      </div>
    </div>`;

  el.detail.hidden = false;
  document.body.style.overflow = 'hidden';
}


let editingId = null;
let editingData = null;

function openEditor(id) {
  const row = rows.find(r => r.id === id);
  if (!row) return;
  const d = dataOf(row);
  editingId = id; editingData = d;
  const useDefault = d.useDefaultTheme !== false;
  const colors = d.colors || {};
  const primary = /^#[0-9a-f]{6}$/i.test(colors.primary || '') ? colors.primary : '#8A5A2B';
  const accent = /^#[0-9a-f]{6}$/i.test(colors.accent || '') ? colors.accent : '#C9A24B';
  const themes = [['star008','紫粉'],['greenwhite','绿白'],['star012','黑紫'],['blackgold','黑金'],['star003','黑红'],['star009','纸墨']];
  el.detailBody.innerHTML = `
    <div class="admin-detail-head">
      <p class="admin-kicker">${escapeHTML(row.id)} · 编辑档案</p>
      <h2 id="detailTitle">修改 ${escapeHTML(d.name || row.name || '未命名')}</h2>
    </div>
    <div class="admin-editor">
      <label>作者名<input id="edName" maxlength="40" value="${escapeHTML(d.name || row.name || '')}"></label>
      <label>一句话简介<input id="edDesc" maxlength="200" value="${escapeHTML(d.desc || '')}"></label>
      <label>详细介绍<textarea id="edContent" rows="8">${escapeHTML(d.content || '')}</textarea></label>
      <label>默认主题<select id="edTheme">${themes.map(([v,n]) => `<option value="${v}" ${d.theme===v?'selected':''}>${n}</option>`).join('')}</select></label>
      <label class="admin-editor-check"><input type="checkbox" id="edDefault" ${useDefault?'checked':''}> 使用默认配色</label>
      <div class="admin-editor-colors">
        <label>主色<input id="edPrimary" maxlength="7" value="${primary}" spellcheck="false"></label>
        <label>辅色<input id="edAccent" maxlength="7" value="${accent}" spellcheck="false"></label>
      </div>
      <p class="admin-detail-sub">自定义配色需两个 #RRGGBB；取消默认配色后卡片使用自填色。</p>
      <div class="admin-detail-actions">
        <button class="admin-action ok" type="button" data-act="save-edit">保存修改</button>
        <button class="admin-action ghost" type="button" data-act="cancel-edit">取消</button>
      </div>
    </div>`;
  el.detail.hidden = false;
  document.body.style.overflow = 'hidden';
  const def = document.getElementById('edDefault');
  const sync = () => {
    const off = !def.checked;
    ['edPrimary','edAccent','edTheme'].forEach(k => { const e=document.getElementById(k); if(e) e.disabled = off ? (k==='edTheme') : (k!=='edTheme'); });
  };
  def.addEventListener('change', sync); sync();
}

async function saveEdit() {
  if (!editingId || !editingData) return;
  const name = document.getElementById('edName').value.trim();
  if (!name) { toast('作者名不能为空'); return; }
  const useDefault = document.getElementById('edDefault').checked;
  const theme = document.getElementById('edTheme').value;
  const primary = document.getElementById('edPrimary').value.trim().toUpperCase();
  const accent = document.getElementById('edAccent').value.trim().toUpperCase();
  const hex = /^#[0-9A-F]{6}$/;
  if (!useDefault && (!hex.test(primary) || !hex.test(accent))) { toast('颜色码必须是 #RRGGBB'); return; }
  const next = {
    ...editingData,
    name,
    desc: document.getElementById('edDesc').value.trim().slice(0, 200),
    content: document.getElementById('edContent').value.trim().slice(0, 4000),
    useDefaultTheme: useDefault,
    theme: useDefault ? theme : 'custom',
    colors: useDefault ? null : { primary, accent }
  };
  try {
    await rpc('lg_admin_update', { p_password: password, p_id: editingId, p_data: next });
    localStorage.removeItem('lgstar_community_cache_v1');
    toast('已保存修改');
    closeDetail();
    await loadAll();
  } catch (err) {
    toast('保存失败：' + err.message);
  }
}

function closeDetail() {
  el.detail.hidden = true;
  el.detailBody.innerHTML = '';
  document.body.style.overflow = '';
}

function askConfirm(text, title, okLabel, onOk) {
  el.confirmTitle.textContent = title;
  el.confirmText.textContent = text;
  el.confirmOk.textContent = okLabel;
  el.confirmOk.disabled = false;
  confirmCallback = onOk;
  el.confirm.hidden = false;
}

function closeConfirm() {
  el.confirm.hidden = true;
  confirmCallback = null;
}

async function review(id, status) {
  const row = rows.find(r => r.id === id);
  const name = dataOf(row).name || row?.name || id;
  const labels = { approved: ['通过这份档案？', '通过并公开'], rejected: ['拒绝这份档案？', '确认拒绝'], pending: ['把它退回待审核？', '设为待审'] };
  const [text, okLabel] = labels[status] || ['确认操作？', '确认'];
  askConfirm(`${name}（${id}）：${text}`, '审核确认', okLabel, async () => {
    el.confirmOk.disabled = true;
    try {
      await rpc('lg_admin_review', { p_password: password, p_id: id, p_status: status });
      closeConfirm();
      closeDetail();
      localStorage.removeItem('lgstar_community_cache_v1');
      toast(status === 'approved' ? '已通过，档案会出现在档案库。' : status === 'rejected' ? '已拒绝。' : '已退回待审核。');
      await loadAll();
    } catch (err) {
      el.confirmOk.disabled = false;
      fail(err);
    }
  });
}

function handleAction(target) {
  const btn = target.closest('[data-act]');
  if (!btn) return;
  const id = btn.getAttribute('data-id');
  const act = btn.getAttribute('data-act');
  if (act === 'view') { openDetail(id); return; }
  if (act === 'edit') { openEditor(id); return; }
  if (act === 'save-edit') { saveEdit(); return; }
  if (act === 'cancel-edit') { closeDetail(); return; }
  if (act === 'approve' || act === 'reject' || act === 'pending') {
    review(id, act === 'approve' ? 'approved' : act === 'reject' ? 'rejected' : 'pending');
  }
}

el.loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  doLogin(el.password.value.trim());
});

el.logout.addEventListener('click', () => signOut());

el.refresh.addEventListener('click', () => loadAll());

el.search.addEventListener('input', () => {
  search = el.search.value.trim();
  renderList();
});

el.tabs.forEach(tab => {
  tab.addEventListener('click', () => {
    filter = tab.getAttribute('data-filter') || 'pending';
    el.tabs.forEach(t => {
      const on = t === tab;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', String(on));
    });
    loadAll();
  });
});

el.list.addEventListener('click', (e) => handleAction(e.target));
el.detailBody.addEventListener('click', (e) => handleAction(e.target));
el.detailClose.addEventListener('click', closeDetail);
el.detail.addEventListener('click', (e) => { if (e.target === el.detail) closeDetail(); });

el.confirmCancel.addEventListener('click', closeConfirm);
el.confirm.addEventListener('click', (e) => { if (e.target === el.confirm) closeConfirm(); });
el.confirmOk.addEventListener('click', async () => {
  if (confirmCallback) await confirmCallback();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!el.confirm.hidden) closeConfirm();
    else if (!el.detail.hidden) closeDetail();
  }
});

boot();


/* 作者账号重置密码 */
el.resetForm?.addEventListener('submit', async event => {
  event.preventDefault();
  if (el.resetError) el.resetError.textContent = '';
  const username = String(el.resetUser?.value || '').trim();
  const newPassword = String(el.resetPass?.value || '');
  if (!username || newPassword.length < 8) {
    if (el.resetError) el.resetError.textContent = '用户名不能为空，新密码至少 8 位。';
    return;
  }
  if (el.resetBtn) el.resetBtn.disabled = true;
  try {
    await rpc('lg_admin_reset_password', { p_password: password, p_username: username, p_new_password: newPassword });
    if (el.resetError) el.resetError.textContent = '';
    el.resetForm.reset();
    toast('密码已重置，该账号旧会话已失效。');
  } catch (error) {
    if (el.resetError) el.resetError.textContent = String(error?.message || '重置失败');
  } finally {
    if (el.resetBtn) el.resetBtn.disabled = false;
  }
});
