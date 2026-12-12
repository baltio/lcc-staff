/* Crew & devices (managers), work lists & reports, settings, v1 import, demo */
'use strict';

/* small square photo for profiles (stored in the data, so the sign-in screen works offline) */
async function profilePhoto() {
  const [f] = await pickFiles({ accept: 'image/*' });
  if (!f) return null;
  const img = await loadImage(URL.createObjectURL(f));
  const s = Math.min(img.naturalWidth, img.naturalHeight);
  const c = document.createElement('canvas'); c.width = c.height = 160;
  c.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 160, 160);
  return c.toDataURL('image/jpeg', 0.8);
}
const ICON_CHOICES = ['helm', 'propeller', 'keys', 'bolt', 'valve', 'compass', 'bell', 'bed', 'dining', 'lotus', 'cocktail', 'chefhat', 'hammer', 'plug', 'faucet', 'chip', 'snowflake', 'laptop', 'anchor', 'lifebuoy', 'shieldleaf', 'star', 'lighthouse', 'ship', 'wave', 'iceberg', 'whale', 'penguin', 'aurora'].map(n => 'svg:' + n);

/* ---------- Crew ---------- */
Views.crew = () => {
  App.setTitle('Crew & PINs');
  if (!Auth.canAdmin()) { App.go('#/home', true); return; }
  const users = Store.users({ all: true });
  $('#view').innerHTML = `
    ${bannerHTML('glacier', 'Crew profiles')}
    <div class="row" style="margin-bottom:.6rem"><span class="grow"></span><button class="btn primary" id="cr-add">＋ New profile</button><button class="btn" id="cr-pins">👁 Show PINs</button><a class="btn" href="#/devices">📱 Devices</a></div>
    <p class="muted small">Each person signs in on any linked device with a 4-digit PIN. Profiles: <b>Manager</b> sees and manages every job; <b>Service</b> reports jobs; <b>Technician</b> sees and completes the jobs of their function.</p>
    ${Object.keys(PROFILES).map(p => {
      const L = users.filter(u => profileOf(u) === p);
      return `<div class="card"><h2>${ico(PROFILES[p].svg)} ${PROFILES[p].label} (${L.filter(u => u.active !== false).length})</h2>${L.length ? `<ul class="linklist">${L.map(u => `<li class="${u.active === false ? 'muted' : ''}">${avatarHTML(u)}<a class="grow" href="#" data-u="${u.id}"><b>${esc(uName(u))}</b><br><span class="small muted">${esc(uSub(u))}${u.email ? ' · ' + esc(u.email) : ''}${u.active === false ? ' · deactivated' : ''}</span></a><span class="pinv mono" data-pv="${u.id}" translate="no"></span><button class="btn sm" data-pin="${u.id}">🔑 PIN</button></li>`).join('')}</ul>` : '<p class="muted small">No profile.</p>'}</div>`;
    }).join('')}`;
  /* PINs: read from the relay on demand, shown only on this page, never stored on the device */
  const showPins = async () => {
    const auth = await Auth.adminAuth(); if (!auth) return;
    const b = $('#cr-pins'); b.disabled = true;
    try {
      const r = await Relay.call('pins', { auth });
      $$('[data-pv]').forEach(s => { const p = r.pins[s.dataset.pv] || {}; s.textContent = p.pin ? p.pin + (p.locked ? ' 🔒' : '') : p.set ? '????' : '—'; s.title = p.pin ? (p.locked ? 'Locked: set a new PIN' : '') : p.set ? I18n.tr('Set before this function existed: use 🔑 PIN to give a new one.') : I18n.tr('No PIN yet'); });
      b.textContent = I18n.tr('🙈 Hide PINs'); b.dataset.on = '1';
    } catch (e) { toast(e.network ? 'Network needed to show the PINs.' : e.message, 'err'); }
    b.disabled = false;
  };
  $('#cr-pins').onclick = () => { if ($('#cr-pins').dataset.on) { $$('[data-pv]').forEach(s => { s.textContent = ''; }); $('#cr-pins').textContent = I18n.tr('👁 Show PINs'); delete $('#cr-pins').dataset.on; } else showPins(); };
  $('#cr-add').onclick = () => Views.userDialog(null);
  $$('[data-u]').forEach(a => a.onclick = e => { e.preventDefault(); Views.userDialog(a.dataset.u); });
  $$('[data-pin]').forEach(b => b.onclick = async () => {
    const u = Store.user(b.dataset.pin);
    const p = await newPinDialog(uName(u));
    if (p && await Auth.setPin(u.id, p)) { toast('PIN set for ' + uName(u) + '. Tell them in person.', 'ok', 5000); if ($('#cr-pins').dataset.on) showPins(); }
  });
};
Views.userDialog = (id) => {
  const src = id ? Store.user(id) : null;
  const U = src ? clone(src) : { name: '', func: 'reception', icon: '', photo: '', email: '', active: true };
  const body = el(`<div>
    <div class="row"><span id="ud-av"></span><div class="btn-row"><button type="button" class="btn sm" id="ud-ph">📷 Photo</button><button type="button" class="btn sm" id="ud-phx">✕ No photo</button></div></div>
    <label class="f">Name <span class="muted small">(optional — the function is shown when empty)</span></label><input type="text" id="ud-n" value="${esc(hasName(U) ? U.name : '')}" placeholder="First name LAST NAME">
    <label class="f">Function *</label><select id="ud-f">${Object.keys(PROFILES).map(p => `<optgroup label="${PROFILES[p].label}">${Object.entries(FUNCTIONS).filter(([, f]) => f.profile === p).map(([k, f]) => `<option value="${k}" ${U.func === k ? 'selected' : ''}>${f.label}</option>`).join('')}</optgroup>`).join('')}</select>
    <label class="f">Function title <span class="muted small">(optional — to rename the function of this profile, e.g. “2nd Carpenter”)</span></label><input type="text" id="ud-t" value="${esc(U.title || '')}" maxlength="40" translate="no">
    <label class="f">Icon (when there is no photo)</label><div class="chips icons" id="ud-i">${ICON_CHOICES.map(i => `<button type="button" class="chip ${U.icon === i ? 'on' : ''}" title="${i.slice(4)}" data-i="${i}">${userIconHTML(i)}</button>`).join('')}</div>
    <div id="ud-scw"><label class="f">Responsible by default for</label><div class="chips" id="ud-sc"></div>
      <p class="small muted">Managers always see every job; these trades are shown first (dashboard, job list, notifications). None selected = overview of all trades.</p></div>
    <label class="f">E-mail (optional, to send work lists)</label><input type="email" id="ud-e" value="${esc(U.email || '')}">
    ${src ? `<label class="row mt"><input type="checkbox" id="ud-a" ${U.active !== false ? 'checked' : ''}> Active (uncheck when the person disembarks)</label>` : '<p class="small muted">After saving, set the PIN (🔑) — a network connection is needed.</p>'}
  </div>`);
  const av = () => { $('#ud-av', body).innerHTML = avatarHTML(Object.assign({}, U, { func: $('#ud-f', body).value }), 'xl'); };
  let SC = null;
  const drawScope = () => {
    const f = $('#ud-f', body).value, isMgr = (FUNCTIONS[f] || {}).profile === 'manager';
    $('#ud-scw', body).hidden = !isMgr;
    if (!isMgr) return;
    if (!SC) SC = (Array.isArray(U.scope) && U.func === f ? U.scope : MANAGER_SCOPE[f] || []).slice();
    $('#ud-sc', body).innerHTML = TRADES.map(t => `<button type="button" class="chip ${SC.includes(t) ? 'on' : ''}" data-t="${t}">${funcIcon(t)} ${funcShort(t)}</button>`).join('');
    $$('#ud-sc .chip', body).forEach(c => c.onclick = () => { const t = c.dataset.t; SC = SC.includes(t) ? SC.filter(x => x !== t) : SC.concat(t); c.classList.toggle('on', SC.includes(t)); });
  };
  const ph = () => { $('#ud-t', body).placeholder = I18n.tr(funcLabel($('#ud-f', body).value)); };
  av(); drawScope(); ph();
  $('#ud-f', body).onchange = () => { SC = null; av(); drawScope(); ph(); };
  $('#ud-ph', body).onclick = async () => { const p = await profilePhoto(); if (p) { U.photo = p; av(); } };
  $('#ud-phx', body).onclick = () => { U.photo = ''; av(); };
  $$('[data-i]', body).forEach(b => b.onclick = () => { U.icon = U.icon === b.dataset.i ? '' : b.dataset.i; $$('[data-i]', body).forEach(x => x.classList.toggle('on', x.dataset.i === U.icon)); av(); });
  openModal({ title: src ? 'Profile — ' + uName(src) : 'New profile', body, actions: [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', onClick: async () => {
    U.name = $('#ud-n', body).value.trim(); U.func = $('#ud-f', body).value; U.email = $('#ud-e', body).value.trim();
    U.title = $('#ud-t', body).value.trim(); if (norm(U.title) === norm(funcLabel(U.func))) U.title = '';
    if ((FUNCTIONS[U.func] || {}).profile === 'manager' && SC) { const d = MANAGER_SCOPE[U.func] || []; if (SC.length === d.length && SC.every(t => d.includes(t))) delete U.scope; else U.scope = SC; } else delete U.scope;
    if (src) U.active = $('#ud-a', body).checked;
    if (src && src.id === Auth.user.id && U.active === false) { toast('You cannot deactivate your own profile.', 'err'); return false; }
    const u = Store.saveUser(U);
    Auth.refresh();
    App.render();
    if (!src && await confirmBox('Profile created. Set the PIN of ' + uName(u) + ' now?', 'Set PIN')) {
      const p = await newPinDialog(uName(u));
      if (p && await Auth.setPin(u.id, p)) toast('PIN set for ' + uName(u), 'ok');
    }
  } }] });
};

