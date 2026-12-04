/* Modèle de données et opérations sur les fiches */
'use strict';

const APP_VERSION = '1.6.0';
const DATA_FORMAT = 1;

const TYPES = {
  probleme: { label: 'Problème', ico: '⚠' },
  defaut: { label: 'Défaut', ico: '✖' },
  amelioration: { label: 'Amélioration / idée', ico: '💡' },
  modification: { label: 'Modification', ico: '🔧' },
  controle: { label: 'Contrôle périodique', ico: '↻' }
};
const PRIOS = {
  1: { label: 'Critique', short: 'P1' },
  2: { label: 'Haute', short: 'P2' },
  3: { label: 'Normale', short: 'P3' },
  4: { label: 'Basse', short: 'P4' }
};
const STATUTS = {
  ouvert: { label: 'Ouvert' },
  encours: { label: 'En cours' },
  attente: { label: 'En attente' },
  piece: { label: 'Attente pièce' },
  resolu: { label: 'Résolu – à vérifier' },
  cloture: { label: 'Clôturé' }
};
/* statuts proposés pour une fiche active (dans l'ordre) */
const STATUT_STEPS = ['ouvert', 'encours', 'attente', 'piece', 'resolu'];
const ROLES = [
  ['staff_captain', 'Second Capitaine'],
  ['first_officer', 'First Officer'],
  ['safety_officer', 'Safety Officer'],
  ['security_officer', 'Security Officer'],
  ['env_officer', 'Environmental Officer'],
  ['chief_engineer', 'Chef mécanicien'],
  ['carpenter', 'Carpenter'],
  ['plumber', 'Plombier'],
  ['electrician', 'Électricien'],
  ['eto', 'Électronicien (ETO)'],
  ['it', 'IT Officer'],
  ['reefer', 'Reeferman'],
  ['hotel_manager', 'Hotel Manager'],
  ['bosun', 'Bosco']
];
const REF_TYPES = ['Rapport d\'incident', 'Non-conformité ISM', 'Near-miss', 'Ordre de travail (GMAO)', 'Demande d\'achat', 'Rapport d\'audit / inspection', 'Rapport Sentinel', 'Autre'];
const DOC_CATS = ['Procédure', 'Rapport', 'Certificat', 'Plan / schéma', 'Devis / facture', 'Photo', 'Manuel', 'Autre'];
const DECK_ORDER = ['DKDB', 'DK01', 'DK02', 'DK03', 'DK04', 'DK05', 'DK06', 'DK07', 'DK08', 'DK09', 'DK10'];
const DECK_LABEL = d => !d ? '' : d === 'DKDB' ? 'Pont 00' : /^DK\d+$/.test(d) ? 'Pont ' + d.slice(2) : d;
const COLLECTIONS = ['fiches', 'documents', 'contacts', 'releves', 'blobIndex', 'shared'];

function emptyData() {
  const d = { format: DATA_FORMAT, rev: 0, updatedAt: nowISO() };
  COLLECTIONS.forEach(c => d[c] = {});
  const t = '2000-01-01T00:00:00.000Z'; // valeurs par défaut : toujours plus anciennes qu'une saisie réelle
  ROLES.forEach(([k, label]) => { d.contacts[k] = { id: k, role: k, fonction: label, nom: '', email: '', tel: '', builtin: true, updatedAt: t }; });
  d.shared.main = { id: 'main', delais: { 1: 1, 2: 7, 3: 30, 4: 90 }, updatedAt: t };
  return d;
}

