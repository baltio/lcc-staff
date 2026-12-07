/* Plan du navire (zones de LCC Sentinel) : zoom, déplacement, sélection d'un local, épingles */
'use strict';

const Zones = {
  byDeck: null,
  init() {
    if (this.byDeck) return;
    this.byDeck = {};
    (window.LCC_ZONES || []).forEach((z, i) => {
      z.key = z.id + '#' + i;
      (this.byDeck[z.d] = this.byDeck[z.d] || []).push(z);
    });
  },
  all() { this.init(); return window.LCC_ZONES || []; },
  deckZones(d) { this.init(); return this.byDeck[d] || []; },
  find(key) { this.init(); return this.all().find(z => z.key === key); },
  /* plan space of a cabin number ('617' → zone "cabin 617") */
  cabin(n) {
    if (!this._cab) { this._cab = {}; this.all().forEach(z => { const m = /^cabin\s+(\d{3})\b/i.exec(z.n); if (m && !this._cab[m[1]]) this._cab[m[1]] = z; }); }
    return this._cab[String(n)] || null;
  },
  /* location object of a zone (centre of the space) */
  locOf(z, precision = '') { const [x, y] = this.center(z); return { deck: z.d, x: Math.round(x), y: Math.round(y), zoneKey: z.key, zoneId: z.id, zoneName: z.n, mvz: z.m, type: z.t, precision }; },
  hit(deck, x, y) {
    const zs = this.deckZones(deck);
    let best = null, bestArea = Infinity;
    for (const z of zs) {
      if (pointInPoly(x, y, z.p)) {
        const a = polyArea(z.p);
        if (a < bestArea) { best = z; bestArea = a; }
      }
    }
    return best;
  },
  center(z) {
    let x = 0, y = 0; z.p.forEach(p => { x += p[0]; y += p[1]; });
    return [x / z.p.length, y / z.p.length];
  },
  search(q) {
    q = norm(q);
    if (!q) return [];
    return this.all().filter(z => norm(z.n + ' ' + z.id + ' ' + DECK_LABEL(z.d) + ' mvz' + z.m).includes(q)).slice(0, 40);
  },
  typeLabel(t) {
    return ({ technical: 'Technical', machinery: 'Machinery', stairway: 'Stairway', outdoor: 'Outdoor', public: 'Public', galley: 'Galley', bridge: 'Bridge', accommodation: 'Cabin / accommodation', storage: 'Storage', service: 'Service' })[t] || t;
  }
};
function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function pointInPoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}
function polyArea(p) { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]); return Math.abs(a / 2); }
function prioColor(p) { return getComputedStyle(document.documentElement).getPropertyValue('--pr-' + p).trim() || '#1d5fa0'; }

/* Plan view.
   mode 'pick': choose a location (onPick({zone, deck, x, y}))
   mode 'overview': show jobs (pins), onPin(id), onZone(zone, x, y) */
