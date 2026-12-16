// The Messier catalogue: the 110 objects on a map of the whole sky, and the list. One download.
(() => {
  'use strict';
  const root = document.querySelector('[data-messier]');
  if (!root) return;
  const T = JSON.parse(document.getElementById('messier-i18n').textContent);
  const es = document.documentElement.lang === 'es';
  const base = es ? '/es' : '';
  const loc = es ? 'es-MX' : 'en-US';
  const fmt = (v, sig = 3) => new Intl.NumberFormat(loc, { maximumSignificantDigits: sig }).format(v);
  const id = (n) => 'OMN-OBJ-' + String(n).padStart(8, '0');
  const $ = (s) => root.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  const N = 0, M = 1, KIND = 2, OTYPE = 3, CON = 4, V = 5, DIST = 7, RA = 8, DEC = 9;
  const COLOUR = { cluster: '#c4ad72', nebula: '#d99ab8', galaxy: '#8fa6c8', asterism: '#a9afb9' };
  let rows = [], view = [], inView = new Set(), picked = null, shown = [], preset = 'all';
  const name = (r) => T.names[r[M]] ? `M ${r[M]} · ${T.names[r[M]]}` : `M ${r[M]}`;
  const kind = (r) => T.kinds[r[OTYPE]] || T.galaxy;
  const dist = (v) => (v == null ? '—' : v >= 1e6 ? `${fmt(v / 1e6, 3)} ${T.million}` : new Intl.NumberFormat(loc).format(Math.round(v)));

  fetch('/api/v1/messier/index.json', { headers: { accept: 'application/json' } })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => { rows = d.rows; start(); })
    .catch(() => { $('[data-status]').textContent = T.fail; });

  function start() {
    $('[data-status]').textContent = T.ready;
    root.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => { preset = b.dataset.preset; update(); }));
    const tr = $('thead tr');
    [[T.cols.name], [T.cols.kind], [T.cols.con], [T.cols.v, 'n'], [T.cols.dist, 'n']].forEach(([label, cls]) => tr.append(el('th', cls || null, label)));
    root.querySelector('[data-ready]').hidden = false;
    let lastW = 0;
    new ResizeObserver(() => { const w = Math.round(canvas.getBoundingClientRect().width); if (w !== lastW) { lastW = w; size(); draw(); } }).observe(canvas);
    canvas.addEventListener('click', (ev) => {
      const b = canvas.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top;
      let best = null, d2 = 14 * 14;
      for (const p of shown) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < d2) { d2 = d; best = p.r; } }
      pick(best);
    });
    update();
  }

  function update() {
    view = rows.filter((r) => preset === 'all' || r[KIND] === preset || (preset === 'cluster' && r[KIND] === 'asterism'));
    inView = new Set(view);
    root.querySelectorAll('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.preset === preset));
    $('tbody').replaceChildren(...view.map((r) => {
      const tr = el('tr'), td = el('td'), a = el('a', 'strong', name(r));
      a.href = `${base}/atlas/${id(r[N])}/`;
      td.append(a, el('span', 'sub mono', id(r[N])));
      tr.append(td, el('td', null, kind(r)), el('td', null, T.cons[r[CON]] || '—'), el('td', 'n', r[V] != null ? String(r[V]) : '—'), el('td', 'n', dist(r[DIST])));
      return tr;
    }));
    draw();
  }

  // ---- The whole sky in an oval (Hammer projection), as in the map of the naked-eye stars. ----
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
    const filtered = view.length !== rows.length, small = W < 560;
    shown = [];
    for (const r of rows) {
      const [x, y] = project(r[RA], r[DEC]), on = !filtered || inView.has(r);
      ctx.globalAlpha = on ? 0.95 : 0.12; ctx.fillStyle = COLOUR[r[KIND]] || COLOUR.galaxy;
      ctx.beginPath(); ctx.arc(x, y, small ? 2.6 : 3.6, 0, 6.2832); ctx.fill();
      shown.push({ r, x, y });
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
    const taken = [];
    const write = (text, x, y, colour) => {
      const w = ctx.measureText(text).width, x0 = Math.min(Math.max(x + 6, 2), W - w - 2), box = [x0, y - 8, x0 + w, y + 4];
      if (taken.some((t) => box[0] < t[2] + 4 && box[2] > t[0] - 4 && box[1] < t[3] + 2 && box[3] > t[1] - 2)) return;
      taken.push(box); ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(4,6,10,.85)'; ctx.strokeText(text, x0, y); ctx.fillStyle = colour; ctx.fillText(text, x0, y);
    };
    if (picked) { const p = shown.find((s) => s.r === picked); if (p) { ctx.strokeStyle = '#eceef1'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, 6.2832); ctx.stroke(); write(`M ${picked[M]}`, p.x, p.y + 3, '#eceef1'); } }
    for (const p of shown) if (p.r !== picked && (!filtered || inView.has(p.r)) && (!small || T.names[p.r[M]])) write(`M${p.r[M]}`, p.x, p.y + 3, '#a9afb9');
  }
  function pick(r) {
    picked = r === picked ? null : r;
    const info = $('[data-picked]');
    if (!picked) { info.replaceChildren(el('span', null, T.hint)); draw(); return; }
    const a = el('a', null, name(picked)); a.href = `${base}/atlas/${id(picked[N])}/`;
    const bits = [kind(picked), T.cons[picked[CON]], picked[DIST] != null ? `${dist(picked[DIST])} ${T.ly}` : null, id(picked[N])].filter(Boolean);
    info.replaceChildren(a, el('span', null, bits.join(' · ')));
    draw();
  }
})();
