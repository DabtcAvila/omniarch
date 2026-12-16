// The NGC and IC catalogues: every object on a map of the whole sky, and the list with search and pages. One download.
(() => {
  'use strict';
  const root = document.querySelector('[data-ngc]');
  if (!root) return;
  const T = JSON.parse(document.getElementById('ngc-i18n').textContent);
  const es = document.documentElement.lang === 'es';
  const base = es ? '/es' : '';
  const loc = es ? 'es-MX' : 'en-US';
  const int = (v) => new Intl.NumberFormat(loc).format(v);
  const id = (n) => 'OMN-OBJ-' + String(n).padStart(8, '0');
  const $ = (s) => root.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  const N = 0, NAME = 1, KIND = 2, TYPE = 3, CON = 4, MAG = 5, RA = 7, DEC = 8, M = 9, COMMON = 10, DIST = 11;
  const COLOUR = { g: '#8fa6c8', c: '#c4ad72', n: '#d99ab8' };
  const PAGE = 50;
  let rows = [], view = [], inView = new Set(), picked = null, shown = [];
  const state = { preset: 'all', q: '', page: 0 };
  const PRESETS = { all: () => true, g: (r) => r[KIND] === 'g', c: (r) => r[KIND] === 'c', n: (r) => r[KIND] === 'n', named: (r) => !!r[COMMON] || !!r[M], eye: (r) => r[MAG] != null && r[MAG] < 9, dist: (r) => r[DIST] != null };
  const common = (r) => (r[COMMON] ? T.common[r[COMMON]] || r[COMMON] : null);
  const label = (r) => [r[NAME], r[M] ? `M ${r[M]}` : null, common(r)].filter(Boolean).join(' · ');

  fetch('/api/v1/ngc/index.json', { headers: { accept: 'application/json' } })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => { rows = d.rows; for (const r of rows) r.key = fold(`${r[NAME]} ${r[NAME].replace(' ', '')} ${r[COMMON] || ''} ${common(r) || ''} ${r[M] ? `m${r[M]} m ${r[M]}` : ''} ${T.cons[r[CON]] || ''}`); start(); })
    .catch(() => { $('[data-status]').textContent = T.fail; });

  function start() {
    $('[data-status]').textContent = T.ready;
    $('input').addEventListener('input', (e) => { state.q = e.target.value; state.page = 0; update(); });
    root.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => { state.preset = b.dataset.preset; state.page = 0; update(); }));
    const tr = $('thead tr');
    [[T.cols.name], [T.cols.kind], [T.cols.con], [T.cols.mag, 'n'], [T.cols.dist, 'n']].forEach(([t, cls]) => tr.append(el('th', cls || null, t)));
    $('[data-prev]').addEventListener('click', () => { state.page--; table(); });
    $('[data-next]').addEventListener('click', () => { state.page++; table(); });
    root.querySelector('[data-ready]').hidden = false;
    let lastW = 0;
    new ResizeObserver(() => { const w = Math.round(canvas.getBoundingClientRect().width); if (w !== lastW) { lastW = w; size(); draw(); } }).observe(canvas);
    canvas.addEventListener('click', (ev) => {
      const b = canvas.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top;
      let best = null, d2 = 10 * 10;
      for (const p of shown) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < d2) { d2 = d; best = p.r; } }
      pick(best);
    });
    update();
  }

  function update() {
    const test = PRESETS[state.preset], q = fold(state.q.trim());
    view = rows.filter((r) => test(r) && (!q || r.key.includes(q) || id(r[N]).toLowerCase().includes(q)));
    inView = new Set(view);
    root.querySelectorAll('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.preset === state.preset));
    $('[data-count]').textContent = `${int(view.length)} / ${int(rows.length)}`;
    table(); draw();
  }
  function table() {
    const pages = Math.max(1, Math.ceil(view.length / PAGE));
    state.page = Math.min(Math.max(0, state.page), pages - 1);
    const slice = view.slice(state.page * PAGE, (state.page + 1) * PAGE);
    $('tbody').replaceChildren(...slice.map((r) => {
      const tr = el('tr'), td = el('td'), a = el('a', 'strong', label(r));
      a.href = `${base}/atlas/${id(r[N])}/`;
      td.append(a, el('span', 'sub mono', id(r[N])));
      tr.append(td, el('td', null, T.types[r[TYPE]] || r[TYPE]), el('td', null, T.cons[r[CON]] || r[CON] || '—'), el('td', 'n', r[MAG] != null ? String(r[MAG]) : '—'), el('td', 'n', r[DIST] != null ? new Intl.NumberFormat(loc, { maximumSignificantDigits: 3 }).format(r[DIST]) : '—'));
      return tr;
    }));
    if (!slice.length) { const tr = el('tr'), td = el('td', 'muted', T.none); td.colSpan = 5; tr.append(td); $('tbody').append(tr); }
    $('[data-range]').textContent = view.length ? `${int(state.page * PAGE + 1)}–${int(Math.min(view.length, (state.page + 1) * PAGE))} / ${int(view.length)}` : '';
    $('[data-prev]').disabled = state.page === 0;
    $('[data-next]').disabled = state.page >= pages - 1;
  }

  // ---- The whole sky in an oval (Hammer projection), as in the other sky maps. ----
  const canvas = $('canvas'), ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  const project = (ra, dec) => {
    const l = ((ra - 180 + 540) % 360) - 180, lam = (-l * Math.PI) / 180, phi = (dec * Math.PI) / 180;
    const z = Math.sqrt(1 + Math.cos(phi) * Math.cos(lam / 2));
    const x = (2 * Math.SQRT2 * Math.cos(phi) * Math.sin(lam / 2)) / z, y = (Math.SQRT2 * Math.sin(phi)) / z;
    const k = Math.min(W / (4 * Math.SQRT2), H / (2 * Math.SQRT2)) * 0.97;
    return [W / 2 + x * k, H / 2 - y * k];
  };
  function size() { const b = canvas.getBoundingClientRect(); if (!b.width) return; dpr = Math.min(devicePixelRatio || 1, 2); W = b.width; H = b.height; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  function draw() {
    if (!W || !rows.length) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(236,238,241,.14)';
    for (const ra of [0, 90, 180, 270, 359.999]) { ctx.beginPath(); for (let d = -90; d <= 90; d += 3) { const [x, y] = project(ra, d); if (d === -90) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); }
    ctx.beginPath(); for (let ra = 0; ra <= 360; ra += 3) { const [x, y] = project(ra === 360 ? 359.999 : ra, 0); if (!ra) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.strokeStyle = 'rgba(196,173,114,.35)'; ctx.stroke();
    ctx.font = '400 10px "Plex Mono", ui-monospace, Menlo, monospace'; ctx.fillStyle = '#7d8490'; ctx.textAlign = 'center';
    ctx.fillText(T.north, W / 2, 12); ctx.fillText(T.south, W / 2, H - 4);
    const filtered = view.length !== rows.length, r0 = W < 560 ? 0.9 : 1.2;
    shown = [];
    // Dimmed first, then the ones in view on top.
    for (const pass of [false, true]) {
      for (const r of rows) {
        const on = !filtered || inView.has(r);
        if (on !== pass) continue;
        const [x, y] = project(r[RA], r[DEC]);
        ctx.globalAlpha = on ? 0.75 : 0.08; ctx.fillStyle = COLOUR[r[KIND]];
        ctx.beginPath(); ctx.arc(x, y, r[MAG] != null && r[MAG] < 9 ? r0 + 1.2 : r0, 0, 6.2832); ctx.fill();
        if (on) shown.push({ r, x, y });
      }
    }
    ctx.globalAlpha = 1;
    if (picked) { const [x, y] = project(picked[RA], picked[DEC]); ctx.strokeStyle = '#eceef1'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(x, y, 7, 0, 6.2832); ctx.stroke(); }
  }
  function pick(r) {
    picked = r === picked ? null : r;
    const info = $('[data-picked]');
    if (!picked) { info.replaceChildren(el('span', null, T.hint)); draw(); return; }
    const a = el('a', null, label(picked)); a.href = `${base}/atlas/${id(picked[N])}/`;
    info.replaceChildren(a, el('span', null, [T.types[picked[TYPE]], T.cons[picked[CON]], picked[MAG] != null ? String(picked[MAG]) : null, id(picked[N])].filter(Boolean).join(' · ')));
    draw();
  }
})();