class PlanView {
  constructor(container, opts = {}) {
    this.c = container;
    this.o = Object.assign({ mode: 'overview', deck: 'DK04', pins: [], selection: null }, opts);
    this.deck = (this.o.selection && this.o.selection.deck) || this.o.deck;
    if (!window.LCC_DECKS[this.deck]) this.deck = Pack.decks().includes('DK04') ? 'DK04' : Pack.decks()[0];
    this.s = 1; this.tx = 0; this.ty = 0;
    this.pointers = new Map();
    this.render();
  }
  render() {
    const counts = {};
    this.o.pins.forEach(p => counts[p.deck] = (counts[p.deck] || 0) + 1);
    this.c.innerHTML = `
      <div class="plan-wrap">
        <div class="row">
          <input type="search" class="grow plan-search" placeholder="Search a space (e.g. laundry, 4.12, galley…)" aria-label="Search a space">
        </div>
        <div class="zone-results" hidden></div>
        <div class="deck-tabs" role="tablist">${Pack.decks().slice().reverse().map(d => `<button data-deck="${d}" class="${d === this.deck ? 'on' : ''}">${d === 'DKDB' ? '00' : d.replace(/^DK/, '')}<span class="n">${counts[d] ? counts[d] + ' ●' : '&nbsp;'}</span></button>`).join('')}</div>
        <div class="plan-vp">
          <div class="plan-bow">BOW ▶</div>
          <div class="plan-zoom"><button data-z="in" aria-label="Zoom in">+</button><button data-z="out" aria-label="Zoom out">−</button><button data-z="fit" aria-label="Fit">⤢</button></div>
          <div class="plan-stage"><img alt="Plan ${esc(DECK_LABEL(this.deck))}"><svg></svg></div>
        </div>
        <div class="plan-info small"></div>
      </div>`;
    this.vp = $('.plan-vp', this.c);
    this.stage = $('.plan-stage', this.c);
    this.img = $('img', this.stage);
    this.svg = $('svg', this.stage);
    this.info = $('.plan-info', this.c);
    $$('.deck-tabs button', this.c).forEach(b => b.onclick = () => this.setDeck(b.dataset.deck));
    $$('.plan-zoom button', this.c).forEach(b => b.onclick = () => {
      const r = this.vp.getBoundingClientRect();
      if (b.dataset.z === 'fit') this.fit(); else this.zoomAt(r.width / 2, r.height / 2, b.dataset.z === 'in' ? 1.6 : 1 / 1.6);
    });
    const search = $('.plan-search', this.c), res = $('.zone-results', this.c);
    search.oninput = () => {
      const list = Zones.search(search.value);
      res.hidden = !search.value;
      res.innerHTML = list.length ? list.map(z => `<button data-k="${esc(z.key)}"><b>${esc(z.n)}</b><span class="muted small">${DECK_LABEL(z.d)} · MVZ ${z.m}</span></button>`).join('') : '<div class="muted small" style="padding:.6rem">No space found</div>';
      $$('button', res).forEach(b => b.onclick = () => {
        const z = Zones.find(b.dataset.k);
        res.hidden = true; search.value = '';
        this.setDeck(z.d, () => { const [x, y] = Zones.center(z); this.focus(x, y, 2.2); this.selectZone(z, x, y); });
      });
    };
    this.bindGestures();
    this.loadDeck();
  }
  /* new set of pins (filters changed): keeps the deck and the zoom */
  setPins(pins) {
    this.o.pins = pins;
    const counts = {};
    pins.forEach(p => counts[p.deck] = (counts[p.deck] || 0) + 1);
    $$('.deck-tabs button', this.c).forEach(b => { $('.n', b).innerHTML = counts[b.dataset.deck] ? counts[b.dataset.deck] + ' ●' : '&nbsp;'; });
    this.drawOverlay(); this._zoneInfo = false; this.updateInfo();
  }
  setDeck(d, after) {
    if (d === this.deck) { after && after(); return; }
    this.deck = d;
    $$('.deck-tabs button', this.c).forEach(b => b.classList.toggle('on', b.dataset.deck === d));
    this.loadDeck(after);
  }
  loadDeck(after) {
    const meta = window.LCC_DECKS[this.deck];
    this.w = meta.w; this.h = meta.h;
    this.img.width = this.w; this.img.height = this.h;
    this.svg.setAttribute('width', this.w); this.svg.setAttribute('height', this.h);
    this.svg.setAttribute('viewBox', `0 0 ${this.w} ${this.h}`);
    let done = false;
    const go = () => { if (done) return; done = true; after && after(); };
    this.img.onload = go;
    this.img.src = Pack.img(this.deck);
    this.drawOverlay();
    this.updateInfo();
    requestAnimationFrame(() => {
      this.fit();
      const sel = this.o.selection;
      if (sel && sel.deck === this.deck && sel.x != null) this.focus(sel.x, sel.y, 2);
      if (this.img.complete) go();
    });
  }
  drawOverlay() {
    const zs = Zones.deckZones(this.deck);
    const pinZones = new Set(this.o.pins.filter(p => p.deck === this.deck).map(p => p.zoneId));
    const sel = this.o.selection;
    let html = zs.map(z => `<polygon class="zone ${pinZones.has(z.id) ? 'has' : ''} ${sel && sel.zoneKey === z.key ? 'hl' : ''}" data-k="${esc(z.key)}" points="${z.p.map(p => p.join(',')).join(' ')}"/>`).join('');
    const r = Math.max(10, 16 / Math.sqrt(this.s || 1));
    this.o.pins.filter(p => p.deck === this.deck && p.x != null).forEach(p => {
      html += `<g class="plan-pin" data-id="${esc(p.id)}" transform="translate(${p.x},${p.y})${this.rot ? ' rotate(90)' : ''}">
        <circle r="${r * 1.7}" fill="transparent"/>
        <path d="M0,0 C-${r},-${r * 1.2} -${r},-${r * 2.4} 0,-${r * 2.4} C${r},-${r * 2.4} ${r},-${r * 1.2} 0,0Z" fill="${prioColor(p.prio)}" stroke="#fff" stroke-width="${r / 5}"/>
        <circle cy="-${r * 1.55}" r="${r / 2.6}" fill="#fff"/>${p.label ? `<text y="-${r * 2.7}" text-anchor="middle" font-size="${r * 1.05}" font-weight="700" fill="#0b2545" stroke="#fff" stroke-width="${r / 4}" paint-order="stroke">${esc(p.label)}</text>` : ''}</g>`;
    });
    if (sel && sel.deck === this.deck && sel.x != null) {
      html += `<g transform="translate(${sel.x},${sel.y})"><circle r="${r * 2.2}" fill="rgba(198,40,40,.18)" stroke="#c62828" stroke-width="${r / 4}"/><circle r="${r / 2}" fill="#c62828"/></g>`;
    }
    this.svg.innerHTML = html;
  }
  updateInfo() {
    const sel = this.o.selection;
    const n = this.o.pins.filter(p => p.deck === this.deck).length;
    if (this.o.mode === 'pick') {
      this.info.innerHTML = sel && sel.zoneName ? `📍 <b>${esc(sel.zoneName)}</b> — ${DECK_LABEL(sel.deck)}, MVZ ${sel.mvz ?? '?'}` : `<span class="muted">Tap the plan where the problem is. ${DECK_LABEL(this.deck)}.</span>`;
    } else if (!this._zoneInfo) {
      this.info.innerHTML = `<span class="muted">${DECK_LABEL(this.deck)} — ${n} job(s) shown. Tap a pin or a space.</span>`;
    }
  }
  /* Écran en portrait (téléphone) : le plan est tourné de 90°, l'avant du navire en haut.
     tx, ty = coin haut-gauche du plan affiché, dans la fenêtre. */
  updateRot() {
    const r = this.vp.getBoundingClientRect();
    const rot = r.height > r.width * 1.15;
    const changed = rot !== this.rot;
    this.rot = rot;
    const bow = $('.plan-bow', this.c);
    if (bow) bow.textContent = rot ? '▲ BOW' : 'BOW ▶';
    return changed;
  }
  dims() { return this.rot ? [this.h * this.s, this.w * this.s] : [this.w * this.s, this.h * this.s]; }
  fwd(x, y) { return this.rot ? [y * this.s, (this.w - x) * this.s] : [x * this.s, y * this.s]; }
  apply() {
    this.stage.style.transform = this.rot
      ? `translate(${this.tx}px,${this.ty + this.w * this.s}px) rotate(-90deg) scale(${this.s})`
      : `translate(${this.tx}px,${this.ty}px) scale(${this.s})`;
  }
  clamp() {
    const r = this.vp.getBoundingClientRect();
    const [W, H] = this.dims();
    const m = 60;
    this.tx = W < r.width ? (r.width - W) / 2 : Math.min(m, Math.max(r.width - W - m, this.tx));
    this.ty = H < r.height ? (r.height - H) / 2 : Math.min(m, Math.max(r.height - H - m, this.ty));
  }
  fit() {
    const r = this.vp.getBoundingClientRect();
    if (!r.width) return;
    if (this.updateRot()) this._bucket = null;
    this.minS = this.rot ? Math.min(r.width / this.h, r.height / this.w) : Math.min(r.width / this.w, r.height / this.h);
    this.s = this.minS;
    this.clamp(); this.apply(); this.redrawPinsIfNeeded();
  }
  focus(x, y, s) {
    const r = this.vp.getBoundingClientRect();
    this.s = Math.min(4, Math.max(this.minS || 0.1, s));
    const [fx, fy] = this.fwd(x, y);
    this.tx = r.width / 2 - fx; this.ty = r.height / 2 - fy;
    this.clamp(); this.apply(); this.redrawPinsIfNeeded();
  }
  zoomAt(cx, cy, f) {
    const r = this.vp.getBoundingClientRect();
    const [px, py] = this.toPlan(cx + r.left, cy + r.top);
    this.s = Math.min(4, Math.max((this.minS || 0.1) * 0.9, this.s * f));
    const [fx, fy] = this.fwd(px, py);
    this.tx = cx - fx; this.ty = cy - fy;
    this.clamp(); this.apply(); this.redrawPinsIfNeeded();
  }
  redrawPinsIfNeeded() {
    const bucket = Math.round(Math.log2(this.s) * 2);
    if (bucket !== this._bucket) { this._bucket = bucket; this.drawOverlay(); }
  }
  toPlan(clientX, clientY) {
    const r = this.vp.getBoundingClientRect();
    const lx = (clientX - r.left - this.tx) / this.s, ly = (clientY - r.top - this.ty) / this.s;
    return this.rot ? [this.w - ly, lx] : [lx, ly];
  }
  bindGestures() {
    const vp = this.vp;
    let start = null, pinch = null;
    vp.addEventListener('pointerdown', e => {
      if (e.target.closest('.plan-zoom')) return;
      vp.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 1) start = { x: e.clientX, y: e.clientY, tx: this.tx, ty: this.ty, t: Date.now(), moved: false, target: e.target };
      if (this.pointers.size === 2) {
        const [a, b] = Array.from(this.pointers.values());
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: this.s };
        if (start) start.moved = true;
      }
    });
    vp.addEventListener('pointermove', e => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 2 && pinch) {
        const [a, b] = Array.from(this.pointers.values());
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const r = vp.getBoundingClientRect();
        const cx = (a.x + b.x) / 2 - r.left, cy = (a.y + b.y) / 2 - r.top;
        this.zoomAt(cx, cy, (pinch.s * d / pinch.d) / this.s);
      } else if (this.pointers.size === 1 && start) {
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (Math.abs(dx) + Math.abs(dy) > 8) start.moved = true;
        if (start.moved) { this.tx = start.tx + dx; this.ty = start.ty + dy; this.clamp(); this.apply(); }
      }
    });
    const end = e => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) pinch = null;
      if (this.pointers.size === 0 && start) {
        if (!start.moved && Date.now() - start.t < 500 && e.type === 'pointerup') this.tap(e.clientX, e.clientY, start.target);
        start = null;
      }
    };
    vp.addEventListener('pointerup', end);
    vp.addEventListener('pointercancel', end);
    vp.addEventListener('wheel', e => {
      e.preventDefault();
      const r = vp.getBoundingClientRect();
      this.zoomAt(e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? 1.2 : 1 / 1.2);
    }, { passive: false });
    vp.addEventListener('dblclick', e => { const r = vp.getBoundingClientRect(); this.zoomAt(e.clientX - r.left, e.clientY - r.top, 2); });
    this._ro = new ResizeObserver(() => {
      if (!this.w) return;
      const r = this.vp.getBoundingClientRect();
      const wasRot = this.rot;
      if ((r.height > r.width * 1.15) !== wasRot || this.s <= (this.minS || 0) * 1.01) this.fit();
    });
    this._ro.observe(vp);
  }
  tap(cx, cy, target) {
    const pin = target && target.closest && target.closest('.plan-pin');
    if (pin && this.o.mode === 'overview') { this.o.onPin && this.o.onPin(pin.dataset.id); return; }
    const [x, y] = this.toPlan(cx, cy);
    if (x < 0 || y < 0 || x > this.w || y > this.h) return;
    const z = Zones.hit(this.deck, x, y);
    this.selectZone(z, x, y);
  }
  selectZone(z, x, y) {
    if (this.o.mode === 'pick') {
      this.o.selection = { deck: this.deck, x: Math.round(x), y: Math.round(y), zoneKey: z ? z.key : null, zoneId: z ? z.id : null, zoneName: z ? z.n : 'Outside listed spaces — ' + DECK_LABEL(this.deck), mvz: z ? z.m : null, type: z ? z.t : null };
      this.drawOverlay(); this.updateInfo();
      this.o.onPick && this.o.onPick(this.o.selection);
    } else {
      this.o.selection = z ? { deck: this.deck, zoneKey: z.key } : null;
      this.drawOverlay();
      this._zoneInfo = !!z;
      this.o.onZone && this.o.onZone(z, Math.round(x), Math.round(y), this.deck);
      if (!z) { this._zoneInfo = false; this.updateInfo(); }
    }
  }
  destroy() { this._ro && this._ro.disconnect(); }
}

