/* Screens: home (per profile), job list, plan, calendar */
'use strict';

const Views = {};

/* ---------- Shared pieces ---------- */
function prioBadge(p) {
  if (p && typeof p === 'object') return (jobCat(p) ? prioBadge(jobCat(p)) + ' ' : '') + prioBadge(jobLevel(p));
  return PRIOS[p] ? `<span class="badge prb pr-${p}" title="${esc(PRIOS[p].long)}">${PRIOS[p].label}</span>` : ''; }
function statusBadge(s) { return `<span class="badge st-${s}">${STATUSES[s] ? STATUSES[s].label : s}</span>`; }
function dueBadge(j) {
  if (!j.dueDate || !Store.isActive(j)) return '';
  const d = Store.daysLeft(j);
  if (d < 0) return `<span class="badge late">Overdue ${-d} d</span>`;
  if (d === 0) return `<span class="badge soon">Due today</span>`;
  if (d <= 2) return `<span class="badge soon">Due in ${d} d</span>`;
  return `<span class="badge">Due ${fmtDate(j.dueDate, { day: '2-digit', month: 'short' })}</span>`;
}
function inChargeText(j) {
  const a = (j.assignees || []).map(x => Store.userName(x));
  return a.length ? a.join(', ') : (j.trade ? funcLabel(j.trade) : 'Not assigned');
}
function firstPhoto(j) { const p = (j.photos || []).find(x => !x.deleted); return p ? (p.annotated || p.blob) : null; }
function jobCard(j, sel) {
  const ph = firstPhoto(j);
  const v = Store.toVerify(j) && Auth.isManager();
  return `<a class="fcard pr-${prioKey(j)} ${Store.isActive(j) ? '' : 'closed'} ${sel ? 'sel' : ''}" href="#/job/${j.id}" data-id="${j.id}">
    ${ph ? `<img class="thumb" data-blob="${ph}" alt="">` : ''}
    <div class="grow">
      <div class="t">${j.title ? ut(j.title) : '(no title)'}</div>
      <div class="meta"><span>${esc(j.num)}</span><span>${j.trade ? funcIcon(j.trade) + ' ' : ico('user') + ' '}${esc(inChargeText(j))}</span>${j.loc ? `<span>${ico('pin')} ${esc(j.loc.zoneName || '')}${j.loc.deck ? ' · ' + DECK_LABEL(j.loc.deck) : ''}</span>` : ''}${(j.cabins || []).length ? `<span class="cabs" translate="no">🚪 ${esc(jobCabins(j).join(' '))}</span>` : ''}${(j.spaces || []).length ? `<span>📍 +${j.spaces.length}</span>` : ''}${(j.links || []).length ? `<span>🔗 ${j.links.length}</span>` : ''}</div>
      <div class="badges">${prioBadge(j)}${j.pax && j.pax.lang ? ` <span class="badge">🗣 ${esc(j.pax.lang)}</span>` : ''} ${statusBadge(j.status)} ${dueBadge(j)} ${v ? '<span class="badge verify">✔ To check</span>' : ''}${j.verified ? '<span class="badge">✔ Checked</span>' : ''}${j.noCruise && canHideFromCruise() ? '<span class="badge">🚫 Not in the cruise report</span>' : ''}${Store.isHoldLate(j) ? '<span class="badge late">Part late</span>' : ''}${(j.checklist || []).length ? `<span class="badge ${ckDone(j) === j.checklist.length ? 'ok' : ''}">☑ ${ckDone(j)}/${j.checklist.length}</span>` : ''}${jobExt(j) ? `<span class="badge ext">${EXT[jobExt(j)].ico} ${EXT[jobExt(j)].label}</span>` : ''}</div>
    </div></a>`;
}
function emptyState(msg, action) { return `<div class="empty"><div class="empty-ico">${ico('compass')}</div><p>${msg}</p>${action || ''}</div>`; }
function listHTML(L, empty = 'Nothing here.') { return L.length ? `<div class="flist">${L.map(j => jobCard(j)).join('')}</div>` : `<p class="muted">${empty}</p>`; }
/* photo banner at the top of a page */
function bannerHTML(img, title) { return `<div class="photo-banner pb" style="background-image:url(img/illus/${img}.webp)"><h1>${title}</h1></div>`; }

function heroHTML(sub) {
  const u = Auth.user;
  const h = new Date().getHours();
  const hello = h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  return `<div class="hero photo"><img class="hero-mono" src="img/logo/monogramme-blanc.png" alt="">
    <div class="hero-user">${avatarHTML(u, 'lg')}<div><h1>${hello}${hasName(u) ? ', ' + esc(u.name.split(' ')[0]) : ''}</h1>
    <div class="hero-date">${esc(userFunc(u))} · ${new Date().toLocaleDateString(I18n.locale(), { weekday: 'long', day: 'numeric', month: 'long' })}</div></div></div>
    ${sub ? `<div class="quick">${sub}</div>` : ''}</div>`;
}
/* PAX jobs completed, guest not told yet (Reception, Hotel Manager) */
function toInformList() { return Store.visibleJobs().filter(j => Store.toInform(j) && Store.can('inform', j)).sort((a, b) => (b.completion?.date || '').localeCompare(a.completion?.date || '')); }
function informHTML() {
  const L = toInformList(); if (!L.length) return '';
  return `<div class="card inform-card mt"><h2>🛎 Guests to inform (${L.length})</h2><p class="small muted">These passenger problems are fixed: tell the guest, then confirm.</p>
    ${L.map(j => `<div class="inform-item">${jobCard(j)}<div class="inform-pax"><span class="small" translate="no">${esc(Store.paxText(j.pax) || '')}</span><button class="btn sm ok" data-inf="${j.id}">✔ Guest informed</button></div></div>`).join('')}</div>`;
}
function bindInform() { $$('[data-inf]').forEach(b => b.onclick = () => informGuest(b.dataset.inf, () => App.render())); }

function barsHTML(rows, hrefFn) {
  const max = Math.max(1, ...rows.map(r => r.n));
  return rows.length ? `<div class="bars">${rows.map(r => `<a class="bar" href="${hrefFn(r)}"><span class="lbl">${r.label}</span><span class="track"><span class="fill late" style="width:${100 * r.late / max}%"></span><span class="fill" style="width:${100 * (r.n - r.late) / max}%"></span></span><b>${r.n}</b></a>`).join('')}</div>` : '<p class="muted small">No active job.</p>';
}

/* ---------- Home ---------- */
Views.home = () => {
  App.setTitle('Home');
  const p = Auth.profile();
  if (p === 'manager') return Views.homeManager();
  if (p === 'technician') return Views.homeTech();
  return Views.homeService();
};

