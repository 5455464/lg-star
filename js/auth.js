/* ============================================
   LG STAR · 账号（用户名 + 密码）
   无邮箱/短信；密码 bcrypt 哈希，登录发 30 天 token
   ============================================ */
import './supabase-config.js';

const TOKEN_KEY = 'lgstar_auth_token';
const NAME_KEY = 'lgstar_auth_name';

export function authToken() {
  try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (_) { return ''; }
}

export function authName() {
  try { return localStorage.getItem(NAME_KEY) || ''; } catch (_) { return ''; }
}

function saveSession(token, username) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    if (username) localStorage.setItem(NAME_KEY, username);
  } catch (_) {}
}

export function clearSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(NAME_KEY);
  } catch (_) {}
}

function cfg() {
  const c = window.LGSTAR_SUPABASE;
  return c && c.url && c.anonKey ? c : null;
}

export async function rpc(name, args) {
  const c = cfg();
  if (!c) throw new Error('站点还没有配置数据库（缺 anon key）。');
  const res = await fetch(`${c.url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: c.anonKey,
      Authorization: `Bearer ${c.anonKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(args || {})
  });
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const j = await res.json();
      message = j.message || j.error_description || message;
    } catch (_) {}
    throw new Error(normalizeError(message));
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export function normalizeError(raw) {
  const s = String(raw || '');
  if (s.includes('username_taken')) return '这个用户名已经有人用了，换一个。';
  if (s.includes('username_invalid')) return '用户名要 3–20 位，只能用英文、数字或下划线。';
  if (s.includes('password_short')) return '密码至少 8 位。';
  if (s.includes('invalid_credentials')) return '用户名或密码不对。';
  if (s.includes('account_locked')) return '试错次数太多，10 分钟后再试。';
  if (s.includes('account_disabled')) return '这个账号已被停用，联系管理员。';
  if (s.includes('unauthorized')) return '登录已过期，请重新登录。';
  if (s.includes('invalid_password')) return '原密码不对。';
  if (s.includes('invalid_name')) return '标题长度不对。';
  return s || '操作失败，请稍后再试。';
}

export async function me() {
  const token = authToken();
  if (!token) return null;
  try {
    const result = await rpc('lg_me', { p_token: token });
    if (!result || !result.ok) { clearSession(); return null; }
    saveSession(token, result.username);
    return result;
  } catch (_) {
    return null;
  }
}

export async function login(username, password) {
  const result = await rpc('lg_login', { p_username: username, p_password: password });
  if (!result || !result.ok) throw new Error('登录失败');
  saveSession(result.token, result.username);
  return result;
}

export async function register(username, password) {
  const result = await rpc('lg_register', { p_username: username, p_password: password });
  if (!result || !result.ok) throw new Error('注册失败');
  saveSession(result.token, result.username);
  return result;
}

export async function logout() {
  const token = authToken();
  clearSession();
  if (!token) return;
  try { await rpc('lg_logout', { p_token: token }); } catch (_) {}
}

export async function myProfile() {
  const token = authToken();
  if (!token) throw new Error('请先登录。');
  return rpc('lg_my_profile', { p_token: token });
}

/* ---------- 登录页交互 ---------- */
function initPage() {
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  if (!loginForm || !registerForm) return;

  const sessionBox = document.getElementById('authSession');
  const card = document.getElementById('authCard');
  const errorBox = document.getElementById('authError');
  const regError = document.getElementById('regError');
  const redirect = new URLSearchParams(location.search).get('next') || 'account.html';

  const showError = (el, msg) => { if (el) el.textContent = msg || ''; };

  document.querySelectorAll('.auth-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.auth-tab').forEach(t => t.classList.toggle('is-active', t === tab));
      const isLogin = tab.dataset.tab === 'login';
      loginForm.hidden = !isLogin;
      registerForm.hidden = isLogin;
      showError(errorBox, '');
      showError(regError, '');
    });
  });

  async function refreshSession() {
    const user = await me();
    if (!user) return false;
    if (card) card.hidden = true;
    if (sessionBox) {
      sessionBox.hidden = false;
      const name = document.getElementById('sessionName');
      if (name) name.textContent = '@' + user.username;
    }
    return true;
  }

  document.getElementById('logoutBtn')?.addEventListener('click', async () => {
    await logout();
    location.reload();
  });

  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    const username = String(document.getElementById('loginUser')?.value || '').trim();
    const password = String(document.getElementById('loginPass')?.value || '');
    showError(errorBox, '');
    const btn = loginForm.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = '登录中…'; }
    try {
      await login(username, password);
      location.href = redirect;
    } catch (error) {
      showError(errorBox, normalizeError(error.message));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '登录 · Sign in'; }
    }
  });

  registerForm.addEventListener('submit', async event => {
    event.preventDefault();
    const username = String(document.getElementById('regUser')?.value || '').trim();
    const password = String(document.getElementById('regPass')?.value || '');
    const password2 = String(document.getElementById('regPass2')?.value || '');
    showError(regError, '');
    if (password !== password2) { showError(regError, '两次密码不一样。'); return; }
    const btn = registerForm.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = '创建中…'; }
    try {
      await register(username, password);
      location.href = redirect;
    } catch (error) {
      showError(regError, normalizeError(error.message));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '创建账号 · Create'; }
    }
  });

  refreshSession();
}

initPage();
