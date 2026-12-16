// Space missions: who Earth is talking to now (refreshed every minute), and where each spacecraft is.
(() => {
  'use strict';
  const root = document.querySelector('[data-missions]');
  if (!root) return;
  const T = JSON.parse(document.getElementById('missions-i18n').textContent);
  const es = document.documentElement.lang === 'es';
  const loc = es ? 'es-MX' : 'en-US';
  const $ = (s) => root.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const fmt = (v, sig = 3) => new Intl.NumberFormat(loc, { maximumSignificantDigits: sig }).format(v);
  const int = (v) => new Intl.NumberFormat(loc).format(Math.round(v));
  const load = (u) => fetch(u, { headers: { accept: 'application/json' } }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const clock = (iso) => new Date(iso).toLocaleString(es ? 'es-MX' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hour12: false }) + ' UTC';

  // 384,400 km · 721 million km · 25.9 billion km
  const km = (v) => (v >= 1e9 ? `${fmt(v / 1e9)} ${T.billion}` : v >= 1e6 ? `${fmt(v / 1e6)} ${T.million}` : `${int(v)} ${T.km}`);
  // 1.3 s · 40 min · 24 h 2 min
  const span = (sec) => {
    if (sec < 60) return `${fmt(sec, 2)} ${T.s}`;
    if (sec < 3600) return `${Math.round(sec / 60)} ${T.min}`;
    const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
    return m ? `${h} ${T.h} ${m} ${T.min}` : `${h} ${T.h}`;
  };
  const ago = (iso) => {
    const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
    const d = Math.floor(s / 86400);
    const t = s < 3600 ? `${Math.max(1, Math.round(s / 60))} ${T.min}` : s < 86400 ? `${Math.round(s / 3600)} ${T.h}` : `${d} ${d === 1 ? T.day : T.days}`;
    return [T.ago, t, T.agoAfter].filter(Boolean).join(' ');
  };
  // Bars on a scale of tens: from 100,000 km (left) to 30 billion km (right).
  const bar = (v) => { const b = el('span', 'bar'); b.style.width = `${Math.max(1, Math.min(100, ((Math.log10(v) - 5) / (Math.log10(3e10) - 5)) * 100))}%`; return b; };

  let failed = 0;
  function now() {
    load('/api/v1/live/dsn').then((d) => {
      $('[data-now="count"]').textContent = `${d.contacts.length} ${d.contacts.length === 1 ? T.one : T.many}`;
      const rows = d.contacts.map((c) => {
        const tr = el('tr'), name = el('td');
        name.append(el('span', 'strong', c.name), el('span', 'sub ph', `${c.dishes.map((x) => x.site).filter((x, i, a) => a.indexOf(x) === i).join(' · ')} · ${c.receiving && c.sending ? T.both : c.receiving ? T.receiving : T.sending}`));
        const where = el('td', null, c.dishes.map((x) => x.site).filter((x, i, a) => a.indexOf(x) === i).join(' · '));
        where.append(el('span', 'sub mono', c.dishes.map((x) => `${x.dish.replace('DSS', 'DSS ')}${x.size ? ` · ${x.size} ${T.m}` : ''}`).join(' · ')));
        const signal = el('td', null, c.receiving && c.sending ? T.both : c.receiving ? T.receiving : T.sending);
        const dist = el('td', 'n', c.distance_km ? km(c.distance_km) : '—');
        if (c.light_seconds) dist.append(el('span', 'sub ph', `${T.now.light}: ${span(c.light_seconds)}`));
        tr.append(name, where, signal, dist, el('td', 'n', c.light_seconds ? span(c.light_seconds) : '—'));
        return tr;
      });
      if (!rows.length) { const tr = el('tr'), td = el('td', 'muted', T.none); td.colSpan = 5; tr.append(td); rows.push(tr); }
      $('[data-now="rows"]').replaceChildren(...rows);
      $('[data-now="date"]').textContent = `${T.at} ${d.time ? clock(d.time) : '—'}. ${T.every}`;
      $('[data-status]').textContent = T.ready;
      failed = 0;
    }).catch(() => {
      if (++failed > 1 || $('[data-now="count"]').textContent === '…') { $('[data-now="count"]').textContent = '—'; $('[data-now="date"]').textContent = T.fail; }
    });
  }

  function where() {
    load('/api/v1/missions/index.json').then((d) => {
      const K = Object.fromEntries(d.fields.map((f, i) => [f, i]));
      const rows = d.rows.slice().sort((a, b) => (a[K.distance_earth_km] ?? Infinity) - (b[K.distance_earth_km] ?? Infinity)).map((r) => {
        const tr = el('tr'), name = el('td');
        tr.id = r[K.key];
        const n = r[K.number], title = n ? el('a', 'strong', r[K.name]) : el('span', 'strong', r[K.name]);
        if (n) title.href = `${es ? '/es' : ''}/atlas/OMN-OBJ-${String(n).padStart(8, '0')}/`;
        name.append(title, el('span', 'sub', `${T.what[r[K.key]] || ''} · ${T.launched} ${r[K.launched]}`));
        const dist = el('td', 'd', r[K.distance_earth_km] != null ? km(r[K.distance_earth_km]) : '—');
        if (r[K.distance_earth_km]) dist.append(bar(r[K.distance_earth_km]));
        if (r[K.light_minutes] != null) dist.append(el('span', 'sub ph', `${T.cols.light}: ${span(r[K.light_minutes] * 60)}`));
        const heard = el('td', null, !r[K.network_code] ? T.notListed : r[K.last_heard] ? ago(r[K.last_heard]) : T.notYet);
        if (r[K.last_heard_at]) heard.append(el('span', 'sub', r[K.last_heard_at]));
        tr.append(name, dist, el('td', 'n', r[K.light_minutes] != null ? span(r[K.light_minutes] * 60) : '—'), el('td', 'n', r[K.distance_sun_km] != null ? km(r[K.distance_sun_km]) : '—'), heard);
        return tr;
      });
      $('[data-where="rows"]').replaceChildren(...rows);
      $('[data-where="date"]').textContent = `${T.positions} ${clock(d.positions_at)}.${d.watching_since ? ` ${T.since} ${clock(d.watching_since)}.` : ''}`;
      if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) { t.classList.add('on'); t.scrollIntoView({ block: 'center' }); } }
    }).catch(() => {
      const tr = el('tr'), td = el('td', 'muted', T.fail); td.colSpan = 5; tr.append(td);
      $('[data-where="rows"]').replaceChildren(tr);
    });
  }

  now(); where();
  // While the page is open and seen, ask again every minute.
  setInterval(() => { if (!document.hidden) now(); }, 60e3);
})();
