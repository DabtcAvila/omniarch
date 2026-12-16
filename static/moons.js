// Moons of the Solar System: each planet with its moons at their distances, and the list. One download.
(() => {
  'use strict';
  const root = document.querySelector('[data-moons]');
  if (!root) return;
  const T = JSON.parse(document.getElementById('moons-i18n').textContent);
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

  const N = 0, NAME = 1, PLANET = 2, DIST = 3, PERIOD = 4, TILT = 5, RADIUS = 7;
  const PAGE = 50;
  const ORDER = ['Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
  let rows = [], view = [], inView = new Set(), picked = null, dots = [];
  const first = (location.hash || '').slice(1);
  const state = { preset: T.keys[first] ? first : 'all', q: '', sort: [null, 1], page: 0 };
  const dist = (v) => (v >= 1e6 ? `${fmt(v / 1e6)} ${T.million}` : `${int(v)} ${T.km}`);
  const turn = (d) => (d < 1 ? `${fmt(d * 24, 2)} ${T.h}` : d < 730 ? `${fmt(d)} ${T.d}` : `${fmt(d / 365.25)} ${T.y}`);
  const back = (r) => r[TILT] > 90;
  const nm = (r) => T.names[r[N]] || r[NAME];
  const COLS = [[NAME, T.cols.name], [PLANET, T.cols.planet], [DIST, T.cols.dist], [PERIOD, T.cols.turn], [RADIUS, T.cols.size], [TILT, T.cols.way]];
  const NUMERIC = new Set([DIST, PERIOD, RADIUS]);

  fetch('/api/v1/moons/index.json', { headers: { accept: 'application/json' } })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => { rows = d.rows; start(); })
    .catch(() => { $('[data-status]').textContent = T.fail; });

  function start() {
    $('[data-status]').textContent = T.ready;
    $('input').addEventListener('input', (e) => { state.q = e.target.value; state.page = 0; update(); });
    root.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => { state.preset = b.dataset.preset; state.page = 0; history.replaceState(null, '', b.dataset.preset === 'all' ? location.pathname : `#${b.dataset.preset}`); update(); }));
    const tr = $('thead tr');
    COLS.forEach(([key, label], i) => {
      const th = el('th', NUMERIC.has(key) ? 'n' : null), b = el('button', null, label);
      b.type = 'button';
      b.addEventListener('click', () => { state.sort = state.sort[0] === key ? [key, -state.sort[1]] : [key, key === RADIUS ? -1 : 1]; state.page = 0; update(); });
      th.append(b); th.dataset.key = key; tr.append(th);
      if (!i) th.scope = 'col';
    });
    $('[data-prev]').addEventListener('click', () => { state.page--; table(); });
    $('[data-next]').addEventListener('click', () => { state.page++; table(); });
    root.querySelector('[data-ready]').hidden = false;
    const svg = $('[data-systems]');
    let lastW = 0;
    new ResizeObserver(() => { const w = Math.round(svg.getBoundingClientRect().width); if (w !== lastW) { lastW = w; draw(); } }).observe(svg);
    svg.addEventListener('click', (ev) => {
      const b = svg.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top;
      let best = null, d2 = 14 * 14;
      for (const p of dots) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < d2) { d2 = d; best = p.r; } }
      if (best || ev.target.tagName === 'svg') pick(best);
    });
    update();
  }

  function update() {
    const planet = T.keys[state.preset], s = state.q.trim().toLowerCase();
    view = rows.filter((r) => (!planet || r[PLANET] === planet) && (!s || nm(r).toLowerCase().includes(s) || r[NAME].toLowerCase().includes(s) || id(r[N]).toLowerCase().includes(s)));
    const [key, dir] = state.sort;
    if (key != null) {
      const val = (r) => (key === NAME ? nm(r) : key === PLANET ? ORDER.indexOf(r[PLANET]) : key === TILT ? (back(r) ? 1 : 0) : r[key]);
      view.sort((a, b) => { const x = val(a), y = val(b); if (x == null || y == null) return (x == null) - (y == null); return (typeof x === 'string' ? x.localeCompare(y, loc) : x - y) * dir; });
    }
    inView = new Set(view);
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
      const tr = el('tr'), td = el('td'), a = el('a', 'strong', nm(r));
      a.href = `${base}/atlas/${id(r[N])}/`;
      td.append(a, el('span', 'sub mono', id(r[N])));
      tr.append(td, el('td', null, T.planets[r[PLANET]]), el('td', 'n', dist(r[DIST])), el('td', 'n', turn(r[PERIOD])), el('td', 'n', r[RADIUS] ? int(2 * r[RADIUS]) : T.none2), el('td', null, back(r) ? T.back : T.fwd));
      return tr;
    }));
    if (!slice.length) { const tr = el('tr'), td = el('td', 'muted', T.none); td.colSpan = COLS.length; tr.append(td); $('tbody').append(tr); }
    $('[data-range]').textContent = view.length ? `${int(state.page * PAGE + 1)}–${int(Math.min(view.length, (state.page + 1) * PAGE))} / ${int(view.length)}` : '';
    $('[data-prev]').disabled = state.page === 0;
    $('[data-next]').disabled = state.page >= pages - 1;
  }

  // ---- One row per planet. Distance on a scale of tens: from 1,000 km (left) to 100 million km (right). ----
  function draw() {
    const svg = $('[data-systems]');
    const W = Math.round(svg.getBoundingClientRect().width);
    if (!W || !rows.length) return;
    const small = W < 560, left = small ? 64 : 96, right = W - 14, X = (km) => left + ((Math.log10(km) - 3) / 5) * (right - left);
    const planets = ORDER.filter((p) => rows.some((r) => r[PLANET] === p));
    const band = small ? 34 : 42, top = 10, H = top + planets.length * band + 34;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H);
    const kids = [], filtered = view.length !== rows.length;
    dots = [];
    for (let i = 0; i <= 5; i++) {
      const x = left + (i / 5) * (right - left);
      kids.push(svgEl('line', { x1: x, x2: x, y1: top, y2: top + planets.length * band, class: 'grid' }));
      if (!small || i % 2 === 0) { const t = svgEl('text', { x, y: top + planets.length * band + 16, 'text-anchor': i === 0 ? 'start' : i === 5 ? 'end' : 'middle' }); t.textContent = T.ticks[i]; kids.push(t); }
    }
    planets.forEach((p, k) => {
      const y = top + k * band + band / 2, mine = rows.filter((r) => r[PLANET] === p);
      kids.push(svgEl('line', { x1: left, x2: right, y1: y, y2: y, class: 'ax' }));
      const name = svgEl('text', { x: 0, y: y - 2, class: 'name' }); name.textContent = T.planets[p]; kids.push(name);
      const count = svgEl('text', { x: 0, y: y + 10, class: 'cap' }); count.textContent = `${mine.length} ${mine.length === 1 ? T.oneMoon : T.moonsWord}`; kids.push(count);
      // Moons at the same distance sit one above the other, alternating.
      const placed = [];
      for (const r of mine.slice().sort((a, b) => (b[RADIUS] || 0) - (a[RADIUS] || 0))) {
        const x = X(r[DIST]), rad = r[RADIUS] ? Math.min(9, Math.max(2.2, 1.4 * Math.log10(r[RADIUS] + 1) + 0.6)) : 1.7;
        let dy = 0;
        for (let j = 0; j < 9; j++) { dy = (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 3.2; if (!placed.some((q) => Math.abs(q.x - x) < q.rad + rad && Math.abs(q.dy - dy) < q.rad + rad)) break; }
        placed.push({ x, dy, rad });
        const on = !filtered || inView.has(r);
        const c = svgEl('circle', { cx: x.toFixed(1), cy: (y + dy).toFixed(1), r: rad.toFixed(1), fill: back(r) ? '#8fa6c8' : '#c4ad72', opacity: on ? (r[RADIUS] ? 0.95 : 0.7) : 0.12 });
        kids.push(c);
        dots.push({ r, x, y: y + dy });
        if (r === picked) kids.push(svgEl('circle', { cx: x, cy: y + dy, r: rad + 4, class: 'ring' }));
      }
    });
    svg.replaceChildren(...kids);
  }

  function pick(r) {
    picked = r === picked ? null : r;
    const info = $('[data-picked]');
    if (!picked) { info.replaceChildren(el('span', null, T.hint)); draw(); return; }
    const a = el('a', null, nm(picked)); a.href = `${base}/atlas/${id(picked[N])}/`;
    const bits = [T.planets[picked[PLANET]], dist(picked[DIST]), turn(picked[PERIOD]), picked[RADIUS] ? `${int(2 * picked[RADIUS])} km` : null, back(picked) ? T.back : null, id(picked[N])].filter(Boolean);
    info.replaceChildren(a, el('span', null, bits.join(' · ')));
    draw();
  }
})();
