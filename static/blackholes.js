// Black holes with measured masses: every one on a single scale of mass, and the list. One download.
(() => {
  'use strict';
  const root = document.querySelector('[data-blackholes]');
  if (!root) return;
  const T = JSON.parse(document.getElementById('blackholes-i18n').textContent);
  const es = document.documentElement.lang === 'es';
  const base = es ? '/es' : '';
  const loc = es ? 'es-MX' : 'en-US';
  const fmt = (v, sig = 3) => new Intl.NumberFormat(loc, { maximumSignificantDigits: sig }).format(v);
  const int = (v) => new Intl.NumberFormat(loc).format(v);
  const id = (n) => 'OMN-OBJ-' + String(n).padStart(8, '0');
  const $ = (s) => root.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

  const N = 0, NAME = 1, FAM = 2, OWN = 3, HOST = 4, MASS = 6, LOW = 7, HIGH = 8, MIS = 9, DIST = 10, DIS = 11, METHOD = 12;
  const PAGE = 50;
  let rows = [], view = [], inView = new Set(), picked = null, dots = [];
  const state = { preset: 'all', q: '', sort: [MASS, -1], page: 0 };
  const name = (r) => T.names[r[N]] || (r[OWN] ? r[NAME] : `${T.bhOf} ${r[HOST]}`);
  // 21,000,000,000 → "21 billion"; 4,297,000 → "4.3 million"; 9.62 → "9.62".
  const amount = (v) => (v >= 1e9 ? `${fmt(v / 1e9, 2)} ${T.billion}` : v >= 1e6 ? `${fmt(v / 1e6, 2)} ${T.million}` : fmt(v, 3));
  const massText = (r) => (r[MIS] === 'range' ? `${amount(r[LOW])}–${amount(r[HIGH])}` : `${T.is[r[MIS]] ? T.is[r[MIS]] + ' ' : ''}${amount(r[MASS])}`);
  const distText = (r) => `${T.is[r[DIS]] ? T.is[r[DIS]] + ' ' : r[DIS] === 'range' ? '~' : ''}${amount(r[DIST])}`;
  const PRESETS = { all: () => true, centre: (r) => r[FAM] === 'centre', star: (r) => r[FAM] === 'star', merger: (r) => r[FAM] === 'merger' };
  const COLS = [[NAME, T.cols.name], [FAM, T.cols.family], [MASS, T.cols.mass], [DIST, T.cols.dist], [METHOD, T.cols.method]];
  const NUMERIC = new Set([MASS, DIST]);
  const COLOUR = { centre: '#c4ad72', star: '#8fa6c8', merger: '#8fc4a9' };

  fetch('/api/v1/black-holes/index.json', { headers: { accept: 'application/json' } })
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
      b.addEventListener('click', () => { state.sort = state.sort[0] === key ? [key, -state.sort[1]] : [key, key === MASS ? -1 : 1]; state.page = 0; update(); });
      th.append(b); th.dataset.key = key; tr.append(th);
      if (!i) th.scope = 'col';
    });
    $('[data-prev]').addEventListener('click', () => { state.page--; table(); });
    $('[data-next]').addEventListener('click', () => { state.page++; table(); });
    root.querySelector('[data-ready]').hidden = false;
    const svg = $('[data-scale]');
    let lastW = 0;
    new ResizeObserver(() => { const w = Math.round(svg.getBoundingClientRect().width); if (w !== lastW) { lastW = w; draw(); } }).observe(svg);
    // A touch picks the nearest dot, if one is close enough: the dots are small.
    svg.addEventListener('click', (ev) => {
      const b = svg.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top;
      let best = null, d2 = 14 * 14;
      for (const p of dots) { const d = (p.x - x) ** 2 + (p.cy - y) ** 2; if (d < d2) { d2 = d; best = p.r; } }
      if (best || ev.target.tagName === 'svg') pick(best);
    });
    update();
  }

  function update() {
    const test = PRESETS[state.preset], s = state.q.trim().toLowerCase();
    view = rows.filter((r) => test(r) && (!s || name(r).toLowerCase().includes(s) || r[NAME].toLowerCase().includes(s) || id(r[N]).toLowerCase().includes(s)));
    const [key, dir] = state.sort;
    const val = (r) => (key === NAME ? name(r) : key === FAM ? T.families[r[FAM]] : key === METHOD ? T.methods[r[METHOD]] || r[METHOD] : r[key]);
    view.sort((a, b) => {
      const x = val(a), y = val(b);
      return (typeof x === 'string' ? x.localeCompare(y, loc) : x - y) * dir || b[MASS] - a[MASS];
    });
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
      const tr = el('tr'), td = el('td'), a = el('a', 'strong', name(r));
      a.href = `${base}/atlas/${id(r[N])}/`;
      td.append(a, el('span', 'sub mono', id(r[N])));
      tr.append(td, el('td', null, T.families[r[FAM]]), el('td', 'n', massText(r)), el('td', 'n', distText(r)), el('td', null, T.methods[r[METHOD]] || r[METHOD]));
      return tr;
    }));
    if (!slice.length) { const tr = el('tr'), td = el('td', 'muted', T.none); td.colSpan = COLS.length; tr.append(td); $('tbody').append(tr); }
    $('[data-range]').textContent = view.length ? `${int(state.page * PAGE + 1)}–${int(Math.min(view.length, (state.page + 1) * PAGE))} / ${int(view.length)}` : '';
    $('[data-prev]').disabled = state.page === 0;
    $('[data-next]').disabled = state.page >= pages - 1;
  }

  // ---- The scale: one row of dots from 1 Sun to 100 billion, each dot pushed up or down until it touches no other. ----
  function draw() {
    const svg = $('[data-scale]');
    const W = Math.round(svg.getBoundingClientRect().width);
    if (!W || !rows.length) return;
    const small = W < 560;
    const left = small ? 14 : 22, right = W - (small ? 14 : 22), X = (m) => left + (Math.log10(Math.max(1, m)) / 11) * (right - left);
    // Dots get smaller where many share a mass, so the picture keeps a sensible height.
    const sorted = rows.slice().sort((a, b) => a[MASS] - b[MASS]), limit = small ? 110 : 150;
    let r0 = small ? 2.4 : 3.2, step, placed;
    for (;;) {
      step = r0 * 2 + (small ? 0.5 : 0.8);
      placed = [];
      for (const r of sorted) {
        const x = X(r[MASS]);
        let y = 0;
        for (let k = 0; k < 600; k++) {
          y = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step;
          if (!placed.some((p) => Math.abs(p.x - x) < step && (p.x - x) ** 2 + (p.y - y) ** 2 < step * step)) break;
        }
        placed.push({ r, x, y });
      }
      if (Math.max(...placed.map((p) => Math.abs(p.y))) <= limit || r0 < 1.4) break;
      r0 *= 0.85;
    }
    const reach = Math.max(step, ...placed.map((p) => Math.abs(p.y))) + r0;
    const top = 44, mid = top + reach, axis = mid + reach + 10, H = axis + 40;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('height', H);
    const kids = [];
    // Axis and its marks: one every power of ten; on a phone, one label every other mark.
    kids.push(svgEl('line', { x1: left, x2: right, y1: axis, y2: axis, class: 'ax' }));
    for (let i = 0; i <= 11; i++) {
      const x = left + (i / 11) * (right - left);
      kids.push(svgEl('line', { x1: x, x2: x, y1: axis, y2: axis + 5, class: 'ax' }));
      kids.push(svgEl('line', { x1: x, x2: x, y1: top - 6, y2: axis, class: 'grid' }));
      if (!small || i % 2 === 0) { const t = svgEl('text', { x, y: axis + 18, 'text-anchor': i === 0 ? 'start' : i === 11 ? 'end' : 'middle' }); t.textContent = T.ticks[i]; kids.push(t); }
    }
    const title = svgEl('text', { x: left, y: axis + 34, class: 'cap' }); title.textContent = T.axis; kids.push(title);
    const filtered = view.length !== rows.length;
    dots = placed.map((p) => ({ r: p.r, x: p.x, cy: mid + p.y }));
    placed.forEach((p) => {
      const on = !filtered || inView.has(p.r), limit = p.r[MIS] === 'at least' || p.r[MIS] === 'at most';
      const c = svgEl('circle', { cx: p.x.toFixed(1), cy: (mid + p.y).toFixed(1), r: r0, fill: limit ? 'none' : COLOUR[p.r[FAM]], stroke: COLOUR[p.r[FAM]], 'stroke-width': limit ? 1.2 : 0, opacity: on ? 1 : 0.18 });
      if (p.r === picked) c.setAttribute('class', 'on');
      kids.push(c);
    });
    // The picked one: its range, from the low end to the high end of its mass.
    if (picked) {
      const p = placed.find((q) => q.r === picked);
      if (p && picked[LOW] != null && picked[HIGH] != null) kids.push(svgEl('line', { x1: X(picked[LOW]), x2: X(picked[HIGH]), y1: mid + p.y, y2: mid + p.y, class: 'range' }));
      if (p) kids.push(svgEl('circle', { cx: p.x, cy: mid + p.y, r: r0 + 4, class: 'ring' }));
    }
    // Names of a few, above the dots: never one on top of another, never outside the picture.
    const named = new Set([...Object.keys(T.names).map(Number)]);
    const heaviest = rows.reduce((a, b) => (b[MASS] > a[MASS] ? b : a));
    const starTop = rows.filter((r) => r[FAM] === 'star').reduce((a, b) => (b[MASS] > a[MASS] ? b : a));
    const famous = rows.filter((r) => named.has(r[N]) || r[NAME] === 'M87*' || r[NAME] === 'GW150914' || r === heaviest || r === starTop || r === picked);
    const boxes = [];
    for (const r of famous.sort((a, b) => (b === picked) - (a === picked) || a[MASS] - b[MASS])) {
      const p = placed.find((q) => q.r === r);
      const text = T.names[r[N]] || (r[OWN] ? r[NAME] : r[HOST]), w = text.length * (small ? 5.6 : 6.2) + 6;
      let x0 = Math.min(Math.max(p.x - w / 2, 2), W - w - 2);
      let row = -1;
      for (let k = 0; k < 3 && row < 0; k++) { const y = 12 + k * 13; if (!boxes.some((b) => b.y === y && x0 < b.x + b.w && x0 + w > b.x)) row = y; }
      if (row < 0) continue;
      boxes.push({ x: x0, y: row, w });
      kids.push(svgEl('line', { x1: p.x, x2: p.x, y1: row + 3, y2: mid + p.y - r0 - 1, class: 'lead' }));
      const t = svgEl('text', { x: x0 + w / 2, y: row, 'text-anchor': 'middle', class: r === picked ? 'name on' : 'name' }); t.textContent = text; kids.push(t);
    }
    svg.replaceChildren(...kids);
  }

  function pick(r) {
    picked = r === picked ? null : r;
    const info = $('[data-picked]');
    if (!picked) { info.replaceChildren(el('span', null, T.hint)); draw(); return; }
    const a = el('a', null, name(picked)); a.href = `${base}/atlas/${id(picked[N])}/`;
    const bits = [T.families[picked[FAM]], `${massText(picked)} ${T.suns}`, `${distText(picked)} ${T.ly}`, T.methods[picked[METHOD]] || picked[METHOD], id(picked[N])];
    info.replaceChildren(a, el('span', null, bits.join(' · ')));
    draw();
  }
})();
