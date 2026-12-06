/* Relay (Google Apps Script on the ship's maintenance Google account) + synchronisation.
   All data lives in that account's Drive. Devices are linked by an invitation link (device token);
   people sign in with their 4-digit PIN. No Google account is needed on the devices.
   Sync: changes are sent a few seconds after each save; other people's changes are fetched
   every 15 minutes, when the app is opened and when the network comes back. */
'use strict';

const PULL_EVERY = 15 * 60000;

const Relay = {
  /* The ship relay is the one in staff-config.json. An invitation link may carry another form of its address
     (editor test URL /dev, library URL…), which only the owner can open: then the configured one is used. */
  pick(u) {
    const c = (window.LCC_CONFIG && LCC_CONFIG.relayUrl) || '';
    if (!u) return c;
    if (c && !Settings.get('relayTest') && !/^https:\/\/script\.google\.com\/(a\/macros\/[^/]+|macros)\/s\/[\w-]+\/exec$/.test(u)) return c;
    return u;
  },
  url() { return this.pick(Settings.get('relayUrl')); },
  token() { return localStorage.getItem('lcc.m.token') || ''; },
  configured() { return !!(this.url() && this.token()); },
  demo() { return Settings.get('demo') === true; },
  async call(action, payload = {}, { timeout = 60000 } = {}) {
    if (!this.configured()) throw Object.assign(new Error('This device is not linked to the ship relay.'), { code: 'device' });
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeout);
    let r;
    try {
      r = await fetch(this.url(), { method: 'POST', redirect: 'follow', signal: ctl.signal, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ token: this.token(), action }, payload)) });
    } catch (e) {
      Sync.netDetail = (e.name === 'AbortError' ? 'timeout' : String(e.message || e)) + ' — ' + this.url().replace(/^https:\/\//, '').replace(/\/s\/([\w-]{6})[\w-]*([\w-]{4})\//, '/s/$1…$2/');
      throw Object.assign(new Error(e.name === 'AbortError' ? 'The relay did not answer in time.' : 'Relay unreachable (no network?).'), { network: true });
    } finally { clearTimeout(t); }
    let j;
    try { j = await r.json(); } catch (e) { throw new Error('Unexpected answer from the relay (HTTP ' + r.status + ').'); }
    if (!j.ok && !j.conflict) throw Object.assign(new Error(j.error || 'Relay error'), { code: j.code || '' });
    return j;
  },
  async putAtt(id, blob, name) {
    const b64 = (await blobToDataURL(blob)).split(',')[1];
    return (await this.call('putAtt', { id, name, mime: blob.type || 'application/octet-stream', b64 }, { timeout: 180000 })).fileId;
  },
  /* storage of the ship's Drive (relay 2.5.0) */
  async storage(auth) { return this.call('storage', { auth }, { timeout: 60000 }); },
  async delAtt(auth, fileIds) {
    let n = 0, permanent = false;
    for (let i = 0; i < fileIds.length; i += 200) { const r = await this.call('delAtt', { auth, fileIds: fileIds.slice(i, i + 200) }, { timeout: 300000 }); n += r.n; permanent = r.permanent; }
    return { n, permanent };
  },
  async getAtt(fileId) {
    const j = await this.call('getAtt', { fileId }, { timeout: 120000 });
    return dataURLToBlob('data:' + (j.mime || 'application/octet-stream') + ';base64,' + j.b64);
  },
  /* Invitation link: #/join?r=<relay url>&t=<device token> */
  async join(url, token) {
    const changed = (this.url() && this.url() !== url) || this.demo();
    if (changed) await Store.wipeLocal();
    Settings.set('relayUrl', this.pick(url));
    Settings.set('demo', false);
    localStorage.setItem('lcc.m.token', token);
  },
  async unlink() {
    localStorage.removeItem('lcc.m.token');
    Settings.set('relayUrl', '');
    Settings.set('demo', false);
    Settings.set('pv', {});
    await Store.wipeLocal();
  }
};

