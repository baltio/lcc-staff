/* Reads Excel files (.xlsx) and CSV in the browser, without a library:
   the .xlsx zip is opened with the browser's DecompressionStream, the sheets are read as XML.
   Result: { sheets: [{ name, rows: [[value, …], …] }] }. A value is a string, a number,
   or a date/time cell { date: 'YYYY-MM-DD' | null, time: 'HH:MM' | null }. */
'use strict';

const Xlsx = {
  async read(file) {
    const buf = new Uint8Array(await file.arrayBuffer());
    if (buf[0] === 0x50 && buf[1] === 0x4B) return this.readXlsx(buf);
    if (buf[0] === 0xD0 && buf[1] === 0xCF && buf[2] === 0x11 && buf[3] === 0xE0) return this.readXls(buf);
    return { sheets: [{ name: (file.name || 'CSV').replace(/\.\w+$/, ''), rows: this.csv(new TextDecoder().decode(buf)) }] };
  },

  /* ---------- zip ---------- */
  async unzip(buf) {
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Not an Excel file (.xlsx).');
    const n = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const files = new Map();
    const dec = new TextDecoder();
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
      const off = dv.getUint32(p + 42, true);
      const name = dec.decode(buf.subarray(p + 46, p + 46 + nl));
      files.set(name, { method, csize, off });
      p += 46 + nl + xl + cl;
    }
    return {
      has: name => files.has(name),
      text: async name => {
        const f = files.get(name); if (!f) return null;
        const start = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true);
        const raw = buf.subarray(start, start + f.csize);
        if (f.method === 0) return dec.decode(raw);
        if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot open Excel files: use an up-to-date Chrome or Edge.');
        const out = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
        return dec.decode(out);
      }
    };
  },

  /* ---------- xlsx ---------- */
  async readXlsx(buf) {
    const z = await this.unzip(buf);
    const xml = async name => { const t = await z.text(name); return t == null ? null : new DOMParser().parseFromString(t, 'application/xml'); };
    const tags = (doc, n) => doc ? Array.from(doc.getElementsByTagNameNS('*', n)) : [];
    const textOf = node => tags(node, 't').map(t => t.textContent).join('');
    // shared strings
    const ss = tags(await xml('xl/sharedStrings.xml'), 'si').map(textOf);
    // date styles
    const st = await xml('xl/styles.xml');
    const fmts = {};
    tags(st, 'numFmt').forEach(f => { fmts[f.getAttribute('numFmtId')] = f.getAttribute('formatCode') || ''; });
    const xfs = st ? tags(tags(st, 'cellXfs')[0], 'xf') : [];
    const isDateFmt = id => {
      id = +id;
      if ((id >= 14 && id <= 22) || (id >= 45 && id <= 47) || (id >= 27 && id <= 36) || (id >= 50 && id <= 58)) return true;
      const c = (fmts[id] || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, '');
      return /[dmyhs]/i.test(c) && !/^[#0.,%\s]*$/.test(c);
    };
    const dateStyle = xfs.map(x => isDateFmt(x.getAttribute('numFmtId') || 0));
    // sheets in workbook order
    const wb = await xml('xl/workbook.xml');
    const rels = {};
    tags(await xml('xl/_rels/workbook.xml.rels'), 'Relationship').forEach(r => { rels[r.getAttribute('Id')] = r.getAttribute('Target'); });
    const sheets = [];
    for (const s of tags(wb, 'sheet')) {
      if (s.getAttribute('state') === 'hidden' || s.getAttribute('state') === 'veryHidden') continue;
      const rid = s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || s.getAttribute('r:id');
      let target = rels[rid] || '';
      target = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '');
      const doc = await xml(target);
      if (!doc) continue;
      const rows = [];
      tags(doc, 'row').forEach(r => {
        const ri = (+r.getAttribute('r') || rows.length + 1) - 1;
        const row = rows[ri] = rows[ri] || [];
        let ci = 0;
        tags(r, 'c').forEach(c => {
          const ref = c.getAttribute('r');
          if (ref) ci = this.col(ref.replace(/\d+/g, ''));
          const t = c.getAttribute('t'), s = +(c.getAttribute('s') || 0);
          const v = tags(c, 'v')[0];
          let val = null;
          if (t === 's') val = v ? ss[+v.textContent] ?? '' : '';
          else if (t === 'inlineStr') val = textOf(c);
          else if (t === 'str' || t === 'e') val = v ? v.textContent : '';
          else if (t === 'b') val = v ? v.textContent === '1' : null;
          else if (v && v.textContent !== '') { const num = +v.textContent; val = dateStyle[s] ? this.serial(num) : num; }
          if (typeof val === 'string') val = val.replace(/\r/g, '');
          row[ci] = val;
          ci++;
        });
      });
      for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
      sheets.push({ name: s.getAttribute('name') || 'Sheet', rows });
    }
    return { sheets };
  },
  /* ---------- old Excel 97-2003 (.xls): compound file + BIFF8 records ---------- */
  cfbStream(buf, wanted) {
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const u32 = o => o + 4 <= buf.length ? dv.getUint32(o, true) : 0xFFFFFFFE;
    const ss = 1 << dv.getUint16(0x1E, true), mss = 1 << dv.getUint16(0x20, true);
    const cutoff = u32(0x38);
    const sect = s => buf.subarray((s + 1) * ss, (s + 2) * ss);
    // FAT sectors: 109 in the header, then the DIFAT chain
    const fatSecs = [];
    for (let i = 0; i < 109; i++) { const s = u32(0x4C + i * 4); if (s < 0xFFFFFFFA) fatSecs.push(s); }
    let dif = u32(0x44), nd = u32(0x48);
    while (dif < 0xFFFFFFFA && nd-- > 0) { const o = (dif + 1) * ss; for (let i = 0; i < ss / 4 - 1; i++) { const s = u32(o + i * 4); if (s < 0xFFFFFFFA) fatSecs.push(s); } dif = u32(o + ss - 4); }
    const fat = [];
    fatSecs.forEach(s => { const o = (s + 1) * ss; for (let i = 0; i < ss / 4; i++) fat.push(u32(o + i * 4)); });
    const chain = (s, table) => { const out = []; const seen = new Set(); while (s < 0xFFFFFFFA && !seen.has(s) && s < table.length + 1) { seen.add(s); out.push(s); s = table[s]; } return out; };
    const cat = parts => { const n = parts.reduce((a, p) => a + p.length, 0), o = new Uint8Array(n); let k = 0; parts.forEach(p => { o.set(p, k); k += p.length; }); return o; };
    const dir = cat(chain(u32(0x30), fat).map(sect));
    const ddv = new DataView(dir.buffer);
    const entries = [];
    for (let o = 0; o + 128 <= dir.length; o += 128) {
      const nl = ddv.getUint16(o + 0x40, true);
      let name = ''; for (let i = 0; i < Math.max(0, nl / 2 - 1); i++) name += String.fromCharCode(ddv.getUint16(o + i * 2, true));
      entries.push({ name, type: dir[o + 0x42], start: ddv.getUint32(o + 0x74, true), size: ddv.getUint32(o + 0x78, true) });
    }
    const root = entries[0];
    const e = entries.find(x => x.type === 2 && wanted.includes(x.name));
    if (!e) return null;
    if (e.size >= cutoff) return cat(chain(e.start, fat).map(sect)).subarray(0, e.size);
    const mini = cat(chain(root.start, fat).map(sect));
    const mfat = [];
    chain(u32(0x3C), fat).forEach(s => { const o = (s + 1) * ss; for (let i = 0; i < ss / 4; i++) mfat.push(u32(o + i * 4)); });
    return cat(chain(e.start, mfat).map(s => mini.subarray(s * mss, (s + 1) * mss))).subarray(0, e.size);
  },
  readXls(buf) {
    const wb = this.cfbStream(buf, ['Workbook', 'Book']);
    if (!wb) throw new Error('Unreadable Excel file.');
    const dv = new DataView(wb.buffer, wb.byteOffset, wb.byteLength);
    const recs = [];
    for (let p = 0; p + 4 <= wb.length;) { const type = dv.getUint16(p, true), len = dv.getUint16(p + 2, true); recs.push({ type, off: p + 4, len, pos: p }); p += 4 + len; }
    const latin = new TextDecoder('windows-1252');
    // string reader that follows CONTINUE records (each continuation restarts with a flags byte)
    const strAt = (segs, st) => {
      const rd = n => { let out = []; while (n > 0) { let s = segs[st.i]; if (st.p >= s.length) { st.i++; st.p = 0; s = segs[st.i]; if (!s) break; } const k = Math.min(n, s.length - st.p); out.push(s.subarray(st.p, st.p + k)); st.p += k; n -= k; } const o = new Uint8Array(out.reduce((a, x) => a + x.length, 0)); let q = 0; out.forEach(x => { o.set(x, q); q += x.length; }); return o; };
      const u16 = () => { const b = rd(2); return b[0] | (b[1] << 8); };
      const cch = st.short ? rd(1)[0] : u16();
      let fl = rd(1)[0];
      const runs = fl & 8 ? u16() : 0;
      let ext = 0; if (fl & 4) { const b = rd(4); ext = b[0] | (b[1] << 8) | (b[2] << 16) | (b[3] << 24); }
      let s = '', left = cch;
      while (left > 0) {
        let seg = segs[st.i];
        if (st.p >= seg.length) { st.i++; st.p = 0; seg = segs[st.i]; if (!seg) break; fl = seg[st.p++]; }
        const wide = fl & 1, can = Math.min(left, Math.floor((seg.length - st.p) / (wide ? 2 : 1)));
        const b = seg.subarray(st.p, st.p + can * (wide ? 2 : 1));
        s += wide ? String.fromCharCode(...new Uint16Array(b.slice().buffer)) : latin.decode(b);
        st.p += b.length; left -= can;
        if (can === 0 && left > 0) { st.i++; st.p = 0; if (!segs[st.i]) break; fl = segs[st.i][st.p++]; }
      }
      if (runs) rd(runs * 4);
      if (ext) rd(ext);
      return s;
    };
    const one = (off, len, short) => strAt([wb.subarray(off, off + len)], { i: 0, p: 0, short });
    const sst = [], fmts = {}, xfFmt = [], sheets = [];
    let i = 0;
    for (; i < recs.length; i++) {
      const r = recs[i];
      if (r.type === 0x0A) break; // EOF of the globals
      if (r.type === 0xFC) {
        const segs = [wb.subarray(r.off, r.off + r.len)];
        while (recs[i + 1] && recs[i + 1].type === 0x3C) { i++; segs.push(wb.subarray(recs[i].off, recs[i].off + recs[i].len)); }
        const n = dv.getUint32(r.off + 4, true), st = { i: 0, p: 8 };
        for (let k = 0; k < n; k++) { try { sst.push(strAt(segs, st)); } catch (e) { break; } }
      } else if (r.type === 0x41E) fmts[dv.getUint16(r.off, true)] = one(r.off + 2, r.len - 2, false);
      else if (r.type === 0xE0) xfFmt.push(dv.getUint16(r.off + 2, true));
      else if (r.type === 0x85) sheets.push({ pos: dv.getUint32(r.off, true), hidden: wb[r.off + 4] & 3, kind: wb[r.off + 5], name: one(r.off + 6, r.len - 6, true) });
    }
    const isDate = xf => { const id = xfFmt[xf]; if (id == null) return false; if ((id >= 14 && id <= 22) || (id >= 45 && id <= 47)) return true; const c = (fmts[id] || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''); return /[dmyhs]/i.test(c) && !/^[#0.,%\s]*$/.test(c); };
    const rk = o => { const v = dv.getInt32(o, true); let n; if (v & 2) n = v >> 2; else { const t = new DataView(new ArrayBuffer(8)); t.setUint32(0, (v & 0xFFFFFFFC) >>> 0); n = t.getFloat64(0); } return v & 1 ? n / 100 : n; };
    const out = [];
    sheets.filter(s => !s.hidden && s.kind === 0).forEach(s => {
      const rows = [];
      const set = (r, c, v) => { (rows[r] = rows[r] || [])[c] = v; };
      const num = (r, c, xf, n) => set(r, c, isDate(xf) ? this.serial(n) : n);
      let k = recs.findIndex(x => x.pos === s.pos), pendingStr = null;
      if (k < 0) return;
      for (k++; k < recs.length && recs[k].type !== 0x0A; k++) {
        const { type, off, len } = recs[k];
        const r = dv.getUint16(off, true), c = dv.getUint16(off + 2, true), xf = dv.getUint16(off + 4, true);
        if (type === 0xFD) set(r, c, sst[dv.getUint32(off + 6, true)] ?? '');
        else if (type === 0x203) num(r, c, xf, dv.getFloat64(off + 6, true));
        else if (type === 0x27E) num(r, c, xf, rk(off + 6));
        else if (type === 0xBD) { const last = dv.getUint16(off + len - 2, true); for (let cc = c, o = off + 4; cc <= last; cc++, o += 6) num(r, cc, dv.getUint16(o, true), rk(o + 2)); }
        else if (type === 0x204) set(r, c, one(off + 6, len - 6, false));
        else if (type === 0x205) set(r, c, wb[off + 7] ? null : !!wb[off + 6]);
        else if (type === 0x06) {
          if (dv.getUint16(off + 12, true) === 0xFFFF) { const t = wb[off + 6]; if (t === 0) pendingStr = [r, c]; else if (t === 1) set(r, c, !!wb[off + 8]); }
          else num(r, c, xf, dv.getFloat64(off + 6, true));
        } else if (type === 0x207 && pendingStr) { set(pendingStr[0], pendingStr[1], one(off, len, false)); pendingStr = null; }
      }
      for (let q = 0; q < rows.length; q++) { rows[q] = rows[q] || []; for (let w = 0; w < rows[q].length; w++) if (rows[q][w] === undefined) rows[q][w] = null; if (typeof rows[q][0] === 'string') rows[q] = rows[q].map(v => typeof v === 'string' ? v.replace(/\r/g, '') : v); }
      out.push({ name: s.name, rows });
    });
    return { sheets: out };
  },
  col(letters) { let n = 0; for (const ch of letters.toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; },
  /* Excel date serial → { date, time } (wall-clock values, no time zone) */
  serial(x) {
    if (!isFinite(x)) return null;
    const days = Math.floor(x), mins = Math.round((x - days) * 1440);
    const date = days > 0 ? new Date(Date.UTC(1899, 11, 30) + days * 864e5).toISOString().slice(0, 10) : null;
    const time = mins > 0 && mins < 1440 ? pad2(Math.floor(mins / 60)) + ':' + pad2(mins % 60) : null;
    return { date, time };
  },

  /* ---------- CSV (separator ; , or tab) ---------- */
  csv(text) {
    text = text.replace(/^﻿/, '');
    const first = text.split('\n')[0];
    const sep = [';', '\t', ','].map(s => [s, first.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; continue; }
      if (ch === '"') q = true;
      else if (ch === sep) { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.map(r => r.map(v => { const t = v.trim(); return t === '' ? null : /^-?\d+([.,]\d+)?$/.test(t) && !/^0\d/.test(t) ? +t.replace(',', '.') : t; }));
  },

  /* ---------- helpers for the importers ---------- */
  isDT: v => !!v && typeof v === 'object' && ('date' in v || 'time' in v),
  /* a cell → 'YYYY-MM-DD' (Excel date, 03/12/2026, 2026-12-03, 3 Dec 2026…) */
  toDate(v) {
    if (v == null || v === '') return null;
    if (this.isDT(v)) return v.date;
    if (typeof v === 'number') return v > 20000 && v < 80000 ? this.serial(v).date : null;
    const s = String(v).trim();
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
    if (m) return m[1] + '-' + pad2(m[2]) + '-' + pad2(m[3]);
    m = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})/.exec(s);
    if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return y + '-' + pad2(m[2]) + '-' + pad2(m[1]); }
    m = /^(\d{1,2})\s+([a-zéû]+)\.?\s+(\d{4})/i.exec(s) || /^[a-z]+\.?,?\s+(\d{1,2})\s+([a-zéû]+)\.?\s+(\d{4})/i.exec(s);
    if (m) { const mo = this.month(m[2]); if (mo) return m[3] + '-' + pad2(mo) + '-' + pad2(m[1]); }
    return null;
  },
  month(s) {
    s = norm(s).slice(0, 3);
    const en = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const fr = ['jan', 'fev', 'mar', 'avr', 'mai', 'jui', 'jul', 'aou', 'sep', 'oct', 'nov', 'dec'];
    if (s === 'jui') return 6;
    const i = en.indexOf(s); if (i >= 0) return i + 1;
    const k = fr.indexOf(s); return k >= 0 ? k + 1 : 0;
  },
  /* a cell → 'HH:MM' (Excel time, 20h48, 20hh35, 9h26, 21:05, 2105) */
  toTime(v) {
    if (v == null || v === '') return null;
    if (this.isDT(v)) return v.time;
    if (typeof v === 'number') {
      if (v > 0 && v < 1) return this.serial(v).time;
      if (Number.isInteger(v) && v >= 0 && v <= 2359 && v % 100 < 60) return pad2(Math.floor(v / 100)) + ':' + pad2(v % 100);
      return null;
    }
    const s = String(v).toLowerCase().trim();
    let m = /^(\d{1,2})\s*(?:h+|:|\.)\s*(\d{2})?/.exec(s);
    if (m && +m[1] < 24) return pad2(m[1]) + ':' + pad2(m[2] && +m[2] < 60 ? m[2] : 0);
    m = /^(\d{3,4})$/.exec(s);
    if (m) { const n = +m[1]; if (Math.floor(n / 100) < 24 && n % 100 < 60) return pad2(Math.floor(n / 100)) + ':' + pad2(n % 100); }
    return null;
  },
  str(v) { return v == null ? '' : this.isDT(v) ? [v.date, v.time].filter(Boolean).join(' ') : String(v).trim(); }
};
