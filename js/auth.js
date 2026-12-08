/* Sign-in: profile tiles + 4-digit PIN, auto-lock, device link (invitation) */
'use strict';

async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
}

function avatarHTML(u, cls = '') {
  if (!u) return `<span class="avatar ${cls}">👤</span>`;
  const p = profileOf(u);
  if (u.photo) return `<span class="avatar ${cls} pf-${p}"><img src="${esc(u.photo)}" alt=""></span>`;
  return `<span class="avatar ${cls} pf-${p}">${u.icon ? userIconHTML(u.icon) : funcIcon(u.func)}</span>`;
}

const Auth = {
  user: null,
  pin: null,          // kept in memory only, for manager actions on the relay
  lastAct: Date.now(),
  fails: 0, waitUntil: 0,

  profile() { return profileOf(this.user); },
  isManager() { return this.profile() === 'manager'; },
  /* profiles, PINs and devices: Staff Captain, Chief Engineer, Admin */
  canAdmin() { return this.isManager() && ADMIN_FUNCS.includes(this.user.func); },
  lockMinutes() { return Settings.get('autoLock', 15); }, // 0 = never

  /* session kept across a reload, until the auto-lock delay */
  restore() {
    try {
      const s = JSON.parse(localStorage.getItem('lcc.m.session') || 'null');
      const u = s && Store.user(s.uid);
      const ms = this.lockMinutes() * 60000;
      if (u && u.active !== false && (!ms || Date.now() - s.at < ms)) { this.user = u; this.lastAct = s.at; return true; }
    } catch (e) {}
    return false;
  },
  touch() {
    this.lastAct = Date.now();
    if (this.user) localStorage.setItem('lcc.m.session', JSON.stringify({ uid: this.user.id, at: this.lastAct }));
  },
  watch() {
    let t = 0;
    const act = () => { if (Date.now() - t > 15000) { t = Date.now(); this.touch(); } else this.lastAct = Date.now(); };
    ['pointerdown', 'keydown'].forEach(e => document.addEventListener(e, act, { passive: true }));
    setInterval(() => {
      const ms = this.lockMinutes() * 60000;
      if (this.user && ms && Date.now() - this.lastAct > ms && !App.dirtyForm) this.lock();
    }, 20000);
  },
  /* the signed-in user's record may change with a sync (photo, function, deactivated) */
  refresh() {
    if (!this.user) return;
    const u = Store.user(this.user.id);
    if (!u || u.active === false) { this.lock(); toast('Your profile has been deactivated by a manager.', 'err'); return; }
    this.user = u;
  },
  lock() {
    this.user = null; this.pin = null;
    localStorage.removeItem('lcc.m.session');
    App.showLock();
  },

  /* local PIN check (offline): verifier stored after a successful sign-in on this device */
  async verifyLocal(uid, pin) {
    const v = (Settings.get('pv', {}) || {})[uid];
    if (!v) return null;
    return (await sha256(v.s + ':' + uid + ':' + pin)) === v.h;
  },
  async storeVerifier(uid, pin) {
    const pv = Settings.get('pv', {}) || {};
    const s = Math.random().toString(36).slice(2) + Date.now().toString(36);
    pv[uid] = { s, h: await sha256(s + ':' + uid + ':' + pin) };
    Settings.set('pv', pv);
  },
  async login(uid, pin) {
    if (Date.now() < this.waitUntil) return { error: 'Too many wrong PINs on this device. Wait ' + Math.ceil((this.waitUntil - Date.now()) / 1000) + ' s.' };
    // PIN already checked on this device: sign in at once (works offline), the relay confirms it in the background
    if (await this.verifyLocal(uid, pin) === true) {
      if (Relay.configured() && navigator.onLine) this.recheck(uid, pin);
      return this.enter(uid, pin);
    }
    if (Relay.configured() && navigator.onLine) {
      try {
        await Relay.call('login', { uid, pin }, { timeout: 25000 });
        await this.storeVerifier(uid, pin);
        return this.enter(uid, pin);
      } catch (e) {
        if (!e.network) { this.fail(); return { error: e.message, code: e.code }; }
      }
    }
    const ok = await this.verifyLocal(uid, pin);
    if (ok === true) return this.enter(uid, pin);
    if (ok === false) { this.fail(); return { error: 'Wrong PIN.' }; }
    return { error: Relay.demo() ? 'No PIN for this profile.' : 'First sign-in on this device: the network is needed once.' };
  },
  /* background check after a quick local sign-in: if a manager changed or reset the PIN meanwhile, sign out */
  async recheck(uid, pin) {
    try { await Relay.call('login', { uid, pin }, { timeout: 30000 }); }
    catch (e) {
      if (e.network || !['pin', 'locked', 'nopin'].includes(e.code)) return;
      const pv = Settings.get('pv', {}) || {}; delete pv[uid]; Settings.set('pv', pv);
      if (this.user && this.user.id === uid) { this.lock(); toast(I18n.tr('Your PIN has changed: sign in again with the new PIN.'), 'err', 8000); }
    }
  },
  fail() { this.fails++; if (this.fails % 5 === 0) this.waitUntil = Date.now() + 30000; },
  enter(uid, pin) {
    this.fails = 0;
    this.user = Store.user(uid); this.pin = pin;
    localStorage.setItem('lcc.m.last', uid);
    this.touch();
    return { ok: true };
  },
  /* manager credentials for relay administration (asks the PIN again after a reload) */
  async adminAuth() {
    if (!this.pin) {
      const p = await pinPrompt('Confirm with your PIN');
      if (!p) return null;
      this.pin = p;
    }
    return { uid: this.user.id, pin: this.pin };
  },
  async setPin(uid, pin) {
    if (Relay.demo()) { await this.storeVerifier(uid, pin); return true; }
    const auth = uid === this.user.id ? { uid, pin: this.pin || await pinPrompt('Your current PIN') } : await this.adminAuth();
    if (!auth || !auth.pin) return false;
    try {
      await Relay.call('setPin', { uid, pin, auth });
    } catch (e) {
      if (e.code === 'auth') this.pin = null;
      toast(e.network ? 'A network connection is needed to set a PIN.' : e.message, 'err', 6000);
      return false;
    }
    if (uid === this.user.id) { this.pin = pin; await this.storeVerifier(uid, pin); }
    else { const pv = Settings.get('pv', {}) || {}; delete pv[uid]; Settings.set('pv', pv); }
    return true;
  }
};