const Store = {
  data: null,
  listeners: new Set(),
  dirty: false,

  async load() {
    let d = await DB.get('data');
    if (!d) d = emptyData();
    COLLECTIONS.forEach(c => { if (!d[c]) d[c] = {}; });
    if (!d.shared.main) d.shared.main = emptyData().shared.main;
    ROLES.forEach(([k, label]) => { if (!d.contacts[k]) d.contacts[k] = { id: k, role: k, fonction: label, nom: '', email: '', tel: '', builtin: true, updatedAt: '2000-01-01T00:00:00.000Z' }; });
    this.data = d;
    this.dirty = !!(await DB.get('dirty'));
  },
  async replace(d) { this.data = d; await DB.set('data', d); this.emit(); },
  save() {
    this.data.updatedAt = nowISO();
    this.dirty = true;
    DB.set('data', this.data);
    DB.set('dirty', true);
    this.emit();
    if (window.Sync) Sync.schedule();
  },
  /* Retire toutes les fiches, contacts et pièces jointes de cet appareil (changement de compte).
     Le fichier navire est conservé. */
  async wipeLocal() {
    this.data = emptyData();
    await DB.set('data', this.data);
    await DB.del('base');
    await DB.set('dirty', false);
    this.dirty = false;
    for (const k of await DB.blobKeys()) await DB.delBlob(k);
    Blobs.urls.forEach(u => URL.revokeObjectURL(u)); Blobs.urls.clear();
    ['lcc.folders', 'lcc.dataFile', 'lcc.notified'].forEach(k => localStorage.removeItem(k));
    ['lastSync', 'lastRev', 'packDriveId', 'userName'].forEach(k => Settings.set(k, null));
    this.emit();
  },
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  emit() { this.listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); },

  author() { return Settings.get('userName') || 'Second Capitaine'; },
  delais() { return this.data.shared.main.delais || { 1: 1, 2: 7, 3: 30, 4: 90 }; },

  /* ---------- Fiches ---------- */
  fiches({ deleted = false } = {}) {
    return Object.values(this.data.fiches).filter(f => !!f.deleted === deleted);
  },
  fiche(id) { return this.data.fiches[id]; },
  nextNum() {
    const yy = String(new Date().getFullYear()).slice(2);
    let max = 0;
    Object.values(this.data.fiches).forEach(f => {
      const m = /^F(\d\d)-(\d+)$/.exec(f.num || '');
      if (m && m[1] === yy) max = Math.max(max, +m[2]);
    });
    return 'F' + yy + '-' + String(max + 1).padStart(3, '0');
  },
  journalEntry(type, texte, extra = {}) {
    return Object.assign({ id: uid('j'), date: nowISO(), auteur: this.author(), type, texte }, extra);
  },
  createFiche(obj, { silent = false, journalText } = {}) {
    const t = nowISO();
    const f = Object.assign({
      id: uid('f'), num: this.nextNum(), type: 'probleme', titre: '', description: '', priorite: 3, statut: 'ouvert',
      echeance: addDays(todayISO(), this.delais()[3]), rappels: [], responsable: '', interlocuteurs: [],
      lieu: null, photos: [], docs: [], refs: [], liees: [], consignes: '', recurrence: null, serieId: null,
      journal: [], cloture: null, deleted: false, createdAt: t, createdBy: this.author()
    }, obj);
    f.updatedAt = t;
    f.journal = [this.journalEntry('creation', journalText || 'Fiche créée')].concat(f.journal || []);
    this.data.fiches[f.id] = f;
    if (!silent) this.save();
    return f;
  },
  updateFiche(id, patch, { log = true } = {}) {
    const f = this.fiche(id); if (!f) return;
    const labels = { titre: 'titre', description: 'description', priorite: 'priorité', echeance: 'échéance', responsable: 'responsable', interlocuteurs: 'interlocuteurs', lieu: 'localisation', consignes: 'consignes', type: 'type', recurrence: 'récurrence', refs: 'références', docs: 'documents', liees: 'fiches liées', rappels: 'rappels', photos: 'photos' };
    const changed = [];
    Object.keys(patch).forEach(k => {
      if (JSON.stringify(f[k]) !== JSON.stringify(patch[k])) {
        if (labels[k]) {
          if (k === 'echeance') changed.push('échéance ' + fmtDate(f.echeance) + ' → ' + fmtDate(patch[k]));
          else if (k === 'priorite') changed.push('priorité P' + f.priorite + ' → P' + patch[k]);
          else if (k === 'responsable') changed.push('responsable → ' + this.contactLabel(patch[k]));
          else changed.push(labels[k]);
        }
        f[k] = patch[k];
      }
    });
    if (!changed.length && !Object.keys(patch).length) return f;
    f.updatedAt = nowISO();
    if (log && changed.length) f.journal.push(this.journalEntry('modif', 'Modifié : ' + changed.join(', ')));
    this.save();
    return f;
  },
  setStatut(id, statut, commentaire = '') {
    const f = this.fiche(id); if (!f || f.statut === statut) return;
    const old = f.statut;
    f.statut = statut;
    f.updatedAt = nowISO();
    f.journal.push(this.journalEntry('statut', STATUTS[old].label + ' → ' + STATUTS[statut].label + (commentaire ? '\n' + commentaire : '')));
    this.save();
  },
  /* ---------- Attente pièce : désignation, fournisseur, n° de commande, arrivée prévue ---------- */
  pieceText(p) {
    if (!p) return '';
    return [p.designation, p.fournisseur ? 'fournisseur ' + p.fournisseur : '', p.commande ? 'cde ' + p.commande : '', p.eta ? 'arrivée prévue le ' + fmtDate(p.eta) : ''].filter(Boolean).join(' — ');
  },
  setPiece(id, piece) {
    const f = this.fiche(id); if (!f) return;
    const p = { designation: (piece.designation || '').trim(), fournisseur: (piece.fournisseur || '').trim(), commande: (piece.commande || '').trim(), eta: piece.eta || '', notes: (piece.notes || '').trim(), depuis: (f.piece && !f.piece.recue && f.piece.depuis) || todayISO(), recue: null };
    const first = f.statut !== 'piece';
    const old = f.statut;
    f.piece = p;
    f.statut = 'piece';
    // rappel automatique le jour de l'arrivée prévue (remplace le précédent s'il n'a pas été vu)
    f.rappels = (f.rappels || []).filter(r => !(r.piece && !r.fait));
    if (p.eta) { const d = parseDate(p.eta); d.setHours(9, 0, 0, 0); f.rappels.push({ id: uid('r'), date: d.toISOString(), fait: false, label: 'Arrivée prévue de la pièce' + (p.designation ? ' : ' + p.designation : ''), piece: true }); }
    f.updatedAt = nowISO();
    f.journal.push(this.journalEntry('statut', (first ? STATUTS[old].label + ' → Attente pièce\n' : 'Commande de pièce mise à jour\n') + this.pieceText(p) + (p.notes ? '\n' + p.notes : '')));
    this.save();
  },
  pieceRecue(id, commentaire = '') {
    const f = this.fiche(id); if (!f || !f.piece) return;
    f.piece = Object.assign({}, f.piece, { recue: todayISO() });
    (f.rappels || []).forEach(r => { if (r.piece) r.fait = true; });
    const old = f.statut;
    if (f.statut === 'piece') f.statut = 'encours';
    f.updatedAt = nowISO();
    f.journal.push(this.journalEntry('statut', 'Pièce reçue' + (f.piece.designation ? ' : ' + f.piece.designation : '') + (old !== f.statut ? '\n' + STATUTS[old].label + ' → ' + STATUTS[f.statut].label : '') + (commentaire ? '\n' + commentaire : '')));
    this.save();
  },
  isPieceLate(f) { return this.isActive(f) && f.statut === 'piece' && !!f.piece && !!f.piece.eta && f.piece.eta < todayISO(); },

  addComment(id, texte, photoBlobId = null) {
    const f = this.fiche(id); if (!f) return;
    f.journal.push(this.journalEntry('commentaire', texte, photoBlobId ? { photo: photoBlobId } : {}));
    f.updatedAt = nowISO();
    this.save();
  },
  closeFiche(id, rapport) {
    const f = this.fiche(id); if (!f) return null;
    f.cloture = Object.assign({ date: nowISO(), par: this.author() }, rapport);
    const old = f.statut;
    f.statut = 'cloture';
    f.updatedAt = nowISO();
    f.rappels.forEach(r => r.fait = true);
    f.journal.push(this.journalEntry('cloture', 'Clôturée (' + STATUTS[old].label + ' → Clôturé)\n' + (rapport.actions || '') + (rapport.resultat ? '\nRésultat : ' + rapport.resultat : ''), rapport.photo ? { photo: rapport.photo } : {}));
    let next = null;
    if (f.recurrence && f.recurrence.every) next = this.createNextOccurrence(f, true);
    this.save();
    return next;
  },
  createNextOccurrence(f, silent) {
    const r = f.recurrence;
    let due = addInterval(f.echeance || todayISO(), r.every, r.unit);
    while (due < todayISO()) due = addInterval(due, r.every, r.unit);
    const serieId = f.serieId || f.id;
    if (!f.serieId) f.serieId = serieId;
    const n = this.createFiche({
      type: f.type, titre: f.titre, description: f.description, priorite: f.priorite, echeance: due,
      responsable: f.responsable, interlocuteurs: clone(f.interlocuteurs), lieu: clone(f.lieu), consignes: f.consignes,
      refs: clone(f.refs), docs: clone(f.docs), recurrence: clone(r), serieId,
      rappels: this.defaultRappels(due)
    }, { silent: true, journalText: 'Créée automatiquement (récurrence, suite de ' + f.num + ')' });
    f.journal.push(this.journalEntry('modif', 'Prochaine occurrence créée : ' + n.num + ' pour le ' + fmtDate(due)));
    if (!silent) this.save();
    return n;
  },
  defaultRappels(echeance) {
    if (!echeance || Settings.get('autoRappel', true) === false) return [];
    const d = parseDate(echeance); d.setDate(d.getDate() - 1); d.setHours(8, 0, 0, 0);
    if (d < new Date()) return [];
    return [{ id: uid('r'), date: d.toISOString(), fait: false, label: 'La veille de l\'échéance' }];
  },
  reopen(id, motif) {
    const f = this.fiche(id); if (!f) return;
    f.statut = 'ouvert';
    f.updatedAt = nowISO();
    f.journal.push(this.journalEntry('statut', 'Réouverte' + (motif ? ' : ' + motif : '')));
    this.save();
  },
  softDelete(id, del = true) {
    const f = this.fiche(id); if (!f) return;
    f.deleted = del; f.updatedAt = nowISO();
    f.journal.push(this.journalEntry('modif', del ? 'Mise à la corbeille' : 'Restaurée depuis la corbeille'));
    this.save();
  },

  /* ---------- État calculé ---------- */
  isActive(f) { return f.statut !== 'cloture' && !f.deleted; },
  isLate(f) { return this.isActive(f) && f.statut !== 'resolu' && f.echeance && f.echeance < todayISO(); },
  daysLeft(f) { return f.echeance ? daysBetween(todayISO(), f.echeance) : null; },
  isSoon(f, n = 7) { const d = this.daysLeft(f); return this.isActive(f) && f.statut !== 'resolu' && d != null && d >= 0 && d <= n; },

  /* ---------- Contacts ---------- */
  contacts() {
    return Object.values(this.data.contacts).filter(c => !c.deleted).sort((a, b) => {
      const ia = ROLES.findIndex(r => r[0] === a.role), ib = ROLES.findIndex(r => r[0] === b.role);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || (a.fonction || '').localeCompare(b.fonction || '');
    });
  },
  contact(id) { return this.data.contacts[id]; },
  contactLabel(id) {
    const c = this.data.contacts[id];
    if (!c) return id ? id : '—';
    return c.fonction + (c.nom ? ' (' + c.nom + ')' : '');
  },
  contactShort(id) { const c = this.data.contacts[id]; return c ? c.fonction : (id || '—'); },
  saveContact(c) { c.updatedAt = nowISO(); this.data.contacts[c.id] = c; this.save(); },

  /* ---------- Documents ---------- */
  documents() { return Object.values(this.data.documents).filter(d => !d.deleted).sort((a, b) => (b.date || '').localeCompare(a.date || '')); },
  async importDocument(file, extra = {}) {
    const blobId = await Blobs.add(file, file.name);
    const d = Object.assign({ id: uid('d'), nom: file.name, mime: file.type || 'application/octet-stream', taille: file.size, blobId, categorie: guessCat(file), notes: '', date: nowISO(), liens: [], auteur: this.author(), updatedAt: nowISO() }, extra);
    this.data.documents[d.id] = d;
    return d;
  },
  linkDoc(docId, ficheId, on = true) {
    const d = this.data.documents[docId], f = this.fiche(ficheId);
    if (!d || !f) return;
    const has = d.liens.includes(ficheId);
    if (on && !has) d.liens.push(ficheId);
    if (!on && has) d.liens = d.liens.filter(x => x !== ficheId);
    if (on && !f.docs.includes(docId)) { f.docs.push(docId); f.journal.push(this.journalEntry('modif', 'Document lié : ' + d.nom)); }
    if (!on && f.docs.includes(docId)) { f.docs = f.docs.filter(x => x !== docId); f.journal.push(this.journalEntry('modif', 'Document retiré : ' + d.nom)); }
    d.updatedAt = f.updatedAt = nowISO();
  }
};