/* ---------- Devices (invitation links) ---------- */
Views.devices = async () => {
  App.setTitle('Devices');
  if (!Auth.canAdmin()) { App.go('#/home', true); return; }
  const v = $('#view');
  v.innerHTML = `${bannerHTML('tempete', 'Devices')}<div class="card"><h1 style="margin-top:0">Linked devices</h1>
    <p class="small muted">A device (ship PC, phone, tablet) can use LCC Maintenance only after opening an <b>invitation link</b>. Create one link per device or per group of devices; revoke it when a device is lost or leaves the ship.</p>
    <div class="btn-row"><button class="btn primary" id="dv-add">＋ New invitation link</button></div>
    <div id="dv-list" class="mt"><p class="muted">Loading…</p></div></div>`;
  $('#dv-add').onclick = async () => { if (await Views.newInvite()) Views.devices(); };
  if (Relay.demo()) { $('#dv-list').innerHTML = '<p class="muted">Demo mode: no relay, no device links.</p>'; return; }
  const auth = await Auth.adminAuth();
  if (!auth) { $('#dv-list').innerHTML = '<p class="muted">PIN needed.</p>'; return; }
  try {
    const r = await Relay.call('devices', { auth });
    const me = Relay.token();
    $('#dv-list').innerHTML = `<ul class="linklist">${r.devices.map(d => `<li><span class="grow"><b>${esc(d.name)}</b>${d.id === me ? ' <span class="badge">this device</span>' : ''}<br><span class="small muted">created ${fmtDateTime(d.created)}${d.by ? ' by ' + esc(d.by) : ''}</span></span>${d.id !== me ? `<button class="btn sm danger" data-rv="${d.id}">Revoke</button>` : ''}</li>`).join('')}</ul>`;
    $$('[data-rv]').forEach(b => b.onclick = async () => {
      if (!(await confirmBox('Revoke this link? The devices using it will stop synchronising.', 'Revoke', true))) return;
      try { await Relay.call('deviceRevoke', { auth, id: b.dataset.rv }); toast('Link revoked', 'ok'); Views.devices(); } catch (e) { toast(e.message, 'err'); }
    });
  } catch (e) { if (e.code === 'auth') Auth.pin = null; $('#dv-list').innerHTML = `<p class="muted">${esc(e.network ? 'Network needed to list the devices.' : e.message)}</p>`; }
};
/* new invitation link (managers): name the device(s), the relay gives the link */
Views.newInvite = async () => {
  if (Relay.demo()) { toast('Demo mode: no relay, no device links.', 'err'); return false; }
  const name = await promptBox('Name of the device(s)', '', { placeholder: 'e.g. Reception PC, Plumber phone, Crew phones' });
  if (!name) return false;
  const auth = await Auth.adminAuth(); if (!auth) return false;
  try {
    const r = await Relay.call('deviceAdd', { auth, name });
    Views.linkDialog(name, r.link);
    return true;
  } catch (e) { if (e.code === 'auth') Auth.pin = null; toast(e.network ? 'Network needed.' : e.message, 'err', 6000); return false; }
};
/* address of the app itself (no invitation inside): to open it on another PC / phone */
const appURL = () => location.origin + location.pathname.replace(/index\.html$/, '');
Views.linkDialog = (name, link) => {
  const body = el(`<div><p>Open this link <b>on the device</b> “${esc(name)}” (Chrome), then install the app (⋮ › Install / Add to home screen).</p>
    <div class="qr-box">${QR.svg(link, { px: 240, label: 'Invitation link' })}<span class="small muted">Smartphone or tablet: scan this code with the camera.</span></div>
    <textarea readonly style="min-height:90px;font-size:.8rem" id="lk-t">${esc(link)}</textarea>
    <div class="btn-row mt"><button class="btn primary" id="lk-c">⧉ Copy</button>${navigator.share ? '<button class="btn" id="lk-s">📤 Share</button>' : ''}<a class="btn" href="mailto:?subject=${encodeURIComponent(APP_NAME + ' — device link')}&body=${encodeURIComponent(link)}">✉ E-mail</a></div>
    <p class="small muted">Keep this link within the crew: anyone who has it can reach the jobs (a PIN is still needed to sign in).</p></div>`);
  openModal({ title: 'Invitation link', body, actions: [{ label: 'Close' }] });
  $('#lk-c', body).onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Link copied', 'ok'); } catch (e) { $('#lk-t', body).select(); document.execCommand('copy'); toast('Link copied', 'ok'); } };
  const s = $('#lk-s', body); if (s) s.onclick = () => navigator.share({ title: APP_NAME, text: link }).catch(() => {});
};

