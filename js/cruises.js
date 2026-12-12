/* Cruise schedule: each cruise has a code (CC031226), a name and its dates.
   Jobs belong to the cruise during which they were reported (computed from the dates):
   filter the jobs and make the report of one cruise. Managers enter the cruises or import
   the ship's schedule (Excel or CSV). Stored in the shared collection (shared.cr_*). */
'use strict';

/* default code: CC + departure day (CC031226 = departure 3 December 2026) */
const cruiseCode = from => from ? 'CC' + from.slice(8, 10) + from.slice(5, 7) + from.slice(2, 4) : '';
const cruiseLabel = c => c ? [c.code, c.name].filter(Boolean).join(' — ') : '';
const cruiseDates = c => fmtDate(c.from, { day: 'numeric', month: 'short' }) + ' → ' + fmtDate(c.to || c.from, { day: 'numeric', month: 'short', year: 'numeric' });
function cruiseJobs(c, L = Store.jobs()) { return L.filter(j => { const x = Store.cruiseOf(j.reportedAt); return x && x.id === c.id; }); }

Views.cruises = () => {
  App.setTitle('Cruises');
  if (!Auth.isManager()) { App.go('#/home', true); return; }
  const all = Store.cruises();
  const today = todayISO();
  const cur = Store.currentCruise();
  const next = all.filter(c => c.from > today);
  const past = all.filter(c => (c.to || c.from) < today).reverse();
  const jobs = Store.jobs();
  const stats = c => { const L = cruiseJobs(c, jobs); return { n: L.length, open: L.filter(j => Store.isActive(j)).length, done: L.filter(j => j.status === 'completed').length }; };
  const row = c => { const s = stats(c); return `<li class="cr-row ${cur && cur.id === c.id ? 'cur' : ''}"><div class="grow"><b translate="no">${esc(c.code || '—')}</b> ${c.name ? `<span translate="no">${esc(c.name)}</span>` : ''}<br><span class="small muted">${cruiseDates(c)}${c.embark || c.disembark ? ' · ' + esc([c.embark, c.disembark].filter(Boolean).join(' → ')) : ''}</span></div>
    ${s.n ? `<a class="badge" href="#/jobs?cr=${c.id}">${s.n} job(s)</a>${s.open ? `<span class="badge late">${s.open} open</span>` : ''}` : ''}${(c.stops || []).length ? `<button class="btn sm" data-it="${c.id}" title="Itinerary">🗺</button>` : ''}<button class="btn sm" data-ed="${c.id}">✎</button></li>`; };
  let curHTML = '<p class="muted">No cruise in progress today. Add the cruises or import the ship\'s schedule.</p>';
  if (cur) {
    const s = stats(cur), len = daysBetween(cur.from, cur.to || cur.from) + 1, day = daysBetween(cur.from, today) + 1;
    curHTML = `<div class="cr-cur"><div class="cr-code" translate="no">${esc(cur.code)}</div><div class="grow"><b translate="no">${esc(cur.name || '')}</b><div class="small muted">${cruiseDates(cur)} · ${I18n.tr('day')} ${day}/${len}${cur.embark || cur.disembark ? ' · ' + esc([cur.embark, cur.disembark].filter(Boolean).join(' → ')) : ''}</div>
      <div class="cr-bar"><span style="width:${Math.min(100, 100 * day / len)}%"></span></div></div></div>
      <div class="kpis k3 mt"><a class="kpi" href="#/jobs?cr=${cur.id}"><div class="v">${s.n}</div><div class="l">Jobs reported</div></a><a class="kpi late" href="#/jobs?cr=${cur.id}&v=active"><div class="v">${s.open}</div><div class="l">Still open</div></a><a class="kpi ok" href="#/jobs?cr=${cur.id}&v=completed"><div class="v">${s.done}</div><div class="l">Completed</div></a></div>
      ${Itinerary.at().length ? `<p class="today-pos"><span class="muted small">${I18n.tr('Today')}</span> <b translate="no">${esc(Itinerary.todayText())}</b></p>` : ''}
      ${(cur.stops || []).length ? `<details class="mt" open><summary><b>Itinerary</b></summary>${Itinerary.table(cur.stops)}</details>` : ''}
      <div class="btn-row mt"><button class="btn" data-rep="${cur.id}">🖨 Cruise report</button><button class="btn" data-xl="${cur.id}">⬇ Maintenance Report (Excel)</button></div>`;
  }
  $('#view').innerHTML = `
    ${bannerHTML('aurore', 'Cruises')}
    <div class="grid grid-2">
      <div>
        <div class="card"><h2>${ico('ship')} Cruise in progress</h2>${curHTML}</div>
        <div class="card"><h2>Schedule</h2>
          <p class="small muted">Each job belongs to the cruise during which it was reported: filter the jobs per cruise (Jobs page) and print the report of a cruise.</p>
          <div class="btn-row"><button class="btn primary" id="cr-imp">⇪ Import the ship's itinerary (Excel)</button><button class="btn" id="cr-add">＋ Add a cruise</button></div>
          <p class="small muted">Navigation export (e.g. MXPItineraryLCC.xls, .xlsx or .csv): cruise number, where the ship is each day, alongside / at anchor / at sea, ETA and ETD. Import it again when the itinerary changes: the cruises are updated.</p>
        </div>
        <div class="card"><h2>Maintenance Report (Excel)</h2>
          <p class="small muted">The former Excel working list (one tab per trade: DATE, HOUR, REPORTER, LOCATION, WORKING LIST, COMMENTS): each line becomes a job. The same file can be imported again: nothing is duplicated.</p>
          <button class="btn" id="cr-mr">⇪ Import a Maintenance Report</button></div>
      </div>
      <div>
        <div class="card"><h2>Next cruises (${next.length})</h2>${next.length ? `<ul class="linklist">${next.map(row).join('')}</ul>` : '<p class="muted small">None.</p>'}</div>
        ${cur ? `<div class="card"><h2>In progress</h2><ul class="linklist">${row(cur)}</ul></div>` : ''}
        <div class="card"><h2>Past cruises (${past.length})</h2>${past.length ? `<ul class="linklist">${past.map(row).join('')}</ul>` : '<p class="muted small">None.</p>'}</div>
      </div>
    </div>`;
  $('#cr-add').onclick = () => Cruises.edit(null);
  $('#cr-imp').onclick = () => Cruises.importSchedule();
  $('#cr-mr').onclick = () => MaintImport.run();
  $$('[data-ed]').forEach(b => b.onclick = () => Cruises.edit(b.dataset.ed));
  $$('[data-it]').forEach(b => b.onclick = () => { const c = Store.cruise(b.dataset.it); openModal({ title: c.code + ' — ' + cruiseDates(c), body: el(`<div>${Itinerary.table(c.stops)}</div>`), cls: 'wide', actions: [{ label: 'Close' }] }); });
  $$('[data-rep]').forEach(b => b.onclick = () => { const c = Store.cruise(b.dataset.rep); Exporter.dialog(async () => Reports.cruiseDoc(c), { title: 'Cruise report', subject: 'Maintenance report — ' + cruiseLabel(c) }); });
  $$('[data-xl]').forEach(b => b.onclick = () => Cruises.excel(Store.cruise(b.dataset.xl)));
};

