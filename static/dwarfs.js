// Dwarf planets: link each name to its page, once the numbers Omniarch issued are known.
(() => {
  'use strict';
  const box = document.querySelector('[data-dwarfs]');
  if (!box) return;
  const base = document.documentElement.lang === 'es' ? '/es' : '';
  fetch('/api/v1/dwarfs/index.json', { headers: { accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (!d) return;
      const byMpn = new Map(d.rows.map(([n, mpn]) => [mpn, n]));
      box.querySelectorAll('[data-mpn]').forEach((a) => {
        const n = byMpn.get(Number(a.dataset.mpn));
        if (n) a.href = `${base}/atlas/OMN-OBJ-${String(n).padStart(8, '0')}/`;
      });
    })
    .catch(() => {});
})();
