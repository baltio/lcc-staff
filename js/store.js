/* Data model: jobs, crew profiles, permissions */
'use strict';

const APP_VERSION = '2.17.0';
const APP_NAME = 'LCC Maintenance';
const DATA_FORMAT = 2;

/* Profiles: what each user can see and do */
const PROFILES = {
  manager: { label: 'Manager', ico: '★', svg: 'star' },
  service: { label: 'Service', ico: '🛎', svg: 'bell' },
  technician: { label: 'Technician', ico: '🛠', svg: 'wrench' }
};
/* Functions on board → profile + default icon */
const FUNCTIONS = {
  staff_captain: { label: 'Staff Captain', profile: 'manager', ico: '⚓', svg: 'helm' },
  chief_engineer: { label: 'Chief Engineer', profile: 'manager', ico: '⚙️', svg: 'propeller' },
  hotel_manager: { label: 'Hotel Manager', profile: 'manager', ico: '🏨', svg: 'keys' },
  chief_elec: { label: 'Chief Electrician', profile: 'manager', ico: '⚡', svg: 'bolt' },
  hotel_engineer: { label: 'Hotel Engineer', profile: 'manager', ico: '🔧', svg: 'valve' },
  admin: { label: 'Admin', profile: 'manager', ico: '🔑', svg: 'compass' },
  reception: { label: 'Reception', profile: 'service', ico: '🛎️', svg: 'bell' },
  housekeeping: { label: 'Housekeeping', profile: 'service', ico: '🛏️', svg: 'bed' },
  restaurant: { label: 'Restaurant Manager', profile: 'service', ico: '🍽️', svg: 'dining' },
  spa: { label: 'SPA', profile: 'service', ico: '💆', svg: 'lotus' },
  bar: { label: 'Bar', profile: 'service', ico: '🍸', svg: 'cocktail' },
  cook: { label: 'Galley (Cook)', profile: 'service', ico: '👨‍🍳', svg: 'chefhat' },
  carpenter: { label: 'Carpenter', profile: 'technician', ico: '🔨', svg: 'hammer' },
  electrician: { label: 'Electrician', profile: 'technician', ico: '💡', svg: 'plug' },
  plumber: { label: 'Plumber', profile: 'technician', ico: '🚰', svg: 'faucet' },
  electronician: { label: 'Electronician', profile: 'technician', ico: '📡', svg: 'chip' },
  reefer: { label: 'Reeferman', profile: 'technician', ico: '❄️', svg: 'snowflake' },
  it: { label: 'IT (Computer officer)', profile: 'technician', ico: '💻', svg: 'laptop' },
  bosun: { label: 'Bosco', profile: 'technician', ico: '⛓️', svg: 'anchor' },
  safety: { label: 'Safety Officer', profile: 'technician', ico: '🦺', svg: 'lifebuoy' },
  security: { label: 'Security Officer', profile: 'technician', ico: '🛡️', svg: 'shieldlock' },
  environment: { label: 'Environment Officer', profile: 'technician', ico: '🌿', svg: 'leaf' },
  hk_tech: { label: 'Housekeeping', profile: 'technician', ico: '🧹', svg: 'bed' }
};
/* former functions: the OSSEO profile was split (2.10.0) — the existing profile (and its PIN) and its jobs go to the Security Officer */
const FUNC_RENAMED = { osseo: 'security' };
const FUNC_SPLIT = { osseo: ['security', 'environment'] };
/* starting crew: one profile per function (names personalised later by a manager) */
const DEFAULT_NAMES = { staff_captain: 'Emerick LE MOUEL', chief_engineer: 'Richard VITO', hotel_manager: 'Jean-Lou RODOT', admin: 'Loïc JUGAULT' };
/* managers allowed to manage profiles, PINs and devices */
const ADMIN_FUNCS = ['staff_captain', 'chief_engineer', 'admin'];
const TRADES = Object.keys(FUNCTIONS).filter(k => FUNCTIONS[k].profile === 'technician');
/* Managers see every job, but by default they follow these trades (null = overview of everything).
   A manager can change it per person in Crew & PINs (user.scope). */
const MANAGER_SCOPE = {
  staff_captain: ['carpenter', 'bosun', 'safety', 'security', 'environment'],
  chief_engineer: ['electrician', 'electronician', 'plumber', 'reefer', 'it'],
  hotel_manager: null,
  chief_elec: ['electrician', 'electronician', 'it'],
  hotel_engineer: ['plumber', 'reefer'],
  admin: null
};
/* people who report a problem without being a profile of the app */
const REPORTERS = ['Guest', 'Crew member'];

