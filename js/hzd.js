/* HZD — Hotel Zero Defaut (2.12.0, meeting tools 2.13.0): follow-up of the HZD jobs like the ship's monthly report
   "HZD LCC <month> <year>.xlsx": job order, requisition, purchase order, global status, comments.
   The page shows only the HZD jobs, in the sections of the report; it exports the same sheet (Excel, PDF)
   and reads it back to create or update the jobs. */
'use strict';

const HZD_DEPTS = { hotel: 'HOTEL', deck: 'DECK', engine: 'ENGINE' };
const HZD_GLOBAL = ['In progress', 'No progress', 'Cancelled'];
const HZD_REQ_STATUS = ['Draft', 'Requisition', 'RFQ/Tender', 'Quoted', 'All quoted', 'Partially ordered', 'Ordered', 'Transfer in progress', 'Transferred', 'On hold', 'Cancelled'];
const HZD_PO_STATUS = ['Prepared', 'Ordered', 'Sent to vessel', 'Received forwarder', 'Partially received', 'Fully received', 'Over supplied', 'Cancelled'];
const HZD_DELETE = ['staff_captain', 'chief_engineer', 'hotel_manager']; // the only profiles that may delete an HZD job
const HZD_FIELDS = ['dept', 'jobOrder', 'req', 'reqDate', 'reqStatus', 'po', 'poDate', 'poStatus', 'global', 'comment'];
const HZD_HEAD = ['Date of creation', 'Job Order', 'Subject', 'Requisition', 'Date of Req', 'Status', 'Purchase Order', 'Date of PO', 'Status', 'Global status', 'Comments'];
const HZD_TITLE = 'HOTEL ZERO DEFAUT MONTHLY REPORT - LE COMMANDANT CHARCOT';
const HZD_DD = /\bDD\s?-?\s?(20)?\d{2}\b|dry\s?-?dock|technical stop|arr[eê]t technique|\bAT\s?(job\s?)?20\d\d\b/i; // dry dock / technical stop
const HZD_MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