/* ---------- PIN pad ---------- */
function pinPadHTML() {
  return `<div class="pin-dots"><i></i><i></i><i></i><i></i></div>
    <div class="pin-msg" aria-live="polite"></div>
    <div class="pinpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-k="${n}">${n}</button>`).join('')}<button type="button" data-k="back" aria-label="Delete">⌫</button><button type="button" data-k="0">0</button><button type="button" data-k="cancel" aria-label="Back" class="pp-x">✕</button></div>`;
}
/* binds a PIN pad; onFull(pin) returns a promise of an error text (or null when OK) */
function bindPinPad(root, onFull, onCancel) {
  let pin = '', busy = false;
  const dots = $$('.pin-dots i', root), msg = $('.pin-msg', root);
  const draw = () => dots.forEach((d, i) => d.classList.toggle('on', i < pin.length));
  const key = async k => {
    if (busy) return;
    if (k === 'cancel') { onCancel && onCancel(); return; }
    if (k === 'back') { pin = pin.slice(0, -1); draw(); return; }
    if (!/^\d$/.test(k) || pin.length >= 4) return;
    pin += k; draw(); msg.textContent = '';
    if (pin.length === 4) {
      busy = true; root.classList.add('busy');
      const err = await onFull(pin);
      busy = false; root.classList.remove('busy');
      if (err) { msg.textContent = err; root.classList.add('shake'); setTimeout(() => root.classList.remove('shake'), 450); pin = ''; draw(); }
    }
  };
  $$('.pinpad button', root).forEach(b => b.onclick = () => key(b.dataset.k));
  const kb = e => {
    if (!root.isConnected) { document.removeEventListener('keydown', kb); return; }
    if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('back'); else if (e.key === 'Escape') key('cancel');
  };
  document.addEventListener('keydown', kb);
  return () => document.removeEventListener('keydown', kb);
}
function pinPrompt(title, { check } = {}) {
  return new Promise(res => {
    let done = false;
    const body = el(`<div class="pin-box">${pinPadHTML()}</div>`);
    const m = openModal({ title, body, cls: 'pin-modal', onClose: () => { if (!done) res(null); } });
    bindPinPad(body, async pin => {
      if (check) { const e = await check(pin); if (e) return e; }
      done = true; m.close(); res(pin); return null;
    }, () => m.close());
  });
}
/* new PIN, typed twice */
async function newPinDialog(title) {
  const a = await pinPrompt(title + ' — new PIN');
  if (!a) return null;
  if (/^(\d)\1{3}$/.test(a) || ['1234', '4321', '0123'].includes(a)) toast('Easy to guess: prefer another PIN.', '', 4000);
  const b = await pinPrompt('Type the new PIN again', { check: p => p === a ? null : 'The two PINs differ.' });
  return b;
}

/* ---------- Lock screen ---------- */
const Lock = {
  q: '',
  render() {
    const root = $('#lock');
    root.hidden = false;
    document.body.classList.add('locked');
    if (!Relay.configured() && !Relay.demo()) return this.joinScreen(root);
    const users = Store.users();
    if (!users.length) {
      root.innerHTML = `${this.head()}<div class="lock-card"><p>${Sync.state === 'syncing' ? '⟳ Loading the crew list…' : Sync.state === 'offline' ? 'Offline: the crew list will load when the network is back.' + (Sync.netDetail ? `<br><span class="small muted" translate="no">${esc(Sync.netDetail)}</span>` : '') : Sync.lastError ? '⚠ ' + esc(Sync.lastError) : 'Loading the crew list…'}</p><button class="btn primary" id="lk-retry">⟳ Retry</button></div>`;
      $('#lk-retry').onclick = () => Sync.run(true).then(() => this.render());
      return;
    }
    const groups = Object.keys(PROFILES).map(p => [p, users.filter(u => profileOf(u) === p)]).filter(g => g[1].length);
    const last = users.find(u => u.id === localStorage.getItem('lcc.m.last'));
    root.innerHTML = `${this.head()}
      <div class="lock-body">
        ${last ? `<button class="resume" data-u="${last.id}">${avatarHTML(last, 'lg')}<span><small>${I18n.tr('Continue as')}</small><b>${esc(uName(last))}</b><span>${esc(uSub(last))}</span></span><span class="go">›</span></button>` : ''}
        <h2>Who is signing in?</h2>
        ${users.length > 8 ? `<input type="search" id="lk-q" placeholder="Search a name or function" value="${esc(this.q)}">` : ''}
        <div id="lk-tiles">${groups.map(([p, L]) => `<h3>${PROFILES[p].label}</h3><div class="tiles">${L.map(u => `<button class="tile" data-u="${u.id}" data-s="${esc(norm((u.name || '') + ' ' + funcLabel(u.func) + ' ' + (u.title || '')))}">${avatarHTML(u, 'lg')}<b>${esc(uName(u))}</b><span>${esc(uSub(u))}</span></button>`).join('')}</div>`).join('')}</div>
        <div class="lock-lang">${[['en', 'English'], ['fr', 'Français']].map(([k, l]) => `<button class="chip ${I18n.lang === k ? 'on' : ''}" data-lang="${k}" translate="no">${l}</button>`).join('')}</div>
        <div class="lock-install">${Install.btn('sm')}</div>
        ${Relay.demo() ? '<p class="small lock-note">Demo mode — data stays on this device. PIN of every demo profile: <b>1234</b>.</p>' : ''}
      </div>`;
    $$('.tile, .resume', root).forEach(b => b.onclick = () => this.pinScreen(Store.user(b.dataset.u)));
    $$('[data-lang]', root).forEach(b => b.onclick = () => { if (b.dataset.lang !== I18n.lang) { I18n.set(b.dataset.lang); location.reload(); } });
    const q = $('#lk-q', root);
    if (q) {
      const f = () => { this.q = q.value; const n = norm(q.value); $$('.tile', root).forEach(t => t.hidden = !!n && !t.dataset.s.includes(n)); $$('#lk-tiles h3', root).forEach(h => h.hidden = !!n); };
      q.oninput = f; f();
    }
  },
  head() {
    return `<div class="lock-head"><img src="img/logo/embleme-blanc.png" alt="" class="lock-mark"><div><div class="lock-name">${APP_NAME}</div><img src="img/logo/wordmark-blanc.png" alt="Le Commandant Charcot" class="lock-wm"></div></div>`;
  },
  pinScreen(u) {
    const root = $('#lock');
    root.innerHTML = `${this.head()}<div class="lock-body pin-box">
      <div class="pin-who">${avatarHTML(u, 'xl')}<b>${esc(uName(u))}</b><span>${esc(uSub(u))}</span></div>
      ${pinPadHTML()}
      <label class="pin-stay"><input type="checkbox" id="pin-stay" ${Auth.lockMinutes() === 0 ? 'checked' : ''}> ${I18n.tr('Stay signed in on this device')}<small>${I18n.tr('The app opens again on this profile, without the PIN. Not on a shared PC.')}</small></label></div>`;
    const box = $('.pin-box', root);
    bindPinPad(box, async pin => {
      const r = await Auth.login(u.id, pin);
      if (!r.ok) return r.error;
      const stay = $('#pin-stay', root);
      if (stay && stay.checked) Settings.set('autoLock', 0);
      else if (stay && Auth.lockMinutes() === 0) Settings.set('autoLock', 15);
      Auth.touch();
      this.hide();
      App.onLogin();
      return null;
    }, () => this.render());
  },
  hide() {
    const root = $('#lock');
    root.hidden = true; root.innerHTML = '';
    document.body.classList.remove('locked');
  },
  joinScreen(root) {
    root.innerHTML = `${this.head()}<div class="lock-body"><div class="lock-card">
      <h2>Link this device</h2>
      <p>Open the <b>invitation link</b> sent by a manager (WhatsApp, e-mail or QR code) on this device. It looks like:<br><span class="small mono">https://baltio.github.io/lcc-staff/#/join?r=…&amp;t=…</span></p>
      <button class="btn primary lg-btn" id="jn-scan">📷 Scan the QR code</button>
      <label class="f" for="jn-l">Or paste the link here</label>
      <input type="text" id="jn-l" placeholder="https://…#/join?r=…&t=…">
      <div class="btn-row mt"><button class="btn primary" id="jn-go">Link this device</button>${Install.btn()}</div>
      <hr>
      <p class="small">Just looking? <button class="btn sm" id="jn-demo">Try the demo</button> <span class="muted">(example data, stays on this device)</span></p>
    </div></div>`;
    const useLink = v => {
      const m = /#\/join\?(.*)$/.exec((v || '').trim());
      if (!m) { toast('This is not an invitation link.', 'err'); return false; }
      location.hash = '#/join?' + m[1];
      return true;
    };
    $('#jn-go').onclick = () => useLink($('#jn-l').value);
    $('#jn-scan').onclick = async () => {
      const t = await Scan.open('Scan the invitation QR code');
      if (t == null) return;
      if (!/#\/join\?/.test(t)) { toast(/^https?:/.test(t) ? 'This QR code opens the app but is not an invitation link: ask a manager for the invitation QR code.' : 'This QR code is not an invitation link.', 'err', 7000); return; }
      $('#jn-l').value = t; useLink(t);
    };
    $('#jn-demo').onclick = async () => { await Demo.create(); this.render(); };
  }
};
