/* LCC Maintenance service worker: offline use + notifications. Change VERSION for each release. */
const VERSION = 'lcc-maint-2.17.0';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/util.js', 'js/icons.js', 'js/qr.js', 'js/scan.js', 'js/vendor/jsQR.js', 'js/problems.js', 'js/db.js', 'js/i18n.js', 'js/store.js', 'js/merge.js', 'js/relay.js', 'js/auth.js', 'js/plan.js', 'js/pack.js', 'js/annotate.js',
  'js/exporter.js', 'js/reports.js', 'js/xlsx.js', 'js/import-report.js', 'js/cruises.js', 'js/storage.js', 'js/hzd.js', 'js/stats.js', 'js/notes.js', 'js/theme-boot.js', 'js/views.js', 'js/views-job.js', 'js/views-admin.js', 'js/app.js',
  'img/icon-192.png', 'img/icon-512.png', 'img/icon-96.png', 'img/icon-maskable-512.png',
  'img/illus/banquise.webp', 'img/illus/aurore.webp', 'img/illus/passerelle.webp',
  'img/illus/tempete.webp', 'img/illus/fleurs-glace.webp', 'img/illus/passerelle-nuit.webp', 'img/illus/glacier.webp', 'img/illus/blizzard.webp',
  'img/logo/wordmark-blanc.png', 'img/logo/wordmark-bleu.png', 'img/logo/wordmark-bleu.jpg', 'img/logo/embleme-blanc.png', 'img/logo/monogramme-blanc.png', 'img/logo/tampon-blanc.png',
  'fonts/Barlow-400-latin.woff2', 'fonts/Barlow-600-latin.woff2', 'fonts/BarlowCondensed-600-latin.woff2', 'fonts/BarlowCondensed-700-latin.woff2'
];

self.addEventListener('install', e => {
  // cache: 'reload' — never take a file from the browser's HTTP cache (it may still hold the previous version)
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // relay: never cached
  if (url.pathname.endsWith('staff-config.json')) {
    e.respondWith(fetch(req).catch(() => caches.match(req)));
    return;
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => req.mode === 'navigate' ? caches.match('index.html') : Response.error()))
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || '#/home';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { c.postMessage({ url: target }); return c.focus(); }
    return self.clients.openWindow('./' + target);
  }));
});
