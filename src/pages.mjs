// Catalogue pages and data, made from the database on request.
import { site } from '../content/site.mjs';
import { esc, tr, href, objId, layout, head, section, layerBadges, date } from './render.mjs';
import { SOURCE, CURATED, PC_LY, FIRST_NUMBER } from './catalog.mjs';
import { METHODS, FIELDS, method, nearKind, NEAR_KINDS, NEAR_SOURCE, colourOf, citation, refUrl } from './words.mjs';
import { KPC_LY, GALAXY_SOURCE, suns, galaxyName } from './galaxies.mjs';
import { BH_PATH, BH_SOURCES, EDGE_KM_PER_SUN, COSMOLOGY, travelYears, bhName, bhMethod, middle, distLy } from './blackholes.mjs';
import { MISSIONS_PATH, DSN_SOURCE, HORIZONS_SOURCE } from './missions.mjs';
import { MOONS_PATH, PLANETS, MOON_GM, planetName } from './moons.mjs';
import { ASTEROIDS_PATH, LD_KM, asteroidName, asteroidAlso, sizeFromH } from './asteroids.mjs';
import { BRIGHT_PATH, starName, starAlso, constellation, lightYears as plxLy } from './bright.mjs';
import { COMETS_PATH, nextReturn } from './comets.mjs';
import { MESSIER_PATH, messierKind, messierName, messierAlso, distanceDigits } from './messier.mjs';
import { CONS } from './bright.mjs';
import { DWARFS_PATH, dwarfName, dwarfAlso, moonKg, digitsOf } from './dwarfs.mjs';
import { NGC_PATH, NGC_LICENCE, ngcType, commonEs, CF4_WORDS, methodWords } from './ngc.mjs';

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

