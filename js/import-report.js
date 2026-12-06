/* Import of the former Excel "Maintenance Report" (one tab per trade:
   DATE | HOUR | REPORTER /NAME | LOCATION | WORKING LIST | COMMENTS) as jobs.
   Each line becomes a job; the cabins are placed on the plan; the COMMENTS column gives the status.
   The same file can be imported again later: lines already imported are not duplicated,
   and a line now marked "done" completes the job that is still open. */
'use strict';

const MaintImport = {
  TRADE_RE: [[/carpent|menuis|joiner/i, 'carpenter'], [/electronic|eto\b/i, 'electronician'], [/electric/i, 'electrician'], [/plumb|plomb/i, 'plumber'],
    [/reefer|frigo|hvac|a\/?c\b/i, 'reefer'], [/\bit\b|computer|informat/i, 'it'], [/bosun|bosco|deck dep/i, 'bosun'], [/environ/i, 'environment'], [/s[uû]ret[eé]|ship security|\bsso\b|osseo/i, 'security'], [/safety|securit/i, 'safety']],
  tradeOf(s) { const r = this.TRADE_RE.find(([re]) => re.test(String(s || ''))); return r ? r[1] : ''; },
  /* header row: the one with DATE and the problem column */
  header(rows) {
    for (let i = 0; i < Math.min(rows.length, 15); i++) {
      const h = (rows[i] || []).map(v => norm(Xlsx.str(v)));
      const find = re => h.findIndex(x => re.test(x));
      const text = find(/working list|description|probleme|problem|defect|job|travail|task/);
      const date = find(/^date/);
      if (text >= 0 && date >= 0) return { row: i, date, text, hour: find(/hour|heure|time/), who: find(/report|name|nom|signal/), loc: find(/location|lieu|place|cabin|local/), com: find(/comment|status|statut|remark|remarque|observ/) };
    }
    return null;
  },
  /* COMMENTS → what happened to the job */
  outcome(c) {
    const s = norm(c);
    if (!s) return { st: 'created' };
    if (/\b(done|fixed|ok|finished|completed|repaired|fait|termine|repare)\b/.test(s)) return { st: 'completed', work: 'Done (Maintenance Report)' };
    if (/command from (the )?bridge|bridge order|ordre passerelle/.test(s)) return { st: 'completed', work: 'Not a fault: command from the Bridge' };
    if (/\bspare|\bpieces?\b|\bparts?\b|\breq\b|requisition/.test(s)) { const m = /\b\d{3,5}-\d{4}[a-z]?-\d{3,5}\b/i.exec(String(c)) || /\breq\.?\s*(?:no\.?|n°)?\s*([\w\-\/]+)/i.exec(String(c)); return { st: 'on_hold', reason: HOLD_REASONS[0], order: m ? (m[1] || m[0]) : '' }; }
    if (/shipyard|dry ?dock|chantier|arret technique|cannot do anything|cannot be done|can ?not|sannot|impossible|welded|weldded/.test(s)) return { st: 'on_hold', reason: 'Waiting for port / shipyard', ext: 'shipyard' };
    if (/contractor|external|exterieur|sous-traitant|supplier|technician from shore|shore/.test(s)) return { st: 'on_hold', reason: 'Waiting for port / shipyard', ext: 'contractor' };
    const tr = /\bfor (the )?(\w+)|\bto (the )?(bosun|bosco|plumber|electrician|carpenter|electronician|it|reefer)/.exec(s);
    if (tr) { const t = this.tradeOf(tr[2] || tr[4]); if (t) return { st: 'created', trade: t }; }
    if (/pending|waiting|wait|en attente|a faire|todo|to do|in progress|ongoing/.test(s)) return { st: /in progress|ongoing/.test(s) ? 'in_progress' : 'created' };
    return { st: 'created', note: true };
  },
  /* LOCATION (+ text) → cabins and a place on the plan */
  place(locRaw, text) {
    const loc = Xlsx.str(locRaw);
    const pack = Pack.available();
    const isCabin = n => pack ? !!Zones.cabin(n) : +n >= 200 && +n < 1000;
    let cabins = parseCabins(loc).filter(isCabin);
    if (!cabins.length && /section|zone|deck|corridor|from cabin/i.test(loc + ' ' + text)) cabins = parseCabins(text).filter(isCabin);
    let l = null;
    if (cabins.length && pack) l = Zones.locOf(Zones.cabin(cabins[0]));
    else if (loc && pack && !cabins.length) {
      const STOP = ['deck', 'pont', 'main', 'the', 'area', 'room', 'side', 'near', 'aft', 'fwd', 'forward', 'port', 'stbd', 'starboard', 'and', 'in', 'on', 'of'];
      const words = norm(loc).replace(/\b(deck|pont|dk)\s*\d+\b/g, ' ').split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !STOP.includes(w));
      const deck = (/\b(?:deck|pont|dk)\s*(\d{1,2})\b/i.exec(loc) || [])[1];
      let cands = words.length ? Zones.all().filter(z => { const zw = norm(z.n).split(/[^a-z0-9]+/); return words.every(w => zw.includes(w)); }) : [];
      if (deck) { const d = 'DK' + pad2(deck); const inDeck = cands.filter(z => z.d === d); if (inDeck.length) cands = inDeck; }
      cands.sort((a, b) => a.n.length - b.n.length);
      if (cands.length >= 1 && cands.length <= 3) l = Zones.locOf(cands[0], loc);
      else if (deck) l = { zoneName: loc, deck: 'DK' + pad2(deck), x: null, y: null };
    }
    if (!l && loc && !cabins.length) l = { zoneName: loc, deck: null, x: null, y: null };
    if (l && cabins.length && pack && !/^cabin/i.test(loc) && !/^\d/.test(loc.trim())) l.precision = loc;
    return { loc: l, cabins };
  },
  key(trade, date, time, loc, text) { return 'xl|' + trade + '|' + date + '|' + (time || '') + '|' + norm(Xlsx.str(loc)).replace(/\s+/g, ' ') + '|' + norm(text).replace(/\s+/g, ' ').trim(); },
  cap(s) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s ? s[0].toUpperCase() + s.slice(1) : ''; },

  /* file → lines to import */
  parse(book, fileName) {
    const lines = [], skipped = [];
    book.sheets.forEach(sh => {
      const rows = sh.rows;
      const trade = this.tradeOf(sh.name) || this.tradeOf(Xlsx.str((rows[1] || [])[0])) || this.tradeOf(Xlsx.str((rows[0] || [])[0]));
      const H = this.header(rows);
      if (!H) { if (rows.some(r => r.length)) skipped.push(sh.name); return; }
      for (let i = H.row + 1; i < rows.length; i++) {
        const r = rows[i] || [];
        const text = Xlsx.str(r[H.text]);
        if (!text) continue;
        const date = Xlsx.toDate(r[H.date]);
        const time = H.hour >= 0 ? Xlsx.toTime(r[H.hour]) : (Xlsx.isDT(r[H.date]) ? r[H.date].time : null);
        const com = H.com >= 0 ? Xlsx.str(r[H.com]) : '';
        const o = this.outcome(com);
        const { loc, cabins } = this.place(H.loc >= 0 ? r[H.loc] : '', text);
        const when = date ? new Date(date + 'T' + (time || '12:00') + ':00') : new Date();
        lines.push({ sheet: sh.name, row: i + 1, trade: o.trade || trade, fromTrade: o.trade ? trade : '', date, time, reportedAt: when.toISOString(),
          who: this.cap(H.who >= 0 ? Xlsx.str(r[H.who]) : ''), locRaw: H.loc >= 0 ? Xlsx.str(r[H.loc]) : '', loc, cabins, text: this.cap(text), com, o,
          key: this.key(trade, date, time, H.loc >= 0 ? r[H.loc] : '', text), file: fileName });
      }
    });
    return { lines, skipped };
  },

  async run() {
    if (!Auth.isManager()) return;
    const files = await pickFiles({ accept: '.xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv' });
    if (!files[0]) return;
    let book;
    try { book = await Xlsx.read(files[0]); } catch (e) { toast(e.message, 'err', 7000); return; }
    const { lines, skipped } = this.parse(book, files[0].name);
    if (!lines.length) { toast('No line found: the file needs a DATE column and a WORKING LIST (or DESCRIPTION) column.', 'err', 8000); return; }
    const byKey = new Map(Store.jobs().filter(j => j.importKey).map(j => [j.importKey, j]));
    lines.forEach(l => {
      const j = byKey.get(l.key);
      l.action = !j ? 'new' : (l.o.st === 'completed' && Store.isActive(j) ? 'close' : 'same');
      l.job = j;
    });
    const n = a => lines.filter(l => l.action === a).length;
    const ST = { created: 'Created', in_progress: 'In progress', on_hold: 'On hold', completed: 'Completed' };
    const rowHTML = l => `<tr class="${l.action === 'same' ? 'muted' : ''}"><td>${esc(l.sheet)}</td><td class="nowrap">${l.date ? fmtDate(l.date, { day: '2-digit', month: 'short' }) : '—'}${l.time ? ' ' + l.time : ''}</td>
      <td translate="no">${esc(l.text)}</td><td translate="no">${l.cabins.length ? '🚪 ' + esc(l.cabins.join(' ')) : esc(l.loc ? l.loc.zoneName : l.locRaw)}${l.loc && l.loc.x != null ? ' ✓' : ''}</td>
      <td>${l.trade ? esc(funcShort(l.trade)) : '—'}${l.fromTrade ? ' <span class="small muted">(' + I18n.tr('from') + ' ' + esc(I18n.tr(funcShort(l.fromTrade))) + ')</span>' : ''}</td>
      <td>${I18n.tr(ST[l.o.st])}${l.o.ext ? ' · ' + EXT[l.o.ext].ico : ''}${l.o.order ? ' · ' + esc(l.o.order) : ''} <span class="small muted" translate="no">${esc(l.com)}</span></td>
      <td>${l.action === 'new' ? '<span class="badge ok">' + I18n.tr('new') + '</span>' : l.action === 'close' ? '<span class="badge">' + I18n.tr('to complete') + '</span>' : '<span class="small">' + I18n.tr('already imported') + '</span>'}</td></tr>`;
    const body = el(`<div>
      <p><b>${esc(files[0].name)}</b> — ${lines.length} ${I18n.tr('line(s)')} · ${book.sheets.length} ${I18n.tr('tab(s)')}</p>
      <div class="kpis k3 imp-k"><div class="kpi"><div class="v">${n('new')}</div><div class="l">New jobs</div></div><div class="kpi ok"><div class="v">${n('close')}</div><div class="l">Open jobs now done</div></div><div class="kpi"><div class="v">${n('same')}</div><div class="l">Already imported</div></div></div>
      ${skipped.length ? `<p class="small muted">${I18n.tr('Tabs without a DATE / WORKING LIST header, ignored:')} ${esc(skipped.join(', '))}</p>` : ''}
      <label class="row"><input type="checkbox" id="im-ver" checked> Mark the lines “done” as checked (no manager check needed)</label>
      <label class="row"><input type="checkbox" id="im-pax" checked> Cabins → category PAX (other places: Crew)</label>
      <p class="small muted">The COMMENTS column gives the status: done → Completed · no spare / waiting for spare → On hold (spare part, requisition no.) · for bosun → Bosco · command from Bridge → Completed (not a fault) · cannot be done on board → Technical stop · other → Created. The cabin numbers are placed on the plan.</p>
      <div class="imp-table"><table class="tbl"><thead><tr><th>Tab</th><th>Date</th><th>Problem</th><th>Place</th><th>In charge</th><th>Status</th><th></th></tr></thead><tbody>${lines.map(rowHTML).join('')}</tbody></table></div>
    </div>`);
    const todo = n('new') + n('close');
    openModal({ title: 'Import a Maintenance Report (Excel)', body, cls: 'wide', actions: [{ label: 'Cancel' }, ...(todo ? [{ label: '⇪ Import ' + todo + ' line(s)', cls: 'primary', onClick: () => {
      const r = this.apply(lines, { verified: $('#im-ver', body).checked, pax: $('#im-pax', body).checked });
      toast(I18n.tr(r.created + ' job(s) created') + (r.closed ? ' · ' + I18n.tr(r.closed + ' job(s) completed') : ''), 'ok', 6000);
      App.filters.v = ['all']; App.go('#/jobs');
    } }] : [])] });
  },

  apply(lines, { verified, pax }) {
    let created = 0, closed = 0;
    const me = Auth.user ? Auth.user.id : '';
    lines.forEach(l => {
      if (l.action === 'close') {
        Store.complete(l.job.id, { work: l.o.work + (/^\s*done\s*$/i.test(l.com) ? '' : ' — ' + l.com) });
        if (verified) Store.verify(l.job.id, 'Imported from the Maintenance Report');
        if (Store.isPax(l.job)) l.job.paxInformed = { date: nowISO(), by: '', note: 'Maintenance Report (Excel)' };
        closed++; return;
      }
      if (l.action !== 'new') return;
      const o = l.o, at = l.reportedAt;
      const src = I18n.tr('Imported from') + ' ' + l.file + ' — ' + l.sheet + ', ' + I18n.tr('line') + ' ' + l.row;
      const j = Store.createJob({
        importKey: l.key, title: l.text.slice(0, 140), trade: l.trade, cat: pax && l.cabins.length ? 'pax' : 'crew', priority: 'low', type: 'problem',
        description: [l.text.length > 140 ? l.text : '', l.com && (o.note || o.st !== 'created') ? 'Excel: ' + l.com : ''].filter(Boolean).join('\n'),
        reporter: l.who || '—', loc: l.loc, cabins: l.cabins.filter(c => c !== cabinOfLoc(l.loc)), reportedAt: at, createdAt: at, due: 'd3', dueDate: Store.dueDate(toISODate(new Date(at)), 'd3'),
        status: o.st === 'completed' ? 'completed' : o.st,
        hold: o.st === 'on_hold' ? { reason: o.reason, details: l.com || 'Maintenance Report', part: o.reason === HOLD_REASONS[0] ? { designation: '', supplier: '', order: o.order || '' } : null, eta: '', since: at, by: '' } : null,
        completion: o.st === 'completed' ? { date: at, by: '', work: o.work + (l.com && !/^\s*done\s*$/i.test(l.com) ? ' — ' + l.com : ''), parts: '', imported: true } : null,
        verified: o.st === 'completed' && verified ? { date: nowISO(), by: me, note: 'Imported from the Maintenance Report' } : null,
        ext: o.ext ? { kind: o.ext, note: l.com, date: at, by: '' } : null,
        paxInformed: o.st === 'completed' ? { date: at, by: '', note: 'Maintenance Report (Excel)' } : null,
        imported: { file: l.file, sheet: l.sheet, row: l.row, at: nowISO(), by: me }
      }, { silent: true, journalText: src });
      j.journal[0].date = at;
      if (l.cabins.length > 1) { j.ckPlaces = true; j.checklist = syncChecklist([], jobPlaces(j), true).map(i => o.st === 'completed' ? Object.assign(i, { done: true, at, by: '' }) : i); }
      if (l.fromTrade) j.journal.push(Store.entry('edit', 'Person in charge: ' + funcLabel(l.fromTrade) + ' → ' + funcLabel(l.trade) + '\nExcel: ' + l.com, { date: at }));
      if (o.st === 'completed') j.journal.push(Store.entry('completed', 'Completed\n' + j.completion.work, { date: at }));
      if (o.st === 'on_hold') j.journal.push(Store.entry('status', 'Created → On hold\n' + Store.holdText(j.hold), { date: at }));
      created++;
    });
    Store.save();
    return { created, closed };
  }
};
