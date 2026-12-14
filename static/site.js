// Filters lists and tables in place. The page works without it.
document.querySelectorAll('[data-filter]').forEach((box) => {
  const rows = [...document.querySelectorAll(box.dataset.filter)];
  const q = box.querySelector('input');
  const sel = box.querySelector('select');
  const count = box.querySelector('[data-count]');
  const run = () => {
    const s = (q ? q.value : '').trim().toLowerCase();
    const t = sel ? sel.value : '';
    let n = 0;
    rows.forEach((r) => {
      const ok = (!s || r.dataset.s.includes(s)) && (!t || r.dataset.t.split(' ').includes(t));
      r.hidden = !ok;
      if (ok) n++;
    });
    if (count) count.textContent = n;
  };
  if (q) q.addEventListener('input', run);
  if (sel) sel.addEventListener('change', run);
  box.hidden = false;
  run();
});

// Catalogue of other worlds: live totals, planets of a star, recent discoveries.
(() => {
  const es = document.documentElement.lang === 'es', base = es ? '/es' : '';
  const nf = new Intl.NumberFormat(es ? 'es-MX' : 'en-US');
  const get = (u) => fetch(u, { headers: { accept: 'application/json' } }).then((r) => (r.ok ? r.json() : Promise.reject(r.status)));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const row = (id, name, sub, right) => {
    const li = el('li'), mid = el('span'), a = el('a', 't', name);
    a.href = `${base}/atlas/${id}/`;
    mid.append(a);
    if (sub) mid.append(el('span', 'd', sub));
    li.append(el('span', 'id', id), mid, el('span', 'r', right));
    return li;
  };
  const stats = document.querySelectorAll('[data-stat]');
  if (stats.length) get('/api/v1/worlds/stats').then((d) => stats.forEach((e) => { const v = d[e.dataset.stat]; if (typeof v === 'number') e.textContent = nf.format(v); })).catch(() => {});
  document.querySelectorAll('[data-planets-of]').forEach((ul) => {
    get('/api/v1/worlds/star/' + ul.dataset.planetsOf).then((d) => ul.replaceChildren(...d.planets.map((p) => row(p.id, p.name, '', p.found)))).catch(() => ul.replaceChildren());
  });
  document.querySelectorAll('[data-recent]').forEach((ul) => {
    get('/api/v1/worlds/recent').then((d) => ul.replaceChildren(...d.planets.slice(0, Number(ul.dataset.recent)).map((p) => {
      const far = p.distance_ly == null ? '' : ` · ${nf.format(Math.round(p.distance_ly))} ${es ? 'años luz' : 'light-years'}`;
      return row(p.id, p.name, `${es ? 'Estrella' : 'Star'}: ${p.star || '—'}${far}`, p.found);
    }))).catch(() => ul.replaceChildren());
  });
})();
