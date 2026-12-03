/* Google Drive (compte personnel) + synchronisation hors ligne.
   Dossier « LCC Staff » : lcc-staff-data.json + sous-dossier « pieces-jointes ».
   Autorisation drive.file : l'application ne voit que les fichiers qu'elle a créés. */
'use strict';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const DRIVE_FOLDER = 'LCC Staff';
const DATA_FILE = 'lcc-staff-data.json';

const Drive = {
  token: null, exp: 0, tokenClient: null, gisLoading: null,

  clientId() { return Settings.get('googleClientId') || (window.LCC_CONFIG && LCC_CONFIG.googleClientId) || ''; },
  configured() { return !!this.clientId(); },
  enabled() { return this.configured() && Settings.get('driveEnabled', false); },
  hasToken() {
    if (!this.token) {
      try { const t = JSON.parse(localStorage.getItem('lcc.token') || 'null'); if (t && t.exp > Date.now() + 60000) { this.token = t.token; this.exp = t.exp; } } catch (e) {}
    }
    return !!this.token && this.exp > Date.now() + 60000;
  },
  loadGis() {
    if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
    if (this.gisLoading) return this.gisLoading;
    this.gisLoading = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = () => res(); s.onerror = () => { this.gisLoading = null; rej(new Error('Chargement Google impossible (hors ligne ?)')); };
      document.head.appendChild(s);
    });
    return this.gisLoading;
  },
  expiresSoon(ms = 5 * 60000) { this.hasToken(); return !this.token || this.exp < Date.now() + ms; },
  /* interactive = true uniquement suite à un appui (Google ouvre une petite fenêtre).
     Si l'utilisateur a déjà autorisé l'application, la fenêtre s'ouvre et se referme seule.
     force : renouveler même si le jeton est encore valide (il expire bientôt).
     choose : proposer le choix du compte (changement de compte). */
  async ensureToken(interactive, { force = false, choose = false } = {}) {
    if (!force && !choose && this.hasToken()) return this.token;
    if (!interactive) { const e = new Error('auth'); e.auth = true; throw e; }
    await this.loadGis();
    return new Promise((res, rej) => {
      this.tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: this.clientId(), scope: DRIVE_SCOPE,
        login_hint: choose ? undefined : (Settings.get('googleEmail') || undefined),
        callback: r => {
          if (r.error) { rej(new Error(r.error_description || r.error)); return; }
          this.token = r.access_token;
          this.exp = Date.now() + (Number(r.expires_in) || 3600) * 1000;
          this.newToken = true;
          localStorage.setItem('lcc.token', JSON.stringify({ token: this.token, exp: this.exp }));
          res(this.token);
        },
        error_callback: e => rej(new Error(e.type === 'popup_closed' ? 'Fenêtre Google fermée' : e.type === 'popup_failed_to_open' ? 'Fenêtre Google bloquée : autorisez les pop-ups pour cette adresse' : (e.message || e.type || 'Connexion annulée')))
      });
      this.tokenClient.requestAccessToken({ prompt: choose ? 'select_account' : (Settings.get('driveAuthorized') ? '' : 'consent') });
    });
  },
  async whoami() {
    const r = await this.api('https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,photoLink)');
    return (await r.json()).user || {};
  },
  signOut({ revoke = false } = {}) {
    if (revoke && this.token && window.google && google.accounts) try { google.accounts.oauth2.revoke(this.token, () => {}); } catch (e) {}
    this.token = null; this.exp = 0;
    localStorage.removeItem('lcc.token');
    if (revoke) Settings.set('driveAuthorized', false);
  },
  async api(url, opts = {}) {
    const r = await fetch(url, Object.assign({}, opts, { headers: Object.assign({ Authorization: 'Bearer ' + this.token }, opts.headers || {}) }));
    if (r.status === 401) { this.token = null; localStorage.removeItem('lcc.token'); const e = new Error('auth'); e.auth = true; throw e; }
    if (!r.ok) { const t = await r.text(); throw new Error('Drive ' + r.status + ' : ' + t.slice(0, 200)); }
    return r;
  },
  async find(name, parent, folder) {
    let q = `name='${name.replace(/'/g, "\\'")}' and trashed=false`;
    if (parent) q += ` and '${parent}' in parents`;
    if (folder) q += ` and mimeType='application/vnd.google-apps.folder'`;
    const r = await this.api('https://www.googleapis.com/drive/v3/files?spaces=drive&fields=files(id,name,modifiedTime)&q=' + encodeURIComponent(q));
    const j = await r.json();
    return j.files && j.files[0] ? j.files[0].id : null;
  },
  async createFolder(name, parent) {
    const r = await this.api('https://www.googleapis.com/drive/v3/files?fields=id', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: parent ? [parent] : undefined })
    });
    return (await r.json()).id;
  },
  async folders() {
    let f = JSON.parse(localStorage.getItem('lcc.folders') || 'null');
    if (f && f.root && f.att) return f;
    const root = (await this.find(DRIVE_FOLDER, null, true)) || (await this.createFolder(DRIVE_FOLDER));
    const att = (await this.find('pieces-jointes', root, true)) || (await this.createFolder('pieces-jointes', root));
    f = { root, att };
    localStorage.setItem('lcc.folders', JSON.stringify(f));
    return f;
  },
  multipart(meta, blob) {
    const b = 'lccstaff' + Math.random().toString(36).slice(2);
    const body = new Blob([
      `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${blob.type || 'application/octet-stream'}\r\n\r\n`,
      blob, `\r\n--${b}--`]);
    return { body, type: 'multipart/related; boundary=' + b };
  },
  async uploadBlob(blob, name, parent) {
    const m = this.multipart({ name, parents: [parent] }, blob);
    const r = await this.api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': m.type }, body: m.body });
    return (await r.json()).id;
  },
  async downloadBlob(id) {
    const r = await this.api(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`);
    return await r.blob();
  },
  async readJSON(id) {
    const r = await this.api(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, { cache: 'no-store' });
    return await r.json();
  },
  async writeJSON(id, obj, parent, name = DATA_FILE) {
    const blob = new Blob([JSON.stringify(obj)], { type: 'application/json' });
    if (id) {
      await this.api(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: blob });
      return id;
    }
    return this.uploadBlob(blob, name, parent);
  }
};

const Sync = {
  state: 'off', // off | ok | pending | syncing | offline | auth | error
  lastError: '',
  timer: null,
  running: null,

  setState(s, err) {
    this.state = s; if (err !== undefined) this.lastError = err;
    if (window.App) App.renderSyncState();
  },
  computeIdle() {
    if (!Drive.enabled()) return this.setState('off');
    if (!navigator.onLine) return this.setState('offline');
    if (!Drive.hasToken()) return this.setState('auth');
    this.setState(Store.dirty ? 'pending' : 'ok');
  },
  schedule(ms = 4000) {
    if (!Drive.enabled()) { this.computeIdle(); return; }
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.run(false), ms);
    if (this.state !== 'syncing') this.computeIdle();
  },
  async run(interactive) {
    if (this.running) return this.running;
    if (!Drive.enabled()) { if (interactive) toast('Google Drive n\'est pas configuré : voir Paramètres.', 'err'); return; }
    if (!navigator.onLine) { this.setState('offline'); if (interactive) toast('Hors ligne : les données restent sur l\'appareil et seront envoyées au retour du réseau.'); return; }
    if (!interactive && $('.modal-bg')) { this.schedule(15000); return; } // pas pendant une saisie
    this.running = this._run(interactive).finally(() => { this.running = null; });
    return this.running;
  },
  async _run(interactive) {
    try {
      await Drive.ensureToken(interactive);
      Settings.set('driveAuthorized', true);
    } catch (e) {
      this.setState('auth', e.auth ? '' : e.message);
      if (interactive && !e.auth) toast('Connexion Google : ' + e.message, 'err');
      return;
    }
    this.setState('syncing');
    try {
      if (Drive.newToken || !Settings.get('dataOwner')) {
        if (!(await this.checkAccount())) return;
        Drive.newToken = false;
      }
      const folders = await Drive.folders();
      await this.syncPack(folders.root);
      // 1. envoyer les pièces jointes nouvelles
      await this.pushBlobs(folders.att);
      // 2. lire, fusionner, écrire
      const startJSON = JSON.stringify(Store.data);
      const start = JSON.parse(startJSON);
      let fileId = localStorage.getItem('lcc.dataFile');
      if (!fileId) fileId = await Drive.find(DATA_FILE, folders.root);
      let remote = null;
      if (fileId) {
        try { remote = await Drive.readJSON(fileId); }
        catch (e) { if (/404/.test(e.message)) { fileId = null; localStorage.removeItem('lcc.folders'); } else throw e; }
      }
      const base = await DB.get('base');
      // Sans base (premier échange de cet appareil) : fusion sans référence, la fiche la plus récente l'emporte
      let merged = remote ? Merge.data(base || {}, start, remote) : start;
      if (remote && (remote.format || 1) > DATA_FORMAT) throw new Error('Les données Drive viennent d\'une version plus récente de l\'application : mettez-la à jour.');
      const content = d => { const o = {}; COLLECTIONS.forEach(c => o[c] = d[c]); return JSON.stringify(o); };
      if (!remote || content(merged) !== content(remote)) {
        merged.rev = (remote ? remote.rev || 0 : 0) + 1;
        merged.writtenBy = Store.author();
        merged.writtenAt = nowISO();
        fileId = await Drive.writeJSON(fileId, merged, folders.root);
      } else merged = remote;
      localStorage.setItem('lcc.dataFile', fileId);
      await DB.set('base', merged);
      // 3. saisies faites pendant la synchro : on les refusionne
      let final = merged;
      if (JSON.stringify(Store.data) !== startJSON) final = Merge.data(start, Store.data, merged);
      Store.data = final;
      await DB.set('data', final);
      Store.dirty = JSON.stringify(final) !== JSON.stringify(merged);
      await DB.set('dirty', Store.dirty);
      Settings.set('lastSync', nowISO());
      Settings.set('lastRev', merged.rev);
      Store.emit();
      this.setState(Store.dirty ? 'pending' : 'ok', '');
      if (Store.dirty) this.schedule(3000);
      if (interactive) toast('Synchronisé avec Google Drive (révision ' + merged.rev + ')', 'ok');
    } catch (e) {
      console.error(e);
      if (e.auth) { this.setState('auth'); if (interactive) toast('Reconnectez-vous à Google.', 'err'); }
      else { this.setState('error', e.message); if (interactive) toast('Synchronisation : ' + e.message, 'err', 6000); }
    }
  },
  /* Un appareil = un compte. Si un autre compte se connecte, les données du précédent sont retirées
     de l'appareil (elles restent dans le Drive de leur propriétaire). */
  async checkAccount() {
    const u = await Drive.whoami();
    const email = (u.emailAddress || '').toLowerCase();
    const owner = Settings.get('dataOwner');
    if (owner && email && owner !== email) {
      this.setState('auth');
      const ok = await confirmBox(`Cet appareil contient les fiches de ${owner}. Pour utiliser le compte ${email}, elles seront retirées de cet appareil — elles restent dans le Google Drive de ${owner}.`, 'Utiliser ' + email, true);
      if (!ok) { Drive.signOut(); this.setState('auth', ''); return false; }
      await Store.wipeLocal();
      this.setState('syncing');
    }
    Settings.set('dataOwner', email);
    Settings.set('googleEmail', email);
    Settings.set('googleName', u.displayName || '');
    Settings.set('googlePhoto', u.photoLink || '');
    if (!Settings.get('userName') && u.displayName) Settings.set('userName', u.displayName);
    return true;
  },
  /* Fichier navire : copié dans le Drive de l'utilisateur, récupéré sur ses autres appareils */
  async syncPack(root) {
    if (Pack.available()) {
      if (Settings.get('packDriveId')) return;
      const id = await Drive.find(PACK_FILE, root);
      Settings.set('packDriveId', await Drive.writeJSON(id, Pack.data, root, PACK_FILE));
    } else {
      const id = await Drive.find(PACK_FILE, root);
      if (!id) return;
      const p = await Drive.readJSON(id);
      if (!Pack.valid(p)) return;
      await DB.set('pack', p);
      Pack.use(p);
      Settings.set('packDriveId', id);
      toast('Plan du navire récupéré depuis votre Google Drive', 'ok');
    }
  },
  async pushBlobs(parent) {
    const keys = await DB.blobKeys();
    let changed = false;
    for (const id of keys) {
      const meta = Store.data.blobIndex[id];
      if (!meta || meta.driveId) continue;
      const blob = await DB.getBlob(id);
      if (!blob) continue;
      meta.driveId = await Drive.uploadBlob(blob, id + '_' + safeFileName(meta.name), parent);
      meta.updatedAt = nowISO();
      changed = true;
    }
    if (changed) { await DB.set('data', Store.data); }
  },
  start() {
    this.bindAutoRenew();
    window.addEventListener('online', () => { this.computeIdle(); this.run(false); });
    window.addEventListener('offline', () => this.computeIdle());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.run(false); });
    setInterval(() => { if (document.visibilityState === 'visible' && Drive.enabled() && Drive.hasToken()) this.run(false); }, 60000);
    this.computeIdle();
    if (Drive.enabled()) {
      if (navigator.onLine) Drive.loadGis().catch(() => {}); // prêt pour un renouvellement instantané
      this.run(false);
    }
  },
  /* Renouvellement de la connexion au premier appui de l'utilisateur quand elle expire
     (Google exige un geste de l'utilisateur pour ouvrir sa fenêtre). */
  bindAutoRenew() {
    let last = 0;
    document.addEventListener('click', e => {
      if (!Drive.enabled() || !navigator.onLine || !Settings.get('driveAuthorized')) return;
      if (!Drive.expiresSoon()) return;
      if ($('.modal-bg') || e.target.closest('input,textarea,select,label,[data-add],.mic,#btn-sync,#bn-login')) return;
      if (Date.now() - last < 120000) return;
      last = Date.now();
      Drive.ensureToken(true, { force: true }).then(() => this.run(false)).catch(() => {});
    }, true);
  }
};
