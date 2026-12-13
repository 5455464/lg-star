/* ============================================
   社区作者档案：Supabase 读取 / 投稿
   只负责把数据库行整理成站点卡片；渲染层仍会自行转义。
   ============================================ */
import './supabase-config.js';
import { safeUrl, safeColor } from './safe.js';

const CACHE_KEY = 'lgstar_community_cache_v1';
const THEMES = new Set(['star008', 'greenwhite', 'star012', 'blackgold', 'star003', 'star009']);
const PLATFORMS = {
  qq:       { label: 'QQ',   labelEn: 'QQ',       glyph: 'Q', brand: '#12B7F5' },
  wechat:   { label: '微信', labelEn: 'WeChat',   glyph: '微', brand: '#07C160' },
  douyin:   { label: '抖音', labelEn: 'Douyin',   glyph: '抖', brand: '#161823' },
  bilibili: { label: 'B站',  labelEn: 'Bilibili', glyph: 'B', brand: '#FB7299' },
  xhs:      { label: '小红书', labelEn: 'RED',    glyph: '红', brand: '#FF2442' },
  email:    { label: '邮箱', labelEn: 'Email',    glyph: '@', brand: '#8A8170' },
  other:    { label: '其他', labelEn: 'Other',    glyph: '#', brand: '#8A8170' }
};

function clean(value, max) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, max);
}

function list(value, maxItems, maxLen) {
  const parts = Array.isArray(value) ? value : String(value == null ? '' : value).split(/[,，、\n]/);
  return [...new Set(parts.map(v => clean(v, maxLen)).filter(Boolean))].slice(0, maxItems);
}

function config() {
  const c = window.LGSTAR_SUPABASE || {};
  const url = String(c.url || '').replace(/\/$/, '');
  const anonKey = String(c.anonKey || '').trim();
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) || anonKey.length < 20) return null;
  return { ...c, url, anonKey };
}

export function communityReady() { return !!config(); }

function mapRow(row) {
  const d = row && row.data && typeof row.data === 'object' ? row.data : {};
  const id = clean(row.id, 20);
  if (!/^(?:COM|STAR)\d{4,}$/.test(id)) return null;
  const name = clean(d.name || row.name, 40);
  if (!name) return null;
  const desc = clean(d.desc, 200);
  const content = clean(d.content, 4000) || desc;
  const useDefaultTheme = d.useDefaultTheme !== false;
  const rawColors = d.colors && typeof d.colors === 'object' ? d.colors : null;
  const colors = rawColors && safeColor(rawColors.primary) === rawColors.primary && safeColor(rawColors.accent) === rawColors.accent
    ? { primary: rawColors.primary, accent: rawColors.accent }
    : null;
  const theme = (colors && (d.theme === 'custom' || !useDefaultTheme)) ? 'custom' : (THEMES.has(d.theme) ? d.theme : 'star008');
  const kind = (d.kind === 'intro' || d.kind === 'role') ? 'intro' : 'author';

  const accounts = (Array.isArray(d.accounts) ? d.accounts : []).map(a => {
    const p = PLATFORMS[a && a.platform];
    const handle = clean(a && a.handle, 80);
    if (!p || !handle) return null;
    return { platform: a.platform, ...p, handle, note: clean(a.note, 40) || '点击复制账号' };
  }).filter(Boolean).slice(0, 6);

  const works = (Array.isArray(d.works) ? d.works : []).map((w, i) => {
    const img = safeUrl(w && w.img);
    if (!img) return null;
    return {
      img,
      label: clean(w.label, 40) || `代表作 ${i + 1}`,
      caption: clean(w.caption, 60),
      alt: clean(w.alt, 80) || `${name} 代表作 ${i + 1}`
    };
  }).filter(Boolean).slice(0, 4);

  const links = (Array.isArray(d.links) ? d.links : []).map(l => {
    const url = safeUrl(l && l.url);
    if (!url) return null;
    return { label: clean(l.label, 40) || '外部链接', url };
  }).filter(Boolean).slice(0, 4);

  const tags = [...new Set([kind === 'intro' ? '作者介绍卡' : '社区投稿', ...list(d.tags, 6, 20)])].slice(0, 8);

  return {
    id,
    ids: [id],
    kind,
    rank: 'C',
    limited: false,
    exclusive: false,
    theme,
    useDefaultTheme,
    colors,
    avatar: safeUrl(d.avatar),
    name,
    nameEn: clean(d.nameEn, 60),
    aliases: list(d.aliases, 5, 30),
    society: clean(d.society, 40),
    societyPosition: clean(d.societyPosition, 60),
    mentor: clean(d.mentor, 40),
    activePeriod: clean(d.activePeriod, 40),
    mainDirection: clean(d.mainDirection, 80),
    coreProject: clean(d.coreProject, 80),
    birthday: clean(d.birthday, 20),
    characters: list(d.characters, 8, 40),
    worldviews: list(d.worldviews, 8, 40),
    tags,
    accounts,
    links,
    works,
    desc,
    content,
    source: 'community',
    meta: { cardColor: theme, featured: false, sortOrder: 1000 }
  };
}

function readCache() {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.rows) || !parsed.t) return null;
    return parsed;
  } catch (_) { return null; }
}

function writeCache(rows) {
  try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), rows })); } catch (_) {}
}