/* manager: 'My trades' / 'All jobs' switch (shared by the dashboard and the job list) */
function scopeBarHTML() {
  const sc = Store.scopeOf();
  if (!sc) return '';
  const all = App.filters.s === 'all';
  return `<div class="chips scope-bar" id="scope"><button class="chip ${all ? '' : 'on'}" data-s="mine"><b>My trades</b>${sc.map(t => `<span class="sc-t">${funcIcon(t)} ${funcShort(t)}</span>`).join('')}</button><button class="chip ${all ? 'on' : ''}" data-s="all">All jobs</button></div>`;
}
function bindScope(redraw) { $$('#scope .chip').forEach(c => c.onclick = () => { App.filters.s = c.dataset.s; redraw(); }); }
/* My dashboard (2.16.0): each person chooses the order of the list "To do", how many jobs it shows and the cards on the dashboard.
   Kept in the profile (user.dash), so it follows the person on every device. */
const DASH_SORTS = [['created', 'Newest first'], ['oldest', 'Oldest first'], ['prio', 'Priority'], ['due', 'Due date'], ['trade', 'Person in charge']];
const DASH_CARDS = {
  manager: [['kpis', 'Figures at the top'], ['cruise', 'Cruise of the day'], ['check', 'Completed — to check'], ['hold', 'On hold'], ['new', 'New — not seen yet'], ['trade', 'Active jobs by person in charge'], ['tech', 'By technician'], ['ext', 'Technical stop / outside contractor']],
  technician: [['kpis', 'Figures at the top'], ['colleagues', 'Assigned to colleagues'], ['done', 'Completed by me']],
  service: [['done', 'Recently completed']]
};
const Dash = {
  cfg() { return Object.assign({ sort: 'created', n: 8, hide: [], hzd: false }, (Auth.user && Auth.user.dash) || {}); },
  set(patch) { Store.saveUser(Object.assign({}, Auth.user, { dash: Object.assign(this.cfg(), patch) })); Auth.refresh(); },
  on(k) { return !this.cfg().hide.includes(k); },
  sort(L) { const s = this.cfg().sort; return s === 'oldest' ? calSort(L, 'created').reverse() : calSort(L, s); },
  prune() { $$('#view [data-dash]').forEach(c => { if (!this.on(c.dataset.dash)) c.outerHTML = ''; }); },
  sortLabel() { return (DASH_SORTS.find(x => x[0] === this.cfg().sort) || DASH_SORTS[0])[1]; },
  head(title) { return `<h2 class="row" style="gap:.5rem"><span class="grow">${title}</span><a class="small muted dash-sort" href="#/settings" title="${esc(I18n.tr('Change in Settings'))}">⇅ ${esc(I18n.tr(this.sortLabel()))}</a></h2>`; }
};
const scoped = L => App.filters.s === 'all' ? L : L.filter(j => Store.inScope(j));

Views.homeManager = () => {
  // the HZD jobs have their own page: on the dashboard they only count in the HZD card
  const DC = Dash.cfg(), every = scoped(Store.jobs()), all = DC.hzd ? every : every.filter(j => jobCat(j) !== 'hzd');
  const act = all.filter(j => Store.isActive(j));
  const late = act.filter(j => Store.isLate(j));
  const urgent = Dash.sort(act.filter(j => jobCat(j) === 'pax' || (DC.hzd && jobCat(j) === 'hzd') || Store.isLate(j))), nTodo = DC.n || urgent.length;
  const hold = Store.sort(act.filter(j => j.status === 'on_hold'));
  const check = all.filter(j => Store.toVerify(j)).sort((a, b) => (b.completion?.date || '').localeCompare(a.completion?.date || ''));
  const created = act.filter(j => j.status === 'created');
  const ext = Store.sort(act.filter(j => jobExt(j)));
  const sc = App.filters.s === 'all' ? null : Store.scopeOf();
  const byTrade = (sc || TRADES).map(t => { const L = act.filter(j => j.trade === t); return { key: t, label: funcIcon(t) + ' ' + funcLabel(t), n: L.length, late: L.filter(j => Store.isLate(j)).length }; }).filter(r => r.n);
  const unassigned = act.filter(j => !j.trade && !(j.assignees || []).length);
  const byTech = Store.techniciansOf().filter(u => !sc || sc.includes(u.func)).map(u => { const L = act.filter(j => (j.assignees || []).includes(u.id)); return { key: u.id, label: esc(uName(u)), n: L.length, late: L.filter(j => Store.isLate(j)).length }; }).filter(r => r.n);
  $('#view').innerHTML = `
    ${heroHTML('<a class="btn primary" href="#/new">＋ New job</a><a class="btn" href="#/reports">🖨 Work lists</a>' + (Auth.canAdmin() ? '<a class="btn" href="#/crew">👥 Crew</a>' : ''))}
    ${scopeBarHTML()}
    ${Dash.on('kpis') ? `<div class="kpis k6">
      <a class="kpi" href="#/jobs?v=active"><div class="v">${act.length}</div><div class="l">Active jobs</div></a>
      <a class="kpi late" href="#/jobs?v=late"><div class="v">${late.length}</div><div class="l">Overdue</div></a>
      <a class="kpi crit" href="${Auth.isManager() ? '#/hzd' : '#/jobs?v=active&p=hzd'}"><div class="v">${every.filter(j => Store.isActive(j) && jobCat(j) === 'hzd').length}</div><div class="l">HZD</div></a>
      <a class="kpi pax" href="#/jobs?v=active&p=pax"><div class="v">${act.filter(j => jobCat(j) === 'pax').length}</div><div class="l">PAX</div></a>
      <a class="kpi soon" href="#/jobs?v=on_hold"><div class="v">${hold.length}</div><div class="l">On hold</div></a>
      <a class="kpi ok" href="#/jobs?v=check"><div class="v">${check.length}</div><div class="l">Completed — to check</div></a>
    </div>` : ''}
    ${Dash.on('cruise') ? cruiseStrip() : ''}
    ${storageWarnHTML()}
    ${informHTML()}
      <div class="grid grid-2 mt">
      <div>
        <div class="card">${Dash.head('To do')}${listHTML(urgent.slice(0, nTodo), 'Nothing to do. 👍')}${urgent.length > nTodo ? `<p><a href="#/jobs?v=late">All (${urgent.length}) →</a></p>` : ''}</div>
        <div class="card" data-dash="check"><h2>Completed — to check (${check.length})</h2>${listHTML(check.slice(0, 6), 'Nothing to check.')}${check.length > 6 ? `<p><a href="#/jobs?v=check">All →</a></p>` : ''}</div>
        <div class="card" data-dash="hold"><h2>On hold (${hold.length})</h2>${hold.length ? `<ul class="linklist">${hold.map(j => `<li>${prioBadge(j)}<a class="grow" href="#/job/${j.id}">${ut(j.title)}<br><span class="muted small">${esc(j.hold ? j.hold.reason : '')}${j.hold && j.hold.eta ? ' · expected ' + fmtDate(j.hold.eta, { day: '2-digit', month: 'short' }) : ''}</span></a>${Store.isHoldLate(j) ? '<span class="badge late">late</span>' : ''}</li>`).join('')}</ul>` : '<p class="muted">None.</p>'}</div>
      </div>
      <div>
        <div class="card" data-dash="new"><h2>New — not seen yet (${created.length})</h2>${created.length ? `<ul class="linklist">${Store.sort(created).slice(0, 8).map(j => `<li>${prioBadge(j)}<a class="grow" href="#/job/${j.id}">${ut(j.title)}</a><span class="small muted nowrap">${esc(inChargeText(j))}</span></li>`).join('')}</ul>` : '<p class="muted">None.</p>'}
          ${unassigned.length ? `<p><a class="badge late" href="#/jobs?v=unassigned">${unassigned.length} job(s) without person in charge →</a></p>` : ''}</div>
        <div class="card" data-dash="trade"><h2>Active jobs by person in charge</h2>${barsHTML(byTrade, r => '#/jobs?v=active&t=' + r.key)}</div>
        <div class="card" data-dash="tech"><h2>By technician</h2>${barsHTML(byTech, r => '#/jobs?v=active&a=' + r.key)}<p class="small muted">Red: overdue.</p></div>
        ${ext.length ? `<div class="card" data-dash="ext"><h2>🏗 Technical stop / outside contractor (${ext.length})</h2><ul class="linklist">${ext.slice(0, 8).map(j => `<li>${prioBadge(j)}<a class="grow" href="#/job/${j.id}">${ut(j.title)}<br><span class="muted small">${EXT[jobExt(j)].ico} ${EXT[jobExt(j)].label}${j.ext.note ? ' — <span translate="no">' + esc(j.ext.note) + '</span>' : ''}</span></a></li>`).join('')}</ul>${ext.length > 8 ? `<p><a href="#/jobs?v=ext">All →</a></p>` : ''}</div>` : ''}
      </div>
    </div>`;
  Dash.prune();
  bindScope(Views.homeManager);
  Blobs.hydrate($('#view')); bindInform();
};