/* Priorities, most urgent first. The colour (css --pr-<key>) is the colour of the job card. */
const PRIOS = {
  hzd: { label: 'HZD', long: 'Hotel Zero Defaut', rank: 0 },
  pax: { label: 'PAX', long: 'Passenger impact', rank: 1 },
  crew: { label: 'Crew', long: 'Crew impact', rank: 2 },
  high: { label: 'High', long: 'High', rank: 3 },
  medium: { label: 'Medium', long: 'Medium', rank: 4 },
  low: { label: 'Low', long: 'Low', rank: 5 }
};
const PRIO_KEYS = Object.keys(PRIOS);
/* Two layers: a category (required: HZD, PAX, Crew) then a level (optional, Low by default). */
const CATS = ['hzd', 'pax', 'crew'];
const LEVELS = ['high', 'medium', 'low'];
const jobCat = j => CATS.includes(j.cat) ? j.cat : CATS.includes(j.priority) ? j.priority : '';
const jobLevel = j => LEVELS.includes(j.priority) ? j.priority : 'low';
/* colour key: the category, else the level */
const prioKey = j => jobCat(j) || jobLevel(j);
const prioRank = j => (jobCat(j) ? CATS.indexOf(jobCat(j)) : 3) * 10 + LEVELS.indexOf(jobLevel(j));
const prioText = j => [jobCat(j) && PRIOS[jobCat(j)].label, I18n.tr(PRIOS[jobLevel(j)].label)].filter(Boolean).join(' · ');
/* Due: days after the report date */
const DUES = { asap: { label: 'ASAP', days: 0 }, d1: { label: '1 d', days: 1 }, d2: { label: '2 d', days: 2 }, d3: { label: '3 d', days: 3 }, d4: { label: '4 d', days: 4 }, d5: { label: '5 d', days: 5 }, d6: { label: '6 d', days: 6 }, d7: { label: '7 d+', days: 7 } };
const STATUSES = {
  created: { label: 'Created' },
  in_progress: { label: 'In progress' },
  on_hold: { label: 'On hold' },
  completed: { label: 'Completed' }
};
const TYPES = {
  problem: { label: 'Problem', ico: '⚠' },
  improvement: { label: 'Improvement', ico: '💡' },
  modification: { label: 'Modification', ico: '🔧' },
  patrol: { label: 'Patrol', ico: '🚶' },
  other: { label: 'Other', ico: '•' }
};
/* former types: defect → problem, inspection → patrol */
const jobType = j => ({ defect: 'problem', inspection: 'patrol' })[j.type] || (TYPES[j.type] ? j.type : 'other');
/* languages offered for passengers (free text also accepted) */
const PAX_LANGS = ['English', 'French', 'German', 'Spanish', 'Italian', 'Portuguese', 'Dutch', 'Russian', 'Chinese', 'Japanese', 'Arabic'];
const HOLD_REASONS = ['Waiting for spare part', 'Waiting for access / cabin occupied', 'Waiting for another trade', 'Waiting for port / shipyard', 'Needs manager decision', 'Other'];
const DECK_ORDER = ['DKDB', 'DK01', 'DK02', 'DK03', 'DK04', 'DK05', 'DK06', 'DK07', 'DK08', 'DK09', 'DK10'];
const DECK_LABEL = d => { const w = typeof I18n !== 'undefined' && I18n.lang === 'fr' ? 'Pont ' : 'Deck '; return !d ? '' : d === 'DKDB' ? w + '00' : /^DK\d+$/.test(d) ? w + d.slice(2) : d; };
const COLLECTIONS = ['jobs', 'users', 'blobIndex', 'shared'];
/* Work that cannot be done by the crew at sea: kept open, listed apart, never counted as overdue */
const EXT = {
  shipyard: { label: 'Technical stop', long: 'Technical stop / shipyard', ico: '🏗' },
  contractor: { label: 'Outside contractor', long: 'Needs an outside contractor', ico: '👷' }
};
const jobExt = j => j && j.ext && EXT[j.ext.kind] ? j.ext.kind : '';

