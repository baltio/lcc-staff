/* Fiche : détail, création / modification, clôture, commentaires, photos */
'use strict';

const FicheView = {};

/* ---------- Photos ---------- */
async function addPhotos(capture) {
  const files = await pickFiles({ accept: 'image/*', multiple: !capture, capture: capture ? 'environment' : null });
  const out = [];
  for (const f of files) {
    try {
      const blob = await compressImage(f);
      const id = await Blobs.add(blob, 'photo_' + todayISO() + '.jpg');
      out.push({ id: uid('p'), blob: id, annotated: null, legende: '', date: nowISO() });
    } catch (e) { toast('Photo illisible : ' + f.name, 'err'); }
  }
  return out;
}
async function annotatePhoto(p) {
  const src = await Blobs.get(p.annotated || p.blob);
  if (!src) { toast('Photo indisponible', 'err'); return false; }
  const out = await Annotator.open(src);
  if (!out) return false;
  p.annotated = await Blobs.add(out, 'photo_annotee_' + todayISO() + '.jpg');
  return true;
}
/* Visionneuse : renvoie 'annotate' | 'delete' | 'legend' | null */
function photoViewer(p, { editable = true } = {}) {
  return new Promise(res => {
    let choice = null;
    const body = el(`<div><div style="text-align:center;background:#111;border-radius:10px;padding:4px"><img data-blob="${p.annotated || p.blob}" style="max-width:100%;max-height:62vh;border-radius:6px" alt=""></div>
      ${p.legende ? `<p class="prewrap">${esc(p.legende)}</p>` : ''}<p class="muted small">${fmtDateTime(p.date)}${p.annotated ? ' — photo annotée' : ''}</p>
      ${p.annotated ? '<button class="btn sm" id="pv-orig">Voir l\'original</button>' : ''}</div>`);
    const acts = [{ label: 'Fermer' }];
    if (editable) {
      acts.unshift({ label: '🗑 Supprimer', cls: 'danger', onClick: () => { choice = 'delete'; } });
      acts.push({ label: '✎ Légende', onClick: () => { choice = 'legend'; } });
      acts.push({ label: '➚ Annoter', cls: 'primary', onClick: () => { choice = 'annotate'; } });
    }
    openModal({ body, actions: acts, cls: 'wide', onClose: () => res(choice) });
    Blobs.hydrate(body);
    const o = $('#pv-orig', body);
    if (o) o.onclick = async () => { const img = $('img', body); const showingOrig = o.dataset.o === '1'; img.src = await Blobs.url(showingOrig ? p.annotated : p.blob); o.dataset.o = showingOrig ? '0' : '1'; o.textContent = showingOrig ? 'Voir l\'original' : 'Voir l\'annotée'; };
  });
}
async function handlePhotoAction(p, action, onChange) {
  if (action === 'annotate') { if (await annotatePhoto(p)) onChange('Photo annotée'); }
  else if (action === 'legend') { const t = await promptBox('Légende de la photo', p.legende, { multiline: true }); if (t != null) { p.legende = t; onChange('Légende de photo modifiée'); } }
  else if (action === 'delete') { if (await confirmBox('Supprimer cette photo ?', 'Supprimer', true)) { p.deleted = true; onChange('Photo supprimée'); } }
}
function galleryHTML(photos, editable) {
  const ph = photos.filter(p => !p.deleted);
  return `<div class="gallery">${ph.map(p => `<div class="ph" data-pid="${p.id}"><img data-blob="${p.annotated || p.blob}" alt="">${p.annotated ? '<span class="tag">annotée</span>' : ''}</div>`).join('')}
    ${editable ? `<button type="button" class="ph add" data-add="cam"><b>📷</b>Prendre</button><button type="button" class="ph add" data-add="gal"><b>🖼</b>Galerie</button>` : ''}</div>`;
}

