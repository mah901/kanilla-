// Kanilla service worker
// ملفات التطبيق: من الإنترنت أولاً (لتوصل التحديثات)، ومن النسخة المحفوظة إذا ما في إنترنت
// مكتبة Firebase: من النسخة المحفوظة أولاً (رقم إصدارها ثابت)، حتى يفتح التطبيق بدون إنترنت
const CACHE = 'kanilla-v4.11';
const LIB = 'kanilla-lib-10.12.2';
const FONTS = 'kanilla-fonts-1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'logo.png', 'icon-192.png', 'icon-512.png'];
const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
const LIBS = ['firebase-app-compat.js', 'firebase-auth-compat.js', 'firebase-firestore-compat.js', 'firebase-app-check-compat.js'].map(f => FB + f);

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(FILES);
    const l = await caches.open(LIB);
    await Promise.all(LIBS.map(async u => {
      if (await l.match(u)) return;
      try { await l.put(u, await fetch(u, { mode: 'no-cors' })); } catch (err) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== LIB && k !== FONTS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (req.url.startsWith(FB)) {
    e.respondWith(
      caches.open(LIB).then(async l => {
        const hit = await l.match(req.url);
        if (hit) return hit;
        const res = await fetch(req);
        l.put(req.url, res.clone());
        return res;
      })
    );
    return;
  }

  // خط Readex Pro من Google: من النسخة المحفوظة أولاً حتى يشتغل بدون إنترنت
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(FONTS).then(async c => {
        const hit = await c.match(req);
        if (hit) return hit;
        try { const res = await fetch(req); c.put(req, res.clone()); return res; }
        catch (err) { return new Response('', { status: 200, headers: { 'Content-Type': 'text/css' } }); }
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-store' })
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