const Cruises = {
  edit(id) {
    const c = id ? clone(Store.cruise(id)) : { code: '', name: '', from: '', to: '', embark: '', disembark: '', notes: '' };
    const last = Store.cruises().slice(-1)[0];
    if (!id && last && last.to) c.from = last.to;
    const body = el(`<div>
      <div class="grid grid-2"><div><label class="f">Departure *</label><input type="date" id="ce-f" value="${esc(c.from)}"></div><div><label class="f">Return *</label><input type="date" id="ce-t" value="${esc(c.to)}"></div></div>
      <div class="grid grid-2"><div><label class="f">Code</label><input type="text" id="ce-c" value="${esc(c.code)}" placeholder="CC031226" translate="no"></div><div><label class="f">Name / itinerary</label><input type="text" id="ce-n" value="${esc(c.name)}" placeholder="e.g. Antarctica — Weddell Sea"></div></div>
      <div class="grid grid-2"><div><label class="f">Embarkation port</label><input type="text" id="ce-e" value="${esc(c.embark)}" placeholder="Ushuaia"></div><div><label class="f">Disembarkation port</label><input type="text" id="ce-d" value="${esc(c.disembark)}"></div></div>
      <label class="f">Notes</label><textarea id="ce-o" rows="2">${esc(c.notes || '')}</textarea>
    </div>`);
    const code = $('#ce-c', body);
    let auto = !c.code || c.code === cruiseCode(c.from);
    code.oninput = () => { auto = !code.value; };
    $('#ce-f', body).onchange = e => { if (auto) code.value = cruiseCode(e.target.value); const t = $('#ce-t', body); if (!t.value || t.value < e.target.value) t.value = addDays(e.target.value, 10); };
    const acts = [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', onClick: () => {
      const f = $('#ce-f', body).value, t = $('#ce-t', body).value;
      if (!f || !t) { toast('Give the departure and return dates.', 'err'); return false; }
      if (t < f) { toast('The return is before the departure.', 'err'); return false; }
      const o = Store.cruises().find(x => x.id !== id && x.from < t && f < (x.to || x.from));
      const nm = $('#ce-n', body).value.trim();
      Store.saveCruise(Object.assign(c, { nameSet: !!nm && nm !== c.name ? true : c.nameSet || false, code: $('#ce-c', body).value.trim() || cruiseCode(f), name: nm, from: f, to: t, embark: $('#ce-e', body).value.trim(), disembark: $('#ce-d', body).value.trim(), notes: $('#ce-o', body).value.trim() }));
      if (o) toast(I18n.tr('Overlaps cruise') + ' ' + o.code, 'err', 5000); else toast('Cruise saved', 'ok');
      Views.cruises();
    } }];
    if (id) acts.unshift({ label: '🗑 Delete', cls: 'danger', onClick: async () => { if (await confirmBox('Delete this cruise? The jobs are kept.', 'Delete', true)) { Store.deleteCruise(id); Views.cruises(); } } });
    openModal({ title: id ? 'Cruise ' + c.code : 'New cruise', body, actions: acts });
  },

  /* ship's schedule: one line per cruise; the columns are recognised by their title, and can be changed */
  async importSchedule() {
    const files = await pickFiles({ accept: '.xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv' });
    if (!files[0]) return;
    let book;
    try { book = await Xlsx.read(files[0]); } catch (e) { toast(e.message, 'err', 7000); return; }
    for (const sh of book.sheets) { const it = Itinerary.parse(sh.rows); if (it) { Itinerary.preview(it, files[0].name); return; } }
    // the tab with the most lines holding a date
    const dated = sh => sh.rows.filter(r => r.some(v => Xlsx.toDate(v))).length;
    const sheet = book.sheets.slice().sort((a, b) => dated(b) - dated(a))[0];
    if (!sheet || !dated(sheet)) { toast('No date found in this file.', 'err', 6000); return; }
    const rows = sheet.rows;
    const first = rows.findIndex(r => r.some(v => Xlsx.toDate(v)));
    const hi = Math.max(0, first - 1);
    const head = rows[first] && rows[hi] !== rows[first] && (rows[hi] || []).some(v => typeof v === 'string') ? rows[hi] : [];
    const ncol = Math.max(...rows.slice(first, first + 50).map(r => r.length), head.length);
    const colName = i => Xlsx.str(head[i]) || I18n.tr('Column') + ' ' + String.fromCharCode(65 + i);
    const dateCols = [], txtCols = [];
    for (let i = 0; i < ncol; i++) {
      const vals = rows.slice(first, first + 30).map(r => r[i]).filter(v => v != null && v !== '');
      if (!vals.length) continue;
      (vals.filter(v => Xlsx.toDate(v)).length >= vals.length * 0.6 ? dateCols : txtCols).push(i);
    }
    const H = head.map(v => norm(Xlsx.str(v)));
    const pick = (re, from) => from.find(i => re.test(H[i] || ''));
    const M = {
      from: pick(/start|from|begin|depart|embark|debut|du\b|date d/, dateCols) ?? dateCols[0],
      to: pick(/end|\bto\b|until|arriv|disembark|return|fin|retour|au\b/, dateCols) ?? dateCols.find(i => i !== (pick(/start|from|begin|depart|embark|debut/, dateCols) ?? dateCols[0])),
      code: pick(/code|voyage|cruise ?(no|n|number|#)|croisiere|ref/, txtCols),
      name: pick(/itinerar|name|nom|destination|title|titre|descr|program/, txtCols),
      embark: pick(/(embark|depart|from).*port|port.*(embark|depart)|^from$|^port$|^departure$/, txtCols),
      disembark: pick(/(disembark|arriv).*port|port.*(disembark|arriv)|^to$|^arrival$/, txtCols)
    };
    if (M.name == null) M.name = txtCols.find(i => ![M.code, M.embark, M.disembark].includes(i));
    const F = [['from', 'Departure *', dateCols], ['to', 'Return *', dateCols], ['code', 'Code', txtCols], ['name', 'Name / itinerary', txtCols], ['embark', 'Embarkation port', txtCols], ['disembark', 'Disembarkation port', txtCols]];
    const body = el(`<div><p><b>${esc(files[0].name)}</b> — ${esc(sheet.name)}</p>
      <div class="grid grid-3">${F.map(([k, l, cols]) => `<div><label class="f">${l}</label><select data-m="${k}"><option value="">—</option>${cols.concat(cols === txtCols ? dateCols : txtCols).map(i => `<option value="${i}" ${M[k] === i ? 'selected' : ''}>${esc(colName(i))}</option>`).join('')}</select></div>`).join('')}</div>
      <div class="imp-table mt" id="cs-prev"></div></div>`);
    const parse = () => {
      const out = [];
      rows.slice(first).forEach(r => {
        const f = M.from != null ? Xlsx.toDate(r[M.from]) : null; if (!f) return;
        let t = M.to != null ? Xlsx.toDate(r[M.to]) : null; if (!t || t < f) t = f;
        const g = k => M[k] != null ? Xlsx.str(r[M[k]]) : '';
        out.push({ from: f, to: t, code: g('code') || cruiseCode(f), name: g('name'), embark: g('embark'), disembark: g('disembark') });
      });
      return out;
    };
    let list = [];
    const prev = () => {
      list = parse();
      const ex = Store.cruises();
      list.forEach(c => { const o = ex.find(x => x.code === c.code || x.from === c.from); c.id = o ? o.id : null; });
      $('#cs-prev', body).innerHTML = `<p class="small muted">${list.length} ${I18n.tr('cruise(s)')} · ${list.filter(c => c.id).length} ${I18n.tr('already in the schedule (updated)')}</p>
        <table class="tbl"><thead><tr><th>Code</th><th>Departure</th><th>Return</th><th>Name / itinerary</th><th>Ports</th></tr></thead><tbody>${list.map(c => `<tr><td translate="no">${esc(c.code)}${c.id ? ' ✓' : ''}</td><td class="nowrap">${fmtDate(c.from)}</td><td class="nowrap">${fmtDate(c.to)}</td><td translate="no">${esc(c.name)}</td><td translate="no">${esc([c.embark, c.disembark].filter(Boolean).join(' → '))}</td></tr>`).join('')}</tbody></table>`;
    };
    $$('[data-m]', body).forEach(s => s.onchange = () => { M[s.dataset.m] = s.value === '' ? null : +s.value; prev(); });
    prev();
    openModal({ title: 'Import the ship\'s schedule', body, cls: 'wide', actions: [{ label: 'Cancel' }, { label: '⇪ Import', cls: 'primary', onClick: () => {
      if (!list.length) { toast('Choose the departure date column.', 'err'); return false; }
      list.forEach(c => { const o = c.id ? Store.cruise(c.id) : null; Store.saveCruise(Object.assign({}, o || {}, c, { id: c.id || undefined, name: c.name || (o && o.name) || '', embark: c.embark || (o && o.embark) || '', disembark: c.disembark || (o && o.disembark) || '' })); });
      toast(I18n.tr(list.length + ' cruise(s) imported'), 'ok');
      Views.cruises();
    } }] });
  },

  /* Maintenance Report in the former Excel layout: one tab per trade, + status, completion date, days */
  excel(c) {
    const L = (c ? cruiseJobs(c).filter(inCruiseReport) : Store.jobs()).filter(j => !j.deleted);
    if (!L.length) { toast('No job reported during this cruise.', 'err'); return; }
    const title = 'Maintenance Report' + (c ? ' — ' + c.code : '');
    downloadBlob(this.excelBlob(L, title), safeFileName(title + ' ' + todayISO()) + '.xlsx');
  },
  /* one sheet per person in charge, like the ship's Maintenance Report */
  excelBlob(L, title) {
    const trades = TRADES.filter(t => L.some(j => j.trade === t));
    if (L.some(j => !j.trade || !TRADES.includes(j.trade))) trades.push('');
    const sheets = trades.map(t => {
      const R = L.filter(j => (TRADES.includes(j.trade) ? j.trade : '') === t).sort((a, b) => (a.reportedAt || '').localeCompare(b.reportedAt || ''));
      return {
        name: (t ? funcShort(t) : I18n.tr('Not assigned')).toUpperCase().slice(0, 31),
        title: [title, t ? funcLabel(t).toUpperCase() : I18n.tr('Not assigned')],
        head: ['No.', 'DATE', 'HOUR', 'REPORTER /NAME', 'LOCATION', 'WORKING LIST', 'STATUS', 'COMMENTS', 'COMPLETED', 'DAYS'].map(h => I18n.tr(h)),
        widths: [10, 11, 7, 16, 18, 48, 13, 40, 11, 6],
        rows: R.map(j => {
          const d = new Date(j.reportedAt);
          const loc = [j.loc ? j.loc.zoneName : '', (j.cabins || []).join(' ')].filter(Boolean).join(' ');
          const end = j.completion ? j.completion.date : null;
          const com = j.status === 'completed' ? (j.completion && j.completion.work) || '' : j.status === 'on_hold' && j.hold ? Store.holdText(j.hold).replace(/\n/g, ' — ') : '';
          const hc = jobCat(j) === 'hzd' ? Hzd.parts(j).map(p => p.text).join(' — ') : '';
          return [j.num, { date: toISODate(d) }, pad2(d.getHours()) + ':' + pad2(d.getMinutes()), j.reporter || Store.userName(j.createdBy), loc, j.title,
            I18n.tr(STATUSES[j.status].label) + (jobExt(j) ? ' · ' + I18n.tr(EXT[jobExt(j)].label) : ''), [com, hc].filter(Boolean).join(' — '), end ? { date: toISODate(new Date(end)) } : '',
            daysBetween(toISODate(d), end ? toISODate(new Date(end)) : todayISO())];
        })
      };
    });
    return XlsxWrite.book(sheets);
  }
};

/* Ship's itinerary (navigation export, e.g. MXPItineraryLCC.xls): one line per call,
   grouped by cruise number. Only what matters on board is kept: where the ship is each day,
   alongside / at anchor / at sea, and the ETA / ETD. */
const STOP_KIND = { quay: { label: 'Alongside', ico: '🛳', fr: 'À quai' }, anchor: { label: 'At anchor', ico: '⚓', fr: 'Au mouillage' }, sea: { label: 'At sea', ico: '🌊', fr: 'En mer' } };
const Itinerary = {
  parse(rows) {
    for (let h = 0; h < Math.min(rows.length, 12); h++) {
      const H = (rows[h] || []).map(v => norm(Xlsx.str(v)).trim());
      const f = (...res) => { for (const re of res) { const i = H.findIndex(x => re.test(x)); if (i >= 0) return i; } return -1; };
      const code = f(/^cruise ?(no|n|number|#|code)/, /^voyage/), date = f(/^date$/);
      if (code < 0 || date < 0) continue;
      const C = { code, date, loc: f(/^location$/, /^port$/, /place|lieu/), country: f(/^country$/, /pays/), call: f(/call type/), turn: f(/turn ?around/),
        berth: f(/confirmed berthing/, /expected berthing/, /berthing/), pier: f(/pier|anchorage|quai/), eta: f(/^eta$/, /published eta/), etd: f(/^etd$/, /published etd/) };
      if (C.loc < 0) continue;
      const stops = [];
      for (let i = h + 1; i < rows.length; i++) {
        const r = rows[i] || [];
        const cd = Xlsx.str(r[C.code]), d = Xlsx.toDate(r[C.date]);
        if (!cd || !d) continue;
        const g = k => C[k] >= 0 ? Xlsx.str(r[C[k]]) : '';
        const t = k => C[k] >= 0 ? Xlsx.toTime(r[C[k]]) || '' : '';
        let place = g('loc').replace(/\s+/g, ' ').trim();
        const berth = norm(g('berth')), call = norm(g('call')), country = g('country');
        let kind = /dock|quay|alongside|berth/.test(berth) ? 'quay' : /anchor/.test(berth) ? 'anchor' : /engine|sea|cruising/.test(berth) || /sea/.test(call) || /at sea/i.test(country) ? 'sea' : 'quay';
        if (/pilot|\bplt\b/i.test(place) || (kind === 'sea' && /mouth\b/i.test(place))) continue; // pilot stations, fjord entrances: not useful on board
        if (/^at sea\b/i.test(place)) place = 'At sea';
        stops.push({ code: cd, date: d, place, country: /at sea/i.test(country) ? '' : country, kind, pier: g('pier'), eta: t('eta'), etd: t('etd'), turn: /true|yes|oui|1/.test(norm(g('turn'))) || /turn/.test(call) });
      }
      if (!stops.length) return null;
      const by = new Map();
      stops.forEach(x => { if (!by.has(x.code)) by.set(x.code, []); by.get(x.code).push(x); });
      const list = [...by.entries()].map(([code, S]) => ({ code, stops: S.sort((a, b) => a.date.localeCompare(b.date)) })).sort((a, b) => a.stops[0].date.localeCompare(b.stops[0].date));
      list.forEach((c, i) => {
        c.from = c.stops[0].date;
        const last = c.stops[c.stops.length - 1].date, nx = list[i + 1];
        c.to = nx && daysBetween(last, nx.stops[0].date) <= 1 ? nx.stops[0].date : last;
        const ports = [...new Set(c.stops.filter(x => x.kind !== 'sea').map(x => x.place.split(',')[0].trim()))];
        c.embark = (c.stops.find(x => x.turn) || c.stops[0]).place;
        c.disembark = nx && daysBetween(last, nx.stops[0].date) <= 1 ? nx.stops[0].place : c.stops[c.stops.length - 1].place;
        c.name = ports.slice(0, 6).join(' · ') + (ports.length > 6 ? ' …' : '');
        c.stops = c.stops.map(({ code, ...x }) => x);
      });
      return list;
    }
    return null;
  },
  preview(list, file) {
    const ex = Store.cruises();
    list.forEach(c => { const o = ex.find(x => x.code === c.code) || ex.find(x => x.from === c.from); c.id = o ? o.id : null; });
    const body = el(`<div><p><b>${esc(file)}</b> — ${list.length} ${I18n.tr('cruise(s)')}, ${list.reduce((a, c) => a + c.stops.length, 0)} ${I18n.tr('call(s)')} · ${list.filter(c => c.id).length} ${I18n.tr('already in the schedule (updated)')}</p>
      <p class="small muted">Kept: cruise number, where the ship is each day (alongside, at anchor, at sea), ETA and ETD. Pilot stations are left out.</p>
      <div class="imp-table">${list.map(c => `<h3 style="margin:.6rem 0 .2rem" translate="no">${esc(c.code)}${c.id ? ' ✓' : ''} <span class="small muted">${cruiseDates(c)}</span></h3>${Itinerary.table(c.stops)}`).join('')}</div></div>`);
    openModal({ title: 'Import the ship\'s itinerary', body, cls: 'wide', actions: [{ label: 'Cancel' }, { label: '⇪ Import', cls: 'primary', onClick: () => {
      list.forEach(c => { const o = c.id ? Store.cruise(c.id) : null; Store.saveCruise(Object.assign({}, o || {}, { id: c.id || undefined, code: c.code, from: c.from, to: c.to, embark: c.embark, disembark: c.disembark, stops: c.stops, name: (o && o.name && o.nameSet) ? o.name : c.name, source: file })); });
      toast(I18n.tr(list.length + ' cruise(s) imported'), 'ok');
      Views.cruises();
    } }] });
  },
  kindHTML(k) { const K = STOP_KIND[k] || STOP_KIND.quay; return `<span class="stop-k k-${k}">${K.ico} ${I18n.lang === 'fr' ? K.fr : K.label}</span>`; },
  time(x) { return [x.eta && x.eta !== '00:00' ? 'ETA ' + x.eta : '', x.etd && x.etd !== '23:59' ? 'ETD ' + x.etd : '', x.etd === '23:59' ? (I18n.lang === 'fr' ? 'nuit à bord' : 'overnight') : ''].filter(Boolean).join(' · '); },
  table(stops, today = todayISO()) {
    return `<table class="tbl itin"><tbody>${stops.map(x => `<tr class="${x.date === today ? 'today' : x.date < today ? 'past' : ''}"><td class="nowrap" translate="no">${fmtDate(x.date, { weekday: 'short', day: 'numeric', month: 'short' })}</td><td translate="no"><b>${esc(x.place)}</b>${x.country ? ` <span class="small muted">${esc(x.country)}</span>` : ''}${x.pier ? `<br><span class="small muted">${esc(x.pier)}</span>` : ''}${x.turn ? ' <span class="badge">' + I18n.tr('Turnaround') + '</span>' : ''}</td><td>${this.kindHTML(x.kind)}</td><td class="nowrap small" translate="no">${this.time(x)}</td></tr>`).join('')}</tbody></table>`;
  },
  /* where the ship is on a day (all the calls of that day) */
  at(d = todayISO()) { const out = []; Store.cruises().forEach(c => (c.stops || []).forEach(x => { if (x.date === d) out.push(x); })); return out; },
  todayText(d = todayISO()) { const S = this.at(d); return S.length ? S.map(x => `${STOP_KIND[x.kind].ico} ${x.place}${this.time(x) ? ' (' + this.time(x) + ')' : ''}`).join(' → ') : ''; }
};

/* Minimal .xlsx writer (inline strings, a date style, bold header, column widths, frozen header) */
const XlsxWrite = {
  x: s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''),
  cell(v, r, c, style) {
    const ref = String.fromCharCode(65 + c) + r;
    if (v == null || v === '') return '';
    if (typeof v === 'number') return `<c r="${ref}"${style ? ` s="${style}"` : ''}><v>${v}</v></c>`;
    if (typeof v === 'object' && v.date) { const n = (Date.UTC(+v.date.slice(0, 4), +v.date.slice(5, 7) - 1, +v.date.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5; return `<c r="${ref}" s="1"><v>${n}</v></c>`; }
    return `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t xml:space="preserve">${this.x(v)}</t></is></c>`;
  },
  sheet(s) {
    const rows = [];
    let r = 1;
    s.title.forEach((t, i) => rows.push(`<row r="${r}">${this.cell(t, r++, 0, i ? 3 : 4)}</row>`));
    const hr = r;
    rows.push(`<row r="${r}">${s.head.map((h, c) => this.cell(h, r, c, 2)).join('')}</row>`); r++;
    s.rows.forEach(row => { rows.push(`<row r="${r}">${row.map((v, c) => this.cell(v, r, c, typeof v === 'string' ? 5 : 0)).join('')}</row>`); r++; });
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="${hr}" topLeftCell="A${hr + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${s.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData>${s.rows.length ? `<autoFilter ref="A${hr}:${String.fromCharCode(64 + s.head.length)}${hr + s.rows.length}"/>` : ''}</worksheet>`;
  },
  book(sheets) {
    const used = new Set();
    const names = sheets.map(s => { let n = s.name.replace(/[\\/?*[\]:]/g, ' ') || 'Sheet', k = 2; while (used.has(n)) n = s.name.slice(0, 28) + ' ' + k++; used.add(n); return n; });
    const files = [
      ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${this.x(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="3"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="13"/><color rgb="FF0B2545"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1D5FA0"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"><color rgb="FFB9C7D6"/></left><right style="thin"><color rgb="FFB9C7D6"/></right><top style="thin"><color rgb="FFB9C7D6"/></top><bottom style="thin"><color rgb="FFB9C7D6"/></bottom></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1"><alignment vertical="top"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1"><alignment vertical="top" horizontal="left"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
      ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, this.sheet(s)])
    ];
    return new Blob([Zip.build(files)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
};
