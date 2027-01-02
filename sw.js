/* JSA宇宙 PWA service worker v2 (2026-12-18)
   页面/manifest 网络优先（有网必最新、无网用缓存）；同源静态资源 stale-while-revalidate；
   音视频与 Range 请求直接放行，避免 iOS 无声/播不了（沿用旧站 v3 教训）。 */
const CACHE = 'jsa-universe-v4';
const PRECACHE = ['./', 'manifest.webmanifest', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/icon-maskable-512.png', 'assets/apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(PRECACHE.map(u => c.add(u))))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('jsa-universe-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.headers.has('range')) return;
  if (/\.(mp4|mp3|m4a|mov|webm|ogg|wav)(\?|$)/i.test(req.url)) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const isData = url.pathname.endsWith('/schedule-data.json');
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('.webmanifest') || url.pathname.endsWith('/sw.js');
  if (isPage || isData) {
    e.respondWith(
      fetch(req).then(res => {
        if (res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.open(CACHE).then(c => c.match(req)).then(r => r || (isData ? new Response('{"error":"offline"}', {status: 503, headers: {'Content-Type': 'application/json'}}) : caches.open(CACHE).then(c => c.match('./')))))
    );
  } else {
    e.respondWith(
      caches.open(CACHE).then(c => c.match(req)).then(cached => {
        const network = fetch(req).then(res => {
          if (res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy));
          }
          return res;
        }).catch(() => cached);
        return cached || network;
      })
    );
  }
});
