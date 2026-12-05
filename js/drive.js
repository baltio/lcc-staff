/* Passage LCC Staff v1 → LCC Maintenance v2.
   Ce fichier n'est chargé que par une ancienne page v1 restée en cache sur l'appareil.
   Il efface les anciens caches et l'ancien service worker, puis rouvre la même adresse
   (lien d'invitation compris) sur la version 2. Les données de l'appareil ne sont pas touchées. */
(function () {
  var KEY = 'lcc.v2reset';
  var last = Number(sessionStorage.getItem(KEY) || 0);
  if (Date.now() - last < 60000) return; // déjà tenté il y a moins d'une minute : pas de boucle
  sessionStorage.setItem(KEY, String(Date.now()));
  try {
    document.documentElement.innerHTML = '<body style="font-family:sans-serif;padding:2rem;background:#0b2545;color:#fff">' +
      '<h2>LCC Maintenance</h2><p>Mise à jour vers la version 2… / Updating to version 2…</p></body>';
  } catch (e) {}
  var jobs = [];
  if ('serviceWorker' in navigator) jobs.push(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }));
  if (window.caches) jobs.push(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }));
  Promise.all(jobs).catch(function () {}).then(function () {
    // nouvelle adresse (paramètre ?v2=) pour ne pas recevoir l'ancienne page depuis le cache du navigateur
    location.replace(location.pathname + '?v2=' + Date.now() + location.hash);
  });
  window.Drive = window.Drive || {};
})();