/* ---------- Cabins: the cabin of the location, the passenger's cabin and the other cabins concerned ---------- */
function cabinOfLoc(l) { const m = l && /^\s*(?:cabin|cabine)\s+(\d{3})\b/i.exec(l.zoneName || ''); return m ? m[1] : ''; }
function parseCabins(text) { return [...new Set((String(text || '').match(/\b[2-9]\d{2}\b/g) || []))]; }
function jobCabins(j) {
  const s = new Set();
  const c = cabinOfLoc(j.loc); if (c) s.add(c);
  const p = String((j.pax && j.pax.cabin) || '').replace(/\D/g, ''); if (/^[2-9]\d\d$/.test(p)) s.add(p);
  (j.cabins || []).forEach(x => s.add(String(x)));
  return [...s].sort();
}
/* cabin numbers typed by hand: "445 443 410-420" (a range keeps the cabins that exist on the plan) */
function parseCabinRanges(text) {
  const out = [];
  String(text || '').replace(/\b([2-9]\d{2})\s*[-–à]\s*([2-9]\d{2})\b/g, (m, a, b) => {
    const lo = Math.min(+a, +b), hi = Math.max(+a, +b);
    if (hi - lo <= 120) for (let n = lo; n <= hi; n++) { const k = String(n); if (typeof Pack !== 'undefined' && Pack.available() ? Zones.cabin(k) : true) out.push(k); }
    return ' ';
  }).replace(/\b[2-9]\d{2}\b/g, m => { out.push(m); return ' '; });
  return [...new Set(out)];
}
/* every place of a job: the main location, the other cabins, the other spaces. key: 'c:445' (cabin) or 'z:<zone id>' */
function jobPlaces(j) {
  const out = [], seen = new Set();
  const add = (key, label, deck) => { if (key && !seen.has(key)) { seen.add(key); out.push({ key, label, deck }); } };
  const lc = cabinOfLoc(j.loc);
  if (lc) add('c:' + lc, 'Cabin ' + lc, j.loc.deck);
  else if (j.loc && j.loc.zoneName) add(j.loc.zoneId ? 'z:' + j.loc.zoneId : 'l:' + norm(j.loc.zoneName), j.loc.zoneName, j.loc.deck);
  (j.cabins || []).forEach(n => { const z = typeof Zones !== 'undefined' && Pack.available() ? Zones.cabin(n) : null; add('c:' + n, 'Cabin ' + n, z ? z.d : ''); });
  (j.spaces || []).forEach(z => add('z:' + z.zoneId, z.name, z.deck));
  return out;
}
/* checklist: one line per place (option) + free tasks. Lines of a place that is removed go, unless already ticked. */
function syncChecklist(list, places, perPlace) {
  list = (list || []).slice();
  const keys = new Set(places.map(p => p.key));
  list = list.filter(i => !i.place || i.done || (perPlace && keys.has(i.place)));
  if (perPlace) places.forEach(p => { if (!list.some(i => i.place === p.key)) list.push({ id: uid('ck'), text: p.label, place: p.key, done: false, at: '', by: '' }); });
  const order = new Map(places.map((p, i) => [p.key, i]));
  return list.sort((a, b) => (a.place ? 0 : 1) - (b.place ? 0 : 1) || (order.get(a.place) ?? 999) - (order.get(b.place) ?? 999));
}
const ckDone = j => (j.checklist || []).filter(i => i.done).length;
/* every photo / file of a job (photos, annotated copies, journal and completion photos); deleted photos are left out unless asked */
function jobBlobIds(j, withDeleted = false) {
  const out = new Set(), idx = (typeof Store !== 'undefined' && Store.data && Store.data.blobIndex) || {};
  const walk = v => {
    if (!v) return;
    if (typeof v === 'string') { if (idx[v]) out.add(v); return; }
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (typeof v === 'object') { if (v.deleted === true && !withDeleted) return; Object.keys(v).forEach(k => walk(v[k])); }
  };
  Object.keys(j || {}).forEach(k => { if (k !== 'id') walk(j[k]); });
  return [...out];
}
const ckText = i => i.place ? I18n.tr(i.text) : i.text;

function emptyData() {
  const d = { format: DATA_FORMAT, rev: 0, updatedAt: nowISO() };
  COLLECTIONS.forEach(c => d[c] = {});
  return d;
}
function funcLabel(f) { return (FUNCTIONS[f] || {}).label || f || '—'; }
function funcShort(f) { return funcLabel(f).split(' (')[0]; }
/* A profile may have no personal name: the function is then shown. A name equal to the function counts as no name. */
function hasName(u) { if (!u || !u.name || !u.name.trim()) return false; const n = norm(u.name); return n !== norm(funcLabel(u.func)) && n !== norm(funcShort(u.func)); }
/* the function of a profile: its own title when a manager renamed it (Crew & PINs), else the label of the function */
/* the Staff Captain may keep a job out of the cruise report (job.noCruise): it stays in the app, the statistics and the backups */
function canHideFromCruise() { return !!(Auth.user && Auth.user.func === 'staff_captain'); }
function inCruiseReport(j) { return !j.noCruise; }
function userFunc(u) { return !u ? '—' : (u.title && String(u.title).trim()) || funcLabel(u.func); }
function uName(u) { return !u ? '—' : hasName(u) ? u.name : userFunc(u); }
/* second line under the name: the function, or the profile type when the function is already the title */
function uSub(u) { return !u ? '' : hasName(u) ? userFunc(u) : PROFILES[profileOf(u)].label; }
function funcIcon(f) { const F = FUNCTIONS[f] || {}; return (F.svg && ico(F.svg)) || F.ico || ico('user'); }
/* personal icon chosen by the user: 'svg:<name>' (drawn icon) or an emoji (older choice) */
function userIconHTML(i) { return i && i.startsWith('svg:') ? ico(i.slice(4)) : esc(i || ''); }
function profileOf(u) { return u ? ((FUNCTIONS[u.func] || {}).profile || 'service') : null; }

