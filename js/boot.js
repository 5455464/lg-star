/* ============================================
   STAR · 启动引导
   只注册 Service Worker（离线壳），不再预热任何模型
   ============================================ */

async function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  try {
    // 必须通过 http(s) 访问才能注册，file:// 下直接跳过
    if (location.protocol === 'file:') return;
    await navigator.serviceWorker.register(new URL('../sw.js', import.meta.url), { scope: './' });
  } catch (_) { /* 离线缓存不可用时静默降级 */ }
}

registerSW();
