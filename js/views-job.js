/* Job: detail, create / edit, complete, on hold, comments, photos */
'use strict';

const JobView = {};

/* ---------- Photos ---------- */
async function addPhotos(capture) {
  const files = await pickFiles({ accept: 'image/*', multiple: !capture, capture: capture ? 'environment' : null });
  const out = [];
  for (const f of files) {
    try {
      const blob = await compressImage(f);
      const id = await Blobs.add(blob, 'photo_' + todayISO() + '.jpg');
      out.push({ id: uid('p'), blob: id, annotated: null, caption: '', date: nowISO() });
    } catch (e) { toast('Unreadable photo: ' + f.name, 'err'); }
  }
  return out;
}
async function annotatePhoto(p) {
  const src = await Blobs.get(p.annotated || p.blob);
  if (!src) { toast('Photo not available', 'err'); return false; }
  const out = await Annotator.open(src);
  if (!out) return false;
  p.annotated = await Blobs.add(out, 'photo_annotated_' + todayISO() + '.jpg');
  return true;
}
/* Viewer: returns 'annotate' | 'delete' | 'caption' | null */
function photoViewer(p, { editable = true } = {}) {
  return new Promise(res => {
    let choice = null;
    const body = el(`<div><div style="text-align:center;background:#111;border-radius:10px;padding:4px"><img data-blob="${p.annotated || p.blob}" style="max-width:100%;max-height:62vh;border-radius:6px" alt=""></div>
      ${p.caption ? `<p class="prewrap" translate="no">${esc(p.caption)}</p>` : ''}<p class="muted small">${fmtDateTime(p.date)}${p.annotated ? ' — annotated' : ''}</p>
      ${p.annotated ? '<button class="btn sm" id="pv-orig">Show original</button>' : ''}</div>`);
    const acts = [{ label: 'Close' }];
    if (editable) {
      acts.unshift({ label: '🗑 Delete', cls: 'danger', onClick: () => { choice = 'delete'; } });
      acts.push({ label: '✎ Caption', onClick: () => { choice = 'caption'; } });
      acts.push({ label: '➚ Annotate', cls: 'primary', onClick: () => { choice = 'annotate'; } });
    }
    openModal({ body, actions: acts, cls: 'wide', onClose: () => res(choice) });
    Blobs.hydrate(body);
    const o = $('#pv-orig', body);
    if (o) o.onclick = async () => { const img = $('img', body); const orig = o.dataset.o === '1'; img.src = await Blobs.url(orig ? p.annotated : p.blob); o.dataset.o = orig ? '0' : '1'; o.textContent = orig ? 'Show original' : 'Show annotated'; };
  });
}
async function handlePhotoAction(p, action, onChange) {
  if (action === 'annotate') { if (await annotatePhoto(p)) onChange('Photo annotated'); }
  else if (action === 'caption') { const t = await promptBox('Photo caption', p.caption, { multiline: true }); if (t != null) { p.caption = t; onChange('Photo caption changed'); } }
  else if (action === 'delete') { if (await confirmBox('Delete this photo?', 'Delete', true)) { p.deleted = true; onChange('Photo deleted'); } }
}
function galleryHTML(photos, editable) {
  const ph = (photos || []).filter(p => !p.deleted);
  return `<div class="gallery">${ph.map(p => `<div class="ph" data-pid="${p.id}"><img data-blob="${p.annotated || p.blob}" alt="">${p.annotated ? '<span class="tag">annotated</span>' : ''}</div>`).join('')}
    ${editable ? `<button type="button" class="ph add" data-add="cam"><b>📷</b>Camera</button><button type="button" class="ph add" data-add="gal"><b>🖼</b>Gallery</button>` : ''}</div>`;
}
function choosePhotoSource() {
  return new Promise(r => {
    let c = null;
    const m = openModal({ title: 'Add a photo', body: '<div class="btn-row"><button class="btn primary" data-c="cam">📷 Take a photo</button><button class="btn" data-c="gal">🖼 From the gallery</button></div>', actions: [{ label: 'Cancel' }], onClose: () => r(c) });
    $$('[data-c]', m.el).forEach(b => b.onclick = () => { c = b.dataset.c; m.close(); });
  });
}