/* ---------- Détail ---------- */
FicheView.detail = async (id, container) => {
  const f = Store.fiche(id);
  const inPane = !!container;
  container = container || $('#view');
  if (!f) { container.innerHTML = emptyState('Fiche introuvable.', '<a class="btn" href="#/fiches">Retour aux fiches</a>'); return; }
  if (!inPane) App.setTitle(f.num);
  const active = Store.isActive(f);
  const photos = (f.photos || []).filter(p => !p.deleted);
  const docs = (f.docs || []).map(d => Store.data.documents[d]).filter(d => d && !d.deleted);
  const liees = (f.liees || []).map(x => Store.fiche(x)).filter(Boolean);
  const serie = f.serieId ? Store.fiches().filter(x => x.serieId === f.serieId && x.id !== f.id).sort((a, b) => (a.echeance || '').localeCompare(b.echeance || '')) : [];
  container.innerHTML = `
    ${inPane ? '' : '<p style="margin:0 0 .4rem"><a href="#/fiches" class="small">‹ Toutes les fiches</a></p>'}
    <div class="card">
      <div class="muted small">${esc(f.num)} · ${TYPES[f.type]?.ico || ''} ${esc(TYPES[f.type]?.label || '')}${f.deleted ? ' · <b style="color:var(--danger)">À LA CORBEILLE</b>' : ''}</div>
      <div class="fhead"><h1>${esc(f.titre || '(sans titre)')}</h1></div>
      <div class="badges row" style="margin:.4rem 0 .8rem">${prioBadge(f.priorite)} ${statutBadge(f.statut)} ${pieceBadge(f)} ${dueBadge(f)} ${f.recurrence ? '<span class="badge">↻ Récurrente</span>' : ''}</div>
      ${active ? `<div class="status-steps">${STATUT_STEPS.map(s => `<button class="chip ${f.statut === s ? 'on' : ''}" data-st="${s}">${s === 'piece' ? '📦 ' : ''}${STATUTS[s].label}</button>`).join('')}</div>` : ''}
      <div class="btn-row mt">
        ${active ? '<button class="btn ok" id="d-close">✔ Clôturer</button>' : (f.deleted ? '' : '<button class="btn" id="d-reopen">↺ Réouvrir</button>')}
        <button class="btn" id="d-comment">💬 Suivi / commentaire</button>
        <a class="btn" href="#/edit/${f.id}">✎ Modifier</a>
        <button class="btn" id="d-send">📤 Transmettre</button>
        <button class="btn" id="d-more" aria-label="Autres actions">⋯</button>
      </div>
    </div>
    <div class="grid ${inPane ? '' : 'grid-2'} mt">
      <div>
        ${photos.length ? `<div class="card"><h2>Photos (${photos.length})</h2>${galleryHTML(f.photos, false)}<div class="btn-row mt"><button class="btn sm" id="d-addph">📷 Ajouter une photo</button></div></div>` : `<div class="card"><button class="btn" id="d-addph">📷 Ajouter une photo</button></div>`}
        <div class="card"><h2>Description</h2><p class="prewrap">${esc(f.description) || '<span class="muted">—</span>'}</p></div>
        ${f.consignes ? `<div class="card" style="border-left:5px solid var(--gold)"><h2>Consignes à transmettre</h2><p class="prewrap">${esc(f.consignes)}</p><button class="btn sm" id="d-consignes">📤 Transmettre les consignes</button></div>` : ''}
        ${f.cloture ? `<div class="card" style="border-left:5px solid var(--ok)"><h2>Rapport de clôture</h2><dl class="kv"><dt>Le</dt><dd>${fmtDateTime(f.cloture.date)}</dd><dt>Par</dt><dd>${esc(f.cloture.par)}</dd>${f.cloture.realisePar ? `<dt>Réalisé par</dt><dd>${esc(f.cloture.realisePar)}</dd>` : ''}<dt>Résultat</dt><dd>${esc(f.cloture.resultat || '—')}</dd></dl><h3>Actions réalisées</h3><p class="prewrap">${esc(f.cloture.actions || '—')}</p>${f.cloture.suivi ? `<h3>Suivi à prévoir</h3><p class="prewrap">${esc(f.cloture.suivi)}</p>` : ''}${f.cloture.photo ? `<img data-blob="${f.cloture.photo}" style="max-width:100%;border-radius:10px" alt="Après intervention">` : ''}</div>` : ''}
      </div>
      <div>
        ${f.piece ? pieceCardHTML(f) : ''}
        <div class="card"><h2>Informations</h2><dl class="kv">
          <dt>Échéance</dt><dd>${fmtDate(f.echeance)}</dd>
          <dt>Responsable</dt><dd>${esc(Store.contactLabel(f.responsable))}${Store.contact(f.responsable)?.email ? ` <a href="mailto:${esc(Store.contact(f.responsable).email)}">✉</a>` : ''}${Store.contact(f.responsable)?.tel ? ` <a href="tel:${esc(Store.contact(f.responsable).tel)}">☎</a>` : ''}</dd>
          ${(f.interlocuteurs || []).length ? `<dt>Interlocuteurs</dt><dd>${f.interlocuteurs.map(i => esc(Store.contactShort(i))).join(', ')}</dd>` : ''}
          ${f.recurrence ? `<dt>Récurrence</dt><dd>Tous les ${f.recurrence.every} ${({ j: 'jour(s)', s: 'semaine(s)', m: 'mois', a: 'an(s)' })[f.recurrence.unit]}</dd>` : ''}
          <dt>Créée</dt><dd>${fmtDateTime(f.createdAt)}</dd>
          <dt>Mise à jour</dt><dd>${fmtDateTime(f.updatedAt)}</dd>
        </dl></div>
        <div class="card"><h2>Localisation</h2>${f.lieu ? `<p><b>${esc(f.lieu.zoneName || '')}</b><br><span class="muted small">${DECK_LABEL(f.lieu.deck)}${f.lieu.mvz ? ' · MVZ ' + f.lieu.mvz : ''}${f.lieu.zoneId ? ' · ' + esc(f.lieu.zoneId) : ''}</span>${f.lieu.precision ? `<br>${esc(f.lieu.precision)}` : ''}</p>${f.lieu.x != null ? '<img class="minimap" id="d-map" alt="">' : ''}` : '<p class="muted">Non localisée. <a href="#/edit/' + f.id + '">Localiser sur le plan</a></p>'}</div>
        <div class="card"><h2>Rappels</h2>${(f.rappels || []).length ? `<ul class="linklist">${f.rappels.map(r => `<li><span class="grow ${r.fait ? 'muted' : ''}">${r.fait ? '✓ ' : '⏰ '}${fmtDateTime(r.date)} ${r.label ? '— ' + esc(r.label) : ''}</span>${!r.fait ? `<button class="btn sm" data-rdone="${r.id}">Vu</button>` : ''}</li>`).join('')}</ul>` : '<p class="muted small">Aucun rappel.</p>'}
          <div class="btn-row"><button class="btn sm" id="d-rap">＋ Rappel</button><button class="btn sm" id="d-ics">📅 Ajouter à l'agenda</button></div></div>
        ${(f.refs || []).length ? `<div class="card"><h2>Documents de référence</h2><ul class="linklist">${f.refs.map(r => `<li><span class="badge">${esc(r.type)}</span><span class="grow">${esc(r.numero || '')}</span>${r.lien ? `<a href="${esc(r.lien)}" target="_blank" rel="noopener">Ouvrir ↗</a>` : ''}</li>`).join('')}</ul></div>` : ''}
        <div class="card"><h2>Pièces jointes</h2>${docs.length ? `<ul class="linklist">${docs.map(d => `<li><span>${docIcon(d)}</span><a class="grow" href="#" data-open="${d.id}">${esc(d.nom)}</a><span class="muted small">${fmtSize(d.taille)}</span></li>`).join('')}</ul>` : '<p class="muted small">Aucune.</p>'}
          <div class="btn-row"><button class="btn sm" id="d-import">⇪ Importer un document</button><button class="btn sm" id="d-linkdoc">🔗 Lier un document existant</button></div></div>
        ${liees.length || serie.length ? `<div class="card"><h2>Fiches liées</h2><div class="flist">${liees.map(x => ficheCard(x)).join('')}</div>${serie.length ? `<h3>Même série récurrente</h3><ul class="linklist">${serie.map(x => `<li><a class="grow" href="#/fiche/${x.id}">${esc(x.num)}</a><span class="small">${fmtDate(x.echeance)}</span>${statutBadge(x.statut)}</li>`).join('')}</ul>` : ''}</div>` : ''}
        <div class="card"><h2>Historique</h2><ul class="journal">${f.journal.slice().reverse().map(j => `<li><span class="dot ${j.type}"></span><div><div class="when">${fmtDateTime(j.date)} · ${esc(j.auteur || '')}</div><div class="txt">${esc(j.texte)}</div>${j.photo ? `<img data-blob="${j.photo}" alt="">` : ''}</div></li>`).join('')}</ul></div>
      </div>
    </div>`;
  const C = container;
  const rerender = () => { if (inPane) { FicheView.detail(id, container); const card = $(`#flist .fcard[data-id="${id}"]`); if (card) card.outerHTML = ficheCard(Store.fiche(id), true); } else App.render(); };
  Blobs.hydrate(C);
  if (f.lieu && f.lieu.x != null) planSnapshot(f.lieu, { w: 900, h: 340 }).then(src => { const m = $('#d-map', C); if (m && !src) m.hidden = true; if (m && src) { m.src = src; m.onclick = () => { App.planDeck = f.lieu.deck; App.go('#/plan?deck=' + f.lieu.deck); }; } });
  $$('[data-st]', C).forEach(b => b.onclick = async () => {
    const st = b.dataset.st;
    if (st === f.statut) return;
    if (st === 'piece') { FicheView.pieceDialog(id, rerender); return; }
    Store.setStatut(id, st); rerender();
  });
  const pEdit = $('#d-piece-edit', C); if (pEdit) pEdit.onclick = () => FicheView.pieceDialog(id, rerender);
  const pOk = $('#d-piece-ok', C); if (pOk) pOk.onclick = async () => {
    const m = await promptBox('Pièce reçue — commentaire (facultatif)', '', { multiline: true });
    if (m == null) return;
    Store.pieceRecue(id, m.trim()); toast('Pièce reçue : fiche repassée « En cours »', 'ok'); rerender();
  };
  const close = $('#d-close', C); if (close) close.onclick = () => FicheView.closeDialog(id, rerender);
  const reo = $('#d-reopen', C); if (reo) reo.onclick = async () => { const m = await promptBox('Motif de réouverture', '', { multiline: true }); if (m != null) { Store.reopen(id, m); rerender(); } };
  $('#d-comment', C).onclick = () => FicheView.commentDialog(id, rerender);
  $('#d-send', C).onclick = () => Exporter.dialog(() => Reports.ficheDoc(f), { title: 'Transmettre la fiche ' + f.num, to: [f.responsable, ...(f.interlocuteurs || [])].filter(Boolean), subject: `[${f.num}] P${f.priorite} — ${f.titre}` });
  const cons = $('#d-consignes', C); if (cons) cons.onclick = () => Exporter.dialog(() => Reports.ficheDoc(f, { consignesFirst: true, journal: false }), { title: 'Transmettre les consignes', to: [f.responsable, ...(f.interlocuteurs || [])].filter(Boolean), subject: `Consignes — ${f.titre} (${f.num})` });
  $('#d-addph', C).onclick = async () => {
    const choice = await new Promise(r => {
      let c = null;
      const m = openModal({ title: 'Ajouter une photo', body: '<div class="btn-row"><button class="btn primary" data-c="cam">📷 Prendre une photo</button><button class="btn" data-c="gal">🖼 Depuis la galerie</button></div>', actions: [{ label: 'Annuler' }], onClose: () => r(c) });
      $$('[data-c]', m.el).forEach(b => b.onclick = () => { c = b.dataset.c; m.close(); });
    });
    if (!choice) return;
    const ph = await addPhotos(choice === 'cam');
    if (!ph.length) return;
    f.photos.push(...ph); f.updatedAt = nowISO();
    f.journal.push(Store.journalEntry('modif', ph.length + ' photo(s) ajoutée(s)'));
    Store.save(); rerender();
  };
  $$('.gallery .ph[data-pid]', C).forEach(d => d.onclick = async () => {
    const p = f.photos.find(x => x.id === d.dataset.pid);
    const a = await photoViewer(p);
    await handlePhotoAction(p, a, txt => { f.updatedAt = nowISO(); f.journal.push(Store.journalEntry('modif', txt)); Store.save(); rerender(); });
  });
  $$('[data-rdone]', C).forEach(b => b.onclick = () => { Reminders.markDone(id, b.dataset.rdone); rerender(); });
  $('#d-rap', C).onclick = async () => { const r = await rappelDialog(f.echeance); if (r) { f.rappels.push(r); f.updatedAt = nowISO(); f.journal.push(Store.journalEntry('modif', 'Rappel ajouté : ' + fmtDateTime(r.date))); Store.save(); rerender(); } };
  $('#d-ics', C).onclick = () => downloadBlob(Exporter.ics([f]), safeFileName(f.num) + '.ics');
  $$('[data-open]', C).forEach(a => a.onclick = e => { e.preventDefault(); openDocument(Store.data.documents[a.dataset.open]); });
  $('#d-import', C).onclick = async () => {
    const files = await pickFiles({ multiple: true });
    for (const file of files) { const d = await Store.importDocument(file); Store.linkDoc(d.id, id, true); }
    if (files.length) { Store.save(); rerender(); toast(files.length + ' document(s) importé(s)', 'ok'); }
  };
  $('#d-linkdoc', C).onclick = () => linkDocDialog(f, rerender);
  $('#d-more', C).onclick = () => {
    const m = openModal({ title: 'Autres actions', body: `<div class="grid">
      <button class="btn" data-m="dup">⧉ Dupliquer la fiche</button>
      <button class="btn" data-m="next" ${f.recurrence ? '' : 'hidden'}>↻ Créer l'occurrence suivante maintenant</button>
      <button class="btn" data-m="plan" ${f.lieu ? '' : 'hidden'}>⌖ Voir sur le plan</button>
      ${f.deleted ? '<button class="btn" data-m="restore">↺ Restaurer depuis la corbeille</button>' : '<button class="btn danger" data-m="del">🗑 Mettre à la corbeille</button>'}
    </div>`, actions: [{ label: 'Fermer' }] });
    $$('[data-m]', m.el).forEach(b => b.onclick = async () => {
      m.close();
      if (b.dataset.m === 'dup') { App.prefill = { type: f.type, titre: f.titre + ' (copie)', description: f.description, priorite: f.priorite, responsable: f.responsable, interlocuteurs: clone(f.interlocuteurs), lieu: clone(f.lieu), consignes: f.consignes, refs: clone(f.refs), liees: [f.id] }; App.go('#/nouvelle'); }
      if (b.dataset.m === 'next') { const n = Store.createNextOccurrence(f, false); toast('Occurrence ' + n.num + ' créée', 'ok'); App.go('#/fiche/' + n.id); }
      if (b.dataset.m === 'plan') { App.go('#/plan?deck=' + f.lieu.deck); }
      if (b.dataset.m === 'del') { if (await confirmBox('Mettre cette fiche à la corbeille ? Elle reste récupérable dans Historique › Corbeille.', 'Mettre à la corbeille', true)) { Store.softDelete(id, true); App.selected = null; App.go('#/fiches'); } }
      if (b.dataset.m === 'restore') { Store.softDelete(id, false); rerender(); }
    });
  };
};

