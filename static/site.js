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
