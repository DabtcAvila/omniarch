// Explorer of other worlds. Downloads the whole catalogue once (one file), then
// searches, filters, sorts and draws in the browser. No further requests.
(() => {
  'use strict';
  const root = document.querySelector('[data-worlds]');
  if (!root) return;
  const T = JSON.parse(document.getElementById('worlds-i18n').textContent);
  const es = document.documentElement.lang === 'es';
  const base = es ? '/es' : '';
  const loc = es ? 'es-MX' : 'en-US';
  const fmt = (v, sig = 3) => (v == null ? '—' : new Intl.NumberFormat(loc, { maximumSignificantDigits: sig }).format(v));
  const int = (v) => new Intl.NumberFormat(loc).format(v);
  const id = (n) => 'OMN-OBJ-' + String(n).padStart(8, '0');
  const $ = (s) => root.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  const N = 0, NAME = 1, STAR_N = 2, STAR = 3, DIST = 4, SIZE = 5, SIZE_EST = 6, MASS = 7, MASS_EST = 8, YEAR = 9, LIGHT = 10, LIGHT_EST = 11, FOUND = 13, METHOD = 14, DISPUTED = 15;
  const PAGE = 50;
  const like = T.like; // { size: [lo, hi], light: [lo, hi] }
  const sizeLike = (r) => r[SIZE] != null && !r[SIZE_EST] && r[SIZE] >= like.size[0] && r[SIZE] <= like.size[1];
  const lightLike = (r) => r[LIGHT] != null && !r[LIGHT_EST] && r[LIGHT] >= like.light[0] && r[LIGHT] <= like.light[1];
  const PRESETS = {
    all: { test: () => true, sort: [N, 1] },
    near: { test: (r) => r[DIST] != null, sort: [DIST, 1] },
    new: { test: () => true, sort: [FOUND, -1] },
    size: { test: sizeLike, sort: [DIST, 1] },
    light: { test: lightLike, sort: [DIST, 1] },
    both: { test: (r) => sizeLike(r) && lightLike(r), sort: [DIST, 1] },
  };
  const COLS = [[NAME, T.cols.name], [DIST, T.cols.dist], [SIZE, T.cols.size], [MASS, T.cols.mass], [YEAR, T.cols.year], [LIGHT, T.cols.light], [FOUND, T.cols.found]];

  let rows = [], methods = [], view = [], state = { preset: 'all', q: '', method: '', sort: [N, 1], page: 0 }, picked = null;

  const q = new URLSearchParams(location.search);
  if (PRESETS[q.get('show')]) { state.preset = q.get('show'); state.sort = PRESETS[state.preset].sort; }
  if (q.get('q')) state.q = q.get('q');

  fetch('/api/v1/worlds/index.json', { headers: { accept: 'application/json' } })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => { rows = d.rows; methods = d.methods; start(d); })
    .catch(() => { $('[data-status]').textContent = T.fail; });

  function start(d) {
    const when = new Date(d.checked).toLocaleString(es ? 'es-MX' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hour12: false }) + ' UTC';
    $('[data-status]').textContent = `${T.checked}: ${when}`;
    const sel = $('select');
    methods.map((m, i) => [m, i, rows.filter((r) => r[METHOD] === i).length]).sort((a, b) => b[2] - a[2]).forEach(([m, i, n]) => {
      const o = el('option', null, `${T.methods[m] || m} (${int(n)})`); o.value = i; sel.append(o);
    });
    $('input').value = state.q;
    $('input').addEventListener('input', (e) => { state.q = e.target.value; state.page = 0; update(); });
    sel.addEventListener('change', (e) => { state.method = e.target.value; state.page = 0; update(); });
    root.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
      state.preset = b.dataset.preset; state.sort = PRESETS[state.preset].sort; state.page = 0; update();
    }));
    const tr = $('thead tr');
    COLS.forEach(([key, label], i) => {
      const th = el('th', i ? 'n' : null), b = el('button', null, label);
      b.type = 'button';
      b.addEventListener('click', () => { state.sort = state.sort[0] === key ? [key, -state.sort[1]] : [key, key === FOUND ? -1 : 1]; state.page = 0; update(); });
      th.append(b); th.dataset.key = key; tr.append(th);
    });
    $('[data-prev]').addEventListener('click', () => { state.page--; table(); });
    $('[data-next]').addEventListener('click', () => { state.page++; table(); });
    plotSetup();
    root.querySelector('[data-ready]').hidden = false;
    update();
  }

  function update() {
    const p = PRESETS[state.preset], s = state.q.trim().toLowerCase(), m = state.method === '' ? null : Number(state.method);
    view = rows.filter((r) => p.test(r) && (m == null || r[METHOD] === m) && (!s || r[NAME].toLowerCase().includes(s) || (r[STAR] || '').toLowerCase().includes(s) || id(r[N]).toLowerCase().includes(s)));
    const [key, dir] = state.sort;
    view.sort((a, b) => {
      const x = a[key], y = b[key];
      if (x == null) return y == null ? 0 : 1; // unknown values always last
      if (y == null) return -1;
      return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir || a[N] - b[N];
    });
    root.querySelectorAll('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.preset === state.preset));
    root.querySelectorAll('th').forEach((th) => { if (Number(th.dataset.key) === key) th.setAttribute('aria-sort', dir > 0 ? 'ascending' : 'descending'); else th.removeAttribute('aria-sort'); });
    $('[data-count]').textContent = `${int(view.length)} / ${int(rows.length)}`;
    $('[data-explain]').textContent = T.explain[state.preset] || '';
    table(); plot();
  }

  const cell = (v, est, sig) => { const td = el('td', 'n' + (est ? ' est' : ''), v == null ? '—' : (est ? '≈ ' : '') + fmt(v, sig)); if (est) td.title = T.estimate; return td; };
  function table() {
    const pages = Math.max(1, Math.ceil(view.length / PAGE));
    state.page = Math.min(Math.max(0, state.page), pages - 1);
    const slice = view.slice(state.page * PAGE, (state.page + 1) * PAGE);
    $('tbody').replaceChildren(...slice.map((r) => {
      const tr = el('tr'), td = el('td'), a = el('a', 'strong', r[NAME]);
      a.href = `${base}/atlas/${id(r[N])}/`;
      td.append(a, el('span', 'sub mono', id(r[N]) + (r[DISPUTED] ? ` · ${T.disputed}` : '')));
      tr.append(td, cell(r[DIST], 0, 4), cell(r[SIZE], r[SIZE_EST]), cell(r[MASS], r[MASS_EST]), cell(r[YEAR], 0, 4), cell(r[LIGHT], r[LIGHT_EST]), el('td', 'n', r[FOUND].replace('-00', '')));
      return tr;
    }));
    if (!slice.length) { const tr = el('tr'), td = el('td', 'muted', T.none); td.colSpan = COLS.length; tr.append(td); $('tbody').append(tr); }
    $('[data-range]').textContent = view.length ? `${int(state.page * PAGE + 1)}–${int(Math.min(view.length, (state.page + 1) * PAGE))} / ${int(view.length)}` : '';
    $('[data-prev]').disabled = state.page === 0;
    $('[data-next]').disabled = state.page >= pages - 1;
  }

  // ---- Picture: how long the year is, against how big the planet is. Measured sizes only. ----
  const canvas = $('canvas'), ctx = canvas.getContext('2d');
  const X0 = Math.log10(0.15), X1 = Math.log10(2e6), Y0 = Math.log10(0.25), Y1 = Math.log10(40);
  let W = 0, H = 0, dpr = 1, pts = [], inView = new Set();
  const PAD = { l: 64, r: 14, t: 14, b: 34 };
  const px = (days) => PAD.l + (Math.log10(days) - X0) / (X1 - X0) * (W - PAD.l - PAD.r);
  const py = (size) => H - PAD.b - (Math.log10(size) - Y0) / (Y1 - Y0) * (H - PAD.t - PAD.b);

  function plotSetup() {
    new ResizeObserver(() => { size(); plot(); }).observe(canvas);
    size();
    const at = (ev) => {
      const b = canvas.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top;
      let best = null, dist = 14 * 14;
      for (const p of pts) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < dist && (inView.has(p.r) || !best || !inView.has(best.r))) { dist = d; best = p; } }
      return best;
    };
    canvas.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse') { const p = at(ev); pick(p ? p.r : null); } });
    canvas.addEventListener('click', (ev) => { const p = at(ev); pick(p ? p.r : null); });
  }
  function size() {
    const b = canvas.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2); W = b.width; H = b.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  function pick(r) {
    if (r === picked) return;
    picked = r;
    const info = $('[data-picked]');
    if (!r) { info.replaceChildren(el('span', null, T.hint)); plot(); return; }
    const a = el('a', null, r[NAME]); a.href = `${base}/atlas/${id(r[N])}/`;
    info.replaceChildren(a, el('span', null, `${T.cols.size}: ${fmt(r[SIZE])} · ${T.cols.year}: ${fmt(r[YEAR], 4)} · ${id(r[N])}`));
    plot();
  }
  function plot() {
    if (!W) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.font = '400 10px "Plex Mono", ui-monospace, Menlo, monospace';
    ctx.lineWidth = 1;
    // grid, in plain units
    ctx.textBaseline = 'middle'; ctx.textAlign = 'right';
    for (const [v, label] of [[0.5, '0.5'], [1, T.axis.earth], [4, '4'], [11.2, T.axis.jupiter], [30, '30']]) {
      const y = py(v);
      ctx.strokeStyle = v === 1 ? 'rgba(196,173,114,.5)' : 'rgba(236,238,241,.08)';
      ctx.beginPath(); ctx.moveTo(PAD.l, y); ctx.lineTo(W - PAD.r, y); ctx.stroke();
      ctx.fillStyle = v === 1 ? '#c4ad72' : '#7d8490'; ctx.fillText(label, PAD.l - 8, y);
    }
    ctx.textBaseline = 'top'; ctx.textAlign = 'center';
    const ticks = [[1, T.axis.day], [10, T.axis.d10], [100, T.axis.d100], [365.25, T.axis.y1], [3652.5, T.axis.y10], [36525, T.axis.y100], [365250, T.axis.y1000]];
    for (const [v] of ticks) {
      const x = px(v);
      ctx.strokeStyle = v === 365.25 ? 'rgba(196,173,114,.5)' : 'rgba(236,238,241,.08)';
      ctx.beginPath(); ctx.moveTo(x, PAD.t); ctx.lineTo(x, H - PAD.b); ctx.stroke();
    }
    // Labels: "1 year" always; the rest only where they do not touch one already written.
    const taken = [];
    for (const [v, label] of [ticks[3], ...ticks.filter((t) => t !== ticks[3])]) {
      const x = px(v), half = ctx.measureText(label).width / 2 + 5;
      if (x + half > W || taken.some(([a, b]) => x - half < b && x + half > a)) continue;
      taken.push([x - half, x + half]);
      ctx.fillStyle = v === 365.25 ? '#c4ad72' : '#7d8490'; ctx.fillText(label, x, H - PAD.b + 9);
    }
    // points
    inView = new Set(view);
    const filtered = view.length !== rows.length;
    pts = [];
    for (const r of rows) { if (r[SIZE] == null || r[SIZE_EST] || r[YEAR] == null) continue; pts.push({ x: px(r[YEAR]), y: py(r[SIZE]), r }); }
    ctx.fillStyle = '#eceef1';
    ctx.globalAlpha = filtered ? 0.1 : 0.42;
    for (const p of pts) if (!filtered || !inView.has(p.r)) ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
    if (filtered) {
      ctx.globalAlpha = 0.95; ctx.fillStyle = '#c4ad72';
      for (const p of pts) if (inView.has(p.r)) { ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, 6.2832); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    // Earth, for reference
    ctx.strokeStyle = '#c4ad72'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(px(365.25), py(1), 6, 0, 6.2832); ctx.stroke();
    if (picked && picked[SIZE] != null && picked[YEAR] != null) {
      ctx.strokeStyle = '#eceef1'; ctx.beginPath(); ctx.arc(px(picked[YEAR]), py(picked[SIZE]), 7, 0, 6.2832); ctx.stroke();
    }
  }
})();