function docIcon(d) {
  const m = d.mime || '';
  if (m.startsWith('image/')) return '🖼';
  if (m.includes('pdf')) return '📕';
  if (m.includes('word') || /\.docx?$/i.test(d.nom)) return '📘';
  if (m.includes('sheet') || m.includes('excel') || /\.xlsx?$|\.csv$/i.test(d.nom)) return '📗';
  return '📄';
}
async function openDocument(d) {
  if (!d) return;
  const b = await Blobs.get(d.blobId);
  if (!b) { toast('Document non disponible hors ligne sur cet appareil.', 'err'); return; }
  const url = URL.createObjectURL(new Blob([b], { type: d.mime }));
  const w = window.open(url, '_blank');
  if (!w) downloadBlob(b, d.nom);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function linkDocDialog(f, done) {
  const docs = Store.documents();
  if (!docs.length) { toast('Aucun document dans la bibliothèque : utilisez « Importer ».'); return; }
  const body = el(`<div><input type="search" id="ld-q" placeholder="Rechercher un document"><ul class="linklist mt" id="ld-list"></ul></div>`);
  const draw = () => {
    const q = norm($('#ld-q', body).value);
    $('#ld-list', body).innerHTML = docs.filter(d => !q || norm(d.nom + ' ' + d.categorie + ' ' + d.notes).includes(q)).map(d => `<li><label class="row grow"><input type="checkbox" data-d="${d.id}" ${f.docs.includes(d.id) ? 'checked' : ''}> ${docIcon(d)} <span class="grow">${esc(d.nom)}<br><span class="muted small">${esc(d.categorie)} · ${fmtDate(d.date.slice(0, 10))}</span></span></label></li>`).join('');
  };
  $('#ld-q', body).oninput = draw; draw();
  openModal({ title: 'Lier des documents à ' + f.num, body, actions: [{ label: 'Annuler' }, { label: 'Valider', cls: 'primary', onClick: () => {
    $$('[data-d]', body).forEach(c => Store.linkDoc(c.dataset.d, f.id, c.checked));
    Store.save(); done && done();
  } }] });
}
function rappelDialog(echeance) {
  return new Promise(res => {
    const def = new Date(); def.setDate(def.getDate() + 1); def.setHours(8, 0, 0, 0);
    const body = el(`<div>
      <div class="chips">
        ${echeance ? `<button class="chip" data-q="veille">La veille de l'échéance (8 h)</button><button class="chip" data-q="j3">3 jours avant</button><button class="chip" data-q="jour">Le jour même (8 h)</button>` : ''}
        <button class="chip" data-q="demain">Demain 8 h</button><button class="chip" data-q="sem">Dans une semaine</button>
      </div>
      <label class="f">Date et heure</label><input type="datetime-local" id="rp-d" value="${localDateTimeValue(def)}">
      <label class="f">Libellé (facultatif)</label><input type="text" id="rp-l" placeholder="ex : relancer le chef mécanicien">
    </div>`);
    $$('[data-q]', body).forEach(c => c.onclick = () => {
      let d = new Date(); d.setHours(8, 0, 0, 0);
      if (c.dataset.q === 'veille') { d = parseDate(echeance); d.setDate(d.getDate() - 1); d.setHours(8, 0, 0, 0); }
      if (c.dataset.q === 'j3') { d = parseDate(echeance); d.setDate(d.getDate() - 3); d.setHours(8, 0, 0, 0); }
      if (c.dataset.q === 'jour') { d = parseDate(echeance); d.setHours(8, 0, 0, 0); }
      if (c.dataset.q === 'demain') d.setDate(d.getDate() + 1);
      if (c.dataset.q === 'sem') d.setDate(d.getDate() + 7);
      $('#rp-d', body).value = localDateTimeValue(d);
      $$('[data-q]', body).forEach(x => x.classList.toggle('on', x === c));
      if (!$('#rp-l', body).value || $('#rp-l', body).dataset.auto) { $('#rp-l', body).value = c.textContent; $('#rp-l', body).dataset.auto = '1'; }
    });
    let ok = false;
    openModal({ title: 'Ajouter un rappel', body, onClose: () => { if (!ok) res(null); }, actions: [{ label: 'Annuler' }, { label: 'Ajouter', cls: 'primary', onClick: () => {
      const v = $('#rp-d', body).value; if (!v) return false;
      ok = true; res({ id: uid('r'), date: new Date(v).toISOString(), fait: false, label: $('#rp-l', body).value.trim() });
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    } }] });
  });
}

/* ---------- Clôture ---------- */
FicheView.closeDialog = (id, done) => {
  const f = Store.fiche(id);
  let photo = null;
  const body = el(`<div>
    <label class="f">Actions réalisées *</label><textarea id="cl-a" placeholder="Ce qui a été fait, pièces changées…"></textarea>
    <label class="f">Résultat</label>
    <select id="cl-r"><option>Résolu</option><option>Résolu provisoirement</option><option>Partiellement résolu</option><option>Non résolu — transféré (autre fiche / chantier)</option><option>Sans suite</option></select>
    <label class="f">Réalisé par</label>
    <select id="cl-p"><option value="">—</option>${Store.contacts().map(c => `<option ${c.id === f.responsable ? 'selected' : ''}>${esc(c.fonction + (c.nom ? ' (' + c.nom + ')' : ''))}</option>`).join('')}<option>Entreprise extérieure</option><option>Escale / chantier</option></select>
    <label class="f">Suivi à prévoir (facultatif)</label><textarea id="cl-s" style="min-height:60px"></textarea>
    <div class="row mt"><button type="button" class="btn sm" id="cl-ph">📷 Photo « après »</button><span id="cl-phs" class="muted small"></span></div>
    ${f.recurrence ? `<p class="small" style="background:var(--surface-2);padding:.5rem;border-radius:8px">↻ Fiche récurrente : la prochaine occurrence sera créée automatiquement pour le <b>${fmtDate((() => { let d = addInterval(f.echeance || todayISO(), f.recurrence.every, f.recurrence.unit); while (d < todayISO()) d = addInterval(d, f.recurrence.every, f.recurrence.unit); return d; })())}</b>.</p>` : ''}
  </div>`);
  attachMic($('#cl-a', body)); attachMic($('#cl-s', body));
  $('#cl-ph', body).onclick = async () => { const p = await addPhotos(true); if (p[0]) { photo = p[0].blob; $('#cl-phs', body).textContent = '✓ photo ajoutée'; } };
  openModal({ title: 'Clôturer ' + f.num, body, actions: [{ label: 'Annuler' }, { label: '✔ Clôturer', cls: 'ok', onClick: () => {
    const a = $('#cl-a', body).value.trim();
    if (!a) { toast('Décrivez brièvement les actions réalisées.', 'err'); return false; }
    const next = Store.closeFiche(id, { actions: a, resultat: $('#cl-r', body).value, realisePar: $('#cl-p', body).value, suivi: $('#cl-s', body).value.trim(), photo });
    toast('Fiche clôturée' + (next ? ' — prochaine occurrence ' + next.num + ' créée' : ''), 'ok', 4500);
    done && done();
  } }] });
};

/* ---------- Commentaire / suivi ---------- */
FicheView.commentDialog = (id, done) => {
  const f = Store.fiche(id);
  let photo = null;
  const body = el(`<div>
    <label class="f">Suivi</label><textarea id="cm-t" placeholder="Pièce commandée, relance faite, intervention prévue…"></textarea>
    <div class="row mt"><button type="button" class="btn sm" id="cm-ph">📷 Joindre une photo</button><span id="cm-phs" class="muted small"></span></div>
    <label class="f">Changer le statut</label>
    <select id="cm-s"><option value="">(inchangé — ${STATUTS[f.statut].label})</option>${STATUT_STEPS.filter(s => s !== f.statut).map(s => `<option value="${s}">${STATUTS[s].label}</option>`).join('')}</select>
    <label class="f">Reporter l'échéance</label><input type="date" id="cm-d" value="${f.echeance || ''}">
  </div>`);
  attachMic($('#cm-t', body));
  $('#cm-ph', body).onclick = async () => { const p = await addPhotos(true); if (p[0]) { photo = p[0].blob; $('#cm-phs', body).textContent = '✓ photo jointe'; } };
  openModal({ title: 'Suivi de ' + f.num, body, actions: [{ label: 'Annuler' }, { label: 'Enregistrer', cls: 'primary', onClick: () => {
    const t = $('#cm-t', body).value.trim(), s = $('#cm-s', body).value, d = $('#cm-d', body).value;
    if (!t && !s && !photo && d === f.echeance) return false;
    if (t || photo) f.journal.push(Store.journalEntry('commentaire', t || '(photo)', photo ? { photo } : {}));
    if (d && d !== f.echeance) { f.journal.push(Store.journalEntry('modif', 'Échéance reportée : ' + fmtDate(f.echeance) + ' → ' + fmtDate(d))); f.echeance = d; }
    if (s && s !== 'piece') { f.journal.push(Store.journalEntry('statut', STATUTS[f.statut].label + ' → ' + STATUTS[s].label)); f.statut = s; }
    f.updatedAt = nowISO();
    Store.save();
    if (s === 'piece') setTimeout(() => FicheView.pieceDialog(id, done), 50); else done && done();
  } }] });
};

/* ---------- Attente pièce ---------- */
function pieceBadge(f) {
  if (f.statut !== 'piece' || !f.piece) return '';
  if (Store.isPieceLate(f)) return `<span class="badge late" title="Arrivée prévue le ${fmtDate(f.piece.eta)}">📦 Pièce en retard</span>`;
  return f.piece.eta ? `<span class="badge st-piece" title="Arrivée prévue de la pièce">📦 ${fmtDate(f.piece.eta, { day: '2-digit', month: 'short' })}</span>` : '';
}
function pieceCardHTML(f) {
  const p = f.piece, waiting = f.statut === 'piece' && !p.recue;
  const late = Store.isPieceLate(f);
  return `<div class="card piece-card ${waiting ? 'on' : ''}"><h2>📦 ${waiting ? 'Pièce attendue' : 'Pièce'}</h2><dl class="kv">
    ${p.designation ? `<dt>Pièce</dt><dd><b>${esc(p.designation)}</b></dd>` : ''}
    ${p.fournisseur ? `<dt>Fournisseur</dt><dd>${esc(p.fournisseur)}</dd>` : ''}
    ${p.commande ? `<dt>N° de commande</dt><dd>${esc(p.commande)}</dd>` : ''}
    <dt>Arrivée prévue</dt><dd>${p.eta ? fmtDate(p.eta) + (late ? ` <span class="badge late">retard ${-daysBetween(todayISO(), p.eta)} j</span>` : '') : '<span class="muted">non précisée</span>'}</dd>
    ${p.depuis ? `<dt>En attente depuis</dt><dd>${fmtDate(p.depuis)}</dd>` : ''}
    ${p.recue ? `<dt>Reçue le</dt><dd>✓ ${fmtDate(p.recue)}</dd>` : ''}
    ${p.notes ? `<dt>Notes</dt><dd class="prewrap">${esc(p.notes)}</dd>` : ''}
  </dl>${waiting ? '<div class="btn-row"><button class="btn sm ok" id="d-piece-ok">✔ Pièce reçue</button><button class="btn sm" id="d-piece-edit">✎ Modifier la commande</button></div>' : ''}</div>`;
}
FicheView.pieceDialog = (id, done) => {
  const f = Store.fiche(id); if (!f) return;
  const p = (f.statut === 'piece' && f.piece) || {};
  const known = [...new Set(Store.fiches({}).concat(Store.fiches({ deleted: true })).map(x => x.piece && x.piece.fournisseur).filter(Boolean))].sort();
  const body = el(`<div>
    <label class="f">Pièce / désignation *</label><input type="text" id="pc-d" value="${esc(p.designation || '')}" placeholder="ex : ferme-porte DORMA TS93, joint de hublot…">
    <div class="grid grid-2">
      <div><label class="f">Fournisseur</label><input type="text" id="pc-f" list="pc-fl" value="${esc(p.fournisseur || '')}" placeholder="Fournisseur / magasin"><datalist id="pc-fl">${known.map(k => `<option value="${esc(k)}">`).join('')}</datalist></div>
      <div><label class="f">N° de commande</label><input type="text" id="pc-c" value="${esc(p.commande || '')}" placeholder="N° de commande / réquisition"></div>
    </div>
    <label class="f">Date d'arrivée prévue</label><input type="date" id="pc-e" value="${esc(p.eta || '')}">
    <p class="small muted" style="margin:.3rem 0 0">Un rappel est créé automatiquement ce jour-là.</p>
    <label class="f">Notes</label><textarea id="pc-n" placeholder="Livraison à l'escale de…, relance faite le…">${esc(p.notes || '')}</textarea>
  </div>`);
  attachMic($('#pc-d', body)); attachMic($('#pc-n', body));
  openModal({ title: '📦 Attente pièce — ' + f.num, body, actions: [{ label: 'Annuler' }, { label: 'Enregistrer', cls: 'primary', onClick: () => {
    const v = { designation: $('#pc-d', body).value, fournisseur: $('#pc-f', body).value, commande: $('#pc-c', body).value, eta: $('#pc-e', body).value, notes: $('#pc-n', body).value };
    if (!v.designation.trim()) { toast('Indiquez la pièce attendue.', 'err'); $('#pc-d', body).focus(); return false; }
    Store.setPiece(id, v); done && done();
  } }] });
  setTimeout(() => $('#pc-d', body).focus(), 100);
};

/* ---------- Création / modification ---------- */
FicheView.edit = (id) => {
  const isNew = !id;
  const src = isNew ? null : Store.fiche(id);
  if (!isNew && !src) { $('#view').innerHTML = emptyState('Fiche introuvable.'); return; }
  App.setTitle(isNew ? 'Nouvelle fiche' : 'Modifier ' + src.num);
  const delais = Store.delais();
  const D = isNew ? Object.assign({
    type: 'probleme', titre: '', description: '', priorite: 3, echeance: addDays(todayISO(), delais[3]), rappels: null,
    responsable: '', interlocuteurs: [], lieu: null, photos: [], docs: [], refs: [], liees: [], consignes: '', recurrence: null
  }, App.prefill || {}) : clone(src);
  const prefilledDue = !!(App.prefill && App.prefill.echeance);
  App.prefill = null;
  let dueTouched = !isNew || prefilledDue;
  let rappelsTouched = !isNew || Array.isArray(D.rappels);
  if (!Array.isArray(D.rappels)) D.rappels = Store.defaultRappels(D.echeance);
  App.dirtyForm = true;

  const v = $('#view');
  v.innerHTML = `
    <form id="fe" class="card" autocomplete="off" onsubmit="return false">
      <h1 style="margin-top:0">${isNew ? 'Nouvelle fiche' : 'Modifier ' + esc(src.num)}</h1>
      <label class="f">Type</label>
      <div class="chips" id="fe-type">${Object.entries(TYPES).map(([k, t]) => `<button type="button" class="chip ${D.type === k ? 'on' : ''}" data-v="${k}">${t.ico} ${t.label}</button>`).join('')}</div>
      <label class="f" for="fe-titre">Titre *</label>
      <div class="with-mic"><input type="text" id="fe-titre" value="${esc(D.titre)}" placeholder="ex : Fuite sous lavabo cabine 4.12" maxlength="140"></div>
      <label class="f">Photos</label>
      <div id="fe-photos"></div>
      <label class="f" for="fe-desc">Description</label>
      <div class="with-mic"><textarea id="fe-desc" placeholder="Constat, contexte, risques…">${esc(D.description)}</textarea></div>
      <label class="f">Localisation</label>
      <div id="fe-lieu"></div>
      <label class="f">Priorité</label>
      <div class="chips" id="fe-prio">${[1, 2, 3, 4].map(p => `<button type="button" class="chip p${p} ${D.priorite == p ? 'on' : ''}" data-v="${p}">P${p} ${PRIOS[p].label} <span class="small" style="opacity:.8">(${delais[p]} j)</span></button>`).join('')}</div>
      <div class="grid grid-2">
        <div><label class="f" for="fe-due">Échéance (dead line)</label><input type="date" id="fe-due" value="${D.echeance || ''}">
          <div class="chips" style="margin-top:.4rem">${[[1, '+1 j'], [7, '+7 j'], [14, '+14 j'], [30, '+1 mois'], [90, '+3 mois']].map(([n, l]) => `<button type="button" class="chip" data-due="${n}">${l}</button>`).join('')}</div></div>
        <div><label class="f">Rappels</label><div id="fe-rap"></div></div>
      </div>
      <div class="grid grid-2">
        <div><label class="f" for="fe-resp">Responsable / interlocuteur principal</label>
          <select id="fe-resp"><option value="">— choisir —</option>${Store.contacts().map(c => `<option value="${esc(c.id)}" ${D.responsable === c.id ? 'selected' : ''}>${esc(c.fonction)}${c.nom ? ' — ' + esc(c.nom) : ''}</option>`).join('')}</select></div>
        <div><label class="f">Autres interlocuteurs</label><div class="chips" id="fe-inter">${Store.contacts().map(c => `<button type="button" class="chip ${D.interlocuteurs.includes(c.id) ? 'on' : ''}" data-v="${esc(c.id)}">${esc(c.fonction)}</button>`).join('')}</div></div>
      </div>
      <label class="f" for="fe-cons">Consignes à transmettre (suite à incident, mesures conservatoires…)</label>
      <div class="with-mic"><textarea id="fe-cons" placeholder="ex : Condamner l'accès, prévenir la passerelle avant intervention…">${esc(D.consignes)}</textarea></div>
      <label class="f">Fiche récurrente</label>
      <div class="row"><label class="row"><input type="checkbox" id="fe-rec" ${D.recurrence ? 'checked' : ''}> Répéter tous les</label>
        <input type="number" id="fe-rec-n" min="1" max="365" value="${D.recurrence ? D.recurrence.every : 1}" style="width:80px">
        <select id="fe-rec-u" style="width:auto"><option value="j">jour(s)</option><option value="s">semaine(s)</option><option value="m">mois</option><option value="a">an(s)</option></select>
        <span class="muted small">À la clôture, la fiche suivante est créée automatiquement.</span></div>
      <label class="f">Liens avec d'autres documents (rapport d'incident, NC ISM, ordre de travail…)</label>
      <div id="fe-refs"></div>
      <label class="f">Pièces jointes</label>
      <div id="fe-docs"></div>
      <label class="f">Fiches liées</label>
      <div id="fe-liees"></div>
      <div class="form-actions"><button type="button" class="btn" id="fe-cancel">Annuler</button><button type="button" class="btn primary" id="fe-save">💾 Enregistrer</button></div>
    </form>`;
  $('#fe-rec-u').value = D.recurrence ? D.recurrence.unit : 'm';
  ['#fe-titre', '#fe-desc', '#fe-cons'].forEach(s => attachMic($(s)));

  const chipsSingle = (sel, key, after) => $$(sel + ' .chip').forEach(c => c.onclick = () => { D[key] = key === 'priorite' ? +c.dataset.v : c.dataset.v; $$(sel + ' .chip').forEach(x => x.classList.toggle('on', x === c)); after && after(); });
  chipsSingle('#fe-type', 'type', () => { if (D.type === 'controle' && !$('#fe-rec').checked) { $('#fe-rec').checked = true; } });
  chipsSingle('#fe-prio', 'priorite', () => { if (!dueTouched) { D.echeance = addDays(todayISO(), delais[D.priorite]); $('#fe-due').value = D.echeance; resetRappels(); } });
  $$('#fe-inter .chip').forEach(c => c.onclick = () => c.classList.toggle('on'));
  $('#fe-due').onchange = e => { D.echeance = e.target.value; dueTouched = true; resetRappels(); };
  $$('[data-due]').forEach(c => c.onclick = () => { D.echeance = addDays(todayISO(), +c.dataset.due); $('#fe-due').value = D.echeance; dueTouched = true; resetRappels(); });

  const resetRappels = () => { if (!rappelsTouched) { D.rappels = Store.defaultRappels(D.echeance); drawRap(); } };
  const drawRap = () => {
    $('#fe-rap').innerHTML = `<ul class="linklist">${D.rappels.filter(r => !r.fait).map(r => `<li><span class="grow">⏰ ${fmtDateTime(r.date)}${r.label ? ' — ' + esc(r.label) : ''}</span><button type="button" class="btn sm ghost" data-rdel="${r.id}" aria-label="Supprimer">✕</button></li>`).join('') || '<li class="muted small">Aucun rappel</li>'}</ul><button type="button" class="btn sm" id="fe-rap-add">＋ Ajouter un rappel</button>`;
    $$('[data-rdel]').forEach(b => b.onclick = () => { D.rappels = D.rappels.filter(r => r.id !== b.dataset.rdel); rappelsTouched = true; drawRap(); });
    $('#fe-rap-add').onclick = async () => { const r = await rappelDialog(D.echeance); if (r) { D.rappels.push(r); rappelsTouched = true; drawRap(); } };
  };
  const drawPhotos = () => {
    $('#fe-photos').innerHTML = galleryHTML(D.photos, true);
    Blobs.hydrate($('#fe-photos'));
    $$('#fe-photos [data-add]').forEach(b => b.onclick = async () => {
      const ph = await addPhotos(b.dataset.add === 'cam');
      D.photos.push(...ph); drawPhotos();
      if (ph.length === 1 && Settings.get('annotPrompt', true) && await confirmBox('Annoter la photo maintenant (flèche, cercle, texte) ?', 'Annoter')) { await annotatePhoto(ph[0]); drawPhotos(); }
    });
    $$('#fe-photos .ph[data-pid]').forEach(d => d.onclick = async () => {
      const p = D.photos.find(x => x.id === d.dataset.pid);
      await handlePhotoAction(p, await photoViewer(p), () => {});
      if (p.deleted && !(src && src.photos.some(x => x.id === p.id))) D.photos = D.photos.filter(x => x.id !== p.id);
      drawPhotos();
    });
  };
  const drawLieu = async () => {
    const L = D.lieu;
    if (!Pack.available() && !(L && L.deck)) {
      // sans fichier navire : lieu en texte libre
      $('#fe-lieu').innerHTML = `<input type="text" id="fe-lieu-txt" value="${esc(L ? L.zoneName || '' : '')}" placeholder="Lieu (ex : cabine 4.12, local CO2, pont 6 bâbord…)">
        <p class="small muted" style="margin:.3rem 0 0">Plan du navire pas encore téléchargé — <a href="#" id="fe-pack">le télécharger</a>.</p>`;
      $('#fe-lieu-txt').oninput = e => { const v = e.target.value.trim(); D.lieu = v ? { zoneName: v, deck: null, x: null, y: null } : null; };
      $('#fe-pack').onclick = e => { e.preventDefault(); Pack.askImport(() => drawLieu()); };
      return;
    }
    $('#fe-lieu').innerHTML = `<div class="lieu-box"><div class="grow">${L ? `📍 <b>${esc(L.zoneName || '')}</b><br><span class="muted small">${DECK_LABEL(L.deck)}${L.mvz ? ' · MVZ ' + L.mvz : ''}</span>` : '<span class="muted">Aucun emplacement</span>'}</div>
      <button type="button" class="btn sm primary" id="fe-lieu-pick">⌖ ${L ? 'Modifier' : 'Choisir sur le plan'}</button>${L ? '<button type="button" class="btn sm ghost" id="fe-lieu-del" aria-label="Effacer">✕</button>' : ''}</div>
      ${L ? `<input type="text" id="fe-lieu-prec" value="${esc(L.precision || '')}" placeholder="Précision (côté bâbord, près de la porte…)" style="margin-top:.4rem"><img class="minimap" id="fe-lieu-img" style="margin-top:.4rem" alt="">` : ''}`;
    $('#fe-lieu-pick').onclick = () => pickLocation(D.lieu).then(l => { if (l) { l.precision = D.lieu ? D.lieu.precision || '' : ''; D.lieu = l; drawLieu(); } });
    const del = $('#fe-lieu-del'); if (del) del.onclick = () => { D.lieu = null; drawLieu(); };
    const pr = $('#fe-lieu-prec'); if (pr) pr.oninput = () => { D.lieu.precision = pr.value; };
    if (L && L.x != null) { const s = await planSnapshot(L, { w: 900, h: 300 }); const im = $('#fe-lieu-img'); if (im && s) im.src = s; }
  };
  const drawRefs = () => {
    $('#fe-refs').innerHTML = D.refs.map((r, i) => `<div class="refrow"><select data-i="${i}" data-k="type">${REF_TYPES.map(t => `<option ${r.type === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><input type="text" data-i="${i}" data-k="numero" value="${esc(r.numero || '')}" placeholder="N° / référence"><button type="button" class="btn sm ghost" data-rdel="${i}" aria-label="Supprimer">✕</button><input class="reflink" type="url" data-i="${i}" data-k="lien" value="${esc(r.lien || '')}" placeholder="Lien (facultatif : Drive, SharePoint…)" style="grid-column:1/3"></div>`).join('') + '<button type="button" class="btn sm" id="fe-ref-add">＋ Ajouter une référence</button>';
    $$('#fe-refs [data-k]').forEach(i => i.oninput = i.onchange = () => { D.refs[+i.dataset.i][i.dataset.k] = i.value; });
    $$('#fe-refs [data-rdel]').forEach(b => b.onclick = () => { D.refs.splice(+b.dataset.rdel, 1); drawRefs(); });
    $('#fe-ref-add').onclick = () => { D.refs.push({ id: uid('ref'), type: REF_TYPES[0], numero: '', lien: '' }); drawRefs(); };
  };
  const drawDocs = () => {
    const docs = D.docs.map(x => Store.data.documents[x]).filter(Boolean);
    $('#fe-docs').innerHTML = `<ul class="linklist">${docs.map(d => `<li>${docIcon(d)}<span class="grow">${esc(d.nom)}</span><button type="button" class="btn sm ghost" data-ddel="${d.id}" aria-label="Retirer">✕</button></li>`).join('')}</ul>
      <div class="btn-row"><button type="button" class="btn sm" id="fe-doc-imp">⇪ Importer un fichier</button><button type="button" class="btn sm" id="fe-doc-link">🔗 Document existant</button></div>`;
    $$('[data-ddel]').forEach(b => b.onclick = () => { D.docs = D.docs.filter(x => x !== b.dataset.ddel); drawDocs(); });
    $('#fe-doc-imp').onclick = async () => { const files = await pickFiles({ multiple: true }); for (const f of files) { const d = await Store.importDocument(f); D.docs.push(d.id); } drawDocs(); };
    $('#fe-doc-link').onclick = () => {
      const all = Store.documents();
      if (!all.length) { toast('La bibliothèque est vide : importez un fichier.'); return; }
      const body = el(`<ul class="linklist">${all.map(d => `<li><label class="row grow"><input type="checkbox" data-d="${d.id}" ${D.docs.includes(d.id) ? 'checked' : ''}> ${docIcon(d)} ${esc(d.nom)}</label></li>`).join('')}</ul>`);
      openModal({ title: 'Documents', body, actions: [{ label: 'Annuler' }, { label: 'Valider', cls: 'primary', onClick: () => { D.docs = $$('[data-d]', body).filter(c => c.checked).map(c => c.dataset.d); drawDocs(); } }] });
    };
  };
  const drawLiees = () => {
    const L = D.liees.map(x => Store.fiche(x)).filter(Boolean);
    $('#fe-liees').innerHTML = `<ul class="linklist">${L.map(f => `<li><span class="grow">${esc(f.num)} — ${esc(f.titre)}</span><button type="button" class="btn sm ghost" data-ldel="${f.id}">✕</button></li>`).join('')}</ul><button type="button" class="btn sm" id="fe-lie-add">＋ Lier une fiche</button>`;
    $$('[data-ldel]').forEach(b => b.onclick = () => { D.liees = D.liees.filter(x => x !== b.dataset.ldel); drawLiees(); });
    $('#fe-lie-add').onclick = () => {
      const body = el(`<div><input type="search" id="lf-q" placeholder="Rechercher une fiche"><div class="flist mt" id="lf-l" style="max-height:50vh;overflow:auto"></div></div>`);
      const m = openModal({ title: 'Lier une fiche', body, actions: [{ label: 'Fermer' }] });
      const draw = () => {
        const q = norm($('#lf-q', body).value);
        $('#lf-l', body).innerHTML = Store.fiches().filter(f => f.id !== id && !D.liees.includes(f.id) && (!q || norm(f.num + ' ' + f.titre).includes(q))).slice(0, 30).map(f => `<button type="button" class="btn" data-f="${f.id}" style="justify-content:flex-start">${esc(f.num)} — ${esc(f.titre)}</button>`).join('') || '<p class="muted">Aucune.</p>';
        $$('[data-f]', body).forEach(b => b.onclick = () => { D.liees.push(b.dataset.f); m.close(); drawLiees(); });
      };
      $('#lf-q', body).oninput = draw; draw();
    };
  };
  drawPhotos(); drawLieu(); drawRap(); drawRefs(); drawDocs(); drawLiees();

  $('#fe-cancel').onclick = async () => {
    if (await confirmBox('Abandonner la saisie ?', 'Abandonner', true)) { App.dirtyForm = false; history.length > 1 ? history.back() : App.go('#/accueil'); }
  };
  $('#fe-save').onclick = () => {
    D.titre = $('#fe-titre').value.trim();
    D.description = $('#fe-desc').value.trim();
    D.consignes = $('#fe-cons').value.trim();
    D.responsable = $('#fe-resp').value;
    D.interlocuteurs = $$('#fe-inter .chip.on').map(c => c.dataset.v).filter(x => x !== D.responsable);
    D.echeance = $('#fe-due').value;
    D.recurrence = $('#fe-rec').checked ? { every: Math.max(1, +$('#fe-rec-n').value || 1), unit: $('#fe-rec-u').value } : null;
    D.refs = D.refs.filter(r => r.numero || r.lien);
    if (!D.titre) {
      if (D.description) D.titre = D.description.split(/[.\n]/)[0].slice(0, 80);
      else { toast('Donnez un titre à la fiche.', 'err'); $('#fe-titre').focus(); return; }
    }
    let f;
    if (isNew) {
      f = Store.createFiche({ type: D.type, titre: D.titre, description: D.description, priorite: D.priorite, echeance: D.echeance, rappels: D.rappels, responsable: D.responsable, interlocuteurs: D.interlocuteurs, lieu: D.lieu, photos: D.photos, docs: [], refs: D.refs, liees: D.liees, consignes: D.consignes, recurrence: D.recurrence }, { silent: true });
      D.docs.forEach(d => Store.linkDoc(d, f.id, true));
      D.liees.forEach(l => { const o = Store.fiche(l); if (o && !o.liees.includes(f.id)) { o.liees.push(f.id); o.updatedAt = nowISO(); } });
      Store.save();
      toast('Fiche ' + f.num + ' créée', 'ok');
      if (!rappelsTouched && 'Notification' in window && Notification.permission === 'default' && D.rappels.length) Notification.requestPermission();
    } else {
      const before = Store.fiche(id);
      const removedDocs = before.docs.filter(x => !D.docs.includes(x));
      const addedDocs = D.docs.filter(x => !before.docs.includes(x));
      removedDocs.forEach(d => Store.linkDoc(d, id, false));
      addedDocs.forEach(d => Store.linkDoc(d, id, true));
      D.liees.filter(l => !before.liees.includes(l)).forEach(l => { const o = Store.fiche(l); if (o && !o.liees.includes(id)) { o.liees.push(id); o.updatedAt = nowISO(); } });
      f = Store.updateFiche(id, { type: D.type, titre: D.titre, description: D.description, priorite: D.priorite, echeance: D.echeance, rappels: D.rappels, responsable: D.responsable, interlocuteurs: D.interlocuteurs, lieu: D.lieu, photos: D.photos, refs: D.refs, liees: D.liees, consignes: D.consignes, recurrence: D.recurrence });
      toast('Fiche enregistrée', 'ok');
    }
    App.dirtyForm = false;
    App.selected = f.id;
    App.go('#/fiche/' + f.id, true);
  };
};

/* Sélection d'un emplacement sur le plan (fenêtre) */
function pickLocation(current) {
  if (!Pack.available()) { Pack.askImport(() => {}); return Promise.resolve(null); }
  return new Promise(res => {
    let sel = current ? clone(current) : null;
    const box = el('<div></div>');
    let pv;
    let ok = false;
    openModal({ title: 'Localiser sur le plan', body: box, cls: 'wide', onClose: () => { pv && pv.destroy(); if (!ok) res(null); }, actions: [{ label: 'Annuler' }, { label: '✔ Valider', cls: 'primary', onClick: () => { if (!sel) { toast('Touchez le plan pour placer le point.', 'err'); return false; } ok = true; res(sel); } }] });
    pv = new PlanView(box, { mode: 'pick', deck: (current && current.deck) || App.planDeck || 'DK04', selection: sel, onPick: s => { sel = s; App.planDeck = s.deck; } });
  });
}
