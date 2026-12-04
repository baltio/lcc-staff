/* Vues : tableau de bord, liste des fiches, plan, calendrier */
'use strict';

const Views = {};

/* ---------- Éléments communs ---------- */
function prioBadge(p) { return `<span class="badge p${p}" title="${PRIOS[p].label}">P${p} ${PRIOS[p].label}</span>`; }
function statutBadge(s) { return `<span class="badge st-${s}">${STATUTS[s].label}</span>`; }
function dueBadge(f) {
  if (!f.echeance || f.statut === 'cloture') return '';
  const d = Store.daysLeft(f);
  if (Store.isLate(f)) return `<span class="badge late">⏱ Retard ${-d} j</span>`;
  if (f.statut === 'resolu') return `<span class="badge">${fmtDate(f.echeance, { day: '2-digit', month: 'short' })}</span>`;
  if (d === 0) return `<span class="badge soon">⏱ Aujourd'hui</span>`;
  if (d <= 7) return `<span class="badge soon">⏱ J-${d}</span>`;
  return `<span class="badge">📅 ${fmtDate(f.echeance, { day: '2-digit', month: 'short' })}</span>`;
}
function firstPhoto(f) { const p = (f.photos || []).find(x => !x.deleted); return p ? (p.annotated || p.blob) : null; }
function ficheCard(f, sel) {
  const ph = firstPhoto(f);
  return `<a class="fcard pr${f.priorite} ${f.statut === 'cloture' ? 'closed' : ''} ${sel ? 'sel' : ''}" href="#/fiche/${f.id}" data-id="${f.id}">
    ${ph ? `<img class="thumb" data-blob="${ph}" alt="">` : ''}
    <div class="grow">
      <div class="t">${esc(f.titre || '(sans titre)')}</div>
      <div class="meta"><span>${esc(f.num)}</span><span>${TYPES[f.type]?.ico || ''} ${esc(TYPES[f.type]?.label || '')}</span>${f.lieu ? `<span>📍 ${esc(f.lieu.zoneName || '')} · ${DECK_LABEL(f.lieu.deck)}</span>` : ''}<span>👤 ${esc(Store.contactShort(f.responsable))}</span></div>
      <div class="badges">${prioBadge(f.priorite)} ${statutBadge(f.statut)} ${pieceBadge(f)} ${dueBadge(f)} ${f.recurrence ? '<span class="badge" title="Récurrente">↻</span>' : ''}${(f.docs || []).length ? `<span class="badge">📎 ${f.docs.length}</span>` : ''}${(f.photos || []).filter(p => !p.deleted).length > 1 ? `<span class="badge">📷 ${f.photos.filter(p => !p.deleted).length}</span>` : ''}</div>
    </div></a>`;
}
function emptyState(msg, action) { return `<div class="empty"><div style="font-size:2.4rem">🧭</div><p>${msg}</p>${action || ''}</div>`; }

