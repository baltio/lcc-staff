/* Update notes (2.17.0): a short summary of each version, in Settings, and shown once after an update.
   Newest first. Each note is written in both languages (the text is not passed to the translator). */
'use strict';

const RELEASE_NOTES = [
  { v: '2.17.0', date: '2026-12-12',
    fr: ['Notes de mise à jour dans les Paramètres, affichées une fois après chaque mise à jour.',
      'Protection des données : le relais refuse tout envoi qui ferait disparaître des jobs ou des profils, et garde une copie de sauvegarde des données toutes les 12 heures (30 jours) — relais 2.6.0.',
      'Délier un appareil : avertissement aussi pour les photos pas encore envoyées.',
      'Sécurité : règles de sécurité du navigateur (CSP) — l\'application ne charge et n\'envoie rien hors de son site et du relais du navire.'],
    en: ['Update notes in Settings, shown once after each update.',
      'Data protection: the relay refuses any upload that would make jobs or profiles disappear, and keeps a backup copy of the data every 12 hours (30 days) — relay 2.6.0.',
      'Unlink a device: warning also for the photos not sent yet.',
      'Security: browser security rules (CSP) — the app loads and sends nothing outside its own site and the ship relay.'] },
  { v: '2.16.0', date: '2026-12-12',
    fr: ['« Hors rapport de croisière » : case réservée au Second Capitaine pour retirer un job du rapport de croisière et du Maintenance Report Excel.',
      '« Mon tableau de bord » dans les Paramètres : ordre de la liste À traiter (par défaut les plus récents en haut), nombre de jobs, jobs HZD, cartes affichées.'],
    en: ['“Not in the cruise report”: a box for the Staff Captain to keep a job out of the cruise report and the Excel Maintenance Report.',
      '“My dashboard” in Settings: order of the To do list (newest first by default), number of jobs, HZD jobs, cards shown.'] },
  { v: '2.15.0', date: '2026-12-08',
    fr: ['Les jobs HZD ne sont plus sur le tableau de bord ni dans la page Jobs par défaut (catégorie HZD ou page HZD).',
      'Nouveau profil technicien Housekeeping.', 'Intitulé de fonction modifiable pour chaque profil (Équipage et PIN).'],
    en: ['HZD jobs are no longer on the dashboard nor in the Jobs page by default (HZD category or HZD page).',
      'New technician profile: Housekeeping.', 'Editable function title for each profile (Crew & PINs).'] },
  { v: '2.14.0', date: '2026-12-08',
    fr: ['Nouvelle page Statistiques : jobs créés et terminés, jobs actifs, délai moyen, respect des échéances, par métier, lieux, ponts, problèmes types et cabines.'],
    en: ['New Statistics page: jobs created and completed, active jobs, average time, on time, by trade, places, decks, typical problems and cabins.'] },
  { v: '2.13.0', date: '2026-12-08',
    fr: ['HZD : préparation et clôture de la réunion mensuelle, rapports précédents, filtres et recherche, plusieurs réquisitions et Purchase Orders par job, style Excel ou style LCC Maintenance.'],
    en: ['HZD: preparation and closing of the monthly meeting, past reports, filters and search, several requisitions and purchase orders per job, Excel style or LCC Maintenance style.'] },
  { v: '2.12.0', date: '2026-12-08',
    fr: ['Page HZD (Hotel Zero Defaut) : suivi Job Order, réquisition, Purchase Order, commentaires signés ; export Excel et PDF au format du bord ; import du fichier Excel.',
      'Tableau de bord : carte « À traiter », cartes HZD et PAX séparées, « Mettre en pause ».'],
    en: ['HZD page (Hotel Zero Defaut): Job Order, requisition, purchase order, signed comments; Excel and PDF export in the ship\'s layout; import of the Excel file.',
      'Dashboard: “To do” card, separate HZD and PAX cards, “Pause”.'] },
  { v: '2.11.0', date: '2026-12-07',
    fr: ['Corbeille : un job supprimé se récupère pendant 7 jours.', 'Jobs conservés 2 ans au plus ; seul l\'Admin supprime les jobs terminés.'],
    en: ['Bin: a deleted job can be restored for 7 days.', 'Jobs kept 2 years at most; only the Admin deletes completed jobs.'] },
  { v: '2.10.0', date: '2026-12-06',
    fr: ['Checklists dans les jobs, stockage et archives, rester connecté, Officiers Sûreté et Environnement, tous les lieux d\'un job marqués sur le plan.'],
    en: ['Checklists in the jobs, storage and archive, stay signed in, Security and Environment officers, every place of a job marked on the plan.'] },
  { v: '2.8.0', date: '2026-12-06',
    fr: ['Croisières, import Excel, cabines, arrêt technique / intervention extérieure, rapport du matin par e-mail.'],
    en: ['Cruises, Excel import, cabins, technical stop / outside contractor, morning report by e-mail.'] }
];

const Notes = {
  lines(n) { return I18n.lang === 'fr' ? n.fr : n.en; },
  html(n, open) {
    return `<details class="rn" ${open ? 'open' : ''}><summary><b translate="no">${esc(n.v)}</b> <span class="muted small">${fmtDate(n.date)}</span>${n.v === APP_VERSION ? ' <span class="badge ok">' + esc(I18n.tr('This version')) + '</span>' : ''}</summary>
      <ul translate="no">${this.lines(n).map(l => `<li>${esc(l)}</li>`).join('')}</ul></details>`;
  },
  card() { return `<div class="card" id="st-notes"><h2>Update notes</h2>${RELEASE_NOTES.map((n, i) => this.html(n, i === 0)).join('')}</div>`; },
  /* once per device after an update: what is new since the version seen last */
  showNew() {
    const seen = Settings.get('notesSeen', '');
    if (seen === APP_VERSION) return;
    Settings.set('notesSeen', APP_VERSION);
    if (!seen) return; // first start of the app on this device: nothing to announce
    const L = RELEASE_NOTES.filter(n => cmpVersion(n.v, seen) > 0 && cmpVersion(n.v, APP_VERSION) <= 0);
    if (!L.length) return;
    openModal({ title: I18n.tr('What is new') + ' — ' + APP_VERSION, body: `<div>${L.map((n, i) => this.html(n, i === 0)).join('')}<p class="small muted">${esc(I18n.tr('All the notes are in Settings › Update notes.'))}</p></div>`, actions: [{ label: 'OK', cls: 'primary' }] });
  }
};
function cmpVersion(a, b) { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; }
