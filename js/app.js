/* App: navigation per profile, themes, sync state, sign-in, start-up */
'use strict';

const NAV = {
  manager: [['home', 'lighthouse', 'Dashboard'], ['jobs', 'clipboard', 'Jobs'], ['new', 'plus', 'New job'], ['plan', 'shipplan', 'Ship plan'], ['hzd', 'zerodef', 'HZD'], ['calendar', 'calendar', 'Due dates'], null, ['reports', 'printer', 'Work lists & reports'], ['stats', 'chart', 'Statistics'], ['cruises', 'ship', 'Cruises'], ['crew', 'crew', 'Crew & PINs'], ['devices', 'phone', 'Devices'], ['settings', 'gear', 'Settings']],
  service: [['home', 'lighthouse', 'Home'], ['new', 'plus', 'Report a problem'], ['jobs', 'clipboard', 'My reports'], ['plan', 'shipplan', 'Ship plan'], null, ['settings', 'gear', 'Settings']],
  technician: [['home', 'lighthouse', 'Home'], ['jobs', 'clipboard', 'My jobs'], ['plan', 'shipplan', 'Ship plan'], ['calendar', 'calendar', 'Due dates'], ['new', 'plus', 'Report a problem'], null, ['settings', 'gear', 'Settings']]
};
/* ---------- Install as an app (PC, Android, iPhone) ---------- */
const Install = {
  evt: null,
  standalone() { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; },
  ios() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); },
  android() { return /android/i.test(navigator.userAgent); },
  btn(cls = '') { return this.standalone() ? '' : `<button type="button" class="btn ${cls} js-install">📲 Install the app</button>`; },
  async run() {
    if (this.evt) {
      const e = this.evt;
      try { await e.prompt(); this.evt = null; await e.userChoice; return; } catch (x) { /* no prompt possible: show the steps */ }
    }
    const steps = this.ios()
      ? `<ol><li>Open this page in <b>Safari</b>.</li><li>Tap <b>Share</b> <span class="mono">⎋</span> (square with an arrow).</li><li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>
         <p class="small muted">On iPhone the installed app has its own storage: if it asks to link the device, paste the invitation link again (“Or paste the link here”).</p>`
      : this.android()
        ? `<ol><li>In <b>Chrome</b>, tap the menu <b>⋮</b>.</li><li>Choose <b>Install app</b> (or <b>Add to Home screen</b> › <b>Install</b>).</li></ol>`
        : `<ol><li>In <b>Chrome</b> or <b>Edge</b>, click the install icon at the right of the address bar <span class="mono">⊕</span>.</li><li>Or: Chrome menu <b>⋮</b> › <b>Cast, save and share</b> › <b>Install page as app</b> — Edge menu <b>···</b> › <b>Apps</b> › <b>Install this site as an app</b>.</li></ol>
           <p class="small muted">The app then opens in its own window, with a shortcut on the desktop and in the Start menu.</p>`;
    openModal({ title: 'Install LCC Maintenance', body: el(`<div>${steps}</div>`), actions: [{ label: 'OK', cls: 'primary' }] });
  }
};
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); Install.evt = e; });
window.addEventListener('appinstalled', () => { Install.evt = null; toast('LCC Maintenance is installed.', 'ok'); $$('.js-install').forEach(b => b.remove()); });
document.addEventListener('click', e => { if (e.target.closest('.js-install')) Install.run(); });

const BOTTOM = {
  manager: [['home', 'lighthouse', 'Home'], ['jobs', 'clipboard', 'Jobs'], 'fab', ['plan', 'shipplan', 'Plan'], ['reports', 'printer', 'Lists']],
  service: [['home', 'lighthouse', 'Home'], ['jobs', 'clipboard', 'Reports'], 'fab', ['plan', 'shipplan', 'Plan'], ['settings', 'gear', 'Settings']],
  technician: [['home', 'lighthouse', 'Home'], ['jobs', 'clipboard', 'My jobs'], 'fab', ['plan', 'shipplan', 'Plan'], ['calendar', 'calendar', 'Dates']]
};