/* ---------- Detail ---------- */
JobView.detail = (id, container) => {
  const j = Store.job(id);
  const inPane = !!container;
  container = container || $('#view');
  if (!j || j.purged || (!Store.visibleJobs().includes(j) && !(j.deleted && Auth.isManager()))) { container.innerHTML = emptyState('Job not found.', '<a class="btn" href="#/jobs">Back to the jobs</a>'); return; }
  if (Store.markSeen(j)) toast('Job seen: status set to “In progress”', 'ok');
  if (!inPane) App.setTitle(j.num);
  const mgr = Auth.isManager();
  const work = Store.can('work', j);
  const active = Store.isActive(j);
  const photos = (j.photos || []).filter(p => !p.deleted);
  const c = j.completion;
  const cabs = jobCabins(j);
  const cruise = Store.cruiseOf(j.reportedAt);
  const links = Store.links(j);
  const sameCab = cabs.length ? Store.visibleJobs().filter(x => x.id !== j.id && !(j.links || []).includes(x.id) && Store.isActive(x) && jobCabins(x).some(n => cabs.includes(n))) : [];
  const ext = jobExt(j);
  container.innerHTML = `
    ${inPane ? '' : '<p style="margin:0 0 .4rem"><a href="#/jobs" class="small">‹ Jobs</a></p>'}
    <div class="card job-card pr-${prioKey(j)}">
      <div class="job-band"><span>${esc(j.num)}</span>${statusBadge(j.status)}${dueBadge(j)}${j.verified ? '<span class="badge">✔ Checked</span>' : ''}${j.deleted ? '<span class="badge late">DELETED</span>' : ''}${j.archived && !j.deleted ? '<span class="badge arch">🗄 Archived</span>' : ''}${j.keep ? '<span class="badge">📌 Kept</span>' : ''}</div>
      <h1 class="job-title">${j.title ? ut(j.title) : '(no title)'}</h1>
      <dl class="kv">
        <dt>Person in charge</dt><dd>${j.trade ? funcIcon(j.trade) + ' ' + esc(funcLabel(j.trade)) : '<span class="muted">Not assigned</span>'}</dd>
        <dt>Priority</dt><dd>${prioBadge(j)} <span class="muted small">${jobCat(j) ? esc(PRIOS[jobCat(j)].long) : ''}</span></dd>
        ${j.pax ? `<dt>Passenger</dt><dd>👤 ${ut(j.pax.name || '—')}${j.pax.cabin ? ' · ' + I18n.tr('cabin') + ' ' + esc(j.pax.cabin) : ''}${j.pax.lang ? ` <span class="badge">🗣 ${esc(j.pax.lang)}</span>` : ''}</dd>` : ''}
        <dt>Type</dt><dd>${TYPES[jobType(j)].ico} ${TYPES[jobType(j)].label}</dd>
      </dl>
      ${photos.length ? `<div class="mt">${galleryHTML(j.photos, false)}</div>` : ''}
      <h3>Description</h3><p class="prewrap" translate="no">${esc(j.description) || '<span class="muted">—</span>'}</p>
      ${j.instructions ? `<h3>Instructions</h3><p class="prewrap instructions" translate="no">${esc(j.instructions)}</p>` : ''}
      <h3>Location</h3>${j.loc ? `<p><b translate="no">${esc(j.loc.zoneName || '')}</b> <span class="muted small">${DECK_LABEL(j.loc.deck)}${j.loc.mvz ? ' · MVZ ' + j.loc.mvz : ''}</span>${j.loc.precision ? `<br>${esc(j.loc.precision)}` : ''}</p>` : cabs.length || (j.spaces || []).length ? '' : '<p class="muted">Not located.</p>'}
      ${cabs.length ? `<p class="cab-line"><span class="muted small">${cabs.length > 1 ? 'Cabins' : 'Cabin'}</span> ${cabs.map(n => `<a class="chip sm" href="#/jobs?q=${n}&sort=cabin&v=all" translate="no">🚪 ${esc(n)}</a>`).join(' ')}</p>` : ''}
      ${(j.spaces || []).length ? `<p class="cab-line"><span class="muted small">Other places</span> ${j.spaces.map(z => `<span class="chip sm" translate="no">📍 ${esc(z.name)} · ${DECK_LABEL(z.deck)}</span>`).join(' ')}</p>` : ''}
      <div id="d-maps" class="minimaps"></div>
      <dl class="kv mt">
        <dt>Reported by</dt><dd>${ut(j.reporter || Store.userName(j.createdBy))} — ${fmtDateTime(j.reportedAt)}</dd>
        <dt>Created by</dt><dd>${avatarHTML(Store.user(j.createdBy), 'xs')} ${esc(Store.userLabel(j.createdBy))}</dd>
        <dt>Due</dt><dd>${DUES[j.due] ? DUES[j.due].label + ' → ' : ''}${fmtDate(j.dueDate)}</dd>
        ${cruise ? `<dt>Cruise</dt><dd translate="no">${esc(cruiseLabel(cruise))}</dd>` : ''}
        <dt>Technician(s)</dt><dd>${(j.assignees || []).length ? j.assignees.map(x => esc(Store.userLabel(x))).join('<br>') : `<span class="muted">${j.trade ? 'Any ' + esc(funcLabel(j.trade)) : '—'}</span>`}</dd>
      </dl>
    </div>
    <div class="card"><div class="btn-row">
      ${active && work && j.status === 'created' ? '<button class="btn primary" data-a="start">▶ Start</button>' : ''}
      ${active && work && j.status === 'on_hold' ? '<button class="btn primary" data-a="resume">▶ Resume</button>' : ''}
      ${active && (work || mgr) ? '<button class="btn ok" data-a="complete">✔ Complete</button>' : ''}
      ${active && (work || mgr) ? `<button class="btn" data-a="hold">⏸ ${j.status === 'on_hold' ? 'Update hold' : 'Put on hold'}</button>` : ''}
      ${mgr && Store.toVerify(j) ? '<button class="btn ok" data-a="verify">✔ Mark as checked</button>' : ''}
      ${!active && !j.deleted && (mgr || work) ? '<button class="btn" data-a="reopen">↺ Reopen</button>' : ''}
      <button class="btn" data-a="comment">💬 Comment</button>
      <button class="btn" data-a="photo">📷 Photo</button>
      ${mgr ? '<button class="btn" data-a="assign">👤 Assign</button>' : ''}
      ${active && (work || mgr) ? '<button class="btn" data-a="ext">🏗 Technical stop / contractor</button>' : ''}
      <button class="btn" data-a="link">🔗 Link a job</button>
      ${(work || mgr) && !(j.checklist || []).length && !(mgr && jobPlaces(j).length > 1) ? '<button class="btn" data-a="cktask">☑ Checklist</button>' : ''}
      ${Store.can('edit', j) ? `<a class="btn" href="#/edit/${j.id}">✎ Edit</a>` : ''}
      ${mgr ? '<button class="btn" data-a="send">🖨 Export / send</button>' : ''}
      ${mgr && !active && !j.deleted ? (j.archived ? '<button class="btn" data-a="unarchive">🗄 Take out of the archive</button>' : '<button class="btn" data-a="archive">🗄 Move to the archive</button>') : ''}
      ${mgr && !j.deleted ? `<button class="btn" data-a="keep" title="${esc(I18n.tr('Never deleted by the storage clean-up'))}">${j.keep ? '📌 Do not keep any more' : '📌 Keep'}</button>` : ''}
      ${mgr && j.deleted ? '<button class="btn" data-a="restore">↺ Restore</button>' : ''}${!j.deleted && Store.canDelete(j) ? '<button class="btn danger" data-a="delete">🗑</button>' : ''}
    </div></div>
    ${(j.checklist || []).length || (mgr && jobPlaces(j).length > 1) ? `<div class="card ck-card"><h2>☑ Checklist${(j.checklist || []).length ? ` <span class="badge ${ckDone(j) === j.checklist.length ? 'ok' : ''}">${ckDone(j)}/${j.checklist.length}</span>` : ''}</h2>
      ${(j.checklist || []).length ? `<div class="cr-bar"><span style="width:${100 * ckDone(j) / j.checklist.length}%"></span></div>
      <ul class="cklist">${j.checklist.map(i => `<li class="${i.done ? 'done' : ''}"><label class="row grow"><input type="checkbox" data-ck="${i.id}" ${i.done ? 'checked' : ''} ${(work || mgr) && !j.deleted ? '' : 'disabled'}><span class="grow" ${i.place ? '' : 'translate="no"'}>${esc(ckText(i))}</span></label>${i.done ? `<span class="small muted nowrap">${fmtDateTime(i.at)}${i.by ? ' · ' + esc(Store.userName(i.by)) : ''}</span>` : ''}</li>`).join('')}</ul>` : ''}
      ${(work || mgr) && !j.deleted ? `<div class="btn-row mt">${mgr && jobPlaces(j).length > 1 && !j.ckPlaces ? `<button class="btn sm" data-a="ckplaces">☑ One line per place (${jobPlaces(j).length})</button>` : ''}<button class="btn sm" data-a="cktask">＋ Task</button></div>` : ''}</div>` : ''}
    ${jobCat(j) === 'hzd' ? Hzd.cardHTML(j, Auth.isManager() && !j.deleted) : ''}
    ${ext ? `<div class="card ext-card"><h2>${EXT[ext].ico} ${EXT[ext].long}</h2>${j.ext.note ? `<p class="prewrap" translate="no">${esc(j.ext.note)}</p>` : ''}<p class="small muted">${j.ext.date ? fmtDateTime(j.ext.date) : ''}${j.ext.by ? ' — ' + esc(Store.userName(j.ext.by)) : ''} · ${I18n.tr('Kept open, never counted as overdue.')}</p></div>` : ''}
    ${links.length || sameCab.length ? `<div class="card links-card"><h2>🔗 Linked jobs${links.length ? ' (' + links.length + ')' : ''}</h2>
      ${links.length ? `<ul class="linklist">${links.map(x => `<li>${prioBadge(x)}<a class="grow" href="#/job/${x.id}"><b>${esc(x.num)}</b> ${ut(x.title)}<br><span class="small muted">${statusBadge(x.status)} ${esc(inChargeText(x))}${jobCabins(x).length ? ' · 🚪 ' + esc(jobCabins(x).join(' ')) : ''}</span></a><button class="btn sm ghost" data-unlink="${x.id}" aria-label="Unlink">✕</button></li>`).join('')}</ul>` : ''}
      ${sameCab.length ? `<p class="small muted" style="margin-bottom:.2rem">${I18n.tr('Other open jobs in the same cabin:')}</p><ul class="linklist">${sameCab.slice(0, 6).map(x => `<li>${prioBadge(x)}<a class="grow" href="#/job/${x.id}"><b>${esc(x.num)}</b> ${ut(x.title)}<br><span class="small muted">🚪 ${esc(jobCabins(x).join(' '))} · ${esc(inChargeText(x))}</span></a><button class="btn sm" data-lk="${x.id}">🔗 Link</button></li>`).join('')}</ul>` : ''}</div>` : ''}
    ${j.status === 'on_hold' && j.hold ? `<div class="card hold-card"><h2>⏸ On hold</h2><dl class="kv"><dt>Reason</dt><dd>${esc(j.hold.reason)}</dd>${j.hold.details ? `<dt>Details</dt><dd class="prewrap" translate="no">${esc(j.hold.details)}</dd>` : ''}${j.hold.part ? `<dt>Spare part</dt><dd>${esc([j.hold.part.designation, j.hold.part.supplier, j.hold.part.order && 'order ' + j.hold.part.order].filter(Boolean).join(' — '))}</dd>` : ''}${j.hold.eta ? `<dt>Expected</dt><dd>${fmtDate(j.hold.eta)}${Store.isHoldLate(j) ? ' <span class="badge late">late</span>' : ''}</dd>` : ''}<dt>Since</dt><dd>${fmtDateTime(j.hold.since)} — ${esc(Store.userName(j.hold.by))}</dd></dl></div>` : ''}
    ${c ? `<div class="card done-card"><h2>✔ Completed</h2><dl class="kv"><dt>On</dt><dd>${fmtDateTime(c.date)}</dd><dt>By</dt><dd>${esc(Store.userLabel(c.by))}</dd>${c.parts ? `<dt>Parts used</dt><dd>${esc(c.parts)}</dd>` : ''}${j.verified ? `<dt>Checked</dt><dd>${fmtDateTime(j.verified.date)} — ${esc(Store.userName(j.verified.by))}${j.verified.note ? '<br>' + esc(j.verified.note) : ''}</dd>` : ''}</dl><h3>Work done</h3><p class="prewrap" translate="no">${esc(c.work || '—')}</p>${c.photo ? `<img data-blob="${c.photo}" class="after-ph" alt="After">` : ''}</div>` : ''}
    ${Store.isPax(j) && j.status === 'completed' && !j.deleted ? (j.paxInformed
      ? `<div class="card pax-card ok"><h2>✔ Guest informed</h2><p>${fmtDateTime(j.paxInformed.date)} — ${esc(Store.userLabel(j.paxInformed.by))}${j.paxInformed.note ? `<br><span class="prewrap" translate="no">${esc(j.paxInformed.note)}</span>` : ''}</p></div>`
      : `<div class="card pax-card"><h2>🛎 Guest to inform</h2><p>${esc(Store.paxText(j.pax) || 'Passenger job completed.')}</p>${Store.can('inform', j) ? '<button class="btn ok" data-a="inform">✔ Guest informed</button>' : '<p class="small muted">Reception will inform the guest.</p>'}</div>`) : ''}
    <div class="card"><h2>History</h2><ul class="journal">${j.journal.slice().reverse().map(e => `<li><span class="dot ${e.type}"></span><div><div class="when">${fmtDateTime(e.date)} · ${esc(e.author || '')}</div><div class="txt">${esc(e.text)}</div>${e.photo ? `<img data-blob="${e.photo}" alt="">` : ''}</div></li>`).join('')}</ul></div>`;
  const C = container;
  const rerender = () => { if (inPane) { JobView.detail(id, container); const card = $(`#flist .fcard[data-id="${id}"]`); if (card) card.outerHTML = jobCard(Store.job(id), true); } else App.render(); };
  Blobs.hydrate(C);
  planSnapshots(j, { w: 900, h: 340 }).then(L => {
    const box = $('#d-maps', C); if (!box) return;
    box.innerHTML = L.map(s => `<img class="minimap" data-deck="${s.deck}" src="${s.src}" alt="">`).join('');
    $$('img', box).forEach(m => m.onclick = () => { App.planDeck = m.dataset.deck; App.go('#/plan?deck=' + m.dataset.deck); });
  });
  $$('.gallery .ph[data-pid]', C).forEach(d => d.onclick = async () => {
    const p = j.photos.find(x => x.id === d.dataset.pid);
    const a = await photoViewer(p, { editable: mgr || p.by === Auth.user.id || j.createdBy === Auth.user.id });
    await handlePhotoAction(p, a, txt => { j.updatedAt = nowISO(); j.journal.push(Store.entry('edit', txt)); Store.save(); rerender(); });
  });
  const act = {
    hzd: () => Hzd.editModal(j, rerender),
    hzdnote: () => { const t = $('#hz-note', C).value.trim(); if (!t) { $('#hz-note', C).focus(); return; } Hzd.addNote(id, t); rerender(); },
    start: () => { Store.setStatus(id, 'in_progress'); rerender(); },
    resume: () => { Store.setStatus(id, 'in_progress', 'Work resumed'); rerender(); },
    complete: () => JobView.completeDialog(id, rerender),
    hold: () => JobView.holdDialog(id, rerender),
    verify: async () => { const n = await promptBox('Checked — note (optional)', '', { multiline: true }); if (n != null) { Store.verify(id, n.trim()); toast('Marked as checked', 'ok'); rerender(); } },
    reopen: async () => { const r = await promptBox('Reason for reopening', '', { multiline: true }); if (r == null) return; if (!r.trim()) { toast('Please give a reason.', 'err'); return; } Store.reopen(id, r.trim()); rerender(); },
    comment: () => JobView.commentDialog(id, rerender),
    photo: async () => {
      const src = await choosePhotoSource(); if (!src) return;
      const ph = await addPhotos(src === 'cam'); if (!ph.length) return;
      ph.forEach(p => p.by = Auth.user.id);
      j.photos.push(...ph); j.updatedAt = nowISO();
      j.journal.push(Store.entry('edit', ph.length + ' photo(s) added'));
      Store.save(); rerender();
    },
    assign: () => JobView.assignDialog(id, rerender),
    send: () => Exporter.dialog(() => Reports.jobDoc(j), { title: 'Export / send ' + j.num, to: (j.assignees || []).slice(), subject: `[${j.num}] ${prioText(j)} — ${j.title}` }),
    delete: async () => { if (await confirmBox('Delete this job? It goes to the bin, where a manager can restore it (Jobs › Bin).', 'Delete', true)) { Store.softDelete(id, true); App.selected = null; App.go('#/jobs'); } },
    restore: () => { Store.softDelete(id, false); rerender(); },
    archive: () => { Store.archive(id, true); toast('Job archived', 'ok'); rerender(); },
    unarchive: () => { Store.archive(id, false); rerender(); },
    keep: () => { Store.setKeep(id, !j.keep); toast(j.keep ? 'Kept: never deleted by the clean-up' : 'No longer kept', 'ok'); rerender(); },
    inform: () => informGuest(id, rerender),
    ext: () => JobView.extDialog(id, rerender),
    link: () => JobView.linkDialog(id, rerender),
    ckplaces: () => { Store.checklistFromPlaces(id); rerender(); },
    cktask: async () => { const t = await promptBox('Add a task to the checklist', '', { placeholder: 'e.g. sand, primer, 2 coats of paint' }); if (t && t.trim()) { Store.addTask(id, t); rerender(); } }
  };
  $$('[data-ck]', C).forEach(b => b.onchange = () => { Store.tick(id, b.dataset.ck, b.checked); rerender(); });
  $$('[data-a]', C).forEach(b => b.onclick = () => act[b.dataset.a]());
  $$('[data-lk]', C).forEach(b => b.onclick = () => { Store.link(id, b.dataset.lk, true); toast('Jobs linked', 'ok'); rerender(); });
  $$('[data-unlink]', C).forEach(b => b.onclick = async () => { if (await confirmBox('Unlink these two jobs?', 'Unlink')) { Store.link(id, b.dataset.unlink, false); rerender(); } });
};

