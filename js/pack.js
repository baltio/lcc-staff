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
      } catch (e) { console.warn('Ship plan not downloaded', e); }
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
    Zones.byDeck = null; Zones._cab = null;
    Zones.init();
  },
  available() { return !!this.data; },
  img(deck) { return this.urls[deck]; },
  decks() { return DECK_ORDER.filter(d => this.data && this.data.decks[d]).concat(Object.keys((this.data || {}).decks || {}).filter(d => !DECK_ORDER.includes(d))); },
  vessel() { return (this.data && this.data.vessel) || ''; },
  summary() { return this.data ? `${this.vessel()} — ${Object.keys(this.data.decks).length} decks, ${this.data.zones.length} spaces (${this.data.created || ''})` : ''; },

  async importFile(file) {
    let p;
    try { p = JSON.parse(await file.text()); } catch (e) { throw new Error('This is not an LCC ship plan file.'); }
    if (!this.valid(p)) throw new Error('This is not an LCC ship plan file.');
    p.imported = true;
    await DB.set('pack', p);
    this.use(p);
    return p;
  },
  async remove() {
    await DB.del('pack');
    this.data = null; window.LCC_DECKS = {}; window.LCC_ZONES = []; Zones.byDeck = null; Zones._cab = null;
  },
  /* Fenêtre d'import, utilisée partout où le plan manque */
  askImport(after) {
    const body = el(`<div>
      <p>The ship plan has not been downloaded to this device yet.</p>
      <p class="small muted">It downloads automatically (4.6 MB) when the app starts with Internet access, then stays available offline. You can also import a ship plan file (<b>.lccpack</b>).</p>
    </div>`);
    openModal({ title: 'Ship plan', body, actions: [{ label: 'Later' }, { label: '⟳ Download', onClick: async () => {
      await this.load();
      if (this.available()) { toast('Ship plan installed', 'ok'); after ? after() : App.render(); }
      else toast('Download failed: check the Internet connection.', 'err');
    } }, { label: '⇪ Import a file', cls: 'primary', onClick: async () => {
      const [f] = await pickFiles({ accept: '.lccpack,application/json' });
      if (!f) return;
      try { await this.importFile(f); toast('Ship plan installed: ' + this.summary(), 'ok', 5000); after ? after() : App.render(); }
      catch (e) { toast(e.message, 'err', 6000); }
    } }] });
  }
};
