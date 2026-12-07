/* Storage on the ship's Drive (2.10.0): space used, archive of completed jobs, smaller photos for the archive,
   clean-up of old archived jobs (unless "Keep"), backup to an external disk.
   Sizes of the photos are known from blobIndex; the relay (2.5.0) gives the space used by the whole Google account. */
'use strict';

/* 2.11.0: a job is stored 2 years at most after its completion (at least 1 year), then the Admin's clean-up deletes it unless "Keep";
   the bin keeps a deleted job at least 7 days and only the Admin empties it */
const STORAGE_DEF = { capacityGB: 14.5, archiveDays: 30, autoArchive: true, compress: true, deleteMonths: 24, binDays: 7 };
const BIN_MIN_DAYS = 7, KEEP_MIN_MONTHS = 12;
const GB = 1024 * 1024 * 1024;
/* photos of archived jobs: 1280 px, JPEG 70 % (≈ 150–250 KB instead of 0.5–1 MB); smaller photos are left as they are */
const SMALL_PHOTO = { max: 1280, q: 0.7, min: 300 * 1024 };

function fmtBytes(n) {
  n = Math.max(0, n || 0);
  const fr = typeof I18n !== 'undefined' && I18n.lang === 'fr';
  const [v, u] = n >= GB ? [n / GB, fr ? 'Go' : 'GB'] : n >= 1048576 ? [n / 1048576, fr ? 'Mo' : 'MB'] : n >= 1024 ? [n / 1024, fr ? 'Ko' : 'KB'] : [n, fr ? 'o' : 'B'];
  const d = v >= 100 || u === 'B' || u === 'o' ? 0 : v >= 10 ? 1 : 2;
  return v.toLocaleString(fr ? 'fr-FR' : 'en-GB', { maximumFractionDigits: d }) + ' ' + u;
}
const ageDays = iso => iso ? (Date.now() - new Date(iso).getTime()) / 864e5 : 0;

