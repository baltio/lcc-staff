/* Construction des documents : fiche / consignes, rapport hebdomadaire, relève d'équipage */
'use strict';

const Reports = {
  statusLine(f) {
    const late = Store.isLate(f), d = Store.daysLeft(f);
    return STATUTS[f.statut].label + (f.statut !== 'cloture' && f.echeance ? (late ? ` — EN RETARD de ${-d} j` : d === 0 ? ' — échéance aujourd\'hui' : ` — J-${d}`) : '');
  },
  rowsFor(f) {
    return [
      ['N°', f.num],
      ['Type', TYPES[f.type]?.label || f.type],
      ['Priorité', 'P' + f.priorite + ' — ' + PRIOS[f.priorite].label],
      ['Statut', this.statusLine(f)],
      ['Échéance', fmtDate(f.echeance)],
      ['Responsable', Store.contactLabel(f.responsable)],
      ['Interlocuteurs', (f.interlocuteurs || []).map(id => Store.contactLabel(id)).join(', ') || '—'],
      ['Localisation', lieuText(f.lieu) || '—'],
      ...(f.piece && (f.statut === 'piece' || f.piece.recue) ? [['Pièce' + (f.piece.recue ? ' (reçue le ' + fmtDate(f.piece.recue) + ')' : ' attendue'), Store.pieceText(f.piece) + (Store.isPieceLate(f) ? ' — EN RETARD' : '') + (f.piece.notes ? ' — ' + f.piece.notes : '')]] : []),
      ['Créée le', fmtDateTime(f.createdAt) + ' par ' + (f.createdBy || '')],
      ...(f.recurrence ? [['Récurrence', 'Tous les ' + f.recurrence.every + ' ' + ({ j: 'jour(s)', s: 'semaine(s)', m: 'mois', a: 'an(s)' })[f.recurrence.unit]]] : [])
    ];
  },
  async ficheDoc(f, opts = {}) {
    const o = Object.assign({ photos: true, plan: true, journal: true, consignesFirst: false }, opts);
    const blocks = [];
    const title = (o.consignesFirst ? 'Consignes — ' : 'Fiche ') + f.num + ' — ' + f.titre;
    blocks.push({ t: 'title', text: title, sub: TYPES[f.type]?.label + ' · P' + f.priorite + ' ' + PRIOS[f.priorite].label + ' · ' + this.statusLine(f) });
    if (o.consignesFirst && f.consignes) { blocks.push({ t: 'h', text: 'Consignes à appliquer' }); blocks.push({ t: 'p', text: f.consignes, bold: true }); }
    blocks.push({ t: 'kv', rows: this.rowsFor(f) });
    if (f.description) { blocks.push({ t: 'h', text: 'Description' }); blocks.push({ t: 'p', text: f.description }); }
    if (!o.consignesFirst && f.consignes) { blocks.push({ t: 'h', text: 'Consignes à transmettre' }); blocks.push({ t: 'p', text: f.consignes }); }
    if (o.plan && f.lieu && f.lieu.x != null) {
      const src = await planSnapshot(f.lieu);
      if (src) { blocks.push({ t: 'h', text: 'Localisation sur le plan' }); blocks.push({ t: 'imgs', width: 98, items: [{ src, w: 900, h: 380, caption: lieuText(f.lieu) }] }); }
    }
    const photos = (f.photos || []).filter(p => !p.deleted);
    if (o.photos && photos.length) {
      const items = [];
      for (const p of photos) { const i = await Exporter.imgFromBlob(p.annotated || p.blob); if (i) items.push(Object.assign(i, { caption: p.legende || fmtDateTime(p.date) })); }
      if (items.length) { blocks.push({ t: 'h', text: 'Photos' }); blocks.push({ t: 'imgs', width: 48, items }); }
    }
    if ((f.refs || []).length) { blocks.push({ t: 'h', text: 'Documents de référence' }); blocks.push({ t: 'table', head: ['Type', 'N° / référence', 'Lien'], rows: f.refs.map(r => [r.type, r.numero || '', r.lien || '']) }); }
    const docs = (f.docs || []).map(id => Store.data.documents[id]).filter(d => d && !d.deleted);
    if (docs.length) { blocks.push({ t: 'h', text: 'Pièces jointes (dans LCC Staff)' }); blocks.push({ t: 'list', items: docs.map(d => d.nom + ' (' + d.categorie + ')') }); }
    const liees = (f.liees || []).map(id => Store.fiche(id)).filter(Boolean);
    if (liees.length) { blocks.push({ t: 'h', text: 'Fiches liées' }); blocks.push({ t: 'list', items: liees.map(l => l.num + ' — ' + l.titre + ' (' + STATUTS[l.statut].label + ')') }); }
    if (f.cloture) {
      blocks.push({ t: 'h', text: 'Rapport de clôture' });
      blocks.push({ t: 'kv', rows: [['Clôturée le', fmtDateTime(f.cloture.date)], ['Par', f.cloture.par || ''], ['Réalisé par', f.cloture.realisePar || '—'], ['Actions réalisées', f.cloture.actions || '—'], ['Résultat', f.cloture.resultat || '—'], ['Suivi à prévoir', f.cloture.suivi || '—']] });
      if (f.cloture.photo) { const i = await Exporter.imgFromBlob(f.cloture.photo); if (i) blocks.push({ t: 'imgs', width: 48, items: [Object.assign(i, { caption: 'Après intervention' })] }); }
    }
    if (o.journal && f.journal.length) {
      blocks.push({ t: 'h', text: 'Historique' });
      blocks.push({ t: 'table', head: ['Date', 'Auteur', 'Événement'], rows: f.journal.map(j => [fmtDateTime(j.date), j.auteur || '', j.texte]) });
    }
    return { title, subtitle: o.consignesFirst ? 'Consignes' : 'Fiche de suivi', filename: f.num + '_' + f.titre, blocks };
  },

  ficheRow(f) {
    const d = Store.daysLeft(f);
    return [f.num, 'P' + f.priorite, f.titre, f.lieu ? (f.lieu.zoneName || '') + ' ' + DECK_LABEL(f.lieu.deck) : '—', Store.contactShort(f.responsable), fmtDate(f.echeance) + (Store.isLate(f) ? ` (retard ${-d} j)` : ''), STATUTS[f.statut].label];
  },
  /* Tableau des pièces attendues (rapports, relève, export de liste) */
  pieceHead: ['N°', 'Fiche', 'Pièce', 'Fournisseur', 'N° cde', 'Arrivée prévue'],
  pieceRows(list) {
    return list.filter(f => f.statut === 'piece' && f.piece)
      .sort((a, b) => ((a.piece.eta || '9').localeCompare(b.piece.eta || '9')))
      .map(f => [f.num, f.titre, f.piece.designation || '', f.piece.fournisseur || '', f.piece.commande || '', f.piece.eta ? fmtDate(f.piece.eta) + (Store.isPieceLate(f) ? ' (RETARD ' + -daysBetween(todayISO(), f.piece.eta) + ' j)' : '') : '—']);
  },
  sortActive(list) {
    return list.sort((a, b) => (Store.isLate(b) - Store.isLate(a)) || (a.priorite - b.priorite) || (a.echeance || '9').localeCompare(b.echeance || '9'));
  },

  /* Rapport hebdomadaire */
  weeklyData(startISO) {
    const endISO = addDays(startISO, 6);
    const inWeek = iso => iso && iso.slice(0, 10) >= startISO && iso.slice(0, 10) <= endISO;
    const all = Store.fiches();
    const toLocal = iso => iso ? toISODate(new Date(iso)) : '';
    return {
      start: startISO, end: endISO,
      created: all.filter(f => inWeek(toLocal(f.createdAt))),
      closed: all.filter(f => f.cloture && inWeek(toLocal(f.cloture.date))),
      active: this.sortActive(all.filter(f => Store.isActive(f))),
      late: this.sortActive(all.filter(f => Store.isLate(f))),
      dueNext: this.sortActive(all.filter(f => Store.isActive(f) && f.echeance > endISO && f.echeance <= addDays(endISO, 7))),
      events: all.flatMap(f => f.journal.filter(j => inWeek(toLocal(j.date))).map(j => ({ f, j })))
    };
  },
  weeklyDoc(startISO, { responsable = null } = {}) {
    const W = this.weeklyData(startISO);
    const filt = l => responsable ? l.filter(f => f.responsable === responsable || (f.interlocuteurs || []).includes(responsable)) : l;
    const wk = isoWeek(parseDate(startISO));
    const title = 'Rapport hebdomadaire — semaine ' + wk.week + (responsable ? ' — ' + Store.contactShort(responsable) : '');
    const head = ['N°', 'P', 'Titre', 'Lieu', 'Responsable', 'Échéance', 'Statut'];
    const B = [{ t: 'title', text: title, sub: 'Du ' + fmtDate(W.start) + ' au ' + fmtDate(W.end) }];
    const act = filt(W.active), late = filt(W.late), cr = filt(W.created), cl = filt(W.closed);
    B.push({ t: 'kv', rows: [['Fiches actives', String(act.length)], ['Dont en retard', String(late.length)], ['Nouvelles cette semaine', String(cr.length)], ['Clôturées cette semaine', String(cl.length)], ['Critiques (P1) actives', String(act.filter(f => f.priorite === 1).length)]] });
    if (late.length) { B.push({ t: 'h', text: 'En retard' }); B.push({ t: 'table', head, rows: late.map(f => this.ficheRow(f)) }); }
    B.push({ t: 'h', text: 'Nouvelles fiches' });
    if (cr.length) B.push({ t: 'table', head, rows: cr.map(f => this.ficheRow(f)) }); else B.push({ t: 'p', text: 'Aucune.' });
    B.push({ t: 'h', text: 'Clôturées' });
    if (cl.length) B.push({ t: 'table', head: ['N°', 'Titre', 'Clôturée le', 'Actions réalisées'], rows: cl.map(f => [f.num, f.titre, fmtDate(toISODate(new Date(f.cloture.date))), f.cloture.actions || '']) }); else B.push({ t: 'p', text: 'Aucune.' });
    const pr = this.pieceRows(act);
    if (pr.length) { B.push({ t: 'h', text: 'Pièces attendues (' + pr.length + ')' }); B.push({ t: 'table', head: this.pieceHead, rows: pr }); }
    const nx = filt(W.dueNext);
    if (nx.length) { B.push({ t: 'h', text: 'Échéances de la semaine prochaine' }); B.push({ t: 'table', head, rows: nx.map(f => this.ficheRow(f)) }); }
    if (!responsable) {
      B.push({ t: 'h', text: 'Fiches actives par responsable' });
      const by = {};
      act.forEach(f => (by[f.responsable || '—'] = by[f.responsable || '—'] || []).push(f));
      Object.keys(by).sort((a, b) => by[b].length - by[a].length).forEach(r => {
        B.push({ t: 'h', level: 2, text: Store.contactLabel(r) + ' — ' + by[r].length + ' fiche(s)' + (by[r].some(f => Store.isLate(f)) ? ', dont ' + by[r].filter(f => Store.isLate(f)).length + ' en retard' : '') });
        B.push({ t: 'table', head: ['N°', 'P', 'Titre', 'Échéance', 'Statut'], rows: by[r].map(f => { const x = this.ficheRow(f); return [x[0], x[1], x[2], x[5], x[6]]; }) });
      });
    } else {
      B.push({ t: 'h', text: 'Toutes vos fiches actives' });
      if (act.length) B.push({ t: 'table', head, rows: act.map(f => this.ficheRow(f)) }); else B.push({ t: 'p', text: 'Aucune.' });
    }
    return { title, subtitle: 'Rapport hebdomadaire', filename: 'Rapport_S' + wk.week + '_' + wk.year + (responsable ? '_' + Store.contactShort(responsable) : ''), blocks: B };
  },

  /* Relève d'équipage */
  releveDoc(r) {
    const all = Store.fiches();
    const act = this.sortActive(all.filter(f => Store.isActive(f)));
    const since = r.depuis || '';
    const closed = all.filter(f => f.cloture && (!since || toISODate(new Date(f.cloture.date)) >= since));
    const title = 'Relève — ' + fmtDate(r.date);
    const B = [{ t: 'title', text: 'Document de relève', sub: 'Second Capitaine — Le Commandant Charcot — ' + fmtDate(r.date) }];
    B.push({ t: 'kv', rows: [['Relevé', r.de || ''], ['Relevant', r.a || ''], ['Date', fmtDate(r.date)], ['Fiches actives', act.length + (act.filter(f => Store.isLate(f)).length ? ' (dont ' + act.filter(f => Store.isLate(f)).length + ' en retard)' : '')], ['Clôturées depuis ' + (since ? fmtDate(since) : 'le début'), String(closed.length)]] });
    if (r.notes) { B.push({ t: 'h', text: 'Points importants / notes de relève' }); B.push({ t: 'p', text: r.notes }); }
    const sec = (lbl, list) => { if (!list.length) return; B.push({ t: 'h', text: lbl + ' (' + list.length + ')' }); };
    [1, 2, 3, 4].forEach(p => {
      const list = act.filter(f => f.priorite === p);
      sec('Priorité P' + p + ' — ' + PRIOS[p].label, list);
      list.forEach(f => {
        B.push({ t: 'h', level: 2, text: f.num + ' — ' + f.titre + (Store.isLate(f) ? '  [EN RETARD]' : '') });
        B.push({ t: 'kv', rows: [['Statut', this.statusLine(f)], ['Échéance', fmtDate(f.echeance)], ['Responsable', Store.contactLabel(f.responsable)], ['Lieu', lieuText(f.lieu) || '—']] });
        if (f.description) B.push({ t: 'p', text: f.description });
        if (f.consignes) B.push({ t: 'p', text: 'Consignes : ' + f.consignes, bold: true });
        const last = f.journal.filter(j => j.type !== 'creation').slice(-(r.nbJournal || 3));
        if (last.length) B.push({ t: 'list', items: last.map(j => fmtDateTime(j.date) + ' — ' + j.texte.replace(/\n/g, ' ')) });
      });
    });
    const pr = this.pieceRows(act);
    if (pr.length) { B.push({ t: 'h', text: 'Pièces attendues' }); B.push({ t: 'table', head: this.pieceHead, rows: pr }); }
    const rec = act.filter(f => f.recurrence);
    if (rec.length) { B.push({ t: 'h', text: 'Contrôles récurrents en cours' }); B.push({ t: 'table', head: ['N°', 'Titre', 'Fréquence', 'Prochaine échéance'], rows: rec.map(f => [f.num, f.titre, f.recurrence.every + ' ' + ({ j: 'j', s: 'sem.', m: 'mois', a: 'an' })[f.recurrence.unit], fmtDate(f.echeance)]) }); }
    if (closed.length) { B.push({ t: 'h', text: 'Clôturées pendant la période' }); B.push({ t: 'table', head: ['N°', 'Titre', 'Clôturée le', 'Actions'], rows: closed.map(f => [f.num, f.titre, fmtDate(toISODate(new Date(f.cloture.date))), f.cloture.actions || '']) }); }
    return { title, subtitle: 'Relève d\'équipage', filename: 'Releve_' + r.date, blocks: B };
  },

  listDoc(fiches, title) {
    if (fiches.length && fiches.every(f => f.statut === 'piece' && f.piece)) return { title, subtitle: 'Pièces attendues', filename: title, blocks: [{ t: 'title', text: title, sub: fiches.length + ' pièce(s) attendue(s)' }, { t: 'table', head: this.pieceHead, rows: this.pieceRows(fiches) }] };
    return { title, subtitle: 'Liste de fiches', filename: title, blocks: [{ t: 'title', text: title, sub: fiches.length + ' fiche(s)' }, { t: 'table', head: ['N°', 'P', 'Titre', 'Lieu', 'Responsable', 'Échéance', 'Statut'], rows: fiches.map(f => this.ficheRow(f)) }] };
  }
};