function factsTable(rows, rec, l, first = []) {
  const src = (x) => (x.calc ? `<a href="${SOURCE.calc}" rel="noopener">${T(l, 'NASA calculation', 'Cálculo de NASA')}</a>` : `<a href="${esc(rec.refs[x.r].url)}" rel="noopener">${esc(rec.refs[x.r].name)}</a>`);
  return `<div class="table-wrap"><table class="facts"><thead><tr><th>${T(l, 'Fact', 'Dato')}</th><th>${T(l, 'Value', 'Valor')}</th><th>${T(l, 'Source', 'Fuente')}</th></tr></thead><tbody>
${first.join('\n')}${first.length && rows.length ? '\n' : ''}${rows.map((r) => { const s = shown(r.x, l, r.conv); const sub = r.sub ? r.sub(r.x) : ''; return `<tr><td class="k">${esc(r.label || FIELDS[r.key][l])}</td><td class="v">${esc((r.prefix || '') + s.value)}${s.margin ? ` <small>${esc(s.margin)}</small>` : ''} <small>${esc(r.unit)}</small>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</td><td class="src">${src(r.x)}</td></tr>`; }).join('\n')}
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

const SC_FIELDS = { cospar: ['Launch code', 'Código de lanzamiento'], naif: ['Number at JPL', 'Número en JPL'], dsn: ['Code in NASA\'s network', 'Código en la red de NASA'], dsn_name: ['Name in NASA\'s network', 'Nombre en la red de NASA'], horizons_name: ['Name at JPL', 'Nombre en JPL'] };
const BH_FIELDS = { companion: ['Companion star (Suns)', 'Estrella compañera (Soles)'], period: ['One orbit', 'Una vuelta'], inside: ['Inside', 'Dentro de'], method: ['Measured by', 'Medida por'] };
function changeText(c, l) {
  const name = (FIELDS[c.f] || { en: c.f, es: c.f })[l];
  if (c.f === 'registered') return T(l, 'Number issued.', 'Número emitido.');
  if (['messier', 'ngc', 'dwarf'].includes(c.f) && Array.isArray(c.k)) {
    const W = { distance: ['distance', 'distancia'], cf4: ['distance', 'distancia'], size: ['size', 'tamaño'], size_arcmin: ['size', 'tamaño'], v: ['brightness', 'brillo'], b: ['brightness', 'brillo'], mass: ['mass', 'masa'], rotation_hours: ['rotation', 'rotación'], orbit: ['orbit', 'órbita'], moons: ['moons', 'lunas'], discovery: ['discovery', 'descubrimiento'], ra: ['position', 'posición'], dec: ['position', 'posición'], con: ['constellation', 'constelación'], hubble: ['shape class', 'clase de forma'], rv: ['speed', 'velocidad'] };
    const what = [...new Set(c.k.map((k) => (W[k] || ['other data', 'otros datos'])[l === 'es' ? 1 : 0]))];
    return T(l, `Updated from the source: ${what.join(', ')}.`, `Actualizado desde la fuente: ${what.join(', ')}.`);
  }
  if (c.f === 'neighbour') return c.b === 'listed' ? T(l, 'Added to the list of nearby stars.', 'Añadida a la lista de estrellas vecinas.') : c.b === 'unlisted' ? T(l, 'The source of nearby stars no longer lists it.', 'La fuente de estrellas vecinas ya no la lista.') : T(l, 'Nearby-star data updated.', 'Datos de estrella vecina actualizados.');
  if (c.f === 'comet') return c.b === 'unlisted' ? T(l, 'JPL\'s list no longer lists it.', 'La lista de JPL ya no lo incluye.') : T(l, 'Comet data updated by JPL.', 'JPL actualizó los datos del cometa.');
  if (c.f === 'bright') return T(l, 'Added to the list of stars seen with the naked eye.', 'Añadida a la lista de estrellas que se ven a simple vista.');
  if (c.f === 'asteroid') return c.b === 'unlisted' ? T(l, 'NASA\'s list no longer lists it.', 'La lista de NASA ya no lo incluye.') : T(l, 'Asteroid data updated by JPL.', 'JPL actualizó los datos del asteroide.');
  if (c.f === 'moon') return c.b === 'unlisted' ? T(l, 'The list of moons no longer lists it.', 'La lista de lunas ya no la incluye.') : T(l, 'Moon data updated.', 'Datos de la luna actualizados.');
  if (c.f === 'orbit') return T(l, 'Orbit updated by JPL.', 'JPL actualizó su órbita.');
  if (c.f === 'body') return T(l, 'Size or mass updated by JPL.', 'JPL actualizó su tamaño o masa.');
  if (c.f === 'spacecraft') return c.b === 'unlisted' ? T(l, 'The list of missions no longer lists it.', 'La lista de misiones ya no la incluye.') : T(l, 'Spacecraft data updated.', 'Datos de la nave actualizados.');
  if (SC_FIELDS[c.f]) return `${SC_FIELDS[c.f][l === 'es' ? 1 : 0]}: ${c.a ?? '—'} → ${c.b ?? '—'}.`;
  if (c.f === 'blackhole') return c.b === 'unlisted' ? T(l, 'The list of black holes no longer lists it.', 'La lista de agujeros negros ya no lo incluye.') : T(l, 'Black hole data updated.', 'Datos del agujero negro actualizados.');
  if (BH_FIELDS[c.f]) { const g = BH_FIELDS[c.f][l === 'es' ? 1 : 0]; return c.note ? T(l, `${g}: margin of error or source changed.`, `${g}: cambió el margen de error o la fuente.`) : `${g}: ${c.a ?? '—'} → ${c.b ?? '—'}.`; }
  if (c.f === 'galaxy') return c.b === 'unlisted' ? T(l, 'The list of nearby galaxies no longer lists it.', 'La lista de galaxias cercanas ya no la incluye.') : T(l, 'Galaxy data updated.', 'Datos de la galaxia actualizados.');
  if (GAL_FIELDS[c.f]) { const g = GAL_FIELDS[c.f][l === 'es' ? 1 : 0]; return c.note ? T(l, `${g}: margin of error or source changed.`, `${g}: cambió el margen de error o la fuente.`) : `${g}: ${c.a ?? '—'} → ${c.b ?? '—'}.`; }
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

// A nearby star: distance and class from the list of nearby stars, each with its source. Rows for factsTable.
function nearRows(near, l) {
  const src = (bib) => `<a href="${esc(refUrl(bib))}" rel="noopener">${esc(citation(bib))}</a>`;
  const rows = [], d = near.dist;
  {
    const s = shown({ v: d.pc, p: d.p, m: d.m }, l, { scale: PC_LY });
    const plx = `${d.plx}${d.plx_err ? ` ± ${d.plx_err}` : ''}`;
    const sub = T(l, `published as a parallax of ${plx} thousandths of an arcsecond`, `publicado como paralaje de ${plx} milésimas de segundo de arco`) + (d.from ? T(l, `, taken from its companion ${d.from}`, `, tomado de su compañera ${d.from}`) : '');
    rows.push([FIELDS.dist[l], `${esc(s.value)}${s.margin ? ` <small>${esc(s.margin)}</small>` : ''} <small>${T(l, 'light-years', 'años luz')}</small><span class="sub">${esc(sub)}</span>`, src(d.ref)]);
  }
  if (near.sp) rows.push([T(l, 'Spectral class', 'Clase espectral'), `${esc(near.sp.v)}${colourOf(near.sp.v, l) ? `<span class="sub">${esc(colourOf(near.sp.v, l))}</span>` : ''}`, src(near.sp.ref)]);
  return rows.map(([k, v, s]) => `<tr><td class="k">${esc(k)}</td><td class="v">${v}</td><td class="src">${s}</td></tr>`);
}
const lightYears = (near, l) => round(near.dist.pc * PC_LY, l);

export function starPage(l, o, rec, planets, history, near = null, bright = null) {
  const id = objId(o.n);
  const title = bright && bright.iau ? bright.iau.name : rec.name;
  const some = planets.length > 0;
  const kind = near ? nearKind(near.type, l) : T(l, 'Star', 'Estrella');
  const away = near ? T(l, `${lightYears(near, l)} light-years from the Sun`, `a ${lightYears(near, l)} años luz del Sol`) : '';
  const lead = some || !near
    ? T(l, `A star with ${planets.length} known planet${planets.length === 1 ? '' : 's'}`, `Una estrella con ${planets.length} planeta${planets.length === 1 ? '' : 's'} conocido${planets.length === 1 ? '' : 's'}`) + (near ? `, ${away}.` : '.')
    : `${kind}, ${away}.`;
  // One distance per page: for a nearby star, the one from the list of nearby stars (the same as on the map).
  const facts = starFacts(rec, l).filter((f) => !(near && f.key === 'dist'));
  const names = [...new Set([...(bright ? [rec.name, ...starAlso(bright)] : []), ...(near ? near.also || [] : []), ...(rec.ids || [])])].filter((x) => x !== title);
  const kindNote = near && NEAR_KINDS[near.type.replace('?', '')].note;
  const info = meta([
    [T(l, 'Identifier', 'Identificador'), `<span class="id">${id}</span>`],
    [T(l, 'Kind', 'Tipo'), esc(kind) + (kindNote ? ` <span class="muted small">${esc(kindNote[l])}</span>` : '')],
    [T(l, 'Inside', 'Dentro de'), `<a href="${href(l, `/atlas/${MILKY_WAY}/`)}">${T(l, 'Milky Way', 'Vía Láctea')}</a>`],
    bright ? [T(l, 'Seen with the naked eye', 'Se ve a simple vista'), `${T(l, `Brightness ${bright.v}`, `Brillo ${bright.v}`)}${constellation(bright, l) ? ` · ${esc(constellation(bright, l))}` : ''} · <a href="${href(l, BRIGHT_PATH)}">${T(l, 'Naked-eye stars', 'Estrellas a simple vista')}</a>`] : null,
    near && near.companions.length ? [T(l, 'Same system', 'Mismo sistema'), near.companions.map((c) => link(l, c.n, c.name)).join(' · ')] : null,
    near ? [T(l, 'List', 'Lista'), `<a href="${href(l, '/atlas/neighbours/')}">${T(l, 'Nearby stars', 'Estrellas vecinas')}</a>`] : null,
    rec.stars ? [T(l, 'Stars in the system', 'Estrellas en el sistema'), String(rec.stars)] : null,
    names.length ? [T(l, 'Other names', 'Otros nombres'), names.map(esc).join(' · ')] : null,
    [T(l, 'Number issued', 'Número emitido'), `${date(o.registered, l)} · v${o.version}`],
    [T(l, 'Data', 'Datos'), `<a href="/api/v1/objects/${id}.json">JSON</a>`],
    [T(l, 'Fixed address', 'Dirección fija'), `<span class="mono small">omniarch.space/id/${id}</span>`],
  ]);
  const list = `<ul class="rows">${planets.map((p) => `<li><span class="id">${objId(p.n)}</span><span><a class="t" href="${href(l, `/atlas/${objId(p.n)}/`)}">${esc(p.name)}</a><span class="d">${esc(method(p.method, l))}</span></span><span class="r">${p.radius ? `${round(p.radius, l)} ${T(l, '× Earth', '× Tierra')}${p.radius_calc ? ` (${T(l, 'estimate', 'estimado')})` : ''} · ` : ''}${p.disc_year}</span></li>`).join('')}</ul>`;
  const list_ = !some && near ? [T(l, 'Nearby stars', 'Estrellas vecinas'), '/atlas/neighbours/'] : [T(l, 'Other worlds', 'Otros mundos'), '/atlas/worlds/'];
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], list_, [id]], title, lead, extra: layerBadges(['OBSERVED']) })
    + `<section class="section"><div class="wrap cols even"><div class="stack">${notices(o, rec, l)}${facts.length || near ? factsTable(facts, rec, l, near ? nearRows(near, l) : []) : `<p class="note">${T(l, 'No measured facts with a source yet.', 'Aún sin datos medidos con fuente.')}</p>`}</div>${info}</div></section>`
    + section(l, T(l, 'Planets', 'Planetas'), some ? T(l, 'Its known planets', 'Sus planetas conocidos') : T(l, 'None known', 'Ninguno conocido'), some ? list : `<p class="prose">${T(l, 'The catalogue of other worlds lists no planet around it.', 'El catálogo de otros mundos no lista ningún planeta a su alrededor.')}</p>`, { alt: true })
    + section(l, T(l, 'Record', 'Registro'), T(l, 'History of this record', 'Historial de este registro'), historyList(history, l) + `<p class="src">${T(l, 'Source', 'Fuente')}: ${[some || o.origin !== 'near' ? `<a href="${SOURCE.url}" rel="noopener">${esc(SOURCE.name)}</a>` : '', near ? `<a href="${NEAR_SOURCE.url}" rel="noopener">${esc(NEAR_SOURCE.name)}</a>` : ''].filter(Boolean).join(' · ')}</p>`);
  return layout({ l, path: `/atlas/${id}/`, title: `${title} · ${id}`, desc: lead, body, current: 'atlas' });
}

// The same record as data.
export function objectJson(o, rec, related, history, near = null) {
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
  const star = { ...base, other_names: [...new Set([...(near ? near.also || [] : []), ...(rec.ids || [])])], stars_in_system: rec.stars || 1, planets: related.map((p) => ({ id: objId(p.n), name: p.name })) };
  if (!near) return star;
  const d = near.dist;
  return { ...star, source: o.origin === 'near' ? NEAR_SOURCE : SOURCE, neighbourhood: {
    kind: nearKind(near.type, 'en'), system: near.system, same_system: near.companions.map((c) => ({ id: objId(c.n), name: c.name })),
    distance: { value: Number((d.pc * PC_LY).toPrecision(7)), plus: d.p == null ? null : Number((d.p * PC_LY).toPrecision(4)), minus: d.m == null ? null : Number((d.m * PC_LY).toPrecision(4)), unit: 'light-years', parallax_mas: d.plx, parallax_error_mas: d.plx_err ?? null, taken_from_companion: d.from || null, source: { name: citation(d.ref), url: refUrl(d.ref) } },
    spectral_class: near.sp ? { value: near.sp.v, source: { name: citation(near.sp.ref), url: refUrl(near.sp.ref) } } : null,
    position_ly: { x: near.pos[0], y: near.pos[1], z: near.pos[2], frame: 'x: toward the centre of the galaxy. y: the way the Sun travels around it. z: up from the plane of the galaxy. Sun at 0, 0, 0.' },
    source: NEAR_SOURCE,
  } };
}

// ---------- nearby galaxies ----------
const GAL_FIELDS = { dist: ['Distance (kiloparsecs)', 'Distancia (kilopársecs)'], mv: ['Absolute magnitude', 'Magnitud absoluta'], rh: ['Half-light radius (parsecs)', 'Radio de media luz (pársecs)'], vel: ['Speed (km/s)', 'Velocidad (km/s)'], host: ['Bound to', 'Ligada a'] };
export const GALAXY_GROUPS = {
  mw: { en: 'The Milky Way and the galaxies bound to it', es: 'La Vía Láctea y las galaxias ligadas a ella' },
  m31: { en: 'Andromeda and the galaxies bound to it', es: 'Andrómeda y las galaxias ligadas a ella' },
  other: { en: 'Bound to neither: on its own or in another small group', es: 'Ligada a ninguna de las dos: sola o en otro grupo pequeño' },
};
const galSrc = (x) => `<a href="${esc(refUrl(x.bib))}" rel="noopener">${esc(`${x.by ? x.by + ', ' : ''}${citation(x.bib)}`)}</a>`;
const galKind = (g, l) => (g.kind === 'galaxy' ? T(l, 'Galaxy', 'Galaxia') : T(l, 'Dwarf galaxy', 'Galaxia enana'));
const lyOf = (g, l) => round(g.dist.v * KPC_LY, l);

function galaxyRows(g, l) {
  const rows = [];
  const cell = (s, unit, sub) => `${esc(s.value)}${s.margin ? ` <small>${esc(s.margin)}</small>` : ''} <small>${esc(unit)}</small>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}`;
  const d = g.dist;
  rows.push([g.key === 'mw' ? T(l, 'Distance to its centre', 'Distancia a su centro') : T(l, 'Distance from the Sun', 'Distancia al Sol'), cell(shown(d, l, { scale: KPC_LY }), T(l, 'light-years', 'años luz'), T(l, `published as ${shown(d, l).value} kiloparsecs`, `publicado como ${shown(d, l).value} kilopársecs`)), galSrc(d)]);
  if (g.mv) {
    const L = suns(g.mv.v), mag = shown(g.mv, l);
    rows.push([T(l, 'Brightness', 'Brillo'), `${esc(round(L, l, 2))} <small>${T(l, 'Suns', 'Soles')}</small><span class="sub">${esc(T(l, `Visible light. From its absolute magnitude, ${mag.value}${mag.margin ? ' ' + mag.margin : ''}; calculated by Omniarch (the Sun: 4.83).`, `Luz visible. De su magnitud absoluta, ${mag.value}${mag.margin ? ' ' + mag.margin : ''}; cálculo de Omniarch (el Sol: 4.83).`))}</span>`, galSrc(g.mv)]);
  }
  if (g.rh) rows.push([T(l, 'Size', 'Tamaño'), cell(shown(g.rh, l, { scale: 2 * PC_LY }), T(l, 'light-years across', 'años luz de lado a lado'), T(l, `The part that gives half of its light. Published as a radius of ${shown(g.rh, l).value} parsecs.`, `La parte que da la mitad de su luz. Publicado como radio de ${shown(g.rh, l).value} pársecs.`)), galSrc(g.rh)]);
  if (g.vel) {
    const away = g.vel.v >= 0, s = shown({ ...g.vel, v: Math.abs(g.vel.v) }, l);
    rows.push([away ? T(l, 'Moving away from the Sun', 'Se aleja del Sol') : T(l, 'Coming closer to the Sun', 'Se acerca al Sol'), cell(s, 'km/s', T(l, 'Along the line of sight.', 'En la línea de visión.')), galSrc(g.vel)]);
  }
  return rows.map(([k, v, s]) => `<tr><td class="k">${esc(k)}</td><td class="v">${v}</td><td class="src">${s}</td></tr>`);
}

// g: the record from the list (null if the list no longer holds it). ctx: { host, satellites, group }.
export function galaxyPage(l, o, g, ctx, history) {
  const id = objId(o.n), name = g ? g.name : o.name;
  const lead = g ? `${galKind(g, l)}, ${T(l, `${lyOf(g, l)} light-years from the Sun.`, `a ${lyOf(g, l)} años luz del Sol.`)}${ctx.host ? T(l, ` It is bound to ${galaxyName(ctx.host.n, ctx.host.name, l, true)}.`, ` Está ligada a ${galaxyName(ctx.host.n, ctx.host.name, l, true)}.`) : ''}` : T(l, 'A galaxy.', 'Una galaxia.');
  const hostCell = ctx.host ? (ctx.host.n ? link(l, ctx.host.n, galaxyName(ctx.host.n, ctx.host.name, l)) : esc(ctx.host.name)) : null;
  const info = meta([
    [T(l, 'Identifier', 'Identificador'), `<span class="id">${id}</span>`],
    g ? [T(l, 'Kind', 'Tipo'), esc(galKind(g, l))] : null,
    hostCell ? [T(l, 'Bound to', 'Ligada a'), hostCell] : null,
    ctx.group ? [T(l, 'Family', 'Familia'), esc(GALAXY_GROUPS[ctx.group][l])] : null,
    ctx.satellites.length ? [T(l, 'Galaxies bound to it', 'Galaxias ligadas a ella'), ctx.satellites.map((x) => link(l, x.n, x.name)).join(' · ')] : null,
    [T(l, 'List', 'Lista'), `<a href="${href(l, '/atlas/galaxies/')}">${T(l, 'Nearby galaxies', 'Galaxias cercanas')}</a>`],
    g && g.also ? [T(l, 'Other names', 'Otros nombres'), g.also.map(esc).join(' · ')] : null,
    [T(l, 'Number issued', 'Número emitido'), `${date(o.registered, l)} · v${o.version}`],
    [T(l, 'Data', 'Datos'), `<a href="/api/v1/objects/${id}.json">JSON</a>`],
    [T(l, 'Fixed address', 'Dirección fija'), `<span class="mono small">omniarch.space/id/${id}</span>`],
  ]);
  const gone = !g || o.status === 'unlisted' ? `<p class="note warn">${esc(T(l, `The list of nearby galaxies no longer holds this galaxy (since ${o.updated}). The record and its number are kept.`, `La lista de galaxias cercanas ya no incluye esta galaxia (desde ${o.updated}). El registro y su número se conservan.`))}</p>` : '';
  const facts = g ? `<div class="table-wrap"><table class="facts"><thead><tr><th>${T(l, 'Fact', 'Dato')}</th><th>${T(l, 'Value', 'Valor')}</th><th>${T(l, 'Source', 'Fuente')}</th></tr></thead><tbody>\n${galaxyRows(g, l).join('\n')}\n</tbody></table></div>` : '';
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [T(l, 'Nearby galaxies', 'Galaxias cercanas'), '/atlas/galaxies/'], [id]], title: name, lead, extra: layerBadges(['OBSERVED']) })
    + `<section class="section"><div class="wrap cols even"><div class="stack">${gone}${facts}</div>${info}</div></section>`
    + section(l, T(l, 'Record', 'Registro'), T(l, 'History of this record', 'Historial de este registro'), historyList(history, l) + `<p class="src">${T(l, 'Source', 'Fuente')}: <a href="${GALAXY_SOURCE.url}" rel="noopener">${esc(GALAXY_SOURCE.name)}</a></p>`, { alt: true });
  return layout({ l, path: `/atlas/${id}/`, title: `${name} · ${id}`, desc: lead, body, current: 'atlas' });
}

export function galaxyJson(o, g, ctx, history) {
  const id = objId(o.n);
  const val = (x, scale = 1) => (x ? { value: Number((x.v * scale).toPrecision(6)), plus: x.p == null ? null : Number((x.p * scale).toPrecision(4)), minus: x.m == null ? null : Number((x.m * scale).toPrecision(4)), source: { name: `${x.by ? x.by + ', ' : ''}${citation(x.bib)}`, url: refUrl(x.bib) } } : null);
  return {
    id, class: 'OBJ', kind: 'galaxy', name: g ? g.name : o.name, knowledge: ['OBSERVED'], status: o.status, registered: o.registered, updated: o.updated, version: o.version,
    galaxy: g ? {
      kind: g.kind === 'galaxy' ? 'galaxy' : 'dwarf galaxy', family: ctx.group, bound_to: ctx.host ? { id: ctx.host.n ? objId(ctx.host.n) : null, name: ctx.host.name } : null,
      galaxies_bound_to_it: ctx.satellites.map((x) => ({ id: objId(x.n), name: x.name })), other_names: g.also || [],
      distance: { ...val(g.dist, KPC_LY), unit: 'light-years', published: { value: g.dist.v, unit: 'kiloparsecs' }, to: g.key === 'mw' ? 'its centre' : 'the Sun' },
      absolute_magnitude_v: g.mv ? { ...val(g.mv), unit: 'mag' } : null,
      brightness: g.mv ? { value: Number(suns(g.mv.v).toPrecision(3)), unit: 'Suns, visible light', note: 'Calculated by Omniarch from the absolute magnitude (the Sun: 4.83).' } : null,
      size: g.rh ? { ...val(g.rh, 2 * PC_LY), unit: 'light-years across the half-light area', published: { value: g.rh.v, unit: 'parsecs, half-light radius' } } : null,
      speed: g.vel ? { ...val(g.vel), unit: 'km/s along the line of sight, relative to the Sun; positive: moving away' } : null,
      position_ly: { x: g.pos[0], y: g.pos[1], z: g.pos[2], frame: 'x: toward the centre of the Milky Way. y: the way the Sun travels around it. z: up from its plane. Sun at 0, 0, 0.' },
    } : null,
    history: history.map((h) => ({ version: h.version, date: h.date, change: JSON.parse(h.change) })),
    source: GALAXY_SOURCE, url: `${site.url}/atlas/${id}/`, fixed_address: `${site.url}/id/${id}/`,
  };
}

export { FIRST_NUMBER, CURATED };

// ---------- black holes with measured masses ----------
const AU_KM = 149597870.7;
// Big numbers in words, with their unit: "4.3 million Suns", "4,3 millones de Soles".
const SCALES = [[1e9, 'billion', 'mil millones de'], [1e6, 'million', 'millones de']];
const scaleOf = (v) => SCALES.find(([s]) => Math.abs(v) >= s) || [1, '', ''];
const unitWords = (scale, l, en, es) => { const [, wEn, wEs] = SCALES.find(([s]) => s === scale) || [1, '', '']; return T(l, `${wEn} ${en}`, `${wEs} ${es}`).trim(); };
const inWords = (v, l, en, es, sig = 3) => { const [s] = scaleOf(v); return `${round(v / s, l, sig)} ${unitWords(s, l, en, es)}`.replace(/^1 millones/, '1 millón'); };
const bhSrc = (list, l) => (list || []).map((s) => {
  const note = s.note ? (s.note.startsWith('its reference') ? T(l, `through the compilation, ${s.note}`, `a través de la recopilación, su referencia ${s.note.replace('its reference ', '')}`) : s.note) : '';
  const text = `${s.by ? s.by + (s.bib ? ', ' : '') : ''}${s.bib ? citation(s.bib) : ''}${note ? ` (${note})` : ''}`;
  const to = s.bib ? refUrl(s.bib) : s.url;
  return to ? `<a href="${esc(to)}" rel="noopener">${esc(text)}</a>` : esc(text);
}).join('<br>');
const digits = (n) => String(n).replace('.', '').replace(/^0+/, '').length;
// A value as the source gives it: with its margin, as a range, or as a limit. `f` turns the published unit into the shown one.
function bhValue(x, l, f, en, es) {
  const top = x.v != null ? x.v : x.hi;
  const [s] = scaleOf(top * f);
  const k = f / s, unit = unitWords(s, l, en, es);
  // Without a margin, no more digits than the source wrote ("0.8" gives 2.6 million light-years, not 2.609).
  const plain = (y, d = digits(y)) => round(y * k, l, Math.max(2, d));
  if (x.v == null) { const d = Math.min(digits(x.lo), digits(x.hi)); return { html: `${esc(plain(x.lo, d))}–${esc(plain(x.hi, d))} <small>${esc(unit)}</small>`, sub: T(l, 'The source gives a range.', 'La fuente da un intervalo.') }; }
  const v = x.m == null && x.p == null ? { value: (x.lim === 1 ? T(l, 'at most ', 'máximo ') : x.lim === -1 ? T(l, 'at least ', 'mínimo ') : '') + plain(x.v), margin: '' } : shown({ v: x.v * k, m: x.m == null ? null : x.m * k, p: x.p == null ? null : x.p * k, lim: x.lim }, l);
  return { html: `${esc((x.approx ? T(l, 'about ', 'unos ') : '') + v.value)}${v.margin ? ` <small>${esc(v.margin)}</small>` : ''} <small>${esc(unit)}</small>`, sub: '' };
}
const bhRow = (k, v, sub, src) => `<tr><td class="k">${esc(k)}</td><td class="v">${v}${sub ? `<span class="sub">${sub}</span>` : ''}</td><td class="src">${src}</td></tr>`;
const published = (x, l) => {
  const p = (y) => shown({ v: y }, l).value;
  const val = x.v == null ? `${p(x.lo)}–${p(x.hi)}` : `${x.lim === 1 ? (x.approx ? '≲ ' : '≤ ') : x.lim === -1 ? (x.approx ? '≳ ' : '≥ ') : x.approx ? '~' : ''}${p(x.v)}${x.m != null ? (x.m === x.p ? ` ± ${p(x.m)}` : ` +${p(x.p)} / −${p(x.m)}`) : ''}`;
  return val;
};

function bhRows(b, l) {
  const rows = [], m = b.mass;
  // Mass
  {
    const c = bhValue(m, l, 1, 'Suns', 'Soles');
    const log = m.log ? T(l, `Published as a power of ten: 10<sup>${m.log[0]}</sup> ± ${m.log[1]}.`, `Publicado como potencia de diez: 10<sup>${m.log[0]}</sup> ± ${m.log[1]}.`) : '';
    const [sc] = scaleOf(m.v || 0), u = (x) => round(x / sc, l, 2);
    const parts = m.parts ? esc(T(l, `Of that margin, ± ${u(m.parts[0])} comes from the measurement itself and ± ${u(m.parts[1])} from the method.`, `De ese margen, ± ${u(m.parts[0])} viene de la medición misma y ± ${u(m.parts[1])} del método.`)) : '';
    rows.push(bhRow(b.family === 'merger' ? T(l, 'Mass of the one left', 'Masa del que quedó') : T(l, 'Mass', 'Masa'), c.html, [esc(c.sub), log, parts].filter(Boolean).join(' '), bhSrc(m.src, l)));
    if (b.parts) b.parts.forEach((x, i) => { const p = bhValue(x, l, 1, 'Suns', 'Soles'); rows.push(bhRow(i ? T(l, 'The other that collided', 'El otro que chocó') : T(l, 'One of the two that collided', 'Uno de los dos que chocaron'), p.html, '', bhSrc(x.src, l))); });
  }
  // The edge from which not even light comes back: Omniarch's calculation from the mass.
  {
    const edge = { ...m, v: m.v != null ? m.v * EDGE_KM_PER_SUN : null, lo: m.lo != null ? m.lo * EDGE_KM_PER_SUN : null, hi: m.hi != null ? m.hi * EDGE_KM_PER_SUN : null, m: m.m != null ? m.m * EDGE_KM_PER_SUN : null, p: m.p != null ? m.p * EDGE_KM_PER_SUN : null };
    const c = bhValue(edge, l, 1, 'km', 'km');
    const mid = middle(edge, true), au = mid / AU_KM;
    const sub = T(l, 'Across the edge from which not even light comes back. Omniarch\'s calculation from the mass, as if it did not spin; spinning, it is smaller.', 'De lado a lado del borde del que ni la luz regresa. Cálculo de Omniarch con la masa, como si no girara; si gira, es menor.')
      + (au >= 1 ? T(l, ` About ${round(au, l, 2)} times the distance from Earth to the Sun.`, ` Unas ${round(au, l, 2)} veces la distancia de la Tierra al Sol.`) : '');
    rows.push(bhRow(T(l, 'Width of its edge', 'Ancho de su borde'), c.html, esc(sub), esc(T(l, 'Omniarch calculation', 'Cálculo de Omniarch'))));
  }
  // Distance. For a collision: how long its wave travelled (Omniarch's calculation from the published redshift).
  if (b.dist.unit === 'z') {
    const d = b.dist, years = (z) => travelYears(z);
    const mid = years(d.v), lo = d.m != null ? years(Math.max(0, d.v - d.m)) : null, hi = d.p != null ? years(d.v + d.p) : null;
    const c = bhValue({ v: mid, m: lo != null ? mid - lo : null, p: hi != null ? hi - mid : null }, l, 1, 'years', 'años');
    const lum = b.lum ? T(l, ` By the strength of the wave, published as ${published(b.lum, l)} megaparsecs: ${inWords(b.lum.v * 1000 * KPC_LY, l, 'light-years', 'años luz', 2)}. That number is larger, because space stretched while the wave travelled.`, ` Por la fuerza de la onda, publicada como ${published(b.lum, l)} megapársecs: ${inWords(b.lum.v * 1000 * KPC_LY, l, 'light-years', 'años luz', 2)}. Ese número es mayor, porque el espacio se estiró mientras la onda viajaba.`) : '';
    rows.push(bhRow(T(l, 'Its wave travelled', 'Su onda viajó'), c.html, esc(T(l, `Omniarch's calculation from the published redshift, ${published(d, l)}, with the Planck 2018 model of the universe.`, `Cálculo de Omniarch con el corrimiento al rojo publicado, ${published(d, l)}, y el modelo del universo de Planck 2018.`) + lum), `${bhSrc(d.src, l)}<br>${bhSrc([COSMOLOGY.source], l)}`));
    if (b.when) rows.push(bhRow(T(l, 'The wave reached Earth', 'La onda llegó a la Tierra'), esc(b.when.length > 10 ? utc(b.when, l) : date(b.when, l)), '', bhSrc(d.src, l)));
  } else {
    const d = b.dist, f = (d.unit === 'Mpc' ? 1000 : 1) * KPC_LY;
    const c = bhValue(d, l, f, 'light-years', 'años luz');
    const unit = d.unit === 'Mpc' ? T(l, 'megaparsecs', 'megapársecs') : T(l, 'kiloparsecs', 'kilopársecs');
    rows.push(bhRow(T(l, 'Distance from the Sun', 'Distancia al Sol'), c.html, esc(`${c.sub ? c.sub + ' ' : ''}${T(l, `Published as ${published(d, l)} ${unit}.`, `Publicado como ${published(d, l)} ${unit}.`)}`), bhSrc(d.src, l)));
  }
  if (b.companion) { const c = bhValue(b.companion, l, 1, 'Suns', 'Soles'); rows.push(bhRow(T(l, 'Its companion star', 'Su estrella compañera'), c.html, esc(c.sub), bhSrc(b.companion.src, l))); }
  if (b.period) {
    const p = b.period, hours = p.unit === 'd' && p.v != null && p.v < 1;
    const c = p.unit === 'yr' ? { html: `${esc(shown(p, l).value)} <small>${T(l, 'years', 'años')}</small>`, sub: '' } : hours ? { html: `${esc(round(p.v * 24, l, 2))} <small>${T(l, 'hours', 'horas')}</small>`, sub: T(l, `Published as ${published(p, l)} days.`, `Publicado como ${published(p, l)} días.`) } : bhValue(p, l, 1, 'days', 'días');
    rows.push(bhRow(T(l, 'One orbit of the pair', 'Una vuelta de la pareja'), c.html, esc(c.sub), bhSrc(p.src, l)));
  }
  for (const o of b.other || []) {
    const c = bhValue(o.mass, l, 1, 'Suns', 'Soles');
    rows.push(bhRow(T(l, 'Another measurement of its mass', 'Otra medición de su masa'), c.html, esc(bhMethod(o.method, l, true) + '.'), bhSrc(o.mass.src, l)));
  }
  return rows;
}