/* ---------- Work lists & reports (managers) ---------- */
Views.reports = () => {
  App.setTitle('Work lists & reports');
  if (!Auth.isManager()) { App.go('#/home', true); return; }
  const act = Store.jobs().filter(j => Store.isActive(j));
  const techs = Store.techniciansOf();
  $('#view').innerHTML = `
    ${bannerHTML('blizzard', 'Work lists & reports')}
    <div class="card"><h1 style="margin-top:0">Work lists</h1>
      <p class="small muted">PDF / Word list of the jobs to do, most urgent first, to give or send to a technician.</p>
      <label class="row"><input type="checkbox" id="wl-ph"> Include photos</label>
      <label class="row"><input type="checkbox" id="wl-h" checked> Include jobs on hold</label>
      <h3>Per technician</h3>
      ${techs.length ? `<ul class="linklist">${techs.map(u => { const n = act.filter(j => Store.isInCharge(j, u)).length; return `<li>${avatarHTML(u, 'xs')}<span class="grow">${esc(Store.userLabel(u.id))}</span><span class="badge">${n}</span><button class="btn sm" data-wu="${u.id}" ${n ? '' : 'disabled'}>🖨 List</button></li>`; }).join('')}</ul>` : '<p class="muted small">No technician profile yet (Crew).</p>'}
      <h3>Per person in charge (whole function)</h3>
      <ul class="linklist">${TRADES.map(t => { const n = act.filter(j => j.trade === t).length; return `<li><span class="grow">${funcIcon(t)} ${funcLabel(t)}</span><span class="badge">${n}</span><button class="btn sm" data-wt="${t}" ${n ? '' : 'disabled'}>🖨 List</button></li>`; }).join('')}</ul>
    </div>
    <div class="card"><h2>Maintenance report</h2>
      <div class="row"><label class="small">From</label><input type="date" id="wk-from" value="${addDays(todayISO(), -7)}" style="width:auto"><button class="btn primary" id="wk-go">🖨 Report</button></div>
      <div class="btn-row mt">${Store.currentCruise() ? `<button class="btn" id="cr-rep">🖨 Cruise report ${esc(Store.currentCruise().code)}</button><button class="btn" id="cr-xl">⬇ Maintenance Report (Excel) ${esc(Store.currentCruise().code)}</button>` : `<a class="btn" href="#/cruises">${ico('ship')} Cruises</a>`}</div>
      <p class="small muted">Excel: same layout as the former Maintenance Report (one tab per trade), with the status, the completion date and the number of days.</p>
    </div>
    <div class="card"><h2>🏗 Technical stop / outside contractor</h2>
      <p class="small muted">Jobs that cannot be done by the crew at sea: list to prepare the technical stop or to send to the office.</p>
      <div class="btn-row">${Object.entries(EXT).map(([k, e]) => `<button class="btn" data-ext="${k}">${e.ico} ${e.label} (${act.filter(j => jobExt(j) === k).length})</button>`).join('')}<button class="btn" data-ext="">Both (${act.filter(j => jobExt(j)).length})</button></div>
    </div>`;
  const cr = Store.currentCruise();
  if (cr) { $('#cr-rep').onclick = () => Exporter.dialog(async () => Reports.cruiseDoc(cr), { title: 'Cruise report', subject: 'Maintenance report — ' + cruiseLabel(cr) }); $('#cr-xl').onclick = () => Cruises.excel(cr); }
  $$('[data-ext]').forEach(b => b.onclick = () => {
    const k = b.dataset.ext;
    const L = Store.sort(act.filter(j => k ? jobExt(j) === k : jobExt(j)));
    if (!L.length) { toast('No job.', 'err'); return; }
    const title = k ? EXT[k].long : 'Technical stop / outside contractor';
    Exporter.dialog(async () => ({ title, subtitle: 'Job list', filename: title + ' ' + todayISO(), blocks: [{ t: 'title', text: title, sub: fmtDate(todayISO()) + ' · ' + L.length + ' job(s)' }, { t: 'table', raw: [2, 4], head: ['No.', 'Priority', 'Job / location', 'In charge', 'Needs', 'Reported'], rows: L.map(j => [j.num, prioText(j), j.title + (j.loc ? '\n📍 ' + lieuText(j.loc) : '') + ((j.cabins || []).length ? '\n🚪 ' + jobCabins(j).join(' ') : ''), inChargeText(j), EXT[jobExt(j)].label + (j.ext.note ? '\n' + j.ext.note : ''), fmtDate(j.reportedAt)]) }] }), { subject: title + ' — Le Commandant Charcot' });
  });
  const opts = () => ({ withPhotos: $('#wl-ph').checked, includeHold: $('#wl-h').checked });
  $$('[data-wu]').forEach(b => b.onclick = () => { const u = Store.user(b.dataset.wu); Exporter.dialog(() => Reports.workListDoc(Object.assign({ uid: u.id }, opts())), { title: 'Work list — ' + uName(u), to: [u.id], subject: 'Work list — ' + uName(u) + ' — ' + fmtDate(todayISO()) }); });
  $$('[data-wt]').forEach(b => b.onclick = () => { const t = b.dataset.wt; Exporter.dialog(() => Reports.workListDoc(Object.assign({ trade: t }, opts())), { title: 'Work list — ' + funcLabel(t), to: Store.techniciansOf(t).map(u => u.id), subject: 'Work list — ' + funcLabel(t) + ' — ' + fmtDate(todayISO()) }); });
  $('#wk-go').onclick = () => Exporter.dialog(async () => Reports.weeklyDoc($('#wk-from').value || addDays(todayISO(), -7)), { title: 'Maintenance report', subject: 'Maintenance report — Le Commandant Charcot' });
};

