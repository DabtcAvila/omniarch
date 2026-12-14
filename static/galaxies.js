// Nearby galaxies: a map you can turn, and the list. One download, then everything happens in the browser.
(() => {
  'use strict';
  const root = document.querySelector('[data-galaxies]');
  if (!root) return;
  const T = JSON.parse(document.getElementById('galaxies-i18n').textContent);
  const es = document.documentElement.lang === 'es';
  const base = es ? '/es' : '';
  const loc = es ? 'es-MX' : 'en-US';
  const fmt = (v, sig = 3) => new Intl.NumberFormat(loc, { maximumSignificantDigits: sig }).format(v);
  const int = (v) => new Intl.NumberFormat(loc).format(v);
  const id = (n) => 'OMN-OBJ-' + String(n).padStart(8, '0');
  const $ = (s) => root.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  const N = 0, NAME = 1, GROUP = 2, LARGE = 3, HOST_N = 4, HOST = 5, DIST = 6, X = 7, Y = 8, Z = 9, BRIGHT = 10, SIZE = 11;
  const PAGE = 50;
  let rows = [], view = [], inView = new Set(), picked = null;
  const state = { preset: 'all', q: '', sort: [DIST, 1], page: 0 };
  const name = (r) => T.names[r[N]] || r[NAME];
  const hostName = (r) => (r[HOST_N] && T.names[r[HOST_N]]) || r[HOST];
  const PRESETS = { all: () => true, mw: (r) => r[GROUP] === 'mw', m31: (r) => r[GROUP] === 'm31', other: (r) => r[GROUP] === 'other' };
  const COLS = [[NAME, T.cols.name], [GROUP, T.cols.group], [DIST, T.cols.dist], [BRIGHT, T.cols.bright], [SIZE, T.cols.size]];
  const NUMERIC = new Set([DIST, BRIGHT, SIZE]);

  fetch('/api/v1/galaxies/index.json', { headers: { accept: 'application/json' } })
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
      b.addEventListener('click', () => { state.sort = state.sort[0] === key ? [key, -state.sort[1]] : [key, key === BRIGHT || key === SIZE ? -1 : 1]; state.page = 0; update(); });
      th.append(b); th.dataset.key = key; tr.append(th);
      if (!i) th.scope = 'col';
    });
    $('[data-prev]').addEventListener('click', () => { state.page--; table(); });
    $('[data-next]').addEventListener('click', () => { state.page++; table(); });
    mapSetup();
    root.querySelector('[data-ready]').hidden = false;
    size();
    update();
  }

  function update() {
    const test = PRESETS[state.preset], s = state.q.trim().toLowerCase();
    view = rows.filter((r) => test(r) && (!s || name(r).toLowerCase().includes(s) || r[NAME].toLowerCase().includes(s) || id(r[N]).toLowerCase().includes(s)));
    const [key, dir] = state.sort;
    const val = (r) => (key === NAME ? name(r) : key === GROUP ? T.groups[r[GROUP]] : r[key]);
    view.sort((a, b) => {
      const x = val(a), y = val(b);
      if (x == null || y == null) return (x == null) - (y == null) || a[DIST] - b[DIST]; // unknown values last
      return (typeof x === 'string' ? x.localeCompare(y, loc) : x - y) * dir || a[DIST] - b[DIST];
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
      td.append(a, el('span', 'sub mono', id(r[N]) + (r[HOST] ? ` · ${T.boundTo} ${hostName(r)}` : '')));
      tr.append(td, el('td', null, T.groups[r[GROUP]]), el('td', 'n', fmt(r[DIST])), el('td', 'n', r[BRIGHT] == null ? '—' : fmt(r[BRIGHT], 2)), el('td', 'n', r[SIZE] == null ? '—' : fmt(r[SIZE], 2)));
      return tr;
    }));
    if (!slice.length) { const tr = el('tr'), td = el('td', 'muted', T.none); td.colSpan = COLS.length; tr.append(td); $('tbody').append(tr); }
    $('[data-range]').textContent = view.length ? `${int(state.page * PAGE + 1)}–${int(Math.min(view.length, (state.page + 1) * PAGE))} / ${int(view.length)}` : '';
    $('[data-prev]').disabled = state.page === 0;
    $('[data-next]').disabled = state.page >= pages - 1;
  }

  // ---- The map. The Sun at the centre; the flat rings lie in the plane of the Milky Way. ----
  const canvas = $('canvas'), ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RADII = [900e3, 3.6e6, 12e6]; // light-years from the centre to the edge
  const RINGS = [[300e3, 600e3, 900e3], [1e6, 2e6, 3e6], [4e6, 8e6, 12e6]];
  const cam = { yaw: 0.9, tilt: 0.5, zoom: 1, spin: !still };
  let W = 0, H = 0, dpr = 1, shown = [], visible = true, frame = 0, last = 0;
  const COLOUR = { mw: '#e6e9ee', m31: '#c4ad72', other: '#8fa6c8' };
  const dot = (r) => (r[LARGE] ? 5.5 : r[BRIGHT] ? Math.min(4.2, Math.max(1.4, 1.2 + 0.5 * Math.log10(r[BRIGHT] / 1e3))) : 1.6);
  const ringText = (v) => (v < 1e6 ? `${int(v)} ${T.ly}` : `${fmt(v / 1e6)} ${v === 1e6 ? T.oneMillion : T.million} ${T.ly}`);

  function project(x, y, z) {
    const R = RADII[cam.zoom], c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), ct = Math.cos(cam.tilt), st = Math.sin(cam.tilt);
    const x1 = x * c - y * s, y1 = x * s + y * c;
    const up = z * ct + y1 * st, depth = y1 * ct - z * st;
    const f = (3.2 * R) / (3.2 * R + depth), k = (Math.min(W, H) / 2 / R) * 0.94 * f;
    return [W / 2 + x1 * k, H / 2 - up * k, depth, f];
  }

  function size() {
    const b = canvas.getBoundingClientRect();
    if (!b.width) return;
    dpr = Math.min(devicePixelRatio || 1, 2); W = b.width; H = b.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }

  function draw() {
    if (!W || !rows.length) return;
    const R = RADII[cam.zoom];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.font = '400 10px "Plex Mono", ui-monospace, Menlo, monospace';
    ctx.lineWidth = 1;
    ctx.textBaseline = 'middle';
    const marks = [];
    for (const ring of RINGS[cam.zoom]) {
      ctx.strokeStyle = 'rgba(236,238,241,.13)';
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) { const a = (i / 72) * 6.2832, [px, py] = project(Math.cos(a) * ring, Math.sin(a) * ring, 0); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.stroke();
      const [lx, ly] = project(ring * Math.cos(-cam.yaw), ring * Math.sin(-cam.yaw), 0);
      marks.push([ringText(ring), lx - 2, ly, '#7d8490']);
    }

    const filtered = view.length !== rows.length;
    shown = [];
    for (const r of rows) {
      if (Math.hypot(r[X], r[Y], r[Z]) > R * 1.02) continue;
      const [px, py, depth, f] = project(r[X], r[Y], r[Z]), [bx, by] = project(r[X], r[Y], 0);
      shown.push({ r, x: px, y: py, bx, by, depth, f });
    }
    shown.sort((a, b) => b.depth - a.depth);
    for (const p of shown) {
      const on = !filtered || inView.has(p.r);
      ctx.strokeStyle = `rgba(236,238,241,${on ? (filtered ? 0.16 : 0.06) : 0.02})`;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.bx, p.by); ctx.stroke();
    }
    for (const p of shown) {
      const on = !filtered || inView.has(p.r), rad = dot(p.r) * (0.7 + 0.3 * p.f);
      ctx.globalAlpha = on ? Math.min(1, 0.55 + 0.45 * p.f) : 0.14;
      ctx.fillStyle = COLOUR[p.r[GROUP]];
      ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Words last, in order of importance; one is never written over another, and none leaves the picture.
    const taken = [], few = W < 520;
    const write = (text, x, y, colour) => {
      const w = ctx.measureText(text).width;
      let left = x + 8 + w > W - 6;
      if (left && x - 8 - w < 6) left = false;
      const x0 = left ? x - 8 - w : x + 8;
      if (x0 < 6 || x0 + w > W - 6 || y < 8 || y > H - 8) return;
      const box = [x0, y - 7, x0 + w, y + 7];
      if (taken.some((t) => box[0] < t[2] + 4 && box[2] > t[0] - 4 && box[1] < t[3] + 2 && box[3] > t[1] - 2)) return;
      taken.push(box);
      ctx.textAlign = 'left';
      ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(4,6,10,.88)'; ctx.strokeText(text, x0, y); ctx.lineWidth = 1;
      ctx.fillStyle = colour; ctx.fillText(text, x0, y);
    };
    const at = (r) => shown.find((p) => p.r === r);
    if (picked && at(picked)) {
      const p = at(picked);
      ctx.strokeStyle = '#eceef1'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, 6.2832); ctx.stroke(); ctx.lineWidth = 1;
      write(name(picked), p.x, p.y, '#eceef1');
    }
    const big = rows.filter((r) => r[LARGE] || T.names[r[N]]);
    const bright = rows.filter((r) => !r[LARGE] && !T.names[r[N]] && r[BRIGHT]).sort((a, b) => b[BRIGHT] - a[BRIGHT]).slice(0, few ? 5 : 14);
    for (const r of big) { const p = at(r); if (p && r !== picked && (!filtered || inView.has(r))) write(name(r), p.x, p.y, '#eceef1'); }
    for (const [text, x, y, colour] of marks) write(text, x, y, colour);
    for (const r of bright) { const p = at(r); if (p && r !== picked && (!filtered || inView.has(r))) write(name(r), p.x, p.y, '#a9afb9'); }
  }

  function pick(r) {
    if (r === picked) return;
    picked = r;
    const info = $('[data-picked]');
    if (!r) { info.replaceChildren(el('span', null, T.hint)); draw(); return; }
    const a = el('a', null, name(r)); a.href = `${base}/atlas/${id(r[N])}/`;
    const bits = [T.kinds[r[LARGE]], `${fmt(r[DIST])} ${T.lyLong}`];
    if (r[HOST]) bits.push(`${T.boundTo} ${hostName(r)}`);
    if (r[BRIGHT]) bits.push(`${fmt(r[BRIGHT], 2)} ${T.suns}`);
    bits.push(id(r[N]));
    info.replaceChildren(a, el('span', null, bits.join(' · ')));
    draw();
  }

  function loop(t) {
    frame = 0;
    if (!cam.spin || !visible) return;
    if (last) cam.yaw += Math.min(64, t - last) * 0.00012;
    last = t;
    draw();
    frame = requestAnimationFrame(loop);
  }
  const run = () => { last = 0; if (cam.spin && visible && !frame) frame = requestAnimationFrame(loop); };
  const spin = (on) => { cam.spin = on; const b = $('[data-spin]'); b.setAttribute('aria-pressed', on); b.textContent = on ? T.pause : T.turn; run(); };

  function mapSetup() {
    new ResizeObserver(() => { size(); draw(); }).observe(canvas);
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; run(); }).observe(canvas);
    const near = (ev) => {
      const b = canvas.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top;
      let best = null, d2 = 16 * 16;
      for (const p of shown) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < d2) { d2 = d; best = p.r; } }
      return best;
    };
    let drag = null;
    canvas.addEventListener('pointerdown', (ev) => { drag = { x: ev.clientX, y: ev.clientY, moved: 0, mouse: ev.pointerType === 'mouse' }; if (drag.mouse) canvas.setPointerCapture(ev.pointerId); });
    canvas.addEventListener('pointermove', (ev) => {
      if (!drag) { if (ev.pointerType === 'mouse') { const r = near(ev); canvas.style.cursor = r ? 'pointer' : 'grab'; } return; }
      const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = ev.clientX; drag.y = ev.clientY;
      if (drag.moved < 4) return;
      if (cam.spin) spin(false);
      cam.yaw += dx * 0.008;
      if (drag.mouse) cam.tilt = Math.min(1.5, Math.max(0.05, cam.tilt + dy * 0.006)); // on a touch screen, up and down scrolls the page
      draw();
    });
    const end = (ev) => { if (drag && drag.moved < 4 && ev.type === 'pointerup') pick(near(ev)); drag = null; };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('keydown', (ev) => {
      const k = ev.key;
      if (k === 'ArrowLeft') cam.yaw -= 0.12; else if (k === 'ArrowRight') cam.yaw += 0.12;
      else if (k === 'ArrowUp') cam.tilt = Math.min(1.5, cam.tilt + 0.1); else if (k === 'ArrowDown') cam.tilt = Math.max(0.05, cam.tilt - 0.1);
      else if (k === '+' || k === '=') zoom(-1); else if (k === '-') zoom(1); else return;
      ev.preventDefault(); if (cam.spin) spin(false); draw();
    });
    const zoom = (d) => { cam.zoom = Math.min(RADII.length - 1, Math.max(0, cam.zoom + d)); $('[data-zoom="in"]').disabled = cam.zoom === 0; $('[data-zoom="out"]').disabled = cam.zoom === RADII.length - 1; draw(); };
    $('[data-zoom="in"]').addEventListener('click', () => zoom(-1));
    $('[data-zoom="out"]').addEventListener('click', () => zoom(1));
    $('[data-view]').addEventListener('click', () => { cam.tilt = cam.tilt > 1.2 ? 0.5 : 1.5; draw(); });
    $('[data-spin]').addEventListener('click', () => spin(!cam.spin));
    zoom(0); spin(cam.spin);
  }
})();