const bhFamily = (b, l) => (b.family === 'centre' ? T(l, 'At the centre of a galaxy', 'En el centro de una galaxia') : b.family === 'merger' ? T(l, 'Born from a collision of two black holes', 'Nacido del choque de dos agujeros negros') : T(l, 'Born from a star', 'Nacido de una estrella'));
// b: the record from the list (null if the list no longer holds it). ctx: { inside: { n, name } | null }.
export function blackHolePage(l, o, b, ctx, history) {
  const insideName = ctx.inside ? galaxyName(ctx.inside.n, l === 'es' && ctx.inside.es ? ctx.inside.es : ctx.inside.name, l, true) : null;
  const id = objId(o.n), name = b ? (!b.own && insideName ? T(l, `Black hole in ${insideName}`, `Agujero negro de ${insideName}`) : bhName(b, l)) : o.name;
  let lead = T(l, 'A black hole.', 'Un agujero negro.');
  if (b) {
    const m = b.mass, mass = m.v != null ? `${m.lim === -1 ? T(l, 'at least ', 'al menos ') : m.lim === 1 ? T(l, 'at most ', 'como mucho ') : ''}${inWords(m.v, l, 'Suns', 'Soles', 2)}` : T(l, `${round(m.lo, l)} to ${round(m.hi, l)} Suns`, `${round(m.lo, l)} a ${round(m.hi, l)} Soles`);
    const ly = inWords(distLy(b.dist), l, 'light-years', 'años luz', 2);
    if (b.family === 'merger') {
      const p = b.parts.map((x) => round(x.v, l, 2)), years = inWords(travelYears(b.dist.v), l, 'years', 'años', 2), when = b.when ? (b.when.length > 10 ? utc(b.when, l) : date(b.when, l)) : '';
      lead = T(l, `The black hole left when two collided, of ${p[0]} and ${p[1]} Suns: ${mass}. Its wave travelled ${years} and reached Earth on ${when}.`, `El agujero negro que quedó al chocar dos, de ${p[0]} y ${p[1]} Soles: ${mass}. Su onda viajó ${years} y llegó a la Tierra el ${when}.`);
    } else if (b.family === 'centre') lead = T(l, `The black hole at the centre of ${insideName || b.host}: ${mass}, ${ly} away.`, `El agujero negro en el centro de ${insideName || b.host}: ${mass}, a ${ly}.`);
    else lead = T(l, `A black hole of ${mass}, ${ly} from the Sun${b.where !== 'mw' && insideName ? `, in ${insideName}` : ''}.`, `Un agujero negro de ${mass}, a ${ly} del Sol${b.where !== 'mw' && insideName ? `, en ${insideName}` : ''}.`)
      + (b.feeds ? T(l, ' It pulls gas from its companion star, and the gas shines in X-rays before it falls in.', ' Arranca gas a su estrella compañera, y el gas brilla en rayos X antes de caer.') : T(l, ' A quiet one: it was found only by the way its companion star moves.', ' Uno callado: se halló solo por cómo se mueve su estrella compañera.'));
  }
  // Other names, without the ones that only differ by spaces or zeros ("NGC0224" is "NGC 224").
  const flat = (x) => x.toLowerCase().replace(/[\s-]/g, '').replace(/([a-z])0+(\d)/g, '$1$2');
  const names = [], seen = new Set();
  if (b) {
    const onPage = b.own || name.includes(b.host) ? b.name : null; // the name the title already shows
    if (onPage) seen.add(flat(onPage));
    for (const x of [...(onPage ? [] : [b.host]), ...(b.also || [])]) if (x && !seen.has(flat(x))) { seen.add(flat(x)); names.push(x); }
  }
  const info = meta([
    [T(l, 'Identifier', 'Identificador'), `<span class="id">${id}</span>`],
    [T(l, 'Kind', 'Tipo'), T(l, 'Black hole', 'Agujero negro')],
    b ? [T(l, 'Family', 'Familia'), esc(bhFamily(b, l))] : null,
    ctx.inside ? [T(l, 'Inside', 'Dentro de'), link(l, ctx.inside.n, galaxyName(ctx.inside.n, l === 'es' && ctx.inside.es ? ctx.inside.es : ctx.inside.name, l))] : b && b.family === 'centre' ? [T(l, 'Inside', 'Dentro de'), esc(b.host)] : null,
    b ? [T(l, 'Mass measured by', 'Masa medida por'), esc(bhMethod(b.method, l, true))] : null,
    names.length ? [T(l, 'Other names', 'Otros nombres'), names.map(esc).join(' · ')] : null,
    [T(l, 'List', 'Lista'), `<a href="${href(l, BH_PATH)}">${T(l, 'Black holes with measured masses', 'Agujeros negros con masa medida')}</a>`],
    [T(l, 'Number issued', 'Número emitido'), `${date(o.registered, l)} · v${o.version}`],
    [T(l, 'Data', 'Datos'), `<a href="/api/v1/objects/${id}.json">JSON</a>`],
    [T(l, 'Fixed address', 'Dirección fija'), `<span class="mono small">omniarch.space/id/${id}</span>`],
  ]);
  const gone = !b || o.status === 'unlisted' ? `<p class="note warn">${esc(T(l, `The list of black holes no longer holds this one (since ${o.updated}). The record and its number are kept.`, `La lista de agujeros negros ya no incluye este (desde ${o.updated}). El registro y su número se conservan.`))}</p>` : '';
  const facts = b ? `<div class="table-wrap"><table class="facts"><thead><tr><th>${T(l, 'Fact', 'Dato')}</th><th>${T(l, 'Value', 'Valor')}</th><th>${T(l, 'Source', 'Fuente')}</th></tr></thead><tbody>\n${bhRows(b, l).join('\n')}\n</tbody></table></div>` : '';
  const source = b && b.family === 'star' ? (b.key.startsWith('xrb:') ? BH_SOURCES.stars : null) : b && b.key.startsWith('vdb:') ? BH_SOURCES.centres : b && b.family === 'merger' ? BH_SOURCES.collisions : null;
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [T(l, 'Black holes', 'Agujeros negros'), BH_PATH], [id]], title: name, lead, extra: layerBadges(['OBSERVED']) })
    + `<section class="section"><div class="wrap cols even"><div class="stack">${gone}${facts}</div>${info}</div></section>`
    + section(l, T(l, 'Record', 'Registro'), T(l, 'History of this record', 'Historial de este registro'), historyList(history, l) + `<p class="src">${T(l, 'List', 'Lista')}: ${source ? `<a href="${esc(source.bib ? refUrl(source.bib) : source.url)}" rel="noopener">${esc(source.name)}</a>` : T(l, 'values from each paper, added by hand', 'valores de cada estudio, añadidos a mano')}</p>`, { alt: true });
  return layout({ l, path: `/atlas/${id}/`, title: `${name} · ${id}`, desc: lead, body, current: 'atlas' });
}

export function blackHoleJson(o, b, ctx, history) {
  const id = objId(o.n);
  const src = (list) => (list || []).map((s) => ({ name: [s.by, s.bib ? citation(s.bib) : null, s.note].filter(Boolean).join(', '), url: s.bib ? refUrl(s.bib) : s.url || null }));
  const val = (x, unit, f = 1) => (x ? { value: x.v == null ? null : Number((x.v * f).toPrecision(6)), plus: x.p == null ? null : Number((x.p * f).toPrecision(4)), minus: x.m == null ? null : Number((x.m * f).toPrecision(4)), low: x.lo == null ? null : Number((x.lo * f).toPrecision(6)), high: x.hi == null ? null : Number((x.hi * f).toPrecision(6)), limit: x.lim === 1 ? 'at most' : x.lim === -1 ? 'at least' : null, approximate: !!x.approx, unit, source: src(x.src) } : null);
  return {
    id, class: 'OBJ', kind: 'black hole', name: b ? bhName(b, 'en') : o.name, knowledge: ['OBSERVED'], status: o.status, registered: o.registered, updated: o.updated, version: o.version,
    black_hole: b ? {
      family: b.family === 'centre' ? 'at the centre of a galaxy' : b.family === 'merger' ? 'born from a collision of two black holes' : 'born from a star', own_name: b.own ? b.name : null, galaxy: b.host || null, inside: ctx.inside ? { id: objId(ctx.inside.n), name: ctx.inside.name } : null, other_names: b.also || [],
      mass: { ...val(b.mass, 'Suns'), published_as_power_of_ten: b.mass.log ? { exponent: b.mass.log[0], plus: b.mass.log[1], minus: b.mass.log[2] } : null, margin_parts: b.mass.parts ? { measurement: b.mass.parts[0], method: b.mass.parts[1] } : null },
      measured_by: { key: b.method, text: bhMethod(b.method, 'en', true) },
      edge_width_km: { ...val({ ...b.mass, v: b.mass.v, lo: b.mass.lo, hi: b.mass.hi, m: b.mass.m, p: b.mass.p, src: [] }, 'km', EDGE_KM_PER_SUN), source: [{ name: 'Omniarch calculation: 4GM/c², as if it did not spin', url: null }] },
      distance: b.dist.unit === 'z' ? null : { ...val(b.dist, 'light-years', (b.dist.unit === 'Mpc' ? 1000 : 1) * KPC_LY), published: { ...val(b.dist, b.dist.unit === 'Mpc' ? 'megaparsecs' : 'kiloparsecs'), source: undefined } },
      companion_star_mass: val(b.companion, 'Suns'), orbit: b.period ? val(b.period, b.period.unit === 'yr' ? 'years' : 'days') : null,
      feeds_on_companion: b.family === 'star' ? !!b.feeds : null,
      other_measurements: (b.other || []).map((x) => ({ mass: val(x.mass, 'Suns'), measured_by: bhMethod(x.method, 'en', true) })),
      collision: b.family === 'merger' ? { the_two: b.parts.map((x) => val(x, 'Suns')), wave_reached_earth: b.when, catalogue: b.catalogue, redshift: val(b.dist, ''), distance_by_wave_strength: val(b.lum, 'megaparsecs'), wave_travelled_years: { value: Number(travelYears(b.dist.v).toPrecision(4)), note: 'Omniarch calculation from the redshift, flat universe with H0 = 67.4 km/s/Mpc and matter 0.315 (Planck 2018).' } } : null,
      position: b.ra != null ? { ra_deg: b.ra, dec_deg: b.dec, source: 'SIMBAD, as added by VizieR' } : null,
    } : null,
    history: history.map((h) => ({ version: h.version, date: h.date, change: JSON.parse(h.change) })),
    list: { name: 'Black holes with measured masses', url: `${site.url}${BH_PATH}`, sources: BH_SOURCES },
    url: `${site.url}/atlas/${id}/`, fixed_address: `${site.url}/id/${id}/`,
  };
}

// ---------- space missions ----------
const kmWords = (v, l) => (v >= 1e9 ? `${round(v / 1e9, l)} ${T(l, 'billion km', 'mil millones de km')}` : v >= 1e6 ? `${round(v / 1e6, l)} ${T(l, 'million km', 'millones de km')}` : `${new Intl.NumberFormat(l === 'es' ? 'es-MX' : 'en-US').format(Math.round(v))} km`);
const lightWords = (min, l) => {
  const s = min * 60;
  if (s < 60) return `${round(s, l, 2)} ${T(l, 'seconds', 'segundos')}`;
  if (s < 3600) return `${Math.round(s / 60)} ${T(l, 'minutes', 'minutos')}`;
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return `${h} ${T(l, h === 1 ? 'hour' : 'hours', h === 1 ? 'hora' : 'horas')}${m ? ` ${m} ${T(l, 'min', 'min')}` : ''}`;
};
const utc = (iso, l) => new Date(iso).toLocaleString(l === 'es' ? 'es-MX' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hour12: false }) + ' UTC';

