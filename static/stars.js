// Stars seen with the naked eye: the whole sky on one map, and the list. One download.
(() => {
  'use strict';
  const root = document.querySelector('[data-stars]');
  if (!root) return;
  const T = JSON.parse(document.getElementById('stars-i18n').textContent);
  const es = document.documentElement.lang === 'es';
  const base = es ? '/es' : '';
  const loc = es ? 'es-MX' : 'en-US';
  const fmt = (v, sig = 3) => new Intl.NumberFormat(loc, { maximumSignificantDigits: sig }).format(v);
  const int = (v) => new Intl.NumberFormat(loc).format(Math.round(v));
  const id = (n) => 'OMN-OBJ-' + String(n).padStart(8, '0');
  const $ = (s) => root.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  const N = 0, NAME = 1, CON = 2, V = 3, BV = 4, DIST = 5, IAU = 7, RA = 8, DEC = 9;
  const PAGE = 50;
  let rows = [], view = [], inView = new Set(), picked = null, shown = [];
  const state = { preset: 'all', q: '', sort: [V, 1], page: 0 };
  const con = (r) => (r[CON] && T.cons[r[CON]]) || '';
  const colourIndex = (bv) => (bv == null ? null : bv < 0 ? 0 : bv < 0.3 ? 1 : bv < 0.6 ? 2 : bv < 0.8 ? 3 : bv < 1.4 ? 4 : 5);
  // A star's colour on the map, from its colour index: blue-white to red.
  const RGB = (bv) => { const t = Math.max(-0.3, Math.min(1.8, bv == null ? 0.6 : bv)); const k = (t + 0.3) / 2.1; return `rgb(${Math.round(170 + 85 * Math.min(1, k * 1.6))},${Math.round(200 + 40 * (1 - Math.abs(k - 0.35) * 2))},${Math.round(255 - 170 * k)})`; };
  const PRESETS = { all: () => true, bright: (r) => r[V] < 2.5, named: (r) => !!r[IAU], near: (r) => r[DIST] != null && r[DIST] <= 100 };
  const COLS = [[NAME, T.cols.name], [CON, T.cols.con], [V, T.cols.v], [DIST, T.cols.dist], [BV, T.cols.colour]];
  const NUMERIC = new Set([V, DIST]);

  fetch('/api/v1/stars/index.json', { headers: { accept: 'application/json' } })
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
    mapSetup();
    update();
  }

  function update() {
    const test = PRESETS[state.preset], s = state.q.trim().toLowerCase();
    view = rows.filter((r) => test(r) && (!s || r[NAME].toLowerCase().includes(s) || con(r).toLowerCase().includes(s) || id(r[N]).toLowerCase().includes(s)));
    const [key, dir] = state.sort;
    const val = (r) => (key === NAME ? r[NAME] : key === CON ? con(r) : r[key]);
    view.sort((a, b) => { const x = val(a), y = val(b); if (x == null || y == null) return (x == null) - (y == null) || a[V] - b[V]; return (typeof x === 'string' ? x.localeCompare(y, loc) : x - y) * dir || a[V] - b[V]; });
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
      td.append(a, el('span', 'sub mono', id(r[N])));
      const c = colourIndex(r[BV]);
      tr.append(td, el('td', null, con(r)), el('td', 'n', String(r[V]).replace('-', '−')), el('td', 'n', r[DIST] != null ? int(r[DIST]) : '—'), el('td', null, c == null ? '—' : T.colours[c]));
      return tr;
    }));
    if (!slice.length) { const tr = el('tr'), td = el('td', 'muted', T.none); td.colSpan = COLS.length; tr.append(td); $('tbody').append(tr); }
    $('[data-range]').textContent = view.length ? `${int(state.page * PAGE + 1)}–${int(Math.min(view.length, (state.page + 1) * PAGE))} / ${int(view.length)}` : '';
    $('[data-prev]').disabled = state.page === 0;
    $('[data-next]').disabled = state.page >= pages - 1;
  }

  // ---- The map: the whole sky in an oval (Hammer projection), right ascension growing to the left, as seen from inside. ----
  const canvas = $('canvas'), ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  const project = (ra, dec) => {
    let l = ((ra - 180 + 540) % 360) - 180; // centred on 12 h
    const lam = (-l * Math.PI) / 180, phi = (dec * Math.PI) / 180;
    const z = Math.sqrt(1 + Math.cos(phi) * Math.cos(lam / 2));
    const x = (2 * Math.SQRT2 * Math.cos(phi) * Math.sin(lam / 2)) / z, y = (Math.SQRT2 * Math.sin(phi)) / z;
    const k = Math.min(W / (4 * Math.SQRT2), H / (2 * Math.SQRT2)) * 0.97;
    return [W / 2 + x * k, H / 2 - y * k];
  };
  function size() { const b = canvas.getBoundingClientRect(); if (!b.width) return; dpr = Math.min(devicePixelRatio || 1, 2); W = b.width; H = b.height; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  function draw() {
    if (!W || !rows.length) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(236,238,241,.14)'; ctx.lineWidth = 1;
    // Meridians every 6 hours (the two outer ones are the edge of the oval) and the celestial equator.
    for (const ra of [0, 90, 180, 270, 359.999]) { ctx.beginPath(); for (let d = -90; d <= 90; d += 3) { const [x, y] = project(ra, d); if (d === -90) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); }
    ctx.beginPath(); for (let ra = 0; ra <= 360; ra += 3) { const [x, y] = project(ra === 360 ? 359.999 : ra, 0); if (!ra) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.strokeStyle = 'rgba(196,173,114,.35)'; ctx.stroke();
    ctx.font = '400 10px "Plex Mono", ui-monospace, Menlo, monospace'; ctx.fillStyle = '#7d8490'; ctx.textAlign = 'center';
    ctx.fillText(T.north, W / 2, 12); ctx.fillText(T.south, W / 2, H - 4);
    const filtered = view.length !== rows.length;
    shown = [];
    for (let i = rows.length - 1; i >= 0; i--) { // faintest first, so bright stars sit on top
      const r = rows[i], [x, y] = project(r[RA], r[DEC]);
      const on = !filtered || inView.has(r), rad = Math.max(W < 560 ? 0.35 : 0.45, (6.3 - r[V]) * (W < 560 ? 0.27 : 0.58));
      ctx.globalAlpha = on ? 1 : 0.12; ctx.fillStyle = RGB(r[BV]);
      ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.2832); ctx.fill();
      shown.push({ r, x, y });
    }
    ctx.globalAlpha = 1;
    // Names of the brightest, never one over another.
    const taken = [], limit = W < 560 ? 0.5 : 1.6;
    const write = (text, x, y, colour) => {
      const w = ctx.measureText(text).width, x0 = Math.min(Math.max(x + 6, 2), W - w - 2), box = [x0, y - 8, x0 + w, y + 4];
      if (taken.some((t) => box[0] < t[2] + 4 && box[2] > t[0] - 4 && box[1] < t[3] + 2 && box[3] > t[1] - 2)) return;
      taken.push(box); ctx.textAlign = 'left'; ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(4,6,10,.85)'; ctx.strokeText(text, x0, y); ctx.fillStyle = colour; ctx.fillText(text, x0, y);
    };
    if (picked) { const p = shown.find((s) => s.r === picked); if (p) { ctx.strokeStyle = '#eceef1'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, 6.2832); ctx.stroke(); write(picked[NAME], p.x, p.y + 3, '#eceef1'); } }
    for (const r of rows) { if (r[V] > limit || !r[IAU] || r === picked) continue; if (filtered && !inView.has(r)) continue; const p = shown.find((s) => s.r === r); if (p) write(r[NAME], p.x, p.y + 3, '#a9afb9'); }
  }
  function pick(r) {
    picked = r === picked ? null : r;
    const info = $('[data-picked]');
    if (!picked) { info.replaceChildren(el('span', null, T.hint)); draw(); return; }
    const a = el('a', null, picked[NAME]); a.href = `${base}/atlas/${id(picked[N])}/`;
    const bits = [con(picked), `${T.mag} ${String(picked[V]).replace('-', '−')}`, picked[DIST] != null ? `${int(picked[DIST])} ${T.ly}` : null, id(picked[N])].filter(Boolean);
    info.replaceChildren(a, el('span', null, bits.join(' · ')));
    draw();
  }
  function mapSetup() {
    let lastW = 0;
    new ResizeObserver(() => { const w = Math.round(canvas.getBoundingClientRect().width); if (w !== lastW) { lastW = w; size(); draw(); } }).observe(canvas);
    canvas.addEventListener('click', (ev) => {
      const b = canvas.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top;
      let best = null, d2 = 12 * 12;
      for (const p of shown) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < d2 || (d === d2 && best && p.r[V] < best[V])) { d2 = d; best = p.r; } }
      pick(best);
    });
  }
})();
