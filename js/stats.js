/* Statistics (2.14.0): a page of its own, so that the dashboard stays light.
   Activity (created / completed, backlog, time to complete, on time), then where the jobs are:
   trade, place, deck, typical problem, cabin. Everything is computed on the device from the jobs kept (2 years). */
'use strict';

const Stats = {
  period: localStorage.getItem('lcc-stats-period') || '90d',
  day(v) { return String(v || '').slice(0, 10); },
  created(j) { return this.day(j.reportedAt || j.createdAt); },
  done(j) { return j.status === 'completed' && j.completion ? this.day(j.completion.date) : ''; },
  /* a closure copied from the HZD report of the ship carries the date of the import: it says nothing about our delays */
  real(j) { return !(j.completion && j.completion.work === 'Closed in the HZD report'); },
  days(a, b) { return Math.max(0, Math.round((parseDate(b) - parseDate(a)) / 864e5)); },
  range() {
    const t = todayISO(), p = this.period;
    if (p.indexOf('cr:') === 0) {
      const c = Store.cruises().find(x => x.id === p.slice(3));
      if (c) { const from = this.day(c.from), to = [this.day(c.to || c.from), t].sort()[0]; return { from, to: to < from ? from : to, cruise: c }; }
      this.period = '90d';
    }
    const n = { '30d': 30, '90d': 90, '12m': 365, '24m': 730 }[this.period] || 90;
    return { from: addDays(t, 1 - n), to: t };
  },
  /* days up to 3 weeks, weeks up to 100 days, months beyond */
  buckets(from, to) {
    const n = this.days(from, to) + 1, unit = n <= 21 ? 'day' : n <= 100 ? 'week' : 'month', list = [];
    let d = from;
    while (d <= to && list.length < 800) {
      let e = d;
      if (unit === 'week') e = addDays(d, 6 - (parseDate(d).getDay() + 6) % 7);
      else if (unit === 'month') e = toISODate(new Date(+d.slice(0, 4), +d.slice(5, 7), 0));
      if (e > to) e = to;
      list.push({ from: d, to: e, label: unit === 'month' ? fmtDate(d, { month: 'short', year: '2-digit' }) : fmtDate(d, { day: '2-digit', month: '2-digit' }) });
      d = addDays(e, 1);
    }
    return { unit, list };
  },
  compute() {
    const R = this.range(), J = Store.jobs().filter(j => this.created(j)), inR = d => !!d && d >= R.from && d <= R.to;
    const C = J.filter(j => inR(this.created(j)));
    const D = J.filter(j => inR(this.done(j)) && this.real(j));
    const B = this.buckets(R.from, R.to), L = J.filter(j => this.real(j));
    B.list.forEach(b => {
      b.created = C.filter(j => this.created(j) >= b.from && this.created(j) <= b.to).length;
      b.done = D.filter(j => this.done(j) >= b.from && this.done(j) <= b.to).length;
      const act = L.filter(j => this.created(j) <= b.to && !(this.done(j) && this.done(j) <= b.to));
      b.active = act.length;
      b.late = act.filter(j => !jobExt(j) && j.dueDate && j.dueDate < b.to).length;
    });
    const mean = X => X.length ? X.reduce((a, j) => a + this.days(this.created(j), this.done(j)), 0) / X.length : null;
    const due = D.filter(j => j.dueDate), onTime = X => { const Y = X.filter(j => j.dueDate); return Y.length ? { n: Y.length, ok: Y.filter(j => this.done(j) <= j.dueDate).length } : null; };
    const top = (M, n = 10) => [...M.entries()].sort((a, b) => b[1].n - a[1].n || String(a[0]).localeCompare(String(b[0]))).slice(0, n).map(([k, v]) => Object.assign({ key: k }, v));
    const add = (M, k, o) => { const x = M.get(k) || Object.assign({ n: 0 }, o); x.n++; M.set(k, x); };
    // places and decks
    const places = new Map(), decks = new Map(), cabins = new Map(), probs = new Map();
    C.forEach(j => {
      if (j.loc && j.loc.zoneName) add(places, j.loc.zoneName + '|' + (j.loc.deck || ''), { label: j.loc.zoneName + (j.loc.deck ? ' · ' + DECK_LABEL(j.loc.deck) : '') });
      if (j.loc && j.loc.deck) add(decks, j.loc.deck, { label: DECK_LABEL(j.loc.deck) });
      jobCabins(j).forEach(c => add(cabins, c, { label: c }));
    });
    // typical problems: the titles proposed in the job form, in either language
    const fr = I18n.lang === 'fr', P = [];
    Object.keys(PROBLEMS).forEach(t => PROBLEMS[t].forEach(([, en, f]) => P.push({ en: norm(en), fr: norm(f), label: fr ? f : en })));
    let free = 0;
    C.forEach(j => { const t = norm(j.title); const p = P.find(x => t.includes(x.en) || t.includes(x.fr)); if (p) add(probs, p.en, { label: p.label }); else free++; });
    const deckOrder = (typeof Pack !== 'undefined' && Pack.available() ? Pack.decks() : DECK_ORDER).slice().reverse();
    return {
      R, B, C, D, mean: mean(D), onTime: onTime(D), due: due.length,
      byCat: CATS.map(k => ({ label: PRIOS[k].label, n: D.filter(j => jobCat(j) === k).length, v: mean(D.filter(j => jobCat(j) === k)), ot: onTime(D.filter(j => jobCat(j) === k)) })),
      byLevel: LEVELS.map(k => ({ label: PRIOS[k].label, tr: true, n: D.filter(j => jobLevel(j) === k).length, v: mean(D.filter(j => jobLevel(j) === k)) })),
      byTrade: TRADES.concat('').map(t => ({ key: t, label: t ? funcLabel(t) : 'No trade', tr: true, a: J.filter(j => Store.isActive(j) && (j.trade || '') === t).length, b: D.filter(j => (j.trade || '') === t).length })).filter(r => r.a + r.b).sort((x, y) => (y.a + y.b) - (x.a + x.b)),
      places: top(places), cabins: top(cabins), probs: top(probs), free,
      decks: deckOrder.filter(d => decks.has(d)).map(d => Object.assign({ key: d }, decks.get(d)))
    };
  },

  /* ---------- small chart pieces ---------- */
  num(v, dec = 0) { return v == null ? '—' : v.toLocaleString(I18n.locale(), { minimumFractionDigits: dec, maximumFractionDigits: dec }); },
  /* horizontal bars: one value per line, or two segments (a, b) */
  bars(rows, { fmt = v => this.num(v), two = false, wide = false, empty = 'No data on this period.' } = {}) {
    rows = rows.filter(r => two ? r.a + r.b : r.v != null && (r.n == null || r.n));
    if (!rows.length) return `<p class="muted small">${empty}</p>`;
    const max = Math.max(1e-9, ...rows.map(r => two ? r.a + r.b : r.v));
    return `<div class="st-bars ${wide ? 'wide' : ''}">${rows.map(r => {
      const lab = `<div class="st-l" ${r.tr ? '' : 'translate="no"'}>${esc(r.label)}</div>`;
      if (two) return `<div class="st-row" title="${esc(r.label)}: ${r.a} / ${r.b}">${lab}<div class="st-b">${r.a ? `<i class="s1" style="width:${r.a / max * 100}%"></i>` : ''}${r.b ? `<i class="s2" style="width:${r.b / max * 100}%"></i>` : ''}</div><div class="st-v" translate="no">${r.a} · ${r.b}</div></div>`;
      return `<div class="st-row" title="${esc(r.label)}: ${esc(fmt(r.v))}">${lab}<div class="st-b"><i class="s1" style="width:${Math.max(r.v / max * 100, r.v ? 1 : 0)}%"></i></div><div class="st-v" translate="no">${esc(fmt(r.v))}${r.sub ? ` <span class="muted">${esc(r.sub)}</span>` : ''}</div></div>`;
    }).join('')}</div>`;
  },
  legend(S) { return `<div class="st-leg">${S.map(s => `<span><i style="background:var(${s.c})"></i>${s.label}</span>`).join('')}</div>`; },
  table(B, S) { return `<details class="st-tbl"><summary>Table</summary><div class="hzd-wrap"><table class="tbl"><thead><tr><th>Period</th>${S.map(s => `<th>${s.label}</th>`).join('')}</tr></thead><tbody>${B.map(b => `<tr><td class="nowrap" translate="no">${esc(b.label)}</td>${S.map(s => `<td>${b[s.key]}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`; },
  /* columns (kind 'col') or lines (kind 'line') over the periods; one axis, hover on each period */
  plot(box, B, S, kind) {
    if (!box) return;
    const W = Math.max(280, box.clientWidth), H = 230, m = { l: 36, r: kind === 'line' ? 40 : 10, t: 12, b: 26 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
    const max = Math.max(1, ...B.flatMap(b => S.map(s => b[s.key])));
    const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find(s => s >= max / 4) || 10000, top = Math.ceil(max / step) * step;
    const y = v => m.t + ph - v / top * ph, bw = pw / B.length, x = i => m.l + bw * (i + .5);
    let g = '';
    for (let v = 0; v <= top; v += step) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" class="${v ? 'gr' : 'ax'}"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end" class="tk">${v}</text>`;
    const every = Math.max(1, Math.ceil(B.length / Math.max(1, Math.floor(pw / 56))));
    B.forEach((b, i) => { if (i % every === 0) g += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="tk">${esc(b.label)}</text>`; });
    if (kind === 'col') {
      const w = Math.max(2, Math.min(14, (bw - 6) / S.length - 2));
      B.forEach((b, i) => S.forEach((s, k) => {
        const v = b[s.key]; if (!v) return;
        const x0 = x(i) - (S.length * (w + 2) - 2) / 2 + k * (w + 2), y0 = y(v), r = Math.min(3, w / 2, (y(0) - y0));
        g += `<path d="M${x0} ${y(0)}V${y0 + r}Q${x0} ${y0} ${x0 + r} ${y0}H${x0 + w - r}Q${x0 + w} ${y0} ${x0 + w} ${y0 + r}V${y(0)}Z" fill="var(${s.c})"/>`;
      }));
    } else {
      S.forEach(s => {
        g += `<path d="${B.map((b, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(b[s.key])).join('')}" fill="none" stroke="var(${s.c})" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
        if (B.length <= 40) B.forEach((b, i) => { g += `<circle cx="${x(i)}" cy="${y(b[s.key])}" r="3" fill="var(${s.c})" class="pt"/>`; });
      });
      // direct label at the end of each line; moved apart when the two values are close
      const last = B[B.length - 1], ys = S.map(s => y(last[s.key]) + 4);
      if (S.length === 2 && Math.abs(ys[0] - ys[1]) < 12) { const up = ys[0] <= ys[1] ? 0 : 1; ys[up] -= 6; ys[1 - up] += 6; }
      S.forEach((s, k) => { g += `<text x="${x(B.length - 1) + 8}" y="${ys[k]}" class="vl">${last[s.key]}</text>`; });
    }
    g += `<line class="ch" x1="0" x2="0" y1="${m.t}" y2="${y(0)}" visibility="hidden"/>`;
    B.forEach((b, i) => { g += `<rect class="hit" data-i="${i}" x="${m.l + bw * i}" y="${m.t}" width="${bw}" height="${ph}" fill="transparent"/>`; });
    box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" translate="no" role="img">${g}</svg><div class="st-tip" hidden></div>`;
    const tip = $('.st-tip', box), ch = $('.ch', box);
    const show = i => {
      const b = B[i];
      tip.innerHTML = `<b>${esc(b.label)}${b.to !== b.from ? ' → ' + esc(fmtDate(b.to, { day: '2-digit', month: '2-digit' })) : ''}</b>${S.map(s => `<div><i style="background:var(${s.c})"></i><span>${esc(I18n.tr(s.label))}</span><b>${b[s.key]}</b></div>`).join('')}`;
      tip.hidden = false;
      const tx = x(i) > W / 2 ? x(i) - tip.offsetWidth - 10 : x(i) + 10;
      tip.style.left = Math.max(0, tx) + 'px'; tip.style.top = m.t + 'px';
      ch.setAttribute('x1', x(i)); ch.setAttribute('x2', x(i)); ch.setAttribute('visibility', 'visible');
    };
    const hide = () => { tip.hidden = true; ch.setAttribute('visibility', 'hidden'); };
    $$('.hit', box).forEach(r => { r.onmouseenter = r.onclick = () => show(+r.dataset.i); });
    box.onmouseleave = hide;
  },

  /* ---------- page ---------- */
  page() {
    App.setTitle('Statistics');
    const X = this.compute(), R = X.R, cr = Store.cruises().slice().reverse();
    const unit = { day: 'per day', week: 'per week', month: 'per month' }[X.B.unit];
    const S1 = [{ key: 'created', label: 'Jobs created', c: '--st1' }, { key: 'done', label: 'Jobs completed', c: '--st2' }];
    const S2 = [{ key: 'active', label: 'Active jobs', c: '--st1' }, { key: 'late', label: 'of which overdue', c: '--st-crit' }];
    const d1 = v => this.num(v, 1) + ' ' + I18n.tr('d'), pct = o => o ? Math.round(o.ok / o.n * 100) : null;
    const card = (title, body, sub = '') => `<div class="card"><h2>${title}</h2>${sub ? `<p class="small muted st-sub">${sub}</p>` : ''}${body}</div>`;
    $('#view').innerHTML = `
      <div class="card">
        <div class="row" style="flex-wrap:wrap;gap:.5rem"><h2 class="grow" style="margin:0">Statistics</h2></div>
        <div class="hzd-bar mt">
          <div class="chips" id="st-p">${[['30d', '30 days'], ['90d', '90 days'], ['12m', '12 months'], ['24m', '2 years']].map(([k, l]) => `<button class="chip ${this.period === k ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</div>
          ${cr.length ? `<select id="st-cr" translate="no"><option value="">${esc(I18n.tr('Cruise…'))}</option>${cr.map(c => `<option value="cr:${esc(c.id)}" ${this.period === 'cr:' + c.id ? 'selected' : ''}>${esc(c.code + (c.name ? ' — ' + c.name : '') + ' (' + fmtDate(c.from, { day: '2-digit', month: 'short' }) + ')')}</option>`).join('')}</select>` : ''}
        </div>
        <p class="small muted" style="margin-bottom:0"><span translate="no">${fmtDate(R.from)} → ${fmtDate(R.to)}</span> · <span>Computed from the jobs kept in the application (2 years at most).</span></p>
      </div>
      <div class="kpis k4">
        <div class="kpi"><div class="v" translate="no">${X.C.length}</div><div class="l">Jobs created</div></div>
        <div class="kpi"><div class="v" translate="no">${X.D.length}</div><div class="l">Jobs completed</div></div>
        <div class="kpi"><div class="v" translate="no">${X.onTime ? pct(X.onTime) + ' %' : '—'}</div><div class="l">Completed on time${X.onTime ? ` <span translate="no">(${X.onTime.ok} / ${X.onTime.n})</span>` : ''}</div></div>
        <div class="kpi"><div class="v" translate="no">${X.mean == null ? '—' : d1(X.mean)}</div><div class="l">Average time to complete</div></div>
      </div>
      ${card(`Jobs created and completed <span class="muted small">${unit}</span>`, this.legend(S1) + '<div class="st-plot" id="st-c1"></div>' + this.table(X.B.list, S1))}
      ${card(`Active jobs over time <span class="muted small">${{ day: 'at the end of each day', week: 'at the end of each week', month: 'at the end of each month' }[X.B.unit]}</span>`, this.legend(S2) + '<div class="st-plot" id="st-c2"></div>' + this.table(X.B.list, S2))}
      <div class="st-grid">
        ${card('Average time to complete', `<h3>By category</h3>${this.bars(X.byCat.map(r => Object.assign({}, r, { sub: '(' + r.n + ')' })), { fmt: d1 })}<h3>By priority</h3>${this.bars(X.byLevel.map(r => Object.assign({}, r, { sub: '(' + r.n + ')' })), { fmt: d1 })}`, 'From the report to the completion, in days. In brackets: number of jobs completed.')}
        ${card('Completed on time', this.bars([{ label: 'All', tr: true, v: pct(X.onTime), sub: X.onTime ? '(' + X.onTime.ok + ' / ' + X.onTime.n + ')' : '' }].concat(X.byCat.map(r => ({ label: r.label, v: pct(r.ot), sub: r.ot ? '(' + r.ot.ok + ' / ' + r.ot.n + ')' : '' }))), { fmt: v => v + ' %' }), 'Share of the jobs completed on or before their due date.')}
        ${card('By trade', this.legend([{ label: 'Active today', c: '--st1' }, { label: 'Completed in the period', c: '--st2' }]) + this.bars(X.byTrade, { two: true }))}
        ${card('Places with the most jobs', this.bars(X.places.map(r => ({ label: r.label, v: r.n })), { wide: true }), 'The 10 places where the most jobs were created in the period.')}
        ${card('By deck', this.bars(X.decks.map(r => ({ label: r.label, v: r.n }))), 'Jobs created in the period, by deck of the main place.')}
        ${card('Most frequent problems', this.bars(X.probs.map(r => ({ label: r.label, v: r.n })), { wide: true }) + (X.free ? `<p class="small muted"><span translate="no">${X.free}</span> <span>job(s) with a free title are not counted here.</span></p>` : ''), 'Jobs created with one of the typical problems proposed in the job form.')}
        ${card('Cabins with the most jobs', this.bars(X.cabins.map(r => ({ label: I18n.tr('Cabin') + ' ' + r.label, v: r.n }))), R.cruise ? 'The 10 cabins the most concerned during this cruise.' : 'The 10 cabins the most concerned in the period. Choose a cruise above to see one cruise.')}
      </div>`;
    const V = $('#view');
    const set = p => { this.period = p; localStorage.setItem('lcc-stats-period', p); this.page(); };
    $$('#st-p .chip', V).forEach(b => b.onclick = () => set(b.dataset.v));
    const sc = $('#st-cr', V); if (sc) sc.onchange = () => set(sc.value || '90d');
    const draw = () => { this.plot($('#st-c1', V), X.B.list, S1, 'col'); this.plot($('#st-c2', V), X.B.list, S2, 'line'); };
    draw();
    clearTimeout(this._rt);
    window.onresize = () => { clearTimeout(this._rt); this._rt = setTimeout(() => { if ($('#st-c1')) draw(); }, 150); };
  }
};
if (typeof Views !== 'undefined') Views.stats = () => Stats.page();