/* ---------- Tableau de bord ---------- */
Views.home = () => {
  App.setTitle('Tableau de bord');
  const all = Store.fiches();
  const act = all.filter(f => Store.isActive(f));
  const late = act.filter(f => Store.isLate(f));
  const soon = act.filter(f => Store.isSoon(f));
  const p1 = act.filter(f => f.priorite === 1);
  const since = addDays(todayISO(), -30);
  const closed30 = all.filter(f => f.cloture && toISODate(new Date(f.cloture.date)) >= since);
  const due = Reminders.due();
  const prio = Reports.sortActive(act.filter(f => f.statut !== 'resolu')).slice(0, 8);
  const toVerify = act.filter(f => f.statut === 'resolu');
  const pieces = act.filter(f => f.statut === 'piece').sort((a, b) => (Store.isPieceLate(b) - Store.isPieceLate(a)) || ((a.piece && a.piece.eta) || '9').localeCompare((b.piece && b.piece.eta) || '9'));
  const h = new Date().getHours();
  const hello = h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
  const name = Settings.get('userName');

  const byResp = {};
  act.forEach(f => { const k = f.responsable || ''; byResp[k] = byResp[k] || { n: 0, late: 0 }; byResp[k].n++; if (Store.isLate(f)) byResp[k].late++; });
  const respRows = Object.entries(byResp).sort((a, b) => b[1].n - a[1].n);
  const maxR = Math.max(1, ...respRows.map(r => r[1].n));
  const byDeck = {};
  act.forEach(f => { if (f.lieu && f.lieu.deck) byDeck[f.lieu.deck] = (byDeck[f.lieu.deck] || 0) + 1; });
  const maxD = Math.max(1, ...Object.values(byDeck));
  const byType = {};
  act.forEach(f => byType[f.type] = (byType[f.type] || 0) + 1);

  const events = all.flatMap(f => f.journal.map(j => ({ f, j }))).sort((a, b) => b.j.date.localeCompare(a.j.date)).slice(0, 8);

  $('#view').innerHTML = `
    <div class="hero photo">
      <img class="hero-mono" src="img/logo/monogramme-blanc.png" alt="">
      <div><div class="small hero-date">${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
      <h1>${hello}${name ? ' ' + esc(name.split(' ')[0]) : ''}</h1></div>
      <div class="quick">
        <a class="btn primary" href="#/nouvelle">＋ Nouvelle fiche</a>
        <a class="btn" href="#/plan">⌖ Plan</a>
        <a class="btn" href="#/rapports">📊 Rapport hebdo</a>
        <a class="btn" href="#/releve">🔁 Relève</a>
      </div>
    </div>
    <div class="kpis">
      <a class="kpi" href="#/fiches?vue=actives"><div class="v">${act.length}</div><div class="l">Fiches actives</div></a>
      <a class="kpi late" href="#/fiches?vue=retard"><div class="v">${late.length}</div><div class="l">En retard</div></a>
      <a class="kpi soon" href="#/fiches?vue=semaine"><div class="v">${soon.length}</div><div class="l">Échéance ≤ 7 jours</div></a>
      <a class="kpi crit" href="#/fiches?vue=actives&prio=1"><div class="v">${p1.length}</div><div class="l">Critiques (P1)</div></a>
      <a class="kpi ok" href="#/fiches?vue=cloturees"><div class="v">${closed30.length}</div><div class="l">Clôturées (30 j)</div></a>
    </div>
    ${due.length ? `<div class="card mt" style="border-left:5px solid var(--p2)"><h2>⏰ Rappels (${due.length})</h2><ul class="linklist">${due.map(({ f, r }) => `<li><a class="grow" href="#/fiche/${f.id}"><b>${esc(f.num)}</b> ${esc(f.titre)}</a><span class="muted small nowrap">${fmtDateTime(r.date)}</span><button class="btn sm" data-done="${f.id}|${r.id}">Vu ✓</button></li>`).join('')}</ul></div>` : ''}
    <div class="grid grid-2 mt">
      <div class="card"><h2>À traiter en priorité</h2>
        ${prio.length ? `<div class="flist">${prio.map(f => ficheCard(f)).join('')}</div>` : emptyState('Aucune fiche active. Bonne ronde !', '<a class="btn primary" href="#/nouvelle">＋ Nouvelle fiche</a>')}
        ${act.length > prio.length ? `<p><a href="#/fiches">Voir les ${act.length} fiches actives →</a></p>` : ''}
        ${toVerify.length ? `<h3>Résolues à vérifier (${toVerify.length})</h3><div class="flist">${toVerify.slice(0, 5).map(f => ficheCard(f)).join('')}</div>` : ''}
        ${pieces.length ? `<h3>📦 Pièces attendues (${pieces.length})</h3><ul class="linklist">${pieces.slice(0, 8).map(f => `<li><a class="grow" style="text-decoration:none;color:inherit" href="#/fiche/${f.id}"><b>${esc(f.num)}</b> ${esc((f.piece && f.piece.designation) || f.titre)}<br><span class="muted small">${esc(f.titre)}${f.piece && f.piece.fournisseur ? ' · ' + esc(f.piece.fournisseur) : ''}${f.piece && f.piece.commande ? ' · cde ' + esc(f.piece.commande) : ''}</span></a>${Store.isPieceLate(f) ? `<span class="badge late nowrap">retard ${-daysBetween(todayISO(), f.piece.eta)} j</span>` : f.piece && f.piece.eta ? `<span class="badge st-piece nowrap">${fmtDate(f.piece.eta, { day: '2-digit', month: 'short' })}</span>` : '<span class="muted small">date ?</span>'}</li>`).join('')}</ul>${pieces.length > 8 ? `<p><a href="#/fiches?vue=pieces">Toutes les pièces attendues →</a></p>` : ''}` : ''}
      </div>
      <div>
        <div class="card"><h2>Par responsable</h2>
          ${respRows.length ? `<div class="bars">${respRows.map(([k, v]) => `<a class="bar" href="#/fiches?vue=actives&resp=${encodeURIComponent(k)}" style="text-decoration:none;color:inherit"><span class="lbl">${esc(k ? Store.contactShort(k) : 'Non attribué')}</span><span class="track"><span class="fill late" style="width:${v.late / maxR * 100}%"></span><span class="fill" style="width:${(v.n - v.late) / maxR * 100}%"></span></span><b>${v.n}</b></a>`).join('')}</div><p class="legend mt"><span><i style="background:var(--danger)"></i>en retard</span><span><i style="background:var(--accent)"></i>dans les délais</span></p>` : '<p class="muted">—</p>'}
        </div>
        <div class="card"><h2>Par pont</h2>
          ${Object.keys(byDeck).length ? `<div class="bars">${DECK_ORDER.slice().reverse().filter(d => byDeck[d]).map(d => `<a class="bar" href="#/plan?deck=${d}" style="text-decoration:none;color:inherit"><span class="lbl">${DECK_LABEL(d)}</span><span class="track"><span class="fill" style="width:${byDeck[d] / maxD * 100}%"></span></span><b>${byDeck[d]}</b></a>`).join('')}</div>` : '<p class="muted">Aucune fiche localisée.</p>'}
        </div>
        <div class="card"><h2>Par type</h2>
          <div class="chips">${Object.keys(TYPES).filter(t => byType[t]).map(t => `<a class="chip" style="text-decoration:none;color:inherit" href="#/fiches?vue=actives&type=${t}">${TYPES[t].ico} ${TYPES[t].label} · <b>${byType[t]}</b></a>`).join('') || '<span class="muted">—</span>'}</div>
        </div>
        <div class="card"><h2>Activité récente</h2>
          ${events.length ? `<ul class="journal">${events.map(({ f, j }) => `<li><span class="dot ${j.type}"></span><div><div class="when">${fmtDateTime(j.date)} · <a href="#/fiche/${f.id}">${esc(f.num)} ${esc(f.titre)}</a></div><div class="txt small">${esc(j.texte.split('\n')[0])}</div></div></li>`).join('')}</ul><p><a href="#/historique">Tout l'historique →</a></p>` : '<p class="muted">Aucune activité.</p>'}
        </div>
      </div>
    </div>`;
  $$('[data-done]').forEach(b => b.onclick = () => { const [fid, rid] = b.dataset.done.split('|'); Reminders.markDone(fid, rid); });
  Blobs.hydrate($('#view'));
};

/* ---------- Liste des fiches ---------- */
Views.fiches = (params, selId) => {
  App.setTitle('Fiches');
  const F = App.filters;
  if (params) {
    if (params.vue) { F.vue = params.vue; F.prio = params.prio || ''; F.resp = params.resp ?? ''; F.type = params.type || ''; F.deck = params.deck || ''; F.q = ''; }
  }
  const resps = Store.contacts();
  $('#view').innerHTML = `
    <div class="split">
      <div>
        <div class="filters">
          <input type="search" id="fq" placeholder="Rechercher (titre, n°, lieu, texte…)" value="${esc(F.q)}">
        </div>
        <div class="chips" id="fvue" style="margin-bottom:.6rem">
          ${[['actives', 'Actives'], ['retard', 'En retard'], ['semaine', '≤ 7 j'], ['averifier', 'À vérifier'], ['pieces', '📦 Attente pièce'], ['recurrentes', '↻ Récurrentes'], ['cloturees', 'Clôturées'], ['toutes', 'Toutes']].map(([k, l]) => `<button class="chip ${F.vue === k ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}
        </div>
        <div class="filters">
          <select id="fprio"><option value="">Toutes priorités</option>${[1, 2, 3, 4].map(p => `<option value="${p}" ${F.prio == p ? 'selected' : ''}>P${p} ${PRIOS[p].label}</option>`).join('')}</select>
          <select id="fresp"><option value="">Tous responsables</option>${resps.map(c => `<option value="${esc(c.id)}" ${F.resp === c.id ? 'selected' : ''}>${esc(c.fonction)}</option>`).join('')}</select>
          <select id="fdeck"><option value="">Tous ponts</option>${(Pack.available() ? Pack.decks() : DECK_ORDER).slice().reverse().map(d => `<option value="${d}" ${F.deck === d ? 'selected' : ''}>${DECK_LABEL(d)}</option>`).join('')}</select>
          <select id="ftype"><option value="">Tous types</option>${Object.entries(TYPES).map(([k, t]) => `<option value="${k}" ${F.type === k ? 'selected' : ''}>${t.label}</option>`).join('')}</select>
          <select id="fsort"><option value="prio" ${F.sort === 'prio' ? 'selected' : ''}>Tri : urgence</option><option value="echeance" ${F.sort === 'echeance' ? 'selected' : ''}>Tri : échéance</option><option value="recent" ${F.sort === 'recent' ? 'selected' : ''}>Tri : plus récentes</option><option value="num" ${F.sort === 'num' ? 'selected' : ''}>Tri : numéro</option></select>
        </div>
        <div class="row" style="margin-bottom:.5rem"><span class="muted small" id="fcount"></span><span class="spacer"></span><button class="btn sm" id="fexport">⇩ Exporter la liste</button></div>
        <div class="flist" id="flist"></div>
      </div>
      <div class="detail-pane" id="detail-pane"></div>
    </div>`;
  const list = () => {
    const q = norm(F.q);
    let L = Store.fiches().filter(f => {
      switch (F.vue) {
        case 'actives': if (!Store.isActive(f)) return false; break;
        case 'retard': if (!Store.isLate(f)) return false; break;
        case 'semaine': if (!Store.isSoon(f) && !Store.isLate(f)) return false; break;
        case 'averifier': if (f.statut !== 'resolu') return false; break;
        case 'pieces': if (f.statut !== 'piece' || !Store.isActive(f)) return false; break;
        case 'recurrentes': if (!f.recurrence || !Store.isActive(f)) return false; break;
        case 'cloturees': if (f.statut !== 'cloture') return false; break;
      }
      if (F.prio && f.priorite != F.prio) return false;
      if (F.resp !== '' && F.resp != null && f.responsable !== F.resp && !(f.interlocuteurs || []).includes(F.resp)) return false;
      if (F.deck && (!f.lieu || f.lieu.deck !== F.deck)) return false;
      if (F.type && f.type !== F.type) return false;
      if (q && !norm([f.num, f.titre, f.description, f.consignes, lieuText(f.lieu), Store.contactLabel(f.responsable), (f.refs || []).map(r => r.numero).join(' ')].join(' ')).includes(q)) return false;
      return true;
    });
    if (F.sort === 'prio') L = Reports.sortActive(L);
    else if (F.sort === 'echeance') L.sort((a, b) => (a.echeance || '9').localeCompare(b.echeance || '9'));
    else if (F.sort === 'recent') L.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    else L.sort((a, b) => (b.num || '').localeCompare(a.num || ''));
    return L;
  };
  const wide = () => matchMedia('(min-width:1100px)').matches;
  const draw = () => {
    const L = list();
    $('#fcount').textContent = L.length + ' fiche(s)';
    $('#flist').innerHTML = L.length ? L.map(f => ficheCard(f, f.id === App.selected)).join('') : emptyState('Aucune fiche ne correspond aux filtres.');
    Blobs.hydrate($('#flist'));
    $$('#flist .fcard').forEach(a => a.addEventListener('click', e => {
      if (wide()) { e.preventDefault(); App.selected = a.dataset.id; $$('#flist .fcard').forEach(x => x.classList.toggle('sel', x === a)); FicheView.detail(a.dataset.id, $('#detail-pane')); }
    }));
    App._fichesList = L;
  };
  $('#fq').oninput = debounce(e => { F.q = e.target.value; draw(); }, 200);
  $$('#fvue .chip').forEach(c => c.onclick = () => { F.vue = c.dataset.v; $$('#fvue .chip').forEach(x => x.classList.toggle('on', x === c)); draw(); });
  [['#fprio', 'prio'], ['#fresp', 'resp'], ['#fdeck', 'deck'], ['#ftype', 'type'], ['#fsort', 'sort']].forEach(([s, k]) => $(s).onchange = e => { F[k] = e.target.value; draw(); });
  $('#fexport').onclick = () => Exporter.dialog(async () => Reports.listDoc(App._fichesList, 'Fiches — ' + ($('#fvue .chip.on')?.textContent || '') + ' — ' + fmtDate(todayISO())), { subject: 'Liste de fiches — Le Commandant Charcot' });
  draw();
  if (wide()) {
    const id = selId || App.selected || (App._fichesList[0] && App._fichesList[0].id);
    if (id && Store.fiche(id)) { App.selected = id; FicheView.detail(id, $('#detail-pane')); draw(); }
    else $('#detail-pane').innerHTML = '';
  }
};

/* ---------- Plan général ---------- */
Views.plan = (params) => {
  App.setTitle('Plan du navire');
  if (!Pack.available()) {
    $('#view').innerHTML = `<div class="card" style="max-width:640px;margin:1rem auto;text-align:center">
      <div style="font-size:3rem">⌖</div><h2>Plan du navire pas encore téléchargé</h2>
      <p>Le plan se télécharge automatiquement (4,6 Mo) dès que l'appareil a accès à Internet, puis reste disponible hors ligne.</p>
      <div class="btn-row" style="justify-content:center"><button class="btn primary" id="pk-dl">⟳ Télécharger maintenant</button><button class="btn" id="pk-imp">⇪ Importer un fichier navire</button></div></div>`;
    $('#pk-dl').onclick = async () => { await Pack.load(); if (Pack.available()) { toast('Plan installé', 'ok'); Views.plan(params); } else toast('Téléchargement impossible : vérifiez la connexion Internet.', 'err'); };
    $('#pk-imp').onclick = () => Pack.askImport();
    return;
  }
  const showClosed = !!App.planShowClosed;
  const fiches = Store.fiches().filter(f => f.lieu && f.lieu.deck && (showClosed || Store.isActive(f)));
  const pins = fiches.filter(f => f.lieu.x != null).map(f => ({ id: f.id, deck: f.lieu.deck, x: f.lieu.x, y: f.lieu.y, prio: f.priorite, zoneId: f.lieu.zoneId, label: f.num.split('-')[1] }));
  $('#view').innerHTML = `
    <div class="row" style="margin-bottom:.5rem"><span class="legend"><span><i style="background:var(--p1)"></i>P1</span><span><i style="background:var(--p2)"></i>P2</span><span><i style="background:var(--p3)"></i>P3</span><span><i style="background:var(--p4)"></i>P4</span></span><span class="spacer"></span>
    <label class="small"><input type="checkbox" id="pclosed" ${showClosed ? 'checked' : ''}> Afficher les clôturées</label></div>
    <div id="planbox"></div>
    <div class="card mt" id="zonebox" hidden></div>`;
  const deck = (params && params.deck) || App.planDeck || (pins[0] && pins[0].deck) || 'DK04';
  App.cleanup = () => pv.destroy();
  const pv = new PlanView($('#planbox'), {
    mode: 'overview', deck, pins,
    onPin: id => App.go('#/fiche/' + id),
    onZone: (z, x, y, d) => {
      App.planDeck = d;
      const box = $('#zonebox');
      if (!z) { box.hidden = true; return; }
      const inZone = Store.fiches().filter(f => f.lieu && f.lieu.zoneId === z.id && f.lieu.deck === z.d);
      box.hidden = false;
      box.innerHTML = `<div class="row"><div class="grow"><h3 style="margin:0">${esc(z.n)}</h3><div class="muted small">${DECK_LABEL(z.d)} · MVZ ${z.m} · ${esc(Zones.typeLabel(z.t))} · ${esc(z.id)}</div></div><button class="btn primary" id="znew">＋ Fiche ici</button></div>
        ${inZone.length ? `<div class="flist mt">${Reports.sortActive(inZone).map(f => ficheCard(f)).join('')}</div>` : '<p class="muted small">Aucune fiche dans ce local.</p>'}`;
      Blobs.hydrate(box);
      $('#znew').onclick = () => { App.prefill = { lieu: { deck: z.d, x, y, zoneKey: z.key, zoneId: z.id, zoneName: z.n, mvz: z.m, type: z.t } }; App.go('#/nouvelle'); };
      box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
  $('#pclosed').onchange = e => { App.planShowClosed = e.target.checked; App.planDeck = pv.deck; Views.plan({ deck: pv.deck }); };
};

/* ---------- Calendrier ---------- */
Views.calendar = () => {
  App.setTitle('Agenda des échéances');
  const C = App.cal = App.cal || { y: new Date().getFullYear(), m: new Date().getMonth(), sel: todayISO() };
  const first = new Date(C.y, C.m, 1);
  const startOff = (first.getDay() + 6) % 7;
  const start = new Date(C.y, C.m, 1 - startOff);
  const all = Store.fiches();
  const byDay = {};
  all.forEach(f => { if (f.echeance) (byDay[f.echeance] = byDay[f.echeance] || []).push({ f, k: 'due' }); });
  all.filter(f => Store.isActive(f)).forEach(f => (f.rappels || []).filter(r => !r.fait).forEach(r => { const d = toISODate(new Date(r.date)); (byDay[d] = byDay[d] || []).push({ f, k: 'rap', r }); }));
  const days = [];
  for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); days.push(d); }
  const today = todayISO();
  const upcoming = Reports.sortActive(all.filter(f => Store.isActive(f) && f.echeance)).sort((a, b) => a.echeance.localeCompare(b.echeance)).filter(f => f.echeance <= addDays(today, 30));
  $('#view').innerHTML = `
    <div class="grid" style="grid-template-columns:minmax(0,1fr)">
    <div class="card">
      <div class="cal-head"><button class="btn sm" id="cprev" aria-label="Mois précédent">‹</button><h2>${first.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</h2><button class="btn sm" id="ctoday">Aujourd'hui</button><button class="btn sm" id="cnext" aria-label="Mois suivant">›</button></div>
      <div class="cal">${['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(d => `<div class="dow">${d}</div>`).join('')}
      ${days.map(d => {
        const iso = toISODate(d); const ev = byDay[iso] || [];
        const show = ev.slice(0, 3);
        return `<div class="day ${d.getMonth() !== C.m ? 'out' : ''} ${iso === today ? 'today' : ''} ${iso === C.sel ? 'sel' : ''}" data-d="${iso}"><span class="dn">${d.getDate()}</span>${show.map(e => e.k === 'due' ? `<span class="ev p${e.f.priorite} ${e.f.statut === 'cloture' ? 'done' : ''}">${esc(e.f.titre)}</span>` : `<span class="ev rap">⏰ ${esc(e.f.titre)}</span>`).join('')}${ev.length > 3 ? `<span class="more">+${ev.length - 3}</span>` : ''}</div>`;
      }).join('')}</div>
    </div>
    <div class="grid grid-2">
      <div class="card"><h2>${fmtDate(C.sel, { weekday: 'long', day: 'numeric', month: 'long' })}</h2><div id="cday"></div></div>
      <div class="card"><h2>Prochains 30 jours</h2>
        ${all.filter(f => Store.isLate(f)).length ? `<p><a href="#/fiches?vue=retard" class="badge late">${all.filter(f => Store.isLate(f)).length} fiche(s) en retard →</a></p>` : ''}
        ${upcoming.length ? `<ul class="linklist">${upcoming.map(f => `<li><span class="badge p${f.priorite}">P${f.priorite}</span><a class="grow" href="#/fiche/${f.id}">${esc(f.titre)}</a><span class="small nowrap ${Store.isLate(f) ? '' : 'muted'}" style="${Store.isLate(f) ? 'color:var(--danger);font-weight:700' : ''}">${fmtDate(f.echeance, { day: '2-digit', month: 'short' })}</span></li>`).join('')}</ul>` : '<p class="muted">Rien de prévu.</p>'}
        <div class="btn-row mt"><button class="btn" id="cics">📅 Exporter vers Google Agenda (.ics)</button></div>
        <p class="muted small">Le fichier .ics ajoute les échéances et les rappels à votre agenda Google ou Outlook : vous recevez ainsi les alertes même application fermée.</p>
      </div>
    </div></div>`;
  const drawDay = () => {
    const ev = byDay[C.sel] || [];
    $('#cday').innerHTML = (ev.length ? `<div class="flist">${ev.map(e => e.k === 'due' ? ficheCard(e.f) : `<a class="fcard pr${e.f.priorite}" href="#/fiche/${e.f.id}"><div class="grow"><div class="t">⏰ Rappel ${new Date(e.r.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} — ${esc(e.f.titre)}</div><div class="meta">${esc(e.r.label || '')}</div></div></a>`).join('')}</div>` : '<p class="muted">Aucune échéance ce jour.</p>') +
      `<div class="btn-row mt"><button class="btn sm" id="cnew">＋ Fiche avec échéance ce jour</button></div>`;
    Blobs.hydrate($('#cday'));
    $('#cnew').onclick = () => { App.prefill = { echeance: C.sel }; App.go('#/nouvelle'); };
  };
  $$('.cal .day').forEach(d => d.onclick = () => { C.sel = d.dataset.d; $$('.cal .day').forEach(x => x.classList.toggle('sel', x === d)); $('#cday').parentElement.querySelector('h2').textContent = fmtDate(C.sel, { weekday: 'long', day: 'numeric', month: 'long' }); drawDay(); });
  $('#cprev').onclick = () => { C.m--; if (C.m < 0) { C.m = 11; C.y--; } Views.calendar(); };
  $('#cnext').onclick = () => { C.m++; if (C.m > 11) { C.m = 0; C.y++; } Views.calendar(); };
  $('#ctoday').onclick = () => { const n = new Date(); C.y = n.getFullYear(); C.m = n.getMonth(); C.sel = todayISO(); Views.calendar(); };
  $('#cics').onclick = () => { downloadBlob(Exporter.ics(all.filter(f => Store.isActive(f))), 'LCC_Staff_echeances.ics'); toast('Ouvrez le fichier .ics pour l\'ajouter à votre agenda.', 'ok'); };
  drawDay();
};