const App = {
  filters: { q: '', v: [], cat: [], lvl: [], t: [], a: [], deck: [], cr: [], sort: 'prio', s: 'mine' },
  _pick: null,
  selected: null,
  prefill: null,
  cleanup: null,
  dirtyForm: false,

  setTitle(t) { $('#top-title').textContent = t; document.title = I18n.tr(t) + ' — ' + APP_NAME; },
  go(hash, replace) {
    if (replace) { history.replaceState(null, '', hash); this.render(); }
    else if (location.hash === hash) this.render();
    else location.hash = hash;
  },
  parse() {
    const h = location.hash.replace(/^#\/?/, '') || 'home';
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
    if (route === 'join') { this.join(params); return; }
    if (!Auth.user) { Lock.render(); return; }
    if (!this._notes) { this._notes = true; setTimeout(() => { if (Auth.user) Notes.showNew(); }, 900); }
    this.route = route;
    if (route !== 'new' && route !== 'edit') this.dirtyForm = false;
    window.scrollTo(0, 0);
    const v = $('#view');
    try {
      switch (route) {
        case 'home': Views.home(); break;
        case 'jobs': Views.jobs(hasQuery ? params : null); break;
        case 'job':
          if (matchMedia('(min-width:1100px)').matches && Store.job(id) && Store.visibleJobs().includes(Store.job(id))) { this.selected = id; Views.jobs(null, id); }
          else JobView.detail(id);
          break;
        case 'new': JobView.edit(null); break;
        case 'edit': JobView.edit(id); break;
        case 'plan': Views.plan(params); break;
        case 'hzd': if (Auth.isManager()) Hzd.page(); else Views.home(); break;
        case 'stats': if (Auth.isManager()) Stats.page(); else Views.home(); break;
        case 'calendar': Views.calendar(); break;
        case 'reports': Views.reports(); break;
        case 'cruises': Views.cruises(); break;
        case 'crew': Views.crew(); break;
        case 'devices': Views.devices(); break;
        case 'settings': Views.settings(); break;
        default: Views.home();
      }
    } catch (e) {
      console.error(e);
      v.innerHTML = `<div class="card"><h2>Display error</h2><p class="muted">${esc(e.message)}</p><a class="btn" href="#/home">Back</a></div>`;
    }
    this.renderNav();
    $('#drawer').hidden = true;
  },
  renderNav() {
    const prof = Auth.profile();
    if (!prof) return;
    document.documentElement.dataset.profile = prof;
    const r = this.route === 'job' || this.route === 'edit' ? 'jobs' : this.route;
    const late = (prof === 'manager' ? Store.jobs() : prof === 'technician' ? Store.myJobs() : Store.visibleJobs()).filter(j => Store.isLate(j)).length;
    const html = NAV[prof].filter(n => !n || !['crew', 'devices'].includes(n[0]) || Auth.canAdmin()).map(n => n ? `<a href="#/${n[0]}" class="${r === n[0] ? 'active' : ''}"><span class="ni">${ico(n[1])}</span>${n[2]}${n[0] === 'jobs' && late ? `<span class="badge late">${late}</span>` : ''}</a>` : '<div class="navsep"></div>').join('');
    const me = `<button class="me" id="me-%"><span>${avatarHTML(Auth.user)}</span><span class="grow"><b>${esc(uName(Auth.user))}</b><small>${esc(uSub(Auth.user))}</small></span><span title="Lock / switch user">${ico('lock')}</span></button>`;
    $('#sidenav').innerHTML = me.replace('%', 's') + `<div class="navlist">${html}</div>`;
    $('#drawernav').innerHTML = me.replace('%', 'd') + `<div class="navlist">${html}</div>`;
    ['#me-s', '#me-d'].forEach(s => $(s).onclick = () => this.switchUser());
    $('#bottomnav').innerHTML = BOTTOM[prof].map(n => n === 'fab' ? `<a href="#/new" class="fab" aria-label="New job"><span>${ico('plus')}</span></a>` : `<a href="#/${n[0]}" class="${r === n[0] ? 'active' : ''}"><span>${ico(n[1])}</span>${n[2]}</a>`).join('');
    $('#btn-me').innerHTML = avatarHTML(Auth.user, 'sm');
  },
  async switchUser() {
    if (this.dirtyForm && !(await confirmBox('Discard the form being filled in?', 'Discard', true))) return;
    this.dirtyForm = false;
    if (Store.dirty && navigator.onLine) Sync.run(false);
    Auth.lock();
  },

  /* ---------- Themes ---------- */
  applyTheme() {
    const t = Settings.get('theme', 'charcot');
    const root = document.documentElement;
    root.classList.remove('theme-charcot', 'theme-nuit', 'theme-passerelle');
    root.classList.add('theme-' + t);
    const bg = (Settings.get('bg', {}) || {})[t];
    if (bg) root.style.setProperty('--bg', bg); else root.style.removeProperty('--bg');
    const old = { 1.1: 1.65, 1.2: 1.8 }[Settings.get('fontScale', 1)];
    if (old) Settings.set('fontScale', old);
    root.style.fontSize = (16 * Settings.get('fontScale', 1)) + 'px';
    const meta = $('meta[name=theme-color]');
    if (meta) meta.content = t === 'charcot' ? '#0b2545' : '#000000';
  },
  setTheme(t) { Settings.set('theme', t); this.applyTheme(); toast({ charcot: 'Day theme', nuit: 'Night theme', passerelle: 'Bridge mode (red)' }[t]); },
  cycleTheme() {
    const order = ['charcot', 'nuit', 'passerelle'];
    this.setTheme(order[(order.indexOf(Settings.get('theme', 'charcot')) + 1) % order.length]);
    if (this.route === 'settings' || this.route === 'plan') this.render();
  },

  /* ---------- Sync state ---------- */
  syncLabel() {
    if (Relay.demo()) return 'Demo — data on this device only';
    return ({
      off: 'Device not linked',
      ok: 'Up to date',
      pending: 'Changes waiting to be sent',
      syncing: 'Synchronising…',
      offline: 'Offline — changes will be sent when the network is back',
      device: 'Device link revoked',
      error: 'Sync error'
    })[Sync.state] || '';
  },
  renderSyncState() {
    const s = Sync.state;
    $('#sync-dot').className = 'sync-dot ' + ({ ok: 'ok', pending: 'pending', syncing: 'pending', offline: 'offline', device: 'error', error: 'error' }[s] || '');
    $('#btn-sync').classList.toggle('spin', s === 'syncing');
    $('#btn-sync').title = this.syncLabel();
    const last = Settings.get('lastSync');
    $('#side-sync').innerHTML = `<div>${esc(this.syncLabel())}</div>${last ? `<div>Last sync: ${fmtDateTime(last)}</div>` : ''}<div style="margin-top:.4rem">${APP_NAME} v${APP_VERSION}</div>`;
    const b = $('#banner');
    if (this.updateReady) b.innerHTML = `<span>✨ A new version of ${APP_NAME} is available.</span><button class="btn sm primary" id="bn-upd">Update</button>`;
    else if (s === 'device') b.innerHTML = `<span>⛔ <span>${esc(Sync.lastError || 'This device is no longer authorised.')}</span> <span>Ask a manager for a new invitation link.</span></span>`;
    else if (s === 'error' && Sync.lastError) b.innerHTML = `<span>⚠ Sync: ${esc(Sync.lastError.slice(0, 160))}</span><button class="btn sm" id="bn-retry">Retry</button>`;
    else b.innerHTML = '';
    const r = $('#bn-retry'); if (r) r.onclick = () => Sync.run(true);
    const u = $('#bn-upd'); if (u) u.onclick = () => { this.updateReady.postMessage('skipWaiting'); };
    const st = $('#st-state'); if (st) st.textContent = this.syncLabel();
    if (!Auth.user && !$('#lock').hidden && !Store.users().length) Lock.render();
  },
  /* after each sync: refresh the screen, tell technicians about new jobs */
  afterSync() {
    Auth.refresh();
    if (!Auth.user) { if (!$('#lock').hidden) Lock.render(); return; }
    DriveSpace.auto();
    this.notifyNewJobs();
    if (!this.dirtyForm && !$('.modal-bg') && ['home', 'jobs', 'job', 'plan', 'hzd', 'calendar', 'crew', 'cruises'].includes(this.route)) this.render();
    else this.renderNav();
  },
  notifyNewJobs() {
    this.notifyPax();
    const u = Auth.user;
    if (!u || profileOf(u) === 'service') return;
    const key = 'lcc.m.seen.' + u.id;
    /* managers: new jobs of their trades, and every HZD / PAX job (overview: HZD / PAX only) */
    const mine = profileOf(u) === 'manager' ? Store.jobs().filter(j => Store.isActive(j) && (['hzd', 'pax'].includes(jobCat(j)) || (Store.scopeOf(u) && Store.inScope(j, u)))) : Store.myJobs().filter(j => Store.isActive(j));
    const known = localStorage.getItem(key);
    const seen = new Set(JSON.parse(known || '[]'));
    const fresh = known ? mine.filter(j => !seen.has(j.id) && j.createdBy !== u.id) : [];
    localStorage.setItem(key, JSON.stringify(mine.map(j => j.id).concat([...seen].filter(id => Store.job(id) && Store.isActive(Store.job(id)))).slice(-500)));
    fresh.forEach(j => this.notify((profileOf(u) === 'manager' ? (jobCat(j) ? '⚠ ' + PRIOS[jobCat(j)].label + ' job: ' : '🛠 New job: ') : '🛠 New job: ') + j.title, inChargeText(j) + ' · due ' + fmtDate(j.dueDate), j.id));
  },
  notifyPax() {
    const u = Auth.user;
    if (!u || !['reception', 'hotel_manager'].includes(u.func)) return;
    const key = 'lcc.m.paxseen.' + u.id;
    const L = Store.jobs().filter(j => Store.toInform(j));
    const known = localStorage.getItem(key);
    const seen = new Set(JSON.parse(known || '[]'));
    if (known) L.filter(j => !seen.has(j.id)).forEach(j => this.notify('🛎 ' + I18n.tr('Guest to inform') + ': ' + j.title, Store.paxText(j.pax) || j.num, j.id));
    localStorage.setItem(key, JSON.stringify(L.map(j => j.id).slice(-300)));
  },
  async notify(title, body, jobId) {
    toast(title, '', 6000);
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      const opts = { body, tag: jobId, icon: 'img/icon-192.png', badge: 'img/icon-96.png', data: { url: '#/job/' + jobId } };
      if (reg) reg.showNotification(title, opts); else new Notification(title, opts);
    } catch (e) { console.warn(e); }
  },

  /* ---------- Sign-in ---------- */
  showLock() {
    $('#modal-root').innerHTML = '';
    $('#view').innerHTML = '';
    Lock.render();
  },
  onLogin() {
    if (Auth.user.lang && Auth.user.lang !== I18n.lang) { I18n.set(Auth.user.lang); location.reload(); return; }
    if (profileOf(Auth.user) !== 'service' && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    const { route } = this.parse();
    if (route === 'join' || !route) location.hash = '#/home';
    this.render();
    this.notifyNewJobs();
    if (Store.dirty || Date.now() - (Sync.lastPull || 0) > 60000) Sync.run(false);
  },
  async join(p) {
    if (!p.r || !p.t || !/^https:\/\/script\.google(usercontent)?\.com\//.test(p.r) || !/^[a-f0-9]{40}$/.test(p.t)) {
      toast('Invalid invitation link.', 'err', 6000); history.replaceState(null, '', '#/home'); this.render(); return;
    }
    $('#lock').hidden = false;
    $('#lock').innerHTML = `${Lock.head()}<div class="lock-body"><div class="lock-card"><p>⟳ Linking this device…</p></div></div>`;
    Auth.user = null;
    await Relay.join(p.r, p.t);
    history.replaceState(null, '', '#/home');
    await Sync.run(false);
    if (Sync.state === 'device') toast(Sync.lastError, 'err', 8000);
    else if (Sync.state === 'ok') toast('Device linked ✔', 'ok');
    Lock.render();
  },

  /* ---------- Start ---------- */
  async start() {
    this.applyTheme();
    I18n.start(); startIconDecorator();
    try { const r = await fetch('staff-config.json', { cache: 'no-store' }); if (r.ok) window.LCC_CONFIG = await r.json(); } catch (e) {}
    await Store.load();
    // a demo made by an older version (other crew list): rebuild it
    if (Relay.demo() && Settings.get('demoVersion') !== Demo.VERSION) { await Store.wipeLocal(); localStorage.removeItem('lcc.m.session'); await Demo.create(); }
    Pack.load().catch(() => {});
    $('#btn-menu').innerHTML = ico('menu'); $('#btn-theme').innerHTML = ico('theme'); $('#btn-sync .ico').innerHTML = ico('sync');
    $('#btn-menu').onclick = () => { $('#drawer').hidden = false; };
    $('#drawer').onclick = e => { if (e.target.id === 'drawer' || e.target.closest('a')) $('#drawer').hidden = true; };
    $('#btn-theme').onclick = () => this.cycleTheme();
    $('#btn-me').onclick = () => this.switchUser();
    $('#btn-sync').onclick = () => Sync.run(true);
    window.addEventListener('hashchange', () => this.render());
    window.addEventListener('beforeunload', e => { if (this.dirtyForm) { e.preventDefault(); e.returnValue = ''; } });
    Store.on(() => { if (Auth.user) this.renderNav(); });
    Auth.restore();
    Auth.watch();
    this.render();
    Sync.start();
    this.registerSW();
  },
  async checkUpdate() {
    if (this.updateReady) { this.updateReady.postMessage('skipWaiting'); return; }
    if (!this.swReg || !navigator.onLine) { toast('No Internet connection: cannot check.', 'err'); return; }
    toast('Looking for an update…');
    try { await this.swReg.update(); } catch (e) {}
    const w = this.swReg.installing || this.swReg.waiting;
    if (!w) { toast(APP_NAME + ' is up to date (v' + APP_VERSION + ').', 'ok'); return; }
    if (w.state === 'installed') { this.updateReady = w; this.renderSyncState(); }
    toast('New version found: the “Update” banner will appear.', 'ok', 5000);
  },
  registerSW() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
      const watch = w => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) { this.updateReady = w; this.renderSyncState(); } });
      if (reg.waiting && navigator.serviceWorker.controller) { this.updateReady = reg.waiting; this.renderSyncState(); }
      reg.addEventListener('updatefound', () => watch(reg.installing));
      this.swReg = reg;
      setInterval(() => reg.update().catch(() => {}), 3600000);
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
  document.body.innerHTML = '<div style="padding:2rem;font-family:sans-serif"><h2>' + APP_NAME + ' cannot start</h2><p>' + esc(e.message) + '</p><p>Use an up-to-date Google Chrome and open the app from its web address.</p></div>';
}));
