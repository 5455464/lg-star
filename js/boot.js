/* ============================================
   STAR · 启动引导
   只注册 Service Worker（离线壳），不再预热任何模型
   ============================================ */

async function registerSW() {
  // APK 内置页面走本地资源拦截，Service Worker 只会增加一层缓存开销。
  // 同时去掉老版本可能注册过的 SW，避免升级后仍读旧壳。
  if (location.hostname === 'appassets.androidplatform.net') {
    document.documentElement.classList.add('in-app');
    if ('serviceWorker' in navigator) {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        regs.forEach(r => r.unregister());
      } catch (_) {}
    }
    return;
  }
  if (!('serviceWorker' in navigator)) return;
  try {
    // 必须通过 http(s) 访问才能注册，file:// 下直接跳过
    if (location.protocol === 'file:') return;
    await navigator.serviceWorker.register(new URL('../sw.js', import.meta.url), { scope: './' });
  } catch (_) { /* 离线缓存不可用时静默降级 */ }
}

registerSW();