/* the Drive is filling up: reminder on the manager dashboard */
function storageWarnHTML() {
  if (typeof DriveSpace === 'undefined' || !DriveSpace.cfg) return '';
  const d = Settings.get('driveUsage', null), c = DriveSpace.cfg();
  if (!d || !d.used) return '';
  const pct = Math.round(d.used / (c.capacityGB * GB) * 100);
  return pct >= 75 ? `<a class="card sto-alert" href="#/settings">☁ <b>${I18n.tr('Drive ' + pct + ' % full')}</b> — ${I18n.tr('optimise the storage and back up the archive (Settings).')}</a>` : '';
}
/* the cruise in progress, on the manager dashboard */
function cruiseStrip() {
  const c = Store.currentCruise();
  if (!c) return Store.cruises().length ? '' : `<p class="small muted mt">${ico('ship')} <a href="#/cruises">Enter the cruise schedule</a> to follow the jobs per cruise.</p>`;
  const L = cruiseJobs(c);
  const len = daysBetween(c.from, c.to || c.from) + 1, day = daysBetween(c.from, todayISO()) + 1;
  return `<a class="cr-strip mt" href="#/cruises">${ico('ship')}<b translate="no">${esc(c.code)}</b><span class="grow" translate="no">${esc(Itinerary.todayText() || c.name || '')}</span><span class="small">${I18n.tr('day')} ${day}/${len}</span><span class="badge">${L.length} job(s)</span>${L.filter(j => Store.isActive(j)).length ? `<span class="badge late">${L.filter(j => Store.isActive(j)).length} open</span>` : ''}</a>`;
}

Views.homeService = () => {
  const mine = Store.visibleJobs();
  const act = Dash.sort(mine.filter(j => Store.isActive(j)));
  const done = mine.filter(j => j.status === 'completed' && !j.deleted).sort((a, b) => (b.completion?.date || '').localeCompare(a.completion?.date || '')).slice(0, 10);
  $('#view').innerHTML = `
    ${heroHTML()}
    <a class="report-btn" href="#/new"><span>＋</span><div><b>Report a problem</b><small>Photo, place on the plan, priority — 1 minute</small></div></a>
    ${informHTML()}
    <div class="grid grid-2 mt">
      <div class="card">${Dash.head(I18n.tr('My reports in progress') + ' (' + act.length + ')')}${listHTML(act, 'No open report.')}</div>
      <div class="card" data-dash="done"><h2>Recently completed</h2>${listHTML(done, 'Nothing yet.')}</div>
    </div>`;
  Dash.prune();
  Blobs.hydrate($('#view')); bindInform();
};

Views.homeTech = () => {
  const u = Auth.user;
  const mine = Dash.sort(Store.myJobs().filter(j => Store.isActive(j)));
  const trade = Dash.sort(Store.jobs().filter(j => Store.isActive(j) && j.trade === u.func && !mine.includes(j)));
  const done = Store.jobs().filter(j => j.status === 'completed' && j.completion && j.completion.by === u.id).sort((a, b) => b.completion.date.localeCompare(a.completion.date)).slice(0, 8);
  $('#view').innerHTML = `
    ${heroHTML('<a class="btn" href="#/new">＋ Report a problem</a><a class="btn" href="#/plan">⌖ Plan</a>')}
    <div class="kpis k3" data-dash="kpis">
      <a class="kpi" href="#/jobs?v=mine"><div class="v">${mine.length}</div><div class="l">My jobs</div></a>
      <a class="kpi late" href="#/jobs?v=mine"><div class="v">${mine.filter(j => Store.isLate(j)).length}</div><div class="l">Overdue</div></a>
      <a class="kpi soon" href="#/jobs?v=mine"><div class="v">${mine.filter(j => j.status === 'on_hold').length}</div><div class="l">On hold</div></a>
    </div>
    <div class="grid grid-2 mt">
      <div class="card">${Dash.head('My jobs to do')}${listHTML(mine, 'No job for you. 👍')}</div>
      <div>
        ${trade.length ? `<div class="card" data-dash="colleagues"><h2>${esc(funcLabel(u.func))} — assigned to colleagues (${trade.length})</h2>${listHTML(trade)}</div>` : ''}
        <div class="card" data-dash="done"><h2>Completed by me</h2>${listHTML(done, 'Nothing yet.')}</div>
      </div>
    </div>`;
  Dash.prune();
  Blobs.hydrate($('#view'));
};