const Store = {
  data: null,
  listeners: new Set(),
  dirty: false,

  async load() {
    let d = await DB.get('data');
    if (!d) d = emptyData();
    COLLECTIONS.forEach(c => { if (!d[c]) d[c] = {}; });
    this.data = d;
    this.dirty = !!(await DB.get('dirty'));
    if (this.migrate()) { this.dirty = true; await DB.set('data', this.data); await DB.set('dirty', true); }
  },
  /* functions renamed or split since an older version: profiles, followed trades and jobs are updated */
  migrate() {
    let ch = false; const t = nowISO();
    Object.values(this.data.users || {}).forEach(u => {
      if (FUNC_RENAMED[u.func]) { u.func = FUNC_RENAMED[u.func]; u.updatedAt = t; ch = true; }
      if (Array.isArray(u.scope) && u.scope.some(s => FUNC_SPLIT[s])) { u.scope = [...new Set(u.scope.flatMap(s => FUNC_SPLIT[s] || [s]))]; u.updatedAt = t; ch = true; }
    });
    Object.values(this.data.jobs || {}).forEach(j => { if (FUNC_RENAMED[j.trade]) { j.trade = FUNC_RENAMED[j.trade]; j.updatedAt = t; ch = true; } });
    return ch;
  },
  save() {
    this.data.updatedAt = nowISO();
    this.dirty = true;
    DB.set('data', this.data);
    DB.set('dirty', true);
    this.emit();
    if (typeof Sync !== 'undefined') Sync.schedule();
  },
  /* Removes all data from this device (device unlinked). The ship plan is kept. */
  async wipeLocal() {
    this.data = emptyData();
    await DB.set('data', this.data);
    await DB.del('base');
    await DB.set('dirty', false);
    this.dirty = false;
    for (const k of await DB.blobKeys()) await DB.delBlob(k);
    Blobs.urls.forEach(u => URL.revokeObjectURL(u)); Blobs.urls.clear();
    ['lastSync', 'lastRev'].forEach(k => Settings.set(k, null));
    this.emit();
  },
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  emit() { this.listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); },

  /* ---------- Users ---------- */
  users({ all = false } = {}) {
    const order = Object.keys(FUNCTIONS);
    return Object.values(this.data.users).filter(u => !u.deleted && (all || u.active !== false))
      .sort((a, b) => order.indexOf(a.func) - order.indexOf(b.func) || (a.name || '').localeCompare(b.name || ''));
  },
  user(id) { return this.data.users[id]; },
  userName(id) { const u = this.data.users[id]; return u ? uName(u) : (id ? '(unknown)' : '—'); },
  userLabel(id) { const u = this.data.users[id]; if (!u) return '—'; const f = userFunc(u); return hasName(u) ? u.name + ' — ' + f : f; },
  saveUser(u) {
    const t = nowISO();
    if (!u.id) { u.id = uid('u'); u.createdAt = t; }
    u.updatedAt = t;
    this.data.users[u.id] = Object.assign({ name: '', func: 'reception', icon: '', photo: '', email: '', active: true }, u);
    this.save();
    return this.data.users[u.id];
  },
  techniciansOf(trade) { return this.users().filter(u => profileOf(u) === 'technician' && (!trade || u.func === trade)); },

  /* ---------- Jobs ---------- */
  jobs({ deleted = false } = {}) { return Object.values(this.data.jobs).filter(j => !!j.deleted === deleted && !j.purged); },
  job(id) { return this.data.jobs[id]; },
  nextNum() {
    const yy = String(new Date().getFullYear()).slice(2);
    let max = 0;
    Object.values(this.data.jobs).forEach(j => {
      const m = /^J(\d\d)-(\d+)$/.exec(j.num || '');
      if (m && m[1] === yy) max = Math.max(max, +m[2]);
    });
    return 'J' + yy + '-' + String(max + 1).padStart(3, '0');
  },
  entry(type, text, extra = {}) {
    const u = Auth.user;
    return Object.assign({ id: uid('j'), date: nowISO(), by: u ? u.id : '', author: u ? uName(u) : '', type, text }, extra);
  },
  dueDate(reportedAt, due) { return addDays((reportedAt || todayISO()).slice(0, 10), (DUES[due] || DUES.d7).days); },
  createJob(obj, { silent = false, journalText } = {}) {
    const t = nowISO();
    const j = Object.assign({
      id: uid('job'), num: this.nextNum(), title: '', trade: '', assignees: [], cat: '', priority: 'low', type: 'problem',
      photos: [], description: '', instructions: '', loc: null, reportedAt: t, createdBy: Auth.user ? Auth.user.id : '', reporter: Auth.user ? uName(Auth.user) : '', pax: null,
      due: 'd3', dueDate: null, status: 'created', hold: null, completion: null, verified: null,
      journal: [], deleted: false, createdAt: t
    }, obj);
    if (!j.dueDate) j.dueDate = this.dueDate(j.reportedAt, j.due);
    j.updatedAt = t;
    j.journal = [this.entry('created', journalText || 'Job reported')].concat(j.journal || []);
    this.data.jobs[j.id] = j;
    if (!silent) this.save();
    return j;
  },
  updateJob(id, patch) {
    const j = this.job(id); if (!j) return;
    const names = { title: 'title', type: 'type', description: 'description', instructions: 'instructions', loc: 'location', photos: 'photos', reporter: 'reported by', pax: 'passenger', cabins: 'cabins', spaces: 'places', hzd: 'HZD follow-up', hzdNotes: 'HZD comment', noCruise: 'Cruise report', checklist: 'checklist', ckPlaces: 'checklist', ext: 'technical stop / contractor' };
    const changed = [];
    Object.keys(patch).forEach(k => {
      if (JSON.stringify(j[k]) === JSON.stringify(patch[k])) return;
      if (k === 'priority') changed.push('priority ' + PRIOS[jobLevel(j)].label + ' → ' + PRIOS[patch[k]].label);
      else if (k === 'cat') { if (patch[k] === jobCat(j)) { j[k] = patch[k]; return; } changed.push('category ' + (jobCat(j) ? PRIOS[jobCat(j)].label : '—') + ' → ' + PRIOS[patch[k]].label); }
      else if (k === 'trade') changed.push('person in charge → ' + funcLabel(patch[k]));
      else if (k === 'assignees') changed.push('technicians → ' + (patch[k].map(x => this.userName(x)).join(', ') || 'none'));
      else if (k === 'dueDate') changed.push('due date ' + fmtDate(j.dueDate) + ' → ' + fmtDate(patch[k]));
      else if (names[k]) changed.push(names[k]);
      j[k] = patch[k];
    });
    if (!changed.length) return j;
    j.updatedAt = nowISO();
    j.journal.push(this.entry('edit', 'Changed: ' + changed.join(', ')));
    this.save();
    return j;
  },
  setStatus(id, status, text = '', extra = {}) {
    const j = this.job(id); if (!j || j.status === status) return;
    const old = j.status;
    j.status = status;
    if (old === 'on_hold' && j.hold) j.hold = Object.assign({}, j.hold, { ended: nowISO() });
    j.updatedAt = nowISO();
    j.journal.push(this.entry('status', STATUSES[old].label + ' → ' + STATUSES[status].label + (text ? '\n' + text : ''), extra));
    this.save();
  },
  /* A technician in charge opens a "Created" job: it goes "In progress" automatically */
  markSeen(j) {
    if (!j || j.deleted || j.status !== 'created' || !Auth.user || !this.isInCharge(j, Auth.user)) return false;
    this.setStatus(j.id, 'in_progress', 'Seen by ' + uName(Auth.user));
    return true;
  },
  putOnHold(id, hold) {
    const j = this.job(id); if (!j) return;
    const h = { reason: hold.reason, details: (hold.details || '').trim(), part: hold.part && hold.part.designation ? hold.part : null, eta: hold.eta || '', since: (j.status === 'on_hold' && j.hold && j.hold.since) || nowISO(), by: Auth.user ? Auth.user.id : '' };
    const old = j.status;
    j.hold = h; j.status = 'on_hold'; j.updatedAt = nowISO();
    j.journal.push(this.entry('status', (old !== 'on_hold' ? STATUSES[old].label + ' → On hold\n' : 'Hold updated\n') + this.holdText(h)));
    this.save();
  },
  holdText(h) {
    if (!h) return '';
    const p = h.part;
    return [I18n.tr(h.reason), h.details, p ? I18n.tr('Part:') + ' ' + [p.designation, p.supplier && I18n.tr('supplier') + ' ' + p.supplier, p.order && I18n.tr('order') + ' ' + p.order].filter(Boolean).join(' — ') : '', h.eta ? I18n.tr('Expected:') + ' ' + fmtDate(h.eta) : ''].filter(Boolean).join('\n');
  },
  paxText(p) { return p ? [p.name, p.cabin && I18n.tr('cabin') + ' ' + p.cabin, p.lang && I18n.tr('speaks') + ' ' + I18n.tr(p.lang)].filter(Boolean).join(' — ') : ''; },
  isHoldLate(j) { return j.status === 'on_hold' && j.hold && j.hold.eta && j.hold.eta < todayISO(); },
  complete(id, c) {
    const j = this.job(id); if (!j) return;
    j.completion = Object.assign({ date: nowISO(), by: Auth.user ? Auth.user.id : '' }, c);
    const old = j.status;
    j.status = 'completed'; j.verified = null; j.paxInformed = null; j.updatedAt = nowISO();
    j.journal.push(this.entry('completed', STATUSES[old].label + ' → Completed\n' + (c.work || '') + (c.parts ? '\nParts used: ' + c.parts : ''), c.photo ? { photo: c.photo } : {}));
    this.save();
  },
  verify(id, note = '') {
    const j = this.job(id); if (!j) return;
    j.verified = { date: nowISO(), by: Auth.user ? Auth.user.id : '', note };
    j.updatedAt = nowISO();
    j.journal.push(this.entry('verified', 'Checked by manager' + (note ? '\n' + note : '')));
    this.save();
  },
  reopen(id, reason) {
    const j = this.job(id); if (!j) return;
    j.status = 'in_progress'; j.verified = null; j.paxInformed = null; j.archived = null; j.updatedAt = nowISO();
    j.journal.push(this.entry('status', 'Reopened' + (reason ? '\n' + reason : '')));
    this.save();
  },
  /* passenger follow-up: Reception tells the guest the problem is fixed */
  paxInformed(id, note = '') {
    const j = this.job(id); if (!j) return;
    j.paxInformed = { date: nowISO(), by: Auth.user ? Auth.user.id : '', note };
    j.updatedAt = nowISO();
    j.journal.push(this.entry('comment', 'Guest informed' + (note ? '\n' + note : '')));
    this.save();
  },
  comment(id, text, photo = null) {
    const j = this.job(id); if (!j) return;
    j.journal.push(this.entry('comment', text, photo ? { photo } : {}));
    j.updatedAt = nowISO();
    this.save();
  },
  /* archive: a completed job leaves the lists (Jobs › Archive); its photos can be made smaller */
  archive(id, on = true, auto = false, save = true) {
    const j = this.job(id); if (!j || !!j.archived === on) return;
    j.archived = on ? { date: nowISO(), by: auto ? '' : (Auth.user ? Auth.user.id : '') } : null;
    j.updatedAt = nowISO();
    j.journal.push(this.entry('edit', on ? (auto ? 'Archived automatically' : 'Archived') : 'Taken out of the archive'));
    if (save) this.save();
  },
  /* keep: never deleted by the storage clean-up */
  setKeep(id, on) {
    const j = this.job(id); if (!j) return;
    j.keep = on ? { date: nowISO(), by: Auth.user ? Auth.user.id : '' } : null;
    j.updatedAt = nowISO();
    j.journal.push(this.entry('edit', on ? 'Kept: never deleted automatically' : 'No longer kept'));
    this.save();
  },
  /* storage clean-up: the job is emptied for good (only its number stays, so that numbers are never reused).
     Every field is blanked rather than removed, so that the change wins in the merge on the other devices. */
  purgeJob(id) {
    const j = this.job(id); if (!j) return;
    const blank = v => Array.isArray(v) ? [] : v && typeof v === 'object' ? null : typeof v === 'string' ? '' : typeof v === 'number' ? 0 : typeof v === 'boolean' ? false : null;
    Object.keys(j).forEach(k => { if (!['id', 'num', 'createdAt', 'reportedAt', 'status'].includes(k)) j[k] = blank(j[k]); });
    j.deleted = true; j.purged = nowISO(); j.updatedAt = nowISO();
  },
  isArchived(j) { return !!(j && j.archived) && !j.deleted; },

  /* who may put a job in the bin: a manager for a job still open; a completed job only the Admin, one year after its completion */
  canDelete(j) {
    if (!j || !Auth.user || !Auth.isManager()) return false;
    if (jobCat(j) === 'hzd') return HZD_DELETE.includes(Auth.user.func);
    if (j.status !== 'completed') return true;
    return Auth.user.func === 'admin' && !!j.completion && Date.now() - new Date(j.completion.date).getTime() >= 365 * 864e5;
  },
  softDelete(id, del = true) {
    const j = this.job(id); if (!j) return;
    if (del && !this.canDelete(j)) return;
    j.deleted = del; j.updatedAt = nowISO();
    j.journal.push(this.entry('edit', del ? 'Deleted' : 'Restored'));
    this.save();
  },

  /* technical stop / outside contractor (null = done on board) */
  setExt(id, ext) {
    const j = this.job(id); if (!j) return;
    const old = jobExt(j);
    j.ext = ext && EXT[ext.kind] ? { kind: ext.kind, note: (ext.note || '').trim(), date: nowISO(), by: Auth.user ? Auth.user.id : '' } : null;
    j.updatedAt = nowISO();
    j.journal.push(this.entry('edit', j.ext ? EXT[j.ext.kind].long + (j.ext.note ? '\n' + j.ext.note : '') : 'To be done on board (' + EXT[old].label + ' removed)'));
    this.save();
  },
  /* linked jobs (both ways) */
  link(a, b, on = true) {
    const A = this.job(a), B = this.job(b); if (!A || !B || a === b) return;
    [[A, B], [B, A]].forEach(([x, y]) => {
      const L = (x.links || []).filter(k => k !== y.id);
      x.links = on ? L.concat(y.id) : L;
      x.updatedAt = nowISO();
      x.journal.push(this.entry('edit', (on ? 'Linked to ' : 'Unlinked from ') + y.num));
    });
    this.save();
  },
  links(j) { return (j.links || []).map(k => this.job(k)).filter(x => x && !x.deleted); },
  /* tick / untick a checklist line */
  tick(id, itemId, done) {
    const j = this.job(id); if (!j) return;
    const it = (j.checklist || []).find(i => i.id === itemId); if (!it || !!it.done === !!done) return;
    it.done = !!done; it.at = done ? nowISO() : ''; it.by = done ? (Auth.user ? Auth.user.id : '') : '';
    j.updatedAt = nowISO();
    j.journal.push(this.entry('edit', (done ? '☑ ' : '☐ ') + it.text + (done ? ' — done' : ' — not done') + ' (' + ckDone(j) + '/' + j.checklist.length + ')'));
    this.save();
  },
  addTask(id, text) {
    const j = this.job(id); if (!j || !text.trim()) return;
    j.checklist = (j.checklist || []).concat({ id: uid('ck'), text: text.trim(), place: '', done: false, at: '', by: '' });
    j.updatedAt = nowISO();
    j.journal.push(this.entry('edit', 'Checklist: ' + text.trim()));
    this.save();
  },
  checklistFromPlaces(id) {
    const j = this.job(id); if (!j) return;
    j.ckPlaces = true; j.checklist = syncChecklist(j.checklist, jobPlaces(j), true);
    j.updatedAt = nowISO();
    j.journal.push(this.entry('edit', 'Checklist: one line per place (' + jobPlaces(j).length + ')'));
    this.save();
  },

  /* ---------- Cruises and shared settings (collection "shared") ---------- */
  cruises() { return Object.values(this.data.shared).filter(r => r && r.kind === 'cruise' && !r.deleted && r.from).sort((a, b) => a.from.localeCompare(b.from)); },
  cruise(id) { const c = this.data.shared[id]; return c && c.kind === 'cruise' && !c.deleted ? c : null; },
  /* cruise during which something happened (turnaround day: morning = cruise ending, afternoon = cruise starting) */
  cruiseOf(iso) {
    if (!iso) return null;
    const t = new Date(iso); if (isNaN(t)) return null;
    const d = iso.length <= 10 ? iso : toISODate(t);
    const L = this.cruises().filter(c => c.from <= d && d <= (c.to || c.from));
    if (L.length < 2) return L[0] || null;
    const am = iso.length > 10 && t.getHours() < 12;
    return (am ? L.find(c => c.to === d) : L.find(c => c.from === d)) || L[L.length - 1];
  },
  currentCruise() { return this.cruiseOf(nowISO()); },
  saveCruise(c) {
    const t = nowISO();
    if (!c.id) { c.id = uid('cr'); c.createdAt = t; }
    c.kind = 'cruise'; c.updatedAt = t;
    this.data.shared[c.id] = Object.assign({ code: '', name: '', from: '', to: '', embark: '', disembark: '', notes: '', deleted: false }, this.data.shared[c.id] || {}, c);
    this.save();
    return this.data.shared[c.id];
  },
  deleteCruise(id) { const c = this.data.shared[id]; if (!c) return; c.deleted = true; c.updatedAt = nowISO(); this.save(); },
  cfg(key, def = {}) { const r = this.data.shared['cfg_' + key]; return Object.assign({}, def, r || {}); },
  setCfg(key, v) { this.data.shared['cfg_' + key] = Object.assign({}, v, { id: 'cfg_' + key, kind: 'config', updatedAt: nowISO(), by: Auth.user ? Auth.user.id : '' }); this.save(); },

  /* ---------- Computed state ---------- */
  isActive(j) { return j.status !== 'completed' && !j.deleted; },
  isLate(j) { return this.isActive(j) && !jobExt(j) && !!j.dueDate && j.dueDate < todayISO(); },
  daysLeft(j) { return j.dueDate ? daysBetween(todayISO(), j.dueDate) : null; },
  /* in charge: named technician, or any technician of the trade when nobody is named */
  isInCharge(j, u) { return !!u && ((j.assignees || []).includes(u.id) || (!(j.assignees || []).length && !!j.trade && j.trade === u.func)); },
  toVerify(j) { return j.status === 'completed' && !j.verified && !j.deleted; },
  isPax(j) { return jobCat(j) === 'pax' || !!(j.pax && (j.pax.name || j.pax.cabin)); },
  toInform(j) { return this.isPax(j) && j.status === 'completed' && !j.deleted && !j.paxInformed; },
  sort(list) {
    const k = j => [this.isActive(j) ? 0 : 1, prioRank(j), j.dueDate || '9999'];
    return list.slice().sort((a, b) => { const A = k(a), B = k(b); return A[0] - B[0] || A[1] - B[1] || A[2].localeCompare(B[2]); });
  },

  /* ---------- What the current user may see and do ---------- */
  visibleJobs(u = Auth.user) {
    const p = profileOf(u);
    const all = this.jobs();
    if (p === 'manager') return all;
    if (p === 'technician') return all.filter(j => j.trade === u.func || (j.assignees || []).includes(u.id) || j.createdBy === u.id);
    // Reception follows every passenger job, to keep the guest informed
    return all.filter(j => j.createdBy === u.id || (u.func === 'reception' && this.isPax(j)));
  },
  /* trades a manager follows by default; null = all */
  scopeOf(u = Auth.user) {
    if (!u || profileOf(u) !== 'manager') return null;
    const s = Array.isArray(u.scope) ? u.scope : MANAGER_SCOPE[u.func];
    return s && s.length ? s : null;
  },
  /* jobs without a person in charge concern every manager (to be dispatched) */
  inScope(j, u = Auth.user) { const s = this.scopeOf(u); return !s || !j.trade || s.includes(j.trade); },
  myJobs(u = Auth.user) { return this.jobs().filter(j => this.isInCharge(j, u)); },
  can(action, j, u = Auth.user) {
    if (!u) return false;
    const p = profileOf(u);
    if (p === 'manager') return true;
    switch (action) {
      case 'create': case 'comment': return true;
      case 'inform': return !!j && (u.func === 'reception' || j.createdBy === u.id);
      case 'edit': return !!j && j.createdBy === u.id && j.status === 'created';
      case 'work': return p === 'technician' && !!j && (j.trade === u.func || (j.assignees || []).includes(u.id));
    }
    return false; // assign, verify, delete, admin, reports: managers only
  }
};

