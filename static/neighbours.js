// Nearby stars: a map you can turn, and the list. One download, then everything happens in the browser.
(() => {
  'use strict';
  const root = document.querySelector('[data-neighbours]');
  if (!root) return;
  const T = JSON.parse(document.getElementById('neighbours-i18n').textContent);
  const es = document.documentElement.lang === 'es';
  const base = es ? '/es' : '';
  const loc = es ? 'es-MX' : 'en-US';
  const fmt = (v, sig = 3) => new Intl.NumberFormat(loc, { maximumSignificantDigits: sig }).format(v);
  const int = (v) => new Intl.NumberFormat(loc).format(v);
  const id = (n) => 'OMN-OBJ-' + String(n).padStart(8, '0');
  const $ = (s) => root.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  const N = 0, NAME = 1, OTHER = 2, RANK = 3, SYSTEM = 4, KIND = 5, SP = 6, DIST = 7, X = 8, Y = 9, Z = 10, PLANETS = 11, PROPER = 12;
  const PAGE = 50;
  let rows = [], kinds = [], view = [], inView = new Set(), picked = null;
  const state = { preset: 'all', q: '', sort: [DIST, 1], page: 0 };
  const code = (r) => kinds[r[KIND]].replace('?', ''); // *, LM, BD, WD
  const kindName = (r) => (T.kinds[code(r)] || code(r)) + (kinds[r[KIND]].endsWith('?') ? ` (${T.doubt})` : '');
  const PRESETS = {
    all: () => true,
    stars: (r) => code(r) === '*' || code(r) === 'LM',
    brown: (r) => code(r) === 'BD',
    white: (r) => code(r) === 'WD',
    planets: (r) => r[PLANETS] > 0,
  };
  const COLS = [[NAME, T.cols.name], [KIND, T.cols.kind], [DIST, T.cols.dist], [SYSTEM, T.cols.system], [PLANETS, T.cols.planets]];

  fetch('/api/v1/neighbours/index.json', { headers: { accept: 'application/json' } })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => { rows = d.rows; kinds = d.kinds; start(); })
    .catch(() => { $('[data-status]').textContent = T.fail; });

  function start() {
    $('[data-status]').textContent = T.ready;
    $('input').addEventListener('input', (e) => { state.q = e.target.value; state.page = 0; update(); });
    root.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => { state.preset = b.dataset.preset; state.page = 0; update(); }));
    const tr = $('thead tr');
    COLS.forEach(([key, label], i) => {
      const th = el('th', key === DIST || key === PLANETS ? 'n' : null), b = el('button', null, label);
      b.type = 'button';
      b.addEventListener('click', () => { state.sort = state.sort[0] === key ? [key, -state.sort[1]] : [key, key === PLANETS ? -1 : 1]; state.page = 0; update(); });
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
    view = rows.filter((r) => test(r) && (!s || r[NAME].toLowerCase().includes(s) || (r[OTHER] || '').toLowerCase().includes(s) || r[SYSTEM].toLowerCase().includes(s) || id(r[N]).toLowerCase().includes(s)));
    const [key, dir] = state.sort;
    const val = (r) => (key === KIND ? kindName(r) : r[key]);
    view.sort((a, b) => {
      const x = val(a), y = val(b);
      return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir || a[DIST] - b[DIST];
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
      const tr = el('tr'), td = el('td'), a = el('a', 'strong', r[NAME]);
      a.href = `${base}/atlas/${id(r[N])}/`;
      td.append(a, el('span', 'sub mono', id(r[N]) + (r[OTHER] ? ` · ${r[OTHER]}` : '')));
      tr.append(td, el('td', null, kindName(r)), el('td', 'n', fmt(r[DIST], 4)), el('td', null, r[SYSTEM]), el('td', 'n', r[PLANETS] ? int(r[PLANETS]) : '—'));
      return tr;
    }));
    if (!slice.length) { const tr = el('tr'), td = el('td', 'muted', T.none); td.colSpan = COLS.length; tr.append(td); $('tbody').append(tr); }
    $('[data-range]').textContent = view.length ? `${int(state.page * PAGE + 1)}–${int(Math.min(view.length, (state.page + 1) * PAGE))} / ${int(view.length)}` : '';
    $('[data-prev]').disabled = state.page === 0;
    $('[data-next]').disabled = state.page >= pages - 1;
  }

  // ---- The map. The Sun at the centre; the flat rings lie in the plane of the galaxy. ----
  const canvas = $('canvas'), ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RADII = [12, 20, 34]; // light-years shown from the centre to the edge
  const cam = { yaw: 0.6, tilt: 0.44, zoom: 2, spin: !still };
  let W = 0, H = 0, dpr = 1, shown = [], visible = true, frame = 0, last = 0;
  const COLOUR = { O: '#b8ccff', B: '#c4d4ff', A: '#d6e1ff', F: '#f4f1e4', G: '#ffe7a3', K: '#ffc27a', M: '#ff8f6b', L: '#b9694f', T: '#8d5c69', Y: '#6d5873', D: '#dfe9ff' };
  const letter = (r) => { const m = /[OBAFGKMLTYD]/.exec((r[SP] || '').replace(/^sd/, '')); return m ? m[0] : ({ BD: 'T', WD: 'D', LM: 'M' }[code(r)] || 'G'); };
  const dot = (r) => ({ '*': 3.4, LM: 2.3, BD: 1.6, WD: 1.9 }[code(r)] || 2);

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
    // rings in the plane of the galaxy
    ctx.textBaseline = 'middle';
    const marks = []; // labels for the rings and the direction, written last so stars do not cover them
    for (const ring of [10, 20, 30]) {
      if (ring > R) continue;
      ctx.strokeStyle = 'rgba(236,238,241,.13)';
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) { const a = (i / 72) * 6.2832, [px, py] = project(Math.cos(a) * ring, Math.sin(a) * ring, 0); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.stroke();
      const [lx, ly] = project(ring * Math.cos(-cam.yaw), ring * Math.sin(-cam.yaw), 0); // the point of the ring at the right of the screen
      marks.push([`${ring} ${T.ly}`, lx - 2, ly, '#7d8490']);
    }
    // the way to the centre of the galaxy
    const edge = Math.min(R, 30), [gx, gy] = project(edge, 0, 0), [hx, hy] = project(edge * 0.72, 0, 0);
    ctx.strokeStyle = 'rgba(196,173,114,.55)'; ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(gx, gy); ctx.stroke(); ctx.setLineDash([]);

    // stars, far ones first
    const filtered = view.length !== rows.length;
    shown = [];
    for (const r of rows) {
      if (Math.hypot(r[X], r[Y], r[Z]) > R * 1.02) continue;
      const [px, py, depth, f] = project(r[X], r[Y], r[Z]), [bx, by] = project(r[X], r[Y], 0);
      shown.push({ r, x: px, y: py, bx, by, depth, f });
    }
    shown.sort((a, b) => b.depth - a.depth);
    for (const p of shown) { // a thin line down (or up) to the plane, to read height
      const on = !filtered || inView.has(p.r);
      ctx.strokeStyle = `rgba(236,238,241,${on ? (filtered ? 0.16 : 0.06) : 0.02})`;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.bx, p.by); ctx.stroke();
    }
    const [sx, sy] = project(0, 0, 0);
    ctx.fillStyle = '#c4ad72'; ctx.beginPath(); ctx.arc(sx, sy, 4, 0, 6.2832); ctx.fill();
    for (const p of shown) {
      const on = !filtered || inView.has(p.r), rad = dot(p.r) * (0.7 + 0.3 * p.f);
      ctx.globalAlpha = on ? Math.min(1, 0.55 + 0.45 * p.f) : 0.16;
      ctx.fillStyle = COLOUR[letter(p.r)];
      ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, 6.2832); ctx.fill();
      if (p.r[PLANETS] > 0) { ctx.strokeStyle = '#c4ad72'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(p.x, p.y, rad + 3.2, 0, 6.2832); ctx.stroke(); ctx.lineWidth = 1; }
    }
    ctx.globalAlpha = 1;

    // Words last, in order of importance; one is never written over another, and none leaves the picture.
    const taken = [], few = W < 520;
    const write = (text, x, y, colour, side = 'right') => {
      const w = ctx.measureText(text).width;
      let left = side === 'left' || x + 8 + w > W - 6;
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
    write(T.sun, sx, sy, '#c4ad72');
    const at = (r) => shown.find((p) => p.r === r);
    if (picked && at(picked)) {
      const p = at(picked);
      ctx.strokeStyle = '#eceef1'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, 6.2832); ctx.stroke(); ctx.lineWidth = 1;
      write(picked[NAME], p.x, p.y, '#eceef1');
    }
    for (const [text, x, y, colour] of marks) write(text, x, y, colour);
    write(few ? T.centreShort : T.centre, gx, gy - 12, '#c4ad72', gx > W / 2 ? 'left' : 'right');
    const firstOf = new Set(), named = [];
    for (const r of rows) { // rows come nearest first
      const lead = !firstOf.has(r[RANK]); firstOf.add(r[RANK]);
      if ((lead && r[RANK] <= (few ? 3 : 8)) || (!few && r[PROPER] && code(r) === '*')) named.push(r);
    }
    for (const r of named) { const p = at(r); if (p && r !== picked && (!filtered || inView.has(r))) write(r[NAME], p.x, p.y, '#a9afb9'); }
  }

  function pick(r) {
    if (r === picked) return;
    picked = r;
    const info = $('[data-picked]');
    if (!r) { info.replaceChildren(el('span', null, T.hint)); draw(); return; }
    const a = el('a', null, r[NAME]); a.href = `${base}/atlas/${id(r[N])}/`;
    const bits = [kindName(r), `${fmt(r[DIST], 4)} ${T.lyLong}`];
    if (r[PLANETS]) bits.push(`${T.cols.planets}: ${int(r[PLANETS])}`);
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
    $('[data-view]').addEventListener('click', () => { cam.tilt = cam.tilt > 1.2 ? 0.44 : 1.5; draw(); });
    $('[data-spin]').addEventListener('click', () => spin(!cam.spin));
    zoom(0); spin(cam.spin);
  }
})();