const Sync = {
  state: 'off', // off | ok | pending | syncing | offline | device | error
  lastError: '',
  timer: null,
  running: null,

  setState(s, err) {
    this.state = s; if (err !== undefined) this.lastError = err;
    if (typeof App !== 'undefined') App.renderSyncState();
  },
  computeIdle() {
    if (!Relay.configured()) return this.setState('off');
    if (!navigator.onLine) return this.setState('offline');
    if (this.state === 'device') return;
    this.setState(Store.dirty ? 'pending' : 'ok');
  },
  /* send soon (a few seconds after each save) */
  schedule(ms = 4000) {
    if (!Relay.configured()) { this.computeIdle(); return; }
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.run(false), ms);
    if (this.state !== 'syncing') this.computeIdle();
  },
  async run(interactive) {
    if (this.running) return this.running;
    if (!Relay.configured()) { if (interactive && !Relay.demo()) toast('This device is not linked to the ship relay.', 'err'); return; }
    if (!navigator.onLine) { this.setState('offline'); if (interactive) toast('Offline: changes stay on this device and will be sent when the network is back.'); return; }
    this.running = this._run(interactive).finally(() => { this.running = null; });
    return this.running;
  },
  content(d) { const o = {}; COLLECTIONS.forEach(c => o[c] = d[c]); return JSON.stringify(o); },
  async _run(interactive) {
    this.setState('syncing');
    try {
      await this.pushBlobs();
      const startJSON = JSON.stringify(Store.data);
      const start = JSON.parse(startJSON);
      const base = (await DB.get('base')) || {};
      let remote = await Relay.call('get');
      if (remote && remote.account) Settings.set('driveAccount', remote.account);
      let merged = null, rev = 0;
      for (let i = 0; i < 5; i++) {
        const rd = remote.data;
        if (rd && (rd.format || 2) > DATA_FORMAT) throw new Error('The data comes from a newer version of the app: please update (Settings › Check for updates).');
        merged = rd ? Merge.data(base, start, rd) : start;
        merged.format = DATA_FORMAT;
        if (rd && this.content(merged) === this.content(rd)) { merged = rd; rev = remote.rev; break; }
        const p = await Relay.call('put', { expectedRev: remote.rev, data: merged }, { timeout: 90000 });
        if (p.ok) { merged.rev = rev = p.rev; break; }
        remote = p; // someone saved in between: merge again with their version
        if (i === 4) throw new Error('Too many simultaneous changes — will retry shortly.');
      }
      await DB.set('base', merged);
      // changes made during the sync are merged on top
      let final = merged;
      if (JSON.stringify(Store.data) !== startJSON) final = Merge.data(start, Store.data, merged);
      Store.data = final;
      await DB.set('data', final);
      Store.dirty = this.content(final) !== this.content(merged);
      if (Store.migrate()) { Store.dirty = true; await DB.set('data', final); this.schedule(); }
      await DB.set('dirty', Store.dirty);
      Settings.set('lastSync', nowISO());
      Settings.set('lastRev', rev);
      this.lastPull = Date.now();
      Store.emit();
      this.setState(Store.dirty ? 'pending' : 'ok', '');
      if (Store.dirty) this.schedule(3000);
      if (interactive) toast('Synchronised (revision ' + rev + ')', 'ok');
      if (typeof App !== 'undefined') App.afterSync();
    } catch (e) {
      console.error(e);
      if (e.code === 'device') { this.setState('device', e.message); }
      else if (e.network) { this.setState('offline', ''); if (Store.dirty) this.schedule(60000); }
      else { this.setState('error', e.message); if (Store.dirty) this.schedule(120000); }
      if (interactive) toast('Sync: ' + e.message, 'err', 6000);
    }
  },
  /* photos taken on this device → relay (attachments folder) */
  async pushBlobs() {
    const keys = await DB.blobKeys();
    let changed = false;
    for (const id of keys) {
      const meta = Store.data.blobIndex[id];
      if (!meta || meta.fileId) continue;
      const blob = await DB.getBlob(id);
      if (!blob) continue;
      meta.fileId = await Relay.putAtt(id, blob, meta.name);
      meta.updatedAt = nowISO();
      changed = true;
    }
    if (changed) { await DB.set('data', Store.data); Store.dirty = true; }
  },
  start() {
    window.addEventListener('online', () => { this.computeIdle(); this.run(false); });
    window.addEventListener('offline', () => this.computeIdle());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && (Store.dirty || !this.lastPull || Date.now() - this.lastPull >= PULL_EVERY)) this.run(false);
    });
    // fetch the others' changes every 15 minutes
    setInterval(() => { if (Date.now() - (this.lastPull || 0) >= PULL_EVERY - 5000) this.run(false); }, 60000);
    this.computeIdle();
    if (Relay.configured()) this.run(false);
  }
};