/* ---------- Job list ---------- */
/* Multi-choice filter: a drop-down with tick boxes. sel = array of the values ticked (empty = all). */
function mselHTML(id, allLabel, opts, sel) {
  return `<details class="msel ${sel.length ? 'on' : ''}" id="${id}" data-all="${esc(allLabel)}"><summary>${mselSummary(allLabel, opts, sel)}</summary><div class="msel-pop">
    ${opts.map(([v, l]) => `<label class="msel-o"><input type="checkbox" value="${esc(v)}" ${sel.includes(v) ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}
    <div class="msel-foot"><button type="button" class="btn sm" data-clear>Clear</button><button type="button" class="btn sm primary" data-ok>OK</button></div></div></details>`;
}
function mselSummary(allLabel, opts, sel) {
  if (!sel.length) return `<span>${esc(allLabel)}</span>`;
  const first = (opts.find(o => o[0] === sel[0]) || [sel[0], sel[0]])[1];
  return `<span>${esc(first)}</span>${sel.length > 1 ? `<b class="mc">+${sel.length - 1}</b>` : ''}`;
}
function bindMsel(id, opts, onChange) {
  const d = $('#' + id); if (!d) return;
  const vals = () => $$('input:checked', d).map(i => i.value);
  const upd = () => { const v = vals(); d.querySelector('summary').innerHTML = mselSummary(d.dataset.all, opts, v); d.classList.toggle('on', v.length > 0); onChange(v); };
  $$('input', d).forEach(i => i.onchange = upd);
  d.querySelector('[data-clear]').onclick = () => { $$('input', d).forEach(i => { i.checked = false; }); upd(); };
  d.querySelector('[data-ok]').onclick = () => { d.open = false; };
}
document.addEventListener('click', e => $$('details.msel[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }));

const VIEWS_BY_PROFILE = {
  manager: [['active', 'Active'], ['late', 'Overdue'], ['created', 'Created'], ['in_progress', 'In progress'], ['on_hold', 'On hold'], ['ext', '🏗 Technical stop / contractor'], ['check', 'To check'], ['completed', 'Completed'], ['archived', '🗄 Archive'], ['unassigned', 'No person in charge'], ['all', 'All'], ['deleted', '🗑 Bin']],
  technician: [['mine', 'My jobs'], ['active', 'Active (my trade)'], ['on_hold', 'On hold'], ['ext', '🏗 Technical stop / contractor'], ['completed', 'Completed'], ['archived', '🗄 Archive'], ['all', 'All']],
  service: [['active', 'In progress'], ['completed', 'Completed'], ['archived', '🗄 Archive'], ['all', 'All']]
};
const SOLO_VIEWS = ['all', 'deleted'];
function viewMatch(j, v, u) {
  if (v === 'archived') return !!j.archived;
  if (j.archived) return false;
  switch (v) {
    case 'mine': return Store.isActive(j) && Store.isInCharge(j, u);
    case 'active': return Store.isActive(j);
    case 'late': return Store.isLate(j);
    case 'created': case 'in_progress': case 'on_hold': case 'completed': return j.status === v;
    case 'check': return Store.toVerify(j);
    case 'ext': return Store.isActive(j) && !!jobExt(j);
    case 'unassigned': return Store.isActive(j) && !j.trade && !(j.assignees || []).length;
    default: return true;
  }
}
/* filters kept between visits: views (status) and the drop-downs are lists, several values allowed */
function normFilters(F, prof) {
  const arr = x => Array.isArray(x) ? x : x ? [x] : [];
  ['v', 'cat', 'lvl', 't', 'a', 'deck', 'cr'].forEach(k => { F[k] = arr(F[k]); });
  F.cr = F.cr.filter(id => Store.cruise(id));
  if (!JOB_SORTS.some(x => x[0] === F.sort)) F.sort = 'prio';
  const ok = VIEWS_BY_PROFILE[prof].map(x => x[0]);
  F.v = F.v.filter(v => ok.includes(v));
  if (!F.v.length) F.v = [ok[0]];
}
const JOB_SORTS = [['prio', 'Priority'], ['due', 'Due date'], ['created', 'Creation date'], ['cabin', 'Cabin'], ['num', 'Job number']];
Views.jobs = (params, selId) => {
  App.setTitle(Auth.isManager() ? 'Jobs' : Auth.profile() === 'technician' ? 'My jobs' : 'My reports');
  const prof = Auth.profile();
  const F = App.filters;
  if (params) {
    App._pick = null;
    Object.assign(F, { v: params.v ? [params.v] : params.cr ? ['all'] : [], cat: [], lvl: [], t: params.t ? [params.t] : [], a: params.a ? [params.a] : [], deck: params.deck ? [params.deck] : [], cr: params.cr ? [params.cr] : [], q: params.q || '' });
    if (params.sort) F.sort = params.sort;
    if (params.p === 'urgent') F.cat = ['hzd', 'pax'];
    else if (CATS.includes(params.p)) F.cat = [params.p];
    else if (LEVELS.includes(params.p)) F.lvl = [params.p];
  }
  normFilters(F, prof);
  const mgr = prof === 'manager';
  const O = {
    cat: CATS.map(k => [k, PRIOS[k].label + ' — ' + PRIOS[k].long]),
    lvl: LEVELS.map(k => [k, PRIOS[k].label]),
    t: TRADES.map(t => [t, funcLabel(t)]),
    a: mgr ? Store.techniciansOf().map(u => [u.id, Store.userLabel(u.id)]) : [],
    deck: (Pack.available() ? Pack.decks() : DECK_ORDER).slice().reverse().map(d => [d, DECK_LABEL(d)]),
    cr: Store.cruises().slice().reverse().map(c => [c.id, c.code + (c.name ? ' — ' + c.name : '') + ' (' + fmtDate(c.from, { day: '2-digit', month: 'short' }) + ')'])
  };
  $('#view').innerHTML = `
    <div class="split"><div>
      ${mgr ? scopeBarHTML() : ''}
      <div class="filters"><input type="search" id="fq" placeholder="Search (title, number, place, text…)" value="${esc(F.q || '')}"></div>
      <div class="chips" id="fv" style="margin-bottom:.6rem">${VIEWS_BY_PROFILE[prof].map(([k, l]) => `<button class="chip ${F.v.includes(k) ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</div>
      <div class="filters" id="fmsel">
        ${mselHTML('fcat', 'All categories', O.cat, F.cat)}
        ${mselHTML('flvl', 'All levels', O.lvl, F.lvl)}
        ${prof !== 'service' ? mselHTML('ft', 'All persons in charge', O.t, F.t) : ''}
        ${mgr ? mselHTML('fa', 'All technicians', O.a, F.a) : ''}
        ${mselHTML('fdeck', 'All decks', O.deck, F.deck)}
        ${O.cr.length && prof !== 'service' ? mselHTML('fcr', 'All cruises', O.cr, F.cr) : ''}
        <label class="sortsel small">Sort <select id="fsort">${JOB_SORTS.map(([k, l]) => `<option value="${k}" ${F.sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <button class="btn sm ghost" id="freset" hidden>✕ Reset filters</button>
      </div>
      ${mgr ? '<p class="small muted" id="fhzd" style="margin:0 0 .4rem"><span>The HZD jobs are not listed here: choose the HZD category, or open the</span> <a href="#/hzd">HZD page</a>.</p>' : ''}
      <div class="row" style="margin-bottom:.5rem"><span class="muted small" id="fcount"></span><span class="spacer"></span>${mgr ? '<button class="btn sm" id="fpick">☑ Select jobs</button><button class="btn sm" id="fexport">🖨 Export this list</button>' : ''}</div>
      ${mgr ? `<div class="pickbar" id="pickbar" hidden><b id="pick-n"></b><button class="btn sm" data-pk="all">Select all</button><button class="btn sm" data-pk="none">Clear</button><span class="spacer"></span><button class="btn sm primary" data-pk="send">🖨 Export / send</button><button class="btn sm" data-pk="end">Done</button></div>` : ''}
      <div class="flist" id="flist"></div>
    </div><div class="detail-pane" id="detail-pane"></div></div>`;
  const list = () => {
    const q = norm(F.q);
    const u = Auth.user;
    const solo = F.v.find(v => SOLO_VIEWS.includes(v));
    let L = (solo === 'deleted' ? Store.jobs({ deleted: true }) : Store.visibleJobs()).filter(j => {
      if (!solo && !F.v.some(v => viewMatch(j, v, u))) return false;
      // managers: the HZD jobs are on the HZD page; here they come only when the HZD category is chosen
      if (mgr && solo !== 'deleted' && jobCat(j) === 'hzd' && !F.cat.includes('hzd')) return false;
      if (F.cat.length && !F.cat.includes(jobCat(j))) return false;
      if (F.lvl.length && !F.lvl.includes(jobLevel(j))) return false;
      if (mgr && F.s !== 'all' && !F.t.length && !F.a.length && !Store.inScope(j)) return false;
      if (F.t.length && !F.t.includes(j.trade)) return false;
      if (F.a.length && !F.a.some(x => (j.assignees || []).includes(x))) return false;
      if (F.deck.length && (!j.loc || !F.deck.includes(j.loc.deck))) return false;
      if (F.cr.length) { const c = Store.cruiseOf(j.reportedAt); if (!c || !F.cr.includes(c.id)) return false; }
      if (q && !(/^\d{3}$/.test(q.trim()) && jobCabins(j).includes(q.trim())) && !norm([j.num, j.title, j.description, j.instructions, lieuText(j.loc), jobCabins(j).map(c => 'cabin ' + c).join(' '), (j.spaces || []).map(z => z.name).join(' '), (j.checklist || []).map(i => i.text).join(' '), inChargeText(j), Store.userName(j.createdBy), j.reporter, Store.paxText(j.pax)].join(' ')).includes(q)) return false;
      return true;
    });
    if (F.sort === 'prio' && F.v.every(v => v === 'completed' || v === 'check')) L.sort((a, b) => (b.completion?.date || '').localeCompare(a.completion?.date || ''));
    else L = F.sort === 'prio' || F.sort === 'cabin' ? Store.sort(L) : calSort(L, F.sort);
    return L;
  };
  /* sort by cabin: one group per cabin (a job with several cabins is under each of them) */
  const cabinGroups = L => {
    const g = new Map(), none = [];
    L.forEach(j => { const c = jobCabins(j); if (!c.length) none.push(j); c.forEach(n => { if (!g.has(n)) g.set(n, []); g.get(n).push(j); }); });
    return [...[...g.entries()].sort((a, b) => a[0].localeCompare(b[0])), ...(none.length ? [['', none]] : [])];
  };
  const wide = () => matchMedia('(min-width:1100px)').matches;
  const pick = () => App._pick;
  const pickCount = () => {
    const pb = $('#pickbar'); if (!pb) return;
    pb.hidden = !pick(); $('#flist').classList.toggle('picking', !!pick());
    const fp = $('#fpick'); if (fp) fp.hidden = !!pick();
    if (pick()) $('#pick-n').textContent = I18n.tr(pick().size + ' job(s) selected');
  };
  const draw = () => {
    const L = list();
    App._jobList = L;
    $('#fcount').textContent = L.length + ' job(s)';
    const hz = $('#fhzd'); if (hz) hz.hidden = F.cat.includes('hzd');
    $('#freset').hidden = !(F.cat.length || F.lvl.length || F.t.length || F.a.length || F.deck.length || F.cr.length || F.q);
    const card = j => jobCard(j, j.id === App.selected).replace('class="fcard ', `class="fcard ${pick() && pick().has(j.id) ? 'picked' : ''} `);
    $('#flist').innerHTML = !L.length ? emptyState('No job matches these filters.')
      : F.sort === 'cabin' ? cabinGroups(L).map(([n, G]) => `<div class="grp-h">${n ? `🚪 ${I18n.tr('Cabin')} <b translate="no">${esc(n)}</b>` : I18n.tr('No cabin')}<span class="muted small">${G.length} job(s)${n && Zones.cabin && Pack.available() && Zones.cabin(n) ? ' · ' + DECK_LABEL(Zones.cabin(n).d) : ''}</span></div>${G.map(card).join('')}`).join('')
      : L.map(card).join('');
    Blobs.hydrate($('#flist'));
    pickCount();
    $$('#flist .fcard').forEach(a => a.addEventListener('click', e => {
      if (pick()) {
        e.preventDefault();
        const id = a.dataset.id;
        if (pick().has(id)) pick().delete(id); else pick().add(id);
        a.classList.toggle('picked', pick().has(id)); pickCount();
        return;
      }
      if (wide()) { e.preventDefault(); App.selected = a.dataset.id; $$('#flist .fcard').forEach(x => x.classList.toggle('sel', x === a)); JobView.detail(a.dataset.id, $('#detail-pane')); }
    }));
  };
  $('#fq').oninput = debounce(e => { F.q = e.target.value; draw(); }, 200);
  // status views: several at once (union); "All" and "Deleted" stand alone
  $$('#fv .chip').forEach(c => c.onclick = () => {
    const k = c.dataset.v;
    if (SOLO_VIEWS.includes(k)) F.v = [k];
    else {
      F.v = F.v.filter(v => !SOLO_VIEWS.includes(v));
      F.v = F.v.includes(k) ? F.v.filter(v => v !== k) : F.v.concat(k);
      if (!F.v.length) F.v = [k];
    }
    $$('#fv .chip').forEach(x => x.classList.toggle('on', F.v.includes(x.dataset.v)));
    draw();
  });
  [['fcat', 'cat'], ['flvl', 'lvl'], ['ft', 't'], ['fa', 'a'], ['fdeck', 'deck'], ['fcr', 'cr']].forEach(([id, k]) => bindMsel(id, O[k], v => { F[k] = v; draw(); }));
  $('#fsort').onchange = e => { F.sort = e.target.value; draw(); };
  $('#freset').onclick = () => { Object.assign(F, { cat: [], lvl: [], t: [], a: [], deck: [], cr: [], q: '' }); Views.jobs(); };
  bindScope(() => { $$('#scope .chip').forEach(x => x.classList.toggle('on', x.dataset.s === (F.s === 'all' ? 'all' : 'mine'))); draw(); });
  const ex = $('#fexport'); if (ex) ex.onclick = () => Exporter.dialog(async () => Reports.listDoc(App._jobList, 'Jobs — ' + $$('#fv .chip.on').map(c => c.textContent).join(' + ')), { subject: 'Jobs — Le Commandant Charcot' });
  // managers: tick several jobs, then export / send them as one document
  const fp = $('#fpick'); if (fp) fp.onclick = () => { App._pick = new Set(); draw(); };
  $$('#pickbar [data-pk]').forEach(b => b.onclick = () => {
    const k = b.dataset.pk;
    if (k === 'all') { App._jobList.forEach(j => pick().add(j.id)); draw(); }
    else if (k === 'none') { pick().clear(); draw(); }
    else if (k === 'end') { App._pick = null; draw(); }
    else if (k === 'send') {
      const L = Store.sort([...pick()].map(id => Store.job(id)).filter(Boolean));
      if (!L.length) { toast('Select at least one job.', 'err'); return; }
      const to = [...new Set(L.flatMap(j => j.assignees || []))];
      Exporter.dialog(() => Reports.selectionDoc(L), { title: 'Export / send ' + L.length + ' job(s)', to, subject: L.length === 1 ? `[${L[0].num}] ${L[0].title}` : `${L.length} jobs — ${L.map(j => j.num).join(', ')}` });
    }
  });
  if (!mgr) App._pick = null;
  draw();
  if (wide()) {
    const id = selId || App.selected || (App._jobList[0] && App._jobList[0].id);
    if (id && Store.job(id)) { App.selected = id; JobView.detail(id, $('#detail-pane')); draw(); }
  }
};

/* ---------- shared: status chips + multi-choice filters (plan, calendar) ---------- */
const PC_STATUS = [['active', 'Active'], ['late', 'Overdue'], ['on_hold', 'On hold'], ['completed', 'Completed'], ['all', 'All']];
function pcFiltersHTML(F, pre) {
  const prof = Auth.profile();
  return `<div class="chips" id="${pre}-st" style="margin-bottom:.5rem">${PC_STATUS.map(([k, l]) => `<button class="chip ${F.st.includes(k) ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="filters">
      ${mselHTML(pre + '-cat', 'All categories', PC_OPTS().cat, F.cat)}
      ${mselHTML(pre + '-lvl', 'All levels', PC_OPTS().lvl, F.lvl)}
      ${prof !== 'service' ? mselHTML(pre + '-t', 'All persons in charge', PC_OPTS().t, F.t) : ''}
      ${prof === 'manager' ? mselHTML(pre + '-a', 'All technicians', PC_OPTS().a, F.a) : ''}
    </div>`;
}
const PC_OPTS = () => ({
  cat: CATS.map(k => [k, PRIOS[k].label + ' — ' + PRIOS[k].long]),
  lvl: LEVELS.map(k => [k, PRIOS[k].label]),
  t: TRADES.map(t => [t, funcLabel(t)]),
  a: Auth.isManager() ? Store.techniciansOf().map(u => [u.id, Store.userLabel(u.id)]) : []
});
function pcBind(F, pre, redraw) {
  $$(`#${pre}-st .chip`).forEach(c => c.onclick = () => {
    const k = c.dataset.v;
    if (k === 'all') F.st = ['all'];
    else { F.st = F.st.filter(v => v !== 'all'); F.st = F.st.includes(k) ? F.st.filter(v => v !== k) : F.st.concat(k); if (!F.st.length) F.st = [k]; }
    $$(`#${pre}-st .chip`).forEach(x => x.classList.toggle('on', F.st.includes(x.dataset.v)));
    redraw();
  });
  const O = PC_OPTS();
  ['cat', 'lvl', 't', 'a'].forEach(k => bindMsel(pre + '-' + k, O[k], v => { F[k] = v; redraw(); }));
}
function pcMatch(F, j) {
  if (!F.st.includes('all') && !F.st.some(v => viewMatch(j, v, Auth.user))) return false;
  if (F.cat.length && !F.cat.includes(jobCat(j))) return false;
  if (F.lvl.length && !F.lvl.includes(jobLevel(j))) return false;
  if (F.t.length && !F.t.includes(j.trade)) return false;
  if (F.a.length && !F.a.some(x => (j.assignees || []).includes(x))) return false;
  return true;
}
const pcDefaults = () => ({ st: ['active'], cat: [], lvl: [], t: [], a: [] });