/* ---------- Dialogs ---------- */
/* work that cannot be done by the crew at sea */
JobView.extDialog = (id, done) => {
  const j = Store.job(id);
  let kind = jobExt(j);
  const body = el(`<div><p class="small muted">The job stays open, is listed apart (Jobs › Technical stop / contractor, reports) and is never counted as overdue.</p>
    <div class="chips" id="ex-k"><button type="button" class="chip" data-k="">✔ Done on board</button>${Object.entries(EXT).map(([k, e]) => `<button type="button" class="chip" data-k="${k}">${e.ico} ${e.long}</button>`).join('')}</div>
    <label class="f">Details</label><textarea id="ex-n" rows="3" placeholder="Company, port, planned date, quotation, what must be prepared…">${esc(j.ext ? j.ext.note : '')}</textarea></div>`);
  const draw = () => $$('#ex-k .chip', body).forEach(c => c.classList.toggle('on', c.dataset.k === kind));
  $$('#ex-k .chip', body).forEach(c => c.onclick = () => { kind = c.dataset.k; draw(); });
  draw(); attachMic($('#ex-n', body));
  openModal({ title: '🏗 ' + j.num, body, actions: [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', onClick: () => {
    const note = $('#ex-n', body).value.trim();
    if (kind === jobExt(j) && note === ((j.ext && j.ext.note) || '')) return;
    Store.setExt(id, kind ? { kind, note } : null);
    done && done();
  } }] });
};
/* link another job (same cabin first, then search) */
JobView.linkDialog = (id, done) => {
  const j = Store.job(id);
  const cabs = jobCabins(j);
  const linked = new Set(j.links || []);
  const pool = Store.visibleJobs().filter(x => x.id !== id && !linked.has(x.id));
  const body = el(`<div><input type="search" id="lk-q" placeholder="Search: number, title, cabin…"><ul class="linklist mt" id="lk-l"></ul></div>`);
  const draw = () => {
    const q = norm($('#lk-q', body).value).trim();
    let L = q ? pool.filter(x => (/^\d{3}$/.test(q) && jobCabins(x).includes(q)) || norm([x.num, x.title, lieuText(x.loc), jobCabins(x).join(' ')].join(' ')).includes(q))
      : pool.filter(x => cabs.length && jobCabins(x).some(n => cabs.includes(n))).concat(Store.sort(pool.filter(x => Store.isActive(x) && x.trade === j.trade)).slice(0, 8));
    L = [...new Set(L)].slice(0, 30);
    $('#lk-l', body).innerHTML = L.length ? L.map(x => `<li>${prioBadge(x)}<span class="grow"><b>${esc(x.num)}</b> ${ut(x.title)}<br><span class="small muted">${STATUSES[x.status].label} · ${esc(inChargeText(x))}${jobCabins(x).length ? ' · 🚪 ' + esc(jobCabins(x).join(' ')) : x.loc ? ' · ' + esc(x.loc.zoneName || '') : ''}</span></span><button class="btn sm primary" data-l="${x.id}">🔗 Link</button></li>`).join('') : `<li class="muted small">${q ? 'No job found.' : 'Type a job number, a word or a cabin number.'}</li>`;
    $$('[data-l]', body).forEach(b => b.onclick = () => { Store.link(id, b.dataset.l, true); m.close(); toast('Jobs linked', 'ok'); done && done(); });
  };
  const m = openModal({ title: '🔗 ' + I18n.tr('Link a job to') + ' ' + j.num, body, actions: [{ label: 'Close' }] });
  $('#lk-q', body).oninput = debounce(draw, 150);
  draw();
};
async function informGuest(id, done) {
  const n = await promptBox('Guest informed — note (optional)', '', { multiline: true, placeholder: 'e.g. phoned the cabin, guest satisfied' });
  if (n == null) return;
  Store.paxInformed(id, n.trim()); toast('Guest informed ✔', 'ok'); done && done();
}
JobView.completeDialog = (id, done) => {
  const j = Store.job(id);
  let photo = null;
  const body = el(`<div>
    <label class="f">Work done *</label><textarea id="cp-w" placeholder="What was done, parts replaced, tests…"></textarea>
    <label class="f">Parts used</label><input type="text" id="cp-p" placeholder="e.g. 1 × tap cartridge, 2 m cable…">
    <div class="row mt"><button type="button" class="btn sm" id="cp-ph">📷 “After” photo</button><span id="cp-phs" class="muted small"></span></div>
  </div>`);
  attachMic($('#cp-w', body));
  $('#cp-ph', body).onclick = async () => { const p = await addPhotos(true); if (p[0]) { photo = p[0].blob; $('#cp-phs', body).textContent = '✓ photo added'; } };
  const left = (j.checklist || []).filter(i => !i.done);
  if (left.length) body.prepend(el(`<div class="dup-warn"><b>☑ ${I18n.tr(left.length + ' checklist line(s) not ticked')}</b><br><span class="small" translate="no">${esc(left.slice(0, 8).map(ckText).join(', '))}${left.length > 8 ? '…' : ''}</span><label class="row mt"><input type="checkbox" id="cp-all"> Tick them all as done</label></div>`));
  openModal({ title: 'Complete ' + j.num, body, actions: [{ label: 'Cancel' }, { label: '✔ Complete', cls: 'ok', onClick: () => {
    const w = $('#cp-w', body).value.trim();
    if (!w) { toast('Describe briefly the work done.', 'err'); return false; }
    if ($('#cp-all', body) && $('#cp-all', body).checked) left.forEach(i => { i.done = true; i.at = nowISO(); i.by = Auth.user.id; });
    Store.complete(id, { work: w, parts: $('#cp-p', body).value.trim(), photo });
    toast('Job completed', 'ok');
    done && done();
  } }] });
};
/* On hold: a reason is mandatory */
JobView.holdDialog = (id, done) => {
  const j = Store.job(id);
  const h = (j.status === 'on_hold' && j.hold) || {};
  const part = h.part || {};
  const body = el(`<div>
    <label class="f">Reason *</label>
    <select id="hd-r"><option value="">— choose —</option>${HOLD_REASONS.map(r => `<option ${h.reason === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select>
    <label class="f">Justification *</label><textarea id="hd-d" placeholder="Why the job cannot go on, what is needed…">${esc(h.details || '')}</textarea>
    <div id="hd-part" ${h.reason === HOLD_REASONS[0] ? '' : 'hidden'}>
      <label class="f">Spare part</label><input type="text" id="hd-pd" value="${esc(part.designation || '')}" placeholder="Designation">
      <div class="grid grid-2"><div><label class="f">Supplier</label><input type="text" id="hd-ps" value="${esc(part.supplier || '')}"></div><div><label class="f">Order / requisition no.</label><input type="text" id="hd-po" value="${esc(part.order || '')}"></div></div>
    </div>
    <label class="f">Expected date (optional)</label><input type="date" id="hd-e" value="${esc(h.eta || '')}">
  </div>`);
  attachMic($('#hd-d', body));
  $('#hd-r', body).onchange = e => { $('#hd-part', body).hidden = e.target.value !== HOLD_REASONS[0]; };
  openModal({ title: '⏸ Put on hold — ' + j.num, body, actions: [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', onClick: () => {
    const r = $('#hd-r', body).value, d = $('#hd-d', body).value.trim();
    if (!r) { toast('Choose a reason.', 'err'); return false; }
    if (!d) { toast('A justification is mandatory.', 'err'); $('#hd-d', body).focus(); return false; }
    const p = r === HOLD_REASONS[0] ? { designation: $('#hd-pd', body).value.trim(), supplier: $('#hd-ps', body).value.trim(), order: $('#hd-po', body).value.trim() } : null;
    Store.putOnHold(id, { reason: r, details: d, part: p, eta: $('#hd-e', body).value });
    done && done();
  } }] });
};
JobView.commentDialog = (id, done) => {
  const j = Store.job(id);
  let photo = null;
  const body = el(`<div><label class="f">Comment</label><textarea id="cm-t" placeholder="Information, progress, question…"></textarea>
    <div class="row mt"><button type="button" class="btn sm" id="cm-ph">📷 Attach a photo</button><span id="cm-phs" class="muted small"></span></div></div>`);
  attachMic($('#cm-t', body));
  $('#cm-ph', body).onclick = async () => { const p = await addPhotos(true); if (p[0]) { photo = p[0].blob; $('#cm-phs', body).textContent = '✓ photo attached'; } };
  openModal({ title: 'Comment — ' + j.num, body, actions: [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', onClick: () => {
    const t = $('#cm-t', body).value.trim();
    if (!t && !photo) return false;
    Store.comment(id, t || '(photo)', photo);
    done && done();
  } }] });
};
JobView.assignDialog = (id, done) => {
  const j = Store.job(id);
  let trade = j.trade, sel = new Set(j.assignees || []);
  const body = el(`<div><label class="f">Person in charge</label><div class="chips" id="as-t"></div><label class="f">Technician(s)</label><div class="chips" id="as-u"></div><p class="small muted">No technician selected: every ${'<span id="as-tl"></span>'} sees the job as theirs.</p></div>`);
  const draw = () => {
    $('#as-t', body).innerHTML = TRADES.map(t => `<button type="button" class="chip ${trade === t ? 'on' : ''}" data-t="${t}">${funcIcon(t)} ${funcLabel(t)}</button>`).join('');
    const techs = Store.techniciansOf(trade || null);
    $('#as-u', body).innerHTML = techs.map(u => `<button type="button" class="chip ${sel.has(u.id) ? 'on' : ''}" data-u="${u.id}">${esc(uName(u))}</button>`).join('') || '<span class="muted small">No technician profile for this function yet (Crew).</span>';
    $('#as-tl', body).textContent = trade ? funcLabel(trade) : 'technician of the function';
    $$('[data-t]', body).forEach(b => b.onclick = () => { trade = trade === b.dataset.t ? '' : b.dataset.t; sel = new Set([...sel].filter(x => !trade || (Store.user(x) || {}).func === trade)); draw(); });
    $$('[data-u]', body).forEach(b => b.onclick = () => { sel.has(b.dataset.u) ? sel.delete(b.dataset.u) : sel.add(b.dataset.u); draw(); });
  };
  draw();
  openModal({ title: 'Assign ' + j.num, body, actions: [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', onClick: () => { Store.updateJob(id, { trade, assignees: [...sel] }); done && done(); } }] });
};

/* ---------- Create / edit (fields in the order of the job sheet) ---------- */
JobView.edit = (id) => {
  const isNew = !id;
  const src = isNew ? null : Store.job(id);
  if (!isNew && (!src || !Store.can('edit', src))) { $('#view').innerHTML = emptyState('This job cannot be edited.'); return; }
  if (isNew && !Store.can('create')) { App.go('#/home', true); return; }
  App.setTitle(isNew ? 'New job' : 'Edit ' + src.num);
  const prof = Auth.profile();
  const D = isNew ? Object.assign({ title: '', trade: prof === 'technician' ? Auth.user.func : '', assignees: [], cat: '', priority: 'low', type: 'problem', photos: [], description: '', instructions: '', loc: null, reportedAt: nowISO(), reporter: '', pax: null, due: 'd3', dueDate: null }, App.prefill || {}) : clone(src);
  D.cat = jobCat(D); D.priority = jobLevel(D); D.type = jobType(D);
  if (isNew && Hzd.preset) { D.cat = 'hzd'; D.due = 'custom'; D.dueDate = toISODate(new Date(Date.now() + 30 * 864e5)); }
  Hzd.preset = false;
  App.prefill = null;
  if (!D.dueDate) D.dueDate = Store.dueDate(D.reportedAt, D.due);
  const canAssign = prof !== 'service';
  App.dirtyForm = true;
  $('#view').innerHTML = `
    <form id="fe" class="card" autocomplete="off">
      <h1 style="margin-top:0">${isNew ? (prof === 'service' ? 'Report a problem' : 'New job') : 'Edit ' + esc(src.num)}</h1>
      <label class="f" for="fe-title">Title *</label>
      <div class="with-mic"><input type="text" id="fe-title" value="${esc(D.title)}" placeholder="e.g. Leak under washbasin cabin 412" maxlength="140"></div>
      <label class="f">Location</label>
      <div id="fe-loc"></div>
      <label class="f" for="fe-cabs">Other places concerned <span class="muted small">(optional — e.g. derusting in several cabins)</span></label>
      <div class="row places-add"><input type="text" id="fe-cabs" class="grow" placeholder="Cabin numbers: 445 443 410-420" inputmode="numeric" translate="no"><button type="button" class="btn sm" id="fe-cabs-add">＋ Add</button><button type="button" class="btn sm" id="fe-zones">📍 Choose spaces</button></div>
      <div id="fe-places" class="chips places"></div>
      <div id="fe-maps" class="minimaps"></div>
      <label class="f">Person in charge</label>
      <div class="chips" id="fe-trade"><button type="button" class="chip ${!D.trade ? 'on' : ''}" data-v="">❔ Don't know</button>${TRADES.map(t => `<button type="button" class="chip ${D.trade === t ? 'on' : ''}" data-v="${t}">${funcIcon(t)} ${funcLabel(t)}</button>`).join('')}</div>
      <div id="fe-sugg" class="sugg" hidden></div>
      <label class="f">Category *</label>
      <div class="chips" id="fe-cat">${CATS.map(k => `<button type="button" class="chip prc pr-${k} ${D.cat === k ? 'on' : ''}" data-v="${k}" title="${esc(PRIOS[k].long)}">${PRIOS[k].label}</button>`).join('')}</div>
      <label class="f">Priority <span class="muted small">(optional — Low by default)</span></label>
      <div class="chips" id="fe-prio">${LEVELS.map(k => `<button type="button" class="chip prc pr-${k} ${D.priority === k ? 'on' : ''}" data-v="${k}" title="${esc(PRIOS[k].long)}">${PRIOS[k].label}</button>`).join('')}</div>
      <div id="fe-hzd" class="hzd-box" ${D.cat === 'hzd' ? '' : 'hidden'}>${Hzd.formHTML(D.hzd || {}, isNew ? null : src)}</div>
      <div id="fe-pax" class="pax-box" ${D.cat === 'pax' || D.pax ? '' : 'hidden'}>
        <div class="grid grid-2"><div><label class="f" for="fe-pxn">Passenger name</label><input type="text" id="fe-pxn" value="${esc(D.pax ? D.pax.name : '')}" placeholder="Mr / Mrs …"></div>
        <div><label class="f" for="fe-pxc">Cabin</label><input type="text" id="fe-pxc" value="${esc(D.pax ? D.pax.cabin : '')}" placeholder="e.g. 412"></div></div>
        <label class="f" for="fe-pxl">Language spoken</label><input type="text" id="fe-pxl" list="fe-pxll" value="${esc(D.pax ? D.pax.lang : '')}" placeholder="e.g. German"><datalist id="fe-pxll">${PAX_LANGS.map(l => `<option value="${l}">`).join('')}</datalist>
        <div class="chips" style="margin-top:.4rem">${PAX_LANGS.slice(0, 6).map(l => `<button type="button" class="chip" data-lang="${l}">${l}</button>`).join('')}</div>
      </div>
      <label class="f">Type</label>
      <div class="chips" id="fe-type">${Object.entries(TYPES).map(([k, t]) => `<button type="button" class="chip ${D.type === k ? 'on' : ''}" data-v="${k}">${t.ico} ${t.label}</button>`).join('')}</div>
      <label class="f">Photos</label>
      <div id="fe-photos"></div>
      <label class="f" for="fe-desc">Description</label>
      <div class="with-mic"><textarea id="fe-desc" placeholder="What is wrong, since when, risks…">${esc(D.description)}</textarea></div>
      <label class="f" for="fe-ins">Instructions</label>
      <div class="with-mic"><textarea id="fe-ins" placeholder="For the technician: access, safety, key, contact, parts…">${esc(D.instructions || '')}</textarea></div>
      <div class="ck-box">
        <label class="row"><input type="checkbox" id="fe-ckp" ${D.ckPlaces ? 'checked' : ''}> <b>Checklist: one line per place</b> <span class="small muted">— tick each cabin / space when it is done</span></label>
        <ul class="cklist edit" id="fe-ck"></ul>
        <div class="row"><input type="text" id="fe-ckt" class="grow" placeholder="Add a task to the checklist (e.g. sand, primer, 2 coats of paint)"><button type="button" class="btn sm" id="fe-ckadd">＋ Task</button></div>
      </div>
      <div id="fe-dup" class="dup-warn" hidden></div>
      ${prof !== 'service' ? `<label class="f">Done on board?</label>
      <div class="chips" id="fe-ext"><button type="button" class="chip ${!jobExt(D) ? 'on' : ''}" data-v="">✔ On board</button>${Object.entries(EXT).map(([k, e]) => `<button type="button" class="chip ${jobExt(D) === k ? 'on' : ''}" data-v="${k}">${e.ico} ${e.label}</button>`).join('')}</div>
      <input type="text" id="fe-extn" value="${esc(D.ext ? D.ext.note || '' : '')}" placeholder="Company, port, planned date…" style="margin-top:.4rem" ${jobExt(D) ? '' : 'hidden'}>` : ''}
      ${canHideFromCruise() ? `<label class="row mt nocr"><input type="checkbox" id="fe-nocr" ${D.noCruise ? 'checked' : ''}> <span><b>Not in the cruise report</b> <span class="muted small">(Staff Captain only — the job stays in the app)</span></span></label>` : ''}
      <div class="grid grid-2">
        <div><label class="f" for="fe-rpb">Reported by</label><input type="text" id="fe-rpb" list="fe-rpbl" value="${esc(D.reporter || '')}" placeholder="Who saw the problem? (empty = you)"><datalist id="fe-rpbl">${Store.users().map(u => `<option value="${esc(uName(u))}">${esc(uSub(u))}</option>`).join('')}${REPORTERS.map(r => `<option value="${I18n.tr(r)}">`).join('')}</datalist>
          <div class="chips" id="fe-rpq" style="margin-top:.4rem"><button type="button" class="chip" data-r="${esc(uName(Auth.user))}">🙋 Me</button>${REPORTERS.map(r => `<button type="button" class="chip" data-r="${I18n.tr(r)}">${r}</button>`).join('')}</div>
          <label class="f" for="fe-rep">Report date and time</label><input type="datetime-local" id="fe-rep" value="${localDT(D.reportedAt)}"></div>
        <div><label class="f">Due</label><div class="chips" id="fe-due">${Object.entries(DUES).map(([k, d]) => `<button type="button" class="chip ${D.due === k ? 'on' : ''}" data-v="${k}">${d.label}</button>`).join('')}</div>
          <div class="row" style="margin-top:.4rem"><span class="small muted">Due date</span><input type="date" id="fe-dd" value="${D.dueDate}" style="width:auto"></div></div>
      </div>
      ${canAssign ? `<label class="f">Technician(s)</label><div class="chips" id="fe-tech"></div>` : ''}
      <div class="form-actions"><button type="button" class="btn" id="fe-cancel">Cancel</button><button type="button" class="btn primary" id="fe-save">💾 Save</button></div>
    </form>`;
  ['#fe-title', '#fe-desc', '#fe-ins'].forEach(s => attachMic($(s)));
  const single = (sel, key, after) => $$(sel + ' .chip').forEach(c => c.onclick = () => { D[key] = c.dataset.v; $$(sel + ' .chip').forEach(x => x.classList.toggle('on', x === c)); after && after(); });
  const setDue = () => { if (D.due !== 'custom') { D.dueDate = Store.dueDate(($('#fe-rep').value || todayISO()).slice(0, 10), D.due); $('#fe-dd').value = D.dueDate; } };
  /* typical problems of the chosen trade: one tap fills the title and the category */
  let sugTitle = '';
  const drawSugg = () => {
    const box = $('#fe-sugg'); const L = problemsOf(D.trade);
    box.hidden = !L.length;
    box.innerHTML = L.length ? `<span class="small muted">Typical problems — tap to fill in:</span><div class="chips">${L.map((p, i) => `<button type="button" class="chip sm pr-${p.cat}" data-k="${i}" translate="no"><i class="dot"></i>${esc(p.text)}</button>`).join('')}</div>` : '';
    $$('[data-k]', box).forEach(b => b.onclick = () => {
      const p = L[+b.dataset.k], t = $('#fe-title'), cur = t.value.trim();
      if (cur && cur !== sugTitle) { const d = $('#fe-desc'); if (!d.value.includes(cur)) d.value = cur + (d.value ? '\n' + d.value : ''); }
      t.value = sugTitle = p.text; dupCheck();
      const c = $(`#fe-cat .chip[data-v=${p.cat}]`); if (c && D.cat !== p.cat) c.click();
      $$('[data-k]', box).forEach(x => x.classList.toggle('on', x === b));
    });
  };
  single('#fe-trade', 'trade', () => { D.assignees = D.assignees.filter(x => !D.trade || (Store.user(x) || {}).func === D.trade); drawTech(); drawSugg(); dupCheck(); });
  drawSugg();
  single('#fe-prio', 'priority');
  single('#fe-cat', 'cat', () => { $('#fe-pax').hidden = D.cat !== 'pax' && !paxVal(); $('#fe-hzd').hidden = D.cat !== 'hzd'; });
  Hzd.bind($('#fe-hzd'));
  $('#fe').addEventListener('submit', e => e.preventDefault()); // Enter in a field never reloads the page (no inline handler: CSP)
  single('#fe-type', 'type');
  $$('#fe-rpq .chip').forEach(c => c.onclick = () => { $('#fe-rpb').value = c.dataset.r; });
  single('#fe-due', 'due', setDue);
  $('#fe-rep').onchange = setDue;
  const paxVal = () => { const p = { name: $('#fe-pxn').value.trim(), cabin: $('#fe-pxc').value.trim(), lang: $('#fe-pxl').value.trim() }; return p.name || p.cabin || p.lang ? p : null; };
  $$('[data-lang]').forEach(b => b.onclick = () => { $('#fe-pxl').value = b.dataset.lang; });
  $('#fe-dd').onchange = e => { D.dueDate = e.target.value; D.due = 'custom'; $$('#fe-due .chip').forEach(x => x.classList.remove('on')); };
  const drawTech = () => {
    const box = $('#fe-tech'); if (!box) return;
    const techs = Store.techniciansOf(D.trade || null);
    box.innerHTML = techs.map(u => `<button type="button" class="chip ${D.assignees.includes(u.id) ? 'on' : ''}" data-u="${u.id}">${avatarHTML(u, 'xs')} ${esc(uName(u))}</button>`).join('') || `<span class="muted small">${D.trade ? 'No ' + esc(funcLabel(D.trade)) + ' profile yet.' : 'Choose the person in charge first.'}</span>`;
    $$('[data-u]', box).forEach(b => b.onclick = () => { const u = b.dataset.u; D.assignees = D.assignees.includes(u) ? D.assignees.filter(x => x !== u) : D.assignees.concat(u); b.classList.toggle('on'); });
  };
  const drawPhotos = () => {
    $('#fe-photos').innerHTML = galleryHTML(D.photos, true);
    Blobs.hydrate($('#fe-photos'));
    $$('#fe-photos [data-add]').forEach(b => b.onclick = async () => {
      const ph = await addPhotos(b.dataset.add === 'cam');
      ph.forEach(p => p.by = Auth.user.id);
      D.photos.push(...ph); drawPhotos();
      if (ph.length === 1 && Settings.get('annotPrompt', true) && await confirmBox('Annotate the photo now (arrow, circle, text)?', 'Annotate')) { await annotatePhoto(ph[0]); drawPhotos(); }
    });
    $$('#fe-photos .ph[data-pid]').forEach(d => d.onclick = async () => {
      const p = D.photos.find(x => x.id === d.dataset.pid);
      await handlePhotoAction(p, await photoViewer(p), () => {});
      if (p.deleted && !(src && src.photos.some(x => x.id === p.id))) D.photos = D.photos.filter(x => x.id !== p.id);
      drawPhotos();
    });
  };
  /* already reported? same space, same passenger cabin, or a similar title for the same trade */
  let dups = [];
  const dupCheck = () => {
    const box = $('#fe-dup'); if (!box) return;
    dups = similarJobs({ id: isNew ? null : id, title: $('#fe-title').value, trade: D.trade, loc: D.loc, pax: { cabin: ($('#fe-pxc') || {}).value || '' }, cabins: (D.cabins || []).concat(parseCabinRanges(($('#fe-cabs') || {}).value || '')) });
    box.hidden = !dups.length;
    box.innerHTML = dups.length ? `<b>⚠ Possibly already reported</b><ul>${dups.map(({ j, why }) => `<li><button type="button" class="linkbtn" data-dj="${j.id}">${esc(j.num)} — <span translate="no">${ut(j.title)}</span></button> <span class="small muted">${STATUSES[j.status].label} · ${esc(inChargeText(j))} · ${why.map(w => I18n.tr(w)).join(', ')}</span></li>`).join('')}</ul><span class="small muted">Check before creating a new job: you can add a comment or a photo to the existing one.</span>` : '';
    $$('[data-dj]', box).forEach(b => b.onclick = () => dupPreview(b.dataset.dj));
  };
  const dupLater = debounce(dupCheck, 350);
  const dupPreview = jid => {
    const j = Store.job(jid);
    const body = el(`<div>${listHTML([j])}${j.description ? `<p class="prewrap small" translate="no">${esc(j.description)}</p>` : ''}</div>`);
    Blobs.hydrate(body);
    $$('a.fcard', body).forEach(a => a.onclick = e => e.preventDefault());
    openModal({ title: j.num, body, actions: [{ label: 'Open this job', cls: 'primary', onClick: async () => { if (await confirmBox('Discard the form being filled in?', 'Discard', true)) { App.dirtyForm = false; App.go('#/job/' + j.id); } } }, { label: 'Close' }] });
  };
  let drawPlaces = () => {};
  const drawLoc = async () => {
    dupCheck(); drawPlaces();
    const L = D.loc;
    if (!Pack.available() && !(L && L.deck)) {
      $('#fe-loc').innerHTML = `<input type="text" id="fe-loc-txt" value="${esc(L ? L.zoneName || '' : '')}" placeholder="Place (e.g. cabin 412, laundry, deck 6 port side…)">
        <p class="small muted" style="margin:.3rem 0 0">Ship plan not downloaded yet — <a href="#" id="fe-pack">download it</a>.</p>`;
      $('#fe-loc-txt').oninput = e => { const v = e.target.value.trim(); D.loc = v ? { zoneName: v, deck: null, x: null, y: null } : null; dupLater(); };
      $('#fe-pack').onclick = e => { e.preventDefault(); Pack.askImport(() => drawLoc()); };
      return;
    }
    $('#fe-loc').innerHTML = `<div class="lieu-box"><div class="grow">${L ? `📍 <b>${esc(L.zoneName || '')}</b><br><span class="muted small">${DECK_LABEL(L.deck)}${L.mvz ? ' · MVZ ' + L.mvz : ''}</span>` : '<span class="muted">No location</span>'}</div>
      <button type="button" class="btn sm primary" id="fe-loc-pick">⌖ ${L ? 'Change' : 'Choose on the plan'}</button>${L ? '<button type="button" class="btn sm ghost" id="fe-loc-del" aria-label="Clear">✕</button>' : ''}</div>
      ${L ? `<input type="text" id="fe-loc-prec" value="${esc(L.precision || '')}" placeholder="Details (port side, near the door…)" style="margin-top:.4rem">` : ''}`;
    $('#fe-loc-pick').onclick = () => pickLocation(D.loc).then(l => { if (l) { l.precision = D.loc ? D.loc.precision || '' : ''; D.loc = l; drawLoc(); } });
    const del = $('#fe-loc-del'); if (del) del.onclick = () => { D.loc = null; drawLoc(); };
    const pr = $('#fe-loc-prec'); if (pr) pr.oninput = () => { D.loc.precision = pr.value; };
    drawMaps();
  };
  /* plan extracts: the location and every other place of the job */
  let mapsTok = 0;
  const drawMaps = async () => {
    const t = ++mapsTok;
    const L = await planSnapshots({ loc: D.loc, pax: D.pax, cabins: D.cabins || [], spaces: D.spaces || [] }, { w: 900, h: 300 });
    const box = $('#fe-maps'); if (t !== mapsTok || !box) return;
    box.innerHTML = L.map(s => `<img class="minimap" src="${s.src}" alt="">`).join('');
  };
  drawPhotos(); drawLoc(); drawTech();
  /* several places: other cabins + other spaces, and the checklist (one line per place + free tasks) */
  D.cabins = (D.cabins || []).slice(); D.spaces = (D.spaces || []).slice(); D.checklist = clone(D.checklist || []); D.ckPlaces = !!D.ckPlaces;
  const cabsVal = () => D.cabins.filter(n => n !== cabinOfLoc(D.loc));
  drawPlaces = () => {
    D.cabins = cabsVal();
    const P = jobPlaces(D);
    $('#fe-places').innerHTML = P.length > 1 || D.cabins.length || D.spaces.length ? P.map((p, i) => `<span class="chip sm ${i === 0 && D.loc ? '' : 'on'} ${p.key.startsWith('c:') && Pack.available() && !Zones.cabin(p.key.slice(2)) ? 'late' : ''}">${p.key.startsWith('c:') ? '🚪' : '📍'} <span translate="no">${esc(p.key.startsWith('c:') ? p.key.slice(2) : p.label)}</span>${p.deck ? ' · ' + DECK_LABEL(p.deck) : ''}${i === 0 && D.loc ? '' : ` <button type="button" class="x" data-rm="${esc(p.key)}" aria-label="Remove">✕</button>`}</span>`).join('') + `<span class="small muted">${P.length} ${I18n.tr('place(s)')}</span>` : '';
    $$('#fe-places [data-rm]').forEach(b => b.onclick = () => { const k = b.dataset.rm; if (k.startsWith('c:')) D.cabins = D.cabins.filter(n => n !== k.slice(2)); else D.spaces = D.spaces.filter(z => 'z:' + z.zoneId !== k); drawPlaces(); dupLater(); });
    D.checklist = syncChecklist(D.checklist, P, D.ckPlaces);
    drawCk(); drawMaps();
  };
  const drawCk = () => {
    $('#fe-ck').innerHTML = D.checklist.map(i => `<li class="${i.done ? 'done' : ''}"><span>${i.done ? '☑' : '☐'}</span><span class="grow" ${i.place ? '' : 'translate="no"'}>${esc(ckText(i))}</span>${i.done ? '' : `<button type="button" class="btn sm ghost" data-ckrm="${i.id}" aria-label="Remove">✕</button>`}</li>`).join('');
    $$('#fe-ck [data-ckrm]').forEach(b => b.onclick = () => {
      const it = D.checklist.find(x => x.id === b.dataset.ckrm);
      if (it.place) { if (it.place.startsWith('c:')) D.cabins = D.cabins.filter(n => 'c:' + n !== it.place); else D.spaces = D.spaces.filter(z => 'z:' + z.zoneId !== it.place); }
      D.checklist = D.checklist.filter(x => x !== it); drawPlaces();
    });
  };
  const addCabins = () => {
    const L = parseCabinRanges($('#fe-cabs').value);
    if (!L.length) { toast('Type cabin numbers, e.g. 445 443 or 410-420.', 'err'); return; }
    const bad = Pack.available() ? L.filter(n => !Zones.cabin(n)) : [];
    if (bad.length) toast(I18n.tr('Cabin not found on the plan:') + ' ' + bad.join(', '), 'err', 5000);
    D.cabins = [...new Set(D.cabins.concat(L))];
    $('#fe-cabs').value = ''; drawPlaces(); dupLater();
  };
  $('#fe-cabs-add').onclick = addCabins;
  $('#fe-cabs').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addCabins(); } };
  $('#fe-zones').onclick = async () => {
    const Z = await pickZones(D);
    if (!Z) return;
    Z.forEach(z => { const c = (/^cabin\s+(\d{3})\b/i.exec(z.n) || [])[1]; if (c) { if (!D.cabins.includes(c)) D.cabins.push(c); } else if (!D.spaces.some(x => x.zoneId === z.id) && !(D.loc && D.loc.zoneId === z.id)) D.spaces.push({ zoneId: z.id, deck: z.d, name: z.n }); });
    drawPlaces(); dupLater();
  };
  $('#fe-ckp').onchange = e => { D.ckPlaces = e.target.checked; drawPlaces(); };
  const addTask = () => { const t = $('#fe-ckt').value.trim(); if (!t) return; D.checklist.push({ id: uid('ck'), text: t, place: '', done: false, at: '', by: '' }); $('#fe-ckt').value = ''; drawCk(); };
  $('#fe-ckadd').onclick = addTask;
  $('#fe-ckt').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addTask(); } };
  attachMic($('#fe-ckt'));
  drawPlaces();
  let extK = jobExt(D);
  $$('#fe-ext .chip').forEach(c => c.onclick = () => { extK = c.dataset.v; $$('#fe-ext .chip').forEach(x => x.classList.toggle('on', x === c)); $('#fe-extn').hidden = !extK; });
  ['#fe-title', '#fe-pxc'].forEach(s => $(s).addEventListener('input', () => dupLater()));
  $('#fe-cancel').onclick = async () => {
    if (await confirmBox('Discard this form?', 'Discard', true)) { App.dirtyForm = false; history.length > 1 ? history.back() : App.go('#/home'); }
  };
  $('#fe-save').onclick = async () => {
    if (isNew && dups.length && !(await confirmBox(I18n.tr('Possibly already reported:') + ' ' + dups.map(d => d.j.num).join(', ') + '. ' + I18n.tr('Create a new job anyway?'), 'Create anyway'))) { $('#fe-dup').scrollIntoView({ block: 'center' }); return; }
    D.title = $('#fe-title').value.trim();
    D.description = $('#fe-desc').value.trim();
    D.instructions = $('#fe-ins').value.trim();
    const rep = $('#fe-rep').value;
    if (rep && rep !== localDT(D.reportedAt)) { const t = new Date(rep); if (!isNaN(t)) D.reportedAt = t.toISOString(); }
    D.dueDate = $('#fe-dd').value || Store.dueDate(D.reportedAt, D.due);
    if (!D.title) {
      if (D.description) D.title = D.description.split(/[.\n]/)[0].slice(0, 80);
      else { toast('Give the job a title.', 'err'); $('#fe-title').focus(); return; }
    }
    if (!D.cat) { toast('Choose a category: HZD, PAX or Crew.', 'err'); $('#fe-cat').scrollIntoView({ block: 'center' }); return; }
    let hzd = null, hzdNote = null;
    if (D.cat === 'hzd') {
      const R = Hzd.read($('#fe-hzd'), D.hzd || {});
      hzd = R.h; if (R.note) hzdNote = Hzd.note(R.note);
      if (!hzd.dept) { toast('Choose the department: HOTEL, DECK or ENGINE.', 'err'); $('#fe-hzd').scrollIntoView({ block: 'center' }); return; }
    }
    D.reporter = $('#fe-rpb').value.trim() || (isNew ? uName(Auth.user) : D.reporter || Store.userName(D.createdBy));
    D.pax = paxVal();
    if ($('#fe-cabs').value.trim()) addCabins();
    const cabins = cabsVal();
    if (Pack.available() && cabins.some(n => !Zones.cabin(n)) && !(await confirmBox(I18n.tr('Cabin not found on the plan:') + ' ' + cabins.filter(n => !Zones.cabin(n)).join(', ') + '. ' + I18n.tr('Save anyway?'), 'Save'))) { $('#fe-cabs').focus(); return; }
    if ($('#fe-ckt').value.trim()) addTask();
    D.checklist = syncChecklist(D.checklist, jobPlaces(Object.assign({}, D, { cabins })), D.ckPlaces);
    const fields = { reporter: D.reporter, pax: D.pax, title: D.title, trade: D.trade, assignees: D.assignees, cat: D.cat, priority: D.priority, type: D.type, photos: D.photos, description: D.description, instructions: D.instructions, loc: D.loc, cabins, spaces: D.spaces, checklist: D.checklist, ckPlaces: D.ckPlaces, reportedAt: D.reportedAt, due: D.due, dueDate: D.dueDate };
    if (hzd) fields.hzd = hzd;
    if ($('#fe-nocr') && $('#fe-nocr').checked !== !!D.noCruise) fields.noCruise = $('#fe-nocr').checked;
    if (hzdNote) fields.hzdNotes = ((src && src.hzdNotes) || []).concat(hzdNote);
    if ($('#fe-ext')) {
      const note = $('#fe-extn').value.trim();
      if (extK !== jobExt(D) || (extK && note !== ((D.ext && D.ext.note) || ''))) fields.ext = extK ? { kind: extK, note, date: nowISO(), by: Auth.user.id } : null;
    }
    let j;
    if (isNew) { j = Store.createJob(fields); toast('Job ' + j.num + ' created', 'ok'); }
    else { j = Store.updateJob(id, fields); toast('Job saved', 'ok'); }
    App.dirtyForm = false;
    App.selected = j.id;
    App.go('#/job/' + j.id, true);
  };
};

