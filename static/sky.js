// Calendar of the sky: the next eclipses and phases of the Moon, in the visitor's own time zone.
// The data comes with the page; only what is still to come is shown.
(() => {
  'use strict';
  const dataEl = document.getElementById('sky-data'), i18nEl = document.getElementById('sky-i18n');
  if (!dataEl || !i18nEl) return;
  const D = JSON.parse(dataEl.textContent), T = JSON.parse(i18nEl.textContent);
  const es = document.documentElement.lang === 'es';
  const loc = es ? 'es-MX' : 'en-GB';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const now = Date.now();
  // Eclipse times are in dynamical time, about 69 seconds ahead of universal time.
  const eclipseTime = (e) => new Date(Date.parse(`${e[0]}T${e[1]}Z`) - 69e3);
  const dayText = (d) => d.toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' });
  const timeText = (d) => d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' });
  const shortDay = (d) => d.toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric' });
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  // "06m23s" → "6 min 23 s"; "03h07m  00h15m" → total phase "15 min" (the longer is the whole eclipse).
  const lasts = (s, sun) => {
    if (!s) return '—';
    const parts = s.trim().split(/\s+/), pick = sun ? parts[0] : parts[parts.length - 1];
    const m = /^(?:(\d+)h)?(\d+)m(?:(\d+)s)?$/.exec(pick);
    if (!m) return s;
    const h = Number(m[1] || 0), min = Number(m[2]), sec = Number(m[3] || 0);
    return [h ? `${h} h` : '', min ? `${min} min` : '', sec ? `${sec} s` : ''].filter(Boolean).join(' ');
  };
  const coming = D.eclipses.filter((e) => eclipseTime(e).getTime() > now - 864e5);
  const set = (k, v) => document.querySelectorAll(`[data-sky="${k}"]`).forEach((x) => { x.textContent = v; });
  const firstOf = (test) => coming.find(test);
  const show = (key, e) => { if (!e) { set(key, '—'); return; } set(key, shortDay(eclipseTime(e))); set(`${key}-where`, `${T.types[e[3]] || e[3]} · ${e[5]}`); };
  show('sun', firstOf((e) => e[2] === 1));
  show('moon', firstOf((e) => e[2] === 0));
  show('total', firstOf((e) => e[2] === 1 && e[3] === 'Total'));
  const full = D.phases.find((p) => p[1] === 'full' && Date.parse(p[0]) > now);
  set('full', full ? shortDay(new Date(full[0])) : '—');

  // The full calendar page.
  const list = document.querySelector('[data-sky="eclipses"]');
  if (list) {
    list.replaceChildren(...coming.map((e) => {
      const t = eclipseTime(e), tr = el('tr'), when = el('td');
      when.append(el('span', 'strong', dayText(t)), el('span', 'sub mono', timeText(t)));
      const what = el('td', null, `${e[2] ? T.sun : T.moon} · ${T.types[e[3]] || e[3]}`);
      tr.append(when, what, el('td', 'n', lasts(e[4], e[2] === 1)), el('td', null, e[5]));
      return tr;
    }));
    if (!coming.length) { const tr = el('tr'), td = el('td', 'muted', T.none); td.colSpan = 4; tr.append(td); list.append(tr); }
  }
  const phases = document.querySelector('[data-sky="phases"]');
  if (phases) {
    // One row per lunar month, starting with the next new moon or the phase in progress.
    const next = D.phases.filter((p) => Date.parse(p[0]) > now - 7 * 864e5).slice(0, 4 * 7);
    const ORDER = ['new', 'first', 'full', 'last'];
    const rows = [];
    let row = null;
    for (const p of next) {
      const col = ORDER.indexOf(p[1]);
      if (!row || col === 0) { row = [null, null, null, null]; rows.push(row); }
      row[col] = p;
    }
    phases.replaceChildren(...rows.map((r) => {
      const tr = el('tr');
      for (const p of r) {
        const td = el('td');
        if (p) {
          const d = new Date(p[0]), past = d.getTime() < now;
          td.append(el('span', past ? 'muted' : 'strong', shortDay(d)), el('span', 'sub mono', timeText(d)));
          if (p[2] && T.marks[p[2]]) td.append(el('span', 'sub', T.marks[p[2]]));
        }
        tr.append(td);
      }
      return tr;
    }));
  }
  const status = document.querySelector('[data-sky] [data-status]');
  if (status) status.textContent = zone ? `${T.yourTime}: ${zone}` : T.yourTime;
})();
