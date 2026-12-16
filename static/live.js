// Shows the live feeds: planets around other stars, objects passing near Earth, and the spacecraft Earth is talking to.
(() => {
  'use strict';
  const es = document.documentElement.lang === 'es';
  const loc = es ? 'es-MX' : 'en-US';
  const nf = (n, d = 0) => new Intl.NumberFormat(loc, { maximumFractionDigits: d, minimumFractionDigits: d }).format(n);
  const T = es
    ? { fail: 'La fuente no responde ahora. Intenta más tarde.', checked: 'Consultado', moon: '× distancia a la Luna', est: 'estimado', none: 'Ninguno en los próximos 60 días.', other: 'Otros métodos',
        m: { Transit: 'El planeta atenúa su estrella al pasar', 'Radial Velocity': 'La estrella se bambolea', Microlensing: 'La gravedad curva la luz de fondo', Imaging: 'Visto directamente' } }
    : { fail: 'The source is not answering now. Try later.', checked: 'Checked', moon: '× Moon distance', est: 'estimate', none: 'None in the next 60 days.', other: 'Other methods',
        m: { Transit: 'Planet dims its star as it passes', 'Radial Velocity': 'Star wobbles', Microlensing: 'Gravity bends background light', Imaging: 'Seen directly' } };

  const all = (s) => [...document.querySelectorAll(s)];
  const set = (s, v) => all(s).forEach((e) => { e.textContent = v; });
  const when = (iso) => new Date(iso).toLocaleString(es ? 'es-MX' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hour12: false }) + ' UTC';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const load = (u) => fetch(u, { headers: { accept: 'application/json' } }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });

  if (all('[data-exo]').length) {
    load('/api/v1/live/exoplanets').then((d) => {
      set('[data-exo="count"]', nf(d.count));
      set('[data-exo="date"]', `${T.checked}: ${when(d.retrieved)}`);
      all('[data-exo="methods"]').forEach((tb) => {
        const top = d.methods.filter((m) => T.m[m.method]);
        const rest = d.count - top.reduce((a, m) => a + m.count, 0);
        const rows = top.map((m) => [T.m[m.method], m.count]);
        if (rest > 0) rows.push([T.other, rest]);
        tb.replaceChildren(...rows.map(([name, n]) => {
          const tr = el('tr');
          const td = el('td', null, name);
          const bar = el('span', 'bar');
          bar.style.width = Math.max(0.3, (n / d.count) * 100) + '%';
          td.append(bar);
          tr.append(td, el('td', 'n', nf(n)), el('td', 'n', nf((n / d.count) * 100, 1) + ' %'));
          return tr;
        }));
      });
    }).catch(() => { set('[data-exo="count"]', '—'); set('[data-exo="date"]', T.fail); });
  }

  if (all('[data-neo]').length) {
    const size = (s) => (s.measured ? `${nf(s.measured)} m` : `${nf(s.estimate_min)}–${nf(s.estimate_max)} m`);
    load('/api/v1/live/neo').then((d) => {
      set('[data-neo="date"]', `${T.checked}: ${when(d.retrieved)}`);
      const now = Date.now();
      const ahead = d.items.filter((i) => i.closest_utc && Date.parse(i.closest_utc) >= now); // the source lists today from 00:00; show only what is still to come
      const next = ahead[0];
      set('[data-neo="count"]', nf(ahead.length));
      set('[data-neo="next-name"]', next ? next.name : '—');
      set('[data-neo="next-line"]', next ? `${when(next.closest_utc)} · ${nf(next.distance_km)} km · ${nf(next.distance_moon, 1)} ${T.moon}` : T.none);
      all('[data-neo="rows"]').forEach((tb) => {
        const max = Number(tb.dataset.max || 100);
        tb.replaceChildren(...ahead.slice(0, max).map((i) => {
          const tr = el('tr');
          const dist = el('td', 'n', `${nf(i.distance_km)} km`);
          dist.append(el('span', 'sub', `± ${nf(Math.round((i.distance_max_km - i.distance_min_km) / 2))} km · ${nf(i.distance_moon, 1)} ${T.moon}`));
          const sz = el('td', 'n', size(i.size_m));
          if (!i.size_m.measured) sz.append(el('span', 'sub', T.est));
          dist.append(el('span', 'sub ph', `${nf(i.speed_km_s, 1)} km/s · ${size(i.size_m)}${i.size_m.measured ? '' : ` (${T.est})`}`)); // on a phone, speed and size go here
          tr.append(el('td', null, i.name), el('td', 'n', when(i.closest_utc)), dist, el('td', 'n', `${nf(i.speed_km_s, 1)} km/s`), sz);
          return tr;
        }));
      });
    }).catch(() => {
      set('[data-neo="date"]', T.fail);
      set('[data-neo="next-name"]', '—');
      set('[data-neo="next-line"]', '');
      all('[data-neo="rows"]').forEach((tb) => { const tr = el('tr'); const td = el('td', 'muted', T.fail); td.colSpan = 5; tr.append(td); tb.replaceChildren(tr); });
    });
  }
})();