/* Open jobs that look like the one being written (never the job itself) */
function similarJobs({ id, title, trade, loc, pax, cabins = [] }) {
  const words = s => new Set(norm(s).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !['cabin', 'cabine', 'deck', 'pont', 'with', 'avec', 'dans', 'from', 'pour', 'tres', 'very'].includes(w)));
  const tw = words(title);
  const place = loc && (loc.zoneId ? loc.deck + '|' + loc.zoneId : norm(loc.zoneName || '').trim());
  const cabin = norm(pax && pax.cabin).replace(/\D/g, '');
  const cabs = new Set([...cabins, cabinOfLoc(loc), cabin].filter(Boolean));
  const out = [];
  Store.jobs().forEach(j => {
    if (j.id === id || !Store.isActive(j)) return;
    const why = [];
    const jp = j.loc && (j.loc.zoneId ? j.loc.deck + '|' + j.loc.zoneId : norm(j.loc.zoneName || '').trim());
    if (place && jp && place === jp) why.push('same space');
    const jc = norm(j.pax && j.pax.cabin).replace(/\D/g, '');
    if ((cabin && jc && cabin === jc) || (!why.includes('same space') && jobCabins(j).some(n => cabs.has(n)))) why.push('same cabin');
    if (tw.size) {
      const jw = words(j.title); let common = 0; tw.forEach(w => { if (jw.has(w)) common++; });
      if (common && (common >= 2 || common / Math.min(tw.size, jw.size || 1) >= 0.6) && (!trade || !j.trade || trade === j.trade)) why.push('similar title');
    }
    if (why.length) out.push({ j, why, score: why.length + (why.includes('same space') ? 1 : 0) });
  });
  return out.sort((a, b) => b.score - a.score).slice(0, 4);
}

