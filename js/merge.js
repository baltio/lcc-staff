/* Fusion à trois versions (base / locale / distante), fiche par fiche puis champ par champ.
   Conflit réel (même champ modifié différemment des deux côtés) : la fiche modifiée le plus récemment l'emporte.
   Les listes d'éléments avec identifiant (journal, photos, rappels...) sont fusionnées élément par élément :
   rien n'est perdu. */
'use strict';

const Merge = {
  eq(a, b) { return JSON.stringify(a) === JSON.stringify(b); },
  isIdArray(v) { return Array.isArray(v) && v.length > 0 && v.every(x => x && typeof x === 'object' && 'id' in x); },
  isPrimArray(v) { return Array.isArray(v) && v.every(x => x === null || typeof x !== 'object'); },

  data(base, local, remote) {
    base = base || {}; local = local || {}; remote = remote || {};
    const out = { format: Math.max(local.format || 1, remote.format || 1), rev: Math.max(local.rev || 0, remote.rev || 0) };
    COLLECTIONS.forEach(c => { out[c] = this.collection(base[c] || {}, local[c] || {}, remote[c] || {}); });
    out.updatedAt = [local.updatedAt, remote.updatedAt].filter(Boolean).sort().pop() || nowISO();
    return out;
  },
  collection(b, l, r) {
    const out = {};
    new Set([...Object.keys(l), ...Object.keys(r)]).forEach(k => {
      out[k] = this.record(b[k], l[k], r[k]);
    });
    return out;
  },
  record(b, l, r) {
    if (!l) return clone(r);
    if (!r) return clone(l);
    if (this.eq(l, r)) return clone(l);
    const lNewer = (l.updatedAt || '') >= (r.updatedAt || '');
    const out = {};
    new Set([...Object.keys(l), ...Object.keys(r)]).forEach(k => {
      out[k] = this.field(b ? b[k] : undefined, l[k], r[k], lNewer);
    });
    out.updatedAt = [l.updatedAt, r.updatedAt].filter(Boolean).sort().pop();
    return out;
  },
  field(bv, lv, rv, lNewer) {
    if (this.eq(lv, rv)) return clone(lv);
    if (lv === undefined) return clone(rv);
    if (rv === undefined) return clone(lv);
    if ((this.isIdArray(lv) || this.isIdArray(rv)) && Array.isArray(lv) && Array.isArray(rv)) return this.idArray(bv || [], lv, rv, lNewer);
    if (Array.isArray(lv) && Array.isArray(rv) && this.isPrimArray(lv) && this.isPrimArray(rv)) return this.setArray(bv || [], lv, rv);
    if (this.eq(lv, bv)) return clone(rv);
    if (this.eq(rv, bv)) return clone(lv);
    return clone(lNewer ? lv : rv);
  },
  idArray(b, l, r, lNewer) {
    const bm = new Map((Array.isArray(b) ? b : []).map(x => [x.id, x]));
    const lm = new Map(l.map(x => [x.id, x]));
    const rm = new Map(r.map(x => [x.id, x]));
    const ids = [];
    l.forEach(x => ids.push(x.id));
    r.forEach(x => { if (!lm.has(x.id)) ids.push(x.id); });
    const out = [];
    ids.forEach(id => {
      const li = lm.get(id), ri = rm.get(id), bi = bm.get(id);
      // supprimé d'un côté et inchangé de l'autre : supprimé
      if (!li && bi && this.eq(ri, bi)) return;
      if (!ri && bi && this.eq(li, bi)) return;
      if (!li) { out.push(clone(ri)); return; }
      if (!ri) { out.push(clone(li)); return; }
      const o = {};
      new Set([...Object.keys(li), ...Object.keys(ri)]).forEach(k => { o[k] = this.field(bi ? bi[k] : undefined, li[k], ri[k], lNewer); });
      out.push(o);
    });
    // le journal reste trié par date
    if (out.length && out.every(x => x.date && x.type)) out.sort((a, c) => a.date.localeCompare(c.date));
    return out;
  },
  setArray(b, l, r) {
    const removed = new Set(b.filter(x => !l.includes(x) || !r.includes(x)));
    const out = [];
    [...l, ...r].forEach(x => { if (!out.includes(x) && !(removed.has(x) && b.includes(x))) out.push(x); });
    return out;
  }
};
