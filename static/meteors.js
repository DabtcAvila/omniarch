// Meteor showers: each shower's peak this year (or next, if it has passed), in the visitor's time zone.
// The source gives each peak as the Sun's longitude; the date of a given year comes from the Sun's position.
(() => {
  'use strict';
  const root = document.querySelector('[data-meteors]');
  if (!root) return;
  const T = JSON.parse(document.getElementById('meteors-i18n').textContent);
  const D = JSON.parse(document.getElementById('meteors-data').textContent);
  const es = document.documentElement.lang === 'es';
  const loc = es ? 'es-MX' : 'en-GB';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  // The Sun's ecliptic longitude (Astronomical Almanac, low precision) and the moment it reaches a given value in a year.
  const sunLon = (ms) => { const n = (ms - Date.UTC(2000, 0, 1, 12)) / 864e5, r = Math.PI / 180, g = (357.528 + 0.9856003 * n) * r; return ((280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) % 360 + 360) % 360; };
  const when = (lon, year) => { let t = Date.UTC(year, 2, 20) + (lon / 0.9856) * 864e5; if (new Date(t).getUTCFullYear() > year) t -= 365.2422 * 864e5; for (let i = 0; i < 8; i++) { let d = lon - sunLon(t); d = ((d + 540) % 360) - 180; t += (d / 0.9856) * 864e5; } return t; };
  const now = Date.now(), year = new Date().getUTCFullYear();
  const next = (lon) => { const t = when(lon, year); return t > now - 864e5 ? t : when(lon, year + 1); };
  const day = (t) => new Date(t).toLocaleDateString(loc, { day: 'numeric', month: 'long' });
  const short = (t) => new Date(t).toLocaleDateString(loc, { day: 'numeric', month: 'short' });
  const rows = D.map((r) => ({ r, peak: next(r[2]) })).sort((a, b) => a.peak - b.peak);
  const PRESETS = { all: () => true, parent: (x) => !!x.r[7], soon: (x) => x.peak < now + 30 * 864e5 };
  let preset = 'all';
  function render() {
    const list = rows.filter(PRESETS[preset]);
    root.querySelector('[data-meteors="rows"]').replaceChildren(...list.map(({ r, peak }) => {
      const tr = el('tr'), w = el('td');
      w.append(el('span', 'strong', day(peak)));
      if (r[3] != null && r[4] != null) { const a = next(r[3]), b = a + (((r[4] - r[3] + 360) % 360) / 0.9856) * 864e5; w.append(el('span', 'sub', `${T.active}: ${short(a)} ${T.to} ${short(b)}`)); }
      const name = el('td'); name.append(el('span', 'strong', r[1]), el('span', 'sub mono', r[0]));
      const parent = el('td');
      if (r[7] && r[8]) { const a = el('a', null, r[7]); a.href = `${T.search}?q=${encodeURIComponent(r[8])}#search`; parent.append(a); }
      else parent.textContent = r[7] || T.unknown;
      tr.append(w, name, el('td', null, r[5] || '—'), el('td', 'n', r[6] != null ? `${r[6]} ${T.kms}` : '—'), parent);
      return tr;
    }));
    if (!list.length) { const tr = el('tr'), td = el('td', 'muted', T.none); td.colSpan = 5; tr.append(td); root.querySelector('[data-meteors="rows"]').append(tr); }
    root.querySelectorAll('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.preset === preset));
  }
  root.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => { preset = b.dataset.preset; render(); }));
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  const status = root.querySelector('[data-status]');
  if (status) status.textContent = zone ? `${T.yourTime}: ${zone}` : T.yourTime;
  render();
})();