export async function loadCommunityCards(timeoutMs = 5000) {
  const c = config();
  if (!c) return [];
  const cached = readCache();
  // 10 分钟内的结果直接复用，翻页/返回不再等网络。
  if (cached && Date.now() - cached.t < 10 * 60 * 1000) return cached.rows;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(
      `${c.url}/rest/v1/${c.table}?select=id,created_at,name,data&status=eq.approved&order=id.asc&limit=200`,
      {
        headers: { apikey: c.anonKey, Authorization: `Bearer ${c.anonKey}` },
        signal: ctrl.signal,
        cache: 'no-store'
      }
    );
    if (!res.ok) throw new Error(`Supabase HTTP ${res.status}`);
    const rows = await res.json();
    const cards = Array.isArray(rows) ? rows.map(mapRow).filter(Boolean) : [];
    writeCache(cards);
    return cards;
  } catch (error) {
    // 网络慢时先用上一次缓存，避免整页被卡住。
    if (cached) return cached.rows;
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function errorText(res) {
  try {
    const j = await res.json();
    return j.message || j.error_description || j.hint || `HTTP ${res.status}`;
  } catch (_) {
    return `HTTP ${res.status}`;
  }
}

function randomId() {
  try { return crypto.randomUUID(); } catch (_) {}
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export async function submitProfile(card, files = {}, token = '') {
  const c = config();
  if (!c) throw new Error('站点还没有配置 Supabase（缺少 anon key），暂时不能提交。');

  const upload = async (file, kind, index) => {
    if (!file) return '';
    const type = String(file.type || '');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(type)) {
      throw new Error('只支持 JPG / PNG / WebP 图片');
    }
    const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${randomId()}/${kind}-${index}.${ext}`;
    const res = await fetch(`${c.url}/storage/v1/object/${c.bucket}/${path}`, {
      method: 'POST',
      headers: {
        apikey: c.anonKey,
        Authorization: `Bearer ${c.anonKey}`,
        'Content-Type': type,
        'x-upsert': 'false'
      },
      body: file
    });
    if (!res.ok) throw new Error(`图片上传失败：${await errorText(res)}`);
    return `${c.url}/storage/v1/object/public/${c.bucket}/${path}`;
  };

  const data = { ...card };
  data.kind = (data.kind === 'intro' || data.kind === 'role') ? 'intro' : 'author';
  data.name = clean(data.name, 40);
  data.nameEn = clean(data.nameEn, 60);
  data.desc = clean(data.desc, 200);
  data.content = clean(data.content, 4000);
  data.society = clean(data.society, 40);
  data.societyPosition = clean(data.societyPosition, 60);
  data.mentor = clean(data.mentor, 40);
  data.activePeriod = clean(data.activePeriod, 40);
  data.mainDirection = clean(data.mainDirection, 80);
  data.coreProject = clean(data.coreProject, 80);
  data.birthday = clean(data.birthday, 20);
  data.aliases = list(data.aliases, 5, 30);
  data.characters = list(data.characters, 8, 40);
  data.worldviews = list(data.worldviews, 8, 40);
  data.tags = list(data.tags, 6, 20);
  data.accounts = (Array.isArray(data.accounts) ? data.accounts : []).filter(a => a && a.handle).slice(0, 6);
  data.links = (Array.isArray(data.links) ? data.links : []).filter(l => l && l.url).slice(0, 4);
  const wantsCustom = data.theme === 'custom' || data.useDefaultTheme === false;
  data.useDefaultTheme = !wantsCustom;
  if (!wantsCustom) {
    data.theme = THEMES.has(data.theme) ? data.theme : 'star008';
    data.colors = null;
  } else {
    const primary = safeColor(data.colors && data.colors.primary);
    const accent = safeColor(data.colors && data.colors.accent);
    if (!primary || !accent) throw new Error('请选择有效的预设配色，或填写两个 #RRGGBB 颜色码。');
    data.theme = 'custom';
    data.colors = { primary, accent };
  }
  data.works = [];

  if (files.avatar) data.avatar = await upload(files.avatar, 'avatar', 0);
  else data.avatar = '';

  const workFiles = Array.isArray(files.works) ? files.works.slice(0, 3) : [];
  for (let i = 0; i < workFiles.length; i++) {
    const entry = workFiles[i];
    if (!entry || !entry.file) continue;
    const img = await upload(entry.file, 'work', i);
    data.works.push({
      img,
      label: clean(entry.label, 40) || `代表作 ${i + 1}`,
      caption: clean(entry.caption, 60),
      alt: `${data.name} 代表作 ${i + 1}`
    });
  }

  if (token) {
    // 登录用户：走 RPC，档案会绑定到 user_id，且只能提交待审核状态。
    const res = await fetch(`${c.url}/rest/v1/rpc/lg_submit_profile`, {
      method: 'POST',
      headers: {
        apikey: c.anonKey,
        Authorization: `Bearer ${c.anonKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ p_token: token, p_data: data })
    });
    if (!res.ok) throw new Error(`提交失败：${await errorText(res)}`);
    const result = await res.json();
    return result && result.id ? result : true;
  }

  // 兼容旧版：未登录直接写入（新表单会先要求登录）。
  const res = await fetch(`${c.url}/rest/v1/${c.table}`, {
    method: 'POST',
    headers: {
      apikey: c.anonKey,
      Authorization: `Bearer ${c.anonKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal'
    },
    body: JSON.stringify({ name: data.name, data })
  });
  if (!res.ok) throw new Error(`提交失败：${await errorText(res)}`);
  return true;
}
