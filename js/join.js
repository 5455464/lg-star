/* ============================================
   LG STAR · 创建档案页
   表单收集 / 图片压缩 / 提交到 Supabase
   ============================================ */
import { submitProfile, communityReady } from './community.js';
import { authToken, normalizeError } from './auth.js';

const $ = id => document.getElementById(id);
const value = id => String($(id)?.value || '').trim();
const HEX = /^#[0-9a-f]{6}$/i;
const THEME_PRESETS = {
  'preset-teal':  ['#2F6F6A', '#8FB8A8'],
  'preset-amber': ['#8A5A2B', '#C9A24B'],
  'preset-mist':  ['#3E5C76', '#9FB3C8'],
  'preset-peach': ['#B45F4D', '#E8B4A0'],
  'preset-moss':  ['#4F6B3A', '#A8B98A'],
  'preset-rose':  ['#8A5A66', '#D8B4BE'],
  'preset-night': ['#1F3A44', '#6FA3A8'],
  'preset-sand':  ['#6B563A', '#C9A86A']
};

function syncColor(pickId, textId) {
  const pick = $(pickId), text = $(textId);
  if (!pick || !text) return;
  const fromPick = () => { text.value = pick.value.toUpperCase(); };
  const fromText = () => {
    let v = text.value.trim();
    if (v && !v.startsWith('#')) v = '#' + v;
    if (HEX.test(v)) { pick.value = v; text.value = v.toUpperCase(); }
  };
  pick.addEventListener('input', fromPick);
  text.addEventListener('blur', fromText);
  text.addEventListener('input', () => { if (HEX.test(text.value.trim())) pick.value = text.value.trim(); });
}

const useDefaultTheme = $('useDefaultTheme');
const colorPrimary = $('colorPrimary');
const colorAccent = $('colorAccent');
const themeSelect = $('theme');
function syncThemeMode() {
  const custom = useDefaultTheme && !useDefaultTheme.checked;
  [colorPrimary, colorAccent, $('colorPrimaryPick'), $('colorAccentPick'), themeSelect].forEach(el => {
    if (el) el.disabled = !custom ? (el === themeSelect ? false : true) : (el === themeSelect ? true : false);
  });
}
syncColor('colorPrimaryPick', 'colorPrimary');
syncColor('colorAccentPick', 'colorAccent');
if (useDefaultTheme) { useDefaultTheme.addEventListener('change', syncThemeMode); syncThemeMode(); }

const form = $('joinForm');
const success = $('joinSuccess');
const errorBox = $('joinError');
const submitBtn = $('joinSubmit');

function setError(message) {
  if (!errorBox) return;
  errorBox.textContent = message || '';
}

function setBusy(busy) {
  if (!submitBtn) return;
  submitBtn.disabled = busy;
  const label = submitBtn.dataset.label || '提交档案 · Submit';
  submitBtn.textContent = busy ? '提交中…' : label;
}