/* ---------- Files (photos) ---------- */
const Blobs = {
  urls: new Map(),
  pending: new Map(),
  async add(blob, name) {
    const id = uid('b');
    await DB.putBlob(id, blob);
    Store.data.blobIndex[id] = { id, name: name || id, mime: blob.type || 'application/octet-stream', size: blob.size, fileId: null, at: nowISO(), updatedAt: nowISO() };
    return id;
  },
  /* Photos are downloaded from the relay only when someone looks at them */
  async get(id) {
    const b = await DB.getBlob(id);
    if (b) return b;
    const meta = Store.data.blobIndex[id];
    if (meta && meta.fileId && navigator.onLine && typeof Relay !== 'undefined' && Relay.configured()) {
      if (!this.pending.has(id)) {
        this.pending.set(id, Relay.getAtt(meta.fileId).then(async blob => { await DB.putBlob(id, blob); return blob; }).finally(() => this.pending.delete(id)));
      }
      try { return await this.pending.get(id); } catch (e) { console.warn(e); }
    }
    return null;
  },
  async url(id) {
    if (!id) return null;
    if (this.urls.has(id)) return this.urls.get(id);
    const b = await this.get(id);
    if (!b) return null;
    const u = URL.createObjectURL(b);
    this.urls.set(id, u);
    return u;
  },
  hydrate(root = document) {
    $$('img[data-blob]', root).forEach(async img => {
      const id = img.dataset.blob;
      if (img.dataset.done === id) return;
      img.dataset.done = id;
      const u = await this.url(id);
      if (u) img.src = u;
      else { img.alt = 'Photo not available offline'; img.classList.add('missing'); }
    });
  }
};
