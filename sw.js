// Warranty Keeper service worker: lets the app open without internet and shows phone reminders.
// Change VERSION whenever you upload a new index.html so phones pick up the update.
const VERSION = 'wk-v8';
const RUNTIME = 'wk-runtime';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('wk-v') && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// network first, saved copy when offline
function networkFirst(req, cacheKey, fallback) {
  return fetch(req)
    .then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(cacheKey || req, copy)); }
      return res;
    })
    .catch(() => caches.match(cacheKey || req, { ignoreSearch: true }).then(r => r || (fallback ? fallback() : caches.match('./index.html'))));
}
const emptyScript = () => new Response('', { headers: { 'Content-Type': 'application/javascript' } });

// saved copy first, refreshed in the background
function staleWhileRevalidate(req) {
  return caches.open(RUNTIME).then(async cache => {
    const hit = await cache.match(req);
    const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') cache.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  });
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (req.mode === 'navigate') {
    // only the app itself is saved as the offline page; other pages (like setup.html) keep their own copy
    const appPage = url.origin === self.location.origin && !/\.html$/.test(url.pathname) || /\/index\.html$/.test(url.pathname);
    event.respondWith(appPage ? networkFirst(req, './index.html') : networkFirst(req));
    return;
  }

  if (url.origin === self.location.origin) {
    // config.js and the setup page change when you edit them, so always try the network first
    if (/\/config\.js$/.test(url.pathname)) { event.respondWith(networkFirst(req, null, emptyScript)); return; }
    if (/\/setup\.html$/.test(url.pathname)) { event.respondWith(networkFirst(req)); return; }
    event.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    })));
    return;
  }

  // the font and the helper libraries (scanner, bill reader, online sync)
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com' || url.hostname === 'cdn.jsdelivr.net') {
    event.respondWith(staleWhileRevalidate(req));
  }
  // everything else (your Supabase project, Google sign-in and Drive) goes straight to the network
});

// phone reminders
self.addEventListener('push', event => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil(self.registration.showNotification(d.title || 'Warranty Keeper', {
    body: d.body || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    tag: d.tag || 'warranty-keeper',
    data: { url: d.url || './' },
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) {
      if (c.url.startsWith(self.registration.scope) && 'focus' in c) {
        return c.focus().then(w => (w && 'navigate' in w ? w.navigate(target) : w)).catch(() => null);
      }
    }
    return self.clients.openWindow(target);
  }));
});
