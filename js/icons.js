/* LCC Maintenance icons: one line style (24 × 24, stroke 1.8), drawn for the ship.
   ico('helm') → inline SVG that takes the colour of the text around it. */
'use strict';

const ICONS = {
  /* functions */
  helm: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.8"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M4.9 4.9l2.9 2.9M16.2 16.2l2.9 2.9M4.9 19.1l2.9-2.9M16.2 7.8l2.9-2.9"/>',
  propeller: '<ellipse cx="12" cy="6.6" rx="2.7" ry="4.6"/><ellipse cx="12" cy="6.6" rx="2.7" ry="4.6" transform="rotate(120 12 12)"/><ellipse cx="12" cy="6.6" rx="2.7" ry="4.6" transform="rotate(240 12 12)"/><circle cx="12" cy="12" r="2.2" class="f"/>',
  keys: '<circle cx="6.5" cy="6.5" r="2.6"/><path d="M8.4 8.4 19.5 19.5M16.2 16.2l-1.6 1.6M18.3 18.3l-1.6 1.6"/><circle cx="17.5" cy="6.5" r="2.6"/><path d="M15.6 8.4 4.5 19.5M7.8 16.2l1.6 1.6M5.7 18.3l1.6 1.6"/>',
  bolt: '<circle cx="12" cy="12" r="9.5"/><path d="M13.2 5.5 8.6 13h3.6l-1.2 5.5 4.6-7.6h-3.6z"/>',
  valve: '<circle cx="12" cy="8" r="5.5"/><circle cx="12" cy="8" r="1.4"/><path d="M12 2.5v4.1M12 9.4v4.1M6.5 8h4.1M13.4 8h4.1M12 13.5v2M3 15.5h18v5H3z"/>',
  compass: '<circle cx="12" cy="12" r="9.5"/><path d="M12 4.2l2.1 7.8L12 19.8 9.9 12z"/><path d="M12 4.2l2.1 7.8H9.9z" class="f"/><path d="M4.2 12 12 9.9l7.8 2.1L12 14.1z"/>',
  bell: '<path d="M4 17.5h16M5.5 17.5a6.5 6.5 0 0 1 13 0M12 11V8.6M10 8.6h4M3 20.5h18"/>',
  bed: '<path d="M3 5.5v14M21 19.5v-5.5a2 2 0 0 0-2-2h-8.5v4.5M3 16.5h18"/><circle cx="6.7" cy="13.2" r="1.9"/>',
  dining: '<circle cx="12" cy="12.5" r="5"/><circle cx="12" cy="12.5" r="2.4"/><path d="M3.2 4v5.5a1.6 1.6 0 0 0 3.2 0V4M4.8 4v16M20.8 4c-1.6 1-2.2 3.2-2.2 6.5h2.2V20"/>',
  lotus: '<path d="M12 20c-4.4 0-8.5-3-8.5-7.2 3.3 0 6.5 2.3 8.5 7.2 2-4.9 5.2-7.2 8.5-7.2 0 4.2-4.1 7.2-8.5 7.2z"/><path d="M12 20c-2.4-3.2-2.4-9.5 0-13.5 2.4 4 2.4 10.3 0 13.5z"/>',
  cocktail: '<path d="M4 4.5h16l-8 8.7zM12 13.2v7M8 20.2h8M14.5 4.5 17 2"/><circle cx="10" cy="7.2" r="1.2" class="f"/>',
  chefhat: '<path d="M7 15v5h10v-5M7 15c-2.4 0-4-1.8-4-4a4 4 0 0 1 5.1-3.9A4.5 4.5 0 0 1 12 4.5a4.5 4.5 0 0 1 3.9 2.6A4 4 0 0 1 21 11c0 2.2-1.6 4-4 4zM7 17.5h10"/>',
  hammer: '<path d="M13.6 4.4l6 6-2.1 2.1-6-6zM12.6 9.6 3.9 18.3a1.5 1.5 0 0 0 2.1 2.1l8.7-8.7M13.6 4.4c-1.6-1-3.8-.9-5.3.4l2.8 1.8"/>',
  plug: '<path d="M9 2.5V8M15 2.5V8M6.5 8h11v3a5.5 5.5 0 0 1-11 0zM12 16.5v5"/>',
  faucet: '<path d="M3 8.5h7.5a4 4 0 0 1 4 4v1h3.8v-1a8.3 8.3 0 0 0-8.3-8.3H3M6.5 4.2V2.5M4.5 2.5h4"/><path d="M16.4 16.3c-1 1.3-1.8 2.3-1.8 3.2a1.8 1.8 0 0 0 3.6 0c0-.9-.8-1.9-1.8-3.2z"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="1.6"/><rect x="9.5" y="9.5" width="5" height="5" rx=".6"/><path d="M9 2.8V6M15 2.8V6M9 18v3.2M15 18v3.2M2.8 9H6M2.8 15H6M18 9h3.2M18 15h3.2"/>',
  snowflake: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9.5 3.6 12 6l2.5-2.4M9.5 20.4 12 18l2.5 2.4M3.8 10.4l3.3-.9-.9-3.3M20.2 13.6l-3.3.9.9 3.3M3.8 13.6l3.3.9-.9 3.3M20.2 10.4l-3.3-.9.9-3.3"/>',
  laptop: '<rect x="4.5" y="4.5" width="15" height="10.5" rx="1.3"/><path d="M2.5 19.5h19l-2-4.5h-15zM10.2 8 8.5 9.8l1.7 1.7M13.8 8l1.7 1.8-1.7 1.7"/>',
  anchor: '<circle cx="12" cy="4.6" r="2"/><path d="M12 6.6V21M8 10.2h8M4 13.6C4 17.7 7.6 21 12 21s8-3.3 8-7.4M4 13.6l-1.6 1.6M4 13.6l1.9 1.1M20 13.6l1.6 1.6M20 13.6l-1.9 1.1"/>',
  lifebuoy: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="4"/><path d="M5.3 5.3l3.9 3.9M14.8 14.8l3.9 3.9M18.7 5.3l-3.9 3.9M9.2 14.8l-3.9 3.9"/>',
  shieldlock: '<path d="M12 2.5 4.5 5.5v6c0 4.8 3.2 8.5 7.5 10 4.3-1.5 7.5-5.2 7.5-10v-6z"/><rect x="9" y="11" width="6" height="4.8" rx="1"/><path d="M10.2 11V9.6a1.8 1.8 0 0 1 3.6 0V11"/>',
  leaf: '<path d="M5.5 18.5C4.5 10 9.5 4.5 19.5 4.5c.5 9.5-5 14.5-14 14z"/><path d="M5.5 18.5c3-4 6-6.5 9.5-8.5M4 20.5l1.5-2"/>',
  shieldleaf: '<path d="M12 2.5 4.5 5.5v6c0 4.8 3.2 8.5 7.5 10 4.3-1.5 7.5-5.2 7.5-10v-6z"/><path d="M8.6 15.4c0-4 2.5-6.5 7-7 0 4.5-2.5 7-7 7zM8.6 15.4l4-4"/>',
  /* profiles */
  star: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.1 1.2 6L12 16.4l-5.4 3 1.2-6-4.5-4.1 6.1-.7z"/>',
  wrench: '<path d="M15 3.5a5 5 0 0 0-4.6 6.9L3.8 17a2.2 2.2 0 0 0 3.2 3.2l6.6-6.6A5 5 0 0 0 20.5 9l-3 3-3.1-.5-.5-3.1 3-3A5 5 0 0 0 15 3.5z"/>',
  /* interface */
  lighthouse: '<path d="M9 21l1.2-11.5h3.6L15 21zM7.5 21h9M9.6 9.5h4.8M10.4 9.5V6.6h3.2v2.9M12 6.6V4.8M4.5 4.5l3.4 1.6M19.5 4.5l-3.4 1.6M4.5 10l3.4-.7M19.5 10l-3.4-.7"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.8h6V4M8.5 10h7M8.5 13.8h7M8.5 17.6h4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  zerodef: '<circle cx="12" cy="12" r="8.6"/><path d="m8.3 12.3 2.5 2.5 4.9-5.3"/>',
  shipplan: '<path d="M2.5 12c0-2.6 3.2-4.6 7.4-4.6h8.4L21.5 12l-3.2 4.6H9.9c-4.2 0-7.4-2-7.4-4.6z"/><path d="M9.5 9.8v4.4M13.5 9.8v4.4M17 12h-.01"/>',
  chart: '<path d="M4 4v16h16"/><path d="M8.5 16v-4M12.5 16V8M16.5 16v-6"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.4" class="f"/>',
  printer: '<path d="M7 9V3.5h10V9M7 17H4.5V9h15v8H17"/><rect x="7" y="13.5" width="10" height="7"/>',
  crew: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16.6 14c2.6.2 4.6 2.3 4.6 5"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  sync: '<path d="M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3M18 3v3.7h-3.7M6 21v-3.7h3.7"/>',
  theme: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" class="f"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2.5"/>',
  pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20.5c0-4.1 3.4-7.2 7.5-7.2s7.5 3.1 7.5 7.2"/>',
  camera: '<path d="M3 8.5h4l1.8-2.5h6.4L17 8.5h4v11H3z"/><circle cx="12" cy="13.5" r="3.6"/>',
  eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  download: '<path d="M12 3.5v11M7.5 10.5l4.5 4.5 4.5-4.5M4 20h16"/>',
  checks: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M8 12.3l2.8 2.8L16.5 9"/>',
  eject: '<path d="M5 14.5L12 6l7 8.5zM5 19h14"/>',
  /* extra choices for personal icons */
  penguin: '<path d="M12 3c-3 0-4.6 2.6-4.6 5.6 0 1.4-2.4 4-2.4 7.4C5 19 8 21 12 21s7-2 7-5c0-3.4-2.4-6-2.4-7.4C16.6 5.6 15 3 12 3z"/><path d="M9.3 11.5c-.6 1.5-.9 3-.9 4.5 0 2.3 1.6 3.6 3.6 3.6s3.6-1.3 3.6-3.6c0-1.5-.3-3-.9-4.5M10.6 7h.01M13.4 7h.01M11.2 8.8 12 9.6l.8-.8"/>',
  whale: '<path d="M2.5 13.5c0 3.5 3.8 6 9 6 5.6 0 9.2-3.4 9.2-7.2 0-1.5.6-2.6 1.8-3.3-1.7-.6-3.2-.1-4.2 1.1-1.4-1.6-3.8-2.6-6.8-2.6-5 0-9 2.6-9 6z"/><path d="M6.5 13h.01M8 5.5c0-1.2.8-2.2 2-2.5M8 5.5C8 4.3 7.2 3.3 6 3"/>',
  iceberg: '<path d="M2 13.5h20M5 13.5 8.5 6l2 2.5L13 4l3.5 6 1.5-1.5 2 5"/><path d="M6.5 13.5 9 20h6.5l2-6.5" stroke-dasharray="2 2"/>',
  wave: '<path d="M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 19.5c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M12 10.5c-1.8-1-2.8-2.7-2.6-4.6.3-2.4 2.4-3.6 4.4-3 1.6.5 2.4 2.2 1.6 3.6"/>',
  ship: '<path d="M3 15.5h18l-2.6 4.5H5.6zM5.5 15.5V12h13v3.5M8 12V8.5h7V12M10 8.5V5.5h3v3"/>',
  aurora: '<path d="M3 20h18M4 16c2-6 4.5-10 8-10s6 4 8 10"/><path d="M7.5 16c1-3.6 2.6-6 4.5-6s3.5 2.4 4.5 6" stroke-dasharray="1.5 2"/>'
};

