// Comets: every numbered periodic comet on one scale of how often it comes back, and the list. One download.
(() => {
  'use strict';
  const root = document.querySelector('[data-comets]');
  if (!root) return;
  const T = JSON.parse(document.getElementById('comets-i18n').textContent);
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

  const N = 0, NAME = 1, PER = 2, Q = 3, DIAM = 4, LAST = 5, NEXT = 6, GONE = 7;
  const PAGE = 50;
  let rows = [], view = [], inView = new Set(), picked = null, dots = [];
  const state = { preset: 'all', q: '', sort: [N, 1], page: 0 };
  const year = new Date().getUTCFullYear();
  const PRESETS = { all: () => true, soon: (r) => r[NEXT] && r[NEXT] <= year + 5, long: (r) => r[PER] >= 20, gone: (r) => !!r[GONE] };
  const COLS = [[NAME, T.cols.name], [PER, T.cols.every], [Q, T.cols.q], [LAST, T.cols.last], [NEXT, T.cols.next]];
  const NUMERIC = new Set([PER, Q, NEXT]);
  const km = (au) => `${fmt((au * T.AU_KM) / 1e6)} ${T.million}`;

  fetch('/api/v1/comets/index.json', { headers: { accept: 'application/json' } })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => { rows = d.rows; start(); })
    .catch(() => { $('[data-status]').textContent = T.fail; });

  function start() {
    $('[data-status]').textContent = T.ready;
    $('input').addEventListener('input', (e) => { state.q = e.target.value; state.page = 0; update(); });
    root.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => { state.preset = b.dataset.preset; state.page = 0; update(); }));
    const tr = $('thead tr');
    COLS.forEach(([key, label], i) => {
      const th = el('th', NUMERIC.has(key) ? 'n' : null), b = el('button', null, label);
      b.type = 'button';
      b.addEventListener('click', () => { state.sort = state.sort[0] === key ? [key, -state.sort[1]] : [key, 1]; state.page = 0; update(); });
      th.append(b); th.dataset.key = key; tr.append(th);
      if (!i) th.scope = 'col';
    });
    $('[data-prev]').addEventListener('click', () => { state.page--; table(); });
    $('[data-next]').addEventListener('click', () => { state.page++; table(); });
    root.querySelector('[data-ready]').hidden = false;
    const svg = $('[data-scale]');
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
    const test = PRESETS[state.preset], s = state.q.trim().toLowerCase();
    view = rows.filter((r) => test(r) && (!s || r[NAME].toLowerCase().includes(s) || id(r[N]).toLowerCase().includes(s)));
    const [key, dir] = state.sort;
    view.sort((a, b) => { const x = key === NAME ? a[NAME] : a[key], y = key === NAME ? b[NAME] : b[key]; if (x == null || y == null) return (x == null) - (y == null); return (typeof x === 'string' ? x.localeCompare(y, loc) : x - y) * dir; });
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
      const tr = el('tr'), td = el('td'), a = el('a', 'strong', r[NAME]);
      a.href = `${base}/atlas/${id(r[N])}/`;
      td.append(a, el('span', 'sub mono', id(r[N]) + (r[GONE] ? ` · ${T.gone}` : '')));
      tr.append(td, el('td', 'n', r[PER] != null ? fmt(r[PER]) : '—'), el('td', 'n', r[Q] != null ? km(r[Q]) : '—'), el('td', null, r[LAST] ? day(r[LAST]) : '—'), el('td', 'n', r[NEXT] ? String(r[NEXT]) : '—'));
      return tr;
    }));
    if (!slice.length) { const tr = el('tr'), td = el('td', 'muted', T.none); td.colSpan = COLS.length; tr.append(td); $('tbody').append(tr); }
    $('[data-range]').textContent = view.length ? `${int(state.page * PAGE + 1)}–${int(Math.min(view.length, (state.page + 1) * PAGE))} / ${int(view.length)}` : '';
    $('[data-prev]').disabled = state.page === 0;
    $('[data-next]').disabled = state.page >= pages - 1;
  }

  // ---- One row of dots, from a period of 3 years (left) to 1,000 years (right); dots that share a period stack up. ----
  function draw() {
    const svg = $('[data-scale]');
    const W = Math.round(svg.getBoundingClientRect().width);
    if (!W || !rows.length) return;
    const small = W < 560, left = small ? 14 : 22, right = W - (small ? 14 : 22);
    const lo = Math.log10(3), hi = Math.log10(1000), X = (p) => left + ((Math.log10(Math.min(1000, Math.max(3, p))) - lo) / (hi - lo)) * (right - left);
    // Dots get smaller where many share a period, so the picture keeps a sensible height.
    const sorted = rows.filter((r) => r[PER]).sort((a, b) => a[PER] - b[PER]), limit = small ? 100 : 140;
    let r0 = small ? 2 : 2.8, step, placed;
    for (;;) {
      step = r0 * 2 + (small ? 0.4 : 0.6); placed = [];
      for (const r of sorted) {
        const x = X(r[PER]);
        let y = 0;
        for (let k = 0; k < 800; k++) { y = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step; if (!placed.some((p) => Math.abs(p.x - x) < step && (p.x - x) ** 2 + (p.y - y) ** 2 < step * step)) break; }
        placed.push({ r, x, y });
      }
      if (Math.max(...placed.map((p) => Math.abs(p.y))) <= limit || r0 < 1.1) break;
      r0 *= 0.85;
    }
    const reach = Math.max(...placed.map((p) => Math.abs(p.y))) + r0, top = 30, mid = top + reach, axis = mid + reach + 10, H = axis + 36;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H);
    const kids = [svgEl('line', { x1: left, x2: right, y1: axis, y2: axis, class: 'ax' })];
    for (const p of [3, 5, 10, 20, 50, 100, 200, 500, 1000]) {
      const x = X(p);
      kids.push(svgEl('line', { x1: x, x2: x, y1: top - 4, y2: axis, class: 'grid' }));
      if (!small || [3, 10, 100, 1000].includes(p)) { const t = svgEl('text', { x, y: axis + 16, 'text-anchor': p === 3 ? 'start' : p === 1000 ? 'end' : 'middle' }); t.textContent = fmt(p); kids.push(t); }
    }
    const cap = svgEl('text', { x: left, y: axis + 31, class: 'cap' }); cap.textContent = T.axis; kids.push(cap);
    const filtered = view.length !== rows.length;
    dots = [];
    for (const p of placed) {
      const on = !filtered || inView.has(p.r), rad = p.r[DIAM] ? Math.min(r0 + 3, r0 + Math.log10(p.r[DIAM] + 1) * 2) : r0;
      kids.push(svgEl('circle', { cx: p.x.toFixed(1), cy: (mid + p.y).toFixed(1), r: rad.toFixed(1), fill: p.r[GONE] ? 'none' : '#8fc4a9', stroke: '#8fc4a9', 'stroke-width': p.r[GONE] ? 1 : 0, opacity: on ? 0.9 : 0.12 }));
      dots.push({ r: p.r, x: p.x, y: mid + p.y });
      if (p.r === picked) kids.push(svgEl('circle', { cx: p.x, cy: mid + p.y, r: rad + 4, class: 'ring' }));
    }
    // A few names: Halley, Encke, Swift-Tuttle, and the one picked.
    const boxes = [];
    for (const r of rows.filter((r) => ['1P/Halley', '2P/Encke', '109P/Swift-Tuttle', '67P/Churyumov-Gerasimenko'].includes(r[NAME]) || r === picked)) {
      const p = dots.find((d) => d.r === r); if (!p) continue;
      const text = r[NAME], w = text.length * (small ? 5.6 : 6.2) + 6;
      const x0 = Math.min(Math.max(p.x - w / 2, 2), W - w - 2);
      let row = -1;
      for (let k = 0; k < 2 && row < 0; k++) { const y = 10 + k * 12; if (!boxes.some((b) => b.y === y && x0 < b.x + b.w && x0 + w > b.x)) row = y; }
      if (row < 0) continue;
      boxes.push({ x: x0, y: row, w });
      kids.push(svgEl('line', { x1: p.x, x2: p.x, y1: row + 3, y2: p.y - r0 - 1, class: 'lead' }));
      const t = svgEl('text', { x: x0 + w / 2, y: row, 'text-anchor': 'middle', class: r === picked ? 'name on' : 'name' }); t.textContent = text; kids.push(t);
    }
    svg.replaceChildren(...kids);
  }

  function pick(r) {
    picked = r === picked ? null : r;
    const info = $('[data-picked]');
    if (!picked) { info.replaceChildren(el('span', null, T.hint)); draw(); return; }
    const a = el('a', null, picked[NAME]); a.href = `${base}/atlas/${id(picked[N])}/`;
    const bits = [`${T.every} ${fmt(picked[PER])} ${T.years}`, picked[Q] != null ? km(picked[Q]) : null, picked[GONE] ? T.gone : picked[NEXT] ? `${T.next} ${picked[NEXT]}` : null, id(picked[N])].filter(Boolean);
    info.replaceChildren(a, el('span', null, bits.join(' · ')));
    draw();
  }
})();