/* ---------- Ship plan ---------- */
Views.plan = (params) => {
  App.setTitle('Ship plan');
  if (!Pack.available()) {
    $('#view').innerHTML = `<div class="card" style="max-width:640px;margin:1rem auto;text-align:center">
      <div style="font-size:3rem">⌖</div><h2>Ship plan not downloaded yet</h2>
      <p>The plan downloads automatically (4.6 MB) when the device has Internet access, then stays available offline.</p>
      <div class="btn-row" style="justify-content:center"><button class="btn primary" id="pk-dl">⟳ Download now</button><button class="btn" id="pk-imp">⇪ Import a ship plan file</button></div></div>`;
    $('#pk-dl').onclick = async () => { await Pack.load(); if (Pack.available()) { toast('Ship plan installed', 'ok'); Views.plan(params); } else toast('Download failed: check the Internet connection.', 'err'); };
    $('#pk-imp').onclick = () => Pack.askImport();
    return;
  }
  const F = App.planF = Object.assign(pcDefaults(), App.planF || {});
  const filtered = () => Store.visibleJobs().filter(j => ((j.loc && j.loc.deck) || (j.cabins || []).length || (j.spaces || []).length) && pcMatch(F, j));
  const pinsOf = L => L.flatMap(j => {
    const P = j.loc && j.loc.x != null ? [{ id: j.id, deck: j.loc.deck, x: j.loc.x, y: j.loc.y, prio: prioKey(j), zoneId: j.loc.zoneId, label: j.num.split('-')[1] }] : [];
    (j.spaces || []).forEach(s => { const z = Zones.deckZones(s.deck).find(x => x.id === s.zoneId); if (z) { const [x, y] = Zones.center(z); P.push({ id: j.id, deck: z.d, x: Math.round(x), y: Math.round(y), prio: prioKey(j), zoneId: z.id, label: j.num.split('-')[1] }); } });
    (j.cabins || []).forEach(n => { const z = Zones.cabin(n); if (z && !(j.loc && j.loc.zoneId === z.id)) { const [x, y] = Zones.center(z); P.push({ id: j.id, deck: z.d, x: Math.round(x), y: Math.round(y), prio: prioKey(j), zoneId: z.id, label: j.num.split('-')[1] }); } });
    return P;
  });
  const pins = pinsOf(filtered());
  $('#view').innerHTML = `
    <details class="card plan-filters" ${App.planFOpen === false ? '' : 'open'}><summary><b>Show on the plan</b> <span class="muted small" id="pl-count"></span></summary>
      ${pcFiltersHTML(F, 'pl')}
      <div class="row"><span class="legend">${PRIO_KEYS.map(k => `<span><i style="background:var(--pr-${k})"></i>${PRIOS[k].label}</span>`).join('')}</span><span class="spacer"></span><button class="btn sm ghost" id="pl-reset">✕ Reset filters</button></div>
    </details>
    <div id="planbox"></div>
    <div class="card mt" id="zonebox" hidden></div>`;
  $('.plan-filters').ontoggle = e => { App.planFOpen = e.target.open; };
  const deck = (params && params.deck) || App.planDeck || (pins[0] && pins[0].deck) || 'DK04';
  App.cleanup = () => pv.destroy();
  let zone = null;
  const zoneList = () => {
    const box = $('#zonebox'); if (!zone) { box.hidden = true; return; }
    const { z, x, y } = zone;
    const zc = (/^cabin\s+(\d{3})\b/i.exec(z.n) || [])[1];
    const inZone = Store.visibleJobs().filter(j => ((j.loc && j.loc.zoneId === z.id && j.loc.deck === z.d) || (zc && (j.cabins || []).includes(zc)) || (j.spaces || []).some(s => s.zoneId === z.id && s.deck === z.d)) && pcMatch(F, j));
    box.hidden = false;
    box.innerHTML = `<div class="row"><div class="grow"><h3 style="margin:0" translate="no">${esc(z.n)}</h3><div class="muted small">${DECK_LABEL(z.d)} · MVZ ${z.m} · ${esc(Zones.typeLabel(z.t))} · ${esc(z.id)}</div></div><button class="btn primary" id="znew">＋ Job here</button></div>
      ${inZone.length ? `<div class="flist mt">${Store.sort(inZone).map(j => jobCard(j)).join('')}</div>` : '<p class="muted small">No job in this space.</p>'}`;
    Blobs.hydrate(box);
    $('#znew').onclick = () => { App.prefill = { loc: { deck: z.d, x, y, zoneKey: z.key, zoneId: z.id, zoneName: z.n, mvz: z.m, type: z.t } }; App.go('#/new'); };
  };
  const pv = new PlanView($('#planbox'), {
    mode: 'overview', deck, pins,
    onPin: id => App.go('#/job/' + id),
    onZone: (z, x, y, d) => {
      App.planDeck = d;
      zone = z ? { z, x, y } : null; zoneList();
      if (z) $('#zonebox').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
  const count = L => { const n = new Set(pinsOf(L).map(p => p.id)).size; $('#pl-count').textContent = I18n.tr(n + ' job(s) on the plan'); $('#pl-reset').hidden = JSON.stringify(F) === JSON.stringify(pcDefaults()); };
  const redraw = () => { const L = filtered(); pv.setPins(pinsOf(L)); count(L); zoneList(); };
  pcBind(F, 'pl', redraw);
  $('#pl-reset').onclick = () => { App.planF = pcDefaults(); App.planDeck = pv.deck; Views.plan({ deck: pv.deck }); };
  count(filtered());
};

/* ---------- Calendar: due dates and creation dates ---------- */
const CAL_SORTS = [['prio', 'Priority'], ['due', 'Due date'], ['created', 'Creation date'], ['trade', 'Person in charge'], ['num', 'Job number']];
const jobCreated = j => (j.createdAt || j.reportedAt || '').slice(0, 10);
function calSort(L, how) {
  const by = {
    prio: (a, b) => prioRank(a) - prioRank(b) || (a.dueDate || '').localeCompare(b.dueDate || ''),
    due: (a, b) => (a.dueDate || '9').localeCompare(b.dueDate || '9') || prioRank(a) - prioRank(b),
    created: (a, b) => (b.createdAt || b.reportedAt || '').localeCompare(a.createdAt || a.reportedAt || ''),
    trade: (a, b) => (a.trade ? funcLabel(a.trade) : '~').localeCompare(b.trade ? funcLabel(b.trade) : '~') || prioRank(a) - prioRank(b),
    num: (a, b) => (a.num || '').localeCompare(b.num || '')
  }[how] || ((a, b) => prioRank(a) - prioRank(b));
  return L.slice().sort(by);
}
function calRow(j, kind) {
  const d = o => ({ day: '2-digit', month: 'short' });
  return `<li class="cal-row">${prioBadge(j)}<a class="grow" href="#/job/${j.id}"><span translate="no">${ut(j.title)}</span><br><span class="small muted">${esc(j.num)} · ${esc(inChargeText(j))} · ${STATUSES[j.status].label}</span></a>
    <span class="cal-dates small nowrap"><span class="${kind === 'created' ? 'hl' : ''}">${ico('plus')} ${fmtDate(jobCreated(j), d())}</span><span class="${kind === 'due' ? 'hl' : ''} ${Store.isLate(j) ? 'late' : ''}">${ico('calendar')} ${j.dueDate ? fmtDate(j.dueDate, d()) : '—'}</span></span></li>`;
}
Views.calendar = () => {
  App.setTitle('Due dates');
  const saved = Settings.get('calPrefs', {}) || {};
  const C = App.cal = App.cal || Object.assign({ y: new Date().getFullYear(), m: new Date().getMonth(), sel: todayISO(), mode: 'month', date: 'due', sort: 'prio' }, pcDefaults(), saved);
  const save = () => Settings.set('calPrefs', { mode: C.mode, date: C.date, sort: C.sort, st: C.st, cat: C.cat, lvl: C.lvl, t: C.t, a: C.a });
  const today = todayISO();
  const filtersOn = () => JSON.stringify([C.st, C.cat, C.lvl, C.t, C.a]) !== JSON.stringify([['active'], [], [], [], []]);
  $('#view').innerHTML = `
    <div class="card cal-tools">
      <div class="cal-head"><button class="btn sm" id="cprev" aria-label="Previous">‹</button><h2 id="c-title"></h2><button class="btn sm" id="ctoday">Today</button><button class="btn sm" id="cnext" aria-label="Next">›</button></div>
      <div class="cal-opts">
        <div><span class="small muted">View</span><div class="chips seg" id="c-mode">${[['month', 'Month'], ['week', 'Week'], ['agenda', 'List']].map(([k, l]) => `<button class="chip ${C.mode === k ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</div></div>
        <div><span class="small muted">Dates shown</span><div class="chips seg" id="c-date">${[['due', 'Due dates'], ['created', 'Creation dates'], ['both', 'Both']].map(([k, l]) => `<button class="chip ${C.date === k ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</div></div>
        <div><label class="small muted" for="c-sort">Sort by</label><select id="c-sort">${CAL_SORTS.map(([k, l]) => `<option value="${k}" ${C.sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      </div>
      <details class="cal-more" ${filtersOn() ? 'open' : ''}><summary class="small"><b>Filters</b> <span class="muted" id="c-count"></span></summary>${pcFiltersHTML(C, 'cf')}
        <button class="btn sm ghost" id="c-reset">✕ Reset filters</button></details>
      <p class="small muted cal-key" id="c-key"><span class="ev-key"></span> due date &nbsp; <span class="ev-key cr"></span> ✚ creation date</p>
    </div>
    <div class="card" id="c-body"></div>
    <div class="grid grid-2 mt" id="c-side"></div>`;
  const paint = () => {
    save();
    const jobs = Store.visibleJobs().filter(j => pcMatch(C, j));
    // a job appears on its due date, its creation date, or both
    const byDay = {};
    const add = (d, j, kind) => { if (d) (byDay[d] = byDay[d] || []).push({ j, kind }); };
    jobs.forEach(j => { if (C.date !== 'created') add(j.dueDate, j, 'due'); if (C.date !== 'due') add(jobCreated(j), j, 'created'); });
    Object.keys(byDay).forEach(d => { const L = calSort(byDay[d].map(e => e.j), C.sort); byDay[d].sort((a, b) => L.indexOf(a.j) - L.indexOf(b.j) || (a.kind === 'due' ? -1 : 1)); });
    const evHTML = e => `<span class="ev pr-${prioKey(e.j)} ${e.kind === 'created' ? 'cr' : ''} ${Store.isActive(e.j) ? '' : 'done'}" translate="no">${e.kind === 'created' ? '✚ ' : ''}${ut(e.j.title)}</span>`;
    const ym = `${C.y}-${String(C.m + 1).padStart(2, '0')}`;
    let title, body;
    if (C.mode === 'week') {
      const s = new Date(C.sel + 'T12:00:00'); s.setDate(s.getDate() - (s.getDay() + 6) % 7);
      const days = [...Array(7)].map((_, i) => { const d = new Date(s); d.setDate(s.getDate() + i); return toISODate(d); });
      title = fmtDate(days[0], { day: 'numeric', month: 'short' }) + ' – ' + fmtDate(days[6], { day: 'numeric', month: 'short', year: 'numeric' });
      body = `<div class="week">${days.map(iso => `<div class="wday ${iso === today ? 'today' : ''}"><div class="wh">${fmtDate(iso, { weekday: 'short', day: 'numeric' })}</div>
        ${(byDay[iso] || []).map(e => `<a class="wev pr-${prioKey(e.j)} ${e.kind === 'created' ? 'cr' : ''} ${Store.isActive(e.j) ? '' : 'done'}" href="#/job/${e.j.id}"><b translate="no">${e.kind === 'created' ? '✚ ' : ''}${ut(e.j.title)}</b><small>${esc(e.j.num)} · ${esc(inChargeText(e.j))}</small></a>`).join('') || '<span class="muted small">—</span>'}</div>`).join('')}</div>`;
    } else if (C.mode === 'agenda') {
      title = new Date(C.y, C.m, 1).toLocaleDateString(I18n.locale(), { month: 'long', year: 'numeric' });
      const days = Object.keys(byDay).filter(d => d.startsWith(ym)).sort();
      body = days.length ? days.map(d => `<h3 class="ag-day ${d === today ? 'today' : ''}">${fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' })}</h3><ul class="linklist">${byDay[d].map(e => calRow(e.j, e.kind)).join('')}</ul>`).join('') : '<p class="muted">Nothing this month.</p>';
    } else {
      const first = new Date(C.y, C.m, 1);
      const start = new Date(C.y, C.m, 1 - (first.getDay() + 6) % 7);
      const days = [...Array(42)].map((_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
      title = first.toLocaleDateString(I18n.locale(), { month: 'long', year: 'numeric' });
      body = `<div class="cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="dow">${d}</div>`).join('')}
        ${days.map(d => { const iso = toISODate(d); const ev = byDay[iso] || [];
          return `<div class="day ${d.getMonth() !== C.m ? 'out' : ''} ${iso === today ? 'today' : ''} ${iso === C.sel ? 'sel' : ''}" data-d="${iso}"><span class="dn">${d.getDate()}</span>${ev.slice(0, 3).map(evHTML).join('')}${ev.length > 3 ? `<span class="more">+${ev.length - 3}</span>` : ''}</div>`; }).join('')}</div>`;
    }
    $('#c-title').textContent = title;
    $('#c-body').innerHTML = body;
    $('#c-count').textContent = '— ' + I18n.tr(jobs.length + ' job(s)');
    $('#c-reset').hidden = !filtersOn();
    $('#c-key').hidden = C.date === 'due';
    const late = jobs.filter(j => Store.isLate(j));
    const upcoming = calSort(jobs.filter(j => Store.isActive(j) && j.dueDate && j.dueDate >= today && j.dueDate <= addDays(today, 14)), C.sort === 'prio' ? 'due' : C.sort);
    $('#c-side').innerHTML = `
      ${C.mode === 'month' ? '<div class="card"><h2 id="cday-h"></h2><div id="cday"></div></div>' : ''}
      <div class="card"><h2>Next 14 days</h2>
        ${late.length ? `<p><a href="#/jobs?v=late" class="badge late">${late.length} overdue job(s) →</a></p>` : ''}
        ${upcoming.length ? `<ul class="linklist">${upcoming.map(j => calRow(j, 'due')).join('')}</ul>` : '<p class="muted">Nothing due.</p>'}
      </div>`;
    const drawDay = () => {
      const h = $('#cday-h'); if (!h) return;
      h.textContent = fmtDate(C.sel, { weekday: 'long', day: 'numeric', month: 'long' });
      const ev = byDay[C.sel] || [];
      $('#cday').innerHTML = ev.length ? `<ul class="linklist">${ev.map(e => calRow(e.j, e.kind)).join('')}</ul>` : `<p class="muted">${C.date === 'created' ? 'No job created that day.' : 'Nothing due that day.'}</p>`;
    };
    $$('.cal .day').forEach(d => d.onclick = () => { C.sel = d.dataset.d; $$('.cal .day').forEach(x => x.classList.toggle('sel', x === d)); drawDay(); });
    drawDay();
  };
  const seg = (id, key) => $$(`#${id} .chip`).forEach(c => c.onclick = () => {
    C[key] = c.dataset.v; $$(`#${id} .chip`).forEach(x => x.classList.toggle('on', x === c));
    if (key === 'mode' && C.mode === 'week' && C.sel.slice(0, 7) !== `${C.y}-${String(C.m + 1).padStart(2, '0')}`) C.sel = `${C.y}-${String(C.m + 1).padStart(2, '0')}-01`;
    paint();
  });
  seg('c-mode', 'mode'); seg('c-date', 'date');
  $('#c-sort').onchange = e => { C.sort = e.target.value; paint(); };
  const shift = n => {
    if (C.mode === 'week') { C.sel = addDays(C.sel, 7 * n); const d = new Date(C.sel + 'T12:00:00'); C.y = d.getFullYear(); C.m = d.getMonth(); }
    else { C.m += n; if (C.m < 0) { C.m = 11; C.y--; } if (C.m > 11) { C.m = 0; C.y++; } }
    paint();
  };
  $('#cprev').onclick = () => shift(-1);
  $('#cnext').onclick = () => shift(1);
  $('#ctoday').onclick = () => { const n = new Date(); C.y = n.getFullYear(); C.m = n.getMonth(); C.sel = today; paint(); };
  pcBind(C, 'cf', paint);
  $('#c-reset').onclick = () => { Object.assign(C, pcDefaults()); save(); Views.calendar(); };
  paint();
};