/* Choose several spaces from the list of the ship's spaces (cabins and others) */
function pickZones(D) {
  if (!Pack.available()) { Pack.askImport(() => {}); return Promise.resolve(null); }
  return new Promise(res => {
    const sel = new Set();
    const have = new Set(jobPlaces(D).map(p => p.key));
    const decks = Pack.decks().slice().reverse();
    const types = [...new Set(Zones.all().map(z => z.t))].sort();
    const body = el(`<div><div class="filters"><input type="search" id="pz-q" class="grow" placeholder="Search a space (e.g. 4, laundry, galley…)">
      <select id="pz-d"><option value="">All decks</option>${decks.map(d => `<option value="${d}" ${App.planDeck === d ? 'selected' : ''}>${DECK_LABEL(d)}</option>`).join('')}</select>
      <select id="pz-t"><option value="">All types</option>${types.map(t => `<option value="${t}" ${t === 'accommodation' ? 'selected' : ''}>${esc(Zones.typeLabel(t))}</option>`).join('')}</select></div>
      <div class="row small"><b id="pz-n"></b><span class="spacer"></span><button type="button" class="btn sm" id="pz-all">Tick all shown</button><button type="button" class="btn sm ghost" id="pz-none">Clear</button></div>
      <div class="pz-list" id="pz-l"></div></div>`);
    let shown = [];
    const draw = () => {
      const q = norm($('#pz-q', body).value).trim(), d = $('#pz-d', body).value, t = $('#pz-t', body).value;
      shown = Zones.all().filter(z => (!d || z.d === d) && (!t || z.t === t) && (!q || norm(z.n + ' ' + z.id).includes(q)))
        .sort((a, b) => DECK_ORDER.indexOf(a.d) - DECK_ORDER.indexOf(b.d) || a.n.localeCompare(b.n, undefined, { numeric: true })).slice(0, 300);
      $('#pz-l', body).innerHTML = shown.map(z => { const k = zkey(z); return `<label class="pz-o ${have.has(k) ? 'muted' : ''}"><input type="checkbox" value="${esc(z.key)}" ${sel.has(z.key) || have.has(k) ? 'checked' : ''} ${have.has(k) ? 'disabled' : ''}><span translate="no">${esc(z.n)}</span><span class="small muted">${DECK_LABEL(z.d)}</span></label>`; }).join('') || '<p class="muted small">No space found</p>';
      $$('#pz-l input:not([disabled])', body).forEach(i => i.onchange = () => { i.checked ? sel.add(i.value) : sel.delete(i.value); count(); });
      count();
    };
    const zkey = z => { const c = (/^cabin\s+(\d{3})\b/i.exec(z.n) || [])[1]; return c ? 'c:' + c : 'z:' + z.id; };
    const count = () => { $('#pz-n', body).textContent = I18n.tr(sel.size + ' space(s) selected'); };
    $('#pz-q', body).oninput = debounce(draw, 150);
    $('#pz-d', body).onchange = draw; $('#pz-t', body).onchange = draw;
    $('#pz-all', body).onclick = () => { shown.forEach(z => { if (!have.has(zkey(z))) sel.add(z.key); }); draw(); };
    $('#pz-none', body).onclick = () => { sel.clear(); draw(); };
    let ok = false;
    openModal({ title: 'Choose spaces', body, cls: 'wide', onClose: () => { if (!ok) res(null); }, actions: [{ label: 'Cancel' }, { label: '✔ Add', cls: 'primary', onClick: () => { ok = true; res([...sel].map(k => Zones.find(k)).filter(Boolean)); } }] });
    draw();
  });
}

/* Choose a location on the plan (dialog) */
function pickLocation(current) {
  if (!Pack.available()) { Pack.askImport(() => {}); return Promise.resolve(null); }
  return new Promise(res => {
    let sel = current ? clone(current) : null;
    const box = el('<div></div>');
    let pv, ok = false;
    openModal({ title: 'Locate on the plan', body: box, cls: 'wide', onClose: () => { pv && pv.destroy(); if (!ok) res(null); }, actions: [{ label: 'Cancel' }, { label: '✔ OK', cls: 'primary', onClick: () => { if (!sel) { toast('Tap the plan to place the point.', 'err'); return false; } ok = true; res(sel); } }] });
    pv = new PlanView(box, { mode: 'pick', deck: (current && current.deck) || App.planDeck || 'DK04', selection: sel, onPick: s => { sel = s; App.planDeck = s.deck; } });
  });
}
