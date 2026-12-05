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
      <div class="meta"><span>${esc(j.num)}</span><span>${j.trade ? funcIcon(j.trade) + ' ' : ico('user') + ' '}${esc(inChargeText(j))}</span>${j.loc ? `<span>${ico('pin')} ${esc(j.loc.zoneName || '')}${j.loc.deck ? ' · ' + DECK_LABEL(j.loc.deck) : ''}</span>` : ''}</div>
      <div class="badges">${prioBadge(j)}${j.pax && j.pax.lang ? ` <span class="badge">🗣 ${esc(j.pax.lang)}</span>` : ''} ${statusBadge(j.status)} ${dueBadge(j)} ${v ? '<span class="badge verify">✔ To check</span>' : ''}${j.verified ? '<span class="badge">✔ Checked</span>' : ''}${Store.isHoldLate(j) ? '<span class="badge late">Part late</span>' : ''}</div>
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
    <div class="hero-date">${esc(funcLabel(u.func))} · ${new Date().toLocaleDateString(I18n.locale(), { weekday: 'long', day: 'numeric', month: 'long' })}</div></div></div>
    ${sub ? `<div class="quick">${sub}</div>` : ''}</div>`;
}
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
const scoped = L => App.filters.s === 'all' ? L : L.filter(j => Store.inScope(j));

Views.homeManager = () => {
  const all = scoped(Store.jobs());
  const act = all.filter(j => Store.isActive(j));
  const late = act.filter(j => Store.isLate(j));
  const urgent = Store.sort(act.filter(j => ['hzd', 'pax'].includes(jobCat(j)) || Store.isLate(j)));
  const hold = Store.sort(act.filter(j => j.status === 'on_hold'));
  const check = all.filter(j => Store.toVerify(j)).sort((a, b) => (b.completion?.date || '').localeCompare(a.completion?.date || ''));
  const created = act.filter(j => j.status === 'created');
  const sc = App.filters.s === 'all' ? null : Store.scopeOf();
  const byTrade = (sc || TRADES).map(t => { const L = act.filter(j => j.trade === t); return { key: t, label: funcIcon(t) + ' ' + funcLabel(t), n: L.length, late: L.filter(j => Store.isLate(j)).length }; }).filter(r => r.n);
  const unassigned = act.filter(j => !j.trade && !(j.assignees || []).length);
  const byTech = Store.techniciansOf().filter(u => !sc || sc.includes(u.func)).map(u => { const L = act.filter(j => (j.assignees || []).includes(u.id)); return { key: u.id, label: esc(uName(u)), n: L.length, late: L.filter(j => Store.isLate(j)).length }; }).filter(r => r.n);
  $('#view').innerHTML = `
    ${heroHTML('<a class="btn primary" href="#/new">＋ New job</a><a class="btn" href="#/reports">🖨 Work lists</a>' + (Auth.canAdmin() ? '<a class="btn" href="#/crew">👥 Crew</a>' : ''))}
    ${scopeBarHTML()}
    <div class="kpis">
      <a class="kpi" href="#/jobs?v=active"><div class="v">${act.length}</div><div class="l">Active jobs</div></a>
      <a class="kpi late" href="#/jobs?v=late"><div class="v">${late.length}</div><div class="l">Overdue</div></a>
      <a class="kpi crit" href="#/jobs?v=active&p=urgent"><div class="v">${act.filter(j => ['hzd', 'pax'].includes(jobCat(j))).length}</div><div class="l">HZD / PAX</div></a>
      <a class="kpi soon" href="#/jobs?v=on_hold"><div class="v">${hold.length}</div><div class="l">On hold</div></a>
      <a class="kpi ok" href="#/jobs?v=check"><div class="v">${check.length}</div><div class="l">Completed — to check</div></a>
    </div>
    <div class="grid grid-2 mt">
      <div>
        <div class="card"><h2>Urgent & overdue</h2>${listHTML(urgent.slice(0, 8), 'No urgent job. 👍')}${urgent.length > 8 ? `<p><a href="#/jobs?v=late">All (${urgent.length}) →</a></p>` : ''}</div>
        <div class="card"><h2>Completed — to check (${check.length})</h2>${listHTML(check.slice(0, 6), 'Nothing to check.')}${check.length > 6 ? `<p><a href="#/jobs?v=check">All →</a></p>` : ''}</div>
        <div class="card"><h2>On hold (${hold.length})</h2>${hold.length ? `<ul class="linklist">${hold.map(j => `<li>${prioBadge(j)}<a class="grow" href="#/job/${j.id}">${ut(j.title)}<br><span class="muted small">${esc(j.hold ? j.hold.reason : '')}${j.hold && j.hold.eta ? ' · expected ' + fmtDate(j.hold.eta, { day: '2-digit', month: 'short' }) : ''}</span></a>${Store.isHoldLate(j) ? '<span class="badge late">late</span>' : ''}</li>`).join('')}</ul>` : '<p class="muted">None.</p>'}</div>
      </div>
      <div>
        <div class="card"><h2>New — not seen yet (${created.length})</h2>${created.length ? `<ul class="linklist">${Store.sort(created).slice(0, 8).map(j => `<li>${prioBadge(j)}<a class="grow" href="#/job/${j.id}">${ut(j.title)}</a><span class="small muted nowrap">${esc(inChargeText(j))}</span></li>`).join('')}</ul>` : '<p class="muted">None.</p>'}
          ${unassigned.length ? `<p><a class="badge late" href="#/jobs?v=unassigned">${unassigned.length} job(s) without person in charge →</a></p>` : ''}</div>
        <div class="card"><h2>Active jobs by person in charge</h2>${barsHTML(byTrade, r => '#/jobs?v=active&t=' + r.key)}</div>
        <div class="card"><h2>By technician</h2>${barsHTML(byTech, r => '#/jobs?v=active&a=' + r.key)}<p class="small muted">Red: overdue.</p></div>
      </div>
    </div>`;
  bindScope(Views.homeManager);
  Blobs.hydrate($('#view'));
};

Views.homeService = () => {
  const mine = Store.visibleJobs();
  const act = Store.sort(mine.filter(j => Store.isActive(j)));
  const done = mine.filter(j => j.status === 'completed' && !j.deleted).sort((a, b) => (b.completion?.date || '').localeCompare(a.completion?.date || '')).slice(0, 10);
  $('#view').innerHTML = `
    ${heroHTML()}
    <a class="report-btn" href="#/new"><span>＋</span><div><b>Report a problem</b><small>Photo, place on the plan, priority — 1 minute</small></div></a>
    <div class="grid grid-2 mt">
      <div class="card"><h2>My reports in progress (${act.length})</h2>${listHTML(act, 'No open report.')}</div>
      <div class="card"><h2>Recently completed</h2>${listHTML(done, 'Nothing yet.')}</div>
    </div>`;
  Blobs.hydrate($('#view'));
};

Views.homeTech = () => {
  const u = Auth.user;
  const mine = Store.sort(Store.myJobs().filter(j => Store.isActive(j)));
  const trade = Store.sort(Store.jobs().filter(j => Store.isActive(j) && j.trade === u.func && !mine.includes(j)));
  const done = Store.jobs().filter(j => j.status === 'completed' && j.completion && j.completion.by === u.id).sort((a, b) => b.completion.date.localeCompare(a.completion.date)).slice(0, 8);
  $('#view').innerHTML = `
    ${heroHTML('<a class="btn" href="#/new">＋ Report a problem</a><a class="btn" href="#/plan">⌖ Plan</a>')}
    <div class="kpis k3">
      <a class="kpi" href="#/jobs?v=mine"><div class="v">${mine.length}</div><div class="l">My jobs</div></a>
      <a class="kpi late" href="#/jobs?v=mine"><div class="v">${mine.filter(j => Store.isLate(j)).length}</div><div class="l">Overdue</div></a>
      <a class="kpi soon" href="#/jobs?v=mine"><div class="v">${mine.filter(j => j.status === 'on_hold').length}</div><div class="l">On hold</div></a>
    </div>
    <div class="grid grid-2 mt">
      <div class="card"><h2>My jobs to do</h2>${listHTML(mine, 'No job for you. 👍')}</div>
      <div>
        ${trade.length ? `<div class="card"><h2>${esc(funcLabel(u.func))} — assigned to colleagues (${trade.length})</h2>${listHTML(trade)}</div>` : ''}
        <div class="card"><h2>Completed by me</h2>${listHTML(done, 'Nothing yet.')}</div>
      </div>
    </div>`;
  Blobs.hydrate($('#view'));
};

/* ---------- Job list ---------- */
const VIEWS_BY_PROFILE = {
  manager: [['active', 'Active'], ['late', 'Overdue'], ['created', 'Created'], ['in_progress', 'In progress'], ['on_hold', 'On hold'], ['check', 'To check'], ['completed', 'Completed'], ['unassigned', 'No person in charge'], ['all', 'All'], ['deleted', '🗑 Deleted']],
  technician: [['mine', 'My jobs'], ['active', 'Active (my trade)'], ['on_hold', 'On hold'], ['completed', 'Completed'], ['all', 'All']],
  service: [['active', 'In progress'], ['completed', 'Completed'], ['all', 'All']]
};
Views.jobs = (params, selId) => {
  App.setTitle(Auth.isManager() ? 'Jobs' : Auth.profile() === 'technician' ? 'My jobs' : 'My reports');
  const prof = Auth.profile();
  const F = App.filters;
  if (!F.v || !VIEWS_BY_PROFILE[prof].some(x => x[0] === F.v)) F.v = VIEWS_BY_PROFILE[prof][0][0];
  if (params) { F.v = params.v || F.v; F.p = params.p || ''; F.t = params.t || ''; F.a = params.a || ''; F.deck = params.deck || ''; F.q = ''; }
  const mgr = prof === 'manager';
  $('#view').innerHTML = `
    <div class="split"><div>
      ${mgr ? scopeBarHTML() : ''}
      <div class="filters"><input type="search" id="fq" placeholder="Search (title, number, place, text…)" value="${esc(F.q || '')}"></div>
      <div class="chips" id="fv" style="margin-bottom:.6rem">${VIEWS_BY_PROFILE[prof].map(([k, l]) => `<button class="chip ${F.v === k ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</div>
      <div class="filters">
        <select id="fp"><option value="">All priorities</option><option value="urgent" ${F.p === 'urgent' ? 'selected' : ''}>HZD + PAX</option>${PRIO_KEYS.map(k => `<option value="${k}" ${F.p === k ? 'selected' : ''}>${PRIOS[k].label}</option>`).join('')}</select>
        ${prof !== 'service' ? `<select id="ft"><option value="">All persons in charge</option>${TRADES.map(t => `<option value="${t}" ${F.t === t ? 'selected' : ''}>${funcLabel(t)}</option>`).join('')}</select>` : ''}
        ${mgr ? `<select id="fa"><option value="">All technicians</option>${Store.techniciansOf().map(u => `<option value="${u.id}" ${F.a === u.id ? 'selected' : ''}>${esc(Store.userLabel(u.id))}</option>`).join('')}</select>` : ''}
        <select id="fdeck"><option value="">All decks</option>${(Pack.available() ? Pack.decks() : DECK_ORDER).slice().reverse().map(d => `<option value="${d}" ${F.deck === d ? 'selected' : ''}>${DECK_LABEL(d)}</option>`).join('')}</select>
      </div>
      <div class="row" style="margin-bottom:.5rem"><span class="muted small" id="fcount"></span><span class="spacer"></span>${mgr ? '<button class="btn sm" id="fexport">🖨 Export this list</button>' : ''}</div>
      <div class="flist" id="flist"></div>
    </div><div class="detail-pane" id="detail-pane"></div></div>`;
  const list = () => {
    const q = norm(F.q);
    const u = Auth.user;
    let L = (F.v === 'deleted' ? Store.jobs({ deleted: true }) : Store.visibleJobs()).filter(j => {
      switch (F.v) {
        case 'mine': if (!Store.isActive(j) || !Store.isInCharge(j, u)) return false; break;
        case 'active': if (!Store.isActive(j)) return false; break;
        case 'late': if (!Store.isLate(j)) return false; break;
        case 'created': case 'in_progress': case 'on_hold': case 'completed': if (j.status !== F.v) return false; break;
        case 'check': if (!Store.toVerify(j)) return false; break;
        case 'unassigned': if (!Store.isActive(j) || j.trade || (j.assignees || []).length) return false; break;
      }
      if (F.p === 'urgent' ? !['hzd', 'pax'].includes(jobCat(j)) : F.p && jobCat(j) !== F.p && !(LEVELS.includes(F.p) && jobLevel(j) === F.p)) return false;
      if (mgr && F.s !== 'all' && !F.t && !F.a && !Store.inScope(j)) return false;
      if (F.t && j.trade !== F.t) return false;
      if (F.a && !(j.assignees || []).includes(F.a)) return false;
      if (F.deck && (!j.loc || j.loc.deck !== F.deck)) return false;
      if (q && !norm([j.num, j.title, j.description, lieuText(j.loc), inChargeText(j), Store.userName(j.createdBy), j.reporter, Store.paxText(j.pax)].join(' ')).includes(q)) return false;
      return true;
    });
    if (F.v === 'completed' || F.v === 'check') L.sort((a, b) => (b.completion?.date || '').localeCompare(a.completion?.date || ''));
    else L = Store.sort(L);
    return L;
  };
  const wide = () => matchMedia('(min-width:1100px)').matches;
  const draw = () => {
    const L = list();
    App._jobList = L;
    $('#fcount').textContent = L.length + ' job(s)';
    $('#flist').innerHTML = L.length ? L.map(j => jobCard(j, j.id === App.selected)).join('') : emptyState('No job matches these filters.');
    Blobs.hydrate($('#flist'));
    $$('#flist .fcard').forEach(a => a.addEventListener('click', e => {
      if (wide()) { e.preventDefault(); App.selected = a.dataset.id; $$('#flist .fcard').forEach(x => x.classList.toggle('sel', x === a)); JobView.detail(a.dataset.id, $('#detail-pane')); }
    }));
  };
  $('#fq').oninput = debounce(e => { F.q = e.target.value; draw(); }, 200);
  $$('#fv .chip').forEach(c => c.onclick = () => { F.v = c.dataset.v; $$('#fv .chip').forEach(x => x.classList.toggle('on', x === c)); draw(); });
  [['#fp', 'p'], ['#ft', 't'], ['#fa', 'a'], ['#fdeck', 'deck']].forEach(([s, k]) => { const e = $(s); if (e) e.onchange = () => { F[k] = e.value; draw(); }; });
  bindScope(() => { $$('#scope .chip').forEach(x => x.classList.toggle('on', x.dataset.s === (F.s === 'all' ? 'all' : 'mine'))); draw(); });
  const ex = $('#fexport'); if (ex) ex.onclick = () => Exporter.dialog(async () => Reports.listDoc(App._jobList, 'Jobs — ' + ($('#fv .chip.on')?.textContent || '')), { subject: 'Jobs — Le Commandant Charcot' });
  draw();
  if (wide()) {
    const id = selId || App.selected || (App._jobList[0] && App._jobList[0].id);
    if (id && Store.job(id)) { App.selected = id; JobView.detail(id, $('#detail-pane')); draw(); }
  }
};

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
  const showDone = !!App.planShowDone;
  const jobs = Store.visibleJobs().filter(j => j.loc && j.loc.deck && (showDone || Store.isActive(j)));
  const pins = jobs.filter(j => j.loc.x != null).map(j => ({ id: j.id, deck: j.loc.deck, x: j.loc.x, y: j.loc.y, prio: prioKey(j), zoneId: j.loc.zoneId, label: j.num.split('-')[1] }));
  $('#view').innerHTML = `
    <div class="row" style="margin-bottom:.5rem"><span class="legend">${PRIO_KEYS.map(k => `<span><i style="background:var(--pr-${k})"></i>${PRIOS[k].label}</span>`).join('')}</span><span class="spacer"></span>
    <label class="small"><input type="checkbox" id="pdone" ${showDone ? 'checked' : ''}> Show completed</label></div>
    <div id="planbox"></div>
    <div class="card mt" id="zonebox" hidden></div>`;
  const deck = (params && params.deck) || App.planDeck || (pins[0] && pins[0].deck) || 'DK04';
  App.cleanup = () => pv.destroy();
  const pv = new PlanView($('#planbox'), {
    mode: 'overview', deck, pins,
    onPin: id => App.go('#/job/' + id),
    onZone: (z, x, y, d) => {
      App.planDeck = d;
      const box = $('#zonebox');
      if (!z) { box.hidden = true; return; }
      const inZone = Store.visibleJobs().filter(j => j.loc && j.loc.zoneId === z.id && j.loc.deck === z.d);
      box.hidden = false;
      box.innerHTML = `<div class="row"><div class="grow"><h3 style="margin:0" translate="no">${esc(z.n)}</h3><div class="muted small">${DECK_LABEL(z.d)} · MVZ ${z.m} · ${esc(Zones.typeLabel(z.t))} · ${esc(z.id)}</div></div><button class="btn primary" id="znew">＋ Job here</button></div>
        ${inZone.length ? `<div class="flist mt">${Store.sort(inZone).map(j => jobCard(j)).join('')}</div>` : '<p class="muted small">No job in this space.</p>'}`;
      Blobs.hydrate(box);
      $('#znew').onclick = () => { App.prefill = { loc: { deck: z.d, x, y, zoneKey: z.key, zoneId: z.id, zoneName: z.n, mvz: z.m, type: z.t } }; App.go('#/new'); };
      box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
  $('#pdone').onchange = e => { App.planShowDone = e.target.checked; App.planDeck = pv.deck; Views.plan({ deck: pv.deck }); };
};

/* ---------- Calendar of due dates ---------- */
Views.calendar = () => {
  App.setTitle('Due dates');
  const C = App.cal = App.cal || { y: new Date().getFullYear(), m: new Date().getMonth(), sel: todayISO() };
  const first = new Date(C.y, C.m, 1);
  const start = new Date(C.y, C.m, 1 - (first.getDay() + 6) % 7);
  const all = Store.visibleJobs();
  const byDay = {};
  all.forEach(j => { if (j.dueDate) (byDay[j.dueDate] = byDay[j.dueDate] || []).push(j); });
  const days = [];
  for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); days.push(d); }
  const today = todayISO();
  const late = all.filter(j => Store.isLate(j));
  const upcoming = all.filter(j => Store.isActive(j) && j.dueDate && j.dueDate >= today && j.dueDate <= addDays(today, 14)).sort((a, b) => a.dueDate.localeCompare(b.dueDate) || prioRank(a) - prioRank(b));
  $('#view').innerHTML = `
    <div class="card">
      <div class="cal-head"><button class="btn sm" id="cprev" aria-label="Previous month">‹</button><h2>${first.toLocaleDateString(I18n.locale(), { month: 'long', year: 'numeric' })}</h2><button class="btn sm" id="ctoday">Today</button><button class="btn sm" id="cnext" aria-label="Next month">›</button></div>
      <div class="cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="dow">${d}</div>`).join('')}
      ${days.map(d => {
        const iso = toISODate(d); const ev = byDay[iso] || [];
        return `<div class="day ${d.getMonth() !== C.m ? 'out' : ''} ${iso === today ? 'today' : ''} ${iso === C.sel ? 'sel' : ''}" data-d="${iso}"><span class="dn">${d.getDate()}</span>${ev.slice(0, 3).map(j => `<span class="ev pr-${prioKey(j)} ${Store.isActive(j) ? '' : 'done'}" translate="no">${ut(j.title)}</span>`).join('')}${ev.length > 3 ? `<span class="more">+${ev.length - 3}</span>` : ''}</div>`;
      }).join('')}</div>
    </div>
    <div class="grid grid-2 mt">
      <div class="card"><h2 id="cday-h"></h2><div id="cday"></div></div>
      <div class="card"><h2>Next 14 days</h2>
        ${late.length ? `<p><a href="#/jobs?v=late" class="badge late">${late.length} overdue job(s) →</a></p>` : ''}
        ${upcoming.length ? `<ul class="linklist">${upcoming.map(j => `<li>${prioBadge(j)}<a class="grow" href="#/job/${j.id}">${ut(j.title)}</a><span class="small nowrap muted">${fmtDate(j.dueDate, { day: '2-digit', month: 'short' })}</span></li>`).join('')}</ul>` : '<p class="muted">Nothing due.</p>'}
      </div>
    </div>`;
  const drawDay = () => {
    $('#cday-h').textContent = fmtDate(C.sel, { weekday: 'long', day: 'numeric', month: 'long' });
    $('#cday').innerHTML = listHTML(Store.sort(byDay[C.sel] || []), 'Nothing due that day.');
    Blobs.hydrate($('#cday'));
  };
  $$('.cal .day').forEach(d => d.onclick = () => { C.sel = d.dataset.d; $$('.cal .day').forEach(x => x.classList.toggle('sel', x === d)); drawDay(); });
  $('#cprev').onclick = () => { C.m--; if (C.m < 0) { C.m = 11; C.y--; } Views.calendar(); };
  $('#cnext').onclick = () => { C.m++; if (C.m > 11) { C.m = 0; C.y++; } Views.calendar(); };
  $('#ctoday').onclick = () => { const n = new Date(); C.y = n.getFullYear(); C.m = n.getMonth(); C.sel = todayISO(); Views.calendar(); };
  drawDay();
};
