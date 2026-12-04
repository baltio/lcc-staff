/* Service worker LCC Staff : fonctionnement hors ligne + notifications de rappel.
   Changer VERSION à chaque mise à jour de l'application. */
const VERSION = 'lcc-staff-1.5.1';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/util.js', 'js/db.js', 'js/store.js', 'js/merge.js', 'js/drive.js', 'js/plan.js', 'js/pack.js', 'js/annotate.js',
  'js/exporter.js', 'js/reports.js', 'js/views.js', 'js/views-fiche.js', 'js/views-more.js', 'js/app.js',
  'img/icon-192.png', 'img/icon-512.png', 'img/icon-96.png',
  'img/illus/banquise.webp', 'img/illus/aurore.webp', 'img/illus/passerelle.webp',
  'img/logo/wordmark-blanc.png', 'img/logo/wordmark-bleu.png', 'img/logo/wordmark-bleu.jpg', 'img/logo/embleme-blanc.png', 'img/logo/monogramme-blanc.png', 'img/logo/tampon-blanc.png',
  'fonts/Barlow-400-latin.woff2', 'fonts/Barlow-600-latin.woff2', 'fonts/BarlowCondensed-600-latin.woff2', 'fonts/BarlowCondensed-700-latin.woff2'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // Google : jamais en cache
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
  const target = (e.notification.data && e.notification.data.url) || '#/accueil';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { c.postMessage({ url: target }); return c.focus(); }
    return self.clients.openWindow('./' + target);
  }));
});
