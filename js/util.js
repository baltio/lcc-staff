/* Utilities */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

function uid(prefix = '') {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function nowISO() { return new Date().toISOString(); }
function pad2(n) { return String(n).padStart(2, '0'); }
function toISODate(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function todayISO() { return toISODate(new Date()); }
function parseDate(s) {
  if (!s) return null;
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}
function addDays(s, n) { const d = parseDate(s); d.setDate(d.getDate() + n); return toISODate(d); }
function addInterval(s, n, unit) {
  const d = parseDate(s);
  n = Number(n) || 1;
  if (unit === 'j') d.setDate(d.getDate() + n);
  else if (unit === 's') d.setDate(d.getDate() + 7 * n);
  else if (unit === 'm') d.setMonth(d.getMonth() + n);
  else if (unit === 'a') d.setFullYear(d.getFullYear() + n);
  return toISODate(d);
}
function daysBetween(a, b) { return Math.round((parseDate(b) - parseDate(a)) / 864e5); }
function fmtDate(s, opts) {
  if (!s) return '—';
  const d = parseDate(s);
  return d.toLocaleDateString(I18n.locale(), opts || { day: '2-digit', month: 'short', year: 'numeric' });
}
function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString(I18n.locale(), { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}
function localDateTimeValue(d) { // pour <input type=datetime-local>
  return toISODate(d) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}
function isoWeek(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = (d.getDay() + 6) % 7; // lundi = 0
  const monday = new Date(d); monday.setDate(d.getDate() - day);
  const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
  const th = new Date(monday); th.setDate(monday.getDate() + 3);
  const firstTh = new Date(th.getFullYear(), 0, 4);
  const week = 1 + Math.round(((th - firstTh) / 864e5 - 3 + ((firstTh.getDay() + 6) % 7)) / 7);
  return { year: th.getFullYear(), week, start: toISODate(monday), end: toISODate(sunday) };
}
function debounce(fn, ms) {
  let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}
function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
function fmtSize(n) {
  if (n == null) return '';
  if (n < 1024) return n + ' B';
  if (n < 1048576) return (n / 1024).toFixed(0) + ' KB';
  return (n / 1048576).toFixed(1) + ' MB';
}
/* text typed by the crew: never translated */
function ut(s) { return `<span translate="no">${esc(s)}</span>`; }
function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
function toast(msg, type = '', ms = 3200) {
  const root = $('#toast-root');
  const t = el(`<div class="toast ${type}">${esc(msg)}</div>`);
  root.appendChild(t);
  setTimeout(() => t.remove(), ms);
}
function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
function safeFileName(s) {
  return String(s || 'document').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^\w\- .]+/g, '_').replace(/\s+/g, '_').slice(0, 80);
}
function blobToDataURL(blob) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
}
function dataURLToBlob(url) {
  const [h, b] = url.split(',');
  const mime = h.match(/:(.*?);/)[1];
  const bin = atob(b); const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}
function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
/* Réduit une photo (max 1920 px) en JPEG pour économiser la place */
async function compressImage(file, max = 1920, q = 0.82) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    let w = img.naturalWidth, h = img.naturalHeight;
    const s = Math.min(1, max / Math.max(w, h));
    w = Math.round(w * s); h = Math.round(h * s);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    return await new Promise(r => c.toBlob(r, 'image/jpeg', q));
  } finally { URL.revokeObjectURL(url); }
}
function pickFiles({ accept = '', multiple = false, capture = null } = {}) {
  return new Promise(resolve => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = accept; i.multiple = multiple;
    if (capture) i.setAttribute('capture', capture);
    i.style.display = 'none';
    i.onchange = () => { resolve(Array.from(i.files || [])); i.remove(); };
    document.body.appendChild(i);
    i.click();
  });
}