/* Image (dataURL) d'un extrait du plan centré sur l'emplacement : pour fiches, PDF et Word.
   marks : autres lieux du job sur ce pont (cabines, locaux) — surlignés en bleu, l'image est cadrée pour tous les montrer */
async function planSnapshot(lieu, { w = 900, h = 380, scale = 1.1, marks = [] } = {}) {
  const pt = lieu && lieu.x != null;
  if (!lieu || !lieu.deck || (!pt && !marks.length)) return null;
  try {
    if (!Pack.img(lieu.deck)) return null;
    const img = await loadImage(Pack.img(lieu.deck));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    const z = lieu.zoneKey ? Zones.find(lieu.zoneKey) : null;
    let cx = pt ? lieu.x : 0, cy = pt ? lieu.y : 0;
    if (marks.length) {
      const P = marks.flatMap(m => m.z.p).concat(z ? z.p : []).concat(pt ? [[lieu.x, lieu.y]] : []);
      const x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0])), y0 = Math.min(...P.map(p => p[1])), y1 = Math.max(...P.map(p => p[1]));
      scale = Math.min(scale, (w - 80) / Math.max(1, x1 - x0), (h - 100) / Math.max(1, y1 - y0));
      cx = (x0 + x1) / 2; cy = (y0 + y1) / 2;
    }
    const ox = w / 2 - cx * scale, oy = (h - 30) / 2 - cy * scale + (marks.length ? 0 : 15);
    g.drawImage(img, ox, oy, img.naturalWidth * scale, img.naturalHeight * scale);
    const poly = (zz, fill, stroke) => {
      g.beginPath(); zz.p.forEach((p, i) => { const X = ox + p[0] * scale, Y = oy + p[1] * scale; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath();
      g.fillStyle = fill; g.fill(); g.lineWidth = 3; g.strokeStyle = stroke; g.stroke();
    };
    marks.forEach(m => poly(m.z, 'rgba(29,95,160,.30)', '#1d5fa0'));
    if (z) poly(z, 'rgba(255,193,7,.28)', '#e0a000');
    g.font = '700 14px Barlow, Arial'; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.lineJoin = 'round';
    marks.forEach(m => {
      const [mx, my] = Zones.center(m.z), X = ox + mx * scale, Y = oy + my * scale;
      g.beginPath(); g.arc(X, Y, 5, 0, Math.PI * 2); g.fillStyle = '#1d5fa0'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
      if (m.label) { g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText(m.label, X, Y - 7); g.fillStyle = '#0b2545'; g.fillText(m.label, X, Y - 7); }
    });
    g.textAlign = 'start';
    if (pt) {
      const X = ox + lieu.x * scale, Y = oy + lieu.y * scale, R = marks.length ? 14 : 22;
      g.beginPath(); g.arc(X, Y, R, 0, Math.PI * 2); g.fillStyle = 'rgba(198,40,40,.2)'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#c62828'; g.stroke();
      g.beginPath(); g.arc(X, Y, 6, 0, Math.PI * 2); g.fillStyle = '#c62828'; g.fill();
    }
    g.fillStyle = 'rgba(11,37,69,.85)'; g.fillRect(0, h - 30, w, 30);
    g.fillStyle = '#fff'; g.font = '600 16px Barlow, Arial'; g.textBaseline = 'middle';
    const cap = pt ? I18n.tr((lieu.zoneName || '') + ' — ' + DECK_LABEL(lieu.deck)) + (lieu.mvz ? ' — MVZ ' + lieu.mvz : '') + (marks.length ? ' + ' + marks.length + ' ' + I18n.tr('other place(s)') : '')
      : I18n.tr(DECK_LABEL(lieu.deck)) + ' — ' + marks.length + ' ' + I18n.tr('place(s)');
    g.fillText(cap, 10, h - 15);
    return c.toDataURL('image/jpeg', 0.85);
  } catch (e) { console.warn(e); return null; }
}

