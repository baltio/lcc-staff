/* theme before first paint (no white flash at night) — a file of its own so that the security rules (CSP) need no inline script */
(function () {
  try {
    var s = JSON.parse(localStorage.getItem('lcc.settings') || '{}');
    var t = s.theme || 'charcot';
    document.documentElement.className = 'theme-' + t;
    var bg = (s.bg || {})[t];
    if (bg) document.documentElement.style.setProperty('--bg', bg);
    if (s.fontScale) document.documentElement.style.fontSize = (16 * s.fontScale) + 'px';
  } catch (e) {}
})();
