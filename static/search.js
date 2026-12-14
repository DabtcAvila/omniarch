// One search for everything Omniarch records. Answers come from /api/v1/search as you type.
(() => {
  'use strict';
  const form = document.querySelector('form[data-search]');
  const list = document.querySelector('[data-search-results]');
  const status = document.querySelector('[data-search-status]');
  if (!form || !list || !status) return;
  const es = document.documentElement.lang === 'es';
  const input = form.querySelector('input');
  const idle = status.textContent;
  const T = es
    ? { none: 'Nada coincide.', fail: 'La búsqueda no responde ahora. Intenta más tarde.', some: (n, t) => (t > n ? `${n} de ${t.toLocaleString('es-MX')} resultados` : `${t} ${t === 1 ? 'resultado' : 'resultados'}`), also: 'También llamado' }
    : { none: 'Nothing matches.', fail: 'Search is not answering now. Try later.', some: (n, t) => (t > n ? `${n} of ${t.toLocaleString('en-US')} results` : `${t} ${t === 1 ? 'result' : 'results'}`), also: 'Also called' };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  let timer = 0, asked = '';

  async function run(q) {
    q = q.trim();
    const url = new URL(location.href);
    if (q) url.searchParams.set('q', q); else url.searchParams.delete('q');
    history.replaceState(null, '', url.pathname + url.search + url.hash);
    if (!q) { asked = ''; list.replaceChildren(); status.textContent = idle; return; }
    asked = q;
    try {
      const res = await fetch(`/api/v1/search?q=${encodeURIComponent(q)}&lang=${es ? 'es' : 'en'}`, { headers: { accept: 'application/json' } });
      if (!res.ok) throw new Error(res.status);
      const d = await res.json();
      if (asked !== q) return; // a newer question is on its way
      status.textContent = d.total ? T.some(d.results.length, d.total) : T.none;
      list.replaceChildren(...d.results.map((r) => {
        const li = el('li'), mid = el('span'), a = el('a', 't', r.name);
        a.href = r.url;
        mid.append(a);
        if (r.matched) mid.append(el('span', 'd', `${T.also}: ${r.matched}`));
        li.append(el('span', 'id', r.id || ''), mid, el('span', 'r', r.kind));
        return li;
      }));
    } catch {
      if (asked === q) { status.textContent = T.fail; list.replaceChildren(); }
    }
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); run(input.value); });
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => run(input.value), 220); });
  const first = new URLSearchParams(location.search).get('q');
  if (first) { input.value = first; run(first); }
})();