// ctx: { m, pos, heard, since } from spacecraftOf().
export function missionPage(l, o, ctx, history) {
  const id = objId(o.n), m = ctx.m, name = m ? m.name : o.name;
  const lead = m ? `${tr(m.what, l)}. ${T(l, `Launched in ${m.launched}.`, `Lanzada en ${m.launched}.`)}${ctx.pos && ctx.pos.earth_km ? T(l, ` Now ${kmWords(ctx.pos.earth_km, l)} from Earth.`, ` Ahora a ${kmWords(ctx.pos.earth_km, l)} de la Tierra.`) : ''}` : T(l, 'A spacecraft.', 'Una nave espacial.');
  const src = (s) => `<a href="${s.url}" rel="noopener">${esc(s.name)}</a>`;
  const row = (k, v, sub, s) => `<tr><td class="k">${esc(k)}</td><td class="v">${v}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</td><td class="src">${s}</td></tr>`;
  const rows = [];
  if (ctx.pos && ctx.pos.earth_km != null) {
    const at = T(l, `Computed for ${utc(ctx.pos.at, l)}.`, `Calculada para el ${utc(ctx.pos.at, l)}.`);
    rows.push(row(T(l, 'Distance from Earth', 'Distancia a la Tierra'), esc(kmWords(ctx.pos.earth_km, l)), at, src(HORIZONS_SOURCE)));
    if (ctx.pos.light_minutes != null) rows.push(row(T(l, 'A signal from Earth takes', 'Una señal de la Tierra tarda'), esc(lightWords(ctx.pos.light_minutes, l)), T(l, 'One way, at the speed of light.', 'De ida, a la velocidad de la luz.'), src(HORIZONS_SOURCE)));
    if (ctx.pos.sun_km != null) rows.push(row(T(l, 'Distance from the Sun', 'Distancia al Sol'), esc(kmWords(ctx.pos.sun_km, l)), '', src(HORIZONS_SOURCE)));
  }
  if (m && m.dsn_name) {
    const h = ctx.heard;
    const v = h ? esc(utc(h.last_heard, l)) : esc(T(l, 'Not yet', 'Aún no'));
    const sub = h ? T(l, `At ${h.last_site}${h.last_dish ? ` (${h.last_dish.replace('DSS', 'DSS ')})` : ''}. Seen ${h.times} ${h.times === 1 ? 'time' : 'times'} in Omniarch's looks every ten minutes, since ${utc(h.first_heard, l)}.`, `En ${h.last_site}${h.last_dish ? ` (${h.last_dish.replace('DSS', 'DSS ')})` : ''}. Vista ${h.times} ${h.times === 1 ? 'vez' : 'veces'} en las miradas de Omniarch cada diez minutos, desde el ${utc(h.first_heard, l)}.`)
      : ctx.since ? T(l, `Omniarch has looked every ten minutes since ${utc(ctx.since, l)}.`, `Omniarch mira cada diez minutos desde el ${utc(ctx.since, l)}.`) : '';
    rows.push(row(T(l, 'Last signal received on Earth', 'Última señal recibida en la Tierra'), v, sub, src(DSN_SOURCE)));
  }
  const facts = rows.length ? `<div class="table-wrap"><table class="facts"><thead><tr><th>${T(l, 'Fact', 'Dato')}</th><th>${T(l, 'Value', 'Valor')}</th><th>${T(l, 'Source', 'Fuente')}</th></tr></thead><tbody>\n${rows.join('\n')}\n</tbody></table></div>` : '';
  const gone = !m || o.status === 'unlisted' ? `<p class="note warn">${esc(T(l, `The list of missions no longer holds this spacecraft (since ${o.updated}). The record and its number are kept.`, `La lista de misiones ya no incluye esta nave (desde ${o.updated}). El registro y su número se conservan.`))}</p>` : '';
  const others = m ? [m.horizons_name, m.dsn_name].filter((x, i, a) => x && x !== m.name && a.indexOf(x) === i) : [];
  const info = meta([
    [T(l, 'Identifier', 'Identificador'), `<span class="id">${id}</span>`],
    [T(l, 'Kind', 'Tipo'), T(l, 'Spacecraft', 'Nave espacial')],
    m ? [T(l, 'What it does', 'Qué hace'), esc(tr(m.what, l))] : null,
    m ? [T(l, 'Launch code', 'Código de lanzamiento'), `<span class="mono">${esc(m.cospar)}</span> <span class="muted small">${T(l, 'international; the first four digits are the year', 'internacional; las cuatro primeras cifras son el año')}</span>`] : null,
    m ? [T(l, 'Number at JPL', 'Número en JPL'), `<span class="mono">${m.naif}</span>`] : null,
    m && m.dsn_name ? [T(l, 'Code in NASA\'s network', 'Código en la red de NASA'), `<span class="mono">${esc(m.dsn)}</span>`] : null,
    others.length ? [T(l, 'Other names', 'Otros nombres'), others.map(esc).join(' · ')] : null,
    [T(l, 'List', 'Lista'), `<a href="${href(l, MISSIONS_PATH)}">${T(l, 'Space missions', 'Misiones espaciales')}</a>`],
    [T(l, 'Number issued', 'Número emitido'), `${date(o.registered, l)} · v${o.version}`],
    [T(l, 'Data', 'Datos'), `<a href="/api/v1/objects/${id}.json">JSON</a>`],
    [T(l, 'Fixed address', 'Dirección fija'), `<span class="mono small">omniarch.space/id/${id}</span>`],
  ]);
  const body = head({ l, crumbs: [[T(l, 'Observatory', 'Observatorio'), '/observatory/'], [T(l, 'Missions', 'Misiones'), MISSIONS_PATH], [id]], title: name, lead, extra: layerBadges(['OBSERVED']) })
    + `<section class="section"><div class="wrap cols even"><div class="stack">${gone}${facts}</div>${info}</div></section>`
    + section(l, T(l, 'Record', 'Registro'), T(l, 'History of this record', 'Historial de este registro'), historyList(history, l) + `<p class="src">${T(l, 'Checked with', 'Comprobada con')}: ${src(HORIZONS_SOURCE)} · ${src(DSN_SOURCE)}</p>`, { alt: true });
  return layout({ l, path: `/atlas/${id}/`, title: `${name} · ${id}`, desc: lead, body, current: 'observatory' });
}

export function missionJson(o, ctx, history) {
  const id = objId(o.n), m = ctx.m;
  return {
    id, class: 'OBJ', kind: 'spacecraft', name: m ? m.name : o.name, knowledge: ['OBSERVED'], status: o.status, registered: o.registered, updated: o.updated, version: o.version,
    spacecraft: m ? {
      what: m.what, launch_code: m.cospar, launched: m.launched, jpl_number: m.naif, network_code: m.dsn_name ? m.dsn : null, names: { jpl: m.horizons_name, network: m.dsn_name },
      position: ctx.pos ? { distance_earth_km: ctx.pos.earth_km, distance_sun_km: ctx.pos.sun_km, light_minutes_one_way: ctx.pos.light_minutes, computed_for: ctx.pos.at, source: HORIZONS_SOURCE } : null,
      last_signal_received: ctx.heard ? { at: ctx.heard.last_heard, site: ctx.heard.last_site, dish: ctx.heard.last_dish, distance_km: ctx.heard.last_km, seen_times: ctx.heard.times, first_seen: ctx.heard.first_heard, source: DSN_SOURCE, note: 'Omniarch looks at DSN Now every ten minutes.' } : null,
      watching_since: ctx.since,
    } : null,
    history: history.map((h) => ({ version: h.version, date: h.date, change: JSON.parse(h.change) })),
    list: { name: 'Space missions', url: `${site.url}${MISSIONS_PATH}` },
    url: `${site.url}/atlas/${id}/`, fixed_address: `${site.url}/id/${id}/`,
  };
}

// ---------- moons ----------
// A reference of JPL's tables: a numbered paper, an ephemeris of JPL, or Omniarch's calculation from the other two values.
const moonRef = (r, l, table) => {
  if (!r) return `<a href="${table.url}" rel="noopener">${esc(table.name.replace('NASA/JPL Solar System Dynamics: ', 'JPL: '))}</a>`;
  if (r.calc) return esc(T(l, 'JPL, from the mass and the size', 'JPL, con la masa y el tamaño'));
  if (r.ephemeris) return `<a href="${table.url}" rel="noopener">JPL ${esc(r.ephemeris)}</a>`;
  const m = /^(.+?) \((\d{4})\)/.exec(r.text || '');
  const short = m ? `${m[1].split(',')[0].replace(/^[A-Z]\. (?:[A-Z]\. )*/, '')}${m[1].includes(',') ? ' et al.' : ''} (${m[2]})` : `JPL ${r.n}`;
  return `<a href="${table.url}" rel="noopener" title="${esc(r.text || '')}">${esc(short)}</a>`;
};

