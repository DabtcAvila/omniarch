// Catalogue pages and data, made from the database on request.
import { site } from '../content/site.mjs';
import { esc, href, objId, layout, head, section, layerBadges, date } from './render.mjs';
import { SOURCE, CURATED, PC_LY, FIRST_NUMBER } from './catalog.mjs';
import { METHODS, FIELDS, method } from './words.mjs';

const MILKY_WAY = 'OMN-OBJ-00000003';
const EARTH_KM = 12756, AU_MKM = 149.6;
const T = (l, en, es) => (l === 'es' ? es : en);
const nf = (l, d) => new Intl.NumberFormat(l === 'es' ? 'es-MX' : 'en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

// Decimals worth showing: enough for two digits of the margin of error, or four digits of the value.
function decimals(v, e) {
  if (e > 0) return Math.min(8, Math.max(0, 1 - Math.floor(Math.log10(e))));
  const a = Math.abs(v);
  return a === 0 ? 0 : Math.min(8, Math.max(0, 3 - Math.floor(Math.log10(a))));
}
// { v, p, m, lim } → { value: "2.10", margin: "± 0.12" }
function shown(x, l, { scale = 1, shift = 0 } = {}) {
  const v = x.v * scale + shift, p = x.p == null ? null : x.p * scale, m = x.m == null ? null : x.m * scale;
  const d = decimals(v, Math.min(p ?? Infinity, m ?? Infinity) === Infinity ? 0 : Math.min(p ?? Infinity, m ?? Infinity));
  const f = p == null && m == null ? new Intl.NumberFormat(l === 'es' ? 'es-MX' : 'en-US', { maximumFractionDigits: d }) : nf(l, d);
  let margin = '';
  if (p != null && m != null) margin = f.format(p) === f.format(m) ? `± ${f.format(p)}` : `+${f.format(p)} / −${f.format(m)}`;
  else if (p != null || m != null) margin = `± ${f.format(p ?? m)}`;
  const prefix = x.lim === 1 ? T(l, 'at most ', 'máximo ') : x.lim === -1 ? T(l, 'at least ', 'mínimo ') : '';
  return { value: prefix + f.format(v).replace('-', '−'), margin };
}
const round = (v, l, sig = 3) => new Intl.NumberFormat(l === 'es' ? 'es-MX' : 'en-US', { maximumSignificantDigits: sig }).format(v);

function planetFacts(rec, l) {
  const v = rec.v, rows = [];
  const add = (key, unit, extra = {}) => { if (v[key]) rows.push({ key, x: v[key], unit, ...extra }); };
  add('radius', T(l, '× Earth', '× Tierra'), { sub: (x) => T(l, `about ${round(x.v * EARTH_KM, l)} km wide`, `unos ${round(x.v * EARTH_KM, l)} km de ancho`) });
  add('mass', T(l, '× Earth', '× Tierra'), { prefix: rec.massKind === 'least' ? T(l, 'at least ', 'al menos ') : '' });
  add('period', T(l, 'days', 'días'), { sub: (x) => (x.v >= 730 ? T(l, `about ${round(x.v / 365.25, l)} Earth years`, `unos ${round(x.v / 365.25, l)} años terrestres`) : '') });
  add('orbit', T(l, '× Sun–Earth distance', '× distancia Sol–Tierra'), { sub: (x) => T(l, `about ${round(x.v * AU_MKM, l)} million km`, `unos ${round(x.v * AU_MKM, l)} millones de km`) });
  add('light', T(l, '× Earth', '× Tierra'));
  add('temp', '°C', { conv: { shift: -273.15 }, sub: (x) => T(l, `published as ${round(x.v, l, 4)} K. Assumes no air.`, `publicado como ${round(x.v, l, 4)} K. Supone que no hay aire.`) });
  return rows;
}
function starFacts(rec, l) {
  const v = rec.v, rows = [];
  if (v.dist) rows.push({ key: 'dist', x: v.dist, unit: T(l, 'light-years', 'años luz'), conv: { scale: PC_LY }, sub: (x) => T(l, `published as ${shown(x, l).value} parsecs`, `publicado como ${shown(x, l).value} pársecs`) });
  if (v.temp) rows.push({ key: 'temp', label: T(l, 'Surface temperature', 'Temperatura de la superficie'), x: v.temp, unit: '°C', conv: { shift: -273.15 }, sub: (x) => T(l, `published as ${round(x.v, l, 4)} K`, `publicado como ${round(x.v, l, 4)} K`) });
  if (v.size) rows.push({ key: 'size', x: v.size, unit: T(l, '× Sun', '× Sol') });
  if (v.mass) rows.push({ key: 'mass', x: v.mass, unit: T(l, '× Sun', '× Sol') });
  return rows;
}

function factsTable(rows, rec, l) {
  const src = (x) => (x.calc ? `<a href="${SOURCE.calc}" rel="noopener">${T(l, 'NASA calculation', 'Cálculo de NASA')}</a>` : `<a href="${esc(rec.refs[x.r].url)}" rel="noopener">${esc(rec.refs[x.r].name)}</a>`);
  return `<div class="table-wrap"><table class="facts"><thead><tr><th>${T(l, 'Fact', 'Dato')}</th><th>${T(l, 'Value', 'Valor')}</th><th>${T(l, 'Source', 'Fuente')}</th></tr></thead><tbody>
${rows.map((r) => { const s = shown(r.x, l, r.conv); const sub = r.sub ? r.sub(r.x) : ''; return `<tr><td class="k">${esc(r.label || FIELDS[r.key][l])}</td><td class="v">${esc((r.prefix || '') + s.value)}${s.margin ? ` <small>${esc(s.margin)}</small>` : ''} <small>${esc(r.unit)}</small>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</td><td class="src">${src(r.x)}</td></tr>`; }).join('\n')}
</tbody></table></div>`;
}

// Earth and the planet, drawn to scale.
function sizePicture(rec, l) {
  const x = rec.v.radius;
  if (!x) return `<p class="note">${T(l, 'Its size is not known.', 'No se conoce su tamaño.')}</p>`;
  const R = x.v, big = Math.max(R, 1), unit = 84 / big, re = unit, rp = unit * R;
  const cy = 110, ex = 30 + Math.max(re, 14), px = ex + Math.max(re, 14) + 44 + rp;
  return `<figure class="figure compare"><svg viewBox="0 0 ${Math.ceil(px + rp + 30)} 220" role="img" aria-label="${esc(T(l, `Earth and ${rec.name}, to scale`, `La Tierra y ${rec.name}, a escala`))}">
<circle cx="${ex}" cy="${cy}" r="${re.toFixed(2)}" fill="#27508f"/><text x="${ex}" y="${cy + Math.max(re, 6) + 22}" text-anchor="middle">${T(l, 'EARTH', 'TIERRA')}</text>
<circle cx="${px.toFixed(1)}" cy="${cy}" r="${rp.toFixed(2)}" fill="${x.calc ? 'none' : '#c4ad72'}" stroke="#c4ad72" stroke-width="1.2"${x.calc ? ' stroke-dasharray="4 4"' : ''}/><text x="${px.toFixed(1)}" y="${Math.min(208, cy + rp + 22)}" text-anchor="middle">${esc(rec.name.toUpperCase())}</text>
</svg><figcaption>${x.calc ? T(l, 'Drawn to scale. The size is an estimate by NASA, not a measurement.', 'A escala. El tamaño es una estimación de NASA, no una medición.') : T(l, 'Drawn to scale, from the measured size.', 'A escala, con el tamaño medido.')} ${T(l, 'No photograph of this planet exists.', 'No existe fotografía de este planeta.')}</figcaption></figure>`;
}

function changeText(c, l) {
  const name = (FIELDS[c.f] || { en: c.f, es: c.f })[l];
  if (c.f === 'registered') return T(l, 'Number issued.', 'Número emitido.');
  if (c.f === 'status') return c.b === 'unlisted' ? T(l, 'NASA no longer lists it.', 'NASA ya no lo lista.') : T(l, 'NASA lists it again.', 'NASA lo lista de nuevo.');
  if (c.note) return T(l, `${name}: margin of error or source changed.`, `${name}: cambió el margen de error o la fuente.`);
  const val = (x) => (x == null ? '—' : typeof x === 'number' ? String(Number(x.toPrecision(6))) : String(x));
  return `${name}: ${val(c.a)} → ${val(c.b)}.`;
}
const historyList = (history, l) => `<ul class="rows compact">${history.map((h) => `<li><span class="id">v${h.version}</span><span>${JSON.parse(h.change).map((c) => esc(changeText(c, l))).join(' ')}</span><span class="r">${h.date}</span></li>`).join('')}</ul>`;

const notices = (o, rec, l) => [
  o.status === 'unlisted' ? T(l, `NASA no longer lists this object (since ${o.updated}). The record and its number are kept.`, `NASA ya no lista este objeto (desde ${o.updated}). El registro y su número se conservan.`) : '',
  rec.disputed ? T(l, 'NASA marks this planet as disputed: some studies question that it exists.', 'NASA marca este planeta como en disputa: algunos estudios dudan de que exista.') : '',
].filter(Boolean).map((t) => `<p class="note warn">${esc(t)}</p>`).join('');

const meta = (rows) => `<dl class="meta">${rows.filter(Boolean).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
const link = (l, n, name) => `<a href="${href(l, `/atlas/${objId(n)}/`)}">${esc(name)}</a>`;

export function planetPage(l, o, rec, star, history) {
  const id = objId(o.n);
  const starName = star ? star.name : rec.host;
  const facts = planetFacts(rec, l), measured = facts.filter((f) => !f.x.calc), estimated = facts.filter((f) => f.x.calc);
  const m = METHODS[rec.method];
  const lead = T(l, `A planet of the star ${starName}. Found in ${rec.year}.`, `Un planeta de la estrella ${starName}. Hallado en ${rec.year}.`);
  const info = meta([
    [T(l, 'Identifier', 'Identificador'), `<span class="id">${id}</span>`],
    [T(l, 'Kind', 'Tipo'), T(l, 'Planet outside the Solar System', 'Planeta fuera del Sistema Solar')],
    [T(l, 'Star', 'Estrella'), `${link(l, o.host_n, starName)} <span class="id">${objId(o.host_n)}</span>`],
    [T(l, 'Inside', 'Dentro de'), `<a href="${href(l, `/atlas/${MILKY_WAY}/`)}">${T(l, 'Milky Way', 'Vía Láctea')}</a>`],
    [T(l, 'Found', 'Hallado'), `${rec.pubdate.endsWith('-00') ? rec.year : rec.pubdate}${rec.facility ? ` · ${esc(rec.facility)}` : ''}${rec.disc != null ? ` · <a href="${esc(rec.refs[rec.disc].url)}" rel="noopener">${esc(rec.refs[rec.disc].name)}</a>` : ''}`],
    [T(l, 'How', 'Cómo'), `${esc(m ? m[l] : rec.method || '—')}${m ? ` <span class="muted small">(${esc(rec.method)})</span>` : ''}`],
    rec.twoStars ? [T(l, 'Orbit', 'Órbita'), T(l, 'Around two stars', 'Alrededor de dos estrellas')] : null,
    [T(l, 'Number issued', 'Número emitido'), `${date(o.registered, l)} · v${o.version}`],
    [T(l, 'Data', 'Datos'), `<a href="/api/v1/objects/${id}.json">JSON</a>`],
    [T(l, 'Fixed address', 'Dirección fija'), `<span class="mono small">omniarch.space/id/${id}</span>`],
  ]);
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [T(l, 'Other worlds', 'Otros mundos'), '/atlas/worlds/'], [id]], title: rec.name, lead, extra: layerBadges(['OBSERVED']) })
    + `<section class="section"><div class="wrap cols even"><div class="stack">${sizePicture(rec, l)}${notices(o, rec, l)}</div>${info}</div></section>`
    + (measured.length ? section(l, T(l, 'Measured', 'Medido'), T(l, 'Every number with its source', 'Cada número con su fuente'), factsTable(measured, rec, l), { alt: true }) : '')
    + (estimated.length ? section(l, T(l, 'Estimated', 'Estimado'), T(l, 'Calculated by NASA, not measured', 'Calculado por NASA, no medido'), factsTable(estimated, rec, l) + `<p class="note">${T(l, 'NASA derives these values from the measured ones. They can be wrong by a wide margin.', 'NASA deriva estos valores de los medidos. Pueden tener un error amplio.')}</p>`, { alt: !measured.length }) : '')
    + section(l, T(l, 'Record', 'Registro'), T(l, 'History of this record', 'Historial de este registro'), historyList(history, l) + `<p class="src">${T(l, 'Source', 'Fuente')}: <a href="${SOURCE.url}" rel="noopener">${esc(SOURCE.name)}</a></p>`);
  return layout({ l, path: `/atlas/${id}/`, title: `${rec.name} · ${id}`, desc: lead, body, current: 'atlas' });
}

export function starPage(l, o, rec, planets, history) {
  const id = objId(o.n);
  const lead = T(l, `A star with ${planets.length} known planet${planets.length === 1 ? '' : 's'}.`, `Una estrella con ${planets.length} planeta${planets.length === 1 ? '' : 's'} conocido${planets.length === 1 ? '' : 's'}.`);
  const facts = starFacts(rec, l);
  const info = meta([
    [T(l, 'Identifier', 'Identificador'), `<span class="id">${id}</span>`],
    [T(l, 'Kind', 'Tipo'), T(l, 'Star', 'Estrella')],
    [T(l, 'Inside', 'Dentro de'), `<a href="${href(l, `/atlas/${MILKY_WAY}/`)}">${T(l, 'Milky Way', 'Vía Láctea')}</a>`],
    rec.stars ? [T(l, 'Stars in the system', 'Estrellas en el sistema'), String(rec.stars)] : null,
    rec.ids ? [T(l, 'Other names', 'Otros nombres'), rec.ids.map(esc).join(' · ')] : null,
    [T(l, 'Number issued', 'Número emitido'), `${date(o.registered, l)} · v${o.version}`],
    [T(l, 'Data', 'Datos'), `<a href="/api/v1/objects/${id}.json">JSON</a>`],
    [T(l, 'Fixed address', 'Dirección fija'), `<span class="mono small">omniarch.space/id/${id}</span>`],
  ]);
  const list = `<ul class="rows">${planets.map((p) => `<li><span class="id">${objId(p.n)}</span><span><a class="t" href="${href(l, `/atlas/${objId(p.n)}/`)}">${esc(p.name)}</a><span class="d">${esc(method(p.method, l))}</span></span><span class="r">${p.radius ? `${round(p.radius, l)} ${T(l, '× Earth', '× Tierra')}${p.radius_calc ? ` (${T(l, 'estimate', 'estimado')})` : ''} · ` : ''}${p.disc_year}</span></li>`).join('')}</ul>`;
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [T(l, 'Other worlds', 'Otros mundos'), '/atlas/worlds/'], [id]], title: rec.name, lead, extra: layerBadges(['OBSERVED']) })
    + `<section class="section"><div class="wrap cols even"><div class="stack">${notices(o, rec, l)}${facts.length ? factsTable(facts, rec, l) : `<p class="note">${T(l, 'No measured facts with a source yet.', 'Aún sin datos medidos con fuente.')}</p>`}</div>${info}</div></section>`
    + section(l, T(l, 'Planets', 'Planetas'), T(l, 'Its known planets', 'Sus planetas conocidos'), list, { alt: true })
    + section(l, T(l, 'Record', 'Registro'), T(l, 'History of this record', 'Historial de este registro'), historyList(history, l) + `<p class="src">${T(l, 'Source', 'Fuente')}: <a href="${SOURCE.url}" rel="noopener">${esc(SOURCE.name)}</a></p>`);
  return layout({ l, path: `/atlas/${id}/`, title: `${rec.name} · ${id}`, desc: lead, body, current: 'atlas' });
}

// The same record as data.
export function objectJson(o, rec, related, history) {
  const id = objId(o.n);
  const fact = (key, x, unit) => ({ key, label: FIELDS[key], value: x.v, plus: x.p ?? null, minus: x.m ?? null, limit: x.lim === 1 ? 'at most' : x.lim === -1 ? 'at least' : null, unit, estimate: !!x.calc, source: x.calc ? { name: 'NASA Exoplanet Archive, calculated value', url: SOURCE.calc } : rec.refs[x.r] });
  const UNITS = o.kind === 'planet'
    ? { radius: 'Earth radii', mass: 'Earth masses', period: 'days', orbit: 'au', light: 'Earth = 1', temp: 'K' }
    : { dist: 'parsecs', temp: 'K', size: 'Sun radii', mass: 'Sun masses' };
  const base = {
    id, class: 'OBJ', kind: o.kind, name: rec.name, knowledge: ['OBSERVED'], status: o.status, inside: MILKY_WAY,
    registered: o.registered, updated: o.updated, version: o.version,
    facts: Object.entries(rec.v).filter(([k]) => UNITS[k]).map(([k, x]) => fact(k, x, UNITS[k])),
    history: history.map((h) => ({ version: h.version, date: h.date, change: JSON.parse(h.change) })),
    source: SOURCE, url: `${site.url}/atlas/${id}/`, fixed_address: `${site.url}/id/${id}/`,
  };
  if (o.kind === 'planet') {
    return { ...base, star: { id: objId(o.host_n), name: related ? related.name : rec.host }, found: { year: rec.year, published: rec.pubdate.endsWith('-00') ? null : rec.pubdate, by: rec.facility, method: rec.method, reference: rec.disc != null ? rec.refs[rec.disc] : null }, mass_is_minimum: rec.massKind === 'least', disputed: !!rec.disputed, orbits_two_stars: !!rec.twoStars };
  }
  return { ...base, other_names: rec.ids || [], stars_in_system: rec.stars || 1, planets: related.map((p) => ({ id: objId(p.n), name: p.name })) };
}

export { FIRST_NUMBER, CURATED };
