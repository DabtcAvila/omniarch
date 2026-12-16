// Asteroids that could be dangerous: every close pass of the next 100 years in one picture, and the list.
(() => {
  'use strict';
  const root = document.querySelector('[data-asteroids]');
  if (!root) return;
  const T = JSON.parse(document.getElementById('asteroids-i18n').textContent);
  const es = document.documentElement.lang === 'es';
  const base = es ? '/es' : '';
  const loc = es ? 'es-MX' : 'en-US';
  const fmt = (v, sig = 3) => new Intl.NumberFormat(loc, { maximumSignificantDigits: sig }).format(v);
  const int = (v) => new Intl.NumberFormat(loc).format(Math.round(v));
  const id = (n) => 'OMN-OBJ-' + String(n).padStart(8, '0');
  const $ = (s) => root.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const day = (iso) => new Date(iso).toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

  const N = 0, NAME = 1, DIAM = 2, H = 3, MOID = 4, NEXT = 5, NEXT_AU = 6, WATCH = 8, NAMED = 9;
  const PAGE = 50;
  let rows = [], passes = [], byN = new Map(), view = [], inView = new Set(), picked = null, dots = [];
  const state = { preset: 'all', q: '', sort: [NEXT, 1], page: 0 };
  // Width in metres: measured, or the middle of the estimate from brightness (25% to 5% of light reflected).
  const est = (h) => [0.25, 0.05].map((p) => (1329 / Math.sqrt(p)) * 10 ** (-0.2 * h) * 1000);
  const width = (r) => (r[DIAM] ? r[DIAM] * 1000 : Math.sqrt(est(r[H])[0] * est(r[H])[1]));
  const widthText = (r) => (r[DIAM] ? int(r[DIAM] * 1000) : `${fmt(est(r[H])[0], 2)}–${fmt(est(r[H])[1], 2)}`);
  const ld = (au) => (au * T.AU_KM) / T.LD_KM;
  const soon = new Date(Date.now() + 10 * 365.25 * 864e5).toISOString();
  const PRESETS = { all: () => true, soon: (r) => r[NEXT] && r[NEXT] < soon, measured: (r) => !!r[DIAM], named: (r) => !!r[NAMED], watch: (r) => r[WATCH] != null };
  const COLS = [[NAME, T.cols.name], [DIAM, T.cols.size], [NEXT, T.cols.next], [NEXT_AU, T.cols.dist], [MOID, T.cols.moid]];
  const NUMERIC = new Set([DIAM, NEXT_AU, MOID]);

  fetch('/api/v1/asteroids/index.json', { headers: { accept: 'application/json' } })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => { rows = d.rows; passes = d.passes; byN = new Map(rows.map((r) => [r[N], r])); start(); })
    .catch(() => { $('[data-status]').textContent = T.fail; });

  function start() {
    $('[data-status]').textContent = T.ready;
    $('input').addEventListener('input', (e) => { state.q = e.target.value; state.page = 0; update(); });
    root.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => { state.preset = b.dataset.preset; state.page = 0; update(); }));
    const tr = $('thead tr');
    COLS.forEach(([key, label], i) => {
      const th = el('th', NUMERIC.has(key) ? 'n' : null), b = el('button', null, label);
      b.type = 'button';
      b.addEventListener('click', () => { state.sort = state.sort[0] === key ? [key, -state.sort[1]] : [key, key === DIAM ? -1 : 1]; state.page = 0; update(); });
      th.append(b); th.dataset.key = key; tr.append(th);
      if (!i) th.scope = 'col';
    });
    $('[data-prev]').addEventListener('click', () => { state.page--; table(); });
    $('[data-next]').addEventListener('click', () => { state.page++; table(); });
    root.querySelector('[data-ready]').hidden = false;
    const svg = $('[data-passes]');
    let lastW = 0;
    new ResizeObserver(() => { const w = Math.round(svg.getBoundingClientRect().width); if (w !== lastW) { lastW = w; draw(); } }).observe(svg);
    svg.addEventListener('click', (ev) => {
      const b = svg.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top;
      let best = null, d2 = 14 * 14;
      for (const p of dots) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < d2) { d2 = d; best = p.p; } }
      if (best || ev.target.tagName === 'svg') pick(best);
    });
    update();
  }

  function update() {
    const test = PRESETS[state.preset], s = state.q.trim().toLowerCase();
    view = rows.filter((r) => test(r) && (!s || r[NAME].toLowerCase().includes(s) || id(r[N]).toLowerCase().includes(s)));
    const [key, dir] = state.sort;
    const val = (r) => (key === NAME ? r[NAME] : key === DIAM ? width(r) : r[key]);
    view.sort((a, b) => { const x = val(a), y = val(b); if (x == null || y == null) return (x == null) - (y == null); return (typeof x === 'string' ? x.localeCompare(y, loc) : x - y) * dir; });
    inView = new Set(view.map((r) => r[N]));
    root.querySelectorAll('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.preset === state.preset));
    root.querySelectorAll('th').forEach((th) => { if (Number(th.dataset.key) === key) th.setAttribute('aria-sort', dir > 0 ? 'ascending' : 'descending'); else th.removeAttribute('aria-sort'); });
    $('[data-count]').textContent = `${int(view.length)} / ${int(rows.length)}`;
    table(); draw();
  }

  function table() {
    const pages = Math.max(1, Math.ceil(view.length / PAGE));
    state.page = Math.min(Math.max(0, state.page), pages - 1);
    const slice = view.slice(state.page * PAGE, (state.page + 1) * PAGE);
    $('tbody').replaceChildren(...slice.map((r) => {
      const tr = el('tr'), td = el('td'), a = el('a', 'strong', r[NAME]);
      a.href = `${base}/atlas/${id(r[N])}/`;
      td.append(a, el('span', 'sub mono', id(r[N])));
      const size = el('td', 'n', widthText(r));
      if (!r[DIAM]) size.append(el('span', 'sub', T.est));
      tr.append(td, size, el('td', null, r[NEXT] ? day(r[NEXT]) : T.noPass), el('td', 'n', r[NEXT_AU] != null ? fmt(ld(r[NEXT_AU]), 2) : T.noPass), el('td', 'n', int(r[MOID] * T.AU_KM)));
      return tr;
    }));
    if (!slice.length) { const tr = el('tr'), td = el('td', 'muted', T.none); td.colSpan = COLS.length; tr.append(td); $('tbody').append(tr); }
    $('[data-range]').textContent = view.length ? `${int(state.page * PAGE + 1)}–${int(Math.min(view.length, (state.page + 1) * PAGE))} / ${int(view.length)}` : '';
    $('[data-prev]').disabled = state.page === 0;
    $('[data-next]').disabled = state.page >= pages - 1;
  }

  // ---- Every pass: when (left to right, 100 years) and how close (higher is closer, on a scale of tens). ----
  function draw() {
    const svg = $('[data-passes]');
    const W = Math.round(svg.getBoundingClientRect().width);
    if (!W || !passes.length) return;
    const small = W < 560, left = small ? 34 : 44, right = W - 12, top = 14, H0 = small ? 230 : 300, bottom = top + H0;
    const t0 = Date.parse(passes[0][1]), t1 = t0 + 100 * 365.25 * 864e5;
    const X = (iso) => left + ((Date.parse(iso) - t0) / (t1 - t0)) * (right - left);
    const lo = Math.log10(0.05), hi = Math.log10(20); // from a twentieth to twenty times the distance to the Moon
    const Y = (v) => top + ((Math.log10(Math.min(20, Math.max(0.05, v))) - lo) / (hi - lo)) * H0;
    svg.setAttribute('viewBox', `0 0 ${W} ${bottom + 34}`); svg.setAttribute('height', bottom + 34);
    const kids = [], filtered = view.length !== rows.length;
    for (const v of [0.1, 1, 10]) {
      kids.push(svgEl('line', { x1: left, x2: right, y1: Y(v), y2: Y(v), class: v === 1 ? 'ax' : 'grid' }));
      const t = svgEl('text', { x: left - 4, y: Y(v) + 3, 'text-anchor': 'end' }); t.textContent = fmt(v); kids.push(t);
    }
    const moon = svgEl('text', { x: right, y: Y(1) - 4, 'text-anchor': 'end', class: 'cap' }); moon.textContent = T.moon; kids.push(moon);
    const y0 = new Date(t0).getUTCFullYear();
    for (let k = 0; k <= 100; k += small ? 25 : 10) {
      const iso = `${y0 + k}-01-01`, x = X(iso);
      if (x < left || x > right) continue;
      kids.push(svgEl('line', { x1: x, x2: x, y1: top, y2: bottom, class: 'grid' }));
      const t = svgEl('text', { x, y: bottom + 14, 'text-anchor': 'middle' }); t.textContent = String(y0 + k); kids.push(t);
    }
    const cap = svgEl('text', { x: left, y: bottom + 30, class: 'cap' }); cap.textContent = T.axisY; kids.push(cap);
    dots = [];
    for (const p of passes) {
      const r = byN.get(p[0]); if (!r) continue;
      const x = X(p[1]), y = Y(ld(p[2])), w = width(r);
      const rad = Math.min(7, Math.max(1.6, 1.2 * Math.log10(w / 50)));
      const on = !filtered || inView.has(p[0]);
      kids.push(svgEl('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: rad.toFixed(1), fill: r[WATCH] != null ? '#d98b7a' : '#c4ad72', opacity: on ? 0.75 : 0.08 }));
      dots.push({ p, x, y });
      if (p === picked) kids.push(svgEl('circle', { cx: x, cy: y, r: rad + 4, class: 'ring' }));
    }
    // The closest pass, named.
    const best = passes.reduce((a, b) => (b[2] < a[2] ? b : a));
    const bx = X(best[1]), by = Y(ld(best[2])), label = svgEl('text', { x: Math.min(bx + 8, right - 80), y: by + 4, class: 'name' });
    label.textContent = byN.get(best[0])[NAME]; kids.push(label);
    svg.replaceChildren(...kids);
  }

  function pick(p) {
    picked = p === picked ? null : p;
    const info = $('[data-picked]');
    if (!picked) { info.replaceChildren(el('span', null, T.hint)); draw(); return; }
    const r = byN.get(picked[0]);
    const a = el('a', null, r[NAME]); a.href = `${base}/atlas/${id(r[N])}/`;
    const km = picked[2] * T.AU_KM;
    const bits = [day(picked[1]), `${km >= 1e6 ? `${fmt(km / 1e6)} ${T.million}` : `${int(km)} ${T.km}`}`, `${fmt(ld(picked[2]), 2)} ${T.ld}`, `${widthText(r)} ${T.m}${r[DIAM] ? '' : ` (${T.est})`}`, id(r[N])];
    info.replaceChildren(a, el('span', null, bits.join(' · ')));
    draw();
  }
})();