/* every place of a job found on the plan: the location's space, the other cabins, the other spaces */
function jobPlanMarks(j) {
  const out = [], seen = new Set();
  if (!Pack.available()) return out;
  const add = (z, main, label) => { if (z && !seen.has(z.key)) { seen.add(z.key); out.push({ z, deck: z.d, main, label }); } };
  if (j.loc && j.loc.zoneKey) add(Zones.find(j.loc.zoneKey), true, '');
  jobCabins(j).forEach(n => add(Zones.cabin(n), false, String(n)));
  (j.spaces || []).forEach(s => add(Zones.all().find(z => z.id === s.zoneId && (!s.deck || z.d === s.deck)), false, (s.name || '').length <= 22 ? s.name || '' : ''));
  return out;
}

/* one plan extract per deck concerned by the job (location's deck first), all its places marked */
async function planSnapshots(j, opts = {}) {
  const marks = jobPlanMarks(j);
  const L = j.loc && j.loc.deck && j.loc.x != null ? j.loc : null;
  const decks = [...new Set([L && L.deck].concat(marks.map(m => m.deck)).filter(Boolean))];
  const out = [];
  for (const d of decks) {
    const src = await planSnapshot(L && L.deck === d ? L : { deck: d }, Object.assign({}, opts, { marks: marks.filter(m => m.deck === d && !m.main) }));
    if (src) out.push({ deck: d, src });
  }
  return out;
}

function lieuText(l) {
  if (!l) return '';
  return (l.zoneName || '') + (l.deck ? ' — ' + DECK_LABEL(l.deck) : '') + (l.mvz ? ' / MVZ ' + l.mvz : '') + (l.precision ? ' — ' + l.precision : '');
}
