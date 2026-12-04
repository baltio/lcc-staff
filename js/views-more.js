/* Vues : documents, rapports, relève, historique, contacts, paramètres */
'use strict';

/* ---------- Documents ---------- */
Views.documents = () => {
  App.setTitle('Documents');
  const st = App.docFilter = App.docFilter || { q: '', cat: '' };
  $('#view').innerHTML = `
    <div class="card">
      <div class="row"><h1 class="grow" style="margin:0">Bibliothèque de documents</h1><button class="btn primary" id="doc-imp">⇪ Importer des fichiers</button></div>
      <p class="muted small">Procédures, rapports, certificats, devis, plans… Importez-les une fois, puis liez-les à une ou plusieurs fiches. Ils sont enregistrés sur l'appareil et dans votre Google Drive (dossier LCC Staff › pieces-jointes).</p>
      <div class="filters"><input type="search" id="doc-q" placeholder="Rechercher" value="${esc(st.q)}"><select id="doc-cat"><option value="">Toutes catégories</option>${DOC_CATS.map(c => `<option ${st.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      <ul class="linklist" id="doc-list"></ul>
    </div>`;
  const draw = () => {
    const q = norm(st.q);
    const L = Store.documents().filter(d => (!st.cat || d.categorie === st.cat) && (!q || norm(d.nom + ' ' + d.notes + ' ' + d.categorie).includes(q)));
    $('#doc-list').innerHTML = L.length ? L.map(d => {
      const fl = d.liens.map(id => Store.fiche(id)).filter(Boolean);
      return `<li style="align-items:flex-start"><span style="font-size:1.4rem">${docIcon(d)}</span><div class="grow"><a href="#" data-open="${d.id}"><b>${esc(d.nom)}</b></a><div class="muted small">${esc(d.categorie)} · ${fmtSize(d.taille)} · ${fmtDate(d.date.slice(0, 10))}${d.notes ? ' · ' + esc(d.notes) : ''}</div>
        ${fl.length ? `<div class="chips" style="margin-top:.3rem">${fl.map(f => `<a class="badge" href="#/fiche/${f.id}">${esc(f.num)} ${esc(f.titre.slice(0, 30))}</a>`).join('')}</div>` : '<div class="muted small">Liée à aucune fiche</div>'}</div>
        <button class="btn sm" data-edit="${d.id}">✎</button></li>`;
    }).join('') : `<li class="muted">Aucun document.</li>`;
    $$('[data-open]').forEach(a => a.onclick = e => { e.preventDefault(); openDocument(Store.data.documents[a.dataset.open]); });
    $$('[data-edit]').forEach(b => b.onclick = () => editDoc(Store.data.documents[b.dataset.edit], draw));
  };
  $('#doc-q').oninput = debounce(e => { st.q = e.target.value; draw(); }, 200);
  $('#doc-cat').onchange = e => { st.cat = e.target.value; draw(); };
  $('#doc-imp').onclick = async () => {
    const files = await pickFiles({ multiple: true });
    if (!files.length) return;
    const big = files.filter(f => f.size > 25 * 1048576);
    if (big.length && !(await confirmBox(big.length + ' fichier(s) de plus de 25 Mo : ils prendront de la place et de la bande passante en mer. Continuer ?', 'Continuer'))) return;
    const added = [];
    for (const f of files) added.push(await Store.importDocument(f));
    Store.save(); draw();
    toast(files.length + ' document(s) importé(s)', 'ok');
    if (added.length === 1) editDoc(added[0], draw);
  };
  draw();
};
function editDoc(d, done) {
  const fiches = Store.fiches().filter(f => Store.isActive(f) || d.liens.includes(f.id));
  const body = el(`<div>
    <label class="f">Nom</label><input type="text" id="ed-n" value="${esc(d.nom)}">
    <label class="f">Catégorie</label><select id="ed-c">${DOC_CATS.map(c => `<option ${d.categorie === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <label class="f">Notes</label><input type="text" id="ed-o" value="${esc(d.notes || '')}">
    <label class="f">Lié aux fiches</label>
    <input type="search" id="ed-q" placeholder="Filtrer les fiches">
    <div id="ed-l" style="max-height:34vh;overflow:auto;margin-top:.4rem"></div>
  </div>`);
  const checked = new Set(d.liens);
  const draw = () => {
    const q = norm($('#ed-q', body).value);
    $('#ed-l', body).innerHTML = fiches.filter(f => !q || norm(f.num + ' ' + f.titre).includes(q)).map(f => `<label class="row" style="padding:.3rem 0"><input type="checkbox" data-f="${f.id}" ${checked.has(f.id) ? 'checked' : ''}> ${esc(f.num)} — ${esc(f.titre)}</label>`).join('') || '<p class="muted small">Aucune fiche.</p>';
    $$('[data-f]', body).forEach(c => c.onchange = () => c.checked ? checked.add(c.dataset.f) : checked.delete(c.dataset.f));
  };
  $('#ed-q', body).oninput = draw; draw();
  openModal({ title: 'Document', body, actions: [
    { label: '🗑', cls: 'danger', onClick: async () => { if (await confirmBox('Supprimer ce document ? Il sera retiré des fiches.', 'Supprimer', true)) { d.liens.slice().forEach(fid => Store.linkDoc(d.id, fid, false)); d.deleted = true; d.updatedAt = nowISO(); Store.save(); done(); } } },
    { label: 'Annuler' },
    { label: 'Enregistrer', cls: 'primary', onClick: () => {
      d.nom = $('#ed-n', body).value.trim() || d.nom; d.categorie = $('#ed-c', body).value; d.notes = $('#ed-o', body).value.trim(); d.updatedAt = nowISO();
      d.liens.filter(x => !checked.has(x)).forEach(fid => Store.linkDoc(d.id, fid, false));
      checked.forEach(fid => Store.linkDoc(d.id, fid, true));
      Store.save(); done();
    } }] });
}

/* ---------- Rapport hebdomadaire ---------- */
Views.reports = () => {
  App.setTitle('Rapport hebdomadaire');
  const R = App.rep = App.rep || { start: isoWeek(new Date()).start, resp: '' };
  const wk = isoWeek(parseDate(R.start));
  const doc = Reports.weeklyDoc(R.start, { responsable: R.resp || null });
  const W = Reports.weeklyData(R.start);
  const respIds = Array.from(new Set(W.active.map(f => f.responsable).filter(Boolean)));
  $('#view').innerHTML = `
    <div class="card">
      <div class="row"><button class="btn sm" id="rp-prev">‹</button><h2 class="grow" style="margin:0;text-align:center">Semaine ${wk.week} — ${fmtDate(wk.start, { day: 'numeric', month: 'short' })} au ${fmtDate(wk.end, { day: 'numeric', month: 'short', year: 'numeric' })}</h2><button class="btn sm" id="rp-next">›</button></div>
      <div class="filters mt"><select id="rp-resp"><option value="">Rapport général (tous responsables)</option>${Store.contacts().map(c => `<option value="${esc(c.id)}" ${R.resp === c.id ? 'selected' : ''}>Pour : ${esc(c.fonction)}${c.nom ? ' — ' + esc(c.nom) : ''}</option>`).join('')}</select></div>
      <div class="btn-row"><button class="btn primary" id="rp-send">📤 Exporter / envoyer</button><button class="btn" id="rp-each">✉ Envoyer à chaque responsable…</button></div>
    </div>
    <div class="doc-preview mt">${Exporter.toHTML(doc)}</div>`;
  $('#rp-prev').onclick = () => { R.start = addDays(R.start, -7); Views.reports(); };
  $('#rp-next').onclick = () => { R.start = addDays(R.start, 7); Views.reports(); };
  $('#rp-resp').onchange = e => { R.resp = e.target.value; Views.reports(); };
  $('#rp-send').onclick = () => Exporter.dialog(async () => doc, { title: doc.title, to: R.resp ? [R.resp] : [], subject: doc.title + ' — Le Commandant Charcot' });
  $('#rp-each').onclick = () => {
    const body = el(`<div><p class="small muted">Chaque responsable reçoit la liste de ses fiches actives. Un e-mail s'ouvre à chaque clic.</p><ul class="linklist">${respIds.map(id => { const c = Store.contact(id); const n = W.active.filter(f => f.responsable === id).length; const l = W.active.filter(f => f.responsable === id && Store.isLate(f)).length; return `<li><span class="grow"><b>${esc(Store.contactShort(id))}</b>${c && c.nom ? ' — ' + esc(c.nom) : ''}<br><span class="small muted">${n} fiche(s)${l ? ', ' + l + ' en retard' : ''}${c && c.email ? '' : ' · pas d\'adresse e-mail'}</span></span><button class="btn sm" data-m="${esc(id)}" ${c && c.email ? '' : 'disabled'}>✉</button><button class="btn sm" data-w="${esc(id)}">Word</button></li>`; }).join('') || '<li class="muted">Aucune fiche active attribuée.</li>'}</ul></div>`);
    $$('[data-m]', body).forEach(b => b.onclick = () => { const d = Reports.weeklyDoc(R.start, { responsable: b.dataset.m }); Exporter.mailto([Store.contact(b.dataset.m).email], d.title, Exporter.toText(d)); b.textContent = '✓'; });
    $$('[data-w]', body).forEach(b => b.onclick = async () => { const d = Reports.weeklyDoc(R.start, { responsable: b.dataset.w }); downloadBlob(await Exporter.toDocx(d), safeFileName(d.filename) + '.docx'); });
    openModal({ title: 'Envoyer à chaque responsable', body, actions: [{ label: 'Fermer' }] });
  };
};

/* ---------- Relève ---------- */
Views.releve = () => {
  App.setTitle('Relève d\'équipage');
  const prev = Object.values(Store.data.releves).filter(r => !r.deleted).sort((a, b) => b.date.localeCompare(a.date));
  const draft = App.releveDraft = App.releveDraft || { id: uid('rl'), date: todayISO(), de: Settings.get('userName') || '', a: '', email: '', notes: Store.data.shared.main.noteReleve || '', depuis: prev[0] ? prev[0].date : addDays(todayISO(), -70), nbJournal: 3 };
  $('#view').innerHTML = `
    <div class="grid grid-2">
      <div class="card">
        <div class="photo-banner releve-img" role="img" aria-label="Passerelle du Commandant Charcot"><h1>Préparer la relève</h1></div>
        <div class="grid grid-2">
          <div><label class="f">Date</label><input type="date" id="rl-date" value="${draft.date}"></div>
          <div><label class="f">Fiches clôturées depuis</label><input type="date" id="rl-dep" value="${draft.depuis}"></div>
          <div><label class="f">Relevé (vous)</label><input type="text" id="rl-de" value="${esc(draft.de)}"></div>
          <div><label class="f">Relevant</label><input type="text" id="rl-a" value="${esc(draft.a)}" placeholder="Nom du Second Capitaine relevant"></div>
        </div>
        <label class="f">E-mail du relevant</label><input type="email" id="rl-mail" value="${esc(draft.email)}" placeholder="pour envoyer le document">
        <label class="f">Notes de relève (points importants, en cours, à surveiller)</label>
        <div class="with-mic"><textarea id="rl-notes" style="min-height:160px" placeholder="Vous pouvez remplir ces notes au fil de l'embarquement : elles sont conservées.">${esc(draft.notes)}</textarea></div>
        <label class="f">Nombre de dernières entrées d'historique par fiche</label><select id="rl-nb">${[0, 1, 3, 5, 10].map(n => `<option ${draft.nbJournal == n ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <div class="btn-row mt"><button class="btn primary" id="rl-send">📤 Exporter / envoyer</button><button class="btn ok" id="rl-save">✔ Enregistrer la relève</button></div>
        <p class="muted small">« Enregistrer » garde une trace datée de cette relève dans l'historique ci-dessous.</p>
      </div>
      <div class="card"><h2 style="margin-top:0">Relèves précédentes</h2>
        ${prev.length ? `<ul class="linklist">${prev.map(r => `<li><span class="grow"><b>${fmtDate(r.date)}</b> — ${esc(r.de)} → ${esc(r.a)}<br><span class="small muted">${r.nbActives} fiche(s) active(s) transmises</span></span><button class="btn sm" data-r="${r.id}">Voir</button></li>`).join('')}</ul>` : '<p class="muted">Aucune relève enregistrée.</p>'}
      </div>
    </div>
    <h2>Aperçu</h2><div class="doc-preview" id="rl-prev"></div>`;
  attachMic($('#rl-notes'));
  const read = () => {
    draft.date = $('#rl-date').value || todayISO(); draft.depuis = $('#rl-dep').value; draft.de = $('#rl-de').value; draft.a = $('#rl-a').value;
    draft.email = $('#rl-mail').value; draft.notes = $('#rl-notes').value; draft.nbJournal = +$('#rl-nb').value;
  };
  const preview = () => { read(); $('#rl-prev').innerHTML = Exporter.toHTML(Reports.releveDoc(draft)); };
  const saveNote = debounce(() => { const m = Store.data.shared.main; if (m.noteReleve !== draft.notes) { m.noteReleve = draft.notes; m.updatedAt = nowISO(); Store.save(); } }, 1500);
  $$('#view input, #view select, #view textarea').forEach(i => i.addEventListener('input', debounce(() => { preview(); saveNote(); }, 300)));
  $('#rl-send').onclick = () => { read(); const d = Reports.releveDoc(draft); Exporter.dialog(async () => d, { title: 'Transmettre la relève', subject: d.title + ' — Le Commandant Charcot' }); if (draft.email) setTimeout(() => { const i = $('#ex-more'); if (i) i.value = draft.email; }, 50); };
  $('#rl-save').onclick = async () => {
    read();
    if (!draft.a && !(await confirmBox('Aucun relevant indiqué. Enregistrer quand même ?', 'Enregistrer'))) return;
    const act = Store.fiches().filter(f => Store.isActive(f));
    Store.data.releves[draft.id] = Object.assign({}, draft, { nbActives: act.length, fiches: act.map(f => f.id), notesSnapshot: draft.notes, auteur: Store.author(), createdAt: nowISO(), updatedAt: nowISO() });
    act.forEach(f => { f.journal.push(Store.journalEntry('modif', 'Transmise à la relève du ' + fmtDate(draft.date) + (draft.a ? ' (' + draft.a + ')' : ''))); f.updatedAt = nowISO(); });
    Store.data.shared.main.noteReleve = ''; Store.data.shared.main.updatedAt = nowISO();
    Store.save();
    App.releveDraft = null;
    toast('Relève enregistrée', 'ok');
    Views.releve();
  };
  $$('[data-r]').forEach(b => b.onclick = () => {
    const r = Store.data.releves[b.dataset.r];
    const body = el(`<div><dl class="kv"><dt>Date</dt><dd>${fmtDate(r.date)}</dd><dt>De</dt><dd>${esc(r.de)}</dd><dt>À</dt><dd>${esc(r.a)}</dd><dt>Fiches actives</dt><dd>${r.nbActives}</dd></dl><h3>Notes</h3><p class="prewrap">${esc(r.notesSnapshot || '—')}</p><h3>Fiches transmises</h3><ul class="linklist">${(r.fiches || []).map(id => Store.fiche(id)).filter(Boolean).map(f => `<li><a class="grow" href="#/fiche/${f.id}">${esc(f.num)} — ${esc(f.titre)}</a>${statutBadge(f.statut)}</li>`).join('')}</ul></div>`);
    openModal({ title: 'Relève du ' + fmtDate(r.date), body, actions: [{ label: 'Fermer' }] });
    $$('a', body).forEach(a => a.addEventListener('click', () => $('#modal-root').innerHTML = ''));
  });
  preview();
};

/* ---------- Historique ---------- */
Views.history = () => {
  App.setTitle('Historique');
  const H = App.hist = App.hist || { tab: 'journal', q: '', type: '' };
  $('#view').innerHTML = `
    <div class="chips" style="margin-bottom:.8rem">${[['journal', 'Journal de toutes les fiches'], ['closed', 'Archives (clôturées)'], ['trash', 'Corbeille']].map(([k, l]) => `<button class="chip ${H.tab === k ? 'on' : ''}" data-t="${k}">${l}</button>`).join('')}</div>
    <div class="card"><div class="filters"><input type="search" id="h-q" placeholder="Rechercher" value="${esc(H.q)}">${H.tab === 'journal' ? `<select id="h-type"><option value="">Tous événements</option><option value="creation">Créations</option><option value="statut">Changements de statut</option><option value="commentaire">Suivis / commentaires</option><option value="cloture">Clôtures</option><option value="modif">Modifications</option><option value="rappel">Rappels</option></select>` : ''}</div><div id="h-body"></div></div>`;
  if ($('#h-type')) $('#h-type').value = H.type;
  const draw = () => {
    const q = norm(H.q);
    if (H.tab === 'journal') {
      const ev = Store.fiches().concat(Store.fiches({ deleted: true })).flatMap(f => f.journal.map(j => ({ f, j })))
        .filter(({ f, j }) => (!H.type || j.type === H.type) && (!q || norm(f.num + ' ' + f.titre + ' ' + j.texte + ' ' + j.auteur).includes(q)))
        .sort((a, b) => b.j.date.localeCompare(a.j.date));
      const shown = ev.slice(0, 300);
      let lastDay = '';
      $('#h-body').innerHTML = shown.length ? `<ul class="journal">${shown.map(({ f, j }) => {
        const day = toISODate(new Date(j.date));
        const hd = day !== lastDay ? `<li style="display:block;border:0;padding-top:1rem"><b>${fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</b></li>` : '';
        lastDay = day;
        return hd + `<li><span class="dot ${j.type}"></span><div><div class="when">${new Date(j.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} · ${esc(j.auteur || '')} · <a href="#/fiche/${f.id}">${esc(f.num)} ${esc(f.titre)}</a></div><div class="txt">${esc(j.texte)}</div></div></li>`;
      }).join('')}</ul>${ev.length > 300 ? `<p class="muted small">300 premiers événements sur ${ev.length} — affinez la recherche.</p>` : ''}` : emptyState('Aucun événement.');
    } else {
      const L = (H.tab === 'trash' ? Store.fiches({ deleted: true }) : Store.fiches().filter(f => f.statut === 'cloture'))
        .filter(f => !q || norm(f.num + ' ' + f.titre + ' ' + f.description + ' ' + (f.cloture ? f.cloture.actions : '')).includes(q))
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      $('#h-body').innerHTML = L.length ? `<div class="flist">${L.map(f => ficheCard(f)).join('')}</div>` : emptyState(H.tab === 'trash' ? 'Corbeille vide.' : 'Aucune fiche clôturée.');
      Blobs.hydrate($('#h-body'));
    }
  };
  $$('[data-t]').forEach(c => c.onclick = () => { H.tab = c.dataset.t; Views.history(); });
  $('#h-q').oninput = debounce(e => { H.q = e.target.value; draw(); }, 200);
  if ($('#h-type')) $('#h-type').onchange = e => { H.type = e.target.value; draw(); };
  draw();
};

/* ---------- Contacts ---------- */
Views.contacts = () => {
  App.setTitle('Contacts');
  const L = Store.contacts();
  $('#view').innerHTML = `
    <div class="card">
      <div class="row"><h1 class="grow" style="margin:0">Responsables & contacts</h1><button class="btn primary" id="ct-add">＋ Ajouter un contact</button></div>
      <p class="muted small">Mettez à jour les noms et e-mails à chaque relève. Ils servent pour attribuer les fiches et pour les envois par e-mail.</p>
      <ul class="linklist">${L.map(c => `<li><div class="grow"><b>${esc(c.fonction)}</b>${c.nom ? ' — ' + esc(c.nom) : ''}<div class="small muted">${c.email ? '✉ ' + esc(c.email) : 'pas d\'e-mail'}${c.tel ? ' · ☎ ' + esc(c.tel) : ''} · ${Store.fiches().filter(f => Store.isActive(f) && f.responsable === c.id).length} fiche(s) active(s)</div></div>
        ${c.email ? `<a class="btn sm" href="mailto:${esc(c.email)}" aria-label="E-mail">✉</a>` : ''}${c.tel ? `<a class="btn sm" href="tel:${esc(c.tel)}" aria-label="Appeler">☎</a>` : ''}<button class="btn sm" data-e="${esc(c.id)}">✎</button></li>`).join('')}</ul>
    </div>`;
  const edit = c => {
    const isNew = !c;
    c = c ? clone(c) : { id: uid('c'), role: 'autre', fonction: '', nom: '', email: '', tel: '', builtin: false };
    const body = el(`<div>
      <label class="f">Fonction</label><input type="text" id="ct-f" value="${esc(c.fonction)}" ${c.builtin ? 'readonly' : ''} placeholder="ex : Superintendant, Bureau technique…">
      <label class="f">Nom</label><input type="text" id="ct-n" value="${esc(c.nom)}">
      <label class="f">E-mail</label><input type="email" id="ct-e" value="${esc(c.email)}" inputmode="email">
      <label class="f">Téléphone / VHF / poste</label><input type="tel" id="ct-t" value="${esc(c.tel)}">
    </div>`);
    const acts = [{ label: 'Annuler' }, { label: 'Enregistrer', cls: 'primary', onClick: () => {
      c.fonction = $('#ct-f', body).value.trim(); c.nom = $('#ct-n', body).value.trim(); c.email = $('#ct-e', body).value.trim(); c.tel = $('#ct-t', body).value.trim();
      if (!c.fonction) { toast('Indiquez la fonction.', 'err'); return false; }
      Store.saveContact(c); Views.contacts();
    } }];
    if (!isNew && !c.builtin) acts.unshift({ label: '🗑', cls: 'danger', onClick: async () => { if (await confirmBox('Supprimer ce contact ?', 'Supprimer', true)) { c.deleted = true; Store.saveContact(c); Views.contacts(); } } });
    openModal({ title: isNew ? 'Nouveau contact' : c.fonction, body, actions: acts });
  };
  $('#ct-add').onclick = () => edit(null);
  $$('[data-e]').forEach(b => b.onclick = () => edit(Store.contact(b.dataset.e)));
};

/* ---------- Paramètres ---------- */
Views.settings = () => {
  App.setTitle('Paramètres');
  const t = Settings.get('theme', 'charcot');
  const bg = (Settings.get('bg', {}) || {})[t] || '';
  const del = Store.delais();
  const lastSync = Settings.get('lastSync');
  $('#view').innerHTML = `
    <div class="grid grid-2">
      <div>
        <div class="card"><h2>Compte Google</h2>
          ${Drive.enabled() && Settings.get('googleEmail') ? `
            <div class="row">${Settings.get('googlePhoto') ? `<img src="${esc(Settings.get('googlePhoto'))}" alt="" referrerpolicy="no-referrer" style="width:48px;height:48px;border-radius:50%">` : '<span style="font-size:2rem">👤</span>'}
              <div class="grow"><b>${esc(Settings.get('googleName') || '')}</b><br><span class="small">${esc(Settings.get('googleEmail'))}</span></div></div>
            <p class="small muted">Vos fiches sont copiées dans votre Google Drive, dossier <b>LCC Staff</b>, et partagées entre vos appareils connectés à ce compte.</p>
            <div class="btn-row"><button class="btn primary" id="st-sync">⟳ Synchroniser</button><button class="btn" id="st-switch">Changer de compte</button><button class="btn" id="st-off">Se déconnecter</button></div>`
          : `<p class="small">Connectez-vous pour sauvegarder vos fiches dans <b>votre</b> Google Drive (dossier LCC Staff) et les retrouver sur votre téléphone et votre PC. L'application ne voit que les fichiers qu'elle crée.</p>
            <button class="btn primary" id="st-on">Se connecter avec Google</button>`}
          <dl class="kv mt small"><dt>État</dt><dd id="st-state">${esc(App.syncLabel())}</dd><dt>Dernière synchro</dt><dd>${lastSync ? fmtDateTime(lastSync) : '—'}</dd></dl>
          ${Sync.lastError ? `<p class="small" style="color:var(--danger)">${esc(Sync.lastError)}</p>` : ''}
          <details class="mt small"><summary class="muted">Configuration technique</summary>
            <label class="f">Identifiant client OAuth Google (laisser vide : valeur de l'installation)</label>
            <input type="text" id="st-cid" value="${esc(Settings.get('googleClientId', '') || '')}" placeholder="${esc((window.LCC_CONFIG && LCC_CONFIG.googleClientId) || 'xxxx.apps.googleusercontent.com')}">
            <p class="muted">Adresse de l'application : ${esc(location.origin + location.pathname)} — révision des données : ${esc(String(Settings.get('lastRev', '—')))}</p>
          </details>
        </div>
        <div class="card"><h2>Plan du navire</h2>
          ${Pack.available() ? `<p class="small">✓ ${esc(Pack.summary())}</p>` : '<p class="small">Non installé : les fiches se localisent en texte libre.</p>'}
          <div class="btn-row"><button class="btn" id="st-pack">⇪ ${Pack.available() ? 'Remplacer' : 'Importer'} le fichier navire</button></div>
        </div>
        <div class="card"><h2>Utilisateur</h2>
          <label class="f">Votre nom (apparaît dans l'historique et les rapports)</label><input type="text" id="st-name" value="${esc(Settings.get('userName', ''))}" placeholder="ex : E. LE MOUEL — Second Capitaine">
          <label class="f">Langue de la dictée vocale</label><select id="st-dict"><option value="fr-FR">Français</option><option value="en-GB">Anglais (UK)</option><option value="en-US">Anglais (US)</option></select>
          ${Speech.supported ? '' : '<p class="small" style="color:var(--warn)">La dictée vocale n\'est pas disponible dans ce navigateur (utilisez Chrome).</p>'}
        </div>
        <div class="card"><h2>Apparence</h2>
          <label class="f">Thème</label>
          <div class="chips" id="st-theme">${[['charcot', '☀ Le Commandant Charcot'], ['nuit', '☾ Nuit'], ['passerelle', '● Passerelle (rouge, vision de nuit)']].map(([k, l]) => `<button class="chip ${t === k ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</div>
          <label class="f">Couleur de fond (thème actuel)</label>
          <div class="row"><input type="color" id="st-bg" value="${bg || getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#e9f0f6'}" style="width:64px;height:44px;padding:2px;border-radius:8px;border:1px solid var(--line)">
            ${['#e9f0f6', '#f5f1e8', '#e8f3ee', '#eef0f4', '#dfe9f5', '#0a111c', '#101820', '#1a1a1a'].map(c => `<button class="chip" data-bg="${c}" style="background:${c};width:36px;min-height:36px;padding:0" aria-label="${c}"></button>`).join('')}
            <button class="btn sm" id="st-bg-reset">Par défaut</button></div>
          <label class="f">Taille du texte</label>
          <div class="chips" id="st-font">${[[0.9, 'Petite'], [1, 'Normale'], [1.65, 'Grande'], [1.8, 'Très grande']].map(([v, l]) => `<button class="chip ${Settings.get('fontScale', 1) == v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>
        </div>
        <div class="card"><h2>Fiches</h2>
          <label class="f">Délai par défaut selon la priorité (jours)</label>
          <div class="grid grid-2">${[1, 2, 3, 4].map(p => `<label class="row"><span class="badge p${p}" style="min-width:110px">P${p} ${PRIOS[p].label}</span><input type="number" min="0" max="999" data-del="${p}" value="${del[p]}" style="width:90px"></label>`).join('')}</div>
          <label class="row mt"><input type="checkbox" id="st-autorap" ${Settings.get('autoRappel', true) ? 'checked' : ''}> Rappel automatique la veille de l'échéance (8 h)</label>
          <label class="row mt"><input type="checkbox" id="st-annot" ${Settings.get('annotPrompt', true) ? 'checked' : ''}> Proposer d'annoter chaque nouvelle photo</label>
          <div class="btn-row mt"><button class="btn" id="st-notif">🔔 Autoriser les notifications</button><span class="muted small" id="st-notif-s"></span></div>
        </div>
      </div>
      <div>
        <div class="card"><h2>Sauvegarde</h2>
          <p class="small muted">Copie complète (fiches, contacts, documents, photos) dans un fichier, à garder sur clé USB ou à importer sur un autre appareil.</p>
          <div class="btn-row"><button class="btn" id="st-exp">⇩ Exporter une sauvegarde</button><button class="btn" id="st-imp">⇪ Importer et fusionner</button></div>
          <p class="small muted mt" id="st-usage"></p>
        </div>
        <div class="card"><h2>À propos</h2><p class="small">LCC Staff v${APP_VERSION} — suivi technique du Second Capitaine, Le Commandant Charcot.<br>Plans et locaux issus de LCC Sentinel (625 locaux, ponts 00 à 10).</p>
          <button class="btn sm" id="st-upd">⟳ Rechercher une mise à jour</button>
          <div class="btn-row"><button class="btn sm" id="st-demo">Créer des fiches d'exemple</button><button class="btn sm danger" id="st-reset">Effacer les données de cet appareil</button></div></div>
      </div>
    </div>`;
  $('#st-dict').value = Settings.get('dictLang', 'fr-FR');
  $('#st-name').onchange = e => { Settings.set('userName', e.target.value.trim()); toast('Nom enregistré', 'ok'); };
  $('#st-dict').onchange = e => Settings.set('dictLang', e.target.value);
  $$('#st-theme .chip').forEach(c => c.onclick = () => { App.setTheme(c.dataset.v); Views.settings(); });
  const setBg = v => { const all = Settings.get('bg', {}) || {}; if (v) all[Settings.get('theme', 'charcot')] = v; else delete all[Settings.get('theme', 'charcot')]; Settings.set('bg', all); App.applyTheme(); };
  $('#st-bg').oninput = e => setBg(e.target.value);
  $$('[data-bg]').forEach(b => b.onclick = () => { setBg(b.dataset.bg); $('#st-bg').value = b.dataset.bg; });
  $('#st-bg-reset').onclick = () => { setBg(null); Views.settings(); };
  $('#st-upd').onclick = () => App.checkUpdate();
  $$('#st-font .chip').forEach(c => c.onclick = () => { Settings.set('fontScale', +c.dataset.v); App.applyTheme(); Views.settings(); });
  $$('[data-del]').forEach(i => i.onchange = () => { const m = Store.data.shared.main; m.delais = Object.assign({}, m.delais, { [i.dataset.del]: Math.max(0, +i.value || 0) }); m.updatedAt = nowISO(); Store.save(); });
  $('#st-autorap').onchange = e => Settings.set('autoRappel', e.target.checked);
  $('#st-annot').onchange = e => Settings.set('annotPrompt', e.target.checked);
  const ns = () => { $('#st-notif-s').textContent = !('Notification' in window) ? 'Non disponible' : Notification.permission === 'granted' ? '✓ autorisées' : Notification.permission === 'denied' ? 'Refusées (réglages Chrome)' : ''; };
  $('#st-notif').onclick = async () => { if ('Notification' in window) { await Notification.requestPermission(); ns(); if (Notification.permission === 'granted') Reminders.notify('LCC Staff', 'Les rappels s\'afficheront ici.', ''); } };
  ns();
  $('#st-cid').onchange = e => { Settings.set('googleClientId', e.target.value.trim()); };
  const on = $('#st-on'); if (on) on.onclick = async () => { await App.login(); Views.settings(); };
  const sy = $('#st-sync'); if (sy) sy.onclick = async () => { await Sync.run(true); Views.settings(); };
  const sw = $('#st-switch'); if (sw) sw.onclick = async () => { Drive.signOut(); await App.login({ choose: true }); Views.settings(); };
  const off = $('#st-off'); if (off) off.onclick = async () => { await App.logout(); };
  $('#st-pack').onclick = () => Pack.askImport(() => Views.settings());
  $('#st-exp').onclick = async () => {
    toast('Préparation de la sauvegarde…');
    const blobs = {};
    for (const k of await DB.blobKeys()) { const b = await DB.getBlob(k); if (b) blobs[k] = await blobToDataURL(b); }
    const out = { app: 'LCC Staff', version: APP_VERSION, exportedAt: nowISO(), data: Store.data, blobs };
    downloadBlob(new Blob([JSON.stringify(out)], { type: 'application/json' }), 'LCC_Staff_sauvegarde_' + todayISO() + '.json');
  };
  $('#st-imp').onclick = async () => {
    const [file] = await pickFiles({ accept: '.json,application/json' });
    if (!file) return;
    try {
      const j = JSON.parse(await file.text());
      const data = j.data || j;
      if (!data.fiches) throw new Error('Fichier non reconnu');
      for (const [k, v] of Object.entries(j.blobs || {})) if (!(await DB.getBlob(k))) await DB.putBlob(k, dataURLToBlob(v));
      Store.data = Merge.data({}, Store.data, data);
      Store.save();
      toast('Sauvegarde importée et fusionnée : ' + Object.keys(data.fiches).length + ' fiche(s)', 'ok');
      App.render();
    } catch (e) { toast('Import impossible : ' + e.message, 'err'); }
  };
  if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(e => { $('#st-usage') && ($('#st-usage').textContent = 'Espace utilisé sur l\'appareil : ' + fmtSize(e.usage) + ' sur ' + fmtSize(e.quota) + ' disponibles.'); });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  $('#st-demo').onclick = () => { Demo.create(); toast('Fiches d\'exemple créées', 'ok'); App.go('#/accueil'); };
  $('#st-reset').onclick = async () => {
    if (!(await confirmBox('Effacer TOUTES les données de cet appareil ? (Les données déjà sur Google Drive ne sont pas touchées.)', 'Tout effacer', true))) return;
    if (!(await confirmBox('Vraiment ? Cette action est irréversible pour cet appareil.', 'Oui, effacer', true))) return;
    indexedDB.deleteDatabase('lcc-staff');
    ['lcc.folders', 'lcc.dataFile', 'lcc.token', 'lcc.notified'].forEach(k => localStorage.removeItem(k));
    Settings.set('driveEnabled', false);
    location.reload();
  };
};

/* Fiches d'exemple pour découvrir l'application */
const Demo = {
  create() {
    const z = n => { const zz = Zones.all().find(x => norm(x.n).includes(norm(n))); if (!zz) return null; const [x, y] = Zones.center(zz); return { deck: zz.d, x: Math.round(x), y: Math.round(y), zoneKey: zz.key, zoneId: zz.id, zoneName: zz.n, mvz: zz.m, type: zz.t }; };
    const mk = (o) => Store.createFiche(Object.assign({ rappels: Store.defaultRappels(o.echeance) }, o), { silent: true });
    mk({ type: 'defaut', titre: 'Porte coupe-feu ne se ferme pas complètement', description: 'Le ferme-porte ne ramène pas la porte jusqu\'au verrouillage. Joint usé côté charnière.', priorite: 1, echeance: addDays(todayISO(), 1), responsable: 'carpenter', interlocuteurs: ['safety_officer'], lieu: z('crew mess'), consignes: 'Porte à surveiller à chaque ronde jusqu\'à réparation. Ne pas bloquer en position ouverte.' });
    mk({ type: 'probleme', titre: 'Fuite d\'eau au plafond', description: 'Goutte à goutte au niveau de la dalle, probablement canalisation eau douce du pont supérieur.', priorite: 2, echeance: addDays(todayISO(), -2), responsable: 'plumber', lieu: z('laundry') });
    mk({ type: 'amelioration', titre: 'Ajouter un éclairage de secours au local', description: 'Local sombre en cas de black-out, proposition d\'ajouter un BAES.', priorite: 3, echeance: addDays(todayISO(), 25), responsable: 'electrician', lieu: z('paint store') });
    mk({ type: 'controle', titre: 'Contrôle mensuel des trousses de secours', description: 'Vérifier les dates de péremption et le contenu.', priorite: 3, echeance: addDays(todayISO(), 5), responsable: 'safety_officer', recurrence: { every: 1, unit: 'm' }, lieu: z('hospital') });
    mk({ type: 'modification', titre: 'Déplacer la signalétique d\'évacuation', description: 'Panneau masqué par le nouveau mobilier.', priorite: 4, echeance: addDays(todayISO(), 60), responsable: 'bosun', lieu: z('theatre') || z('lounge') });
    const pc = mk({ type: 'defaut', titre: 'Hotte de la cuisine équipage : moteur bruyant', description: 'Roulement du moteur d\'extraction en fin de vie, vibrations.', priorite: 3, echeance: addDays(todayISO(), 20), responsable: 'electrician', lieu: z('galley') });
    Store.setPiece(pc.id, { designation: 'Moteur d\'extraction 0,75 kW + roulements', fournisseur: 'Ship supplier Reykjavik', commande: 'REQ-2026-0412', eta: addDays(todayISO(), 6), notes: 'Livraison prévue à l\'escale.' });
    Store.save();
  }
};