// m: the record from the list (null if the list no longer holds it). sources: the two tables.
export function moonPage(l, o, m, sources, history) {
  const id = objId(o.n), name = m ? m.name : o.name;
  const P = m ? PLANETS[m.planet] : null, of = m ? planetName(m.planet, l, true) : '';
  const back = m && m.orbit.i_deg > 90;
  const days = m ? m.orbit.period_days : null;
  const turn = days == null ? '' : days < 1 ? T(l, `${round(days * 24, l, 2)} hours`, `${round(days * 24, l, 2)} horas`) : days < 730 ? T(l, `${round(days, l, 3)} days`, `${round(days, l, 3)} días`) : T(l, `${round(days / 365.25, l, 3)} years`, `${round(days / 365.25, l, 3)} años`);
  const lead = m ? T(l, `A moon of ${of}. It goes around it once every ${turn}, at ${kmWords(m.orbit.a_km, l)}.${back ? ' It goes the other way round.' : ''}`, `Una luna de ${of}. Le da una vuelta cada ${turn}, a ${kmWords(m.orbit.a_km, l)}.${back ? ' Gira al revés.' : ''}`) : T(l, 'A moon.', 'Una luna.');
  const row = (k, v, sub, s) => `<tr><td class="k">${esc(k)}</td><td class="v">${v}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</td><td class="src">${s}</td></tr>`;
  const rows = [];
  if (m) {
    const o_ = m.orbit, oref = moonRef(o_.ref, l, sources.orbits);
    rows.push(row(T(l, `Distance from ${planetName(m.planet, 'en')}`, `Distancia a ${of}`), `${esc(new Intl.NumberFormat(l === 'es' ? 'es-MX' : 'en-US').format(o_.a_km))} <small>km</small>`, T(l, 'On average, centre to centre.', 'En promedio, de centro a centro.'), oref));
    rows.push(row(T(l, 'One turn around it', 'Una vuelta a su alrededor'), esc(turn), T(l, `Published as ${days} days.`, `Publicado como ${days} días.`), oref));
    rows.push(row(T(l, 'Tilt of its orbit', 'Inclinación de su órbita'), `${esc(round(o_.i_deg, l, 4))}°`, back ? T(l, 'Over 90°: it goes around the other way, against the turn of its planet.', 'Más de 90°: gira al revés, contra el giro de su planeta.') : T(l, `Measured against the ${o_.frame === 'ecliptic' ? 'plane of Earth\'s orbit' : o_.frame === 'equatorial' ? 'planet\'s equator' : 'plane the orbit turns around'}.`, `Medida contra ${o_.frame === 'ecliptic' ? 'el plano de la órbita de la Tierra' : o_.frame === 'equatorial' ? 'el ecuador del planeta' : 'el plano alrededor del cual gira la órbita'}.`), oref));
    rows.push(row(T(l, 'Shape of its orbit', 'Forma de su órbita'), esc(round(o_.e, l, 3)), T(l, '0 is a circle; the closer to 1, the longer the oval.', '0 es un círculo; mientras más cerca de 1, más alargado el óvalo.'), oref));
    const b = m.body || {};
    if (b.radius_km) { const s = shown({ v: 2 * b.radius_km.v, m: b.radius_km.m != null ? 2 * b.radius_km.m : null, p: b.radius_km.p != null ? 2 * b.radius_km.p : null }, l); rows.push(row(T(l, 'Width', 'Ancho'), `${esc(s.value)}${s.margin ? ` <small>${esc(s.margin)}</small>` : ''} <small>km</small>`, T(l, `Published as a mean radius of ${round(b.radius_km.v, l, 5)} km.${m.code !== 301 ? ` ${round(b.radius_km.v / 1737.4, l, 2)} times the Moon's.` : ''}`, `Publicado como radio medio de ${round(b.radius_km.v, l, 5)} km.${m.code !== 301 ? ` ${round(b.radius_km.v / 1737.4, l, 2)} veces el de la Luna.` : ''}`), moonRef(b.radius_km.ref, l, sources.bodies))); }
    if (b.gm) rows.push(row(T(l, 'Mass', 'Masa'), `${esc(round(b.gm.v / MOON_GM, l, 3))} <small>${T(l, '× the Moon', '× la Luna')}</small>`, T(l, `Omniarch's calculation from the published GM, ${b.gm.v} km³/s² (the Moon: ${MOON_GM}).`, `Cálculo de Omniarch con el GM publicado, ${b.gm.v} km³/s² (la Luna: ${MOON_GM}).`), moonRef(b.gm.ref, l, sources.bodies)));
    if (b.density) rows.push(row(T(l, 'Density', 'Densidad'), `${esc(shown(b.density, l).value)} <small>g/cm³</small>`, T(l, 'Water is 1.', 'El agua es 1.'), moonRef(b.density.ref, l, sources.bodies)));
    if (!b.radius_km && !b.gm) rows.push(row(T(l, 'Size and mass', 'Tamaño y masa'), esc(T(l, 'Not measured', 'Sin medir')), T(l, 'JPL lists neither for this moon.', 'JPL no da ninguno de los dos para esta luna.'), moonRef(null, l, sources.bodies)));
  }
  const facts = rows.length ? `<div class="table-wrap"><table class="facts"><thead><tr><th>${T(l, 'Fact', 'Dato')}</th><th>${T(l, 'Value', 'Valor')}</th><th>${T(l, 'Source', 'Fuente')}</th></tr></thead><tbody>\n${rows.join('\n')}\n</tbody></table></div>` : '';
  const gone = !m || o.status === 'unlisted' ? `<p class="note warn">${esc(T(l, `The list of moons no longer holds this one (since ${o.updated}). The record and its number are kept.`, `La lista de lunas ya no incluye esta (desde ${o.updated}). El registro y su número se conservan.`))}</p>` : '';
  const info = meta([
    [T(l, 'Identifier', 'Identificador'), `<span class="id">${id}</span>`],
    [T(l, 'Kind', 'Tipo'), T(l, 'Moon', 'Luna')],
    m ? [T(l, 'Goes around', 'Gira alrededor de'), P && P.n ? link(l, P.n, planetName(m.planet, l)) : esc(planetName(m.planet, l))] : null,
    m ? [T(l, 'Code at JPL', 'Código en JPL'), `<span class="mono">${m.code}</span>`] : null,
    [T(l, 'List', 'Lista'), `<a href="${href(l, MOONS_PATH)}${P ? `#${P.key}` : ''}">${T(l, 'Moons of the Solar System', 'Lunas del Sistema Solar')}</a>`],
    [T(l, 'Number issued', 'Número emitido'), `${date(o.registered, l)} · v${o.version}`],
    [T(l, 'Data', 'Datos'), `<a href="/api/v1/objects/${id}.json">JSON</a>`],
    [T(l, 'Fixed address', 'Dirección fija'), `<span class="mono small">omniarch.space/id/${id}</span>`],
  ]);
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [T(l, 'Moons', 'Lunas'), MOONS_PATH], [id]], title: name, lead, extra: layerBadges(['OBSERVED']) })
    + `<section class="section"><div class="wrap cols even"><div class="stack">${gone}${facts}</div>${info}</div></section>`
    + section(l, T(l, 'Record', 'Registro'), T(l, 'History of this record', 'Historial de este registro'), historyList(history, l) + `<p class="src">${T(l, 'Sources', 'Fuentes')}: <a href="${sources.orbits.url}" rel="noopener">${esc(sources.orbits.name)}</a> · <a href="${sources.bodies.url}" rel="noopener">${esc(sources.bodies.name)}</a></p>`, { alt: true });
  return layout({ l, path: `/atlas/${id}/`, title: `${name} · ${id}`, desc: lead, body, current: 'atlas' });
}

export function moonJson(o, m, sources, history) {
  const id = objId(o.n);
  const ref = (r, table) => (!r ? { name: table.name, url: table.url } : r.calc ? { name: 'JPL, from the mass and the size', url: table.url } : r.ephemeris ? { name: `JPL ephemeris ${r.ephemeris}`, url: table.url } : { name: r.text, url: table.url });
  const val = (x, unit, table) => (x ? { value: x.v, plus: x.p ?? null, minus: x.m ?? null, unit, source: ref(x.ref, table) } : null);
  const b = m && m.body ? m.body : {};
  return {
    id, class: 'OBJ', kind: 'moon', name: m ? m.name : o.name, knowledge: ['OBSERVED'], status: o.status, registered: o.registered, updated: o.updated, version: o.version,
    moon: m ? {
      planet: { name: m.planet, id: PLANETS[m.planet] && PLANETS[m.planet].n ? objId(PLANETS[m.planet].n) : null }, jpl_code: m.code,
      orbit: { distance_km: m.orbit.a_km, period_days: m.orbit.period_days, tilt_deg: m.orbit.i_deg, eccentricity: m.orbit.e, goes_the_other_way: m.orbit.i_deg > 90, frame: m.orbit.frame, epoch: m.orbit.epoch, ephemeris: m.orbit.ephemeris, source: ref(m.orbit.ref, sources.orbits) },
      radius_km: val(b.radius_km, 'km', sources.bodies), gm: val(b.gm, 'km³/s²', sources.bodies), density: val(b.density, 'g/cm³', sources.bodies),
      mass_moons: b.gm ? { value: Number((b.gm.v / MOON_GM).toPrecision(4)), note: 'Times the Moon\'s mass: Omniarch\'s calculation from the published GM values.' } : null,
    } : null,
    history: history.map((h) => ({ version: h.version, date: h.date, change: JSON.parse(h.change) })),
    list: { name: 'Moons of the Solar System', url: `${site.url}${MOONS_PATH}`, sources },
    url: `${site.url}/atlas/${id}/`, fixed_address: `${site.url}/id/${id}/`,
  };
}

// ---------- asteroids that could be dangerous ----------
const ldWords = (au, l) => { const ld = (au * AU_KM) / LD_KM; return T(l, `${round(ld, l, 2)} times the distance to the Moon`, `${round(ld, l, 2)} veces la distancia a la Luna`); };
const kmOf = (au, l) => kmWords(au * AU_KM, l);

export function asteroidPage(l, o, a, sources, history) {
  const id = objId(o.n), name = a ? asteroidName(a) : o.name;
  const sbdb = a ? `https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=${a.spkid}` : sources.list.page;
  const short = (s) => (s === sources.list ? 'JPL SBDB' : s === sources.passes ? T(l, 'JPL: close passes', 'JPL: pasos cercanos') : 'JPL Sentry');
  const src = (s, url) => `<a href="${esc(url || s.page)}" rel="noopener" title="${esc(s.name)}">${esc(short(s))}</a>`;
  const row = (k, v, sub, s) => `<tr><td class="k">${esc(k)}</td><td class="v">${v}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</td><td class="src">${s}</td></tr>`;
  let lead = T(l, 'An asteroid.', 'Un asteroide.');
  const rows = [];
  if (a) {
    const est = a.diameter_km ? null : sizeFromH(a.h);
    const size = a.diameter_km ? T(l, `about ${round(a.diameter_km * 1000, l, 2)} m wide`, `de unos ${round(a.diameter_km * 1000, l, 2)} m`) : T(l, `between ${round(est[0] * 1000, l, 2)} and ${round(est[1] * 1000, l, 2)} m wide`, `de entre ${round(est[0] * 1000, l, 2)} y ${round(est[1] * 1000, l, 2)} m`);
    const p = a.passes ? a.passes[0] : null;
    const when = (iso) => utc(iso, l);
    lead = T(l, `An asteroid ${size}. Its orbit comes within ${kmOf(a.moid_au, l)} of Earth's.`, `Un asteroide ${size}. Su órbita pasa a ${kmOf(a.moid_au, l)} de la de la Tierra.`)
      + (p ? T(l, ` Next close pass: ${when(p.at)}, at ${kmOf(p.au, l)}.`, ` Su próximo paso cerca: ${when(p.at)}, a ${kmOf(p.au, l)}.`) : T(l, ' It does not come within 7.5 million km of Earth in the next 100 years.', ' No pasa a menos de 7.5 millones de km de la Tierra en los próximos 100 años.'));
    if (a.diameter_km) rows.push(row(T(l, 'Width', 'Ancho'), `${esc(round(a.diameter_km * 1000, l, 3))} <small>m</small>`, T(l, `Published as ${a.diameter_km} km.${a.albedo != null ? ` It reflects ${round(a.albedo * 100, l, 2)}% of the light it gets.` : ''}`, `Publicado como ${a.diameter_km} km.${a.albedo != null ? ` Refleja el ${round(a.albedo * 100, l, 2)}% de la luz que recibe.` : ''}`), src(sources.list, sbdb)));
    else rows.push(row(T(l, 'Width', 'Ancho'), `${esc(round(est[0] * 1000, l, 2))}–${esc(round(est[1] * 1000, l, 2))} <small>m</small>`, T(l, `Not measured. Omniarch's estimate from its published brightness (H ${a.h}), for a surface that reflects between 25% and 5% of light.`, `Sin medir. Estimación de Omniarch con su brillo publicado (H ${a.h}), para una superficie que refleja entre el 25% y el 5% de la luz.`), src(sources.list, sbdb)));
    rows.push(row(T(l, 'Closest its orbit comes to Earth\'s', 'Lo más que se acerca su órbita a la de la Tierra'), esc(kmOf(a.moid_au, l)), T(l, `${ldWords(a.moid_au, l)}. Published as ${a.moid_au} au. It is where the two paths pass closest, not where the two bodies meet.`, `${ldWords(a.moid_au, l)}. Publicado como ${a.moid_au} ua. Es donde los dos caminos pasan más cerca, no donde se encuentran los dos cuerpos.`), src(sources.list, sbdb)));
    for (const x of (a.passes || []).slice(0, 6)) rows.push(row(T(l, 'Pass near Earth', 'Paso cerca de la Tierra'), `${esc(when(x.at))}<br>${esc(kmOf(x.au, l))}`, T(l, `${ldWords(x.au, l)}. Between ${kmOf(x.au_min, l)} and ${kmOf(x.au_max, l)}. At ${round(x.km_s, l, 3)} km/s.`, `${ldWords(x.au, l)}. Entre ${kmOf(x.au_min, l)} y ${kmOf(x.au_max, l)}. A ${round(x.km_s, l, 3)} km/s.`), src(sources.passes)));
    if (a.passes && a.passes.length > 6) rows.push(row(T(l, 'More passes', 'Más pasos'), esc(String(a.passes.length - 6)), T(l, 'In the next 100 years. All of them are in its data.', 'En los próximos 100 años. Todos están en sus datos.'), src(sources.passes)));
    rows.push(row(T(l, 'Its orbit around the Sun', 'Su órbita alrededor del Sol'), T(l, `${esc(round(a.period_years, l, 3))} <small>years per turn</small>`, `${esc(round(a.period_years, l, 3))} <small>años por vuelta</small>`), T(l, `On average ${kmOf(a.a_au, l)} from the Sun (${a.a_au} au). Shape ${a.e} (0 is a circle). Tilt ${a.i_deg}°.`, `En promedio a ${kmOf(a.a_au, l)} del Sol (${a.a_au} ua). Forma ${a.e} (0 es un círculo). Inclinación ${a.i_deg}°.`), src(sources.list, sbdb)));
    if (a.first_seen) rows.push(row(T(l, 'Seen', 'Observado'), esc(T(l, `from ${date(a.first_seen, l)} to ${date(a.last_seen, l)}`, `del ${date(a.first_seen, l)} al ${date(a.last_seen, l)}`)), a.orbit_quality != null ? T(l, `How well its orbit is known: ${a.orbit_quality} on a scale from 0 (very well) to 9 (poorly).`, `Qué tan bien se conoce su órbita: ${a.orbit_quality} en una escala de 0 (muy bien) a 9 (mal).`) : '', src(sources.list, sbdb)));
    rows.push(a.sentry
      ? row(T(l, 'On NASA\'s list of possible impacts', 'En la lista de NASA de posibles impactos'), esc(T(l, `Chance of impact: 1 in ${new Intl.NumberFormat('en-US').format(Math.round(1 / a.sentry.chance))}`, `Probabilidad de impacto: 1 en ${new Intl.NumberFormat('es-MX').format(Math.round(1 / a.sentry.chance))}`)), T(l, `Adding up ${a.sentry.impacts} possible dates, between ${a.sentry.years}. The list is reviewed as new observations arrive.`, `Sumando ${a.sentry.impacts} fechas posibles, entre ${a.sentry.years}. La lista se revisa cuando llegan observaciones nuevas.`), src(sources.watch))
      : row(T(l, 'On NASA\'s list of possible impacts', 'En la lista de NASA de posibles impactos'), esc(T(l, 'No', 'No')), T(l, `As of ${date(sources.retrieved, l)}.`, `Al ${date(sources.retrieved, l)}.`), src(sources.watch)));
  }
  const facts = rows.length ? `<div class="table-wrap"><table class="facts"><thead><tr><th>${T(l, 'Fact', 'Dato')}</th><th>${T(l, 'Value', 'Valor')}</th><th>${T(l, 'Source', 'Fuente')}</th></tr></thead><tbody>\n${rows.join('\n')}\n</tbody></table></div>` : '';
  const gone = !a || o.status === 'unlisted' ? `<p class="note warn">${esc(T(l, `NASA's list no longer holds this asteroid (since ${o.updated}). The record and its number are kept.`, `La lista de NASA ya no incluye este asteroide (desde ${o.updated}). El registro y su número se conservan.`))}</p>` : '';
  const also = a ? asteroidAlso(a) : [];
  const info = meta([
    [T(l, 'Identifier', 'Identificador'), `<span class="id">${id}</span>`],
    [T(l, 'Kind', 'Tipo'), T(l, 'Asteroid', 'Asteroide')],
    [T(l, 'Group', 'Grupo'), T(l, 'Potentially hazardous, for NASA: its orbit comes near Earth\'s and it is large. It does not mean it will hit.', 'Potencialmente peligroso, para la NASA: su órbita pasa cerca de la de la Tierra y es grande. No quiere decir que vaya a chocar.')],
    also.length ? [T(l, 'Other names', 'Otros nombres'), also.map(esc).join(' · ')] : null,
    a ? [T(l, 'Code at JPL', 'Código en JPL'), `<a class="mono" href="${esc(sbdb)}" rel="noopener">${a.spkid}</a>`] : null,
    [T(l, 'List', 'Lista'), `<a href="${href(l, ASTEROIDS_PATH)}">${T(l, 'Asteroids that could be dangerous', 'Asteroides que podrían ser peligrosos')}</a>`],
    [T(l, 'Number issued', 'Número emitido'), `${date(o.registered, l)} · v${o.version}`],
    [T(l, 'Data', 'Datos'), `<a href="/api/v1/objects/${id}.json">JSON</a>`],
    [T(l, 'Fixed address', 'Dirección fija'), `<span class="mono small">omniarch.space/id/${id}</span>`],
  ]);
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [T(l, 'Asteroids', 'Asteroides'), ASTEROIDS_PATH], [id]], title: name, lead, extra: layerBadges(['OBSERVED']) })
    + `<section class="section"><div class="wrap cols even"><div class="stack">${gone}${facts}</div>${info}</div></section>`
    + section(l, T(l, 'Record', 'Registro'), T(l, 'History of this record', 'Historial de este registro'), historyList(history, l) + `<p class="src">${T(l, 'Sources', 'Fuentes')}: ${[sources.list, sources.passes, sources.watch].map((s) => `<a href="${esc(s.page)}" rel="noopener">${esc(s.name)}</a>`).join(' · ')}</p>`, { alt: true });
  return layout({ l, path: `/atlas/${id}/`, title: `${name} · ${id}`, desc: lead, body, current: 'atlas' });
}

export function asteroidJson(o, a, sources, history) {
  const id = objId(o.n);
  return {
    id, class: 'OBJ', kind: 'asteroid', name: a ? asteroidName(a) : o.name, knowledge: ['OBSERVED'], status: o.status, registered: o.registered, updated: o.updated, version: o.version,
    asteroid: a ? {
      group: 'potentially hazardous (NASA)', jpl_code: a.spkid, designation: a.des, other_names: asteroidAlso(a),
      width_m: a.diameter_km ? { value: a.diameter_km * 1000, measured: true } : { low: Number((sizeFromH(a.h)[0] * 1000).toPrecision(3)), high: Number((sizeFromH(a.h)[1] * 1000).toPrecision(3)), measured: false, note: 'Omniarch estimate from the brightness H, for 25% to 5% reflected light.' },
      brightness_h: a.h, albedo: a.albedo, closest_orbit_distance_km: Math.round(a.moid_au * AU_KM), orbit: { a_au: a.a_au, e: a.e, i_deg: a.i_deg, period_years: a.period_years, quality_0_to_9: a.orbit_quality },
      first_seen: a.first_seen, last_seen: a.last_seen,
      passes_next_100_years: (a.passes || []).map((p) => ({ at: p.at, distance_km: Math.round(p.au * AU_KM), min_km: Math.round(p.au_min * AU_KM), max_km: Math.round(p.au_max * AU_KM), speed_km_s: p.km_s })),
      impact_watch: a.sentry ? { on_list: true, chance: a.sentry.chance, possible_impacts: a.sentry.impacts, years: a.sentry.years } : { on_list: false, as_of: sources.retrieved },
      source: { list: sources.list, passes: sources.passes, watch: sources.watch },
    } : null,
    history: history.map((h) => ({ version: h.version, date: h.date, change: JSON.parse(h.change) })),
    url: `${site.url}/atlas/${id}/`, fixed_address: `${site.url}/id/${id}/`,
  };
}

// ---------- stars seen with the naked eye ----------
// Colour from the colour index B−V: blue to red, in plain words.
const colourWord = (bv, l) => (bv == null ? null : bv < 0 ? T(l, 'bluish white', 'blanco azulado') : bv < 0.3 ? T(l, 'white', 'blanca') : bv < 0.6 ? T(l, 'yellowish white', 'blanco amarillento') : bv < 0.8 ? T(l, 'yellow', 'amarilla') : bv < 1.4 ? T(l, 'orange', 'anaranjada') : T(l, 'red', 'roja'));

