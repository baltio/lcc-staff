/* Stockage local : IndexedDB (données + fichiers) */
'use strict';

const DB = {
  _db: null,
  open() {
    if (this._db) return Promise.resolve(this._db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('lcc-staff', 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
      };
      r.onsuccess = () => { this._db = r.result; res(this._db); };
      r.onerror = () => rej(r.error);
    });
  },
  async _tx(store, mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction(store, mode);
      const st = tx.objectStore(store);
      let out;
      const req = fn(st);
      if (req) req.onsuccess = () => { out = req.result; };
      tx.oncomplete = () => res(out);
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error);
    });
  },
  get(k) { return this._tx('kv', 'readonly', s => s.get(k)); },
  set(k, v) { return this._tx('kv', 'readwrite', s => s.put(v, k)); },
  del(k) { return this._tx('kv', 'readwrite', s => s.delete(k)); },
  getBlob(id) { return this._tx('blobs', 'readonly', s => s.get(id)); },
  putBlob(id, blob) { return this._tx('blobs', 'readwrite', s => s.put(blob, id)); },
  delBlob(id) { return this._tx('blobs', 'readwrite', s => s.delete(id)); },
  blobKeys() { return this._tx('blobs', 'readonly', s => s.getAllKeys()); }
};

/* Réglages propres à l'appareil (thème, couleurs, nom...) : localStorage */
const Settings = {
  _s: null,
  all() { if (!this._s) { try { this._s = JSON.parse(localStorage.getItem('lcc.settings') || '{}'); } catch (e) { this._s = {}; } } return this._s; },
  get(k, d) { const v = this.all()[k]; return v === undefined ? d : v; },
  set(k, v) { this.all()[k] = v; localStorage.setItem('lcc.settings', JSON.stringify(this._s)); }
};