function ico(name, cls = '') {
  const p = ICONS[name];
  return p ? `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${p}</svg>` : '';
}

/* buttons written as "🖨 Text": the leading emoji is swapped for the matching drawn icon (after translation) */
const EMOJI_ICO = { '🖨': 'printer', '👥': 'crew', '📱': 'phone', '🔑': 'keys', '📷': 'camera', '🙂': 'user', '⟳': 'sync', '✨': 'download', '⏏': 'eject', '👁': 'eye', '📍': 'pin', '⚙': 'gear', '🧭': 'compass', '＋': 'plus', '☑': 'checks' };
const EMOJI_RE = new RegExp(String.raw`^(\s*)(` + Object.keys(EMOJI_ICO).join('|') + String.raw`)\uFE0F?(\s)`, 'u');
function decorateIcons(root) {
  if (!root || root.nodeType !== 1) return;
  const els = root.matches && root.matches('button,a.btn') ? [root] : root.querySelectorAll('button,a.btn');
  for (const b of els) {
    const n = b.firstChild;
    if (!n || n.nodeType !== 3) continue;
    const m = EMOJI_RE.exec(n.nodeValue);
    if (!m) continue;
    n.nodeValue = n.nodeValue.slice(m[0].length - 1);
    b.insertBefore(document.createRange().createContextualFragment(ico(EMOJI_ICO[m[2]])), n);
  }
}
function startIconDecorator() {
  new MutationObserver(list => {
    for (const r of list) {
      if (r.type === 'characterData') { const p = r.target.parentNode; if (p && p.nodeType === 1) decorateIcons(p); }
      else r.addedNodes.forEach(n => decorateIcons(n.nodeType === 3 ? n.parentNode : n));
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  decorateIcons(document.body);
}
