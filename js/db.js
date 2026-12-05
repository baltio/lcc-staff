/* Local storage: IndexedDB (cached data + photos), separate from LCC Staff v1 ('lcc-staff') */
'use strict';

const DB = {
  _db: null,
  open() {
    if (this._db) return Promise.resolve(this._db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('lcc-maintenance', 1);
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
  blobKeys() { return this._tx('blobs', 'readonly', s => s.getAllKeys()); },
  /* LCC Staff v1 data on this device (import of former fiches) */
  readV1() {
    return new Promise(res => {
      const go = () => {
        const r = indexedDB.open('lcc-staff');
        r.onupgradeneeded = () => { r.transaction.abort(); res(null); };
        r.onerror = () => res(null);
        r.onsuccess = () => {
          const db = r.result;
          if (!db.objectStoreNames.contains('kv')) { db.close(); res(null); return; }
          const q = db.transaction('kv').objectStore('kv').get('data');
          q.onsuccess = async () => {
            const data = q.result || null;
            const blobs = {};
            if (data && db.objectStoreNames.contains('blobs')) {
              const st = db.transaction('blobs').objectStore('blobs');
              const k = st.getAllKeys();
              await new Promise(ok => { k.onsuccess = ok; k.onerror = ok; });
              for (const key of (k.result || [])) {
                const g = db.transaction('blobs').objectStore('blobs').get(key);
                blobs[key] = await new Promise(ok => { g.onsuccess = () => ok(g.result); g.onerror = () => ok(null); });
              }
            }
            db.close(); res(data ? { data, blobs } : null);
          };
          q.onerror = () => { db.close(); res(null); };
        };
      };
      if (indexedDB.databases) indexedDB.databases().then(l => l.some(d => d.name === 'lcc-staff') ? go() : res(null)).catch(go); else go();
    });
  }
};

/* Device settings (theme, font size, auto-lock...): localStorage */
const Settings = {
  _s: null,
  all() { if (!this._s) { try { this._s = JSON.parse(localStorage.getItem('lcc.settings') || '{}'); } catch (e) { this._s = {}; } } return this._s; },
  get(k, d) { const v = this.all()[k]; return v === undefined ? d : v; },
  set(k, v) { this.all()[k] = v; localStorage.setItem('lcc.settings', JSON.stringify(this._s)); }
};
