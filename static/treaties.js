// The space treaties: find a country in the table.
(() => {
  'use strict';
  const input = document.querySelector('[data-treaty-filter]');
  if (!input) return;
  const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const rows = [...document.querySelectorAll('table.treaties tbody tr')].map((tr) => [tr, fold(tr.dataset.name || '')]);
  input.addEventListener('input', () => { const q = fold(input.value.trim()); for (const [tr, name] of rows) tr.hidden = !!q && !name.includes(q); });
})();