/* ---------- Settings ---------- */
Views.settings = () => {
  App.setTitle('Settings');
  const u = Auth.user;
  const t = Settings.get('theme', 'charcot');
  const fs = Settings.get('fontScale', 1);
  const lock = Settings.get('autoLock', 15);
  const last = Settings.get('lastSync');
  $('#view').innerHTML = `
    ${bannerHTML('fleurs-glace', 'Settings')}
    <div class="grid grid-2">
    <div>
      <div class="card"><h2>My profile</h2>
        <div class="row">${avatarHTML(u, 'xl')}<div class="grow"><b>${esc(uName(u))}</b><br><span class="muted">${hasName(u) ? esc(userFunc(u)) + ' · ' : ''}${PROFILES[profileOf(u)].label}</span></div></div>
        <div class="btn-row mt"><button class="btn" id="st-ph">📷 My photo</button><button class="btn" id="st-ic">🙂 My icon</button><button class="btn" id="st-pin">🔑 Change my PIN</button></div>
      </div>
      <div class="card"><h2>Appearance</h2>
        <label class="f">Theme</label><div class="chips" id="st-th">${[['charcot', '☀ Day'], ['nuit', '☾ Night'], ['passerelle', '● Bridge (red)']].map(([k, l]) => `<button class="chip ${t === k ? 'on' : ''}" data-t="${k}">${l}</button>`).join('')}</div>
        <label class="f">Language</label><div class="chips" id="st-lang">${[['en', 'English'], ['fr', 'Français']].map(([k, l]) => `<button class="chip ${I18n.lang === k ? 'on' : ''}" data-l="${k}" translate="no">${l}</button>`).join('')}</div>
        <label class="f">Text size</label><div class="chips" id="st-fs">${[[0.9, 'Small'], [1, 'Normal'], [1.65, 'Large'], [1.8, 'Extra large']].map(([k, l]) => `<button class="chip ${fs == k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('')}</div>
        <label class="f">Dictation language</label><select id="st-dl">${[['en-GB', 'English'], ['fr-FR', 'Français'], ['es-ES', 'Español'], ['it-IT', 'Italiano'], ['tl-PH', 'Filipino'], ['uk-UA', 'Українська']].map(([k, l]) => `<option value="${k}" ${Settings.get('dictLang', I18n.locale()) === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      </div>
      <div class="card" id="st-dash"><h2>My dashboard</h2>
        <label class="f" for="st-dsort">${Auth.isManager() ? 'Order of the list “To do”' : Auth.profile() === 'technician' ? 'Order of the list “My jobs to do”' : 'Order of the list “My reports in progress”'}</label>
        <select id="st-dsort">${DASH_SORTS.filter(([k]) => k !== 'trade' || Auth.isManager()).map(([k, l]) => `<option value="${k}" ${Dash.cfg().sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        ${Auth.isManager() ? `<label class="f" for="st-dn">Jobs shown in “To do”</label><select id="st-dn">${[5, 8, 15, 30, 0].map(n => `<option value="${n}" ${Dash.cfg().n === n ? 'selected' : ''}>${n || I18n.tr('All')}</option>`).join('')}</select>
        <label class="row mt"><input type="checkbox" id="st-dhzd" ${Dash.cfg().hzd ? 'checked' : ''}> Show the HZD jobs on the dashboard</label>` : ''}
        <label class="f">Cards shown</label><div class="chips" id="st-dcards">${(DASH_CARDS[Auth.profile()] || []).map(([k, l]) => `<button type="button" class="chip ${Dash.on(k) ? 'on' : ''}" data-k="${k}">${l}</button>`).join('')}</div>
        <p class="small muted">Your choices are kept in your profile: they follow you on every device. <a href="#/home">See my dashboard →</a></p>
      </div>
      ${Notes.card()}
    </div>
    <div>
      <div class="card"><h2>This device</h2>
        <label class="f">Lock automatically after</label><select id="st-lock">${[[2, '2 minutes'], [5, '5 minutes'], [15, '15 minutes'], [60, '1 hour'], [480, '8 hours'], [0, 'Never — stay signed in (personal device)']].map(([k, l]) => `<option value="${k}" ${lock == k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <p class="small muted">On shared PCs keep a short delay: the next person signs in with their own PIN. “Never”: the app opens again on the last profile, without the PIN.</p>
        <dl class="kv mt"><dt>Sync</dt><dd id="st-state">${esc(App.syncLabel())}</dd><dt>Storage</dt><dd>${Relay.demo() ? 'this device (demo)' : 'Google Drive' + (Settings.get('driveAccount') ? ' — ' + esc(Settings.get('driveAccount')) : '')}</dd><dt>Last sync</dt><dd>${last ? fmtDateTime(last) : '—'}</dd><dt>Ship plan</dt><dd>${Pack.available() ? esc(Pack.summary()) : 'not downloaded'}</dd><dt>Version</dt><dd>${APP_VERSION}</dd></dl>
        <div class="btn-row mt"><button class="btn" id="st-sync">⟳ Sync now</button><button class="btn" id="st-upd">✨ Check for updates</button><button class="btn" id="st-pack">⌖ Ship plan</button>${Install.btn()}</div>
        <div class="btn-row mt"><button class="btn danger" id="st-unlink">⏏ Unlink this device</button></div>
      </div>
      <div class="card"><h2>Share the app</h2>
        <p class="small muted">Address of LCC Maintenance, to open it on another PC, smartphone or tablet:</p>
        <div class="share-row"><div class="qr-box sm">${QR.svg(appURL(), { px: 150, label: 'LCC Maintenance' })}<span class="small muted">Scan with the phone camera</span></div>
        <div class="grow"><input type="text" readonly id="st-url" value="${esc(appURL())}" translate="no">
        <div class="btn-row mt"><button class="btn primary" id="st-ucp">⧉ Copy the link</button>${navigator.share ? '<button class="btn" id="st-ush">📤 Share</button>' : ''}<a class="btn" href="mailto:?subject=${encodeURIComponent(APP_NAME)}&body=${encodeURIComponent(appURL())}">✉ E-mail</a></div></div></div>
        <ul class="small share-help">
          <li><b>Another person on this device:</b> lock it (padlock) and sign in with their profile and PIN. Nothing to install.</li>
          <li><b>A new PC or smartphone:</b> open this address and install the app. The first time, the device must be linked to the ship with an <b>invitation link</b> given by a manager.</li>
        </ul>
        ${Auth.canAdmin() && !Relay.demo() ? '<button class="btn" id="st-inv">＋ New invitation link</button>' : Relay.demo() ? '' : '<p class="small muted">Ask the Staff Captain, the Chief Engineer or the Admin for an invitation link.</p>'}
      </div>
      ${Auth.isManager() ? '<div class="card" id="st-sto"></div>' : ''}
      ${Auth.isManager() ? '<div class="card" id="st-mail"></div>' : ''}
      <div class="card"><h2>User guide</h2><p class="small muted">One page to explain LCC Maintenance to the crew: print it or send it.</p>
        <a class="btn" href="guide-lcc-maintenance.pdf" target="_blank" rel="noopener">📄 User guide (PDF)</a></div>
      ${Auth.isManager() ? `<div class="card"><h2>Former LCC Staff data</h2><p class="small muted">Imports the fiches of LCC Staff (version 1) found on this device as jobs.</p><button class="btn" id="st-v1">⇪ Import LCC Staff fiches</button></div>` : ''}
    </div></div>`;
  $$('#st-th .chip').forEach(c => c.onclick = () => { App.setTheme(c.dataset.t); Views.settings(); });
  $$('#st-fs .chip').forEach(c => c.onclick = () => { Settings.set('fontScale', +c.dataset.f); App.applyTheme(); Views.settings(); });
  $('#st-dl').onchange = e => Settings.set('dictLang', e.target.value);
  $('#st-dsort').onchange = e => { Dash.set({ sort: e.target.value }); toast('Saved', 'ok'); };
  if ($('#st-dn')) { $('#st-dn').onchange = e => { Dash.set({ n: +e.target.value }); toast('Saved', 'ok'); }; $('#st-dhzd').onchange = e => { Dash.set({ hzd: e.target.checked }); toast('Saved', 'ok'); }; }
  $$('#st-dcards .chip').forEach(c => c.onclick = () => { const k = c.dataset.k, h = Dash.cfg().hide; Dash.set({ hide: h.includes(k) ? h.filter(x => x !== k) : h.concat(k) }); c.classList.toggle('on', Dash.on(k)); });
  $$('#st-lang .chip').forEach(c => c.onclick = () => { const l = c.dataset.l; if (l === I18n.lang) return; Store.saveUser(Object.assign({}, Auth.user, { lang: l })); I18n.set(l); Auth.touch(); setTimeout(() => location.reload(), 300); });
  $('#st-lock').onchange = e => { Settings.set('autoLock', +e.target.value); Auth.touch(); };
  $('#st-ph').onclick = async () => { const p = await profilePhoto(); if (p) { Store.saveUser(Object.assign({}, u, { photo: p })); Auth.refresh(); App.render(); } };
  $('#st-ic').onclick = () => {
    const body = el(`<div class="chips icons">${ICON_CHOICES.map(i => `<button class="chip ${u.icon === i ? 'on' : ''}" data-i="${i}">${userIconHTML(i)}</button>`).join('')}</div>`);
    const m = openModal({ title: 'My icon', body, actions: [{ label: 'Default icon', onClick: () => { Store.saveUser(Object.assign({}, u, { icon: '', photo: '' })); Auth.refresh(); App.render(); } }, { label: 'Close' }] });
    $$('[data-i]', body).forEach(b => b.onclick = () => { Store.saveUser(Object.assign({}, u, { icon: b.dataset.i, photo: '' })); Auth.refresh(); m.close(); App.render(); });
  };
  $('#st-pin').onclick = async () => { const p = await newPinDialog('My PIN'); if (p && await Auth.setPin(u.id, p)) toast('PIN changed', 'ok'); };
  $('#st-sync').onclick = () => Sync.run(true).then(() => App.route === 'settings' && Views.settings());
  $('#st-upd').onclick = () => App.checkUpdate();
  $('#st-pack').onclick = () => Pack.askImport();
  $('#st-unlink').onclick = async () => {
    const unsent = (await DB.blobKeys()).filter(k => { const m = Store.data.blobIndex[k]; return m && !m.fileId && !m.deleted; }).length;
    if ((Store.dirty || unsent) && !(await confirmBox(I18n.tr('Some changes have not been sent yet. They will be lost.') + (unsent ? ' ' + I18n.tr(unsent + ' photo(s) not sent yet.') : ''), 'Continue', true))) return;
    if (!(await confirmBox('Unlink this device? Its local copy is erased; a new invitation link will be needed.', 'Unlink', true))) return;
    await Relay.unlink(); Auth.lock(); location.hash = '#/home';
  };
  const v1 = $('#st-v1'); if (v1) v1.onclick = () => Migration.run();
  $('#st-url').onclick = e => e.target.select();
  $('#st-ucp').onclick = async () => { try { await navigator.clipboard.writeText(appURL()); } catch (e) { $('#st-url').select(); document.execCommand('copy'); } toast('Link copied', 'ok'); };
  const sh = $('#st-ush'); if (sh) sh.onclick = () => navigator.share({ title: APP_NAME, text: APP_NAME + ' — Le Commandant Charcot', url: appURL() }).catch(() => {});
  const inv = $('#st-inv'); if (inv) inv.onclick = () => Views.newInvite();
  if ($('#st-mail')) MailReport.card($('#st-mail'));
  if ($('#st-sto')) DriveSpace.card($('#st-sto'));
};

/* ---------- Morning report by e-mail: sent every day by the relay (relay 2.4.0) ---------- */
const MailReport = {
  defaults: { enabled: false, hour: 7, managers: true, technicians: true, extra: '' },
  card(box) {
    const c = Store.cfg('mail', this.defaults);
    const users = Store.users();
    const mgrs = users.filter(u => profileOf(u) === 'manager' && u.email);
    const techs = users.filter(u => profileOf(u) === 'technician' && u.email);
    const noMail = users.filter(u => profileOf(u) !== 'service' && !u.email);
    const can = Auth.canAdmin();
    box.innerHTML = `<h2>✉ Morning report by e-mail</h2>
      <p class="small muted">Every morning the relay sends: to the managers, the dashboard (new jobs of the last 24 h, urgent and overdue jobs, spare parts waited for, technical stop); to each technician, their work list of the day. No device needs to be switched on.</p>
      <label class="row"><input type="checkbox" id="ml-on" ${c.enabled ? 'checked' : ''} ${can ? '' : 'disabled'}> <b>Send the morning report</b></label>
      <div class="grid grid-2"><div><label class="f">Time (ship time)</label><select id="ml-h" ${can ? '' : 'disabled'}>${[5, 6, 7, 8, 9, 10].map(h => `<option value="${h}" ${+c.hour === h ? 'selected' : ''}>${pad2(h)}:00</option>`).join('')}</select></div>
        <div><label class="f">Time zone</label><input type="text" id="ml-tz" value="${esc(c.tz || Intl.DateTimeFormat().resolvedOptions().timeZone || '')}" ${can ? '' : 'disabled'} translate="no"><span class="small muted">This device: ${esc(Intl.DateTimeFormat().resolvedOptions().timeZone || '?')} — change it when the ship changes time.</span></div></div>
      <label class="row"><input type="checkbox" id="ml-m" ${c.managers ? 'checked' : ''} ${can ? '' : 'disabled'}> Managers (${mgrs.length}): dashboard</label>
      <label class="row"><input type="checkbox" id="ml-t" ${c.technicians ? 'checked' : ''} ${can ? '' : 'disabled'}> Technicians (${techs.length}): their work list</label>
      <label class="f">Other addresses (office, superintendent…)</label><input type="text" id="ml-x" value="${esc(c.extra || '')}" placeholder="name@ponant.com, …" ${can ? '' : 'disabled'} translate="no">
      <p class="small muted">${mgrs.concat(techs).length ? I18n.tr('Recipients:') + ' ' + mgrs.concat(techs).map(u => esc(uName(u))).join(', ') + '. ' : ''}${noMail.length ? I18n.tr('No e-mail address:') + ' ' + noMail.map(u => esc(uName(u))).join(', ') + ' — <a href="#/crew">Crew & PINs</a>.' : ''}</p>
      <div class="btn-row">${can ? '<button class="btn primary" id="ml-save">💾 Save</button>' : ''}<button class="btn" id="ml-test">✉ Send me a test now</button></div>
      <p class="small muted" id="ml-st"></p>
      ${can ? '' : '<p class="small muted">Only the Staff Captain, the Chief Engineer or the Admin can change these settings.</p>'}`;
    const st = $('#ml-st', box);
    if (!Relay.demo() && Relay.configured() && navigator.onLine) Relay.call('mailStatus', {}, { timeout: 20000 }).then(r => {
      st.innerHTML = r.trigger ? '✔ ' + I18n.tr('Automatic sending installed on the relay.') + (r.last ? ' ' + I18n.tr('Last report:') + ' ' + esc(r.last) : '') : '⚠ ' + I18n.tr('Automatic sending not installed yet: in the relay editor, run « installerRapportMatin » once.');
    }).catch(e => { st.textContent = /Unknown action/.test(e.message) ? '⚠ ' + I18n.tr('The relay must be updated (version 2.4.0) to send e-mails.') : ''; });
    const sv = $('#ml-save', box);
    if (sv) sv.onclick = () => {
      const extra = $('#ml-x', box).value.split(/[\s,;]+/).filter(Boolean);
      const bad = extra.filter(a => !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(a));
      if (bad.length) { toast(I18n.tr('Invalid address:') + ' ' + bad.join(', '), 'err'); return; }
      const tz = $('#ml-tz', box).value.trim();
      try { if (tz) new Intl.DateTimeFormat('en', { timeZone: tz }); } catch (e) { toast(I18n.tr('Unknown time zone:') + ' ' + tz, 'err'); return; }
      Store.setCfg('mail', { enabled: $('#ml-on', box).checked, hour: +$('#ml-h', box).value, tz, managers: $('#ml-m', box).checked, technicians: $('#ml-t', box).checked, extra: extra.join(', ') });
      toast('Saved — sent to the relay at the next sync', 'ok');
      Sync.schedule(500);
    };
    $('#ml-test', box).onclick = async () => {
      if (Relay.demo()) { toast('Demo: no relay, no e-mail.', 'err'); return; }
      if (!Auth.user.email) { toast('Add your e-mail address to your profile first (Crew & PINs).', 'err', 6000); return; }
      const auth = await Auth.adminAuth(); if (!auth) return;
      try {
        if (Store.dirty) await Sync.run(false);
        const r = await Relay.call('mailTest', { auth }, { timeout: 90000 });
        toast(I18n.tr('Test report sent to') + ' ' + r.to, 'ok', 6000);
      } catch (e) {
        if (e.code === 'auth') Auth.pin = null;
        toast(/Unknown action/.test(e.message) ? I18n.tr('The relay must be updated (version 2.4.0) to send e-mails.') : e.message, 'err', 8000);
      }
    };
  }
};

/* ---------- LCC Staff v1 → jobs ---------- */
const Migration = {
  prio: { 1: 'high', 2: 'high', 3: 'medium', 4: 'low' },
  type: { probleme: 'problem', defaut: 'problem', amelioration: 'improvement', modification: 'modification', controle: 'patrol' },
  status: { ouvert: 'created', encours: 'in_progress', attente: 'on_hold', piece: 'on_hold', resolu: 'completed', cloture: 'completed' },
  trade: { carpenter: 'carpenter', plumber: 'plumber', electrician: 'electrician', eto: 'electronician', it: 'it', reefer: 'reefer', bosun: 'bosun', safety_officer: 'safety' },
  async run() {
    const v1 = await DB.readV1();
    const fiches = v1 && v1.data && v1.data.fiches ? Object.values(v1.data.fiches).filter(f => !f.deleted) : [];
    const done = new Set(Store.jobs().map(j => j.v1id).filter(Boolean));
    const todo = fiches.filter(f => !done.has(f.id));
    if (!todo.length) { toast(fiches.length ? 'All LCC Staff fiches are already imported.' : 'No LCC Staff data on this device.'); return; }
    if (!(await confirmBox(`Import ${todo.length} LCC Staff fiche(s) as jobs (with photos and history)?`, 'Import'))) return;
    const blobMap = {};
    const blob = async id => {
      if (!id) return null;
      if (blobMap[id]) return blobMap[id];
      const b = v1.blobs[id]; if (!b) return null;
      return (blobMap[id] = await Blobs.add(b, (v1.data.blobIndex[id] || {}).name || 'photo.jpg'));
    };
    for (const f of todo) {
      const photos = [];
      for (const p of (f.photos || []).filter(p => !p.deleted)) photos.push({ id: p.id, blob: await blob(p.blob), annotated: await blob(p.annotated), caption: p.legende || '', date: p.date });
      const st = this.status[f.statut] || 'created';
      const j = Store.createJob({
        v1id: f.id, title: f.titre, description: [f.description, f.consignes && 'Instructions: ' + f.consignes].filter(Boolean).join('\n\n'),
        type: this.type[f.type] || 'problem', priority: this.prio[f.priorite] || 'medium', trade: this.trade[f.responsable] || '',
        photos: photos.filter(p => p.blob), loc: f.lieu ? Object.assign({}, f.lieu, { precision: f.lieu.precision || '' }) : null,
        reportedAt: f.createdAt || nowISO(), due: 'custom', dueDate: f.echeance || todayISO(), status: st,
        hold: st === 'on_hold' ? { reason: f.statut === 'piece' ? HOLD_REASONS[0] : 'Other', details: f.piece ? (f.piece.notes || 'Imported from LCC Staff') : 'Imported from LCC Staff', part: f.piece ? { designation: f.piece.designation, supplier: f.piece.fournisseur, order: f.piece.commande } : null, eta: f.piece ? f.piece.eta : '', since: f.updatedAt, by: '' } : null,
        completion: st === 'completed' ? { date: (f.cloture && f.cloture.date) || f.updatedAt, by: '', work: f.cloture ? f.cloture.actions : '(LCC Staff)', parts: '' } : null,
        verified: f.statut === 'cloture' ? { date: (f.cloture && f.cloture.date) || f.updatedAt, by: '', note: 'Closed in LCC Staff' } : null,
        journal: (f.journal || []).map(e => ({ id: e.id, date: e.date, by: '', author: e.auteur || '', type: 'comment', text: e.texte }))
      }, { silent: true, journalText: 'Imported from LCC Staff (' + f.num + ')' });
      j.journal.sort((a, b) => a.date.localeCompare(b.date));
    }
    Store.save();
    toast(todo.length + ' fiche(s) imported', 'ok', 5000);
    App.go('#/jobs');
  }
};

/* ---------- Demo (no relay: data stays on this device) ---------- */
const Demo = {
  VERSION: 4, // raise when the demo crew or sample jobs change: older demos on devices are rebuilt
  async create() {
    Settings.set('demo', true);
    Settings.set('demoVersion', this.VERSION);
    const t = nowISO();
    const ids = {};
    Object.keys(FUNCTIONS).forEach(f => { const n = DEFAULT_NAMES[f] || ''; const id = 'u_' + f; ids[f] = id; Store.data.users[id] = { id, name: n, func: f, icon: '', photo: '', email: '', active: true, createdAt: t, updatedAt: t }; });
    for (const id of Object.values(ids)) await Auth.storeVerifier(id, '1234');
    const as = f => { Auth.user = Store.user(ids[f]); };
    const zones = Pack.available() ? Zones.all() : [];
    const loc = q => { const z = zones.find(z => norm(z.n).includes(q)); if (!z) return null; const [x, y] = Zones.center(z); return { deck: z.d, x: Math.round(x), y: Math.round(y), zoneKey: z.key, zoneId: z.id, zoneName: z.n, mvz: z.m, type: z.t, precision: '' }; };
    as('reception');
    Store.createJob({ title: 'Leak under the washbasin — cabin 412', trade: 'plumber', cat: 'pax', priority: 'high', type: 'problem', description: 'Guest reports water on the bathroom floor every morning.', reporter: 'Guest (via Reception)', pax: { name: 'Mrs Helga SCHMIDT', cabin: '412', lang: 'German' }, loc: loc('cabin') || loc('suite'), due: 'asap' }, { silent: true });
    as('housekeeping');
    Store.createJob({ title: 'Wardrobe door hinge broken', trade: 'carpenter', cat: 'pax', priority: 'medium', type: 'problem', description: 'Door falls when opened.', loc: loc('cabin'), due: 'd3' }, { silent: true });
    as('chief_engineer');
    const j3 = Store.createJob({ title: 'Galley cold room temperature alarm', trade: 'reefer', assignees: [ids.reefer], cat: 'hzd', priority: 'high', type: 'problem', description: 'Alarm at +6 °C during the night.', loc: loc('galley'), due: 'asap' }, { silent: true });
    const j4 = Store.createJob({ title: 'Corridor lighting flickering', trade: 'electrician', assignees: [ids.electrician], cat: 'crew', priority: 'medium', type: 'other', loc: loc('corridor'), due: 'd2', reportedAt: addDays(todayISO(), -4) + 'T08:00:00.000Z' }, { silent: true });
    j4.dueDate = addDays(todayISO(), -2);
    as('reefer'); Store.markSeen(j3);
    as('electrician'); Store.markSeen(j4);
    Store.putOnHold(j4.id, { reason: HOLD_REASONS[0], details: 'LED driver to order', part: { designation: 'LED driver 24 V 60 W', supplier: 'Ship supplier', order: 'REQ-0420' }, eta: addDays(todayISO(), 5) });
    as('plumber');
    const j5 = Store.createJob({ title: 'Shower mixer replaced — crew cabin 218', trade: 'plumber', cat: 'crew', priority: 'low', type: 'improvement', due: 'd7' }, { silent: true });
    Store.complete(j5.id, { work: 'Mixer cartridge replaced, tested OK.', parts: '1 × cartridge 35 mm' });
    Auth.user = null;
    Store.save();
  }
};
