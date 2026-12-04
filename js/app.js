/* Application : navigation, thèmes, état de synchro, démarrage */
'use strict';

const NAV = [
  ['accueil', '⌂', 'Tableau de bord'],
  ['fiches', '☰', 'Fiches'],
  ['nouvelle', '＋', 'Nouvelle fiche'],
  ['plan', '⌖', 'Plan du navire'],
  ['calendrier', '▦', 'Agenda'],
  null,
  ['documents', '📎', 'Documents'],
  ['rapports', '📊', 'Rapport hebdo'],
  ['releve', '🔁', 'Relève'],
  ['historique', '🕘', 'Historique'],
  ['contacts', '👥', 'Contacts'],
  ['parametres', '⚙', 'Paramètres']
];

const App = {
  filters: { q: '', vue: 'actives', prio: '', resp: '', deck: '', type: '', sort: 'prio' },
  selected: null,
  prefill: null,
  cleanup: null,
  dirtyForm: false,

  setTitle(t) { $('#top-title').textContent = t; document.title = t + ' — LCC Staff'; },
  go(hash, replace) {
    if (replace) { history.replaceState(null, '', hash); this.render(); }
    else if (location.hash === hash) this.render();
    else location.hash = hash;
  },
  parse() {
    const h = location.hash.replace(/^#\/?/, '') || 'accueil';
    const [path, qs] = h.split('?');
    const parts = path.split('/');
    const params = {};
    new URLSearchParams(qs || '').forEach((v, k) => params[k] = v);
    return { route: parts[0], id: parts[1], params, hasQuery: !!qs };
  },
  render() {
    if (this.cleanup) { try { this.cleanup(); } catch (e) {} this.cleanup = null; }
    if (Speech.active) Speech.active.rec.stop();
    const { route, id, params, hasQuery } = this.parse();
    this.route = route;
    if (route !== 'nouvelle' && route !== 'edit') this.dirtyForm = false;
    const v = $('#view');
    v.scrollTop = 0; window.scrollTo(0, 0);
    try {
      switch (route) {
        case 'accueil': Views.home(); break;
        case 'fiches': Views.fiches(hasQuery ? params : null); break;
        case 'fiche':
          if (matchMedia('(min-width:1100px)').matches && Store.fiche(id) && !Store.fiche(id).deleted) { this.selected = id; Views.fiches(null, id); }
          else FicheView.detail(id);
          break;
        case 'nouvelle': FicheView.edit(null); break;
        case 'edit': FicheView.edit(id); break;
        case 'plan': Views.plan(params); break;
        case 'calendrier': Views.calendar(); break;
        case 'documents': Views.documents(); break;
        case 'rapports': Views.reports(); break;
        case 'releve': Views.releve(); break;
        case 'historique': Views.history(); break;
        case 'contacts': Views.contacts(); break;
        case 'parametres': Views.settings(); break;
        default: Views.home();
      }
    } catch (e) {
      console.error(e);
      v.innerHTML = `<div class="card"><h2>Erreur d'affichage</h2><p class="muted">${esc(e.message)}</p><a class="btn" href="#/accueil">Retour</a></div>`;
    }
    this.renderNav();
    $('#drawer').hidden = true;
  },
  renderNav() {
    const late = Store.fiches().filter(f => Store.isLate(f)).length;
    const due = Reminders.due().length;
    const r = this.route === 'fiche' || this.route === 'edit' ? 'fiches' : this.route;
    const html = NAV.map(n => n ? `<a href="#/${n[0]}" class="${r === n[0] ? 'active' : ''}"><span class="ni">${n[1]}</span>${n[2]}${n[0] === 'fiches' && late ? `<span class="badge late">${late}</span>` : ''}${n[0] === 'accueil' && due ? `<span class="badge soon">⏰ ${due}</span>` : ''}</a>` : '<div class="navsep"></div>').join('');
    $('#sidenav').innerHTML = `<div class="navlist">${html}</div>`;
    $('#drawernav').innerHTML = `<div class="navlist">${html}</div>`;
    $$('#bottomnav a[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === r));
  },
  refreshBadges() { this.renderNav(); },

  /* ---------- Thèmes ---------- */
  applyTheme() {
    const t = Settings.get('theme', 'charcot');
    const root = document.documentElement;
    root.className = 'theme-' + t;
    const bg = (Settings.get('bg', {}) || {})[t];
    if (bg) root.style.setProperty('--bg', bg); else root.style.removeProperty('--bg');
    // anciennes valeurs (avant 1.5.0) : Grande 1.1 / Très grande 1.2 → +50 %
    const old = { 1.1: 1.65, 1.2: 1.8 }[Settings.get('fontScale', 1)];
    if (old) Settings.set('fontScale', old);
    root.style.fontSize = (16 * Settings.get('fontScale', 1)) + 'px';
    const meta = $('meta[name=theme-color]');
    if (meta) meta.content = t === 'charcot' ? '#0b2545' : '#000000';
  },
  setTheme(t) { Settings.set('theme', t); this.applyTheme(); toast({ charcot: 'Thème jour', nuit: 'Thème nuit', passerelle: 'Mode passerelle (rouge)' }[t]); },
  cycleTheme() {
    const order = ['charcot', 'nuit', 'passerelle'];
    const t = Settings.get('theme', 'charcot');
    this.setTheme(order[(order.indexOf(t) + 1) % order.length]);
    if (this.route === 'parametres' || this.route === 'plan') this.render();
  },

  /* ---------- Synchro ---------- */
  syncLabel() {
    return ({
      off: 'Non connecté — données sur cet appareil uniquement',
      ok: 'Synchronisé avec Google Drive',
      pending: 'Modifications en attente d\'envoi',
      syncing: 'Synchronisation…',
      offline: 'Hors ligne — envoi au retour du réseau',
      auth: 'Reconnexion Google nécessaire',
      error: 'Erreur de synchronisation'
    })[Sync.state] || '';
  },
  renderSyncState() {
    const s = Sync.state;
    const dot = $('#sync-dot');
    dot.className = 'sync-dot ' + ({ ok: 'ok', pending: 'pending', syncing: 'pending', offline: 'offline', auth: 'error', error: 'error' }[s] || '');
    $('#btn-sync').classList.toggle('spin', s === 'syncing');
    $('#btn-sync').title = this.syncLabel();
    const last = Settings.get('lastSync');
    const em = Drive.enabled() && Settings.get('googleEmail');
    $('#side-sync').innerHTML = `${em ? `<div style="color:var(--side-text)">👤 ${esc(Settings.get('googleName') || em)}<br><span class="small">${esc(em)}</span></div>` : ''}<div>${esc(this.syncLabel())}</div>${last ? `<div>Dernière synchro : ${fmtDateTime(last)}</div>` : ''}<div style="margin-top:.4rem">v${APP_VERSION}</div>`;
    const b = $('#banner');
    if (this.updateReady) b.innerHTML = `<span>✨ Nouvelle version de LCC Staff disponible.</span><button class="btn sm primary" id="bn-upd">Mettre à jour</button>`;
    else if (s === 'auth') b.innerHTML = Settings.get('driveAuthorized') ? `<span>🔑 Connexion Google à renouveler (Google la limite à une heure). Vos saisies restent sur l'appareil.</span><button class="btn sm primary" id="bn-login">Reconnecter</button>` : `<span>🔑 Connectez-vous à Google pour sauvegarder vos fiches dans votre Drive.</span><button class="btn sm primary" id="bn-login">Se connecter avec Google</button>`;
    else if (s === 'error' && Sync.lastError) b.innerHTML = `<span>⚠ Synchronisation : ${esc(Sync.lastError.slice(0, 160))}</span><button class="btn sm" id="bn-retry">Réessayer</button>`;
    else b.innerHTML = '';
    const l = $('#bn-login'); if (l) l.onclick = () => this.login();
    const r = $('#bn-retry'); if (r) r.onclick = () => Sync.run(true);
    const u = $('#bn-upd'); if (u) u.onclick = () => { this.updateReady.postMessage('skipWaiting'); };
    const st = $('#st-state'); if (st) st.textContent = this.syncLabel();
  },

  /* ---------- Démarrage ---------- */
  async start() {
    this.applyTheme();
    try { const r = await fetch('staff-config.json', { cache: 'no-store' }); if (r.ok) window.LCC_CONFIG = await r.json(); } catch (e) {}
    await Store.load();
    await Pack.load();
    $('#btn-menu').onclick = () => { $('#drawer').hidden = false; };
    $('#drawer').onclick = e => { if (e.target.id === 'drawer' || e.target.closest('a')) $('#drawer').hidden = true; };
    $('#btn-theme').onclick = () => this.cycleTheme();
    $('#btn-sync').onclick = () => {
      if (!Drive.enabled()) { this.login(); return; }
      Sync.run(true);
    };
    window.addEventListener('hashchange', () => this.render());
    window.addEventListener('beforeunload', e => { if (this.dirtyForm) { e.preventDefault(); e.returnValue = ''; } });
    Store.on(() => this.renderNav());
    // rafraîchir l'écran quand des données arrivent de la synchro (sauf pendant une saisie)
    const origRun = Sync._run.bind(Sync);
    Sync._run = async (i) => {
      const before = JSON.stringify(Store.data);
      await origRun(i);
      if (JSON.stringify(Store.data) !== before && !this.dirtyForm && !$('.modal-bg') && ['accueil', 'fiches', 'fiche', 'plan', 'calendrier', 'historique', 'documents'].includes(this.route)) this.render();
    };
    this.render();
    Reminders.start();
    Sync.start();
    this.registerSW();
    if (!Settings.get('welcomed')) this.welcome();
  },
  /* Connexion Google en un appui : autorisation Drive, compte, première synchro */
  async login({ choose = false } = {}) {
    if (!Drive.configured()) { toast("Cette installation n'est pas configurée pour Google (fichier staff-config.json).", 'err', 6000); return false; }
    if (!navigator.onLine) { toast('Une connexion Internet est nécessaire pour se connecter à Google.', 'err'); return false; }
    try { await Drive.ensureToken(true, { choose }); }
    catch (e) { toast(e.message, 'err', 6000); Sync.computeIdle(); return false; }
    Settings.set('driveEnabled', true);
    await Sync.run(true);
    this.renderSyncState(); this.render();
    return Sync.state === 'ok' || Sync.state === 'pending';
  },
  async logout() {
    if (!(await confirmBox("Se déconnecter de Google ? Vos fiches restent sur cet appareil et dans votre Drive ; elles ne seront plus synchronisées jusqu'à la prochaine connexion.", 'Se déconnecter'))) return;
    Drive.signOut({ revoke: true });
    Settings.set('driveEnabled', false);
    Sync.computeIdle(); this.render();
  },
  welcome() {
    const body = el(`<div>
      <div class="photo-banner welcome-img" role="img" aria-label="Le Commandant Charcot dans la banquise"><img src="img/logo/tampon-blanc.png" alt=""></div>
      <p>Suivi des problèmes, défauts et améliorations repérés pendant les rondes du <b>Commandant Charcot</b>.</p>
      <div class="card" style="text-align:center;background:var(--surface-2)">
        <p style="margin-top:0"><b>Vos fiches dans votre Google Drive</b><br><span class="small muted">Sauvegarde automatique et accès depuis votre téléphone et votre PC. L'application ne voit que les fichiers qu'elle crée.</span></p>
        <button class="btn primary" id="wl-g" style="font-size:1.05rem">
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
          Se connecter avec Google</button>
      </div>
      <ul class="small"><li><b>＋</b> pour créer une fiche pendant la ronde : photo, dictée vocale, plan, priorité, échéance.</li>
        <li>Fonctionne <b>hors ligne</b> : envoi automatique au retour du réseau.</li>
        <li>Installez l'application : menu Chrome ⋮ › <i>Installer</i> / <i>Ajouter à l'écran d'accueil</i>.</li></ul>
    </div>`);
    const m = openModal({ title: 'Bienvenue dans LCC Staff', body, actions: [
      { label: 'Voir des exemples', onClick: () => { Settings.set('welcomed', true); Demo.create(); this.render(); } },
      { label: 'Utiliser sans compte', onClick: () => { Settings.set('welcomed', true); } }] });
    $('#wl-g', body).onclick = async () => { Settings.set('welcomed', true); m.close(); await this.login(); };
  },
  /* Recherche manuelle (Paramètres › À propos) */
  async checkUpdate() {
    if (this.updateReady) { this.updateReady.postMessage('skipWaiting'); return; }
    if (!this.swReg || !navigator.onLine) { toast('Pas de connexion Internet : impossible de vérifier.', 'err'); return; }
    toast('Recherche d\'une mise à jour…');
    try { await this.swReg.update(); } catch (e) {}
    const w = this.swReg.installing || this.swReg.waiting;
    if (!w) { toast('LCC Staff est à jour (v' + APP_VERSION + ').', 'ok'); return; }
    if (w.state === 'installed') { this.updateReady = w; this.renderSyncState(); }
    toast('Nouvelle version trouvée : le bandeau « Mettre à jour » va apparaître.', 'ok', 5000);
  },
  registerSW() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    navigator.serviceWorker.register('sw.js').then(reg => {
      const watch = w => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) { this.updateReady = w; this.renderSyncState(); } });
      if (reg.waiting && navigator.serviceWorker.controller) { this.updateReady = reg.waiting; this.renderSyncState(); }
      reg.addEventListener('updatefound', () => watch(reg.installing));
      this.swReg = reg;
      setInterval(() => reg.update().catch(() => {}), 3600000);
      // téléphone : l'application reste souvent ouverte en arrière-plan → vérifier à chaque retour
      let lastCheck = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine && Date.now() - lastCheck > 60000) { lastCheck = Date.now(); reg.update().catch(() => {}); }
      });
    }).catch(e => console.warn('SW', e));
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded && this.updateReady) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.url) location.hash = e.data.url; });
  }
};

window.addEventListener('DOMContentLoaded', () => App.start().catch(e => {
  console.error(e);
  document.body.innerHTML = '<div style="padding:2rem;font-family:sans-serif"><h2>LCC Staff ne peut pas démarrer</h2><p>' + esc(e.message) + '</p><p>Utilisez Google Chrome à jour, et ouvrez l\'application via son adresse (pas en double-cliquant sur le fichier).</p></div>';
}));