const DriveSpace = {
  cfg() { const c = Store.cfg('storage', STORAGE_DEF); ['capacityGB', 'archiveDays', 'deleteMonths', 'binDays'].forEach(k => { c[k] = +c[k] || 0; }); if (!c.capacityGB) c.capacityGB = STORAGE_DEF.capacityGB; c.deleteMonths = Math.max(KEEP_MIN_MONTHS, c.deleteMonths || STORAGE_DEF.deleteMonths); c.binDays = Math.max(BIN_MIN_DAYS, c.binDays || BIN_MIN_DAYS); return c; },
  isAdmin() { return !!(Auth.user && Auth.user.func === 'admin'); },
  /* when the file was added (older entries have no date: the id starts with the time) */
  blobAt(m) {
    if (m.at) return m.at;
    const t = parseInt(String(m.id || '').slice(1, 9), 36);
    return t > 1.4e12 && t < 4e12 ? new Date(t).toISOString() : (m.updatedAt || '');
  },
  live() { return Object.values(Store.data.blobIndex).filter(m => m && m.id && !m.purged && !m.deleted); },
  /* figures known on this device, without the relay */
  stats() {
    const live = this.live(), onDrive = live.filter(m => m.fileId || Relay.demo());
    const photos = onDrive.reduce((s, m) => s + (m.size || 0), 0);
    const since = Date.now() - 90 * 864e5;
    const recent = onDrive.filter(m => new Date(this.blobAt(m)).getTime() >= since).reduce((s, m) => s + (m.size || 0), 0);
    const first = onDrive.reduce((t, m) => Math.min(t, new Date(this.blobAt(m)).getTime() || Date.now()), Date.now());
    const months = Math.max(0.5, Math.min(3, (Date.now() - first) / (30.4 * 864e5)));
    const jobs = Store.jobs(), all = Object.values(Store.data.jobs);
    return {
      photos, nPhotos: onDrive.length, waiting: live.length - onDrive.length, small: onDrive.filter(m => m.small).length,
      data: new Blob([JSON.stringify(Store.data)]).size, perMonth: recent / months,
      active: jobs.filter(j => Store.isActive(j)).length, completed: jobs.filter(j => j.status === 'completed' && !j.archived).length,
      archived: jobs.filter(j => j.archived).length, kept: jobs.filter(j => j.keep).length, purged: all.filter(j => j.purged).length,
      bin: all.filter(j => j.deleted && !j.purged).length, total: all.length
    };
  },
  archivable(j, c) {
    return j.status === 'completed' && !j.deleted && !j.purged && !j.archived && !!j.completion && ageDays(j.completion.date) > c.archiveDays && !Store.toVerify(j) && !Store.toInform(j);
  },
  /* what "Optimise" would do now */
  plan() {
    const c = this.cfg(), idx = Store.data.blobIndex;
    const all = Object.values(Store.data.jobs).filter(j => !j.purged);
    const toArchive = all.filter(j => this.archivable(j, c));
    const waitCheck = all.filter(j => j.status === 'completed' && !j.archived && !j.deleted && j.completion && ageDays(j.completion.date) > c.archiveDays && (Store.toVerify(j) || Store.toInform(j)));
    const archived = all.filter(j => j.archived && !j.deleted);
    const doneAt = j => (j.completion && j.completion.date) || j.archived.date;
    const toDelete = this.isAdmin() ? archived.filter(j => !j.keep && ageDays(doneAt(j)) > c.deleteMonths * 30.4) : [];
    const bin = this.isAdmin() ? all.filter(j => j.deleted && ageDays(j.updatedAt) > c.binDays) : [];
    const gone = new Set([...toDelete, ...bin].map(j => j.id));
    const small = new Set();
    [...archived, ...toArchive].filter(j => !gone.has(j.id)).forEach(j => jobBlobIds(j).forEach(id => small.add(id)));
    const toCompress = c.compress ? [...small].map(id => idx[id]).filter(m => m && !m.small && !m.purged && (m.size || 0) > SMALL_PHOTO.min && /^image\/(jpeg|png|webp)/.test(m.mime || 'image/jpeg')) : [];
    // files that no job uses any more (deleted photos, deleted jobs), at least 30 days old
    const used = new Set();
    all.forEach(j => { if (!gone.has(j.id)) jobBlobIds(j).forEach(id => used.add(id)); });
    const goneFiles = new Set(); [...toDelete, ...bin].forEach(j => jobBlobIds(j, true).forEach(id => goneFiles.add(id)));
    const orphans = this.live().filter(m => !used.has(m.id) && (goneFiles.has(m.id) || ageDays(this.blobAt(m)) > 30));
    const backup = Store.cfg('backup', {});
    const notSaved = toDelete.filter(j => !backup.date || (j.updatedAt || '') > backup.date);
    return {
      c, toArchive, waitCheck, toCompress, toDelete, bin, orphans, notSaved,
      sizeCompress: toCompress.reduce((s, m) => s + (m.size || 0), 0),
      gainCompress: toCompress.reduce((s, m) => s + (m.size || 0), 0) * 0.65,
      gainDelete: orphans.reduce((s, m) => s + (m.size || 0), 0),
      work: toArchive.length + toCompress.length + toDelete.length + bin.length + orphans.length
    };
  },

  /* after each sync: archive automatically (one manager device, once a day) and drop the local copies of archived photos */
  async auto() {
    const day = todayISO();
    if (Settings.get('storageDay') === day) return;
    Settings.set('storageDay', day);
    try {
      const c = this.cfg();
      if (Auth.user && Auth.isManager() && c.autoArchive) {
        const L = Object.values(Store.data.jobs).filter(j => this.archivable(j, c));
        if (L.length) { L.forEach(j => Store.archive(j.id, true, true, false)); Store.save(); }
      }
      await this.trimLocal();
    } catch (e) { console.warn('storage auto', e); }
  },
  /* photos kept on this device: those of archived or deleted jobs are dropped (they stay on the Drive) */
  async trimLocal() {
    if (Relay.demo()) return 0;
    const keep = new Set();
    Object.values(Store.data.jobs).forEach(j => { if (!j.purged && !j.deleted && !j.archived) jobBlobIds(j, true).forEach(id => keep.add(id)); });
    let n = 0;
    for (const id of await DB.blobKeys()) {
      const m = Store.data.blobIndex[id];
      if (keep.has(id) || !m) continue;
      if (m.purged || m.deleted || m.fileId) { await DB.delBlob(id); Blobs.urls.delete(id); n++; }
    }
    return n;
  },
  async local() {
    try { const e = await navigator.storage.estimate(); return e.usage || 0; } catch (e) { return 0; }
  },
  /* space used by the whole account, read from the relay (PIN of a manager) */
  async readDrive(ask = true) {
    if (Relay.demo() || !Relay.configured()) return null;
    if (!Auth.pin && !ask) return Settings.get('driveUsage', null);
    const auth = await Auth.adminAuth(); if (!auth) return Settings.get('driveUsage', null);
    try {
      const r = await Relay.storage(auth);
      const v = { used: r.used || 0, limit: r.limit || 0, dataSize: r.dataSize || 0, permanent: !!r.permanent, at: nowISO() };
      Settings.set('driveUsage', v);
      this.retryDeletes(auth);
      return v;
    } catch (e) {
      if (e.code === 'auth') Auth.pin = null;
      if (/Unknown action/i.test(e.message)) toast(I18n.tr('Update the relay to version 2.5.0 to read the space used on the Drive (see LISEZ-MOI).'), 'err', 8000);
      else toast(e.network ? 'Network needed.' : e.message, 'err', 6000);
      return Settings.get('driveUsage', null);
    }
  },
  /* Drive files waiting to be deleted (relay not yet updated, network lost…) */
  async retryDeletes(auth) {
    const ids = Settings.get('delPending', []);
    if (!ids.length || !navigator.onLine) return;
    try { await Relay.delAtt(auth, ids); Settings.set('delPending', []); } catch (e) { /* later */ }
  },

  /* ---------- Settings card ---------- */
  async card(box) {
    const c = this.cfg(), s = this.stats(), P = this.plan(), admin = Auth.canAdmin();
    const drive = Settings.get('driveUsage', null);
    const backup = Store.cfg('backup', {});
    const cap = c.capacityGB * GB;
    const used = drive ? drive.used : s.photos + s.data;
    const pct = Math.min(100, Math.round(used / cap * 100));
    const left = cap - used;
    const monthsLeft = s.perMonth > 0 ? left / s.perMonth : 0;
    const lvl = pct >= 90 ? 'crit' : pct >= 75 ? 'warn' : 'ok';
    const other = drive ? Math.max(0, drive.used - s.photos - drive.dataSize) : 0;
    box.innerHTML = `<h2>☁ Storage on the Drive</h2>
      <div class="sto-bar ${lvl}"><span style="width:${Math.max(pct, 1)}%"></span>${drive ? `<span class="sto-app" style="width:${Math.min(100, (s.photos + drive.dataSize) / cap * 100)}%"></span>` : ''}</div>
      <p class="sto-big"><b>${fmtBytes(used)}</b> <span class="muted">${I18n.tr('used of')} ${fmtBytes(cap)} (${pct} %)</span>${drive ? '' : ` <span class="small muted">— ${I18n.tr('estimate: LCC Maintenance only')}</span>`}</p>
      <dl class="kv">
        <dt>Photos (LCC Maintenance)</dt><dd>${fmtBytes(s.photos)} · ${s.nPhotos} ${I18n.tr('file(s)')}${s.small ? ` · <span class="muted">${s.small} ${I18n.tr('made smaller')}</span>` : ''}${s.waiting ? ` · <span class="muted">${s.waiting} ${I18n.tr('not sent yet')}</span>` : ''}</dd>
        <dt>Data file</dt><dd>${fmtBytes(drive ? drive.dataSize : s.data)}</dd>
        ${drive ? `<dt>Rest of the account</dt><dd>${fmtBytes(other)} <span class="small muted">(${I18n.tr('Gmail, other Drive files, bin')})</span></dd>` : ''}
        <dt>Growth</dt><dd>${s.perMonth ? `≈ ${fmtBytes(s.perMonth)} / ${I18n.tr('month')}` + (monthsLeft > 0 && monthsLeft < 600 ? ` · ${I18n.tr(monthsLeft > 24 ? 'full in about ' + Math.round(monthsLeft / 12) + ' years' : 'full in about ' + Math.max(1, Math.round(monthsLeft)) + ' month(s)')}` : '') : '—'}</dd>
        <dt>Jobs</dt><dd>${s.active} ${I18n.tr('active')} · ${s.completed} ${I18n.tr('completed')} · ${s.archived} ${I18n.tr('archived')}${s.kept ? ` · 📌 ${s.kept} ${I18n.tr('kept')}` : ''}${s.bin ? ` · 🗑 ${s.bin} ${I18n.tr('in the bin')}` : ''}${s.purged ? ` · ${s.purged} ${I18n.tr('deleted for good')}` : ''} <span class="small muted">(${s.total} ${I18n.tr('in the data file')})</span></dd>
        <dt>Last backup</dt><dd>${backup.date ? fmtDateTime(backup.date) + ' — ' + esc(Store.userName(backup.by)) + (backup.folder ? ` <span class="small muted" translate="no">(${esc(backup.folder)})</span>` : '') : `<span class="badge late">${I18n.tr('never')}</span>`}</dd>
        <dt>This device</dt><dd id="sto-local">…</dd>
      </dl>
      ${drive ? `<p class="small muted">${I18n.tr('Drive read on')} ${fmtDateTime(drive.at)}.${drive.permanent ? '' : ' ' + I18n.tr('Deleted files go to the Drive bin for 30 days (enable the “Drive API” service of the relay to delete them at once).')}</p>` : Relay.demo() ? '' : `<p class="small muted">${I18n.tr('Tap “Read the Drive” to see the space used by the whole account.')}</p>`}
      ${pct >= 75 ? `<p class="sto-warn">⚠ ${I18n.tr('The Drive is filling up: optimise the storage, back up the archive, then delete the oldest archived jobs.')}</p>` : ''}
      <div class="btn-row mt">
        ${Relay.demo() ? '' : '<button class="btn" id="sto-read">⟳ Read the Drive</button>'}
        ${admin ? `<button class="btn ${P.work ? 'primary' : ''}" id="sto-opt">🧹 Optimise the storage${P.work ? ` (${P.work})` : ''}</button>` : ''}
        <button class="btn" id="sto-bak">💾 Back up to an external disk</button>
        <button class="btn" id="sto-trim">📱 Free space on this device</button>
      </div>
      <details class="sto-rules mt" ${admin ? '' : 'inert'}><summary>Rules${admin ? '' : ' (Staff Captain, Chief Engineer, Admin)'}</summary>
        <div class="sto-grid">
          <label for="sto-cap">Capacity of the Drive (GB)</label><input type="number" id="sto-cap" min="1" step="0.5" value="${c.capacityGB}">
          <label for="sto-ad">Archive completed jobs after (days)</label><input type="number" id="sto-ad" min="1" value="${c.archiveDays}">
          <label class="chk" for="sto-aa"><input type="checkbox" id="sto-aa" ${c.autoArchive ? 'checked' : ''}> Archive automatically (every day)</label><span></span>
          <label class="chk" for="sto-cp"><input type="checkbox" id="sto-cp" ${c.compress ? 'checked' : ''}> Make the photos of archived jobs smaller (1280 px)</label><span></span>
          <label for="sto-dm">Delete archived jobs after (months since completion)</label><input type="number" id="sto-dm" min="12" value="${c.deleteMonths}">
          <label for="sto-bd">A deleted job stays in the bin at least (days)</label><input type="number" id="sto-bd" min="7" value="${c.binDays}">
        </div>
        <p class="small muted">A job is stored two years at most after its completion, and never less than one year. Only the Admin deletes completed or archived jobs and empties the bin (“Optimise the storage”). Jobs marked “📌 Keep” are never deleted. Jobs completed but not checked, or whose guest is not informed yet, are not archived.</p>
        ${admin ? '<button class="btn primary" id="sto-save">Save the rules</button>' : ''}
      </details>`;
    this.local().then(n => { const e = $('#sto-local', box); if (e) e.textContent = fmtBytes(n) + ' ' + I18n.tr('(copy of the data and photos already viewed)'); });
    const re = () => this.card(box);
    const rd = $('#sto-read', box); if (rd) rd.onclick = async () => { rd.disabled = true; await this.readDrive(true); re(); };
    const op = $('#sto-opt', box); if (op) op.onclick = () => this.optimise(re);
    $('#sto-bak', box).onclick = () => Backup.run(re);
    $('#sto-trim', box).onclick = async () => {
      if (Relay.demo()) { toast('Demo: the photos exist only on this device.', 'err'); return; }
      if (Store.dirty) await Sync.run(false);
      const n = await this.trimLocal();
      const keep = new Set(); Store.jobs().filter(j => Store.isActive(j)).forEach(j => jobBlobIds(j).forEach(id => keep.add(id)));
      let m = 0;
      for (const id of await DB.blobKeys()) { const x = Store.data.blobIndex[id]; if (x && x.fileId && !keep.has(id)) { await DB.delBlob(id); Blobs.urls.delete(id); m++; } }
      toast(I18n.tr((n + m) + ' photo(s) removed from this device (they stay on the Drive).'), 'ok', 5000); re();
    };
    const sv = $('#sto-save', box); if (sv) sv.onclick = () => {
      const v = { capacityGB: +$('#sto-cap', box).value || STORAGE_DEF.capacityGB, archiveDays: Math.max(1, +$('#sto-ad', box).value || 30), autoArchive: $('#sto-aa', box).checked, compress: $('#sto-cp', box).checked, deleteMonths: Math.max(KEEP_MIN_MONTHS, +$('#sto-dm', box).value || STORAGE_DEF.deleteMonths), binDays: Math.max(BIN_MIN_DAYS, +$('#sto-bd', box).value || BIN_MIN_DAYS) };
      Store.setCfg('storage', v); Settings.set('storageDay', ''); toast('Rules saved', 'ok'); re();
    };
    if (Auth.pin && !Relay.demo() && (!drive || ageDays(drive.at) > 0.25)) this.readDrive(false).then(v => { if (v && (!drive || v.at !== drive.at) && box.isConnected) re(); });
  },

  /* ---------- Optimise: archive, smaller photos, delete old archived jobs and unused files ---------- */
  async optimise(done) {
    if (!Auth.canAdmin()) return;
    if (!Relay.demo() && !navigator.onLine) { toast('Network needed.', 'err'); return; }
    const P = this.plan();
    if (!P.work) { toast(I18n.tr('Nothing to optimise: the storage is in order.'), 'ok'); return; }
    const jl = L => `<ul class="sto-jobs">${L.slice(0, 40).map(j => `<li><b>${esc(j.num)}</b> ${ut(j.title || '')} <span class="muted small">${j.archived ? I18n.tr('archived') + ' ' + fmtDate(j.archived.date) : fmtDate(j.updatedAt)}</span></li>`).join('')}${L.length > 40 ? `<li class="muted">+ ${L.length - 40}…</li>` : ''}</ul>`;
    const row = (k, n, html, on = true) => n ? `<label class="sto-step"><input type="checkbox" data-s="${k}" ${on ? 'checked' : ''}><span>${html}</span></label>` : '';
    const body = el(`<div>
      ${row('arch', P.toArchive.length, `<b>${I18n.tr('Archive ' + P.toArchive.length + ' completed job(s)')}</b><br><span class="small muted">${I18n.tr('completed more than ' + P.c.archiveDays + ' days ago')}</span>`)}
      ${row('comp', P.toCompress.length, `<b>${I18n.tr('Make ' + P.toCompress.length + ' photo(s) of archived jobs smaller')}</b><br><span class="small muted">${fmtBytes(P.sizeCompress)} → ≈ ${fmtBytes(P.sizeCompress - P.gainCompress)}</span>`)}
      ${row('del', P.toDelete.length, `<b>${I18n.tr('Delete ' + P.toDelete.length + ' archived job(s) older than ' + P.c.deleteMonths + ' months')}</b> <span class="small muted">${I18n.tr('(not marked “Keep”)')}</span>${P.notSaved.length ? `<br><span class="badge late">⚠ ${I18n.tr(P.notSaved.length + ' not in the last backup')}</span>` : ''}<details><summary class="small">${I18n.tr('See the list')}</summary>${jl(P.toDelete)}</details>`, !P.notSaved.length)}
      ${row('bin', P.bin.length, `<b>${I18n.tr('Empty the bin: ' + P.bin.length + ' job(s) deleted more than ' + P.c.binDays + ' days ago')}</b><details><summary class="small">${I18n.tr('See the list')}</summary>${jl(P.bin)}</details>`)}
      ${row('files', P.orphans.length, `<b>${I18n.tr('Delete ' + P.orphans.length + ' file(s) no longer used')}</b><br><span class="small muted">${I18n.tr('deleted photos and photos of the deleted jobs')} · ${fmtBytes(P.gainDelete)}</span>`)}
      ${P.waitCheck.length ? `<p class="small muted">ℹ ${I18n.tr(P.waitCheck.length + ' completed job(s) wait for the manager check or the guest information: not archived.')}</p>` : ''}
      <p class="small muted">${I18n.tr('Deleting cannot be undone: back up to an external disk first.')}</p>
    </div>`);
    let go = false;
    openModal({ title: '🧹 Optimise the storage', body, cls: 'wide', actions: [{ label: 'Cancel' }, { label: '💾 Back up first', onClick: () => { Backup.run(done); } }, { label: 'Start', cls: 'primary', onClick: () => { go = true; } }], onClose: () => go && this.runOptimise(P, $$('[data-s]', body).filter(i => i.checked).map(i => i.dataset.s), done) });
    // deleting files that a step will create (photos of jobs deleted now) follows the "files" step
    const del = $('[data-s=del]', body), bin = $('[data-s=bin]', body), files = $('[data-s=files]', body);
    [del, bin].forEach(x => x && x.addEventListener('change', () => { if (x.checked && files) files.checked = true; }));
  },
  async runOptimise(P, steps, done) {
    const has = k => steps.includes(k);
    if (has('del') || has('bin')) {
      const n = (has('del') ? P.toDelete.length : 0) + (has('bin') ? P.bin.length : 0);
      if (n && !(await confirmBox(I18n.tr(n + ' job(s) will be deleted for good, with their photos. Continue?'), 'Delete', true))) return;
    }
    let auth = null;
    if (!Relay.demo() && (has('comp') || has('del') || has('bin') || has('files'))) { auth = await Auth.adminAuth(); if (!auth) return; }
    let stop = false;
    const prog = el(`<div><p id="op-t">…</p><div class="sto-bar"><span id="op-b" style="width:0%"></span></div><p class="small muted" id="op-s"></p></div>`);
    const pm = openModal({ title: '🧹 Optimise the storage', body: prog, actions: [{ label: 'Stop', onClick: () => { stop = true; return false; } }] });
    const say = (t, i, n) => { $('#op-t', prog).textContent = I18n.tr(t); $('#op-b', prog).style.width = (n ? Math.round(i / n * 100) : 100) + '%'; $('#op-s', prog).textContent = n ? i + ' / ' + n : ''; };
    const res = { arch: 0, comp: 0, saved: 0, del: 0, files: 0, freed: 0, errors: 0 };
    const oldFiles = [];
    try {
      if (has('arch')) { say('Archiving the completed jobs…', 0, 0); P.toArchive.forEach(j => Store.archive(j.id, true, false, false)); res.arch = P.toArchive.length; Store.save(); }
      if (has('comp')) {
        const L = P.toCompress;
        for (let i = 0; i < L.length && !stop; i++) {
          say('Making the photos smaller…', i, L.length);
          const meta = Store.data.blobIndex[L[i].id];
          try {
            const local = await DB.getBlob(meta.id);
            const src = local || (meta.fileId && !Relay.demo() ? await Relay.getAtt(meta.fileId) : null);
            if (!src) { res.errors++; continue; }
            const small = await compressImage(src, SMALL_PHOTO.max, SMALL_PHOTO.q);
            if (!small || small.size > src.size * 0.85) { meta.small = true; meta.updatedAt = nowISO(); continue; }
            if (meta.fileId && !Relay.demo()) {
              const fid = await Relay.putAtt(meta.id, small, meta.name);
              oldFiles.push(meta.fileId); meta.fileId = fid;
            }
            res.saved += (meta.size || src.size) - small.size;
            meta.size = small.size; meta.mime = 'image/jpeg'; meta.small = true; meta.updatedAt = nowISO();
            if (local || Relay.demo()) { await DB.putBlob(meta.id, small); Blobs.urls.delete(meta.id); }
            res.comp++;
          } catch (e) { console.warn(e); res.errors++; if (e.network) break; }
          if (i % 10 === 9) Store.save();
        }
        Store.save();
      }
      if (!stop && (has('del') || has('bin'))) {
        say('Deleting the old jobs…', 0, 0);
        const L = [...(has('del') ? P.toDelete : []), ...(has('bin') ? P.bin : [])];
        // their files are deleted with the "files" step
        L.forEach(j => { jobBlobIds(j, true).forEach(id => { const m = Store.data.blobIndex[id]; if (m && !P.orphans.includes(m)) P.orphans.push(m); }); Store.purgeJob(j.id); });
        res.del = L.length; Store.save();
      }
      if (!stop && (has('files') || has('del') || has('bin'))) {
        say('Deleting the files no longer used…', 0, 0);
        const used = new Set(); Object.values(Store.data.jobs).forEach(j => { if (!j.purged) jobBlobIds(j).forEach(id => used.add(id)); });
        for (const m0 of P.orphans) {
          const m = Store.data.blobIndex[m0.id];
          if (!m || used.has(m.id) || m.purged) continue;
          if (m.fileId) oldFiles.push(m.fileId);
          res.freed += m.size || 0; res.files++;
          Object.assign(m, { fileId: null, size: 0, name: '', purged: nowISO(), deleted: true, updatedAt: nowISO() });
          await DB.delBlob(m.id); Blobs.urls.delete(m.id);
        }
        Store.save();
      }
      // the new state goes to the relay first, then the old files are deleted from the Drive
      let driveMsg = '';
      if (!Relay.demo()) {
        say('Sending to the Drive…', 0, 0);
        await Sync.run(false);
        if (oldFiles.length) {
          const pend = Settings.get('delPending', []).concat(oldFiles);
          Settings.set('delPending', pend);
          try { const r = await Relay.delAtt(auth, pend); Settings.set('delPending', []); if (!r.permanent) driveMsg = I18n.tr('The deleted files stay 30 days in the Drive bin.'); }
          catch (e) { driveMsg = /Unknown action/i.test(e.message) ? I18n.tr('Update the relay to version 2.5.0: the old files will then be deleted from the Drive.') : I18n.tr('The old files will be deleted from the Drive next time.'); }
        }
      }
      pm.close();
      const lines = [res.arch && I18n.tr(res.arch + ' job(s) archived'), res.comp && I18n.tr(res.comp + ' photo(s) made smaller') + ' (−' + fmtBytes(res.saved) + ')', res.del && I18n.tr(res.del + ' job(s) deleted'), res.files && I18n.tr(res.files + ' file(s) deleted') + ' (−' + fmtBytes(res.freed) + ')', res.errors && I18n.tr(res.errors + ' photo(s) could not be read'), stop && I18n.tr('Stopped before the end.'), driveMsg].filter(Boolean);
      openModal({ title: '✔ Storage optimised', body: `<ul>${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`, actions: [{ label: 'OK', cls: 'primary' }] });
    } catch (e) {
      pm.close(); console.error(e); toast(e.message || String(e), 'err', 8000);
    }
    done && done();
  }
};

