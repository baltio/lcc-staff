/* Fichier navire (.lccpack) : plans des ponts + locaux.
   Il n'est pas publié avec l'application (le plan général du navire ne doit pas être public).
   Chaque utilisateur l'importe une fois ; il est ensuite copié dans son Google Drive et récupéré
   automatiquement sur ses autres appareils. */
'use strict';

const PACK_FILE = 'navire.lccpack';

const Pack = {
  data: null,
  urls: {},

  async load() {
    let p = await DB.get('pack');
    if (!p) {
      // copie locale éventuelle (lanceur PC) — absente de la version publiée
      try { const r = await fetch(PACK_FILE, { cache: 'no-store' }); if (r.ok) { p = await r.json(); if (this.valid(p)) await DB.set('pack', p); else p = null; } } catch (e) {}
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
      <p>Le plan du navire n'est pas encore installé sur cet appareil.</p>
      <p class="small muted">Le fichier navire (<b>.lccpack</b>) contient les plans des ponts et la liste des locaux. Il vous est transmis par le Second Capitaine ou l'officier qui gère LCC Staff (clé USB, e-mail, Drive…). Il n'est pas en ligne car le plan du navire n'est pas public.</p>
      <p class="small muted">Une fois importé, il est copié dans votre Google Drive : vos autres appareils le récupèrent tout seuls.</p>
    </div>`);
    openModal({ title: 'Plan du navire', body, actions: [{ label: 'Plus tard' }, { label: '⇪ Importer le fichier navire', cls: 'primary', onClick: async () => {
      const [f] = await pickFiles({ accept: '.lccpack,application/json' });
      if (!f) return;
      try { await this.importFile(f); toast('Plan installé : ' + this.summary(), 'ok', 5000); after ? after() : App.render(); }
      catch (e) { toast(e.message, 'err', 6000); }
    } }] });
  }
};
