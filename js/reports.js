/* Documents: job sheet, work list (per technician / trade), job list, weekly report */
'use strict';

const Reports = {
  jobRow(j) {
    const cab = (j.cabins || []).length ? '\n🚪 ' + jobCabins(j).join(' ') : '';
    return [j.num, prioText(j), j.title + (j.loc ? '\n📍 ' + lieuText(j.loc) : '') + cab, inChargeText(j), STATUSES[j.status].label + (j.status === 'on_hold' && j.hold ? ' — ' + j.hold.reason : '') + (jobExt(j) ? ' — ' + EXT[jobExt(j)].label : ''), fmtDate(j.dueDate) + (Store.isLate(j) ? ' (overdue)' : '')];
  },
  head: ['No.', 'Priority', 'Job / location', 'In charge', 'Status', 'Due'],

  async jobDoc(j) {
    const blocks = [{ t: 'title', text: j.num + ' — ' + j.title, sub: prioText(j) + ' · ' + STATUSES[j.status].label }];
    blocks.push({ t: 'kv', rows: [
      ['Person in charge', j.trade ? funcLabel(j.trade) : 'Not assigned'],
      ['Category', jobCat(j) ? PRIOS[jobCat(j)].label + ' — ' + PRIOS[jobCat(j)].long : '—'],
      ['Priority', PRIOS[jobLevel(j)].label],
      ['Type', TYPES[jobType(j)].label],
      ['Location', j.loc ? lieuText(j.loc) : '—'],
      ...(jobCabins(j).length > 1 || (j.cabins || []).length ? [['Cabins', jobCabins(j).join(', ')]] : []),
      ...((j.spaces || []).length ? [['Other places', j.spaces.map(z => z.name + ' (' + DECK_LABEL(z.deck) + ')').join(', ')]] : []),
      ...(jobExt(j) ? [['Needs', EXT[jobExt(j)].long + (j.ext.note ? ' — ' + j.ext.note : '')]] : []),
      ...(Store.cruiseOf(j.reportedAt) ? [['Cruise', cruiseLabel(Store.cruiseOf(j.reportedAt))]] : []),
      ...(Store.links(j).length ? [['Linked jobs', Store.links(j).map(x => x.num + ' ' + x.title).join('\n')]] : []),
      ...(j.pax ? [['Passenger', Store.paxText(j.pax)]] : []),
      ['Reported by', (j.reporter || Store.userName(j.createdBy)) + ' — ' + fmtDateTime(j.reportedAt)],
      ['Created by', Store.userLabel(j.createdBy)],
      ['Due', fmtDate(j.dueDate) + (Store.isLate(j) ? ' (overdue)' : '')],
      ['Technician(s)', (j.assignees || []).map(x => Store.userLabel(x)).join(', ') || '—'],
      ...(Store.isPax(j) && j.status === 'completed' ? [['Guest informed', j.paxInformed ? fmtDateTime(j.paxInformed.date) + ' — ' + Store.userName(j.paxInformed.by) : 'not yet']] : [])
    ] });
    if (j.description) { blocks.push({ t: 'h', text: 'Description' }, { t: 'p', text: j.description }); }
    if ((j.checklist || []).length) blocks.push({ t: 'h', text: 'Checklist' + ' (' + ckDone(j) + '/' + j.checklist.length + ')' }, { t: 'table', raw: [1], head: ['✓', 'Task / place', 'Done'], rows: j.checklist.map(i => [i.done ? '☑' : '☐', ckText(i), i.done ? fmtDateTime(i.at) + (i.by ? ' — ' + Store.userName(i.by) : '') : '']) });
    if (j.instructions) { blocks.push({ t: 'h', text: 'Instructions' }, { t: 'p', text: j.instructions }); }
    const ph = (j.photos || []).filter(p => !p.deleted);
    if (ph.length) blocks.push({ t: 'imgs', items: await Promise.all(ph.map(async p => { const i = await Exporter.imgFromBlob(p.annotated || p.blob); if (i) i.caption = p.caption || ''; return i; })) });
    (await planSnapshots(j, { w: 1000, h: 380 })).forEach(s => blocks.push({ t: 'imgs', width: 100, items: [{ src: s.src, w: 1000, h: 380 }] }));
    if (j.status === 'on_hold' && j.hold) blocks.push({ t: 'h', text: 'On hold' }, { t: 'p', text: Store.holdText(j.hold) });
    if (j.completion) {
      blocks.push({ t: 'h', text: 'Completed' }, { t: 'kv', rows: [['On', fmtDateTime(j.completion.date)], ['By', Store.userLabel(j.completion.by)], ['Parts used', j.completion.parts || '—'], ['Checked', j.verified ? fmtDateTime(j.verified.date) + ' — ' + Store.userName(j.verified.by) : 'not yet']] }, { t: 'p', text: j.completion.work || '' });
      if (j.completion.photo) { const i = await Exporter.imgFromBlob(j.completion.photo); if (i) { i.caption = 'After'; blocks.push({ t: 'imgs', items: [i] }); } }
    }
    blocks.push({ t: 'h', text: 'History' }, { t: 'table', raw: [1], head: ['Date', 'By', 'Event'], rows: j.journal.map(e => [fmtDateTime(e.date), e.author || '', e.text]) });
    return { rawTitle: true, title: j.num + ' ' + j.title, subtitle: 'Job sheet', filename: j.num + '_' + j.title, blocks };
  },

  /* Work list to give to a technician (or a whole trade): what is to be done, most urgent first */
  async workListDoc({ uid: who, trade, withPhotos = false, includeHold = true }) {
    const u = who ? Store.user(who) : null;
    let L = Store.jobs().filter(j => Store.isActive(j) && (includeHold || j.status !== 'on_hold'));
    if (u) L = L.filter(j => Store.isInCharge(j, u));
    else if (trade) L = L.filter(j => j.trade === trade);
    L = Store.sort(L);
    const name = u ? Store.userLabel(u.id) : trade ? funcLabel(trade) : 'All trades';
    const blocks = [{ t: 'title', text: 'Work list — ' + name, sub: fmtDate(todayISO(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' · ' + L.length + ' job(s)' }];
    if (!L.length) blocks.push({ t: 'p', sys: true, text: 'No job to do.' });
    else {
      blocks.push({ t: 'table', raw: [3], head: ['✓', ...this.head], rows: L.map(j => ['☐', ...this.jobRow(j)]) });
      blocks.push({ t: 'h', text: 'Details' });
      for (const j of L) {
        blocks.push({ t: 'h', level: 2, text: `${j.num} · ${prioText(j)} · ${j.title}` });
        blocks.push({ t: 'kv', rows: [['Location', j.loc ? lieuText(j.loc) : '—'], ['Due', fmtDate(j.dueDate) + (Store.isLate(j) ? ' (overdue)' : '')], ...(j.pax ? [['Passenger', Store.paxText(j.pax)]] : []), ['Reported by', (j.reporter || Store.userName(j.createdBy)) + ', ' + fmtDate(j.reportedAt)], ['Status', STATUSES[j.status].label + (j.hold ? ' — ' + j.hold.reason : '')]] });
        if (j.description) blocks.push({ t: 'p', text: j.description });
        if (j.instructions) blocks.push({ t: 'p', text: '➤ ' + j.instructions });
        if ((j.checklist || []).length) blocks.push({ t: 'p', text: j.checklist.map(i => (i.done ? '☑ ' : '☐ ') + ckText(i)).join('   ') });
        if (withPhotos) {
          const ph = (j.photos || []).filter(p => !p.deleted).slice(0, 2);
          if (ph.length) blocks.push({ t: 'imgs', width: 32, items: await Promise.all(ph.map(p => Exporter.imgFromBlob(p.annotated || p.blob, 700))) });
        }
        blocks.push({ t: 'p', sys: true, text: 'Done: ☐   Remarks: ________________________________________________' });
      }
    }
    return { title: 'Work list — ' + name, subtitle: 'Work list', filename: 'Work_list_' + name + '_' + todayISO(), blocks };
  },

  /* several jobs chosen by a manager: a summary table, then the full sheet of each job (one per page) */
  async selectionDoc(L) {
    const title = I18n.tr('Selected jobs');
    const blocks = [{ t: 'title', text: title, sub: fmtDate(todayISO()) + ' · ' + L.length + ' job(s)' }, { t: 'table', raw: [2], head: this.head, rows: L.map(j => this.jobRow(j)) }];
    for (const j of L) { const d = await this.jobDoc(j); blocks.push({ t: 'pb' }, ...d.blocks); }
    return { title: 'Selected jobs (' + L.length + ')', subtitle: 'Job sheets', filename: 'Jobs_' + L.slice(0, 4).map(j => j.num).join('_') + (L.length > 4 ? '_etc' : '') + '_' + todayISO(), blocks };
  },

  listDoc(L, title) {
    return { title, subtitle: 'Job list', filename: title, blocks: [{ t: 'title', text: title, sub: fmtDate(todayISO()) + ' · ' + L.length + ' job(s)' }, { t: 'table', raw: [2], head: this.head, rows: L.map(j => this.jobRow(j)) }] };
  },

  weeklyDoc(from) {
    const to = todayISO();
    const all = Store.jobs();
    const created = all.filter(j => j.reportedAt.slice(0, 10) >= from);
    const done = all.filter(j => j.completion && j.completion.date.slice(0, 10) >= from);
    const act = Store.sort(all.filter(j => Store.isActive(j)));
    const late = act.filter(j => Store.isLate(j));
    const hold = act.filter(j => j.status === 'on_hold');
    const blocks = [{ t: 'title', text: 'Maintenance report', sub: fmtDate(from) + ' → ' + fmtDate(to) }];
    blocks.push({ t: 'kv', rows: [['Jobs reported', String(created.length)], ['Jobs completed', String(done.length)], ['Active jobs', String(act.length)], ['Overdue', String(late.length)], ['On hold', String(hold.length)], ['HZD / PAX active', String(act.filter(j => ['hzd', 'pax'].includes(jobCat(j))).length)]] });
    blocks.push({ t: 'h', text: 'By person in charge' }, { t: 'table', head: ['Person in charge', 'Active', 'Overdue', 'On hold', 'Completed in period'], rows: TRADES.map(t => [funcLabel(t), act.filter(j => j.trade === t).length, late.filter(j => j.trade === t).length, hold.filter(j => j.trade === t).length, done.filter(j => j.trade === t).length].map(String)).filter(r => r.slice(1).some(x => x !== '0')) });
    if (late.length) blocks.push({ t: 'h', text: 'Overdue' }, { t: 'table', raw: [2], head: this.head, rows: late.map(j => this.jobRow(j)) });
    if (hold.length) blocks.push({ t: 'h', text: 'On hold' }, { t: 'table', raw: [1, 3], head: ['No.', 'Job', 'In charge', 'Reason', 'Expected'], rows: hold.map(j => [j.num, j.title, inChargeText(j), Store.holdText(j.hold), j.hold && j.hold.eta ? fmtDate(j.hold.eta) : '—']) });
    if (done.length) blocks.push({ t: 'h', text: 'Completed in the period' }, { t: 'table', raw: [1, 2], head: ['No.', 'Job', 'Completed by', 'On', 'Checked'], rows: done.map(j => [j.num, j.title, Store.userName(j.completion.by), fmtDate(j.completion.date), j.verified ? '✔' : '']) });
    const ext = act.filter(j => jobExt(j));
    if (ext.length) blocks.push({ t: 'h', text: 'Technical stop / outside contractor' }, { t: 'table', raw: [1, 3], head: ['No.', 'Job', 'In charge', 'Needs'], rows: ext.map(j => [j.num, j.title, inChargeText(j), EXT[jobExt(j)].label + (j.ext.note ? ' — ' + j.ext.note : '')]) });
    blocks.push({ t: 'h', text: 'All active jobs' }, { t: 'table', raw: [2], head: this.head, rows: act.map(j => this.jobRow(j)) });
    return { title: 'Maintenance report ' + fmtDate(to), subtitle: 'Maintenance report', filename: 'Maintenance_report_' + to, blocks };
  },

  /* report of one cruise: what was reported during it, what was done, what is left for the next one */
  cruiseDoc(c) {
    const L = cruiseJobs(c).filter(j => !j.deleted && inCruiseReport(j));
    const done = L.filter(j => j.status === 'completed');
    const open = Store.sort(L.filter(j => Store.isActive(j)));
    const days = j => j.completion ? daysBetween(j.reportedAt.slice(0, 10), j.completion.date.slice(0, 10)) : null;
    const dd = done.map(days).filter(x => x != null);
    const blocks = [{ t: 'title', text: 'Cruise report — ' + cruiseLabel(c), sub: cruiseDates(c) + ([c.embark, c.disembark].some(Boolean) ? ' · ' + [c.embark, c.disembark].filter(Boolean).join(' → ') : '') }];
    blocks.push({ t: 'kv', rows: [['Jobs reported', String(L.length)], ['Jobs completed', String(done.length)], ['Still open', String(open.length)], ['HZD / PAX reported', String(L.filter(j => ['hzd', 'pax'].includes(jobCat(j))).length)], ['Average time to complete', dd.length ? (dd.reduce((a, b) => a + b, 0) / dd.length).toFixed(1) + ' d' : '—'], ['Technical stop / outside contractor', String(L.filter(j => jobExt(j)).length)]] });
    blocks.push({ t: 'h', text: 'By person in charge' }, { t: 'table', head: ['Person in charge', 'Reported', 'Completed', 'Still open'], rows: TRADES.map(t => [funcLabel(t), L.filter(j => j.trade === t).length, done.filter(j => j.trade === t).length, open.filter(j => j.trade === t).length].map(String)).filter(r => r[1] !== '0') });
    const cab = {};
    L.forEach(j => jobCabins(j).forEach(n => { (cab[n] = cab[n] || []).push(j); }));
    const rep = Object.entries(cab).filter(([, v]) => v.length > 1).sort((a, b) => b[1].length - a[1].length);
    if (rep.length) blocks.push({ t: 'h', text: 'Cabins with several jobs' }, { t: 'table', raw: [2], head: ['Cabin', 'Jobs', 'Problems'], rows: rep.map(([n, v]) => [n, String(v.length), v.map(j => j.num + ' ' + j.title).join('\n')]) });
    if (open.length) blocks.push({ t: 'h', text: 'Still open at the end of the cruise' }, { t: 'table', raw: [2], head: this.head, rows: open.map(j => this.jobRow(j)) });
    if (done.length) blocks.push({ t: 'h', text: 'Completed' }, { t: 'table', raw: [1, 2], head: ['No.', 'Job', 'Completed by', 'On', 'Days'], rows: done.map(j => [j.num, j.title, Store.userName(j.completion.by), fmtDate(j.completion.date), String(days(j))]) });
    return { title: 'Cruise report ' + c.code, subtitle: 'Cruise report', filename: 'Cruise_report_' + c.code, blocks };
  }
};