/* ---------- Backup to an external disk ----------
   In Chrome / Edge on a PC the backup is written into a folder chosen on the disk: "LCC Maintenance - backup"
   with the photos (only the new ones are copied the next time), the data (.json), the job list (.xlsx) and
   index.html, a page that shows every job saved with its photos, without the app (it keeps the jobs deleted since).
   Elsewhere a .zip file is downloaded. */
const Backup = {
  folder: 'LCC Maintenance - backup',
  supported() { return typeof window.showDirectoryPicker === 'function'; },
  run(done) {
    const s = DriveSpace.stats(), arch = Store.jobs().filter(j => j.archived).length;
    const body = el(`<div>
      <p>${I18n.tr('Saves the jobs and their photos on an external hard disk (or a USB key), to keep an archive outside the Drive.')}</p>
      <div class="chips" id="bk-sc"><button class="chip on" data-v="all">${I18n.tr('All the jobs')} (${Store.jobs().length})</button><button class="chip" data-v="arch">${I18n.tr('Archived jobs only')} (${arch})</button></div>
      <label class="chk mt"><input type="checkbox" id="bk-ph" checked> ${I18n.tr('With the photos')} <span class="muted small">(${I18n.tr('up to')} ${fmtBytes(s.photos)})</span></label>
      ${this.supported() ? `<p class="small muted">${I18n.tr('Choose the disk, or a folder on it: a folder “' + this.folder + '” is made there. The next backups only add what is new. Open its index.html to look at the jobs without the app.')}</p>`
        : `<p class="small sto-warn">${I18n.tr('This browser cannot write into a folder: a .zip file is downloaded. For a full backup with the photos, use Chrome or Edge on a PC.')}</p>`}
    </div>`);
    let scope = 'all', go = false;
    $$('#bk-sc .chip', body).forEach(c => c.onclick = () => { scope = c.dataset.v; $$('#bk-sc .chip', body).forEach(x => x.classList.toggle('on', x === c)); });
    openModal({ title: '💾 Back up to an external disk', body, actions: [{ label: 'Cancel' }, { label: this.supported() ? '📁 Choose the disk…' : '⬇ Download the .zip', cls: 'primary', onClick: () => { go = true; } }],
      onClose: () => go && this.start(scope, $('#bk-ph', body).checked).then(() => done && done()) });
  },
  async start(scope, withPhotos) {
    const jobs = Store.jobs().concat(Store.jobs({ deleted: true })).filter(j => scope === 'all' ? true : j.archived);
    if (!jobs.length) { toast('No job to save.', 'err'); return; }
    let dir = null;
    if (this.supported()) {
      try { dir = await window.showDirectoryPicker({ id: 'lcc-backup', mode: 'readwrite', startIn: 'desktop' }); }
      catch (e) { if (e.name !== 'AbortError') toast(e.message, 'err', 6000); return; }
      if (dir.name !== this.folder) dir = await dir.getDirectoryHandle(this.folder, { create: true });
    }
    let stop = false;
    const prog = el(`<div><p id="bk-t">…</p><div class="sto-bar"><span id="bk-b" style="width:0%"></span></div><p class="small muted" id="bk-s"></p></div>`);
    const pm = openModal({ title: '💾 Backup', body: prog, actions: [{ label: 'Stop', onClick: () => { stop = true; return false; } }] });
    const say = (t, i, n) => { $('#bk-t', prog).textContent = I18n.tr(t); $('#bk-b', prog).style.width = (n ? Math.round(i / n * 100) : 100) + '%'; $('#bk-s', prog).textContent = n ? i + ' / ' + n : ''; };
    const zip = [];
    const write = async (path, content) => {
      if (!dir) { zip.push([this.folder + '/' + path, typeof content === 'string' ? content : new Uint8Array(await content.arrayBuffer())]); return; }
      const parts = path.split('/'); let d = dir;
      for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p, { create: true });
      const fh = await d.getFileHandle(parts.pop(), { create: true });
      const w = await fh.createWritable(); await w.write(content); await w.close();
    };
    const exists = async path => {
      if (!dir) return false;
      try { const parts = path.split('/'); let d = dir; for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p); const f = await (await d.getFileHandle(parts.pop())).getFile(); return f.size > 0; } catch (e) { return false; }
    };
    const readText = async path => {
      try { const parts = path.split('/'); let d = dir; for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p); return await (await (await d.getFileHandle(parts.pop())).getFile()).text(); } catch (e) { return ''; }
    };
    const ext = m => /png/.test(m.mime || '') ? '.png' : /webp/.test(m.mime || '') ? '.webp' : /pdf/.test(m.mime || '') ? '.pdf' : '.jpg';
    const fileOf = id => { const m = Store.data.blobIndex[id]; return m ? 'photos/' + id + ext(m) : ''; };
    let nPh = 0, newPh = 0, miss = 0;
    try {
      // 1. photos (only those not yet on the disk)
      if (withPhotos) {
        const ids = [...new Set(jobs.flatMap(j => jobBlobIds(j)))];
        for (let i = 0; i < ids.length && !stop; i++) {
          say('Copying the photos…', i, ids.length);
          const id = ids[i], m = Store.data.blobIndex[id], path = fileOf(id);
          if (!m || !path) continue;
          nPh++;
          if (await exists(path)) continue;
          try {
            const b = (await DB.getBlob(id)) || (m.fileId && !Relay.demo() ? await Relay.getAtt(m.fileId) : null);
            if (!b) { miss++; continue; }
            await write(path, b); newPh++;
          } catch (e) { console.warn(e); miss++; if (e.network) break; }
        }
      }
      if (stop) { pm.close(); toast('Backup stopped: run it again to finish (what is copied is kept).', 'err', 7000); return; }
      // 2. the jobs: added to those of the previous backups (a job deleted from the app stays in the backup)
      say('Writing the job list…', 0, 0);
      const prev = dir ? await readText('data/jobs.js') : '';
      let saved = {};
      if (prev) { try { saved = JSON.parse(prev.replace(/^[^{]*/, '').replace(/;\s*$/, '')).jobs || {}; } catch (e) { saved = {}; } }
      jobs.forEach(j => {
        if (j.purged) return;
        saved[j.id] = {
          num: j.num, title: j.title, status: I18n.tr(STATUSES[j.status] ? STATUSES[j.status].label : j.status), deleted: !!j.deleted, archived: j.archived ? j.archived.date : '',
          trade: j.trade ? funcLabel(j.trade) : '', cat: (jobCat(j) || '').toUpperCase(), place: [j.loc ? lieuText(j.loc) : '', jobCabins(j).length ? I18n.tr('Cabins') + ' ' + jobCabins(j).join(' ') : '', (j.spaces || []).map(z => z.name).join(', ')].filter(Boolean).join(' · '),
          reported: j.reportedAt || '', reporter: j.reporter || Store.userName(j.createdBy), description: j.description || '', instructions: j.instructions || '',
          completed: j.completion ? j.completion.date : '', work: j.completion ? [j.completion.work, j.completion.parts ? I18n.tr('Parts used') + ' : ' + j.completion.parts : ''].filter(Boolean).join('\n') : '',
          by: j.completion ? Store.userName(j.completion.by) : '', checklist: (j.checklist || []).map(i => (i.done ? '☑ ' : '☐ ') + ckText(i)),
          journal: (j.journal || []).map(e => ({ d: e.date, a: e.author || '', t: e.text || '' })),
          photos: withPhotos ? jobBlobIds(j).map(fileOf).filter(Boolean) : [], updated: j.updatedAt || ''
        };
      });
      const made = nowISO();
      await write('data/jobs.js', 'window.LCC_BACKUP = ' + JSON.stringify({ made, ship: 'Le Commandant Charcot', jobs: saved }).replace(/</g, '\\u003c') + ';');
      // 3. raw data of this backup (to restore if ever needed) + the job list in Excel
      const blobIndex = {}; jobs.forEach(j => jobBlobIds(j, true).forEach(id => { blobIndex[id] = Store.data.blobIndex[id]; }));
      await write('data/lcc-maintenance-data-' + todayISO() + '.json', JSON.stringify({ app: APP_NAME, version: APP_VERSION, made, scope, jobs: Object.fromEntries(jobs.map(j => [j.id, j])), users: Store.data.users, shared: Store.data.shared, blobIndex }, null, 1));
      await write('LCC Maintenance - jobs.xlsx', Cruises.excelBlob(jobs.filter(j => !j.purged && !j.deleted), 'LCC Maintenance — ' + I18n.tr('backup') + ' ' + todayISO()));
      await write('index.html', this.viewer());
      if (!dir) downloadBlob(Zip.build(zip), safeFileName('LCC Maintenance backup ' + todayISO()) + '.zip');
      Store.setCfg('backup', { date: made, by: Auth.user ? Auth.user.id : '', jobs: Object.keys(saved).length, photos: nPh, scope, folder: dir ? dir.name : 'zip' });
      pm.close();
      openModal({ title: '✔ Backup done', body: `<ul><li>${esc(I18n.tr(Object.keys(saved).length + ' job(s) in the backup'))}</li>${withPhotos ? `<li>${esc(I18n.tr(nPh + ' photo(s), ' + newPh + ' new'))}</li>` : ''}${miss ? `<li class="late">${esc(I18n.tr(miss + ' photo(s) could not be read (network?): run the backup again.'))}</li>` : ''}</ul>${dir ? `<p class="small muted">${esc(I18n.tr('Open index.html in the folder to look at the jobs without the app.'))}</p>` : ''}`, actions: [{ label: 'OK', cls: 'primary' }] });
    } catch (e) {
      pm.close(); console.error(e); toast(I18n.tr('Backup failed:') + ' ' + (e.message || e), 'err', 8000);
    }
  },
  /* index.html of the backup: a page without the app, which reads data/jobs.js */
  viewer() {
    const T = k => esc(I18n.tr(k)), J = k => JSON.stringify(I18n.tr(k)).replace(/</g, '\\u003c');
    return `<!DOCTYPE html><html lang="${I18n.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LCC Maintenance — ${T('backup')}</title>
<style>body{font:15px/1.45 system-ui,Segoe UI,Arial,sans-serif;margin:0;color:#14233a;background:#f3f6f9}header{background:#0c2340;color:#fff;padding:14px 20px}header h1{margin:0;font-size:20px}header p{margin:2px 0 0;opacity:.8;font-size:13px}
main{display:grid;grid-template-columns:minmax(320px,1fr) 1.3fr;gap:16px;padding:16px}@media(max-width:900px){main{grid-template-columns:1fr}}.bar{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}input,select{font:inherit;padding:7px 10px;border:1px solid #c8d2dc;border-radius:8px;background:#fff}input{flex:1;min-width:200px}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:10px;overflow:hidden}td,th{padding:7px 9px;border-bottom:1px solid #e3e9ef;text-align:left;vertical-align:top;font-size:14px}th{background:#e8eef4;font-size:12px;text-transform:uppercase;letter-spacing:.03em}tr.j{cursor:pointer}td:first-child,td:last-child{white-space:nowrap}tr.j:hover,tr.on{background:#eef5ff}.m{color:#677;font-size:12px}.del{color:#b3261e}
#d{background:#fff;border-radius:10px;padding:16px 18px;align-self:start;position:sticky;top:12px;max-height:calc(100vh - 40px);overflow:auto}#d h2{margin:.1em 0 .4em}dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 14px;margin:0 0 10px}dt{color:#677}dd{margin:0;white-space:pre-wrap}.ph{display:flex;flex-wrap:wrap;gap:8px}.ph img{width:180px;height:135px;object-fit:cover;border-radius:8px;cursor:zoom-in}.jr{border-top:1px solid #e3e9ef;padding:6px 0;white-space:pre-wrap;font-size:14px}</style></head>
<body><header><h1>LCC Maintenance — ${T('backup')}</h1><p id="made"></p></header><main><div><div class="bar"><input id="q" type="search" placeholder="${T('Search (number, title, place, text…)')}"><select id="y"></select></div><table><thead><tr><th>${T('No.')}</th><th>${T('Job')}</th><th>${T('Status')}</th><th>${T('Reported')}</th></tr></thead><tbody id="l"></tbody></table></div><div id="d"><p class="m">${T('Choose a job in the list.')}</p></div></main>
<script src="data/jobs.js"></script><script>
var B=window.LCC_BACKUP||{jobs:{}},J=Object.keys(B.jobs).map(function(k){return B.jobs[k]}).sort(function(a,b){return (b.reported||'').localeCompare(a.reported||'')});
function e(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}function d(s){return s?new Date(s).toLocaleDateString('${I18n.locale()}',{day:'2-digit',month:'short',year:'numeric'}):''}
document.getElementById('made').textContent=${J('Le Commandant Charcot — last backup:')}+' '+(B.made?new Date(B.made).toLocaleString('${I18n.locale()}'):'')+' — '+J.length+' '+${J('job(s)')};
var ys={};J.forEach(function(j){ys[(j.reported||'').slice(0,4)]=1});var Y=document.getElementById('y');Y.innerHTML='<option value="">'+${J('All years')}+'</option>'+Object.keys(ys).sort().reverse().map(function(y){return '<option>'+y+'</option>'}).join('');
function list(){var q=document.getElementById('q').value.toLowerCase(),y=Y.value;document.getElementById('l').innerHTML=J.filter(function(j){return(!y||(j.reported||'').slice(0,4)===y)&&(!q||[j.num,j.title,j.place,j.trade,j.description,j.work,j.reporter].join(' ').toLowerCase().indexOf(q)>=0)}).map(function(j){return '<tr class="j" data-n="'+e(j.num)+'"><td><b>'+e(j.num)+'</b></td><td>'+e(j.title)+'<div class="m">'+e(j.place)+(j.trade?' · '+e(j.trade):'')+'</div></td><td>'+e(j.status)+(j.deleted?' <span class="del">✕</span>':'')+'</td><td>'+d(j.reported)+'</td></tr>'}).join('')}
document.getElementById('l').onclick=function(ev){var t=ev.target.closest('tr.j');if(!t)return;[].forEach.call(document.querySelectorAll('tr.on'),function(x){x.classList.remove('on')});t.classList.add('on');var j=J.filter(function(x){return x.num===t.dataset.n})[0];show(j)};
function show(j){var r=function(k,v){return v?'<dt>'+k+'</dt><dd>'+e(v)+'</dd>':''};document.getElementById('d').innerHTML='<div class="m">'+e(j.num)+(j.deleted?' · <span class="del">'+${J('DELETED')}+'</span>':'')+'</div><h2>'+e(j.title)+'</h2><dl>'+r(${J('Status')},j.status)+r(${J('Person in charge')},j.trade)+r(${J('Category')},j.cat)+r(${J('Location')},j.place)+r(${J('Reported by')},j.reporter+' — '+d(j.reported))+r(${J('Description')},j.description)+r(${J('Instructions')},j.instructions)+r(${J('Completed')},j.completed?d(j.completed)+(j.by?' — '+j.by:''):'')+r(${J('Work done')},j.work)+r(${J('Checklist')},(j.checklist||[]).join('\\n'))+r(${J('Archived')},d(j.archived))+'</dl>'+((j.photos||[]).length?'<div class="ph">'+j.photos.map(function(p){return '<a href="'+e(p)+'" target="_blank"><img loading="lazy" src="'+e(p)+'" alt=""></a>'}).join('')+'</div>':'')+'<h3>'+${J('History')}+'</h3>'+(j.journal||[]).map(function(x){return '<div class="jr"><span class="m">'+new Date(x.d).toLocaleString('${I18n.locale()}')+' · '+e(x.a)+'</span><br>'+e(x.t)+'</div>'}).join('')}
document.getElementById('q').oninput=list;Y.onchange=list;list();
</script></body></html>`;
  }
};
