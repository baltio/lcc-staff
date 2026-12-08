/* HZD — Hotel Zero Defaut (2.12.0): follow-up of the HZD jobs like the ship's monthly report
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
const HZD_MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

const Hzd = {
  preset: false, // "New HZD" on the HZD page: the form opens with the category already chosen
  dept: '',      // filter of the page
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
  sections(dept = '') {
    const c = this.cfg(), last = c.lastMeeting || '', meet = this.meeting();
    const L = this.jobs().filter(j => !dept || this.of(j).dept === dept).sort((a, b) => this.created(a).localeCompare(this.created(b)) || String(a.num).localeCompare(String(b.num)));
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
  /* comments: everybody may add one; each keeps its author and its date */
  note(text) { const u = Auth.user || {}; return { id: uid('hn'), text: String(text).trim(), by: u.id || '', name: u.id ? uName(u) : '', func: u.func || '', at: nowISO() }; },
  noteHead(n) {
    const d = String(n.at || '').slice(0, 10), f = n.func ? funcLabel(n.func) : '';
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
    const h = this.of(j), last = this.cfg().lastMeeting || '', at = h.at || {}, out = [];
    if (h.comment) out.push({ text: h.comment, red: !!(last && at.comment && at.comment.slice(0, 10) > last) });
    (j.hzdNotes || []).filter(n => n && !n.deleted && n.text).forEach(n => out.push({ text: this.noteHead(n) + n.text, red: !!(last && String(n.at || '').slice(0, 10) > last) }));
    return out;
  },
  partsHTML(P) { return P.map(p => `<span class="${p.red ? 'red' : 'blk'}">${esc(p.text)}</span>`).join('\n'); },
  pick(list, v) { const k = norm(v).replace(/\s+/g, ' ').trim(); return list.find(x => norm(x) === k) || String(v || '').trim(); },
  /* the 11 cells of a job, in the order of the report; red = changed since the last meeting */
  row(j) {
    const h = this.of(j), last = this.cfg().lastMeeting || '', at = h.at || {};
    const red = k => !!(last && at[k] && at[k].slice(0, 10) > last);
    const P = this.parts(j);
    return [
      { v: this.created(j), date: true }, { v: h.jobOrder || '', red: red('jobOrder') }, { v: j.title || '' },
      { v: h.req || '', red: red('req') }, { v: h.reqDate || '', date: true, red: red('reqDate') }, { v: h.reqStatus || '', red: red('reqStatus') },
      { v: h.po || '', red: red('po') }, { v: h.poDate || '', date: true, red: red('poDate') }, { v: h.poStatus || '', red: red('poStatus') },
      { v: this.globalText(j), red: red('global') }, { v: P.map(p => p.text).join('\n'), parts: P }
    ];
  },

  /* ---------- fields in the job form and in the follow-up window ---------- */
  formHTML(h = {}, j = null) {
    const sel = (id, list, v) => `<select id="${id}" translate="no"><option value="">—</option>${(v && !list.includes(v) ? [v] : []).concat(list).map(x => `<option value="${esc(x)}" ${v === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
    const P = j ? this.parts(j) : (h.comment ? [{ text: h.comment }] : []);
    const dt = (id, v) => `<input type="date" id="${id}" value="${esc(v || '')}">`;
    const tx = (id, v, ph = '') => `<input type="text" id="${id}" value="${esc(v || '')}" placeholder="${esc(ph)}" translate="no">`;
    return `<p class="hzd-h"><b>HZD — Hotel Zero Defaut</b></p>
      <label class="f">Department *</label>
      <div class="chips" id="hz-dept">${Object.entries(HZD_DEPTS).map(([k, l]) => `<button type="button" class="chip ${h.dept === k ? 'on' : ''}" data-v="${k}" translate="no">${l}</button>`).join('')}</div>
      <div class="hzd-grid">
        <div><label class="f" for="hz-jo">Job Order</label>${tx('hz-jo', h.jobOrder, '0887-2026WO-00000')}</div>
        <div><label class="f" for="hz-gl">Global status</label><select id="hz-gl" translate="no"><option value="">—</option>${(h.global && !HZD_GLOBAL.includes(h.global) ? [h.global] : []).concat(HZD_GLOBAL).map(g => `<option value="${g}" ${h.global === g ? 'selected' : ''}>${g}</option>`).join('')}</select></div>
      </div>
      <div class="hzd-grid g3 req">
        <div><label class="f" for="hz-rq">Requisition</label>${tx('hz-rq', h.req, '0887-2026R-0000')}</div>
        <div><label class="f" for="hz-rqd">Date of the requisition</label>${dt('hz-rqd', h.reqDate)}</div>
        <div><label class="f" for="hz-rqs">Status of the requisition</label>${sel('hz-rqs', HZD_REQ_STATUS, h.reqStatus)}</div>
      </div>
      <div class="hzd-grid g3 po">
        <div><label class="f" for="hz-po">Purchase Order</label>${tx('hz-po', h.po, '0887-26-0000')}</div>
        <div><label class="f" for="hz-pod">Date of the purchase order</label>${dt('hz-pod', h.poDate)}</div>
        <div><label class="f" for="hz-pos">Status of the purchase order</label>${sel('hz-pos', HZD_PO_STATUS, h.poStatus)}</div>
      </div>
      <label class="f" for="hz-cm">Comments <span class="muted small">(shown in the Excel and PDF report, with the name and the date)</span></label>
      ${P.length ? `<div class="hzd-notes" translate="no">${this.partsHTML(P)}</div>` : ''}
      <textarea id="hz-cm" translate="no" placeholder="${esc(I18n.tr('Add a comment…'))}"></textarea>`;
  },
  bind(root) { $$('#hz-dept .chip', root).forEach(c => c.onclick = () => $$('#hz-dept .chip', root).forEach(x => x.classList.toggle('on', x === c))); },
  /* values of the form; the time of each change is kept ("update in red" of the report) */
  read(root, old = {}) {
    const g = id => { const e = $('#' + id, root); return e ? e.value.trim() : ''; };
    const on = $('#hz-dept .chip.on', root);
    const h = { dept: on ? on.dataset.v : '', jobOrder: g('hz-jo'), req: g('hz-rq'), reqDate: g('hz-rqd'), reqStatus: g('hz-rqs'), po: g('hz-po'), poDate: g('hz-pod'), poStatus: g('hz-pos'), global: g('hz-gl'), comment: old.comment || '' };
    return { h: this.stamp(h, old), note: g('hz-cm') };
  },
  stamp(h, old = {}) {
    const at = Object.assign({}, old.at || {}), t = nowISO();
    HZD_FIELDS.forEach(k => { if ((h[k] || '') !== (old[k] || '')) at[k] = t; });
    h.at = at;
    return h;
  },
  /* card of the job page */
  cardHTML(j, canEdit) {
    const h = this.of(j);
    const line = (a, d, s) => [a, d ? fmtDate(d) : '', s].filter(Boolean).map(esc).join(' · ') || '<span class="muted">—</span>';
    return `<div class="card hzd-card"><h2>HZD — Hotel Zero Defaut ${h.dept ? `<span class="badge" translate="no">${HZD_DEPTS[h.dept] || ''}</span>` : '<span class="badge late">Department?</span>'}</h2>
      <dl class="kv">
        <dt>Job Order</dt><dd translate="no">${esc(h.jobOrder || '') || '<span class="muted">—</span>'}</dd>
        <dt>Requisition</dt><dd translate="no">${line(h.req, h.reqDate, h.reqStatus)}</dd>
        <dt>Purchase Order</dt><dd translate="no">${line(h.po, h.poDate, h.poStatus)}</dd>
        <dt>Global status</dt><dd>${this.globalHTML(j)}</dd>
      </dl>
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

  /* ---------- page ---------- */
  page() {
    App.setTitle('HZD');
    const c = this.cfg(), S = this.sections(this.dept), all = this.jobs();
    const n = k => S.find(s => s.key === k).jobs.length;
    const cell = (x, i) => `<td class="${['c', 'c', '', 'c rq', 'c rq', 'c rq', 'c po', 'c po', 'c po', 'c', ''][i]}${x.red ? ' red' : ''}">${i === 9 ? (x.v ? `<b class="hzd-g ${x.v === 'In progress' ? 'ok' : x.v === 'Closed' ? 'done' : 'bad'}">${esc(x.v)}</b>` : '') : x.parts ? this.partsHTML(x.parts) : esc(x.date && x.v ? fmtDate(x.v) : x.v)}</td>`;
    $('#view').innerHTML = `
      <div class="card">
        <div class="row" style="flex-wrap:wrap;gap:.5rem"><h2 class="grow" style="margin:0">HZD — Hotel Zero Defaut</h2>
          <a class="btn primary" href="#/new" id="hz-new">＋ New HZD</a><button class="btn" id="hz-imp">⇪ Import the Excel report</button><button class="btn" id="hz-xls">⬇ Excel</button><button class="btn" id="hz-pdf">🖨 PDF</button></div>
        <div class="kpis k3 mt"><div class="kpi"><div class="v">${n('pending') + n('since') + n('during')}</div><div class="l">Open</div></div><div class="kpi soon"><div class="v">${n('since') + n('during')}</div><div class="l">New since the last meeting</div></div><div class="kpi ok"><div class="v">${n('closed')}</div><div class="l">Closed since the last meeting</div></div></div>
        <div class="hzd-bar mt">
          <div class="chips" id="hz-f"><button class="chip ${!this.dept ? 'on' : ''}" data-v="">All (${all.length})</button>${Object.entries(HZD_DEPTS).map(([k, l]) => `<button class="chip ${this.dept === k ? 'on' : ''}" data-v="${k}" translate="no">${l} (${all.filter(j => this.of(j).dept === k).length})</button>`).join('')}</div>
          <label class="row">Last meeting <input type="date" id="hz-last" value="${esc(c.lastMeeting || '')}"></label>
          <label class="row">This meeting <input type="date" id="hz-meet" value="${esc(c.meeting || '')}" title="${esc(I18n.tr('Empty = today'))}"></label>
        </div>
        <p class="small muted">The sections follow the two dates. In red: changed since the last meeting. A job closed before the last meeting leaves the report.</p>
      </div>
      <div class="card hzd-wrap"><table class="hzd-t" translate="no">
        <thead><tr><th class="mo" colspan="2">${esc(this.monthNice(this.meeting()))}<br><span class="small">(update in red)</span></th><th class="ti" colspan="9">${HZD_TITLE}</th></tr>
        <tr>${HZD_HEAD.map((h, i) => `<th class="${i >= 3 && i <= 5 ? 'rq' : i >= 6 && i <= 8 ? 'po' : ''}">${h}</th>`).join('')}</tr></thead>
        <tbody>${S.map(s => `<tr class="sec"><td colspan="11">${esc(s.title)}</td></tr>` + (s.jobs.length ? s.jobs.map(j => `<tr class="j" data-id="${j.id}">${this.row(j).map(cell).join('')}</tr>`).join('') : '<tr class="none"><td colspan="11">—</td></tr>')).join('')}</tbody>
      </table></div>`;
    const V = $('#view'), re = () => this.page();
    $('#hz-new', V).onclick = () => { this.preset = true; };
    $$('#hz-f .chip', V).forEach(b => b.onclick = () => { this.dept = b.dataset.v; re(); });
    const save = () => { Store.setCfg('hzd', { lastMeeting: $('#hz-last', V).value, meeting: $('#hz-meet', V).value }); re(); };
    $('#hz-last', V).onchange = save; $('#hz-meet', V).onchange = save;
    $$('tr.j', V).forEach(r => r.onclick = () => { const j = Store.job(r.dataset.id); if (j) this.rowMenu(j, re); });
    $('#hz-xls', V).onclick = () => this.excel();
    $('#hz-pdf', V).onclick = () => this.print();
    $('#hz-imp', V).onclick = () => this.importFile();
  },
  rowMenu(j, re) {
    if (Store.can('edit', j)) this.editModal(j, re); else App.go('#/job/' + j.id);
  },

  /* ---------- Excel: same sheet as "HZD LCC <month> <year>.xlsx" ---------- */
  fileName() { const m = this.monthLabel(this.meeting()); return 'HZD LCC ' + m[0] + m.slice(1).toLowerCase(); },
  excel() {
    if (!this.jobs().length) { toast('No HZD job yet.', 'err'); return; }
    downloadBlob(this.excelBlob(), this.fileName() + '.xlsx');
  },
  excelBlob() {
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
    rows.push(`<row r="1" ht="${H1}" customHeight="1">${rich(1, 0, [{ text: this.monthNice(this.meeting()) + '  ', b: 1, sz: 15, glue: 1 }, { text: '(update in red)', b: 1, i: 1, sz: 12, red: 1 }], 1)}${str(1, 1, '', 1)}${str(1, 2, HZD_TITLE, 2)}${Array.from({ length: 8 }, (_, i) => str(1, i + 3, '', 2)).join('')}</row>`); r++;
    rows.push(`<row r="2" ht="15.75" customHeight="1">${HZD_HEAD.map((h, i) => str(2, i, h, i >= 3 && i <= 5 ? 4 : i >= 6 && i <= 8 ? 5 : i === 10 ? 6 : 3)).join('')}</row>`); r++;
    const blank = () => { rows.push(`<row r="${r}" ht="${ROW}" customHeight="1">${kind.map((k, i) => str(r, i, '', ST[k][0])).join('')}</row>`); r++; };
    this.sections().forEach(s => {
      full(s.title, 2);
      s.jobs.forEach(j => {
        const C = this.row(j);
        // row height from the longest cell (characters per line of each column at Calibri 10)
        const per = [16, 19, 88, 18, 16, 16, 16, 16, 16, 12, 66];
        const lines = Math.max(1, ...C.map((c, i) => String(c.v).split('\n').reduce((a, l) => a + Math.max(1, Math.ceil(l.length / per[i])), 0)));
        rows.push(`<row r="${r}" ht="${lines === 1 ? ROW : Math.min(409, lines * LINE)}" customHeight="1">${C.map((c, i) => {
          if (c.parts) return rich(r, i, c.parts, ST.com[0]);
          const s = ST[kind[i]][c.red ? 1 : 0];
          return c.date && /^\d{4}-\d\d-\d\d$/.test(c.v) ? num(r, i, serial(c.v), s) : str(r, i, c.v, s);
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
  printHTML() {
    const e = esc, f = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '';
    const td = (c, i) => `<td class="${['c', 'c', '', 'c rq', 'c rq', 'c rq', 'c po', 'c po', 'c po', 'c', ''][i]}${c.red ? ' red' : ''}${i === 9 ? (c.v === 'In progress' || c.v === 'Closed' ? ' g' : ' b') : ''}">${c.parts ? this.partsHTML(c.parts) : e(c.date ? f(c.v) || c.v : c.v)}</td>`;
    return `<style>@page{size:A3 landscape;margin:8mm}
.hzp{width:100%;border-collapse:collapse;font:8.5pt Calibri,Arial,sans-serif;color:#000;table-layout:fixed}
.hzp th,.hzp td{border:.6pt solid #000;padding:5pt 4pt;vertical-align:middle;white-space:pre-wrap;overflow-wrap:break-word}
.hzp td.c{font-size:8pt}
.hzp th{font-weight:700;text-align:center}.hzp .c{text-align:center}.hzp .rq{background:#fce4d6}.hzp .po{background:#bdd7ee}
.hzp .mo{background:#ff0;font-size:11pt}.hzp .mo i,.hzp .sec i{color:#f00}.hzp .sec i{font-style:normal}.hzp .ti,.hzp .sec td{font-size:11pt}.hzp td:last-child{vertical-align:top}.hzp .ti,.hzp .sec td{background:#d9d9d9;font-weight:700;text-decoration:underline;text-align:center}
.hzp .red{color:#f00}.hzp tr{break-inside:avoid}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style>
<table class="hzp" translate="no"><colgroup>${[5.2, 8.6, 23.5, 7.2, 5.2, 4.8, 6.2, 5.2, 4.8, 5.1, 24.2].map(w => `<col style="width:${w}%">`).join('')}</colgroup>
<thead><tr><th class="mo" colspan="2">${e(this.monthNice(this.meeting()))} <i>(update in red)</i></th><th class="ti" colspan="9">${HZD_TITLE}</th></tr>
<tr>${HZD_HEAD.map((h, i) => `<th class="${i >= 3 && i <= 5 ? 'rq' : i >= 6 && i <= 8 ? 'po' : ''}">${h}</th>`).join('')}</tr></thead>
<tbody>${this.sections().map(s => `<tr class="sec"><td colspan="11">${e(s.title).replace(/(\(.*\))$/, '<i>$1</i>')}</td></tr>` + (s.jobs.length ? s.jobs.map(j => `<tr>${this.row(j).map(td).join('')}</tr>`).join('') : '') + `<tr>${[0, 0, 0, 1, 1, 1, 2, 2, 2, 0, 0].map(k => `<td class="${['', 'rq', 'po'][k]}">&nbsp;</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  },
  print() {
    if (!this.jobs().length) { toast('No HZD job yet.', 'err'); return; }
    const root = $('#print-root');
    root.innerHTML = this.printHTML();
    document.body.classList.add('printing');
    const old = document.title;
    document.title = safeFileName(this.fileName());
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
      const global = this.pick(HZD_GLOBAL, g('global'));
      out.push({ sec, created: d('date'), subject: g('subject').replace(/\s+/g, ' '), jobOrder: C.date >= 0 && !d('date') && /keep|follow/i.test(g('date')) ? '' : g('jo'), req: g('req'), reqDate: d('reqDate'), reqStatus: this.pick(HZD_REQ_STATUS, g('reqStatus')), po: g('po'), poDate: d('poDate'), poStatus: this.pick(HZD_PO_STATUS, g('poStatus')), global, comment: g('comment') });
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
        const hz = { dept: x.dept, jobOrder: x.jobOrder, req: x.req, reqDate: x.reqDate, reqStatus: x.reqStatus, po: x.po, poDate: x.poDate, poStatus: x.poStatus, global: x.global, comment: x.comment };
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