const Hzd = {
  preset: false, // "New HZD" on the HZD page: the form opens with the category already chosen
  f: { dept: '', q: '', global: '', req: '', po: '', dd: false }, // filters of the page
  view: '',      // 'report' (Excel style) · 'jobs' (LCC Maintenance style) · 'prep' (meeting preparation)
  stale: +localStorage.getItem('lcc-hzd-stale') || 3, // months without progress
  cfg() { return Store.cfg('hzd', { lastMeeting: '', meeting: '' }); },
  meeting() { return this.cfg().meeting || todayISO(); },
  monthLabel(iso) { return iso ? HZD_MONTHS[+iso.slice(5, 7) - 1] + ' ' + iso.slice(0, 4) : ''; },
  monthNice(iso) { const m = this.monthLabel(iso); return m ? m[0] + m.slice(1).toLowerCase() : ''; },
  of(j) { return (j && j.hzd) || {}; },
  jobs() { return Store.jobs().filter(j => jobCat(j) === 'hzd'); },
  created(j) { return String(j.reportedAt || j.createdAt || '').slice(0, 10); },
  closed(j) { return j.status === 'completed' || this.of(j).global === 'Cancelled'; },
  closedDate(j) { return String((j.completion && j.completion.date) || j.updatedAt || '').slice(0, 10); },
  globalText(j) { return this.of(j).global || (j.status === 'completed' ? 'Closed' : ''); },

  /* the four sections of the report */
  sections(keep = null) {
    const c = this.cfg(), last = c.lastMeeting || '', meet = this.meeting();
    const L = this.jobs().filter(j => !keep || keep(j)).sort((a, b) => this.created(a).localeCompare(this.created(b)) || String(a.num).localeCompare(String(b.num)));
    const open = L.filter(j => !this.closed(j));
    const during = open.filter(j => this.created(j) >= meet);
    const since = open.filter(j => last && this.created(j) > last && this.created(j) < meet);
    const pending = open.filter(j => !during.includes(j) && !since.includes(j));
    const closed = L.filter(j => this.closed(j) && (!last || this.closedDate(j) > last));
    return [
      { key: 'pending', title: 'PENDING SUBJECT', jobs: pending },
      { key: 'since', title: 'CREATED SINCE LAST MEETING' + (last ? ' (' + this.monthNice(last) + ')' : ''), jobs: since },
      { key: 'during', title: 'CREATED DURING THIS MEETING', jobs: during },
      { key: 'closed', title: 'CLOSED SINCE LAST MEETING', jobs: closed }
    ];
  },
  /* red = changed since the last meeting; when the meeting was closed today, since the minute of the closing */
  since(iso) { const c = this.cfg(); if (!c.lastMeeting || !iso) return false; return c.lastAt ? String(iso) > c.lastAt : String(iso).slice(0, 10) > c.lastMeeting; },
  /* a job created since the last meeting: its whole line is red, as in the ship's file */
  fresh(j) { const last = this.cfg().lastMeeting || '', d = this.created(j); return !!last && !this.closed(j) && (d > last || (d === last && this.since(j.createdAt))); },
  /* comments: everybody may add one; each keeps its author and its date */
  note(text) { const u = Auth.user || {}; return { id: uid('hn'), text: String(text).trim(), by: u.id || '', name: u.id ? uName(u) : '', func: u.func || '', title: u.title || '', at: nowISO() }; },
  noteHead(n) {
    const d = String(n.at || '').slice(0, 10), f = n.title || (n.func ? funcLabel(n.func) : '');
    return (d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) + ' ' : '') + (n.name && f && n.name !== f ? n.name + ' (' + f + ')' : n.name || f || '?') + ': ';
  },
  addNote(id, text) {
    const j = Store.job(id); if (!j || !String(text).trim()) return;
    j.hzdNotes = (j.hzdNotes || []).concat(this.note(text));
    j.updatedAt = nowISO();
    j.journal.push(Store.entry('comment', 'HZD — ' + String(text).trim()));
    Store.save();
  },
  /* the Comments cell: the text of the report, then the comments in date order; red = since the last meeting */
  parts(j) {
    const h = this.of(j), at = h.at || {}, out = [], fresh = this.fresh(j);
    if (h.comment) out.push({ text: h.comment, red: fresh || this.since(at.comment) });
    (j.hzdNotes || []).filter(n => n && !n.deleted && n.text).forEach(n => out.push({ text: this.noteHead(n) + n.text, red: fresh || this.since(n.at) }));
    return out;
  },
  partsHTML(P) { return P.map(p => `<span class="${p.red ? 'red' : 'blk'}">${esc(p.text)}</span>`).join('\n'); },
  pick(list, v) { const k = norm(v).replace(/\s+/g, ' ').trim(); return list.find(x => norm(x) === k) || String(v || '').trim(); },
  /* the 11 cells of a job, in the order of the report; red = changed since the last meeting */
  row(j) {
    const h = this.of(j), at = h.at || {};
    const fresh = this.fresh(j), red = k => fresh || this.since(at[k]);
    const P = this.parts(j);
    return [
      { v: this.created(j), date: true, red: fresh }, { v: h.jobOrder || '', red: red('jobOrder') }, { v: j.title || '', red: fresh },
      { v: h.req || '', red: red('req') }, { v: h.reqDate || '', date: true, red: red('reqDate') }, { v: h.reqStatus || '', red: red('reqStatus') },
      { v: h.po || '', red: red('po') }, { v: h.poDate || '', date: true, red: red('poDate') }, { v: h.poStatus || '', red: red('poStatus') },
      { v: this.globalText(j), red: red('global') }, { v: P.map(p => p.text).join('\n'), parts: P }
    ];
  },

  /* ---------- several requisitions / purchase orders on one job ---------- */
  /* one line each in the app; in the report they are written one under the other in the same cell, as in the ship's file */
  lines(h, k) {
    if (Array.isArray(h[k + 's'])) return h[k + 's'].filter(x => x && (x.no || x.date || x.status));
    const s = v => String(v || '').split('\n').map(x => x.trim());
    const a = s(h[k]), d = s(h[k + 'Date']), t = s(h[k + 'Status']), out = [];
    for (let i = 0; i < Math.max(a.length, d.length, t.length); i++) if (a[i] || d[i] || t[i]) out.push({ no: a[i] || '', date: d[i] || '', status: t[i] || '' });
    return out;
  },
  /* the three cells of each group (number, date, status) follow the lines */
  flat(h) {
    ['req', 'po'].forEach(k => {
      const L = this.lines(h, k), col = f => L.map(x => x[f] || '').join('\n').replace(/\n+$/, '');
      h[k + 's'] = L; h[k] = col('no'); h[k + 'Date'] = col('date'); h[k + 'Status'] = col('status');
    });
    return h;
  },
  isDate(d) { return /^\d{4}-\d\d-\d\d$/.test(d || ''); },
  dmy(v) { return String(v || '').split('\n').map(d => this.isDate(d) ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : d).join('\n'); },
  dShow(v) { return String(v || '').split('\n').map(d => this.isDate(d) ? fmtDate(d) : d).join('\n'); },

  /* ---------- fields in the job form and in the follow-up window ---------- */
  lineHTML(k, x = {}, first = false) {
    const R = k === 'req', list = R ? HZD_REQ_STATUS : HZD_PO_STATUS, id = s => first ? ` id="hz-${R ? 'rq' : 'po'}${s}"` : '', v = x.status || '', iso = this.isDate(x.date);
    return `<div class="hz-line">
      <div><label class="f">${R ? 'Requisition' : 'Purchase Order'}</label><input type="text" class="no"${id('')} value="${esc(x.no || '')}" placeholder="${R ? '0887-2026R-0000' : '0887-26-0000'}" translate="no"></div>
      <div><label class="f">${R ? 'Date of the requisition' : 'Date of the purchase order'}</label><input type="date" class="dt"${id('d')} value="${iso ? x.date : ''}" data-raw="${iso ? '' : esc(x.date || '')}"></div>
      <div><label class="f">${R ? 'Status of the requisition' : 'Status of the purchase order'}</label><select class="st"${id('s')} translate="no"><option value="">—</option>${(v && !list.includes(v) ? [v] : []).concat(list).map(o => `<option value="${esc(o)}" ${v === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></div>
      <button type="button" class="btn sm ghost hz-del" title="Remove this line">✕</button></div>`;
  },
  linesHTML(k, L) { return (L.length ? L : [{}]).map((x, i) => this.lineHTML(k, x, !i)).join(''); },
  formHTML(h = {}, j = null) {
    const P = j ? this.parts(j) : (h.comment ? [{ text: h.comment }] : []);
    return `<p class="hzd-h"><b>HZD — Hotel Zero Defaut</b></p>
      <label class="f">Department *</label>
      <div class="chips" id="hz-dept">${Object.entries(HZD_DEPTS).map(([k, l]) => `<button type="button" class="chip ${h.dept === k ? 'on' : ''}" data-v="${k}" translate="no">${l}</button>`).join('')}</div>
      <div class="hzd-grid">
        <div><label class="f" for="hz-jo">Job Order</label><input type="text" id="hz-jo" value="${esc(h.jobOrder || '')}" placeholder="0887-2026WO-00000" translate="no"></div>
        <div><label class="f" for="hz-gl">Global status</label><select id="hz-gl" translate="no"><option value="">—</option>${(h.global && !HZD_GLOBAL.includes(h.global) ? [h.global] : []).concat(HZD_GLOBAL).map(g => `<option value="${g}" ${h.global === g ? 'selected' : ''}>${g}</option>`).join('')}</select></div>
      </div>
      ${['req', 'po'].map(k => `<div class="hzd-lines ${k}" data-k="${k}">${this.linesHTML(k, this.lines(h, k))}<button type="button" class="btn sm ghost hz-add">${k === 'req' ? '＋ Another requisition' : '＋ Another purchase order'}</button></div>`).join('')}
      <label class="f" for="hz-cm">Comments <span class="muted small">(shown in the Excel and PDF report, with the name and the date)</span></label>
      ${P.length ? `<div class="hzd-notes" translate="no">${this.partsHTML(P)}</div>` : ''}
      <textarea id="hz-cm" translate="no" placeholder="${esc(I18n.tr('Add a comment…'))}"></textarea>`;
  },
  readLines(root, k) { return $$(`.hzd-lines[data-k="${k}"] .hz-line`, root).map(d => { const dt = $('.dt', d); return { no: $('.no', d).value.trim(), date: dt.value || dt.dataset.raw || '', status: $('.st', d).value }; }); },
  bind(root) {
    if (!root) return;
    $$('#hz-dept .chip', root).forEach(c => c.onclick = () => $$('#hz-dept .chip', root).forEach(x => x.classList.toggle('on', x === c)));
    if (root._hz) return;
    root._hz = true;
    root.addEventListener('click', e => {
      const add = e.target.closest('.hz-add'), del = e.target.closest('.hz-del');
      if (!add && !del) return;
      const box = (add || del).closest('.hzd-lines'), k = box.dataset.k;
      const L = $$('.hz-line', box).map((d, i) => ({ d, x: this.readLines(root, k)[i] })).filter(o => !del || o.d !== del.closest('.hz-line')).map(o => o.x);
      if (add) L.push({});
      $$('.hz-line', box).forEach(d => d.remove());
      $('.hz-add', box).insertAdjacentHTML('beforebegin', this.linesHTML(k, L));
      if (add) $$('.hz-line .no', box).pop().focus();
    });
  },
  /* values of the form; the time of each change is kept ("update in red" of the report) */
  read(root, old = {}) {
    const g = id => { const e = $('#' + id, root); return e ? e.value.trim() : ''; };
    const on = $('#hz-dept .chip.on', root);
    const h = this.flat({ dept: on ? on.dataset.v : '', jobOrder: g('hz-jo'), reqs: this.readLines(root, 'req'), pos: this.readLines(root, 'po'), global: g('hz-gl'), comment: old.comment || '' });
    return { h: this.stamp(h, old), note: g('hz-cm') };
  },
  stamp(h, old = {}) {
    const at = Object.assign({}, old.at || {}), t = nowISO(), o = this.flat(Object.assign({}, old));
    HZD_FIELDS.forEach(k => { if ((h[k] || '') !== (o[k] || '')) at[k] = t; });
    h.at = at;
    return h;
  },
  /* card of the job page */
  cardHTML(j, canEdit) {
    const h = this.of(j), C = this.row(j), rd = (...i) => i.some(k => C[k].red && C[k].v) ? ' class="red"' : '', any = C.some(c => c.red && c.v) || this.parts(j).some(p => p.red);
    const grp = k => this.lines(h, k).map(x => [x.no, this.dShow(x.date), x.status].filter(Boolean).map(esc).join(' · ')).join('<br>') || '<span class="muted">—</span>';
    return `<div class="card hzd-card"><h2>HZD — Hotel Zero Defaut ${h.dept ? `<span class="badge" translate="no">${HZD_DEPTS[h.dept] || ''}</span>` : '<span class="badge late">Department?</span>'}</h2>
      <dl class="kv">
        <dt>Job Order</dt><dd translate="no"${rd(1)}>${esc(h.jobOrder || '') || '<span class="muted">—</span>'}</dd>
        <dt>Requisition</dt><dd translate="no"${rd(3, 4, 5)}>${grp('req')}</dd>
        <dt>Purchase Order</dt><dd translate="no"${rd(6, 7, 8)}>${grp('po')}</dd>
        <dt>Global status</dt><dd>${this.globalHTML(j)}</dd>
      </dl>
      ${any ? '<p class="small red" style="margin:.2rem 0">In red: added or changed since the last meeting.</p>' : ''}
      <h3>Comments</h3>
      ${this.parts(j).length ? `<div class="hzd-notes" translate="no">${this.partsHTML(this.parts(j))}</div>` : '<p class="muted small">No comment yet.</p>'}
      ${j.deleted ? '' : `<div class="row mt"><input type="text" id="hz-note" class="grow" placeholder="${esc(I18n.tr('Add a comment…'))}" translate="no"><button class="btn sm" data-a="hzdnote">＋ Add</button></div>`}
      ${canEdit ? `<div class="btn-row mt"><button class="btn sm" data-a="hzd">✎ HZD follow-up</button>${Auth.isManager() ? '<a class="btn sm" href="#/hzd">HZD list →</a>' : ''}</div>` : ''}</div>`;
  },
  globalHTML(j) { const g = this.globalText(j); return g ? `<span class="hzd-g ${g === 'In progress' ? 'ok' : g === 'Closed' ? 'done' : 'bad'}" translate="no">${esc(g)}</span>` : '<span class="muted">—</span>'; },
  editModal(j, done) {
    const body = el(`<div class="hzd-box">${this.formHTML(this.of(j), j)}</div>`);
    this.bind(body);
    openModal({ title: j.num + ' — ' + (j.title || ''), body, cls: 'wide', actions: [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', onClick: () => {
      const { h, note } = this.read(body, this.of(j));
      if (!h.dept) { toast('Choose the department: HOTEL, DECK or ENGINE.', 'err'); return false; }
      Store.updateJob(j.id, { hzd: h }); if (note) this.addNote(j.id, note);
      toast('Job saved', 'ok'); done && done();
    } }] });
  },

  /* ---------- filters of the page (screen only: the report always holds every HZD job) ---------- */
  text(j) { const h = this.of(j); return norm([j.num, j.title, h.jobOrder, h.req, h.po, j.loc && j.loc.zoneName, this.parts(j).map(p => p.text).join(' ')].join(' ')); },
  match(j) {
    const f = this.f, h = this.of(j), g = this.globalText(j);
    if (f.dept && h.dept !== f.dept) return false;
    if (f.global && (f.global === '∅' ? !!g : g !== f.global)) return false;
    const st = (k, v) => { const L = this.lines(h, k).map(x => x.status).filter(Boolean); return v === '∅' ? !L.length : L.includes(v); };
    if (f.req && !st('req', f.req)) return false;
    if (f.po && !st('po', f.po)) return false;
    if (f.dd && !HZD_DD.test(j.title + ' ' + this.parts(j).map(p => p.text).join(' '))) return false;
    if (f.q) { const T = this.text(j); if (!norm(f.q).split(/\s+/).filter(Boolean).every(w => T.includes(w))) return false; }
    return true;
  },
  active() { const f = this.f; return !!(f.dept || f.q || f.global || f.req || f.po || f.dd); },

  /* ---------- preparation of the monthly meeting ---------- */
  prep() {
    const c = this.cfg(), last = c.lastMeeting || toISODate(new Date(Date.now() - 30 * 864e5)), day = v => String(v || '').slice(0, 10);
    const open = this.jobs().filter(j => !this.closed(j) && this.match(j)).sort((a, b) => this.created(a).localeCompare(this.created(b)));
    const lastNote = j => [day((this.of(j).at || {}).comment), ...(j.hzdNotes || []).filter(n => n && !n.deleted).map(n => day(n.at))].sort().pop() || '';
    const lastChange = j => [this.created(j), lastNote(j), ...Object.values(this.of(j).at || {}).map(day)].sort().pop() || '';
    const lim = toISODate(new Date(Date.now() - this.stale * 30.44 * 864e5));
    const same = open.filter(j => lastChange(j) <= last);
    const mute = open.filter(j => !same.includes(j) && lastNote(j) <= last);
    const stuck = open.filter(j => this.of(j).global === 'No progress' && (day((this.of(j).at || {}).global) || this.created(j)) <= lim);
    return { last, hasLast: !!c.lastMeeting, same, mute, stuck, lastNote, lastChange };
  },
  prepHTML() {
    const P = this.prep();
    const tbl = L => L.length ? `<div class="hzd-wrap"><table class="tbl hzd-p"><thead><tr><th>Created</th><th translate="no">Job Order</th><th translate="no">Subject</th><th>Global status</th><th>Last change</th><th>Last comment</th></tr></thead><tbody>${L.map(j => { const p = this.parts(j).pop(), n = P.lastNote(j); return `<tr class="j" data-id="${j.id}"><td class="nowrap">${fmtDate(this.created(j))}</td><td class="nowrap" translate="no">${esc(this.of(j).jobOrder || j.num)}</td><td translate="no">${esc(j.title || '')}</td><td class="nowrap">${this.globalHTML(j)}</td><td class="nowrap">${fmtDate(P.lastChange(j))}</td><td translate="no">${n ? `<span class="nowrap">${fmtDate(n)}</span> · ` : ''}${p ? esc(p.text.length > 140 ? p.text.slice(0, 140) + '…' : p.text) : '<span class="muted">—</span>'}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="muted">Nothing here. 👍</p>';
    return `<div class="card"><p class="small muted" style="margin:0">${P.hasLast ? `${I18n.tr('Reference: last meeting of')} <b>${fmtDate(P.last)}</b>.` : 'No date of last meeting: the last 30 days are used.'} <span>Open HZD jobs only. Touch a line to update it.</span></p></div>
      <div class="card"><h2>No change since the last meeting <span class="badge">${P.same.length}</span></h2>${tbl(P.same)}</div>
      <div class="card"><h2>Changed, but no comment since the last meeting <span class="badge">${P.mute.length}</span></h2>${tbl(P.mute)}</div>
      <div class="card"><h2 class="row" style="flex-wrap:wrap;gap:.4rem"><span>“No progress” for more than</span> <select id="hz-stale" style="width:auto">${[1, 2, 3, 6, 12].map(m => `<option value="${m}" ${this.stale === m ? 'selected' : ''}>${m}</option>`).join('')}</select> <span>month(s)</span> <span class="badge">${P.stuck.length}</span></h2>${tbl(P.stuck)}</div>`;
  },

  /* ---------- closing of the meeting: the report is kept, the red marks start again ---------- */
  data() { return { meeting: this.meeting(), last: this.cfg().lastMeeting || '', month: this.monthNice(this.meeting()), sections: this.sections().map(s => ({ title: s.title, rows: s.jobs.map(j => this.row(j)) })) }; },
  archives() { return Object.keys(Store.data.shared).filter(k => k.indexOf('cfg_hzdrep_') === 0).map(k => Store.data.shared[k]).filter(a => a && !a.deleted && a.meeting && (a.sections || []).length).sort((a, b) => b.meeting.localeCompare(a.meeting)); },
  closeMeeting() {
    const D = this.data(), c = this.cfg(), n = D.sections.reduce((a, s) => a + s.rows.length, 0);
    if (!n) { toast('No HZD job yet.', 'err'); return; }
    if (c.lastMeeting && D.meeting <= c.lastMeeting) { toast('The date of this meeting must be after the last meeting.', 'err', 6000); return; }
    const body = el(`<div><p>${I18n.tr('Meeting of')} <b>${fmtDate(D.meeting)}</b> — ${n} ${I18n.tr('line(s)')}</p>
      <ul class="small"><li>The report of this meeting is kept in “Past reports”: Excel and PDF can be downloaded again at any time.</li><li>This date becomes the “last meeting”: the red marks start again from zero.</li><li>The jobs closed before this date leave the report.</li></ul></div>`);
    openModal({ title: 'Close the meeting', body, actions: [{ label: 'Cancel' }, { label: '✔ Close the meeting', cls: 'primary', onClick: () => {
      Store.setCfg('hzdrep_' + D.meeting, Object.assign(D, { closedAt: nowISO(), name: Auth.user ? uName(Auth.user) : '' }));
      // reports are kept 2 years, like the jobs
      const lim = toISODate(new Date(Date.now() - 730 * 864e5));
      this.archives().filter(a => a.meeting < lim).forEach(a => Store.setCfg('hzdrep_' + a.meeting, { meeting: a.meeting, deleted: true, sections: [] }));
      Store.setCfg('hzd', Object.assign({ lastMeeting: D.meeting, meeting: '' }, D.meeting === todayISO() ? { lastAt: nowISO() } : {}));
      toast('Meeting closed — the report is kept in “Past reports”', 'ok', 6000);
      this.page();
    } }] });
  },

  /* ---------- page ---------- */
  page() {
    App.setTitle('HZD');
    if (!this.view) this.view = localStorage.getItem('lcc-hzd-view') || 'report';
    const c = this.cfg(), all = this.jobs(), f = this.f, A = this.archives();
    const used = k => [...new Set(all.flatMap(j => this.lines(this.of(j), k).map(x => x.status)).filter(Boolean))];
    const opts = (list, v, any) => `<option value="">${esc(I18n.tr(any))}</option>${list.map(x => `<option value="${esc(x)}" ${v === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}<option value="∅" ${v === '∅' ? 'selected' : ''}>${esc(I18n.tr('(empty)'))}</option>`;
    const more = (list, k) => list.concat(used(k).filter(x => !list.includes(x)));
    const SEC = { pending: 'Pending', since: 'Created since the last meeting', during: 'Created during this meeting', closed: 'Closed since the last meeting' };
    const cell = (x, i) => `<td class="${['c', 'c', '', 'c rq', 'c rq', 'c rq', 'c po', 'c po', 'c po', 'c', ''][i]}${x.red ? ' red' : ''}">${i === 9 ? (x.v ? `<b class="hzd-g ${x.v === 'In progress' ? 'ok' : x.v === 'Closed' ? 'done' : 'bad'}">${esc(x.v)}</b>` : '') : x.parts ? this.partsHTML(x.parts) : esc(x.date ? this.dShow(x.v) : x.v)}</td>`;
    $('#view').innerHTML = `
      <div class="card">
        <div class="row" style="flex-wrap:wrap;gap:.5rem"><h2 class="grow" style="margin:0">HZD — Hotel Zero Defaut</h2>
          <a class="btn primary" href="#/new" id="hz-new">＋ New HZD</a><button class="btn" id="hz-imp">⇪ Import the Excel report</button><button class="btn" id="hz-xls">⬇ Excel</button><button class="btn" id="hz-pdf">🖨 PDF</button></div>
        <div id="hz-kpi"></div>
        <div class="hzd-bar mt">
          <label class="row">Last meeting <input type="date" id="hz-last" value="${esc(c.lastMeeting || '')}"></label>
          <label class="row">This meeting <input type="date" id="hz-meet" value="${esc(c.meeting || '')}" title="${esc(I18n.tr('Empty = today'))}"></label>
          <button class="btn" id="hz-close">✔ Close the meeting</button>
        </div>
        <p class="small muted">The sections follow the two dates. In red: everything added or changed since the last meeting (new jobs, numbers, dates, statuses, comments). A job closed before the last meeting leaves the report.</p>
      </div>
      <div class="card">
        <div class="chips" id="hz-v">${[['report', 'Excel style'], ['jobs', 'LCC Maintenance style'], ['prep', 'Meeting preparation']].map(([k, l]) => `<button class="chip ${this.view === k ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</div>
        <div class="filters mt"><input type="search" id="hz-q" placeholder="Search (subject, job order, requisition, PO, comment…)" value="${esc(f.q)}"></div>
        <div class="chips" id="hz-f"><button class="chip ${!f.dept ? 'on' : ''}" data-v="">All (${all.length})</button>${Object.entries(HZD_DEPTS).map(([k, l]) => `<button class="chip ${f.dept === k ? 'on' : ''}" data-v="${k}" translate="no">${l} (${all.filter(j => this.of(j).dept === k).length})</button>`).join('')}<button class="chip ${f.dd ? 'on' : ''}" id="hz-dd">Dry dock</button></div>
        <div class="hzd-bar mt">
          <select id="hz-fg" translate="no">${opts(HZD_GLOBAL.concat('Closed'), f.global, 'All global statuses')}</select>
          <select id="hz-fr" translate="no">${opts(more(HZD_REQ_STATUS, 'req'), f.req, 'All requisition statuses')}</select>
          <select id="hz-fp" translate="no">${opts(more(HZD_PO_STATUS, 'po'), f.po, 'All PO statuses')}</select>
          <button class="btn sm ghost" id="hz-reset">Reset the filters</button><b id="hz-count" translate="no"></b>
        </div>
        <p class="small muted">The filters only change what is shown here: the Excel and PDF report always contains all the HZD jobs.</p>
      </div>
      <div id="hz-body"></div>
      ${A.length ? `<div class="card"><h2>Past reports <span class="badge">${A.length}</span></h2><p class="small muted">The reports of the closed meetings are kept 2 years.</p><div class="hzd-arch">${A.map(a => `<div class="row" data-m="${esc(a.meeting)}"><div class="grow"><b translate="no">${esc(a.month || '')}</b><div class="small muted">${fmtDate(a.meeting)}${a.name ? ` · <span translate="no">${esc(a.name)}</span>` : ''} · ${a.sections.reduce((n, s) => n + s.rows.length, 0)} ${I18n.tr('line(s)')}</div></div><button class="btn sm" data-x="xls">⬇ Excel</button><button class="btn sm" data-x="pdf">🖨 PDF</button></div>`).join('')}</div></div>` : ''}`;
    const V = $('#view'), re = () => this.page(), body = $('#hz-body', V);
    const draw = () => {
      const S = this.sections(j => this.match(j)), n = k => S.find(s => s.key === k).jobs.length, shown = S.reduce((a, s) => a + s.jobs.length, 0);
      $('#hz-kpi', V).innerHTML = `<div class="kpis k3 mt"><div class="kpi"><div class="v">${n('pending') + n('since') + n('during')}</div><div class="l">Open</div></div><div class="kpi soon"><div class="v">${n('since') + n('during')}</div><div class="l">New since the last meeting</div></div><div class="kpi ok"><div class="v">${n('closed')}</div><div class="l">Closed since the last meeting</div></div></div>`;
      $('#hz-reset', V).hidden = !this.active();
      $('#hz-count', V).textContent = this.active() ? shown + ' / ' + this.sections().reduce((a, s) => a + s.jobs.length, 0) : '';
      if (this.view === 'prep') body.innerHTML = this.prepHTML();
      else if (this.view === 'jobs') body.innerHTML = `<div class="card">${shown ? S.filter(s => s.jobs.length).map(s => `<h3 class="hzd-sec"><span>${SEC[s.key]}</span> <span class="muted">(${s.jobs.length})</span></h3>${listHTML(s.jobs)}`).join('') : '<p class="muted">No HZD job matches these filters.</p>'}<p class="mt"><a href="#/jobs?p=hzd">Open in the Jobs page →</a></p></div>`;
      else body.innerHTML = `<div class="card hzd-wrap"><table class="hzd-t" translate="no">
        <thead><tr><th class="mo" colspan="2">${esc(this.monthNice(this.meeting()))}<br><span class="small">(update in red)</span></th><th class="ti" colspan="9">${HZD_TITLE}</th></tr>
        <tr>${HZD_HEAD.map((h, i) => `<th class="${i >= 3 && i <= 5 ? 'rq' : i >= 6 && i <= 8 ? 'po' : ''}">${h}</th>`).join('')}</tr></thead>
        <tbody>${S.map(s => `<tr class="sec"><td colspan="11">${esc(s.title)}</td></tr>` + (s.jobs.length ? s.jobs.map(j => `<tr class="j" data-id="${j.id}">${this.row(j).map(cell).join('')}</tr>`).join('') : '<tr class="none"><td colspan="11">—</td></tr>')).join('')}</tbody>
      </table></div>`;
      $$('tr.j', body).forEach(r => r.onclick = () => { const j = Store.job(r.dataset.id); if (j) this.rowMenu(j, draw); });
      const st = $('#hz-stale', body); if (st) st.onchange = () => { this.stale = +st.value; localStorage.setItem('lcc-hzd-stale', st.value); draw(); };
      Blobs.hydrate(body);
    };
    draw();
    $('#hz-new', V).onclick = () => { this.preset = true; };
    $$('#hz-v .chip', V).forEach(b => b.onclick = () => { this.view = b.dataset.v; localStorage.setItem('lcc-hzd-view', this.view); $$('#hz-v .chip', V).forEach(x => x.classList.toggle('on', x === b)); draw(); });
    $$('#hz-f .chip[data-v]', V).forEach(b => b.onclick = () => { f.dept = b.dataset.v; $$('#hz-f .chip[data-v]', V).forEach(x => x.classList.toggle('on', x === b)); draw(); });
    $('#hz-dd', V).onclick = e => { f.dd = !f.dd; e.currentTarget.classList.toggle('on', f.dd); draw(); };
    $('#hz-q', V).oninput = e => { f.q = e.target.value; draw(); };
    [['hz-fg', 'global'], ['hz-fr', 'req'], ['hz-fp', 'po']].forEach(([id, k]) => { $('#' + id, V).onchange = e => { f[k] = e.target.value; draw(); }; });
    $('#hz-reset', V).onclick = () => { Object.assign(f, { dept: '', q: '', global: '', req: '', po: '', dd: false }); re(); };
    const save = () => { Store.setCfg('hzd', { lastMeeting: $('#hz-last', V).value, meeting: $('#hz-meet', V).value }); re(); };
    $('#hz-last', V).onchange = save; $('#hz-meet', V).onchange = save;
    $('#hz-close', V).onclick = () => this.closeMeeting();
    $('#hz-xls', V).onclick = () => this.excel();
    $('#hz-pdf', V).onclick = () => this.print();
    $('#hz-imp', V).onclick = () => this.importFile();
    $$('.hzd-arch [data-x]', V).forEach(b => b.onclick = () => { const a = A.find(x => x.meeting === b.closest('[data-m]').dataset.m); if (a) b.dataset.x === 'xls' ? this.excel(a) : this.print(a); });
  },
  rowMenu(j, re) {
    if (Store.can('edit', j)) this.editModal(j, re); else App.go('#/job/' + j.id);
  },

  /* ---------- Excel: same sheet as "HZD LCC <month> <year>.xlsx" ---------- */
  /* D: the report of today (default) or the report kept when a meeting was closed */
  fileName(D) { return 'HZD LCC ' + this.monthNice(D ? D.meeting : this.meeting()); },
  excel(D) {
    if (!D && !this.jobs().length) { toast('No HZD job yet.', 'err'); return; }
    downloadBlob(this.excelBlob(D), this.fileName(D) + '.xlsx');
  },
  excelBlob(D) {
    D = D || this.data();
    const x = XlsxWrite.x;
    const serial = iso => (Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5;
    const col = i => String.fromCharCode(65 + i);
    const str = (r, i, v, s) => v === '' || v == null ? `<c r="${col(i)}${r}" s="${s}"/>` : `<c r="${col(i)}${r}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
    const num = (r, i, v, s) => `<c r="${col(i)}${r}" s="${s}"><v>${v}</v></c>`;
    const rich = (r, i, P, s) => !P.length ? str(r, i, '', s) : `<c r="${col(i)}${r}" s="${s}" t="inlineStr"><is>${P.map((p, k) => `<r><rPr>${p.b ? '<b/>' : ''}${p.i ? '<i/>' : ''}${p.u ? '<u/>' : ''}<sz val="${p.sz || 10}"/><color rgb="${p.red ? 'FFFF0000' : 'FF000000'}"/><rFont val="Calibri"/><family val="2"/></rPr><t xml:space="preserve">${x(p.text + (k < P.length - 1 && !p.glue ? '\n' : ''))}</t></r>`).join('')}</is></c>`;
    // style of a data cell: [normal, red] per column — see cellXfs below
    const ST = { text: [9, 16], centre: [8, 17], date: [7, 22], rq: [10, 18], rqd: [11, 20], po: [12, 19], pod: [13, 21], com: [23, 24] };
    const kind = ['date', 'centre', 'text', 'rq', 'rqd', 'rq', 'po', 'pod', 'po', 'centre', 'com'];
    const H1 = 19.5, LINE = 12.75, ROW = 14.25;
    const rows = [], merges = ['A1:B1', 'C1:K1'];
    let r = 1;
    // the month of the last meeting, in brackets in a section title, is red as in the ship's file
    const full = (text, s) => { const m = /^(.*?)(\(.*\))$/.exec(text); rows.push(`<row r="${r}" ht="${H1}" customHeight="1">${Array.from({ length: 11 }, (_, i) => i ? str(r, i, '', s) : m ? rich(r, 0, [{ text: m[1], b: 1, u: 1, sz: 15, glue: 1 }, { text: m[2], b: 1, u: 1, sz: 15, red: 1 }], s) : str(r, 0, text, s)).join('')}</row>`); merges.push(`A${r}:K${r}`); r++; };
    rows.push(`<row r="1" ht="${H1}" customHeight="1">${rich(1, 0, [{ text: D.month + '  ', b: 1, sz: 15, glue: 1 }, { text: '(update in red)', b: 1, i: 1, sz: 12, red: 1 }], 1)}${str(1, 1, '', 1)}${str(1, 2, HZD_TITLE, 2)}${Array.from({ length: 8 }, (_, i) => str(1, i + 3, '', 2)).join('')}</row>`); r++;
    rows.push(`<row r="2" ht="15.75" customHeight="1">${HZD_HEAD.map((h, i) => str(2, i, h, i >= 3 && i <= 5 ? 4 : i >= 6 && i <= 8 ? 5 : i === 10 ? 6 : 3)).join('')}</row>`); r++;
    const blank = () => { rows.push(`<row r="${r}" ht="${ROW}" customHeight="1">${kind.map((k, i) => str(r, i, '', ST[k][0])).join('')}</row>`); r++; };
    D.sections.forEach(s => {
      full(s.title, 2);
      s.rows.forEach(C => {
        // row height from the longest cell (characters per line of each column at Calibri 10)
        const per = [16, 19, 88, 18, 16, 16, 16, 16, 16, 12, 66];
        const lines = Math.max(1, ...C.map((c, i) => String(c.v).split('\n').reduce((a, l) => a + Math.max(1, Math.ceil(l.length / per[i])), 0)));
        rows.push(`<row r="${r}" ht="${lines === 1 ? ROW : Math.min(409, lines * LINE)}" customHeight="1">${C.map((c, i) => {
          if (c.parts) return rich(r, i, c.parts, ST.com[0]);
          const s = ST[kind[i]][c.red ? 1 : 0];
          return c.date && this.isDate(c.v) ? num(r, i, serial(c.v), s) : str(r, i, c.date ? this.dmy(c.v) : c.v, s);
        }).join('')}</row>`); r++;
      });
      blank(); // an empty line under each section, as in the ship's file
    });
    const W = [17.7109375, 20.5703125, 85, 20, 17.7109375, 17.7109375, 17.7109375, 17.7109375, 17.7109375, 14.28515625, 64.140625];
    const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const sheet = `${head}<worksheet ${ns} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView tabSelected="1" zoomScale="85" zoomScaleNormal="85" workbookViewId="0"/></sheetViews><sheetFormatPr baseColWidth="10" defaultColWidth="11.42578125" defaultRowHeight="15"/>
<cols>${W.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData><mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/><pageSetup paperSize="8" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
    const font = (o = '', sz = 10) => `<font>${o.includes('b') ? '<b/>' : ''}${o.includes('i') ? '<i/>' : ''}${o.includes('u') ? '<u/>' : ''}<sz val="${sz}"/><color rgb="${o.includes('R') ? 'FFFF0000' : o.includes('G') ? 'FF00B050' : 'FF000000'}"/><name val="Calibri"/><family val="2"/></font>`;
    const fill = rgb => `<fill><patternFill patternType="solid"><fgColor rgb="${rgb}"/><bgColor indexed="64"/></patternFill></fill>`;
    const xf = (f, fl, al, fmt = 0) => `<xf numFmtId="${fmt}" fontId="${f}" fillId="${fl}" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"${fmt ? ' applyNumberFormat="1"' : ''}><alignment ${al === 'c' ? 'horizontal="center" vertical="center"' : al === 't' ? 'horizontal="left" vertical="top"' : 'vertical="center"'} wrapText="1"/></xf>`;
    // fonts: 0 default · 1 header (bold 11) · 2 month (bold 15) · 3 title and sections (bold underlined 15) · 4 normal 10 · 5 red 10
    // fills: 2 yellow · 3 grey · 4 requisition · 5 purchase order
    const styles = `${head}<styleSheet ${ns}><fonts count="6"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font>${font('b', 11)}${font('b', 15)}${font('bu', 15)}${font()}${font('R')}</fonts>
<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill('FFFFFF00')}${fill('FFD9D9D9')}${fill('FFFCE4D6')}${fill('FFBDD7EE')}</fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color indexed="64"/></left><right style="thin"><color indexed="64"/></right><top style="thin"><color indexed="64"/></top><bottom style="thin"><color indexed="64"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="25"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${xf(2, 2, 'c')}${xf(3, 3, 'c')}${xf(1, 0, 'c')}${xf(1, 4, 'c')}${xf(1, 5, 'c')}${xf(1, 0, 't')}${xf(4, 0, 'c', 14)}${xf(4, 0, 'c')}${xf(4, 0, 'l')}${xf(4, 4, 'c')}${xf(4, 4, 'c', 14)}${xf(4, 5, 'c')}${xf(4, 5, 'c', 14)}${xf(5, 0, 'c')}${xf(4, 0, 'c')}${xf(5, 0, 'l')}${xf(5, 0, 'c')}${xf(5, 4, 'c')}${xf(5, 5, 'c')}${xf(5, 4, 'c', 14)}${xf(5, 5, 'c', 14)}${xf(5, 0, 'c', 14)}${xf(4, 0, 't')}${xf(5, 0, 't')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const files = [
      ['[Content_Types].xml', `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
      ['_rels/.rels', `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${head}<workbook ${ns} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Feuil1" sheetId="1" r:id="rId1"/></sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', styles], ['xl/worksheets/sheet1.xml', sheet]
    ];
    return new Blob([Zip.build(files)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  },

  /* ---------- PDF: the same sheet, A3 landscape ---------- */
  printHTML(D) {
    D = D || this.data();
    const e = esc;
    const td = (c, i) => `<td class="${['c', 'c', '', 'c rq', 'c rq', 'c rq', 'c po', 'c po', 'c po', 'c', ''][i]}${c.red ? ' red' : ''}${i === 9 ? (c.v === 'In progress' || c.v === 'Closed' ? ' g' : ' b') : ''}">${c.parts ? this.partsHTML(c.parts) : e(c.date ? this.dmy(c.v) : c.v)}</td>`;
    return `<style>@page{size:A3 landscape;margin:8mm}
.hzp{width:100%;border-collapse:collapse;font:8.5pt Calibri,Arial,sans-serif;color:#000;table-layout:fixed}
.hzp th,.hzp td{border:.6pt solid #000;padding:5pt 4pt;vertical-align:middle;white-space:pre-wrap;overflow-wrap:break-word}
.hzp td.c{font-size:8pt}
.hzp th{font-weight:700;text-align:center}.hzp .c{text-align:center}.hzp .rq{background:#fce4d6}.hzp .po{background:#bdd7ee}
.hzp .mo{background:#ff0;font-size:11pt}.hzp .mo i,.hzp .sec i{color:#f00}.hzp .sec i{font-style:normal}.hzp .ti,.hzp .sec td{font-size:11pt}.hzp td:last-child{vertical-align:top}.hzp .ti,.hzp .sec td{background:#d9d9d9;font-weight:700;text-decoration:underline;text-align:center}
.hzp .red{color:#f00}.hzp tr{break-inside:avoid}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style>
<table class="hzp" translate="no"><colgroup>${[5.2, 8.6, 23.5, 7.2, 5.2, 4.8, 6.2, 5.2, 4.8, 5.1, 24.2].map(w => `<col style="width:${w}%">`).join('')}</colgroup>
<thead><tr><th class="mo" colspan="2">${e(D.month)} <i>(update in red)</i></th><th class="ti" colspan="9">${HZD_TITLE}</th></tr>
<tr>${HZD_HEAD.map((h, i) => `<th class="${i >= 3 && i <= 5 ? 'rq' : i >= 6 && i <= 8 ? 'po' : ''}">${h}</th>`).join('')}</tr></thead>
<tbody>${D.sections.map(s => `<tr class="sec"><td colspan="11">${e(s.title).replace(/(\(.*\))$/, '<i>$1</i>')}</td></tr>` + s.rows.map(C => `<tr>${C.map(td).join('')}</tr>`).join('') + `<tr>${[0, 0, 0, 1, 1, 1, 2, 2, 2, 0, 0].map(k => `<td class="${['', 'rq', 'po'][k]}">&nbsp;</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  },
  print(D) {
    if (!D && !this.jobs().length) { toast('No HZD job yet.', 'err'); return; }
    const root = $('#print-root');
    root.innerHTML = this.printHTML(D);
    document.body.classList.add('printing');
    const old = document.title;
    document.title = safeFileName(this.fileName(D));
    const done = () => { document.body.classList.remove('printing'); root.innerHTML = ''; document.title = old; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => window.print(), 150);
    setTimeout(() => { if (document.body.classList.contains('printing') && !matchMedia('print').matches) done(); }, 120000);
  },

  /* ---------- import of the Excel report ---------- */
  deptOf(subject) {
    const s = String(subject || '').toUpperCase(), hit = [];
    [['hotel', /\bHOT(EL)?\b/], ['deck', /\bDECK\b/], ['engine', /\bENG(INE)?\b|\bTECH\b/]].forEach(([k, re]) => { const m = re.exec(s); if (m) hit.push([m.index, k]); });
    return hit.length ? hit.sort((a, b) => a[0] - b[0])[0][1] : 'hotel';
  },
  parse(rows) {
    const N = v => norm(Xlsx.str(v)).replace(/\s+/g, ' ').trim();
    let h = -1;
    for (let i = 0; i < Math.min(rows.length, 15) && h < 0; i++) { const H = (rows[i] || []).map(N); if (H.some(x => /^job order/.test(x)) && H.some(x => /^subject/.test(x))) h = i; }
    if (h < 0) return null;
    const H = rows[h].map(N), f = (re, from = 0) => H.findIndex((x, i) => i >= from && re.test(x || ''));
    const C = { date: f(/^date of creation|^date$/), jo: f(/^job order/), subject: f(/^subject/), req: f(/^requisition/), reqDate: f(/date of req/), po: f(/^purchase order/), poDate: f(/date of po/), global: f(/global status/), comment: f(/^comment/) };
    C.reqStatus = C.req >= 0 ? f(/^status/, C.req) : -1;
    C.poStatus = C.po >= 0 ? f(/^status/, C.po) : -1;
    const out = [];
    let sec = 'pending';
    for (let i = h + 1; i < rows.length; i++) {
      const r = rows[i] || [], g = k => C[k] >= 0 ? Xlsx.str(r[C[k]]) : '';
      const filled = r.filter(v => v != null && Xlsx.str(v) !== '');
      if (!filled.length) continue;
      const first = N(filled[0]);
      if (filled.length === 1 || !g('subject')) {
        if (/closed/.test(first)) sec = 'closed'; else if (/during this meeting/.test(first)) sec = 'during'; else if (/since last meeting|created/.test(first)) sec = 'since'; else if (/pending/.test(first)) sec = 'pending';
        continue;
      }
      const d = k => C[k] >= 0 ? Xlsx.toDate(r[C[k]]) || '' : '';
      // several requisitions or purchase orders in one cell: one date and one status per line
      const dl = k => d(k) || g(k).split('\n').map(t => { const m = /(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/.exec(t); return m ? (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + pad2(+m[2]) + '-' + pad2(+m[1]) : ''; }).join('\n').replace(/\n+$/, '');
      const sl = (list, k) => g(k).split('\n').map(t => this.pick(list, t)).join('\n').replace(/\n+$/, '');
      const global = this.pick(HZD_GLOBAL, g('global'));
      out.push({ sec, created: d('date'), subject: g('subject').replace(/\s+/g, ' '), jobOrder: C.date >= 0 && !d('date') && /keep|follow/i.test(g('date')) ? '' : g('jo'), req: g('req'), reqDate: dl('reqDate'), reqStatus: sl(HZD_REQ_STATUS, 'reqStatus'), po: g('po'), poDate: dl('poDate'), poStatus: sl(HZD_PO_STATUS, 'poStatus'), global, comment: g('comment') });
    }
    return out;
  },
  async importFile() {
    const files = await pickFiles({ accept: '.xlsx,.xls,.csv' });
    if (!files || !files.length) return;
    let book;
    try { book = await Xlsx.read(files[0]); } catch (e) { toast(e.message, 'err', 7000); return; }
    let L = null;
    for (const s of book.sheets) { L = this.parse(s.rows); if (L && L.length) break; }
    if (!L || !L.length) { toast('This file does not look like the HZD report (columns Job Order, Subject… not found).', 'err', 7000); return; }
    const ex = this.jobs(), key = s => norm(s).replace(/[^a-z0-9]+/g, '');
    L.forEach(x => { const o = (x.jobOrder && ex.find(j => key(this.of(j).jobOrder) === key(x.jobOrder))) || ex.find(j => key(j.title) === key(x.subject)); x.id = o ? o.id : null; x.dept = this.deptOf(x.subject); });
    const SEC = { pending: 'Pending', since: 'Created since last meeting', during: 'Created during this meeting', closed: 'Closed' };
    const body = el(`<div><p><b>${esc(files[0].name)}</b> — ${L.length} ${I18n.tr('line(s)')} · ${L.filter(x => !x.id).length} ${I18n.tr('new HZD job(s)')} · ${L.filter(x => x.id).length} ${I18n.tr('already in the app (follow-up updated)')}</p>
      <p class="small muted">The department (HOTEL, DECK, ENGINE) is read from the subject. Lines of the section “Closed” and lines “Cancelled” are created as completed jobs. A new job is due in 30 days.</p>
      <div class="imp-table"><table class="tbl" translate="no"><thead><tr><th></th><th>Date</th><th>Job Order</th><th>Subject</th><th>Dept</th><th>Global status</th><th>Section</th></tr></thead><tbody>${L.map((x, i) => `<tr><td><input type="checkbox" data-i="${i}" checked></td><td class="nowrap">${x.created ? fmtDate(x.created) : ''}</td><td class="nowrap">${esc(x.jobOrder)}</td><td>${esc(x.subject)}${x.id ? ' <span class="badge">✓</span>' : ''}</td><td>${HZD_DEPTS[x.dept]}</td><td>${esc(x.global)}</td><td>${SEC[x.sec]}</td></tr>`).join('')}</tbody></table></div></div>`);
    openModal({ title: 'Import the HZD report', body, cls: 'wide', actions: [{ label: 'Cancel' }, { label: '⇪ Import', cls: 'primary', onClick: () => {
      const sel = $$('[data-i]', body).filter(i => i.checked).map(i => L[+i.dataset.i]);
      let made = 0, upd = 0;
      const t = nowISO(), me = Auth.user ? Auth.user.id : '';
      sel.forEach(x => {
        const hz = this.flat({ dept: x.dept, jobOrder: x.jobOrder, req: x.req, reqDate: x.reqDate, reqStatus: x.reqStatus, po: x.po, poDate: x.poDate, poStatus: x.poStatus, global: x.global, comment: x.comment });
        const done = x.sec === 'closed' || x.global === 'Cancelled';
        if (!x.created) x.created = x.reqDate || '';
        if (x.id) {
          const o = Store.job(x.id);
          // the comments written in the app come back in the Comments cell of the file: they are not copied twice
          const mine = new Set((o.hzdNotes || []).flatMap(n => (this.noteHead(n) + n.text).split('\n').map(l => l.trim())));
          hz.comment = hz.comment.split('\n').filter(l => !mine.has(l.trim())).join('\n').trim();
          Store.updateJob(x.id, { hzd: this.stamp(Object.assign({}, hz, { dept: this.of(o).dept || hz.dept }), this.of(o)) }); upd++;
        } else {
          const j = Store.createJob({ title: x.subject.slice(0, 140), cat: 'hzd', type: 'problem', trade: /carpent/i.test(x.subject) ? 'carpenter' : '', reportedAt: (x.created || todayISO()) + 'T12:00:00.000Z', reporter: 'HZD report',
            due: 'custom', dueDate: toISODate(new Date(Date.now() + 30 * 864e5)), hzd: Object.assign(hz, { at: {} }) }, { silent: true, journalText: 'Imported from the HZD report' });
          if (done) { j.status = 'completed'; j.completion = { date: t, by: me, work: 'Closed in the HZD report', parts: '' }; j.verified = { date: t, by: me, note: '' }; j.journal.push(Store.entry('completed', 'Closed in the HZD report')); }
          made++;
        }
      });
      Store.save();
      toast(I18n.tr(made + ' HZD job(s) created, ' + upd + ' updated'), 'ok', 5000);
      this.page();
    } }] });
  }
};
if (typeof Views !== 'undefined') Views.hzd = () => Hzd.page();