export function brightStarPage(l, o, s, sources, history) {
  const id = objId(o.n), name = s ? starName(s) : o.name, con = s ? constellation(s, l) : null;
  const ly = s ? plxLy(s.plx) : null;
  const lead = s ? T(l, `A star seen with the naked eye${con ? `, in ${con}` : ''}.${ly ? ` ${round(ly, l, 2)} light-years away.` : ''}`, `Una estrella que se ve a simple vista${con ? `, en ${con}` : ''}.${ly ? ` A ${round(ly, l, 2)} años luz.` : ''}`) : T(l, 'A star.', 'Una estrella.');
  const link_ = (src, text) => `<a href="${esc(src.bib ? refUrl(src.bib) : src.data || src.url)}" rel="noopener">${esc(text)}</a>`;
  const row = (k, v, sub, src) => `<tr><td class="k">${esc(k)}</td><td class="v">${v}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</td><td class="src">${src}</td></tr>`;
  const rows = [];
  if (s) {
    const bsc = link_(sources.stars, 'Hoffleit & Warren (1991)'), hip = link_(sources.parallax, 'van Leeuwen (2007)');
    rows.push(row(T(l, 'Brightness in our sky', 'Brillo en nuestro cielo'), esc(String(s.v).replace('-', '−')), T(l, 'Magnitude: the smaller, the brighter. The naked eye reaches about 6; Sirius, the brightest star, is −1.46.', 'Magnitud: cuanto menor, más brillante. A simple vista se llega a unos 6; Sirio, la estrella más brillante, es −1.46.'), bsc));
    if (s.plx) {
      const good = plxLy(s.plx);
      const d = good ? shown({ v: good, m: s.plx.e ? good - 3261.5638 / (s.plx.v + s.plx.e) : null, p: s.plx.e && s.plx.v > s.plx.e ? 3261.5638 / (s.plx.v - s.plx.e) - good : null }, l) : null;
      rows.push(row(T(l, 'Distance', 'Distancia'), d ? `${esc(d.value)}${d.margin ? ` <small>${esc(d.margin)}</small>` : ''} <small>${T(l, 'light-years', 'años luz')}</small>` : esc(T(l, 'Not well known', 'No se conoce bien')), T(l, `Published as a parallax of ${s.plx.v}${s.plx.e ? ` ± ${s.plx.e}` : ''} thousandths of an arcsecond.${good ? '' : ' The margin is too large for a distance.'}`, `Publicado como paralaje de ${s.plx.v}${s.plx.e ? ` ± ${s.plx.e}` : ''} milésimas de segundo de arco.${good ? '' : ' El margen es demasiado grande para dar una distancia.'}`), hip));
      if (good) { const L = 10 ** (-0.4 * (s.v - 5 * Math.log10(good / 32.6156) - 4.83)); rows.push(row(T(l, 'Light it gives off', 'Luz que emite'), `${esc(round(L, l, 2))} <small>${T(l, 'Suns', 'Soles')}</small>`, T(l, 'Visible light. Omniarch\'s calculation from its brightness and distance (the Sun: 4.83); dust on the way is not counted.', 'Luz visible. Cálculo de Omniarch con su brillo y su distancia (el Sol: 4.83); no cuenta el polvo del camino.'), `${bsc}<br>${hip}`)); }
    }
    if (s.sp || s.bv != null) rows.push(row(T(l, 'Colour and type', 'Color y tipo'), esc([colourWord(s.bv, l), s.sp].filter(Boolean).join(' · ')), s.bv != null ? T(l, `Colour index B−V ${s.bv}.`, `Índice de color B−V ${s.bv}.`) : '', bsc));
    if (con) rows.push(row(T(l, 'Constellation', 'Constelación'), esc(con), T(l, 'From its position and the official boundaries.', 'Por su posición y los límites oficiales.'), link_(sources.constellations, 'Roman (1987)')));
    rows.push(row(T(l, 'Position in the sky', 'Posición en el cielo'), `<span class="mono">${s.ra}°, ${s.dec}°</span>`, T(l, 'Right ascension and declination, J2000.', 'Ascensión recta y declinación, J2000.'), bsc));
  }
  const facts = rows.length ? `<div class="table-wrap"><table class="facts"><thead><tr><th>${T(l, 'Fact', 'Dato')}</th><th>${T(l, 'Value', 'Valor')}</th><th>${T(l, 'Source', 'Fuente')}</th></tr></thead><tbody>\n${rows.join('\n')}\n</tbody></table></div>` : '';
  const also = s ? starAlso(s) : [];
  const info = meta([
    [T(l, 'Identifier', 'Identificador'), `<span class="id">${id}</span>`],
    [T(l, 'Kind', 'Tipo'), T(l, 'Star', 'Estrella')],
    [T(l, 'Inside', 'Dentro de'), `<a href="${href(l, `/atlas/${MILKY_WAY}/`)}">${T(l, 'Milky Way', 'Vía Láctea')}</a>`],
    s && s.iau ? [T(l, 'Official name', 'Nombre oficial'), `${esc(s.iau.name)} <span class="muted small">${T(l, `IAU, ${date(s.iau.adopted, l)}`, `IAU, ${date(s.iau.adopted, l)}`)}</span>`] : null,
    also.length ? [T(l, 'Other names', 'Otros nombres'), also.map(esc).join(' · ')] : null,
    [T(l, 'List', 'Lista'), `<a href="${href(l, BRIGHT_PATH)}">${T(l, 'Naked-eye stars', 'Estrellas a simple vista')}</a>`],
    [T(l, 'Number issued', 'Número emitido'), `${date(o.registered, l)} · v${o.version}`],
    [T(l, 'Data', 'Datos'), `<a href="/api/v1/objects/${id}.json">JSON</a>`],
    [T(l, 'Fixed address', 'Dirección fija'), `<span class="mono small">omniarch.space/id/${id}</span>`],
  ]);
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [T(l, 'Naked-eye stars', 'Estrellas a simple vista'), BRIGHT_PATH], [id]], title: name, lead, extra: layerBadges(['OBSERVED']) })
    + `<section class="section"><div class="wrap cols even"><div class="stack">${facts}</div>${info}</div></section>`
    + section(l, T(l, 'Record', 'Registro'), T(l, 'History of this record', 'Historial de este registro'), historyList(history, l) + `<p class="src">${T(l, 'Sources', 'Fuentes')}: ${[sources.stars, sources.parallax, sources.names, sources.constellations].map((x) => link_(x, x.name)).join(' · ')}</p>`, { alt: true });
  return layout({ l, path: `/atlas/${id}/`, title: `${name} · ${id}`, desc: lead, body, current: 'atlas' });
}

export function brightStarJson(o, s, sources, history) {
  const id = objId(o.n), ly = s ? plxLy(s.plx) : null;
  return {
    id, class: 'OBJ', kind: 'star', name: s ? starName(s) : o.name, knowledge: ['OBSERVED'], status: o.status, registered: o.registered, updated: o.updated, version: o.version,
    naked_eye: s ? { magnitude_v: s.v, b_v: s.bv, spectral_type: s.sp, constellation: s.con, ra_deg: s.ra, dec_deg: s.dec, parallax_mas: s.plx ? { value: s.plx.v, error: s.plx.e } : null, distance_ly: ly ? Number(ly.toPrecision(4)) : null, official_name: s.iau || null, other_names: starAlso(s), hr: s.hr, hd: s.hd, hip: s.hip || null } : null,
    sources, history: history.map((h) => ({ version: h.version, date: h.date, change: JSON.parse(h.change) })),
    url: `${site.url}/atlas/${id}/`, fixed_address: `${site.url}/id/${id}/`,
  };
}

// ---------- comets ----------
export function cometPage(l, o, c, source, history) {
  const id = objId(o.n), name = c ? c.full : o.name;
  const sbdb = c ? `https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=${c.spkid}` : source.page;
  const src = `<a href="${esc(sbdb)}" rel="noopener" title="${esc(source.name)}">JPL SBDB</a>`;
  const row = (k, v, sub, s = src) => `<tr><td class="k">${esc(k)}</td><td class="v">${v}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</td><td class="src">${s}</td></tr>`;
  const next = c ? nextReturn(c) : null, when = c && c.perihelion ? utc(c.perihelion, l) : null;
  let lead = T(l, 'A comet.', 'Un cometa.');
  const rows = [];
  if (c) {
    const every = c.period_years != null ? T(l, `every ${round(c.period_years, l, 3)} years`, `cada ${round(c.period_years, l, 3)} años`) : '';
    lead = c.gone
      ? T(l, `A comet that came back ${every}, now lost or broken up.`, `Un cometa que volvía ${every}; hoy está perdido o se deshizo.`)
      : T(l, `A comet that comes back ${every}.${when ? ` It was last closest to the Sun on ${when.replace(/, \d\d:\d\d UTC$/, '')}` : ''}${next ? `; next, around ${next}.` : '.'}`, `Un cometa que vuelve ${every}.${when ? ` Su último paso cerca del Sol fue el ${when.replace(/, \d\d:\d\d UTC$/, '')}` : ''}${next ? `; el próximo, hacia ${next}.` : '.'}`);
    if (c.period_years != null) rows.push(row(T(l, 'Comes back every', 'Vuelve cada'), `${esc(round(c.period_years, l, 4))} <small>${T(l, 'years', 'años')}</small>`, ''));
    if (when) rows.push(row(T(l, 'Last closest to the Sun', 'Último paso cerca del Sol'), esc(when), T(l, 'By its computed orbit.', 'Según su órbita calculada.')));
    if (next) rows.push(row(T(l, 'Next, around', 'El próximo, hacia'), esc(String(next)), T(l, 'Omniarch\'s estimate: the last pass plus its period, as if no planet pulled it. Planets do, so it can be off by weeks or months.', 'Estimación de Omniarch: el último paso más su periodo, como si ningún planeta lo jalara. Los planetas sí lo jalan, así que puede variar semanas o meses.'), esc(T(l, 'Omniarch calculation', 'Cálculo de Omniarch'))));
    if (c.q_au != null) rows.push(row(T(l, 'Closest it comes to the Sun', 'Lo más cerca que llega del Sol'), esc(kmWords(c.q_au * AU_KM, l)), T(l, `${round(c.q_au, l, 3)} times the Earth–Sun distance.`, `${round(c.q_au, l, 3)} veces la distancia Tierra–Sol.`)));
    if (c.a_au != null && c.e != null && c.e < 1) rows.push(row(T(l, 'Farthest it goes from the Sun', 'Lo más lejos que se va del Sol'), esc(kmWords(c.a_au * (1 + c.e) * AU_KM, l)), T(l, `${round(c.a_au * (1 + c.e), l, 3)} times the Earth–Sun distance. Omniarch's calculation from its orbit.`, `${round(c.a_au * (1 + c.e), l, 3)} veces la distancia Tierra–Sol. Cálculo de Omniarch con su órbita.`)));
    if (c.i_deg != null) rows.push(row(T(l, 'Tilt of its orbit', 'Inclinación de su órbita'), `${esc(round(c.i_deg, l, 4))}°`, c.i_deg > 90 ? T(l, 'Over 90°: it goes around the Sun the other way from the planets.', 'Más de 90°: gira alrededor del Sol al revés que los planetas.') : T(l, 'Against the plane of Earth\'s orbit.', 'Contra el plano de la órbita de la Tierra.')));
    if (c.diameter_km) rows.push(row(T(l, 'Width of its core', 'Ancho de su núcleo'), `${esc(round(c.diameter_km, l, 3))} <small>km</small>`, ''));
    if (c.moid_au != null) rows.push(row(T(l, 'Closest its orbit comes to Earth\'s', 'Lo más que se acerca su órbita a la de la Tierra'), esc(kmWords(c.moid_au * AU_KM, l)), T(l, 'Where the two paths pass closest; not where the two bodies meet.', 'Donde los dos caminos pasan más cerca; no donde se encuentran los dos cuerpos.')));
    if (c.first_seen) rows.push(row(T(l, 'Seen', 'Observado'), esc(T(l, `from ${date(c.first_seen, l)} to ${date(c.last_seen, l)}`, `del ${date(c.first_seen, l)} al ${date(c.last_seen, l)}`)), T(l, 'In the observations its orbit is computed from.', 'En las observaciones con que se calcula su órbita.')));
  }
  const facts = rows.length ? `<div class="table-wrap"><table class="facts"><thead><tr><th>${T(l, 'Fact', 'Dato')}</th><th>${T(l, 'Value', 'Valor')}</th><th>${T(l, 'Source', 'Fuente')}</th></tr></thead><tbody>\n${rows.join('\n')}\n</tbody></table></div>` : '';
  const goneNote = c && c.gone ? `<p class="note warn">${esc(T(l, 'This comet is lost or broke up: the D in its name means so.', 'Este cometa está perdido o se deshizo: eso significa la D de su nombre.'))}</p>` : '';
  const info = meta([
    [T(l, 'Identifier', 'Identificador'), `<span class="id">${id}</span>`],
    [T(l, 'Kind', 'Tipo'), T(l, 'Comet', 'Cometa')],
    c ? [T(l, 'Code at JPL', 'Código en JPL'), `<a class="mono" href="${esc(sbdb)}" rel="noopener">${c.spkid}</a>`] : null,
    [T(l, 'List', 'Lista'), `<a href="${href(l, COMETS_PATH)}">${T(l, 'Comets', 'Cometas')}</a>`],
    [T(l, 'Number issued', 'Número emitido'), `${date(o.registered, l)} · v${o.version}`],
    [T(l, 'Data', 'Datos'), `<a href="/api/v1/objects/${id}.json">JSON</a>`],
    [T(l, 'Fixed address', 'Dirección fija'), `<span class="mono small">omniarch.space/id/${id}</span>`],
  ]);
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [T(l, 'Comets', 'Cometas'), COMETS_PATH], [id]], title: name, lead, extra: layerBadges(['OBSERVED']) })
    + `<section class="section"><div class="wrap cols even"><div class="stack">${goneNote}${facts}</div>${info}</div></section>`
    + section(l, T(l, 'Record', 'Registro'), T(l, 'History of this record', 'Historial de este registro'), historyList(history, l) + `<p class="src">${T(l, 'Source', 'Fuente')}: <a href="${esc(source.page)}" rel="noopener">${esc(source.name)}</a></p>`, { alt: true });
  return layout({ l, path: `/atlas/${id}/`, title: `${name} · ${id}`, desc: lead, body, current: 'atlas' });
}

export function cometJson(o, c, source, history) {
  const id = objId(o.n);
  return {
    id, class: 'OBJ', kind: 'comet', name: c ? c.full : o.name, knowledge: ['OBSERVED'], status: o.status, registered: o.registered, updated: o.updated, version: o.version,
    comet: c ? { designation: c.des, name: c.name, gone: c.gone, jpl_code: c.spkid, period_years: c.period_years, perihelion_au: c.q_au, aphelion_au: c.a_au != null && c.e < 1 ? Number((c.a_au * (1 + c.e)).toPrecision(5)) : null, eccentricity: c.e, tilt_deg: c.i_deg, last_perihelion: c.perihelion, next_return_year: { value: nextReturn(c), note: 'Omniarch estimate from the last pass and the period; planets can shift it by weeks or months.' }, diameter_km: c.diameter_km, moid_au: c.moid_au, first_seen: c.first_seen, last_seen: c.last_seen, orbit_quality: c.orbit_quality, source } : null,
    history: history.map((h) => ({ version: h.version, date: h.date, change: JSON.parse(h.change) })),
    url: `${site.url}/atlas/${id}/`, fixed_address: `${site.url}/id/${id}/`,
  };
}

// ---------- the Messier catalogue ----------
// "2 kpc" → "2 kiloparsecs", in the reader's language and number format.
const pcWords = (published, pc, l) => {
  const [v, u] = (published || `${pc} pc`).split(' ');
  const w = { pc: ['parsecs', 'pársecs'], kpc: ['kiloparsecs', 'kilopársecs'], Mpc: ['megaparsecs', 'megapársecs'] }[u] || [u, u];
  return `${new Intl.NumberFormat(l === 'es' ? 'es-MX' : 'en-US', { maximumFractionDigits: 6 }).format(Number(v))} ${w[l === 'es' ? 1 : 0]}`;
};
// Links to the black holes a galaxy holds.
const holesRow = (l, holes) => (holes && holes.length ? [T(l, holes.length > 1 ? 'Black holes' : 'Black hole', holes.length > 1 ? 'Agujeros negros' : 'Agujero negro'), holes.map((h) => `<a href="${href(l, `/atlas/${objId(h.n)}/`)}">${esc(h.family === 'centre' ? T(l, 'at its centre', 'en su centro') : T(l, 'in it', 'en ella'))}</a> <span class="id">${objId(h.n)}</span>`).join('<br>')] : null);

