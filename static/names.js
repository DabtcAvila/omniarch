// Earth's name system: every top-level Internet name, searchable. One download, then everything happens here.
(() => {
  'use strict';
  const root = document.querySelector('[data-names]');
  if (!root) return;
  const T = JSON.parse(document.getElementById('names-i18n').textContent);
  const es = document.documentElement.lang === 'es';
  const loc = es ? 'es-MX' : 'en-US';
  const int = (v) => new Intl.NumberFormat(loc).format(v);
  const when = (iso) => new Date(iso.length === 10 ? iso + 'T00:00:00Z' : iso).toLocaleDateString(es ? 'es-MX' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const $ = (s) => root.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  const NAME = 0, UNI = 1, KIND = 2, MANAGER = 3, SCRIPT = 4, WRITING = 5, NS = 6, SIGNED = 7;
  const PAGE = 50;
  let rows = [], view = [];
  const state = { preset: 'all', q: '', sort: [NAME, 1], page: 0 };
  const shown = (r) => '.' + (r[UNI] || r[NAME]);
  const PRESETS = {
    all: () => true,
    countries: (r) => r[KIND] === 'c',
    generic: (r) => r[KIND] === 'g',
    scripts: (r) => r[SCRIPT] && r[SCRIPT] !== 'Latn',
    unsigned: (r) => !r[SIGNED],
  };
  const COLS = [[NAME, T.cols.name], [KIND, T.cols.kind], [MANAGER, T.cols.manager], [NS, T.cols.ns], [SIGNED, T.cols.signed]];

  Promise.all([
    fetch('/api/v1/names/index.json', { headers: { accept: 'application/json' } }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }),
    fetch('/api/v1/names/changes', { headers: { accept: 'application/json' } }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ]).then(([d, c]) => { rows = d.rows; start(d.summary, c); }).catch(() => { $('[data-status]').textContent = T.fail; });

  function start(s, changes) {
    $('[data-status]').textContent = `${T.checked}: ${when(s.checked)}`;
    const set = (k, v) => root.querySelectorAll(`[data-n="${k}"]`).forEach((e) => { e.textContent = v; });
    set('names', int(s.names)); set('countries', int(s.countries)); set('scripts', int(s.other_scripts));
    set('signed', `${Math.round((s.signed / s.names) * 100)} %`); set('unsigned', int(s.names - s.signed));
    if (s.reserved && s.reserved.length) set('reserved', s.reserved.map((r) => '.' + r.name).join(' · '));
    for (const card of root.querySelectorAll('[data-tld]')) {
      const r = rows.find((x) => x[NAME] === card.dataset.tld);
      if (!r) continue;
      card.querySelector('[data-k="manager"]').textContent = r[MANAGER] || '—';
      card.querySelector('[data-k="kind"]').textContent = T.kinds[r[KIND]] || r[KIND];
      card.querySelector('[data-k="ns"]').textContent = int(r[NS]);
      card.querySelector('[data-k="signed"]').textContent = r[SIGNED] ? T.yes : T.no;
    }
    changeList(changes, s);
    $('input').addEventListener('input', (e) => { state.q = e.target.value; state.page = 0; update(); });
    root.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => { state.preset = b.dataset.preset; state.page = 0; update(); }));
    const tr = $('thead tr');
    COLS.forEach(([key, label]) => {
      const th = el('th', key === NS ? 'n' : null), b = el('button', null, label);
      b.type = 'button';
      b.addEventListener('click', () => { state.sort = state.sort[0] === key ? [key, -state.sort[1]] : [key, key === NS ? -1 : 1]; state.page = 0; update(); });
      th.append(b); th.dataset.key = key; tr.append(th);
    });
    $('[data-prev]').addEventListener('click', () => { state.page--; table(); });
    $('[data-next]').addEventListener('click', () => { state.page++; table(); });
    root.querySelector('[data-ready]').hidden = false;
    const asked = new URLSearchParams(location.search).get('q');
    if (asked) { state.q = asked; $('input').value = asked; }
    update();
  }

  function changeList(c, s) {
    const box = $('[data-changes]');
    if (!c || !c.changes.length) { box.replaceChildren(el('p', 'prose', T.noChanges.replace('{date}', when(s.watching_since)))); return; }
    const ul = el('ul', 'rows compact');
    for (const x of c.changes.slice(0, 60)) {
      const what = x.change.map((k) => (k.f === 'added' ? T.added : k.f === 'removed' ? T.removed : `${T.fields[k.f] || k.f}: ${k.a ?? '—'} → ${k.b ?? '—'}`)).join(' · ');
      const li = el('li'); li.append(el('span', 'id', '.' + x.name), el('span', null, what), el('span', 'r', x.date)); ul.append(li);
    }
    box.replaceChildren(ul, el('p', 'src', T.since.replace('{date}', when(c.watching_since || s.watching_since))));
  }

  function update() {
    const test = PRESETS[state.preset], q = state.q.trim().toLowerCase().replace(/^\./, '');
    view = rows.filter((r) => test(r) && (!q || r[NAME].includes(q) || (r[UNI] || '').toLowerCase().includes(q) || (r[MANAGER] || '').toLowerCase().includes(q)));
    const [key, dir] = state.sort;
    const val = (r) => (key === KIND ? T.kinds[r[KIND]] || '' : key === NAME ? shown(r) : r[key] ?? '');
    const exact = (r) => (q && (r[NAME] === q || (r[UNI] || '').toLowerCase() === q) ? 0 : 1); // the name asked for goes first
    view.sort((a, b) => { const x = val(a), y = val(b); return exact(a) - exact(b) || (typeof x === 'string' ? x.localeCompare(y, loc) : x - y) * dir || a[NAME].localeCompare(b[NAME]); });
    root.querySelectorAll('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.preset === state.preset));
    root.querySelectorAll('th').forEach((th) => { if (Number(th.dataset.key) === key) th.setAttribute('aria-sort', dir > 0 ? 'ascending' : 'descending'); else th.removeAttribute('aria-sort'); });
    $('[data-count]').textContent = `${int(view.length)} / ${int(rows.length)}`;
    $('[data-explain]').textContent = T.explain[state.preset] || '';
    table();
  }

  function table() {
    const pages = Math.max(1, Math.ceil(view.length / PAGE));
    state.page = Math.min(Math.max(0, state.page), pages - 1);
    const slice = view.slice(state.page * PAGE, (state.page + 1) * PAGE);
    $('tbody').replaceChildren(...slice.map((r) => {
      const tr = el('tr'), td = el('td');
      const a = el('a', 'strong', shown(r)); a.href = `https://www.iana.org/domains/root/db/${r[NAME]}.html`; a.rel = 'noopener';
      td.append(a);
      if (r[UNI]) td.append(el('span', 'sub mono', `.${r[NAME]} · ${r[WRITING] || r[SCRIPT]}`));
      if (r[NAME] === 'space') td.append(el('span', 'sub', T.ours));
      tr.append(td, el('td', null, T.kinds[r[KIND]] || r[KIND] || '—'), el('td', 'small', r[MANAGER] || '—'), el('td', 'n', int(r[NS])), el('td', r[SIGNED] ? null : 'muted', r[SIGNED] ? T.yes : T.no));
      return tr;
    }));
    if (!slice.length) { const tr = el('tr'), td = el('td', 'muted', T.none); td.colSpan = COLS.length; tr.append(td); $('tbody').append(tr); }
    $('[data-range]').textContent = view.length ? `${int(state.page * PAGE + 1)}–${int(Math.min(view.length, (state.page + 1) * PAGE))} / ${int(view.length)}` : '';
    $('[data-prev]').disabled = state.page === 0;
    $('[data-next]').disabled = state.page >= pages - 1;
  }
})();
