/* ============================================
   STAR · 后端数据源
   优先读服务器 API，取不到就用包内静态数据（离线可用）。
   连接地址优先级：
     1. window.LGSTAR_API_BASE（页面里手动指定）
     2. localStorage 里的 lgstar_api_base
     3. 默认同源 /api
   ============================================ */

import { CARDS } from './data.js';
import { loadCommunityCards } from './community.js';

const LS_KEY = 'lgstar_api_base';
const TIMEOUT = 4000;

export function apiBase() {
  try {
    if (typeof window !== 'undefined' && window.LGSTAR_API_BASE) return String(window.LGSTAR_API_BASE).replace(/\/$/, '');
    const saved = localStorage.getItem(LS_KEY);
    if (saved) return saved.replace(/\/$/, '');
  } catch (_) { /* 隐私模式下 localStorage 不可用 */ }
  return '/api';
}

export function setApiBase(base) {
  try {
    if (base) localStorage.setItem(LS_KEY, String(base).replace(/\/$/, ''));
    else localStorage.removeItem(LS_KEY);
  } catch (_) { /* 忽略 */ }
}

async function request(path) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
  try {
    const res = await fetch(`${apiBase()}${path}`, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/* 把服务端数据原地写回 CARDS，保持引用不变（各页 import 的都是同一个数组） */
function applyCards(list) {
  if (!Array.isArray(list) || !list.length) return 0;
  CARDS.length = 0;
  list.forEach(item => CARDS.push(item));
  return CARDS.length;
}

export const status = {
  source: 'static',   // static | api
  count: 0,
  base: '',
  error: '',
  checkedAt: 0,
};

async function bootstrap() {
  status.base = apiBase();
  try {
    const data = await request('/cards');
    const n = applyCards(data.cards);
    if (!n) throw new Error('服务端没有卡片数据');
    status.source = 'api';
    status.count = n;
  } catch (error) {
    status.source = 'static';
    status.count = CARDS.length;
    // 静态兜底属于正常路径（比如 GitHub Pages 没有后端），只记一条调试信息
    status.error = String(error && error.message ? error.message : error);
    if (typeof console !== 'undefined') console.debug('[backend] 使用本地静态数据：', status.error);
  }

  // 社区档案：先让静态 12 位作者立即渲染，Supabase 结果到了再增量刷新。
  status.community = 0;
  status.communityError = '';
  loadCommunityCards(6000)
    .then(community => {
      community.forEach(card => {
        if (!CARDS.some(item => item.id === card.id)) CARDS.push(card);
      });
      status.community = community.length;
    })
    .catch(error => {
      status.communityError = String(error && error.message ? error.message : error);
      if (typeof console !== 'undefined') console.debug('[community] 读取失败：', status.communityError);
    })
    .finally(() => {
      status.count = CARDS.length;
      status.checkedAt = Date.now();
      try {
        window.LGSTAR_DATA_SOURCE = status;
        window.dispatchEvent(new Event('lgstar:community'));
      } catch (_) { /* 忽略 */ }
    });
  status.count = CARDS.length;
  status.checkedAt = Date.now();
  try {
    window.LGSTAR_DATA_SOURCE = status;
  } catch (_) { /* 忽略 */ }
  return status;
}

/* 所有页面在渲染前 await backendReady，保证首屏就是最终数据 */
export const backendReady = bootstrap();

/* 手动重连（开发台/设置里可用） */
export async function reconnect() {
  return bootstrap();
}

/* 往服务器写卡片（需要 X-Admin-Token），失败返回 false 由调用方降级 */
export async function pushCard(card, token) {
  const res = await fetch(`${apiBase()}/cards`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Admin-Token': token || '' },
    body: JSON.stringify(card),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function health() {
  return request('/health');
}