// OMN-SIM-000001 signal delay, OMN-SIM-000002 energy scale. All inputs and formulas are on the page.
(() => {
  'use strict';
  const es = document.documentElement.lang === 'es';
  const loc = es ? 'es-MX' : 'en-US';
  const nf = (n, d = 0) => new Intl.NumberFormat(loc, { maximumFractionDigits: d, minimumFractionDigits: d }).format(n);
  const W = es
    ? { s: 's', min: 'min', h: 'h', d: 'días', y: 'años', same: 'Elige dos lugares distintos.', mkm: 'millones de km' }
    : { s: 's', min: 'min', h: 'h', d: 'days', y: 'years', same: 'Choose two different places.', mkm: 'million km' };

  const C = 299792.458; // km/s, exact
  const AU = 149597870.7; // km, exact
  const DEG = Math.PI / 180;
  const cy = (Date.now() / 864e5 - 10957.5) / 36525;
  // orbit radius (au), mean longitude at J2000 (deg), rate (deg/century) — JPL approximate elements
  const BODY = {
    sun: [0, 0, 0],
    mercury: [0.38709927, 252.2503235, 149472.67411175],
    venus: [0.72333566, 181.9790995, 58517.81538729],
    earth: [1.00000261, 100.46457166, 35999.37244981],
    mars: [1.52371034, -4.55343205, 19140.30268499],
    jupiter: [5.202887, 34.39644051, 3034.74612775],
    saturn: [9.53667594, 49.95424423, 1222.49362201],
    uranus: [19.18916464, 313.23810451, 428.48202785],
    neptune: [30.06992276, -55.12002969, 218.45945325],
  };
  const pos = (k) => { const [a, l0, r] = BODY[k]; const l = (l0 + r * cy) * DEG; return [a * Math.cos(l), a * Math.sin(l)]; };
  const time = (sec) => {
    if (sec < 90) return `${nf(sec, 1)} ${W.s}`;
    if (sec < 5400) return `${Math.floor(sec / 60)} ${W.min} ${Math.round(sec % 60)} ${W.s}`;
    if (sec < 172800) return `${Math.floor(sec / 3600)} ${W.h} ${Math.round((sec % 3600) / 60)} ${W.min}`;
    if (sec < 3.15576e7 * 2) return `${nf(sec / 86400, 1)} ${W.d}`;
    return `${nf(sec / 3.15576e7, 2)} ${W.y}`;
  };

  const delay = document.querySelector('[data-sim="delay"]');
  if (delay) {
    const from = delay.querySelector('[name="from"]'), to = delay.querySelector('[name="to"]');
    const out = (k, v) => { delay.querySelector(`[data-out="${k}"]`).textContent = v; };
    const run = () => {
      const a = from.value, b = to.value;
      if (a === b) { out('now', '—'); out('range', W.same); out('km', '—'); return; }
      const [x1, y1] = pos(a), [x2, y2] = pos(b);
      const d = Math.hypot(x1 - x2, y1 - y2) * AU;
      const near = Math.abs(BODY[a][0] - BODY[b][0]) * AU, far = (BODY[a][0] + BODY[b][0]) * AU;
      out('now', time(d / C));
      out('range', near === far ? time(near / C) : `${time(near / C)} – ${time(far / C)}`);
      out('km', `${nf(d / 1e6, d < 1e9 ? 1 : 0)} ${W.mkm}`);
    };
    from.addEventListener('change', run); to.addEventListener('change', run); run();
  }

  const energy = document.querySelector('[data-sim="energy"]');
  if (energy) {
    const range = energy.querySelector('input[type="range"]');
    const out = (k, v) => { energy.querySelector(`[data-out="${k}"]`).textContent = v; };
    const sup = energy.querySelector('[data-out="exp"]');
    const run = () => {
      const lg = Number(range.value);
      const m = 10 ** (lg - Math.floor(lg));
      out('mant', nf(m, 1));
      sup.textContent = Math.floor(lg);
      out('k', nf((lg - 6) / 10, 2));
      out('type', lg >= 36 ? 'III' : lg >= 26 ? 'II' : lg >= 16 ? 'I' : '0');
    };
    range.addEventListener('input', run);
    energy.querySelectorAll('[data-set]').forEach((b) => b.addEventListener('click', () => { range.value = b.dataset.set; run(); }));
    run();
  }
})();