function showSuccess() {
  if (form) form.style.display = 'none';
  if (success) success.hidden = false;
  setError('');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showForm() {
  if (success) success.hidden = true;
  if (form) form.style.display = '';
  setError('');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function collectCard() {
  const accounts = [];
  document.querySelectorAll('[data-account]').forEach(input => {
    const handle = String(input.value || '').trim();
    if (handle) accounts.push({ platform: input.dataset.account, handle });
  });

  const links = [];
  for (let i = 1; i <= 2; i++) {
    const url = value(`link${i}Url`);
    if (!url) continue;
    links.push({ label: value(`link${i}Label`) || '外部链接', url });
  }

  const customTheme = useDefaultTheme && !useDefaultTheme.checked;
  const selectedTheme = value('theme');
  const preset = THEME_PRESETS[selectedTheme] || null;
  const theme = customTheme ? 'custom' : (preset ? 'custom' : selectedTheme);
  const presetColors = preset ? { primary: preset[0], accent: preset[1] } : null;

  return {
    kind: value('profileKind') === 'intro' ? 'intro' : 'author',
    name: value('name'),
    nameEn: value('nameEn'),
    aliases: value('aliases'),
    society: value('society'),
    societyPosition: value('societyPosition'),
    mentor: value('mentor'),
    activePeriod: value('activePeriod'),
    birthday: value('birthday'),
    mainDirection: value('mainDirection'),
    coreProject: value('coreProject'),
    characters: value('characters'),
    worldviews: value('worldviews'),
    tags: value('tags'),
    desc: value('desc'),
    content: value('content'),
    useDefaultTheme: useDefaultTheme ? useDefaultTheme.checked : true,
    theme,
    colors: customTheme ? {
      primary: (value('colorPrimary') || '').toUpperCase(),
      accent: (value('colorAccent') || '').toUpperCase()
    } : presetColors,
    accounts,
    links,
    works: []
  };
}

function validHttp(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

function toBitmap(file) {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(file);
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片读取失败')); };
    image.src = url;
  });
}

/* 压到最长边 1600px 的 JPEG；上传上限 3MB，压缩后基本都在几百 KB */
async function compressImage(file) {
  const type = String(file.type || '');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(type)) {
    throw new Error('只支持 JPG / PNG / WebP 图片');
  }

  let bitmap;
  try {
    bitmap = await toBitmap(file);
  } catch (_) {
    throw new Error('这张图片读不出来，换一张试试');
  }

  const width = bitmap.width || bitmap.naturalWidth || 0;
  const height = bitmap.height || bitmap.naturalHeight || 0;
  if (!width || !height) throw new Error('这张图片尺寸无效');

  const maxSide = 1600;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  if (scale === 1 && file.size <= 2.2 * 1024 * 1024) {
    if (bitmap.close) bitmap.close();
    return file;
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  if (bitmap.close) bitmap.close();

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  if (!blob) throw new Error('图片压缩失败');
  if (blob.size > 3 * 1024 * 1024) throw new Error('图片压缩后仍超过 3MB，换一张小一点的');
  const base = (file.name || 'image').replace(/\.[^.]+$/, '');
  return new File([blob], `${base}.jpg`, { type: 'image/jpeg' });
}

function initCounters() {
  const pairs = [['desc', 'descCount'], ['content', 'contentCount']];
  pairs.forEach(([inputId, countId]) => {
    const input = $(inputId);
    const counter = $(countId);
    if (!input || !counter) return;
    const paint = () => { counter.textContent = String(input.value.length); };
    input.addEventListener('input', paint);
    paint();
  });
}

let avatarObjectUrl = '';
let workObjectUrl = '';

function initPreviews() {
  $('avatarFile')?.addEventListener('change', event => {
    const file = event.target.files && event.target.files[0];
    const preview = $('avatarPreview');
    if (!preview) return;
    if (avatarObjectUrl) { URL.revokeObjectURL(avatarObjectUrl); avatarObjectUrl = ''; }
    preview.style.backgroundImage = '';
    preview.textContent = '头像';
    if (!file) return;
    avatarObjectUrl = URL.createObjectURL(file);
    preview.style.backgroundImage = `url("${avatarObjectUrl}")`;
    preview.textContent = '';
  });

  $('workFile')?.addEventListener('change', event => {
    const file = event.target.files && event.target.files[0];
    const box = $('workPreview');
    if (!box) return;
    box.innerHTML = '';
    box.hidden = true;
    if (workObjectUrl) { URL.revokeObjectURL(workObjectUrl); workObjectUrl = ''; }
    if (!file) return;
    workObjectUrl = URL.createObjectURL(file);
    const img = document.createElement('img');
    img.src = workObjectUrl;
    img.alt = '代表作预览';
    box.appendChild(img);
    box.hidden = false;
  });
}

function resetForm() {
  form.reset();
  setError('');
  setBusy(false);
  if (avatarObjectUrl) { URL.revokeObjectURL(avatarObjectUrl); avatarObjectUrl = ''; }
  if (workObjectUrl) { URL.revokeObjectURL(workObjectUrl); workObjectUrl = ''; }
  const avatar = $('avatarPreview');
  if (avatar) { avatar.style.backgroundImage = ''; avatar.textContent = '头像'; }
  const work = $('workPreview');
  if (work) { work.innerHTML = ''; work.hidden = true; }
  $('descCount') && ($('descCount').textContent = '0');
  $('contentCount') && ($('contentCount').textContent = '0');
}

async function onSubmit(event) {
  event.preventDefault();
  setError('');

  // 蜜罐：真人看不到这个字段，填了直接当作成功，不给机器人任何提示
  if (value('website')) {
    showSuccess();
    return;
  }

  if (!communityReady()) {
    setError('站点还没有配置数据库（缺 anon key），暂时不能提交。');
    return;
  }

  const name = value('name');
  if (!name) { setError('请填写作者名。'); $('name')?.focus(); return; }
  if (name.length > 40) { setError('作者名最多 40 个字。'); return; }

  const desc = value('desc');
  if (desc.length < 10) { setError('一句话简介至少写 10 个字。'); $('desc')?.focus(); return; }

  const content = value('content');
  if (content.length < 10) { setError('详细介绍至少写 10 个字。'); $('content')?.focus(); return; }

  if (useDefaultTheme && !useDefaultTheme.checked) {
    if (!HEX.test(value('colorPrimary')) || !HEX.test(value('colorAccent'))) {
      setError('自填配色需要两个有效的 #RRGGBB 颜色码。');
      $('colorPrimary')?.focus();
      return;
    }
  }

  for (let i = 1; i <= 2; i++) {
    const url = value(`link${i}Url`);
    if (url && !validHttp(url)) {
      setError(`链接 ${i} 不是有效的 http(s) 地址。`);
      $(`link${i}Url`)?.focus();
      return;
    }
  }

  if (!$('agree')?.checked) {
    setError('请先确认原创与授权声明。');
    return;
  }

  const token = authToken();
  if (!token) {
    $('joinAuthBanner') && ($('joinAuthBanner').hidden = false);
    setError('请先登录后再提交档案；登录在页面顶部。');
    return;
  }

  const card = collectCard();
  const files = { avatar: null, works: [] };

  setBusy(true);
  try {
    const avatarFile = $('avatarFile')?.files?.[0];
    if (avatarFile) files.avatar = await compressImage(avatarFile);

    const workFile = $('workFile')?.files?.[0];
    if (workFile) {
      files.works.push({
        file: await compressImage(workFile),
        label: value('workLabel'),
        caption: value('workCaption')
      });
    }

    await submitProfile(card, files, token);
    showSuccess();
  } catch (error) {
    setError(normalizeError(error && error.message ? error.message : '提交失败，请稍后再试。'));
  } finally {
    setBusy(false);
  }
}

function init() {
  if (!form) return;
  initCounters();
  initPreviews();
  form.addEventListener('submit', onSubmit);

  $('joinAgain')?.addEventListener('click', () => {
    resetForm();
    showForm();
  });

  if (!communityReady()) {
    setError('站点还没有配置数据库（缺 anon key），暂时不能提交。');
    if (submitBtn) submitBtn.disabled = true;
    return;
  }
  if (!authToken()) {
    $('joinAuthBanner') && ($('joinAuthBanner').hidden = false);
  }
}

init();
