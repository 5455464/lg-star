/* ============================================
   STAR · Service Worker（离线壳）
   只缓存本站同源静态资源，不拦截跨域请求。
   策略：HTML 网络优先回退缓存；静态资源缓存优先并后台更新。
   ============================================ */

<<<<<<< HEAD
const CACHE = 'lgstar-v8';
=======
const CACHE = 'lgstar-v8';
>>>>>>> 03bd5cc (3.1.0: custom colors, community detail images, admin edit)
const CORE = [
  './',
  './index.html',
  './browse.html',
  './detail.html',
  './network.html',
  './dev.html',
  './join.html',
  './intro.html',
  './css/style.css',
  './css/dev.css',
  './css/join.css',
  './css/intro.css',
  './js/main.js',
  './js/boot.js',
  './js/audio.js',
  './js/data.js',
  './js/backend.js',
  './js/safe.js',
  './js/supabase-config.js',
  './js/community.js',
  './js/join.js',
  './js/dock.js',
  './js/browse.js',
  './js/detail.js',
  './js/network.js',
  './js/cardmaker.js',
  './js/download.js',
  './js/devlog.js',
  './js/transport.js',
  './js/publicsignal.js',
  './js/localdb.js',
  './js/share.js',
  './js/inbox.js',
  './js/discovery.js',
  './js/devpanel.js',
  './js/api.js',
  './js/dev.js',
  './js/blankcard.js',
  './assets/logo.png',
  './assets/logo-mark.png',
  './assets/icon.png',
  './assets/logo-original.png',
  './assets/authors/laeye/avatar.jpg',
  './assets/authors/laeye/works/work1.jpg',
  './assets/authors/laeye/works/work2.jpg',
  './assets/authors/laeye/accounts/qq.jpg',
  './assets/authors/zhxhg/avatar.jpg',
  './assets/authors/zhxhg/works/featured.jpg',
  './assets/authors/zhxhg/accounts/wechat.jpg',
  './assets/authors/zhxhg/accounts/qq.jpg',
  './assets/authors/zhxhg/accounts/xhs.jpg',
  './assets/authors/zhxhg/accounts/bilibili.jpg',
  './assets/authors/zlwlj/avatar.jpg',
  './assets/authors/zlwlj/works/work1.jpg',
  './assets/authors/zlwlj/works/work2.jpg',
  './assets/authors/zlwlj/accounts/douyin.jpg',
  './assets/authors/zlwlj/accounts/bilibili.jpg',
  './assets/authors/zlwlj/accounts/kuaishou.jpg',
  './assets/authors/zlwlj/accounts/xhs.jpg',
  './assets/authors/sihuo/avatar.jpg',
  './assets/authors/sihuo/accounts/bilibili.jpg',
  './assets/authors/sihuo/accounts/xhs.jpg',
  './assets/authors/sihuo/works/work1.jpg',
  './assets/authors/sihuo/works/work2.jpg',
  './assets/authors/sihuo/works/work3.jpg',
  './assets/authors/sihuo/works/work4.jpg',
  './assets/authors/sihuo/works/work5.jpg',
  './assets/authors/sihuo/works/work6.jpg',
  './assets/authors/sihuo/works/work7.jpg',
  './assets/authors/sihuo/works/work8.jpg',
  './assets/authors/sihuo/works/work9.jpg',
  './assets/authors/sihuo/works/work10.jpg',
  './assets/authors/sihuo/works/work11.jpg',
  './assets/authors/sihuo/works/work12.jpg',
  './assets/authors/qingyue/avatar.jpg',
  './assets/authors/qingyue/accounts/xhs.jpg',
  './assets/authors/qingyue/works/work1.jpg',
  './assets/authors/ksylana/avatar.jpg',
  './assets/authors/ksylana/accounts/xhs.jpg',
  './assets/authors/ksylana/works/work1.jpg',
  './assets/authors/ksylana/works/work2.jpg',
  './assets/authors/ksylana/works/work3.jpg',
  './assets/authors/ksylana/works/work4.jpg',
  './assets/authors/ksylana/works/work5.jpg',
  './assets/authors/benchai/avatar.jpg',
  './assets/authors/benchai/accounts/xhs.jpg',
  './assets/authors/benchai/works/work1.jpg',
  './assets/authors/benchai/works/work2.jpg',
  './assets/authors/benchai/works/work3.jpg',
  './assets/authors/benchai/works/work4.jpg',
  './assets/authors/benchai/works/work5.jpg',
  './assets/authors/benchai/works/work6.jpg',
  './assets/authors/xingxuan/avatar.jpg',
  './assets/authors/xingxuan/accounts/xhs.jpg',
  './assets/authors/xingxuan/works/work1.jpg',
  './assets/authors/xingxuan/works/work2.jpg',
  './assets/authors/xingxuan/works/work3.jpg',
  './assets/authors/xingxuan/works/work4.jpg',
  './assets/authors/lonya/avatar.jpg',
  './assets/authors/lonya/works/work1.jpg',
  './assets/authors/lonya/works/work2.jpg',
  './assets/authors/lonya/works/work3.jpg',
  './assets/authors/lonya/works/work4.jpg',
  './assets/authors/lonya/works/work5.jpg',
  './assets/authors/quxian/avatar.jpg',
  './assets/authors/quxian/accounts/xhs.jpg',
  './assets/authors/quxian/accounts/xhs2.jpg',
  './assets/authors/quxian/accounts/bilibili.jpg',
  './assets/authors/quxian/works/work1.jpg',
  './assets/authors/quxian/works/work2.jpg',
  './assets/authors/quxian/works/work3.jpg',
  './assets/authors/quxian/works/work4.jpg',
  './assets/authors/toulan/avatar.jpg',
  './assets/authors/toulan/works/work1.jpg',
  './assets/authors/toulan/works/work2.jpg',
  './assets/authors/toulan/works/work3.jpg',
  './assets/authors/toulan/works/work4.jpg',
  './assets/authors/toulan/works/work5.jpg',
  './assets/authors/remm/avatar.jpg',
  './assets/authors/remm/accounts/qq.jpg',
  './assets/authors/remm/accounts/wechat.jpg',
  './assets/authors/remm/works/work1.jpg',
  './assets/authors/remm/works/work2.jpg',
  './assets/authors/remm/works/work3.jpg',
  './assets/authors/remm/works/work4.jpg'
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(CORE.map(async u => {
      try { await c.add(new Request(u, { cache: 'reload' })); } catch (_) {}
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // 跨域交给浏览器
  if (url.pathname.startsWith('/api/')) return; // 后端接口永远走网络，不进缓存

  // 页面：网络优先，离线回退
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const c = await caches.open(CACHE);
        c.put(req, fresh.clone());
        return fresh;
      } catch (_) {
        return (await caches.match(req)) || (await caches.match('./index.html'));
      }
    })());
    return;
  }

  // 静态资源：缓存优先 + 后台更新
  e.respondWith((async () => {
    const cached = await caches.match(req);
    const network = fetch(req).then(res => {
      if (res && res.status === 200) {
        const c = caches.open(CACHE).then(c => c.put(req, res.clone()));
      }
      return res;
    }).catch(() => cached);
    return cached || network;
  })());
});