/* ---------- Modale ---------- */
function openModal({ title = '', body = '', actions = [], cls = '', onClose } = {}) {
  const root = $('#modal-root');
  const bg = el(`<div class="modal-bg"><div class="modal ${cls}" role="dialog" aria-modal="true">${title ? `<h2>${esc(title)}</h2>` : ''}<div class="mbody"></div><div class="actions"></div></div></div>`);
  const m = bg.firstElementChild;
  const mb = $('.mbody', m);
  if (typeof body === 'string') mb.innerHTML = body; else if (body) mb.appendChild(body);
  const close = () => { bg.remove(); onClose && onClose(); };
  const act = $('.actions', m);
  if (!actions.length) act.remove();
  actions.forEach(a => {
    const b = el(`<button class="btn ${a.cls || ''}">${esc(a.label)}</button>`);
    b.onclick = async () => { const r = a.onClick ? await a.onClick(m) : undefined; if (r !== false) close(); };
    act.appendChild(b);
  });
  bg.addEventListener('mousedown', e => { if (e.target === bg) close(); });
  root.appendChild(bg);
  const f = $('input,select,textarea', mb); if (f && !('ontouchstart' in window)) setTimeout(() => f.focus(), 50);
  return { el: m, close };
}
function confirmBox(msg, okLabel = 'Confirm', danger = false) {
  return new Promise(res => {
    openModal({ title: 'Please confirm', body: `<p>${esc(msg)}</p>`, onClose: () => res(false),
      actions: [{ label: 'Cancel', onClick: () => res(false) }, { label: okLabel, cls: danger ? 'danger' : 'primary', onClick: () => { res(true); } }] });
  });
}
function promptBox(title, value = '', { multiline = false, placeholder = '' } = {}) {
  return new Promise(res => {
    let done = false;
    const body = multiline ? `<div class="with-mic"><textarea id="pb-in" placeholder="${esc(placeholder)}">${esc(value)}</textarea></div>` : `<input type="text" id="pb-in" value="${esc(value)}" placeholder="${esc(placeholder)}">`;
    const m = openModal({ title, body, onClose: () => { if (!done) res(null); },
      actions: [{ label: 'Cancel' }, { label: 'OK', cls: 'primary', onClick: (mm) => { done = true; res($('#pb-in', mm).value); } }] });
    if (multiline) attachMic($('#pb-in', m.el));
  });
}

/* ---------- Dictée vocale ---------- */
const Speech = {
  Rec: window.SpeechRecognition || window.webkitSpeechRecognition,
  active: null,
  get supported() { return !!this.Rec; }
};
function attachMic(field) {
  if (!field) return;
  const wrap = field.parentElement.classList.contains('with-mic') ? field.parentElement : (() => {
    const w = document.createElement('div'); w.className = 'with-mic'; field.replaceWith(w); w.appendChild(field); return w;
  })();
  if (!Speech.supported) return;
  if ($('.mic', wrap)) return;
  const b = el('<button type="button" class="mic" title="Voice dictation" aria-label="Voice dictation">🎤</button>');
  wrap.appendChild(b);
  b.onclick = () => {
    if (Speech.active && Speech.active.btn === b) { Speech.active.rec.stop(); return; }
    if (Speech.active) Speech.active.rec.stop();
    const rec = new Speech.Rec();
    rec.lang = (Settings.get('dictLang') || I18n.locale());
    rec.continuous = true; rec.interimResults = true;
    const start = field.value; let finals = '';
    rec.onresult = e => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finals += r[0].transcript; else interim += r[0].transcript;
      }
      const sep = start && !/\s$/.test(start) ? ' ' : '';
      let txt = (finals + interim).trim();
      if (txt && !start) txt = txt[0].toUpperCase() + txt.slice(1);
      field.value = start + (txt ? sep + txt : '');
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    rec.onerror = e => {
      if (e.error === 'not-allowed') toast('Microphone blocked: allow the microphone in Chrome.', 'err');
      else if (e.error === 'network') toast('Dictation is not available offline on this device.', 'err');
      else if (e.error !== 'aborted' && e.error !== 'no-speech') toast('Dictation: ' + e.error, 'err');
    };
    rec.onend = () => { b.classList.remove('rec'); if (Speech.active && Speech.active.rec === rec) Speech.active = null; };
    Speech.active = { rec, btn: b };
    b.classList.add('rec');
    try { rec.start(); } catch (e) { b.classList.remove('rec'); }
  };
}

/* ISO date → value of an <input type=datetime-local> (device local time) */
function localDT(iso) { const d = new Date(iso || Date.now()); if (isNaN(d)) return ''; const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; }
