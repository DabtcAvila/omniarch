// Scale view: Earth → Solar System → Milky Way → Local Group → observable universe.
// Distances are real. Planet positions are today's (mean, circular orbits; JPL elements).
// The Milky Way's arms and the dots inside the universe are schematic, and labelled so.
(() => {
  'use strict';
  const root = document.querySelector('[data-scale]');
  if (!root) return;
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const T = JSON.parse(document.getElementById('scale-i18n').textContent);
  const nf = new Intl.NumberFormat(document.documentElement.lang === 'es' ? 'es-MX' : 'en-US');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const AU = 1.495978707e8, LY = 9.4607e12, KPC = 3.0857e16, DEG = Math.PI / 180; // km
  const MOON = '#eceef1', GOLD = '#c4ad72', TI = '#959ca7';
  const SPAN = [9e5, 1.05e10, 1.25e18, 4.4e19, 1.05e24].map(Math.log10); // width of view, km

  // --- Where things are (frame: Earth at 0,0; km; seen from the north) ---
  const days = Date.now() / 864e5 - 10957.5; // since J2000
  const cy = days / 36525;
  // name, orbit radius (au), mean longitude at J2000 (deg), rate (deg/century) — JPL, Standish
  const EL = [
    ['mercury', 0.38709927, 252.2503235, 149472.67411175],
    ['venus', 0.72333566, 181.9790995, 58517.81538729],
    ['earth', 1.00000261, 100.46457166, 35999.37244981],
    ['mars', 1.52371034, -4.55343205, 19140.30268499],
    ['jupiter', 5.202887, 34.39644051, 3034.74612775],
    ['saturn', 9.53667594, 49.95424423, 1222.49362201],
    ['uranus', 19.18916464, 313.23810451, 428.48202785],
    ['neptune', 30.06992276, -55.12002969, 218.45945325],
  ];
  const helio = EL.map(([key, a, l0, rate]) => {
    const l = (l0 + rate * cy) * DEG;
    return { key, a: a * AU, x: a * AU * Math.cos(l), y: a * AU * Math.sin(l) };
  });
  const SUN = { x: -helio[2].x, y: -helio[2].y };
  const planets = helio.map((p) => ({ key: p.key, a: p.a, x: SUN.x + p.x, y: SUN.y + p.y }));
  const ml = (218.316 + 13.176396 * days) * DEG;
  const LUNA = { x: 384400 * Math.cos(ml), y: 384400 * Math.sin(ml) };

  const R0 = Number(root.dataset.r0 || 8.277) * KPC; // Sun to galactic centre
  const TH = -121 * DEG; // screen direction of the galactic centre (puts Andromeda to the right)
  const GC = { x: SUN.x + R0 * Math.cos(TH), y: SUN.y + R0 * Math.sin(TH) };
  const at = (l, b, kpc) => {
    const r = kpc * KPC * Math.cos(b * DEG);
    return { x: SUN.x + r * Math.cos(TH + l * DEG), y: SUN.y + r * Math.sin(TH + l * DEG) };
  };
  // galactic longitude, latitude (deg), distance (kpc); drawn radius is schematic
  const GROUP = [
    { key: 'mw', ...GC, r: 5.2e4 * LY, side: 1 },
    { key: 'm31', ...at(121.17, -21.57, Number(root.dataset.m31 || 761)), r: 7.5e4 * LY, side: 1 },
    { key: 'm33', ...at(133.61, -31.33, Number(root.dataset.m33 || 840)), r: 3.0e4 * LY, side: 1 },
    { key: 'lmc', ...at(280.47, -32.89, 49.59), r: 1.6e4 * LY, side: 1, minor: true },
    { key: 'smc', ...at(302.81, -44.33, 62.44), r: 1.0e4 * LY, side: 1, minor: true },
  ];
  const mid = { x: (GC.x + GROUP[1].x) / 2, y: (GC.y + GROUP[1].y) / 2 };
  const CENTER = [{ x: 0, y: 0 }, SUN, GC, mid, { x: 0, y: 0 }];
  const EDGE = Number(root.dataset.edge || 46.6) * 1e9 * LY; // radius of the observable universe

  // --- Schematic point sets (fixed seed: same picture for everyone) ---
  let seed = 20261214;
  const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  const small = Math.min(innerWidth, innerHeight) < 700;

  const galaxy = [];
  (() => {
    const n = small ? 2600 : 5200, bar = TH + Math.PI + 27 * DEG, pitch = Math.tan(12.5 * DEG);
    for (let i = 0; i < n; i++) {
      const u = rnd();
      let x, y, w;
      if (u < 0.16) { // central bar
        const a = gauss() * 6500, b = gauss() * 2400;
        x = a * Math.cos(bar) - b * Math.sin(bar); y = a * Math.sin(bar) + b * Math.cos(bar); w = 0.9;
      } else if (u < 0.9) { // four arms, two of them stronger
        const k = Math.floor(rnd() * 4), phi = rnd() * 6.9, r = 11000 * Math.exp(pitch * phi), s = 0.035 * r + 260;
        const ang = phi + k * Math.PI / 2 + bar;
        x = r * Math.cos(ang) + gauss() * s; y = r * Math.sin(ang) + gauss() * s; w = k % 2 ? 0.4 : 0.85;
      } else { // thin disc
        const r = Math.min(54000, -Math.log(rnd() + 1e-9) * 15000), ang = rnd() * 2 * Math.PI;
        x = r * Math.cos(ang); y = r * Math.sin(ang); w = 0.22;
      }
      galaxy.push(x * LY, y * LY, w * (0.45 + rnd() * 0.55), u < 0.16 ? 1 : 0);
    }
  })();

  const web = [];
  (() => {
    const knots = small ? 150 : 300;
    for (let k = 0; k < knots; k++) {
      const r = EDGE * Math.sqrt(rnd()), a = rnd() * 2 * Math.PI, cx = r * Math.cos(a), cyy = r * Math.sin(a), m = 4 + Math.floor(rnd() * 12);
      for (let j = 0; j < m; j++) {
        const x = cx + gauss() * 1.1e9 * LY, y = cyy + gauss() * 1.1e9 * LY;
        if (x * x + y * y < EDGE * EDGE) web.push(x, y, 0.25 + rnd() * 0.6);
      }
    }
  })();

  const stars = [];
  for (let i = 0; i < (small ? 110 : 240); i++) stars.push(rnd(), rnd(), 0.15 + rnd() * 0.5);

  // --- Camera ---
  let W = 0, H = 0, S = 1, ox = 0, oy = 0, dpr = 1;
  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const narrow = W < 860;
    ox = W * 0.5; oy = H * (narrow ? 0.26 : 0.42);
    S = narrow ? Math.min(W * 0.94, H * 0.5) : Math.min(W * 0.66, H * 0.8);
    draw();
  }
  function camera(z) {
    const i = Math.min(3, Math.max(0, Math.floor(z))), f = z - i;
    const span = 10 ** (SPAN[i] + (SPAN[i + 1] - SPAN[i]) * f);
    const w = f * f * (3 - 2 * f) * span / 10 ** SPAN[i + 1];
    return { span, x: CENTER[i].x + (CENTER[i + 1].x - CENTER[i].x) * w, y: CENTER[i].y + (CENTER[i + 1].y - CENTER[i].y) * w };
  }
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const win = (v, a, b, c, d) => clamp(Math.min((v - a) / (b - a || 1e-9), (d - v) / (d - c || 1e-9)));

  let z = 0, cam = camera(0);
  const X = (wx) => ox + (wx - cam.x) / cam.span * S;
  const Y = (wy) => oy - (wy - cam.y) / cam.span * S;
  const px = (km) => km / cam.span * S;

  function label(text, x, y, alpha, color = MOON, align = 'left') {
    if (alpha <= 0.01) return;
    text = text.toUpperCase();
    // keep labels inside the picture: flip to the other side near the right edge
    if (align === 'left' && x + ctx.measureText(text).width > W - 6) { align = 'right'; x -= 18; }
    ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.textAlign = align;
    ctx.fillText(text, x, y);
  }
  function ring(x, y, r, alpha, color = MOON, width = 1) {
    if (alpha <= 0.01 || r < 0.5) return;
    ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.stroke();
  }
  function disc(x, y, r, alpha, color = MOON) {
    if (alpha <= 0.01) return;
    ctx.globalAlpha = alpha; ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
  }
  function glow(x, y, r, alpha, color) {
    if (alpha <= 0.01 || r < 0.5) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha; ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
  }

  function draw() {
    cam = camera(z);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.font = '400 10.5px "Plex Mono", ui-monospace, Menlo, monospace';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.6px';
    ctx.textBaseline = 'middle';
    const far = Math.max(W, H);

    // backdrop stars: decoration only, gone once we leave the galaxy
    const sa = win(z, -1, -0.5, 1.7, 2.3);
    if (sa > 0) { ctx.fillStyle = MOON; for (let i = 0; i < stars.length; i += 3) { ctx.globalAlpha = sa * stars[i + 2] * 0.55; ctx.fillRect(stars[i] * W, stars[i + 1] * H, 1, 1); } }

    // observable universe
    const ua = win(z, 3.15, 3.8, 9, 10);
    if (ua > 0) {
      ctx.fillStyle = MOON;
      for (let i = 0; i < web.length; i += 3) { ctx.globalAlpha = ua * web[i + 2] * 0.7; ctx.fillRect(X(web[i]), Y(web[i + 1]), 1.2, 1.2); }
      const r = px(EDGE);
      ring(X(0), Y(0), r, ua * 0.9, GOLD, 1);
      label(T.edge, X(0), Y(0) + r + 16, ua * win(z, 3.6, 3.95, 9, 10), GOLD, 'center');
      disc(X(0), Y(0), 2, ua, GOLD);
      label(T.observer, X(0) + 9, Y(0), ua * win(z, 3.7, 3.95, 9, 10));
    }

    // Local Group
    const ga = win(z, 2.4, 2.95, 3.4, 3.9);
    if (ga > 0) {
      for (const g of GROUP) {
        const x = X(g.x), y = Y(g.y), r = Math.max(px(g.r), g.minor ? 1.6 : 2.4);
        glow(x, y, r * 1.9, ga * (g.key === 'mw' ? win(z, 2.6, 2.9, 9, 10) : 1) * 0.9, g.key === 'mw' ? 'rgba(236,238,241,.9)' : 'rgba(210,220,240,.85)');
        const la = ga * win(z, 2.7, 3, 3.3, 3.6);
        if (g.key === 'mw') label(T.mw, x, y + r * 1.9 + 14, la, MOON, 'center');
        else if (g.key === 'smc') label(T.clouds, x - 12, y, la, TI, 'right');
        else if (!g.minor) label(T[g.key], x + r * 1.2 + 10, y, la);
      }
    }

    // Milky Way (schematic)
    const ma = win(z, 1.3, 1.9, 2.5, 2.9);
    if (ma > 0) {
      const gx = X(GC.x), gy = Y(GC.y), k = S / cam.span;
      glow(gx, gy, px(1.4e4 * LY), ma * 0.5, 'rgba(196,173,114,.55)');
      glow(gx, gy, px(5.6e4 * LY), ma * 0.35, 'rgba(120,140,190,.35)');
      const sz = px(5e4 * LY) > 220 ? 1.4 : 1;
      for (let i = 0; i < galaxy.length; i += 4) {
        ctx.globalAlpha = ma * galaxy[i + 2];
        ctx.fillStyle = galaxy[i + 3] ? '#e6d6a8' : MOON;
        ctx.fillRect(gx + galaxy[i] * k, gy - galaxy[i + 1] * k, sz, sz);
      }
      const sa2 = ma * win(z, 1.75, 1.95, 2.5, 2.85);
      ring(X(SUN.x), Y(SUN.y), 5, sa2, GOLD, 1.2);
      label(T.sun, X(SUN.x) - 12, Y(SUN.y), sa2, GOLD, 'right');
      label(T.centre, gx, gy + px(1.1e4 * LY) + 14, sa2, TI, 'center');
    }

    // Solar System
    const pa = win(z, -1, -0.5, 1.75, 2.1);
    if (pa > 0) {
      const sx = X(SUN.x), sy = Y(SUN.y);
      for (const p of planets) {
        const r = px(p.a);
        const a = pa * win(r, 3, 16, far * 2.2, far * 4);
        if (a <= 0) continue;
        ring(sx, sy, r, a * 0.34, MOON, 1);
        const x = X(p.x), y = Y(p.y);
        if (p.key !== 'earth' || z > 0.5) disc(x, y, p.key === 'jupiter' || p.key === 'saturn' ? 3 : 2.2, a, p.key === 'earth' ? GOLD : MOON);
        label(T[p.key], x + 9, y, a * win(r, 22, 40, far * 0.9, far * 1.6) * win(z, 0.55, 0.85, 9, 10), p.key === 'earth' ? GOLD : MOON);
      }
      const sr = Math.max(px(695700), 2.6);
      if (sx > -far && sx < 2 * far && sy > -far && sy < 2 * far) {
        glow(sx, sy, sr * 5, pa * 0.55, 'rgba(196,173,114,.8)');
        disc(sx, sy, sr, pa, '#f3ead0');
        label(T.sun, sx + sr + 9, sy + 13, pa * win(z, 0.7, 0.95, 1.5, 1.8), GOLD);
      }
    }

    // Earth and Moon, to scale
    const ea = win(z, -1, -0.5, 0.55, 0.95);
    if (ea > 0) {
      const ex = X(0), ey = Y(0), er = Math.max(px(6371), 1.5);
      ring(ex, ey, px(384400), ea * 0.34, MOON, 1);
      // day side faces the Sun
      const sunAng = Math.atan2(-(SUN.y), SUN.x);
      const g = ctx.createLinearGradient(ex - Math.cos(sunAng) * er, ey - Math.sin(sunAng) * er, ex + Math.cos(sunAng) * er, ey + Math.sin(sunAng) * er);
      g.addColorStop(0, '#0d1a33'); g.addColorStop(0.45, '#27508f'); g.addColorStop(1, '#bcd3f2');
      ctx.globalAlpha = ea; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex, ey, er, 0, 2 * Math.PI); ctx.fill();
      label(T.earth, ex + er + 10, ey, ea, GOLD);
      const mx = X(LUNA.x), my = Y(LUNA.y);
      disc(mx, my, Math.max(px(1737.4), 1.2), ea, '#cfd2d6');
      label(T.moon, mx + 9, my, ea);
    }
    ctx.globalAlpha = 1;
    bar();
  }

  // --- Scale bar and text ---
  const barEl = root.querySelector('[data-bar]'), barText = root.querySelector('[data-bar-text]');
  const levelEl = root.querySelector('[data-level]'), noteEl = root.querySelector('[data-note]');
  const buttons = [...root.querySelectorAll('[data-go]')];
  const NICE = [1, 2, 5];
  function bar() {
    if (!barEl) return;
    const target = cam.span * 120 / S; // km shown by 120 px
    let unit, size;
    if (target < 5e7) { unit = 'km'; size = 1; } else if (target < 3e12) { unit = 'au'; size = AU; } else { unit = 'ly'; size = LY; }
    const v = target / size, e = 10 ** Math.floor(Math.log10(v));
    const n = NICE.reduce((best, m) => (Math.abs(m * e - v) < Math.abs(best - v) ? m * e : best), 10 * e);
    barEl.style.width = Math.round(n * size / cam.span * S) + 'px';
    let text;
    if (unit === 'km') text = `${nf.format(n)} km`;
    else if (unit === 'au') text = `${nf.format(n)} ${n === 1 ? T.au1 : T.au}`;
    else if (n >= 1e9 && T.gly) text = `${nf.format(n / 1e9)} ${T.gly}`; // Spanish counts in millions instead
    else if (n >= 1e6) text = `${nf.format(n / 1e6)} ${n === 1e6 ? T.mly1 : T.mly}`;
    else text = `${nf.format(n)} ${n === 1 ? T.ly1 : T.ly}`;
    barText.textContent = text;
  }
  let shown = -1;
  function text() {
    const i = Math.round(z);
    if (i === shown) return;
    shown = i;
    levelEl.textContent = T.levels[i].name;
    noteEl.textContent = T.levels[i].note;
    buttons.forEach((b, k) => b.setAttribute('aria-pressed', k === i ? 'true' : 'false'));
  }

  // --- Motion ---
  let raf = 0;
  function go(to) {
    cancelAnimationFrame(raf);
    if (still) { z = to; text(); draw(); return; }
    const from = z, t0 = performance.now(), dur = 1400 + 1300 * Math.abs(to - from);
    const step = (t) => {
      const u = clamp((t - t0) / dur), e = u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
      z = from + (to - from) * e;
      text(); draw();
      if (u < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  buttons.forEach((b, i) => b.addEventListener('click', () => go(i)));
  root.querySelector('.rail').addEventListener('keydown', (ev) => {
    const d = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    const i = Math.max(0, Math.min(4, Math.round(z) + d));
    buttons[i].focus(); go(i);
  });

  new ResizeObserver(resize).observe(canvas);
  resize(); text();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  // One opening move: from Earth out to its star system.
  const start = Number(new URLSearchParams(location.search).get('scale'));
  if (start >= 1 && start <= 4) { z = start; text(); draw(); }
  else if (still) { z = 1; text(); draw(); }
  else setTimeout(() => go(1), 900);
})();
