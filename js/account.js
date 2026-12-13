/* LG STAR · 我的档案 */
import { authToken, me, myProfile, logout, rpc, normalizeError } from './auth.js';

const $ = id => document.getElementById(id);

function pageToLogin() {
  location.href = 'login.html?next=' + encodeURIComponent('account.html');
}

async function init() {
  if (!authToken()) { pageToLogin(); return; }

  const user = await me();
  if (!user) { pageToLogin(); return; }

  $('accountTitle').textContent = '@' + user.username;
  $('accountHint').textContent = '这是你的作者账号。下面显示最近一次提交的档案和审核状态。';
  $('accountLoading').hidden = true;
  document.getElementById('accountCard').hidden = false;

  try {
    const profile = await myProfile();
    if (profile && profile.id) {
      $('accountEmpty').hidden = true;
      $('accountProfile').hidden = false;
      $('profileName').textContent = profile.name || '未命名档案';
      const status = profile.status === 'approved' ? '已通过' : profile.status === 'rejected' ? '未通过' : '待审核';
      $('profileMeta').textContent = `${profile.id} · ${status} · ${profile.kind === 'intro' ? '作者介绍卡' : '作者档案'}`;
      $('profileLink').href = profile.status === 'approved' ? `detail.html?id=${encodeURIComponent(profile.id)}` : 'join.html';
      $('profileLink').textContent = profile.status === 'approved' ? '查看公开档案' : '重新提交 / 等待审核';
    } else {
      $('accountEmpty').hidden = false;
    }
  } catch (error) {
    $('accountEmpty').hidden = false;
    $('accountHint').textContent = normalizeError(error.message);
  }

  $('passwordForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const oldPass = $('oldPass').value;
    const newPass = $('newPass').value;
    $('passError').textContent = '';
    if (newPass.length < 8) { $('passError').textContent = '新密码至少 8 位。'; return; }
    const btn = event.target.querySelector('button[type=submit]');
    if (btn) btn.disabled = true;
    try {
      await rpc('lg_change_password', { p_token: authToken(), p_old: oldPass, p_new: newPass });
      $('passError').textContent = '密码已修改。';
      event.target.reset();
    } catch (error) {
      $('passError').textContent = normalizeError(error.message);
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  $('accountLogout')?.addEventListener('click', async () => {
    await logout();
    location.href = 'index.html';
  });
}

init();