// Space missions: how many spacecraft Earth is talking to now, and which.
(() => {
  'use strict';
  const box = document.querySelector('[data-dsn]');
  if (!box) return;
  const es = document.documentElement.lang === 'es';
  const set = (k, v) => { const e = box.querySelector(`[data-dsn="${k}"]`); if (e) e.textContent = v; };
  fetch('/api/v1/live/dsn', { headers: { accept: 'application/json' } })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => {
      set('count', String(d.contacts.length));
      set('names', d.contacts.map((c) => c.name).join(' · ') || (es ? 'Ahora mismo, ninguna.' : 'None right now.'));
      const t = d.time ? new Date(d.time).toLocaleTimeString(es ? 'es-MX' : 'en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hour12: false }) + ' UTC' : '';
      set('date', `${es ? 'Datos de las' : 'Data from'} ${t}`);
    })
    .catch(() => { set('count', '—'); set('names', ''); set('date', es ? 'La fuente no responde ahora. Intenta más tarde.' : 'The source is not answering now. Try later.'); });
})();

// The planets tonight: when each one is seen, from JPL Horizons (asked every six hours).
(() => {
  'use strict';
  const box = document.querySelector('[data-planets]'), i18n = document.getElementById('planets-i18n');
  if (!box || !i18n) return;
  const T = JSON.parse(i18n.textContent), es = document.documentElement.lang === 'es';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const rows = box.querySelector('[data-planets="rows"]'), date = document.querySelector('[data-planets="date"]');
  fetch('/api/v1/planets/now', { headers: { accept: 'application/json' } })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => {
      rows.replaceChildren(...d.rows.map((p) => {
        const tr = el('tr'), name = el('td'), a = el('a', 'strong', T.names[p.key]);
        a.href = `${T.base}/atlas/${T.ids[p.key]}/`; name.append(a);
        tr.append(name, el('td', p.when === 'sun' ? 'muted' : null, T.when[p.when]), el('td', null, T.eye[p.naked_eye]), el('td', null, (p.con && T.cons[p.con]) || '—'), el('td', 'n', String(p.mag).replace('-', '−')));
        return tr;
      }));
      if (date) date.textContent = `${T.at}: ${new Date(d.computed_at).toLocaleString(es ? 'es-MX' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })}`;
    })
    .catch(() => { const tr = el('tr'), td = el('td', 'muted', T.fail); td.colSpan = 5; tr.append(td); rows.replaceChildren(tr); });
})();

// Space weather: NOAA's storm scale now and for three days, and the Kp index (last day observed, then predicted).
(() => {
  'use strict';
  const box = document.querySelector('[data-space]'), i18n = document.getElementById('space-i18n');
  if (!box || !i18n) return;
  const T = JSON.parse(i18n.textContent), es = document.documentElement.lang === 'es';
  const set = (k, v) => { const e = document.querySelector(`[data-space="${k}"]`); if (e) e.textContent = v; };
  const level = (kp) => (kp == null ? '' : kp >= 5 ? T.storm : kp >= 4 ? T.unsettled : T.calm);
  fetch('/api/v1/live/space-weather', { headers: { accept: 'application/json' } })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => {
      const g = d.now.geomagnetic_storm ?? 0;
      set('g', g ? `G${g}` : T.g[0]); set('g-text', `${g ? T.g[g] + ' · ' : ''}${T.aurora[g]}`);
      set('kp', d.now.kp != null ? String(d.now.kp) : '—'); set('kp-text', level(d.now.kp));
      const top = Math.max(0, ...d.next_days.map((x) => x.g || 0));
      set('next', top ? `G${top}` : T.g[0]); set('next-text', T.aurora[top]);
      const bars = document.querySelector('[data-space="bars"]');
      if (bars) bars.replaceChildren(...d.kp.map((x) => {
        const b = document.createElement('span');
        b.style.height = `${Math.max(4, (x.kp / 9) * 100)}%`;
        b.className = `${x.kind === 'predicted' ? 'p' : 'o'}${x.kp >= 5 ? ' s' : ''}`;
        b.title = `${new Date(x.at).toLocaleString(es ? 'es-MX' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })} · Kp ${x.kp}`;
        return b;
      }));
      set('date', `${T.at}: ${new Date(d.retrieved).toLocaleString(es ? 'es-MX' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })}`);
    })
    .catch(() => { set('g', '—'); set('kp', '—'); set('next', '—'); set('date', T.fail); });
})();
