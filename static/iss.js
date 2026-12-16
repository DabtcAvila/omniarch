// The International Space Station: where it is now (map and numbers) and when it passes over the reader.
// The trajectory is NASA's (position and velocity every ~4 minutes, EME2000 frame), relayed by Omniarch.
// Omniarch's calculations, here in the browser: interpolation between NASA's points (cubic Hermite), precession to
// the date (IAU 1976), Earth's turn (Greenwich mean sidereal time, IAU 1982), place on the WGS84 ellipsoid, the Sun
// (low-precision formula of the Astronomical Almanac). The reader's location, if given, is used only here.
(() => {
  'use strict';
  const root = document.querySelector('[data-issroot]');
  if (!root) return;
  const T = JSON.parse(document.getElementById('iss-i18n').textContent);
  const es = document.documentElement.lang === 'es';
  const loc = es ? 'es-MX' : 'en-GB';
  const $ = (k) => root.querySelector(`[data-iss="${k}"]`);
  const set = (k, v) => { const e = $(k); if (e) e.textContent = v; };
  const fmt = (v, d = 0) => new Intl.NumberFormat(loc, { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const RAD = Math.PI / 180, AS = RAD / 3600, RE = 6371, A = 6378.137, F = 1 / 298.257223563, E2 = F * (2 - F);
  let traj = null, land = null;

  // ---- Time and frames ----
  const jd = (ms) => ms / 864e5 + 2440587.5;
  function gmst(ms) { // radians
    const t = (jd(ms) - 2451545) / 36525;
    const s = -6.2e-6 * t ** 3 + 0.093104 * t ** 2 + (876600 * 3600 + 8640184.812866) * t + 67310.54841;
    return ((((s * RAD) / 240) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  }
  function precess(r, ms) { // J2000 → mean equator and equinox of the date (IAU 1976)
    const t = (jd(ms) - 2451545) / 36525;
    const z1 = (2306.2181 * t + 0.30188 * t * t + 0.017998 * t ** 3) * AS, z = (2306.2181 * t + 1.09468 * t * t + 0.018203 * t ** 3) * AS, th = (2004.3109 * t - 0.42665 * t * t - 0.041833 * t ** 3) * AS;
    const cz1 = Math.cos(z1), sz1 = Math.sin(z1), cz = Math.cos(z), sz = Math.sin(z), ct = Math.cos(th), st = Math.sin(th);
    return {
      x: (cz1 * ct * cz - sz1 * sz) * r.x + (-sz1 * ct * cz - cz1 * sz) * r.y + (-st * cz) * r.z,
      y: (cz1 * ct * sz + sz1 * cz) * r.x + (-sz1 * ct * sz + cz1 * cz) * r.y + (-st * sz) * r.z,
      z: (cz1 * st) * r.x + (-sz1 * st) * r.y + ct * r.z,
    };
  }
  const toEarth = (r, g) => ({ x: r.x * Math.cos(g) + r.y * Math.sin(g), y: -r.x * Math.sin(g) + r.y * Math.cos(g), z: r.z });
  function geodetic(e) {
    const p = Math.hypot(e.x, e.y), lon = Math.atan2(e.y, e.x);
    let lat = Math.atan2(e.z, p * (1 - E2)), h = 0;
    for (let i = 0; i < 6; i++) { const N = A / Math.sqrt(1 - E2 * Math.sin(lat) ** 2); h = p / Math.cos(lat) - N; lat = Math.atan2(e.z, p * (1 - (E2 * N) / (N + h))); }
    return { lat: lat / RAD, lon: lon / RAD, h };
  }
  function observerEcef(o) {
    const N = A / Math.sqrt(1 - E2 * Math.sin(o.lat) ** 2);
    return { x: N * Math.cos(o.lat) * Math.cos(o.lon), y: N * Math.cos(o.lat) * Math.sin(o.lon), z: N * (1 - E2) * Math.sin(o.lat) };
  }
  function lookAt(o, oe, e) { // elevation and azimuth (degrees) of an Earth-fixed point seen from the observer
    const rx = e.x - oe.x, ry = e.y - oe.y, rz = e.z - oe.z, sl = Math.sin(o.lat), cl = Math.cos(o.lat), so = Math.sin(o.lon), co = Math.cos(o.lon);
    const south = sl * co * rx + sl * so * ry - cl * rz, east = -so * rx + co * ry, up = cl * co * rx + cl * so * ry + sl * rz;
    return { el: Math.asin(up / Math.hypot(rx, ry, rz)) / RAD, az: ((Math.atan2(east, -south) / RAD) + 360) % 360 };
  }
  function sun(ms) { // unit vector, equator and equinox of the date
    const n = jd(ms) - 2451545, L = 280.46 + 0.9856474 * n, g = (357.528 + 0.9856003 * n) * RAD;
    const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, eps = (23.439 - 4e-7 * n) * RAD;
    return { x: Math.cos(lam), y: Math.cos(eps) * Math.sin(lam), z: Math.sin(eps) * Math.sin(lam), dec: Math.asin(Math.sin(eps) * Math.sin(lam)), ra: Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) };
  }
  const inShadow = (r, s) => { const d = r.x * s.x + r.y * s.y + r.z * s.z; if (d > 0) return false; return Math.hypot(r.x - d * s.x, r.y - d * s.y, r.z - d * s.z) < RE; };

  // ---- Where the station is at a moment: interpolated between NASA's points ----
  let lastI = 0;
  function at(ms) {
    const t = traj.t, s = (ms - traj.t0) / 1000;
    if (s < t[0] || s > t[t.length - 1]) return null;
    let i = lastI < t.length - 1 && t[lastI] <= s ? lastI : 0;
    if (!(t[i] <= s && s <= t[i + 1])) { let lo = 0, hi = t.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t[m] <= s) lo = m; else hi = m; } i = lo; }
    lastI = i;
    const h = t[i + 1] - t[i] || 1, u = (s - t[i]) / h, v = traj.v, a = i * 6, b = (i + 1) * 6;
    const h00 = 2 * u ** 3 - 3 * u * u + 1, h10 = u ** 3 - 2 * u * u + u, h01 = -2 * u ** 3 + 3 * u * u, h11 = u ** 3 - u * u;
    const r = { x: h00 * v[a] + h10 * h * v[a + 3] + h01 * v[b] + h11 * h * v[b + 3], y: h00 * v[a + 1] + h10 * h * v[a + 4] + h01 * v[b + 1] + h11 * h * v[b + 4], z: h00 * v[a + 2] + h10 * h * v[a + 5] + h01 * v[b + 2] + h11 * h * v[b + 5] };
    // Velocity: the derivative of the same curve (a straight line between the two velocities would shorten it).
    const d00 = 6 * u * u - 6 * u, d10 = 3 * u * u - 4 * u + 1, d01 = -6 * u * u + 6 * u, d11 = 3 * u * u - 2 * u;
    const dv = (k) => (d00 * v[a + k] + d10 * h * v[a + 3 + k] + d01 * v[b + k] + d11 * h * v[b + 3 + k]) / h;
    const speed = Math.hypot(dv(0), dv(1), dv(2));
    const eci = precess(r, ms), g = gmst(ms), ecef = toEarth(eci, g);
    return { eci, ecef, g, speed, ...geodetic(ecef) };
  }

  fetch('/api/v1/live/iss', { headers: { accept: 'application/json' } })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => {
      traj = { t0: Date.parse(d.start), t: d.t, v: d.v, end: Date.parse(d.start) + d.t[d.t.length - 1] * 1000 };
      set('status', `NASA · ${T.made} ${new Date(`${d.created}Z`).toLocaleDateString(loc, { day: 'numeric', month: 'short', timeZone: 'UTC' })}`);
      tick(); setInterval(tick, 1000);
      fetch('/land-110m.json').then((r) => r.json()).then((x) => { land = x.rings; draw(); }).catch(() => {});
      draw(); setInterval(draw, 10000);
      let lastW = 0;
      new ResizeObserver(() => { const w = Math.round(canvas.getBoundingClientRect().width); if (w !== lastW) { lastW = w; draw(); } }).observe(canvas);
    })
    .catch(() => set('status', T.fail));

  function tick() {
    const p = at(Date.now());
    if (!p) { set('status', T.old); return; }
    set('lat', `${fmt(Math.abs(p.lat), 1)}° ${p.lat >= 0 ? T.N : T.S}`);
    set('lon', `${fmt(Math.abs(p.lon), 1)}° ${p.lon >= 0 ? T.E : T.W}`);
    set('height', `${fmt(p.h)} ${T.km}`);
    set('speed', `${fmt(p.speed * 3600)} ${T.kmh}`);
    set('sun', inShadow(p.eci, sun(Date.now())) ? T.shadow : T.lit);
  }

  // ---- Map: Earth flat (longitude across, latitude up), night shaded, the station's path and where it is ----
  const canvas = $('map'), ctx = canvas.getContext('2d');
  function draw() {
    if (!traj) return;
    const b = canvas.getBoundingClientRect(), W = b.width, H = b.height, dpr = Math.min(devicePixelRatio || 1, 2);
    if (!W) return;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const X = (lon) => ((lon + 180) / 360) * W, Y = (lat) => ((90 - lat) / 180) * H;
    if (land) {
      ctx.fillStyle = 'rgba(169,175,185,.16)'; ctx.strokeStyle = 'rgba(169,175,185,.35)'; ctx.lineWidth = 0.6;
      for (const r of land) { ctx.beginPath(); for (let i = 0; i < r.length; i += 2) { const x = X(r[i] / 10), y = Y(r[i + 1] / 10); if (!i) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
    }
    ctx.strokeStyle = 'rgba(236,238,241,.08)'; ctx.lineWidth = 1;
    for (let lon = -150; lon <= 150; lon += 30) { ctx.beginPath(); ctx.moveTo(X(lon), 0); ctx.lineTo(X(lon), H); ctx.stroke(); }
    for (let lat = -60; lat <= 60; lat += 30) { ctx.beginPath(); ctx.moveTo(0, Y(lat)); ctx.lineTo(W, Y(lat)); ctx.stroke(); }
    // Night: for each longitude, the latitude where the Sun is on the horizon; shade the side away from it.
    const now = Date.now(), s = sun(now), subLon = ((((s.ra - gmst(now)) / RAD) + 540) % 360) - 180, tanD = Math.tan(Math.abs(s.dec) < 1e-4 ? 1e-4 : s.dec);
    ctx.fillStyle = 'rgba(2,4,8,.62)'; ctx.beginPath();
    for (let i = 0; i <= 180; i++) { const lon = -180 + i * 2, lat = Math.atan(-Math.cos((lon - subLon) * RAD) / tanD) / RAD; if (!i) ctx.moveTo(X(lon), Y(lat)); else ctx.lineTo(X(lon), Y(lat)); }
    if (s.dec > 0) { ctx.lineTo(W, H); ctx.lineTo(0, H); } else { ctx.lineTo(W, 0); ctx.lineTo(0, 0); }
    ctx.closePath(); ctx.fill();
    // Path: half an hour back (faint), an hour and a half ahead.
    const path = (from, to, colour) => {
      ctx.strokeStyle = colour; ctx.lineWidth = 1.4; ctx.beginPath();
      let prev = null;
      for (let m = from; m <= to; m += 0.5) {
        const p = at(now + m * 6e4); if (!p) { prev = null; continue; }
        const x = X(p.lon), y = Y(p.lat);
        if (prev == null || Math.abs(p.lon - prev) > 180) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        prev = p.lon;
      }
      ctx.stroke();
    };
    path(-30, 0, 'rgba(196,173,114,.35)'); path(0, 90, 'rgba(196,173,114,.8)');
    const p = at(now);
    if (p) { const x = X(p.lon), y = Y(p.lat); ctx.fillStyle = '#c4ad72'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 6.2832); ctx.fill(); ctx.strokeStyle = '#eceef1'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.2832); ctx.stroke(); }
  }

  // ---- Passes over the reader: the next 7 days, every 20 seconds, then each edge found to the second ----
  const MIN_EL = 10;
  function look(o, oe, ms) { const p = at(ms); return p ? { ...lookAt(o, oe, p.ecef), eci: p.eci } : null; }
  function sunAlt(o, oe, ms) { const s = sun(ms), AU = 149597870.7, e = toEarth({ x: s.x * AU, y: s.y * AU, z: s.z * AU }, gmst(ms)); return lookAt(o, oe, e).el; }
  const edge = (o, oe, a, b, rising) => { for (let i = 0; i < 12; i++) { const m = (a + b) / 2, e = look(o, oe, m); if (!e) break; if ((e.el >= MIN_EL) === rising) b = m; else a = m; } return b; };
  function passes(o) {
    const oe = observerEcef(o), out = [], step = 20e3, start = Date.now(), end = Math.min(start + 7 * 864e5, traj.end);
    let prev = look(o, oe, start), cur = prev && prev.el >= MIN_EL ? { rise: start } : null;
    for (let t = start + step; t <= end; t += step) {
      const e = look(o, oe, t);
      if (!e || !prev) { prev = e; continue; }
      if (!cur && e.el >= MIN_EL && prev.el < MIN_EL) cur = { rise: edge(o, oe, t - step, t, true) };
      if (cur && e.el < MIN_EL && prev.el >= MIN_EL) { cur.set = edge(o, oe, t - step, t, false); out.push(describe(o, oe, cur)); cur = null; }
      prev = e;
    }
    return { list: out, days: (end - start) / 864e5 };
  }
  function describe(o, oe, p) {
    let top = { el: -90 }, seen = false, day = true;
    for (let t = p.rise; t <= p.set; t += 5e3) {
      const e = look(o, oe, t);
      if (!e) continue;
      if (e.el > top.el) top = e;
      const dark = sunAlt(o, oe, t) < -6;
      if (dark) day = false;
      if (dark && !inShadow(e.eci, sun(t))) seen = true;
    }
    const a = look(o, oe, p.rise), b = look(o, oe, p.set), dir = (az) => T.compass[Math.round(az / 45) % 8];
    return { rise: new Date(p.rise), mins: (p.set - p.rise) / 6e4, maxEl: top.el, from: a ? dir(a.az) : '', to: b ? dir(b.az) : '', seen: seen ? 'yes' : day ? 'day' : 'dark' };
  }
  function show(lat, lon) {
    if (!traj) return;
    set('passes-status', T.working);
    setTimeout(() => {
      const { list, days } = passes({ lat: lat * RAD, lon: lon * RAD }), box = $('passes');
      const span = days >= 6.99 ? T.days7 : `${T.next} ${fmt(days, 1)} ${T.days}`;
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      set('passes-status', list.length ? `${T.here} ${fmt(lat, 2)}°, ${fmt(lon, 2)}° · ${span} · ${list.filter((p) => p.seen === 'yes').length} ${T.visible} · ${T.zone} ${zone}` : T.none);
      box.querySelector('thead tr').replaceChildren(...T.cols.map((c, i) => el('th', i === 1 || i === 2 ? 'n' : null, c)));
      box.querySelector('tbody').replaceChildren(...list.map((p) => {
        const tr = el('tr'), when = p.rise.toLocaleString(loc, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
        tr.append(el('td', p.seen === 'yes' ? 'strong' : null, when), el('td', 'n', `${fmt(p.mins)} ${T.min}`), el('td', 'n', `${fmt(p.maxEl)}°`), el('td', null, `${p.from} → ${p.to}`), el('td', p.seen === 'yes' ? 'strong' : 'muted', T[p.seen]));
        return tr;
      }));
      box.hidden = !list.length;
    }, 30);
  }
  $('locate').addEventListener('click', () => {
    if (!navigator.geolocation) { set('passes-status', T.denied); return; }
    set('passes-status', T.asking);
    navigator.geolocation.getCurrentPosition((pos) => show(pos.coords.latitude, pos.coords.longitude), () => set('passes-status', T.denied), { maximumAge: 6e5, timeout: 15e3 });
  });
  $('form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const nums = (ev.target.ll.value.replace(/−/g, '-').match(/-?\d+(?:[.,]\d+)?/g) || []).map((x) => Number(x.replace(',', '.')));
    if (nums.length !== 2 || Math.abs(nums[0]) > 90 || Math.abs(nums[1]) > 180) { set('passes-status', T.bad); return; }
    show(nums[0], nums[1]);
  });
})();