export function messierPage(l, o, m, source, history, holes = []) {
  const id = objId(o.n), name = m ? messierName(m, l) : o.name, k = m ? messierKind(m) : null, con = m && m.con ? CONS[m.con][l === 'es' ? 'es' : 'en'] : null;
  const ly = m && m.distance ? m.distance.pc * PC_LY : null, lySig = m && m.distance && m.distance.plus == null ? 1 : 2;
  const lead = m ? T(l, `${k.en}${con ? `, in ${con}` : ''}.${ly ? ` ${inWords(ly, l, 'light-years', 'años luz', lySig)} away.` : ''} Number ${m.messier} of Charles Messier's catalogue (1781).`, `${k.es}${con ? `, en ${con}` : ''}.${ly ? ` A ${inWords(ly, l, 'light-years', 'años luz', lySig)}.` : ''} Número ${m.messier} del catálogo de Charles Messier (1781).`) : T(l, 'An object of the Messier catalogue.', 'Un objeto del catálogo Messier.');
  const simbad = m ? `https://simbad.cfa.harvard.edu/simbad/sim-id?Ident=${encodeURIComponent(`M ${m.messier}`)}` : source.url;
  const S = `<a href="${esc(simbad)}" rel="noopener">SIMBAD</a>`;
  const row = (k_, v, sub, s = S) => `<tr><td class="k">${esc(k_)}</td><td class="v">${v}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</td><td class="src">${s}</td></tr>`;
  const rows = [];
  if (m) {
    if (m.distance) {
      const d = m.distance, f = PC_LY, [sc] = scaleOf(d.pc * f), k2 = f / sc;
      // With a margin, as many digits as the margin allows; without one, as many as the study published.
      const sig = distanceDigits(d);
      const s2 = d.plus != null ? shown({ v: d.pc * k2, p: d.plus * k2, m: (d.minus ?? d.plus) * k2 }, l) : { value: round(d.pc * k2, l, sig), margin: '' };
      const how = d.cf4 ? T(l, `Cosmicflows-4 combines, for this galaxy: ${d.cf4.methods.map((x) => CF4_WORDS[x][0]).join(', ')}. Distance modulus ${d.cf4.dm} ± ${d.cf4.e}.`, `Cosmicflows-4 combina, para esta galaxia: ${d.cf4.methods.map((x) => CF4_WORDS[x][1]).join(', ')}. Módulo de distancia ${d.cf4.dm} ± ${d.cf4.e}.`)
        : d.rule === 'best-method' ? T(l, `Published as ${pcWords(d.published, d.pc, l)}. Of ${d.measurements} measurements in SIMBAD, the one made with the most precise kind of method${methodWords(d.method || '', 'en') ? ` (${methodWords(d.method, 'en')})` : ''}, the most recent with a margin.`, `Publicado como ${pcWords(d.published, d.pc, l)}. De ${d.measurements} mediciones en SIMBAD, la hecha con el tipo de método más preciso${methodWords(d.method || '', 'es') ? ` (${methodWords(d.method, 'es')})` : ''}, la más reciente con margen.`) : null;
      rows.push(row(T(l, 'Distance', 'Distancia'), `${esc(s2.value)}${s2.margin ? ` <small>${esc(s2.margin)}</small>` : ''} <small>${esc(unitWords(sc, l, 'light-years', 'años luz'))}</small>`, how || T(l, `Published as ${pcWords(d.published, d.pc, l)}. ${d.measurements === 1 ? 'The only measurement in SIMBAD.' : `Of ${d.measurements} measurements in SIMBAD, the most recent${d.plus != null ? ' that gives a margin' : ''}.`}`, `Publicado como ${pcWords(d.published, d.pc, l)}. ${d.measurements === 1 ? 'La única medición en SIMBAD.' : `De ${d.measurements} mediciones en SIMBAD, la más reciente${d.plus != null ? ' que da margen' : ''}.`}`), `<a href="${esc(refUrl(d.bib))}" rel="noopener">${esc(citation(d.bib))}</a>`));
    }
    if (m.v != null) rows.push(row(T(l, 'Brightness in our sky', 'Brillo en nuestro cielo'), esc(String(m.v).replace('-', '−')), T(l, 'Magnitude: the smaller, the brighter; the naked eye reaches about 6.', 'Magnitud: cuanto menor, más brillante; a simple vista se llega a unos 6.')));
    if (m.size_arcmin) rows.push(row(T(l, 'Apparent size', 'Tamaño aparente'), `${esc(m.size_arcmin.map((x) => round(x, l, 3)).join(' × '))} <small>${T(l, 'arcminutes', 'minutos de arco')}</small>`, T(l, 'The full Moon is about 31.', 'La Luna llena mide unos 31.')));
    if (ly && m.size_arcmin) { const w = 2 * ly * Math.tan((m.size_arcmin[0] / 60 / 2) * Math.PI / 180); rows.push(row(T(l, 'Real width', 'Ancho real'), `${esc(inWords(w, l, 'light-years', 'años luz', lySig))}`, T(l, 'Omniarch\'s calculation from its apparent size and distance.', 'Cálculo de Omniarch con su tamaño aparente y su distancia.'), esc(T(l, 'Omniarch calculation', 'Cálculo de Omniarch')))); }
    if (con) rows.push(row(T(l, 'Constellation', 'Constelación'), esc(con), T(l, 'From its position and the official boundaries.', 'Por su posición y los límites oficiales.'), `<a href="https://ui.adsabs.harvard.edu/abs/1987PASP...99..695R" rel="noopener">Roman (1987)</a>`));
    if (m.morph) rows.push(row(T(l, 'Shape class', 'Clase de forma'), `<span class="mono">${esc(m.morph)}</span>`, T(l, 'S: spiral. E: elliptical. S0: lens-shaped. I: irregular.', 'S: espiral. E: elíptica. S0: lenticular. I: irregular.')));
    rows.push(row(T(l, 'Position in the sky', 'Posición en el cielo'), `<span class="mono">${round(m.ra, l, 6)}°, ${round(m.dec, l, 6).replace('-', '−')}°</span>`, T(l, 'Right ascension and declination, J2000.', 'Ascensión recta y declinación, J2000.')));
  }
  const facts = rows.length ? `<div class="table-wrap"><table class="facts"><thead><tr><th>${T(l, 'Fact', 'Dato')}</th><th>${T(l, 'Value', 'Valor')}</th><th>${T(l, 'Source', 'Fuente')}</th></tr></thead><tbody>\n${rows.join('\n')}\n</tbody></table></div>` : '';
  const also = m ? messierAlso(m).filter((x) => x !== name) : [];
  const info = meta([
    [T(l, 'Identifier', 'Identificador'), `<span class="id">${id}</span>`],
    [T(l, 'Kind', 'Tipo'), esc(k ? k[l === 'es' ? 'es' : 'en'] : o.kind)],
    k && k.kind !== 'galaxy' ? [T(l, 'Inside', 'Dentro de'), `<a href="${href(l, `/atlas/${MILKY_WAY}/`)}">${T(l, 'Milky Way', 'Vía Láctea')}</a>`] : null,
    holesRow(l, holes),
    also.length ? [T(l, 'Other names', 'Otros nombres'), also.map(esc).join(' · ')] : null,
    [T(l, 'List', 'Lista'), `<a href="${href(l, MESSIER_PATH)}">${T(l, 'The Messier catalogue', 'El catálogo Messier')}</a>`],
    [T(l, 'Number issued', 'Número emitido'), `${date(o.registered, l)} · v${o.version}`],
    [T(l, 'Data', 'Datos'), `<a href="/api/v1/objects/${id}.json">JSON</a>`],
    [T(l, 'Fixed address', 'Dirección fija'), `<span class="mono small">omniarch.space/id/${id}</span>`],
  ]);
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], ['Messier', MESSIER_PATH], [id]], title: name, lead, extra: layerBadges(['OBSERVED']) })
    + `<section class="section"><div class="wrap cols even"><div class="stack">${facts}</div>${info}</div></section>`
    + section(l, T(l, 'Record', 'Registro'), T(l, 'History of this record', 'Historial de este registro'), historyList(history, l) + `<p class="src">${T(l, 'Source', 'Fuente')}: <a href="${esc(source.url)}" rel="noopener">${esc(source.name)}</a></p>`, { alt: true });
  return layout({ l, path: `/atlas/${id}/`, title: `${name} · ${id}`, desc: lead, body, current: 'atlas' });
}

export function messierJson(o, m, source, history, holes = []) {
  const id = objId(o.n);
  return {
    id, class: 'OBJ', kind: o.kind, name: m ? messierName(m, 'en') : o.name, knowledge: ['OBSERVED'], status: o.status, registered: o.registered, updated: o.updated, version: o.version,
    messier: m ? { number: m.messier, simbad_name: m.simbad, simbad_kind: m.otype, kind: messierKind(m).en, names: messierAlso(m), constellation: m.con, ra_deg: m.ra, dec_deg: m.dec, magnitude_v: m.v, size_arcmin: m.size_arcmin, shape_class: m.morph, distance: m.distance ? { parsecs: m.distance.pc, plus: m.distance.plus, minus: m.distance.minus, light_years: Number((m.distance.pc * PC_LY).toPrecision(4)), method: m.distance.method, source: { name: citation(m.distance.bib), url: refUrl(m.distance.bib) }, measurements_in_simbad: m.distance.measurements } : null, source } : null,
    black_holes: holes.map((h) => objId(h.n)),
    history: history.map((h) => ({ version: h.version, date: h.date, change: JSON.parse(h.change) })),
    url: `${site.url}/atlas/${id}/`, fixed_address: `${site.url}/id/${id}/`,
  };
}

