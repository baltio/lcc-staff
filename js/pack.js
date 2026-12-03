/* Fichier navire (.lccpack) : plans des ponts + locaux.
   Publié avec l'application (navire.lccpack) : téléchargé au premier lancement, puis gardé dans
   l'appareil pour le hors ligne. Retéléchargé seulement quand packVersion (staff-config.json) change.
   L'import manuel d'un autre fichier reste possible (Paramètres › Plan du navire). */
'use strict';

const PACK_FILE = 'navire.lccpack';

const Pack = {
  data: null,
  urls: {},

  async load() {
    let p = await DB.get('pack');
    const want = window.LCC_CONFIG && LCC_CONFIG.packVersion;
    const stale = p && want && p.created !== want && !p.imported;
    if ((!p || stale) && navigator.onLine) {
      try {
        const r = await fetch(PACK_FILE + (want ? '?v=' + encodeURIComponent(want) : ''), { cache: 'no-store' });
        if (r.ok) { const n = await r.json(); if (this.valid(n)) { p = n; await DB.set('pack', p); } }
      } catch (e) { console.warn('Plan du navire non téléchargé', e); }
    }
    if (p && this.valid(p)) this.use(p);
  },
  valid(p) { return p && p.format === 'lccpack' && p.decks && Array.isArray(p.zones) && Object.keys(p.decks).length > 0; },
  use(p) {
    Object.values(this.urls).forEach(u => URL.revokeObjectURL(u));
    this.urls = {};
    this.data = p;
    window.LCC_DECKS = {};
    Object.entries(p.decks).forEach(([d, m]) => {
      window.LCC_DECKS[d] = { w: m.w, h: m.h };
      this.urls[d] = URL.createObjectURL(dataURLToBlob(m.img));
    });
    window.LCC_ZONES = p.zones;
    Zones.byDeck = null;
    Zones.init();
  },
  available() { return !!this.data; },
  img(deck) { return this.urls[deck]; },
  decks() { return DECK_ORDER.filter(d => this.data && this.data.decks[d]).concat(Object.keys((this.data || {}).decks || {}).filter(d => !DECK_ORDER.includes(d))); },
  vessel() { return (this.data && this.data.vessel) || ''; },
  summary() { return this.data ? `${this.vessel()} — ${Object.keys(this.data.decks).length} ponts, ${this.data.zones.length} locaux (${this.data.created || ''})` : ''; },

  async importFile(file) {
    let p;
    try { p = JSON.parse(await file.text()); } catch (e) { throw new Error('Ce fichier n\'est pas un fichier navire LCC Staff.'); }
    if (!this.valid(p)) throw new Error('Ce fichier n\'est pas un fichier navire LCC Staff.');
    p.imported = true;
    await DB.set('pack', p);
    this.use(p);
    Settings.set('packDriveId', null); // à (re)copier dans Drive
    if (window.Sync) Sync.schedule(500);
    return p;
  },
  async remove() {
    await DB.del('pack');
    this.data = null; window.LCC_DECKS = {}; window.LCC_ZONES = []; Zones.byDeck = null;
  },
  /* Fenêtre d'import, utilisée partout où le plan manque */
  askImport(after) {
    const body = el(`<div>
      <p>Le plan du navire n'a pas encore pu être téléchargé sur cet appareil.</p>
      <p class="small muted">Il se télécharge automatiquement (4,6 Mo) au lancement de l'application quand l'appareil a accès à Internet, puis reste disponible hors ligne. Vous pouvez aussi importer un fichier navire (<b>.lccpack</b>) reçu par ailleurs.</p>
    </div>`);
    openModal({ title: 'Plan du navire', body, actions: [{ label: 'Plus tard' }, { label: '⟳ Télécharger', onClick: async () => {
      await this.load();
      if (this.available()) { toast('Plan installé', 'ok'); after ? after() : App.render(); }
      else toast('Téléchargement impossible : vérifiez la connexion Internet.', 'err');
    } }, { label: '⇪ Importer un fichier', cls: 'primary', onClick: async () => {
      const [f] = await pickFiles({ accept: '.lccpack,application/json' });
      if (!f) return;
      try { await this.importFile(f); toast('Plan installé : ' + this.summary(), 'ok', 5000); after ? after() : App.render(); }
      catch (e) { toast(e.message, 'err', 6000); }
    } }] });
  }
};
