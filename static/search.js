// One search for everything Omniarch records. Answers come from /api/v1/search as you type.
// When no object of Omniarch has that exact name, SIMBAD (through Omniarch's relay) says what it is.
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
    ? { none: 'Nada coincide.', fail: 'La búsqueda no responde ahora. Intenta más tarde.', some: (n, t) => (t > n ? `${n} de ${t.toLocaleString('es-MX')} resultados` : `${t} ${t === 1 ? 'resultado' : 'resultados'}`), also: 'También llamado',
        simbad: 'En SIMBAD', notHere: 'Omniarch aún no lo tiene en su Atlas. Esto dice SIMBAD, la base de datos de objetos astronómicos de Estrasburgo:', open: 'Ver en SIMBAD', mag: 'Brillo', ly: 'años luz', size: 'Tamaño aparente', arcmin: 'minutos de arco', calc: 'distancia: cálculo de Omniarch con su paralaje',
        types: { '*': 'Estrella', RedSG: 'Supergigante roja', BlueSG: 'Supergigante azul', YellowSG: 'Supergigante amarilla', 'RGB*': 'Gigante roja', WhiteDwarf: 'Enana blanca', BrownD: 'Enana marrón', 'BrownD*': 'Enana marrón', 'Low-Mass*': 'Estrella de poca masa', 'Variable*': 'Estrella variable', EclBin: 'Binaria eclipsante', '**': 'Estrella doble', Cepheid: 'Cefeida', Pulsar: 'Púlsar', 'Neutron*': 'Estrella de neutrones', BlackHole: 'Agujero negro', XrayBin: 'Binaria de rayos X', Planet: 'Planeta', Galaxy: 'Galaxia', Seyfert: 'Galaxia Seyfert', Seyfert1: 'Galaxia Seyfert 1', Seyfert2: 'Galaxia Seyfert 2', QSO: 'Cuásar', Blazar: 'Blázar', BLLac: 'Blázar BL Lac', AGN: 'Núcleo galáctico activo', ClG: 'Cúmulo de galaxias', GroupG: 'Grupo de galaxias', PairG: 'Par de galaxias', InteractingG: 'Galaxias en interacción', StarburstG: 'Galaxia con brote de estrellas', RadioG: 'Radiogalaxia', GlobCluster: 'Cúmulo globular', OpenCluster: 'Cúmulo abierto', 'Cluster*': 'Cúmulo de estrellas', PlanetaryNeb: 'Nebulosa planetaria', SNRemnant: 'Remanente de supernova', HIIReg: 'Región de hidrógeno ionizado', DarkNeb: 'Nebulosa oscura', MolCld: 'Nube molecular', ReflectionNeb: 'Nebulosa de reflexión', SN: 'Supernova', 'YSO': 'Estrella en formación' } }
    : { none: 'Nothing matches.', fail: 'Search is not answering now. Try later.', some: (n, t) => (t > n ? `${n} of ${t.toLocaleString('en-US')} results` : `${t} ${t === 1 ? 'result' : 'results'}`), also: 'Also called',
        simbad: 'In SIMBAD', notHere: 'Omniarch does not hold it in its Atlas yet. This is what SIMBAD, the Strasbourg database of astronomical objects, says:', open: 'See in SIMBAD', mag: 'Brightness', ly: 'light-years', size: 'Apparent size', arcmin: 'arcminutes', calc: 'distance: Omniarch\'s calculation from its parallax', types: {} };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  let timer = 0, asked = '';

  async function run(q) {
    q = q.trim();
    const url = new URL(location.href);
    if (q) url.searchParams.set('q', q); else url.searchParams.delete('q');
    history.replaceState(null, '', url.pathname + url.search + url.hash);
    if (card) { card.remove(); card = null; }
    if (!q) { asked = ''; list.replaceChildren(); status.textContent = idle; return; }
    asked = q;
    try {
      const res = await fetch(`/api/v1/search?q=${encodeURIComponent(q)}&lang=${es ? 'es' : 'en'}`, { headers: { accept: 'application/json' } });
      if (!res.ok) throw new Error(res.status);
      const d = await res.json();
      if (asked !== q) return; // a newer question is on its way
      status.textContent = d.total ? T.some(d.results.length, d.total) : T.none;
      // No object of Omniarch carries this exact name: ask SIMBAD what it is.
      if (!d.results.some((r) => r.exact) && q.length >= 2) simbad(q);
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

  // The SIMBAD card: shown under the results, only for the question still on screen.
  let card = null;
  async function simbad(q) {
    try {
      const res = await fetch(`/api/v1/live/simbad?q=${encodeURIComponent(q)}`, { headers: { accept: 'application/json' } });
      if (!res.ok) return;
      const s = await res.json();
      if (asked !== q || !s.found) return;
      card = card || el('div', 'card plain simbad');
      const facts = [s.v_mag != null ? `${T.mag} ${String(s.v_mag).replace('-', '−')}` : null, s.distance_ly ? `${s.distance_ly.toLocaleString(es ? 'es-MX' : 'en-US')} ${T.ly} (${T.calc})` : null, s.size_arcmin ? `${T.size}: ${s.size_arcmin.map((x) => Number(x.toPrecision(2))).join(' × ')} ${T.arcmin}` : null, s.spectral_type].filter(Boolean);
      const a = el('a', null, T.open); a.href = s.url; a.rel = 'noopener';
      card.replaceChildren(el('p', 'eyebrow', T.simbad), el('p', 'small muted', T.notHere), el('p', 'strong', `${s.name} · ${T.types[s.code] || s.type}`), ...(facts.length ? [el('p', 'small', facts.join(' · '))] : []), a);
      list.after(card);
    } catch { /* SIMBAD is extra: without it, the search still works */ }
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); run(input.value); });
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => run(input.value), 220); });
  const first = new URLSearchParams(location.search).get('q');
  if (first) { input.value = first; run(first); }
})();