function guessCat(file) {
  const t = (file.type || '') + ' ' + (file.name || '').toLowerCase();
  if (/image\//.test(t)) return 'Photo';
  if (/certif/.test(t)) return 'Certificat';
  if (/proc/.test(t)) return 'Procédure';
  if (/rapport|report/.test(t)) return 'Rapport';
  if (/devis|facture|invoice|quote/.test(t)) return 'Devis / facture';
  if (/plan|dwg|schema/.test(t)) return 'Plan / schéma';
  return 'Autre';
}

/* ---------- Fichiers (photos, documents) ---------- */
const Blobs = {
  urls: new Map(),
  pending: new Map(),
  async add(blob, name) {
    const id = uid('b');
    await DB.putBlob(id, blob);
    Store.data.blobIndex[id] = { id, name: name || id, mime: blob.type || 'application/octet-stream', size: blob.size, driveId: null, updatedAt: nowISO() };
    return id;
  },
  async get(id) {
    let b = await DB.getBlob(id);
    if (b) return b;
    const meta = Store.data.blobIndex[id];
    if (meta && meta.driveId && navigator.onLine && window.Drive && Drive.hasToken()) {
      if (!this.pending.has(id)) {
        this.pending.set(id, Drive.downloadBlob(meta.driveId).then(async blob => { await DB.putBlob(id, blob); return blob; }).finally(() => this.pending.delete(id)));
      }
      try { return await this.pending.get(id); } catch (e) { console.warn(e); }
    }
    return null;
  },
  async url(id) {
    if (!id) return null;
    if (this.urls.has(id)) return this.urls.get(id);
    const b = await this.get(id);
    if (!b) return null;
    const u = URL.createObjectURL(b);
    this.urls.set(id, u);
    return u;
  },
  /* Remplit les <img data-blob="id"> d'un bloc */
  hydrate(root = document) {
    $$('img[data-blob]', root).forEach(async img => {
      const id = img.dataset.blob;
      if (img.dataset.done === id) return;
      img.dataset.done = id;
      const u = await this.url(id);
      if (u) img.src = u;
      else { img.alt = 'Photo non disponible hors ligne'; img.classList.add('missing'); }
    });
  }
};

/* ---------- Rappels ---------- */
const Reminders = {
  seenKey: 'lcc.notified',
  seen() { try { return new Set(JSON.parse(localStorage.getItem(this.seenKey) || '[]')); } catch (e) { return new Set(); } },
  due() {
    const now = new Date().toISOString();
    const out = [];
    Store.fiches().forEach(f => {
      if (!Store.isActive(f)) return;
      (f.rappels || []).forEach(r => { if (!r.fait && r.date <= now) out.push({ f, r }); });
    });
    return out.sort((a, b) => a.r.date.localeCompare(b.r.date));
  },
  async check() {
    const seen = this.seen();
    const due = this.due().filter(x => !seen.has(x.r.id));
    if (!due.length) return;
    for (const { f, r } of due) {
      seen.add(r.id);
      const body = (r.label ? r.label + ' — ' : '') + 'Échéance ' + fmtDate(f.echeance) + (f.lieu ? ' — ' + f.lieu.zoneName : '');
      await this.notify('⏰ ' + f.num + ' ' + f.titre, body, f.id);
    }
    localStorage.setItem(this.seenKey, JSON.stringify(Array.from(seen).slice(-500)));
    if (window.App) App.refreshBadges();
  },
  async notify(title, body, ficheId) {
    toast(title, '', 6000);
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      const opts = { body, tag: ficheId, icon: 'img/icon-192.png', badge: 'img/icon-96.png', data: { url: '#/fiche/' + ficheId } };
      if (reg) reg.showNotification(title, opts); else new Notification(title, opts);
    } catch (e) { console.warn(e); }
  },
  markDone(ficheId, rappelId) {
    const f = Store.fiche(ficheId); if (!f) return;
    const r = f.rappels.find(x => x.id === rappelId); if (!r) return;
    r.fait = true; f.updatedAt = nowISO();
    f.journal.push(Store.journalEntry('rappel', 'Rappel traité : ' + (r.label || fmtDateTime(r.date))));
    Store.save();
  },
  start() { this.check(); setInterval(() => this.check(), 60000); }
};