// ---------- the dwarf planets ----------
// "Tombaugh, C. W." → "C. W. Tombaugh"; several names joined.
const people = (who, l) => {
  const names = [...String(who || '').matchAll(/([^,]+),\s*((?:[A-Z][a-z]?\.\s?(?:-?[A-Z]\.\s?)*)+)/g)].map((m) => `${m[2].trim()} ${m[1].trim()}`);
  if (!names.length) return who || '';
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} ${T(l, 'and', 'y')} ${names[names.length - 1]}`;
};
const sci = (v, l, sig = 4) => { const e = Math.floor(Math.log10(Math.abs(v))), m = v / 10 ** e; return `${round(m, l, sig)} × 10<sup>${e}</sup>`; };
// "(4.006 ± 0.040) × 10²¹": the margin with as many decimals as the published value.
const sciPm = (v, pm, l) => { const e = Math.floor(Math.log10(Math.abs(v))), m = Number((v / 10 ** e).toPrecision(6)), d = (String(m).split('.')[1] || '').length, f = nf(l, d); return `(${f.format(m)} ± ${f.format(pm / 10 ** e)}) × 10<sup>${e}</sup>`; };

export function dwarfPage(l, o, d, info, history, moons = []) {
  const id = objId(o.n), name = d ? dwarfName(d, l) : o.name;
  const sbdb = d ? `https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=${d.number}` : info.source.url;
  const S = `<a href="${esc(sbdb)}" rel="noopener">JPL</a>`;
  const cite = (s) => `<a href="${esc(s.url)}" rel="noopener">${esc(s.name.replace(/, .*$/, '').replace(/^JPL Small-Body Database$/, 'JPL').replace(/^JPL Horizons$/, 'JPL Horizons'))}</a>`;
  const row = (k, v, sub, s = S) => `<tr><td class="k">${esc(k)}</td><td class="v">${v}${sub ? `<span class="sub">${sub}</span>` : ''}</td><td class="src">${s}</td></tr>`;
  const rows = [];
  let lead = T(l, 'A dwarf planet.', 'Un planeta enano.');
  if (d) {
    const years = d.orbit.period_days / 365.25, ysig = digitsOf(d.orbit.period_days);
    const where = d.number === 1 ? T(l, 'in the asteroid belt, between Mars and Jupiter', 'en el cinturón de asteroides, entre Marte y Júpiter') : T(l, 'beyond Neptune', 'más allá de Neptuno');
    const found = d.discovery.date ? Number(d.discovery.date.slice(0, 4)) : null;
    lead = T(l, `A dwarf planet ${where}. It goes around the Sun every ${round(years, l, ysig)} years.${found ? ` Found in ${found}.` : ''}`, `Un planeta enano ${where}. Da la vuelta al Sol cada ${round(years, l, ysig)} años.${found ? ` Descubierto en ${found}.` : ''}`);
    const z = d.size, moonKm = 2 * info.moon.radius_km;
    // As published: as many decimals as the value or its margin was given with (939.4 ± 0.2, not 939.40 ± 0.20).
    const dec = Math.max(...[z.km, z.pm].map((x) => (String(x).split('.')[1] || '').length)), f = nf(l, dec);
    const sz = { value: f.format(z.km), margin: `± ${f.format(z.pm)}` };
    const label = z.what === 'longest' ? T(l, 'Longest side', 'Lado más largo') : z.what === 'equator' ? T(l, 'Width at its equator', 'Ancho en su ecuador') : T(l, 'Width', 'Ancho');
    const half = z.what === 'diameter' && d.number !== 1 ? T(l, ` Twice its published radius, ${round(z.km / 2, l, 5)} ± ${round(z.pm / 2, l, 2)} km.`, ` El doble de su radio publicado, ${round(z.km / 2, l, 5)} ± ${round(z.pm / 2, l, 2)} km.`) : '';
    const shape = z.what === 'longest' ? T(l, ' It is shaped like a flattened egg.', ' Tiene forma de huevo aplastado.') : '';
    rows.push(row(label, `${z.at_least ? T(l, 'at least ', 'al menos ') : ''}${esc(sz.value)} <small>${esc(sz.margin)}</small> <small>km</small>`, esc(T(l, `The Moon measures ${round(moonKm, l, 4)} km.`, `La Luna mide ${round(moonKm, l, 4)} km.`) + half + shape), cite(z.source)));
    if (d.mass) {
      const mk = moonKg(info), pct = (d.mass.kg / mk) * 100;
      const pub = d.mass.from_gm ? T(l, `${sci(d.mass.kg, l, 4)} kg, calculated by Omniarch from the gravity JPL publishes.`, `${sci(d.mass.kg, l, 4)} kg, calculado por Omniarch con la gravedad que publica JPL.`) : T(l, `Published as ${sciPm(d.mass.kg, d.mass.pm, l)} kg.`, `Publicada como ${sciPm(d.mass.kg, d.mass.pm, l)} kg.`);
      const both = d.mass.with_moon ? T(l, ' Eris and its moon Dysnomia together.', ' Eris y su luna Disnomia juntas.') : '';
      rows.push(row(T(l, 'Mass', 'Masa'), `${esc(round(pct, l, 3))} % <small>${T(l, 'of the Moon\'s mass', 'de la masa de la Luna')}</small>`, pub + esc(both), cite(d.mass.source)));
    }
    rows.push(row(T(l, 'Goes around the Sun every', 'Da la vuelta al Sol cada'), `${esc(round(years, l, ysig))} <small>${T(l, 'years', 'años')}</small>`, esc(T(l, `${new Intl.NumberFormat(l === 'es' ? 'es-MX' : 'en-US').format(d.orbit.period_days)} days, as JPL publishes it.`, `${new Intl.NumberFormat(l === 'es' ? 'es-MX' : 'en-US').format(d.orbit.period_days)} días, como lo publica JPL.`))));
    rows.push(row(T(l, 'Closest to the Sun', 'Lo más cerca del Sol'), esc(kmWords(d.orbit.q_au * AU_KM, l)), esc(T(l, `${round(d.orbit.q_au, l, 3)} times the Earth–Sun distance.`, `${round(d.orbit.q_au, l, 3)} veces la distancia Tierra–Sol.`))));
    rows.push(row(T(l, 'Farthest from the Sun', 'Lo más lejos del Sol'), esc(kmWords(d.orbit.ad_au * AU_KM, l)), esc(T(l, `${round(d.orbit.ad_au, l, 3)} times the Earth–Sun distance.`, `${round(d.orbit.ad_au, l, 3)} veces la distancia Tierra–Sol.`))));
    rows.push(row(T(l, 'Tilt of its orbit', 'Inclinación de su órbita'), `${esc(round(d.orbit.i_deg, l, 3))}°`, esc(T(l, 'Against the plane of Earth\'s orbit.', 'Contra el plano de la órbita de la Tierra.'))));
    if (d.rotation_hours) {
      const r = d.rotation_hours, h = r.v;
      const v = r.days ? `${esc(round(r.days, l, 3))} <small>${T(l, 'days', 'días')}</small>` : h > 48 ? `${esc(round(h / 24, l, 3))} <small>${T(l, 'days', 'días')}</small>` : `${esc(round(h, l, 4))} <small>${T(l, 'hours', 'horas')}</small>`;
      const sub = r.locked ? T(l, 'It turns once each time its moon goes around it, so it always shows the moon the same face. JPL\'s record still says 25.9 hours.', 'Gira una vez por cada vuelta de su luna, así que siempre le muestra la misma cara. El registro de JPL aún dice 25.9 horas.') : h > 48 ? T(l, `${round(h, l, 5)} hours.`, `${round(h, l, 5)} horas.`) : '';
      rows.push(row(T(l, 'It turns once every', 'Gira una vez cada'), v, esc(sub), cite(r.source)));
    }
    const moonList = moons.length ? moons.map((m) => `<a href="${href(l, `/atlas/${objId(m.n)}/`)}">${esc(m.name)}</a>`).join(', ') : '';
    rows.push(row(T(l, 'Moons', 'Lunas'), esc(String(d.moons)), moonList ? T(l, 'In the Atlas: ', 'En el Atlas: ') + moonList + '.' : ''));
    if (d.discovery.date) {
      const [y, mo, dd] = d.discovery.date.split('-'), when = date(`${y}-${String(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(mo) + 1).padStart(2, '0')}-${dd}`, l);
      rows.push(row(T(l, 'Discovered', 'Descubierto'), esc(when), esc(`${people(d.discovery.who, l)}${d.discovery.where ? T(l, `, at ${d.discovery.where}`, `, en ${d.discovery.where}`) : ''}.`)));
    }
  }
  const facts = rows.length ? `<div class="table-wrap"><table class="facts"><thead><tr><th>${T(l, 'Fact', 'Dato')}</th><th>${T(l, 'Value', 'Valor')}</th><th>${T(l, 'Source', 'Fuente')}</th></tr></thead><tbody>\n${rows.join('\n')}\n</tbody></table></div>` : '';
  const also = d ? dwarfAlso(d).filter((x) => x !== name && x !== d.name) : [];
  const info2 = meta([
    [T(l, 'Identifier', 'Identificador'), `<span class="id">${id}</span>`],
    [T(l, 'Kind', 'Tipo'), T(l, 'Dwarf planet', 'Planeta enano')],
    [T(l, 'Goes around', 'Gira alrededor de'), `<a href="${href(l, `/atlas/${objId(10)}/`)}">${T(l, 'the Sun', 'el Sol')}</a>`],
    d ? [T(l, 'Minor planet number', 'Número de planeta menor'), `<a class="mono" href="${esc(sbdb)}" rel="noopener">${d.number}</a>`] : null,
    also.length ? [T(l, 'Other names', 'Otros nombres'), also.map(esc).join(' · ')] : null,
    [T(l, 'List', 'Lista'), `<a href="${href(l, DWARFS_PATH)}">${T(l, 'Dwarf planets', 'Planetas enanos')}</a>`],
    [T(l, 'Number issued', 'Número emitido'), `${date(o.registered, l)} · v${o.version}`],
    [T(l, 'Data', 'Datos'), `<a href="/api/v1/objects/${id}.json">JSON</a>`],
    [T(l, 'Fixed address', 'Dirección fija'), `<span class="mono small">omniarch.space/id/${id}</span>`],
  ]);
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [T(l, 'Dwarf planets', 'Planetas enanos'), DWARFS_PATH], [id]], title: name, lead, extra: layerBadges(['OBSERVED']) })
    + `<section class="section"><div class="wrap cols even"><div class="stack">${facts}</div>${info2}</div></section>`
    + section(l, T(l, 'Record', 'Registro'), T(l, 'History of this record', 'Historial de este registro'), historyList(history, l) + `<p class="src">${T(l, 'Source', 'Fuente')}: <a href="${esc(info.source.url)}" rel="noopener">${esc(info.source.name)}</a></p>`, { alt: true });
  return layout({ l, path: `/atlas/${id}/`, title: `${name} · ${id}`, desc: lead, body, current: 'atlas' });
}

export function dwarfJson(o, d, info, history) {
  const id = objId(o.n);
  return {
    id, class: 'OBJ', kind: 'dwarf', name: d ? dwarfName(d, 'en') : o.name, knowledge: ['OBSERVED'], status: o.status, registered: o.registered, updated: o.updated, version: o.version,
    dwarf_planet: d ? { ...d, mass_in_moons: d.mass ? Number((d.mass.kg / moonKg(info)).toPrecision(4)) : null } : null,
    sources: { record: info.source, list: info.list },
    history: history.map((h) => ({ version: h.version, date: h.date, change: JSON.parse(h.change) })),
    url: `${site.url}/atlas/${id}/`, fixed_address: `${site.url}/id/${id}/`,
  };
}

// ---------- the NGC and IC catalogues ----------
// Where OpenNGC took a value: a link to that source's record of the object when there is one.
const ngcSrc = (d, field, info) => {
  const code = d.src && d.src[field], q = encodeURIComponent(d.name.replace(' ', ''));
  const link = { 1: ['NED', `https://ned.ipac.caltech.edu/byname?objname=${q}`], 2: ['SIMBAD', `https://simbad.cfa.harvard.edu/simbad/sim-id?Ident=${encodeURIComponent(d.name)}`], 3: ['HyperLeda', `http://leda.univ-lyon1.fr/ledacat.cgi?o=${q}`] }[code];
  const [label, url] = link || [code === 99 ? 'OpenNGC' : (info.value_sources && info.value_sources[code]) || 'OpenNGC', info.source.url];
  return `<a href="${esc(url)}" rel="noopener" title="${esc(T('en', 'Through OpenNGC', 'A través de OpenNGC'))}">${esc(label.replace(/^HEASARC /, 'HEASARC ').replace(/^Harold Corwin.*$/, 'Corwin'))}</a>`;
};
const HUBBLE_WORDS = (h, l) => { const s = String(h || ''); const w = /^E/.test(s) ? T(l, 'elliptical', 'elíptica') : /^S0/.test(s) ? T(l, 'lens-shaped', 'lenticular') : /^SB/.test(s) ? T(l, 'barred spiral', 'espiral con barra') : /^SAB/.test(s) ? T(l, 'spiral with a weak bar', 'espiral con barra débil') : /^S/.test(s) ? T(l, 'spiral', 'espiral') : /^I/.test(s) ? T(l, 'irregular', 'irregular') : ''; return w; };

export function ngcPage(l, o, d, info, history, holes = []) {
  const id = objId(o.n), k = d ? ngcType(d) : null;
  const common = d && d.common && d.common[0] ? (l === 'es' ? commonEs(d.common[0]) : d.common[0]) : null;
  const name = d ? (common ? `${common}` : d.name) : o.name;
  const con = d && d.con && CONS[d.con] ? CONS[d.con][l === 'es' ? 'es' : 'en'] : null;
  const cat = d && d.name.startsWith('NGC') ? T(l, 'the New General Catalogue (1888)', 'el Nuevo Catálogo General (1888)') : T(l, 'the Index Catalogue (1895, 1908)', 'el Catálogo Índice (1895, 1908)');
  const lead = d ? T(l, `${k.en}${con ? `, in ${con}` : ''}. ${d.name} in ${cat}.`, `${k.es}${con ? `, en ${con}` : ''}. ${d.name} en ${cat}.`) : T(l, 'An object of the NGC or IC catalogue.', 'Un objeto del catálogo NGC o IC.');
  const row = (k_, v, sub, s) => `<tr><td class="k">${esc(k_)}</td><td class="v">${v}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</td><td class="src">${s}</td></tr>`;
  const rows = [];
  if (d) {
    const mag = d.v ?? d.b, band = d.v != null ? 'V-Mag' : 'B-Mag';
    if (mag != null) rows.push(row(T(l, 'Brightness in our sky', 'Brillo en nuestro cielo'), esc(String(mag).replace('-', '−')), T(l, `Magnitude${d.v == null ? ' in blue light' : ''}: the smaller, the brighter; the naked eye reaches about 6.`, `Magnitud${d.v == null ? ' en luz azul' : ''}: cuanto menor, más brillante; a simple vista se llega a unos 6.`), ngcSrc(d, band, info)));
    if (d.size && d.size[0] != null) rows.push(row(T(l, 'Apparent size', 'Tamaño aparente'), `${esc([d.size[0], d.size[1]].filter((x) => x != null).map((x) => round(x, l, 4)).join(' × '))} <small>${T(l, 'arcminutes', 'minutos de arco')}</small>`, T(l, 'The full Moon is about 31.', 'La Luna llena mide unos 31.'), ngcSrc(d, 'MajAx', info)));
    if (d.cf4) {
      // Distance modulus → light-years; the margin from the modulus's, both sides.
      const pc = 10 ** ((d.cf4.dm + 5) / 5), lyv = pc * PC_LY, [sc] = scaleOf(lyv), k2 = PC_LY / sc;
      const sh = shown({ v: pc * k2, p: pc * (10 ** (d.cf4.e / 5) - 1) * k2, m: pc * (1 - 10 ** (-d.cf4.e / 5)) * k2 }, l);
      const cf = `<a href="${esc(info.distances.url)}" rel="noopener">${esc(citation(info.distances.bib))}</a>`;
      rows.push(row(T(l, 'Distance', 'Distancia'), `${esc(sh.value)}${sh.margin ? ` <small>${esc(sh.margin)}</small>` : ''} <small>${esc(unitWords(sc, l, 'light-years', 'años luz'))}</small>`, T(l, `Cosmicflows-4 combines, for this galaxy: ${d.cf4.methods.map((x) => CF4_WORDS[x][0]).join(', ')}. Distance modulus ${d.cf4.dm} ± ${d.cf4.e}.`, `Cosmicflows-4 combina, para esta galaxia: ${d.cf4.methods.map((x) => CF4_WORDS[x][1]).join(', ')}. Módulo de distancia ${d.cf4.dm} ± ${d.cf4.e}.`), cf));
      if (d.size && d.size[0] != null) { const w = 2 * lyv * Math.tan(((d.size[0] / 60 / 2) * Math.PI) / 180); rows.push(row(T(l, 'Real width', 'Ancho real'), esc(inWords(w, l, 'light-years', 'años luz', 2)), T(l, 'Omniarch\'s calculation from its apparent size and distance.', 'Cálculo de Omniarch con su tamaño aparente y su distancia.'), esc(T(l, 'Omniarch calculation', 'Cálculo de Omniarch')))); }
    }
    if (d.rv != null && d.kind === 'galaxy') rows.push(row(d.rv >= 0 ? T(l, 'Moving away from us at', 'Se aleja de nosotros a') : T(l, 'Coming towards us at', 'Se acerca a nosotros a'), `${esc(new Intl.NumberFormat(l === 'es' ? 'es-MX' : 'en-US').format(Math.abs(d.rv)))} <small>km/s</small>`, T(l, 'Measured from the shift of its light. Seen from the Sun.', 'Medido por el corrimiento de su luz. Visto desde el Sol.'), ngcSrc(d, 'RadVel', info)));
    if (d.hubble && d.kind === 'galaxy') { const w = HUBBLE_WORDS(d.hubble, l); rows.push(row(T(l, 'Shape class', 'Clase de forma'), `<span class="mono">${esc(d.hubble)}</span>`, w ? T(l, `Its shape: ${w}.`, `Su forma: ${w}.`) : '', ngcSrc(d, 'Hubble', info))); }
    if (con) rows.push(row(T(l, 'Constellation', 'Constelación'), esc(con), '', `<a href="${esc(info.source.url)}" rel="noopener">OpenNGC</a>`));
    rows.push(row(T(l, 'Position in the sky', 'Posición en el cielo'), `<span class="mono">${round(d.ra, l, 6)}°, ${round(d.dec, l, 6).replace('-', '−')}°</span>`, T(l, 'Right ascension and declination, J2000.', 'Ascensión recta y declinación, J2000.'), ngcSrc(d, 'RA', info)));
  }
  const facts = rows.length ? `<div class="table-wrap"><table class="facts"><thead><tr><th>${T(l, 'Fact', 'Dato')}</th><th>${T(l, 'Value', 'Valor')}</th><th>${T(l, 'Source', 'Fuente')}</th></tr></thead><tbody>\n${rows.join('\n')}\n</tbody></table></div>` : '';
  const also = d ? [...(common && common !== d.name ? [d.name] : []), ...(d.also || []), ...(d.common || []).filter((x) => x !== common), ...(d.ids || [])].filter((x, i, all) => x && x !== name && all.indexOf(x) === i) : [];
  const info2 = meta([
    [T(l, 'Identifier', 'Identificador'), `<span class="id">${id}</span>`],
    [T(l, 'Kind', 'Tipo'), esc(k ? k[l === 'es' ? 'es' : 'en'] : o.kind)],
    also.length ? [T(l, 'Other names', 'Otros nombres'), also.map(esc).join(' · ')] : null,
    holesRow(l, holes),
    [T(l, 'List', 'Lista'), `<a href="${href(l, NGC_PATH)}">${T(l, 'NGC and IC', 'NGC e IC')}</a>`],
    [T(l, 'Number issued', 'Número emitido'), `${date(o.registered, l)} · v${o.version}`],
    [T(l, 'Data', 'Datos'), `<a href="/api/v1/objects/${id}.json">JSON</a>`],
    [T(l, 'Licence of these data', 'Licencia de estos datos'), `<a href="${NGC_LICENCE.url}" rel="noopener">${NGC_LICENCE.name}</a>`],
    [T(l, 'Fixed address', 'Dirección fija'), `<span class="mono small">omniarch.space/id/${id}</span>`],
  ]);
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], ['NGC · IC', NGC_PATH], [id]], title: name, lead, extra: layerBadges(['OBSERVED']) })
    + `<section class="section"><div class="wrap cols even"><div class="stack">${facts}<p class="src">${T(l, 'Values from', 'Valores de')} <a href="${esc(info.source.url)}" rel="noopener">OpenNGC</a> (Mattia Verga), ${T(l, 'release', 'versión')} ${esc(info.source.release)}, ${T(l, 'which takes each one from the source named beside it. Shared under', 'que toma cada uno de la fuente que se nombra a su lado. Se comparten con licencia')} <a href="${NGC_LICENCE.url}" rel="noopener">${NGC_LICENCE.name}</a>.</p></div>${info2}</div></section>`
    + section(l, T(l, 'Record', 'Registro'), T(l, 'History of this record', 'Historial de este registro'), historyList(history, l) + `<p class="src">${T(l, 'Source', 'Fuente')}: <a href="${esc(info.source.url)}" rel="noopener">${esc(info.source.name)}</a></p>`, { alt: true });
  return layout({ l, path: `/atlas/${id}/`, title: `${name} · ${id}`, desc: lead, body, current: 'atlas' });
}

export function ngcJson(o, d, info, history, holes = []) {
  const id = objId(o.n);
  return {
    id, class: 'OBJ', kind: o.kind, name: d ? (d.common && d.common[0]) || d.name : o.name, knowledge: ['OBSERVED'], status: o.status, registered: o.registered, updated: o.updated, version: o.version,
    ngc: d ? { ...d, kind_words: ngcType(d).en, value_source_codes: info.value_sources } : null,
    black_holes: holes.map((h) => objId(h.n)), source: info.source, licence: NGC_LICENCE,
    history: history.map((h) => ({ version: h.version, date: h.date, change: JSON.parse(h.change) })),
    url: `${site.url}/atlas/${id}/`, fixed_address: `${site.url}/id/${id}/`,
  };
}
