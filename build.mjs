#!/usr/bin/env node
// OMNIARCH site generator. No dependencies: `node build.mjs` turns /content into /dist.
import { mkdir, rm, writeFile, cp, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { site, layers, states, divisions, stages } from './content/site.mjs';
import { documents, simulations, docTypes, categories, protocolStates, plannedProtocols } from './content/documents.mjs';
import { objects, sources } from './content/objects.mjs';
import { earth, institutions, records } from './content/earth.mjs';
import { METHODS, LIKE_EARTH, NEAR_KINDS, NEAR_SOURCE } from './src/words.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, 'dist');
const LANGS = ['en', 'es'];
const BUILT = new Date().toISOString();

// ---------- helpers ----------
import { esc, tr, L, href, num, inline, date, classOf, data, layout, head, section, layerBadges, stateBadge, SECURITY } from './src/render.mjs';
import { HAND, groupOf } from './src/galaxies.mjs';
import { BH_HAND, BH_METHODS, BH_SOURCES, BH_PATH, middle, distLy } from './src/blackholes.mjs';
import { MISSIONS_PATH, DSN_SOURCE, HORIZONS_SOURCE } from './src/missions.mjs';
const ISS_PATH = '/observatory/iss/';
import { MOONS_PATH, PLANETS, MOON_HAND } from './src/moons.mjs';
import { ASTEROIDS_PATH, AU_KM, LD_KM } from './src/asteroids.mjs';
import { SKY_PATH, METEORS_PATH, SHOWER_ES, whereEs, whereEn } from './src/sky.mjs';
import { BRIGHT_PATH, CONS } from './src/bright.mjs';
import { COMETS_PATH, nextReturn } from './src/comets.mjs';
import { MESSIER_PATH, COMMON as MESSIER_NAMES, KINDS as MESSIER_KINDS } from './src/messier.mjs';
import { DWARFS_PATH, DWARF_NAMES, digitsOf } from './src/dwarfs.mjs';
import { NGC_PATH, NGC_TYPES, commonEs } from './src/ngc.mjs';
import { missions as missionTexts } from './content/missions.mjs';
const json = (x) => JSON.stringify(x, null, 2);

const catalog = JSON.parse(await readFile(join(ROOT, 'content/catalog-stats.json'), 'utf8'));
const big = (n, l) => new Intl.NumberFormat(l === 'es' ? 'es-MX' : 'en-US').format(n);
// Nearby stars: the dated copy of the source table. Totals come from the live service once it has loaded the copy.
const nearbyRaw = await readFile(join(ROOT, 'content/neighbours.json'), 'utf8');
const nearby = JSON.parse(nearbyRaw);
// Earth's name system: totals from the live service, if it has checked at least once.
const namesStats = existsSync(join(ROOT, 'content/names-stats.json')) ? JSON.parse(await readFile(join(ROOT, 'content/names-stats.json'), 'utf8')) : null;
const near = { objects: catalog.neighbours || nearby.objects.length, systems: catalog.systems || new Set(nearby.objects.map((o) => o.sys)).size, planets: catalog.neighbours_with_planets ?? null };
// Nearby galaxies: the dated copy of the source table, and its families counted from it.
const galaxyRaw = await readFile(join(ROOT, 'content/galaxies.json'), 'utf8');
const galaxySnap = JSON.parse(galaxyRaw);
const gal = (() => {
  const hostOf = new Map(galaxySnap.objects.map((o) => [o.key, o.host]));
  const fam = galaxySnap.objects.map((o) => groupOf(o.key, hostOf));
  return { count: galaxySnap.objects.length, mw: fam.filter((f) => f === 'mw').length - 1, m31: fam.filter((f) => f === 'm31').length - 1, other: fam.filter((f) => f === 'other').length };
})();
// The Local Group and the five galaxies registered by hand link to the list.
const GALAXY_LIST = new Set(['OMN-OBJ-00000002', ...Object.values(HAND).map((h) => `OMN-OBJ-${String(h.n).padStart(8, '0')}`)]);
// Black holes with measured masses: the dated copy, and its families counted from it.
const bhRaw = await readFile(join(ROOT, 'content/black-holes.json'), 'utf8');
const bhSnap = JSON.parse(bhRaw);
const bh = (() => {
  const all = bhSnap.objects, mass = (o) => middle(o.mass, true), top = (o) => (o.mass.v != null ? o.mass.v : o.mass.hi);
  const of = (f) => all.filter((o) => o.family === f);
  return {
    count: all.length, centre: of('centre').length, star: of('star').length, merger: of('merger').length,
    heaviest: all.reduce((a, b) => (mass(b) > mass(a) ? b : a)), nearest: all.reduce((a, b) => (distLy(b.dist) < distLy(a.dist) ? b : a)),
    gap: [Math.max(...[...of('star'), ...of('merger')].map(top)), Math.min(...of('centre').map(mass))],
  };
})();
// Space missions: the dated copy of the checked list, with the words of content/missions.mjs.
const missionsRaw = await readFile(join(ROOT, 'content/missions.json'), 'utf8');
const missionSnap = JSON.parse(missionsRaw);
// Moons: the dated copy of JPL's two tables, counted by planet.
const moonsRaw = await readFile(join(ROOT, 'content/moons.json'), 'utf8');
const moonSnap = JSON.parse(moonsRaw);
const moonCount = (p) => moonSnap.moons.filter((m) => m.planet === p).length;
const MOON_LIST = new Map(Object.entries(PLANETS).filter(([, x]) => x.n).map(([p, x]) => [`OMN-OBJ-${String(x.n).padStart(8, '0')}`, p]));
// Asteroids that could be dangerous: the dated copy of JPL's three services.
const asteroidsRaw = await readFile(join(ROOT, 'content/asteroids.json'), 'utf8');
const astSnap = JSON.parse(asteroidsRaw);
// Calendar of the sky: NASA's eclipse and Moon-phase tables, as a dated copy.
const skyRaw = await readFile(join(ROOT, 'content/sky.json'), 'utf8');
const skySnap = JSON.parse(skyRaw);
// Eclipses and phases for the browser: compact, both languages; the browser keeps only what is still to come.
const skyData = (l) => ({
  eclipses: skySnap.eclipses.map((e) => [e.date, e.td, e.sun ? 1 : 0, e.type, e.duration, l === 'es' ? whereEs(e.where) : whereEn(e.where)]),
  phases: skySnap.phases.map((p) => [p.at, p.phase, p.eclipse]),
});
// Stars seen with the naked eye: the dated copy of the bright-star tables.
const brightRaw = await readFile(join(ROOT, 'content/bright.json'), 'utf8');
const brightSnap = JSON.parse(brightRaw);
// Comets: the dated copy of JPL's numbered periodic comets.
const cometsRaw = await readFile(join(ROOT, 'content/comets.json'), 'utf8');
const cometSnap = JSON.parse(cometsRaw);
// Meteor showers: the dated copy of the IAU Meteor Data Center's established showers.
const meteorsRaw = await readFile(join(ROOT, 'content/meteors.json'), 'utf8');
const meteorSnap = JSON.parse(meteorsRaw);
// The five UN treaties on outer space: who is party to each (UNOOSA).
const treatiesRaw = await readFile(join(ROOT, 'content/treaties.json'), 'utf8');
const treatySnap = JSON.parse(treatiesRaw);
const TREATIES_PATH = '/earth/space-treaties/';
// Omniarch's one-line summary of each treaty, and its short name; each links to the full text at UNOOSA.
const TREATY_WORDS = {
  OST: { short: L('Outer Space Treaty', 'Tratado del Espacio Ultraterrestre'), says: L('Space is free for every state to explore and use; no state can claim it; no weapons of mass destruction in orbit or on other worlds.', 'El espacio es libre para que todo Estado lo explore y use; ningún Estado puede reclamarlo; nada de armas de destrucción masiva en órbita ni en otros mundos.') },
  ARRA: { short: L('Rescue Agreement', 'Acuerdo de Salvamento'), says: L('States help astronauts in danger and send them home, and return space objects that land on their territory.', 'Los Estados ayudan a los astronautas en peligro y los devuelven a casa, y devuelven los objetos espaciales que caen en su territorio.') },
  LIAB: { short: L('Liability Convention', 'Convenio sobre Responsabilidad'), says: L('A launching state pays for the damage its space objects cause on Earth or to aircraft, and in space when it is at fault.', 'Un Estado que lanza paga los daños que causen sus objetos espaciales en la Tierra o a aviones, y en el espacio cuando tiene la culpa.') },
  REG: { short: L('Registration Convention', 'Convenio de Registro'), says: L('States register what they launch into orbit or beyond, and send the details to the UN Secretary-General.', 'Los Estados registran lo que lanzan a órbita o más allá, y envían los datos al Secretario General de la ONU.') },
  MOON: { short: L('Moon Agreement', 'Acuerdo sobre la Luna'), says: L('The Moon and its resources are the common heritage of humankind, to be used only for peaceful purposes.', 'La Luna y sus recursos son patrimonio común de la humanidad y solo se usan con fines pacíficos.') },
};
const ORG_ES = { ESA: 'Agencia Espacial Europea (ESA)', EUMETSAT: 'Organización Europea para la Explotación de Satélites Meteorológicos (EUMETSAT)', EUTELSAT: 'Organización Europea de Telecomunicaciones por Satélite (EUTELSAT)', Intersputnik: 'Intersputnik, Organización Internacional de Comunicaciones Espaciales' };
const stateName = (s, l) => (s.organization ? (l === 'es' ? ORG_ES[s.organization] : s.name) : new Intl.DisplayNames([l === 'es' ? 'es-MX' : 'en'], { type: 'region' }).of(s.iso));
// The NGC and IC catalogues: the dated copy from OpenNGC.
const ngcRaw = await readFile(join(ROOT, 'content/ngc.json'), 'utf8');
const ngcSnap = JSON.parse(ngcRaw);
// The dwarf planets: the dated copy from JPL and the studies.
const dwarfsRaw = await readFile(join(ROOT, 'content/dwarfs.json'), 'utf8');
const dwarfSnap = JSON.parse(dwarfsRaw);
// The Messier catalogue: the dated copy from SIMBAD.
const messierRaw = await readFile(join(ROOT, 'content/messier.json'), 'utf8');
const messierSnap = JSON.parse(messierRaw);
const BH_LIST = new Set(Object.values(BH_HAND).map((h) => `OMN-OBJ-${String(h.n).padStart(8, '0')}`));
const images = existsSync(join(ROOT, 'content/images.json')) ? JSON.parse(await readFile(join(ROOT, 'content/images.json'), 'utf8')) : [];
const imageOf = (slug) => images.find((i) => i.slug === slug && existsSync(join(ROOT, 'static', i.file)));

const files = new Map();
const put = (path, body) => files.set(path, body);
const pages = [];

// ---------- registry: every identifier in one list ----------
const byId = new Map();
const registry = [];
const reg = (e) => { if (byId.has(e.id)) throw new Error('Duplicate identifier ' + e.id); byId.set(e.id, e); registry.push(e); };
for (const d of documents) reg({ id: d.id, name: d.title, kind: docTypes[classOf(d.id)], layers: d.layers, path: `/documents/${d.id}/`, summary: d.summary });
for (const s of simulations) reg({ id: s.id, name: s.title, kind: docTypes.SIM, layers: s.layers, path: `/futures/#${s.anchor}`, summary: s.summary });
for (const r of records) reg({ id: r.id, name: r.name, kind: r.kind, layers: ['OBSERVED'], path: `/registry/#${r.id}`, summary: r.line });
for (const i of institutions) reg({ id: i.id, name: i.name, kind: L('Organization', 'Organización'), layers: ['OBSERVED'], path: `/earth/#${i.id}`, summary: i.does, also: [i.short].filter(Boolean) });
for (const o of objects) reg({ id: o.id, name: o.name, kind: o.kind, layers: ['OBSERVED'], path: `/atlas/${o.id}/`, summary: o.line, also: o.aliases || [] });
registry.sort((a, b) => a.id.localeCompare(b.id));
const idLink = (id, l) => { const e = byId.get(id); return e ? `<a href="${href(l, e.path)}">${esc(tr(e.name, l))}</a> <span class="id">${id}</span>` : `<span class="id">${id}</span>`; };

const counts = {
  docs: documents.length,
  council: documents.filter((d) => d.division === 'council').length,
  protocols: documents.filter((d) => classOf(d.id) === 'PRO').length,
  objects: objects.length,
  orgs: institutions.length,
  ids: registry.length + catalog.last_number - 1000,
  planets: catalog.planets,
  stars: catalog.stars,
  neighbours: near.objects,
  galaxies: gal.count,
  black_holes: bh.count,
  missions: missionSnap.missions.length,
  moons: moonSnap.moons.length,
  asteroids: astSnap.asteroids.length,
  bright: brightSnap.stars.length,
  comets: cometSnap.comets.length,
  meteors: meteorSnap.showers.length,
  messier: messierSnap.objects.length,
  dwarfs: dwarfSnap.dwarfs.length,
  ngc: ngcSnap.objects.length,
  tlds: namesStats ? namesStats.names : 1435,
};
const fill = (s) => s.replace(/\{(\w+)\}/g, (_, k) => (counts[k] > 999 ? big(counts[k], 'en') : counts[k]));
const div = (slug) => divisions.find((d) => d.slug === slug);

// ---------- components ----------
const page = (l, path, opts) => { pages.push({ l, path: path.replace(/#.*/, '') }); put(`${href(l, path)}index.html`.replace(/^\//, ''), layout({ l, path, ...opts })); };

const divHead = (d, l, ls = []) => head({
  l, crumbs: [['OMNIARCH', '/'], [l === 'es' ? 'División' : 'Division']], title: tr(d.name, l), lead: tr(d.line, l),
  extra: `${stateBadge(d.state, l)}${layerBadges(ls)}<span class="muted small">${esc(fill(tr(d.now, l)))}</span>`,
});

// One search for everything. Without JavaScript it still works: it opens the Registry with the question.
const searchForm = (l) => `<form class="filter search" action="${href(l, '/registry/')}#search" method="get" role="search" data-search><input type="search" name="q" autocomplete="off" spellcheck="false" aria-label="${l === 'es' ? 'Buscar en Omniarch' : 'Search Omniarch'}" placeholder="Proxima b, TRAPPIST-1, .mx, OMN-DEC-000001"><button class="btn solid" type="submit">${l === 'es' ? 'Buscar' : 'Search'}</button></form>`;
const nextSection = (d, l, { alt = true } = {}) => (d.next.length ? section(l, l === 'es' ? 'Hoja de ruta' : 'Roadmap', l === 'es' ? 'Lo que sigue' : 'What comes next', `<ol class="list prose">${d.next.map((n) => `<li>${esc(tr(n, l))}</li>`).join('')}</ol><p class="note" hidden></p>`, { alt }) : '');

const docRows = (docs, l, { filter = false } = {}) => `<ul class="rows">${docs.map((d) => `<li${filter ? ` data-row data-s="${esc(`${d.id} ${tr(d.title, 'en')} ${tr(d.title, 'es')} ${tr(d.summary, l)} ${d.categories.map((c) => tr(categories[c], l)).join(' ')}`.toLowerCase())}" data-t="${d.categories.join(' ')}"` : ''}>
<span class="id">${d.id}</span>
<span><a class="t" href="${href(l, `/documents/${d.id}/`)}">${esc(tr(d.title, l))}</a><span class="d">${esc(tr(d.summary, l))}</span></span>
<span class="r">${layerBadges(d.layers)}<span>v${d.version} · ${d.issued}</span></span></li>`).join('')}</ul>`;

function blocks(body, l) {
  return body.map((b) => {
    if (b.h) return `<h3>${inline(tr(b.h, l), l)}</h3>`;
    if (b.s) return `<h4>${inline(tr(b.s, l), l)}</h4>`;
    if (b.p) return `<p>${inline(tr(b.p, l), l)}</p>`;
    const tag = b.ul ? 'ul' : 'ol';
    return `<${tag}>${(b.ul || b.ol).map((i) => `<li>${inline(tr(i, l), l)}</li>`).join('')}</${tag}>`;
  }).join('\n');
}
function markdown(d, l) {
  const body = d.body.map((b) => {
    if (b.h) return `## ${tr(b.h, l)}`;
    if (b.s) return `### ${tr(b.s, l)}`;
    if (b.p) return tr(b.p, l);
    return (b.ul || b.ol).map((i, n) => `${b.ul ? '-' : `${n + 1}.`} ${tr(i, l)}`).join('\n');
  }).join('\n\n').replace(/\]\(\//g, `](${site.url}${href(l, '/')}`);
  return `# ${tr(d.title, l)}\n\n- ID: ${d.id}\n- ${tr(d.classification, l)} · ${d.layers.join(', ')}\n- ${tr(d.status, l)} · v${d.version} · ${d.issued}\n- ${site.url}/id/${d.id}/\n\n${body}\n`;
}

const srcCell = (key, l) => { const s = sources[key]; return s ? `<a href="${s.url}" rel="noopener">${esc(s.name)}</a>${s.date ? ` · ${esc(s.date)}` : ''}` : ''; };
const factsTable = (facts, l) => `<div class="table-wrap"><table class="facts"><thead><tr><th>${l === 'es' ? 'Dato' : 'Fact'}</th><th>${l === 'es' ? 'Valor' : 'Value'}</th><th>${l === 'es' ? 'Fuente' : 'Source'}</th></tr></thead><tbody>
${facts.map((f) => `<tr><td class="k">${esc(tr(f.k, l))}</td><td class="v">${num(tr(f.v, l))}${f.unc ? ` <small>${esc(f.unc)}</small>` : ''}${f.unit ? ` <small>${num(tr(f.unit, l))}</small>` : ''}${f.pub ? `<span class="sub">${esc(tr(f.pub, l))}</span>` : ''}</td><td class="src">${srcCell(f.src, l)}</td></tr>`).join('\n')}
</tbody></table></div>`;

function figure(img, l, name) {
  return `<figure class="figure"><img src="${img.file}" width="${img.width}" height="${img.height}" alt="${esc(name)}" decoding="async">
<figcaption>${esc(l === 'es' && img.what_es ? img.what_es : img.what)}<span class="src">${l === 'es' ? 'Imagen real' : 'Real image'} · <a href="${img.source_url}" rel="noopener">${esc(img.credit)}</a> · ${esc(img.license)}</span></figcaption></figure>`;
}

// ---------- pages ----------
function home(l) {
  const es = l === 'es';
  const lv = [
    [L('Earth and Moon', 'Tierra y Luna'), L('Earth', 'Tierra'), L('Earth', 'Tierra'), L('Sizes and distance to scale. Light takes 1.3 seconds from one to the other.', 'Tamaños y distancia a escala. La luz tarda 1.3 segundos de una a otra.')],
    [L('Solar System', 'Sistema Solar'), L('Solar System', 'Sistema Solar'), L('System', 'Sistema'), L('Where the planets are today. Orbits to scale. Dots enlarged.', 'Dónde están hoy los planetas. Órbitas a escala. Puntos agrandados.')],
    [L('Milky Way', 'Vía Láctea'), L('Milky Way', 'Vía Láctea'), L('Galaxy', 'Galaxia'), L('The galaxy that holds the Sun. A drawing: no picture from outside exists.', 'La galaxia que contiene al Sol. Es un dibujo: no existe foto desde fuera.')],
    [L('Local Group', 'Grupo Local'), L('Local Group', 'Grupo Local'), L('Group', 'Grupo'), L('The nearest large galaxies. Real distances, flattened onto one plane.', 'Las galaxias grandes más cercanas. Distancias reales, aplanadas en un plano.')],
    [L('Observable Universe', 'Universo observable'), L('Observable Universe', 'Universo observable'), L('Universe', 'Universo'), L('All the light that has had time to arrive. Each observer has a different one.', 'Toda la luz que ha tenido tiempo de llegar. Cada observador tiene uno distinto.')],
  ];
  const names = es
    ? { earth: 'Tierra', moon: 'Luna', sun: 'Sol', mercury: 'Mercurio', venus: 'Venus', mars: 'Marte', jupiter: 'Júpiter', saturn: 'Saturno', uranus: 'Urano', neptune: 'Neptuno', mw: 'Vía Láctea', m31: 'Andrómeda', m33: 'Triángulo', clouds: 'Nubes de Magallanes', centre: 'Centro de la galaxia', edge: 'Límite de lo que se puede ver', observer: 'Observador', au: 'distancias Sol–Tierra', au1: 'distancia Sol–Tierra', ly: 'años luz', ly1: 'año luz', mly: 'millones de años luz', mly1: 'millón de años luz', gly: '' }
    : { earth: 'Earth', moon: 'Moon', sun: 'Sun', mercury: 'Mercury', venus: 'Venus', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn', uranus: 'Uranus', neptune: 'Neptune', mw: 'Milky Way', m31: 'Andromeda', m33: 'Triangulum', clouds: 'Magellanic Clouds', centre: 'Centre of the galaxy', edge: 'Edge of what can be seen', observer: 'Observer', au: 'Sun–Earth distances', au1: 'Sun–Earth distance', ly: 'light-years', ly1: 'light-year', mly: 'million light-years', mly1: 'million light-years', gly: 'billion light-years' };
  const i18n = { ...names, levels: lv.map(([name, , , note]) => ({ name: tr(name, l), note: tr(note, l) })) };
  const hero = `<section class="hero" data-scale data-r0="${earth.scale.r0}" data-m31="${earth.scale.m31}" data-m33="${earth.scale.m33}" data-edge="${earth.scale.edge}">
<canvas role="img" aria-label="${es ? 'Dibujo interactivo: de la Tierra al universo observable, en cinco escalas' : 'Interactive drawing: from Earth to the observable universe, in five scales'}"></canvas>
<div class="wrap hero-body">
<div>
<p class="eyebrow gold">${esc(tr(site.classification, l))}</p>
<h1>OMNIARCH</h1>
<p class="motto">${esc(tr(site.motto, l))}</p>
<p class="motto2">${esc(tr(site.motto2, l))}</p>
<div class="hero-actions"><a class="btn solid" href="#divisions">${es ? 'Explorar' : 'Explore'}</a><a class="btn" href="${href(l, '/documents/OMN-DEC-000001/')}">${es ? 'Leer la Declaración' : 'Read the Declaration'}</a></div>
</div>
<div class="readout" aria-live="polite">
<p class="eyebrow">${es ? 'Escala' : 'Scale'}</p>
<p class="level" data-level>${esc(tr(lv[0][0], l))}</p>
<p data-note>${esc(tr(lv[0][3], l))}</p>
<div class="scalebar"><i data-bar></i><span data-bar-text></span></div>
</div>
</div>
<div class="rail" role="group" aria-label="${es ? 'Elegir escala' : 'Choose scale'}">${lv.map(([, long, short], i) => `<button type="button" data-go aria-pressed="${i === 0}"><span class="n">0${i + 1}</span><span class="long">${esc(tr(long, l))}</span><span class="short">${esc(tr(short, l))}</span></button>`).join('')}</div>
${data('scale-i18n', i18n)}
</section>`;

  const what = `<section class="section"><div class="wrap">
<div class="cols"><p class="eyebrow">${es ? 'Qué es' : 'What it is'}</p><p class="lead wide">${esc(tr(site.what, l))}</p></div>
<div class="grid layers" style-free>${Object.entries(layers).map(([k, v]) => `<div class="card plain"><h3><span class="badge ${k}">${k}</span></h3><p>${esc(tr(v, l))}</p></div>`).join('')}</div>
<div class="home-search"><p class="eyebrow">${es ? 'Buscar' : 'Search'}</p>${searchForm(l)}</div>
</div></section>`.replace(' style-free', '');

  const cards = divisions.map((d, i) => `<a class="card" href="${href(l, `/${d.slug}/`)}"><div class="top"><span class="num">${String(i + 1).padStart(2, '0')}</span>${stateBadge(d.state, l)}</div><h3>${esc(tr(d.name, l))}</h3><p>${esc(tr(d.line, l))}</p><p class="foot">${esc(fill(tr(d.now, l)))}</p></a>`).join('')
    + `<a class="card" href="${href(l, '/api/')}"><div class="top"><span class="num">12</span>${stateBadge('working', l)}</div><h3>${es ? 'Datos abiertos' : 'Open data'}</h3><p>${es ? 'Todo lo publicado, para leer con máquinas. Sin cuenta.' : 'Everything published, readable by machines. No account.'}</p><p class="foot">${es ? 'Descarga completa en un archivo.' : 'Full download in one file.'}</p></a>`;

  const live = `<div class="grid two">
<div class="card tile plain" data-exo><p class="eyebrow">${es ? 'Planetas confirmados en otras estrellas' : 'Confirmed planets around other stars'}</p><p class="big" data-exo="count">…</p><p class="src">NASA Exoplanet Archive · <span data-exo="date">${es ? 'Consultando la fuente' : 'Asking the source'}</span></p></div>
<div class="card tile plain" data-neo><p class="eyebrow">${es ? 'Próximo objeto que pasa cerca de la Tierra' : 'Next object to pass near Earth'}</p><p class="big" data-neo="next-name">…</p><p data-neo="next-line"></p><p class="src">NASA/JPL CNEOS · <span data-neo="date">${es ? 'Consultando la fuente' : 'Asking the source'}</span></p></div>
</div>`;

  const road = `<div class="grid">${stages.map((s) => `<div class="card plain stage"><div class="top"><span class="num">${esc(tr(s.name, l))}</span><span class="state ${s.done ? 'working' : s.started ? 'research' : 'planned'}">${esc(tr(s.state, l))}</span></div><ul>${s.items.map((i) => `<li>${esc(tr(i, l))}</li>`).join('')}</ul></div>`).join('')}</div>`;

  const body = hero + what
    + section(l, es ? 'Divisiones' : 'Divisions', es ? 'Once divisiones. Cada una dice qué funciona hoy.' : 'Eleven divisions. Each says what works today.', `<div class="grid">${cards}</div>`, { id: 'divisions', alt: true })
    + section(l, es ? 'Observatorio · en vivo' : 'Observatory · live', es ? 'Datos reales, ahora.' : 'Real data, now.', live, { aside: `<a class="btn" href="${href(l, '/observatory/')}">${es ? 'Abrir el Observatorio' : 'Open the Observatory'}</a>` })
    + section(l, es ? 'Otros mundos · NASA' : 'Other worlds · NASA', es ? 'Hallazgos recientes' : 'Recent discoveries', `<ul class="rows" data-recent="6"><li><span class="muted">…</span></li></ul>
<p class="src"><span data-stat="planets">${big(catalog.planets, l)}</span> ${es ? 'planetas confirmados, cada uno con su número.' : 'confirmed planets, each with its number.'}</p>`, { alt: true, aside: `<a class="btn" href="${href(l, '/atlas/worlds/')}">${es ? 'Explorar otros mundos' : 'Explore other worlds'}</a>` })
    + section(l, es ? 'Documentos' : 'Documents', es ? 'Lo publicado.' : 'What has been published.', docRows(documents, l), { aside: `<a class="btn" href="${href(l, '/archives/')}">${es ? 'Abrir los Archivos' : 'Open the Archives'}</a>` })
    + section(l, es ? 'Hoja de ruta' : 'Roadmap', es ? 'Qué está hecho y qué no.' : 'What is done and what is not.', road, { alt: true });
  page(l, '/', { title: '', desc: tr(site.what, l), body, scripts: ['/scale.js', '/live.js'] });
}

function council(l) {
  const es = l === 'es', d = div('council');
  const body = divHead(d, l, ['PROPOSED'])
    + section(l, es ? 'Documentos' : 'Documents', es ? 'Documentos del Consejo' : 'Council documents', docRows(documents.filter((x) => x.division === 'council'), l)
      + `<p class="note stack">${es ? 'Estos documentos no son ley. No obligan a ningún Estado ni a ninguna persona. Son la regla interna de Omniarch.' : 'These documents are not law. They bind no state and no person. They are Omniarch\'s own rule.'}</p>`.replace('class="note stack"', 'class="note"'))
    + nextSection(d, l);
  page(l, '/council/', { title: tr(d.name, l), desc: tr(d.line, l), body, current: d.slug });
}

function observatory(l) {
  const es = l === 'es', d = div('observatory');
  const planets = objects.filter((o) => o.planet);
  const fact = (o, id) => o.facts.find((f) => f.id === id);
  const maxD = Math.max(...planets.map((o) => Number(tr(fact(o, 'diameter').v, 'en').replace(/,/g, ''))));
  const src = sources.nssdca;
  const rows = planets.map((o) => {
    const dia = Number(tr(fact(o, 'diameter').v, 'en').replace(/,/g, ''));
    return `<tr><td><a class="strong" href="${href(l, `/atlas/${o.id}/`)}">${esc(tr(o.name, l))}</a><span class="sub mono">${o.id}</span></td>
<td class="n">${esc(tr(fact(o, 'diameter').v, l))}<svg class="bar" width="${Math.max(1, Math.round(dia / maxD * 100))}%" height="3" aria-hidden="true"><rect width="100%" height="3" fill="#c4ad72"/></svg></td>
<td class="n">${esc(fact(o, 'mass').raw)}</td><td class="n">${esc(tr(fact(o, 'distance').v, l))}</td><td class="n">${esc(tr(fact(o, 'period').v, l))}</td><td class="n">${esc(tr(fact(o, 'temperature').v, l))}</td><td class="n">${esc(tr(fact(o, 'moons').v, l))}</td></tr>`;
  }).join('\n');
  const others = objects.filter((o) => !o.planet && imageOf(o.image));
  const body = divHead(d, l, ['OBSERVED'])
    + section(l, es ? 'En vivo · NASA Exoplanet Archive' : 'Live · NASA Exoplanet Archive', es ? 'Planetas en otras estrellas' : 'Planets around other stars', `<div class="cols" data-exo>
<div class="tile stack"><p class="big" data-exo="count">…</p><p>${es ? 'planetas confirmados fuera del Sistema Solar.' : 'confirmed planets outside the Solar System.'}</p><p class="src"><a href="https://exoplanetarchive.ipac.caltech.edu/" rel="noopener">NASA Exoplanet Archive</a><br><span data-exo="date">${es ? 'Consultando la fuente' : 'Asking the source'}</span></p></div>
<div class="table-wrap"><table><thead><tr><th>${es ? 'Cómo se encontraron' : 'How they were found'}</th><th class="n">${es ? 'Planetas' : 'Planets'}</th><th class="n">${es ? 'Parte' : 'Share'}</th></tr></thead><tbody data-exo="methods"><tr><td colspan="3" class="muted">…</td></tr></tbody></table></div>
</div>`, { aside: `<a class="btn" href="${href(l, '/atlas/worlds/')}">${es ? 'Ver cada planeta' : 'See every planet'}</a>` })
    + section(l, es ? 'En vivo · NASA/JPL' : 'Live · NASA/JPL', es ? 'Lo que pasa cerca de la Tierra' : 'Passing near Earth', `<p class="prose muted">${es ? 'Asteroides y cometas que pasarán a menos de 7.5 millones de km en los próximos 60 días. El “±” es el margen de error de la distancia. El tamaño se estima por el brillo.' : 'Asteroids and comets that will pass closer than 7.5 million km in the next 60 days. “±” is the margin of error of the distance. Size is estimated from brightness.'}</p>
<div class="table-wrap" data-neo><table><thead><tr><th>${es ? 'Objeto' : 'Object'}</th><th class="n">${es ? 'Momento más cercano' : 'Closest moment'}</th><th class="n">${es ? 'Distancia' : 'Distance'}</th><th class="n">${es ? 'Velocidad' : 'Speed'}</th><th class="n">${es ? 'Tamaño' : 'Size'}</th></tr></thead><tbody data-neo="rows"><tr><td colspan="5" class="muted">…</td></tr></tbody></table></div>
<p class="src"><a href="https://cneos.jpl.nasa.gov/ca/" rel="noopener">NASA/JPL Center for Near Earth Object Studies</a> · <span data-neo="date">${es ? 'Consultando la fuente' : 'Asking the source'}</span></p>`.replace('<div class="table-wrap" data-neo>', '<div class="table-wrap" data-neo>').replace('<p class="prose muted">', '<p class="prose muted">'), { alt: true })
    + section(l, es ? 'En vivo · NASA DSN' : 'Live · NASA DSN', es ? 'Misiones espaciales' : 'Space missions', `<div class="cols" data-dsn>
<div class="tile stack"><p class="big" data-dsn="count">…</p><p>${es ? 'naves con las que la Tierra está hablando ahora.' : 'spacecraft Earth is talking to now.'}</p><p class="src"><a href="${DSN_SOURCE.url}" rel="noopener">NASA Deep Space Network</a><br><span data-dsn="date">${es ? 'Consultando la fuente' : 'Asking the source'}</span></p></div>
<p class="prose" data-dsn="names">…</p>
</div>
<p class="note">${es ? 'La Estación Espacial Internacional, en órbita alrededor de la Tierra:' : 'The International Space Station, in orbit around Earth:'} <a href="${href(l, ISS_PATH)}">${es ? 'dónde está ahora y cuándo pasa sobre ti' : 'where it is now and when it passes over you'}</a>.</p>`, { aside: `<a class="btn" href="${href(l, MISSIONS_PATH)}">${es ? 'Dónde está cada una' : 'Where each one is'}</a>` })
    + section(l, es ? 'En vivo · NOAA' : 'Live · NOAA', es ? 'Clima espacial' : 'Space weather', `<div class="tiles" data-space><div class="card plain"><p class="eyebrow">${es ? 'Tormenta geomagnética ahora' : 'Geomagnetic storm now'}</p><p class="big" data-space="g">…</p><p class="small muted" data-space="g-text"></p></div><div class="card plain"><p class="eyebrow">${es ? 'Índice Kp' : 'Kp index'}</p><p class="big" data-space="kp">…</p><p class="small muted" data-space="kp-text"></p></div><div class="card plain"><p class="eyebrow">${es ? 'Lo más fuerte en 3 días' : 'Strongest in 3 days'}</p><p class="big" data-space="next">…</p><p class="small muted" data-space="next-text"></p></div></div>
<div class="kp-bars" data-space="bars" aria-hidden="true"></div>
<p class="src"><a href="https://www.swpc.noaa.gov/" rel="noopener">NOAA Space Weather Prediction Center</a> · <span data-space="date"></span></p>
<p class="note">${es ? 'Cuando el Sol lanza partículas hacia la Tierra, el campo magnético se agita: eso es una tormenta geomagnética. Escala de G1 a G5. Las auroras bajan hacia el ecuador mientras más fuerte es; con G5 se han visto hasta en el sur de Estados Unidos.' : 'When the Sun throws particles at Earth, its magnetic field shakes: that is a geomagnetic storm. Scale from G1 to G5. The stronger it is, the closer to the equator the auroras come; with G5 they have been seen as far south as the southern United States.'} <a href="https://www.swpc.noaa.gov/noaa-scales-explanation" rel="noopener">${es ? 'Las escalas de NOAA' : 'NOAA\'s scales'}</a>.</p>${data('space-i18n', {
      g: es ? ['Ninguna', 'Menor', 'Moderada', 'Fuerte', 'Severa', 'Extrema'] : ['None', 'Minor', 'Moderate', 'Strong', 'Severe', 'Extreme'],
      aurora: es ? ['Auroras solo cerca de los polos', 'Auroras en latitudes altas: Canadá, Escandinavia', 'Auroras en latitudes altas', 'Auroras más al sur de lo común', 'Auroras en latitudes medias', 'Auroras muy lejos de los polos'] : ['Auroras only near the poles', 'Auroras at high latitudes: Canada, Scandinavia', 'Auroras at high latitudes', 'Auroras farther south than usual', 'Auroras at middle latitudes', 'Auroras very far from the poles'],
      calm: es ? 'Calma' : 'Calm', unsettled: es ? 'Algo agitado' : 'Unsettled', storm: es ? 'Tormenta' : 'Storm',
      at: es ? 'Datos de' : 'Data from', fail: es ? 'La fuente no responde ahora. Intenta más tarde.' : 'The source is not answering now. Try later.',
    })}`, { alt: true })
    + section(l, es ? 'Esta noche · NASA/JPL' : 'Tonight · NASA/JPL', es ? 'Los planetas esta noche' : 'The planets tonight', `<div class="table-wrap" data-planets><table class="planets-now"><thead><tr><th>${es ? 'Planeta' : 'Planet'}</th><th>${es ? 'Cuándo' : 'When'}</th><th>${es ? 'A simple vista' : 'Naked eye'}</th><th>${es ? 'En' : 'In'}</th><th class="n">${es ? 'Brillo' : 'Brightness'}</th></tr></thead><tbody data-planets="rows"><tr><td colspan="5" class="muted">…</td></tr></tbody></table></div>
<p class="src"><a href="https://ssd.jpl.nasa.gov/horizons/" rel="noopener">NASA/JPL Horizons</a> · <span data-planets="date"></span></p>
<p class="note">${es ? 'Sin saber dónde estás: cuándo se ve depende de cuánto se aparta del Sol en el cielo. Las horas exactas cambian con el lugar.' : 'Without knowing where you are: when each is seen depends on how far it appears from the Sun. The exact hours change with the place.'}</p>${data('planets-i18n', {
      names: Object.fromEntries(['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'].map((k) => [k, tr(objects.find((o) => o.slug === k).name, l)])),
      ids: Object.fromEntries(['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'].map((k) => [k, objects.find((o) => o.slug === k).id])),
      when: es ? { sun: 'No se ve: está junto al Sol', night: 'Toda la noche', evening: 'Al anochecer', 'evening-late': 'Del anochecer a la medianoche', morning: 'Antes del amanecer', 'morning-early': 'De la medianoche al amanecer' } : { sun: 'Not seen: it is next to the Sun', night: 'All night', evening: 'After sunset', 'evening-late': 'From sunset to midnight', morning: 'Before sunrise', 'morning-early': 'From midnight to sunrise' },
      eye: es ? { yes: 'Sí', barely: 'Apenas, con cielo muy oscuro', no: 'No' } : { yes: 'Yes', barely: 'Barely, under a very dark sky', no: 'No' },
      cons: Object.fromEntries(Object.entries(CONS).map(([k, c]) => [k, c[es ? 'es' : 'en']])), base: es ? '/es' : '', at: es ? 'Calculado' : 'Computed', fail: es ? 'La fuente no responde ahora. Intenta más tarde.' : 'The source is not answering now. Try later.',
    })}`)
    + section(l, es ? 'Calendario' : 'Calendar', es ? 'Lo que viene en el cielo' : 'What comes next in the sky', `<div class="tiles" data-sky-next><div class="card plain"><p class="eyebrow">${es ? 'Próximo eclipse de Sol' : 'Next solar eclipse'}</p><p class="big" data-sky="sun">…</p><p class="small muted" data-sky="sun-where"></p></div><div class="card plain"><p class="eyebrow">${es ? 'Próximo eclipse de Luna' : 'Next lunar eclipse'}</p><p class="big" data-sky="moon">…</p><p class="small muted" data-sky="moon-where"></p></div><div class="card plain"><p class="eyebrow">${es ? 'Próxima luna llena' : 'Next full moon'}</p><p class="big" data-sky="full">…</p></div></div>
<p class="src"><a href="${skySnap.source.url}" rel="noopener">${esc(skySnap.source.name)}</a></p>${data('sky-data', skyData(l))}${data('sky-i18n', skyI18n(l))}`, { alt: true, aside: `<a class="btn" href="${href(l, SKY_PATH)}">${es ? 'Ver el calendario' : 'See the calendar'}</a>` })
    + section(l, es ? 'Sistema Solar' : 'Solar System', es ? 'Los ocho planetas' : 'The eight planets', `<div class="table-wrap"><table><thead><tr><th>${es ? 'Planeta' : 'Planet'}</th><th class="n">${es ? 'Diámetro' : 'Diameter'}<br>km</th><th class="n">${es ? 'Masa' : 'Mass'}<br>10<sup>24</sup> kg</th><th class="n">${es ? 'Distancia al Sol' : 'Distance from Sun'}<br>${es ? 'millones de km' : 'million km'}</th><th class="n">${es ? 'Una vuelta al Sol' : 'One orbit'}<br>${es ? 'días' : 'days'}</th><th class="n">${es ? 'Temperatura media' : 'Average temperature'}<br>°C</th><th class="n">${es ? 'Lunas' : 'Moons'}</th></tr></thead><tbody>
${rows}
</tbody></table></div>
<p class="src">${es ? 'Fuente' : 'Source'}: <a href="${src.url}" rel="noopener">${esc(src.name)}</a> · ${esc(src.date)}. ${es ? 'Lunas' : 'Moons'}: <a href="${sources.moons.url}" rel="noopener">${esc(sources.moons.name)}</a> · ${esc(sources.moons.date)}</p>`)
    + (others.length ? section(l, 'Atlas', es ? 'Más allá de los planetas' : 'Beyond the planets', `<div class="thumbs">${others.map((o) => `<a href="${href(l, `/atlas/${o.id}/`)}"><img src="${imageOf(o.image).file}" alt="" loading="lazy" decoding="async" width="300" height="300"><span>${esc(tr(o.name, l))}</span></a>`).join('')}</div>`, { alt: true }) : '')
    + nextSection(d, l, { alt: false });
  page(l, '/observatory/', { title: tr(d.name, l), desc: tr(d.line, l), body, scripts: ['/live.js', '/sky.js'], current: d.slug });
}

function atlas(l) {
  const es = l === 'es', d = div('atlas');
  const kids = (id) => objects.filter((o) => o.parent === id);
  const tree = (id) => { const ks = kids(id); return ks.length ? `<ul>${ks.map(node).join('')}</ul>` : ''; };
  const node = (o) => `<li><div><a href="${href(l, `/atlas/${o.id}/`)}">${esc(tr(o.name, l))}</a><span class="id">${o.id}</span><span class="kind">${esc(tr(o.kind, l))}</span></div>${tree(o.id)}</li>`;
  const withImg = objects.filter((o) => imageOf(o.image));
  const body = divHead(d, l, ['OBSERVED'])
    + section(l, es ? 'Catálogo' : 'Catalogue', es ? 'Otros mundos' : 'Other worlds', `<div class="tiles two"><div class="card plain"><p class="eyebrow">${es ? 'Planetas fuera del Sistema Solar' : 'Planets outside the Solar System'}</p><p class="big" data-stat="planets">${big(catalog.planets, l)}</p></div><div class="card plain"><p class="eyebrow">${es ? 'Estrellas con planetas' : 'Stars with planets'}</p><p class="big" data-stat="stars">${big(catalog.stars, l)}</p></div></div>
<p class="note">${es ? 'Cada uno tiene su número, su página y sus fuentes. Se revisa contra NASA todos los días.' : 'Each has its number, its page and its sources. Checked against NASA every day.'}</p>`, { aside: `<a class="btn solid" href="${href(l, '/atlas/worlds/')}">${es ? 'Explorar otros mundos' : 'Explore other worlds'}</a>` })
    + section(l, es ? 'Catálogo' : 'Catalogue', es ? 'Estrellas vecinas' : 'Nearby stars', `<div class="tiles two"><div class="card plain"><p class="eyebrow">${es ? 'Estrellas y enanas a unos 33 años luz del Sol' : 'Stars and dwarfs within about 33 light-years of the Sun'}</p><p class="big" data-stat="neighbours">${big(near.objects, l)}</p></div><div class="card plain"><p class="eyebrow">${es ? 'Sistemas' : 'Systems'}</p><p class="big" data-stat="systems">${big(near.systems, l)}</p></div></div>
<p class="note">${es ? 'Un mapa que puedes girar. Cada objeto con su número, su página y sus fuentes.' : 'A map you can turn. Each object with its number, its page and its sources.'}</p>`, { alt: true, aside: `<a class="btn solid" href="${href(l, '/atlas/neighbours/')}">${es ? 'Abrir el mapa' : 'Open the map'}</a>` })
    + section(l, es ? 'Catálogo' : 'Catalogue', es ? 'Galaxias cercanas' : 'Nearby galaxies', `<div class="tiles two"><div class="card plain"><p class="eyebrow">${es ? 'Galaxias a unos 11 millones de años luz o menos' : 'Galaxies within about 11 million light-years'}</p><p class="big">${big(gal.count, l)}</p></div><div class="card plain"><p class="eyebrow">${es ? 'Ligadas a la Vía Láctea' : 'Bound to the Milky Way'}</p><p class="big">${big(gal.mw, l)}</p></div></div>
<p class="note">${es ? 'El Grupo Local y sus alrededores. Un mapa que puedes girar; cada galaxia con su número, su página y sus fuentes.' : 'The Local Group and its surroundings. A map you can turn; each galaxy with its number, its page and its sources.'}</p>`, { aside: `<a class="btn solid" href="${href(l, '/atlas/galaxies/')}">${es ? 'Abrir el mapa' : 'Open the map'}</a>` })
    + section(l, es ? 'Catálogo' : 'Catalogue', es ? 'Agujeros negros con masa medida' : 'Black holes with measured masses', `<div class="tiles two"><div class="card plain"><p class="eyebrow">${es ? 'En el centro de galaxias' : 'At the centres of galaxies'}</p><p class="big">${big(bh.centre, l)}</p></div><div class="card plain"><p class="eyebrow">${es ? 'Nacidos de estrellas' : 'Born from stars'}</p><p class="big">${big(bh.star, l)}</p></div></div>
<p class="note">${es ? `De unos pocos Soles a miles de millones, en una sola escala. Incluye ${big(bh.merger, l)} nacidos del choque de dos, captados por sus ondas gravitacionales. Cada uno con su número, su página y sus fuentes.` : `From a few Suns to billions, on one scale. It includes ${big(bh.merger, l)} born from the collision of two, caught by their gravitational waves. Each with its number, its page and its sources.`}</p>`, { alt: true, aside: `<a class="btn solid" href="${href(l, BH_PATH)}">${es ? 'Ver la escala' : 'See the scale'}</a>` })
    + section(l, es ? 'Catálogo' : 'Catalogue', es ? 'Lunas del Sistema Solar' : 'Moons of the Solar System', `<div class="tiles two"><div class="card plain"><p class="eyebrow">${es ? 'Lunas con órbita conocida' : 'Moons with a known orbit'}</p><p class="big">${big(moonSnap.moons.length, l)}</p></div><div class="card plain"><p class="eyebrow">${es ? 'De Saturno' : 'Saturn\'s'}</p><p class="big">${big(moonCount('Saturn'), l)}</p></div></div>
<p class="note">${es ? 'Cada luna a su distancia de su planeta, con su vuelta y su tamaño si se midió. Cada una con su número, su página y sus fuentes.' : 'Each moon at its distance from its planet, with its turn and its size where measured. Each with its number, its page and its sources.'}</p>`, { aside: `<a class="btn solid" href="${href(l, MOONS_PATH)}">${es ? 'Ver las lunas' : 'See the moons'}</a>` })
    + section(l, es ? 'Catálogo' : 'Catalogue', es ? 'Asteroides que podrían ser peligrosos' : 'Asteroids that could be dangerous', `<div class="tiles two"><div class="card plain"><p class="eyebrow">${es ? 'En la lista de la NASA' : 'On NASA\'s list'}</p><p class="big">${big(astSnap.asteroids.length, l)}</p></div><div class="card plain"><p class="eyebrow">${es ? 'Pasarán cerca en 100 años' : 'Will pass near in 100 years'}</p><p class="big">${big(astSnap.asteroids.filter((a) => a.passes).length, l)}</p></div></div>
<p class="note">${es ? 'Su órbita pasa cerca de la de la Tierra y miden más de unos 140 m. Estar en la lista no quiere decir que vayan a chocar. Cada uno con su número, sus pasos cercanos y sus fuentes.' : 'Their orbit comes near Earth\'s and they are larger than about 140 m. Being on the list does not mean they will hit. Each with its number, its close passes and its sources.'}</p>`, { alt: true, aside: `<a class="btn solid" href="${href(l, ASTEROIDS_PATH)}">${es ? 'Ver los pasos' : 'See the passes'}</a>` })
    + section(l, es ? 'Catálogo' : 'Catalogue', es ? 'Estrellas a simple vista' : 'Naked-eye stars', `<div class="tiles two"><div class="card plain"><p class="eyebrow">${es ? 'Estrellas que se ven sin telescopio' : 'Stars seen without a telescope'}</p><p class="big">${big(brightSnap.stars.length, l)}</p></div><div class="card plain"><p class="eyebrow">${es ? 'Con nombre oficial' : 'With an official name'}</p><p class="big">${big(brightSnap.stars.filter((x) => x.iau).length, l)}</p></div></div>
<p class="note">${es ? 'El cielo entero en un mapa: cada estrella con su constelación, su brillo, su distancia y su número.' : 'The whole sky on one map: each star with its constellation, brightness, distance and number.'}</p>`, { aside: `<a class="btn solid" href="${href(l, BRIGHT_PATH)}">${es ? 'Ver el cielo' : 'See the sky'}</a>` })
    + section(l, es ? 'Catálogo' : 'Catalogue', es ? 'Cometas' : 'Comets', `<div class="tiles two"><div class="card plain"><p class="eyebrow">${es ? 'Cometas que vuelven' : 'Comets that come back'}</p><p class="big">${big(cometSnap.comets.length, l)}</p></div><div class="card plain"><p class="eyebrow">${es ? 'Vuelven en los próximos 5 años' : 'Back in the next 5 years'}</p><p class="big">${big(cometSnap.comets.filter((c) => (nextReturn(c) || 1e9) <= new Date().getUTCFullYear() + 5).length, l)}</p></div></div>
<p class="note">${es ? 'Cada uno con cada cuánto vuelve, cuánto se acerca al Sol, su número y sus fuentes.' : 'Each with how often it comes back, how close it goes to the Sun, its number and its sources.'}</p>`, { alt: true, aside: `<a class="btn solid" href="${href(l, COMETS_PATH)}">${es ? 'Ver los cometas' : 'See the comets'}</a>` })
    + section(l, es ? 'Cielo profundo' : 'Deep sky', es ? 'Catálogos de nebulosas, cúmulos y galaxias' : 'Catalogues of nebulae, clusters and galaxies', `<div class="tiles two"><div class="card plain"><p class="eyebrow">${es ? 'Catálogo Messier (1781)' : 'Messier catalogue (1781)'}</p><p class="big">110</p></div><div class="card plain"><p class="eyebrow">${es ? 'NGC e IC (1888–1908)' : 'NGC and IC (1888–1908)'}</p><p class="big">${big(ngcSnap.objects.length, l)}</p></div></div>
<p class="note">${es ? 'La lista de Messier, la más famosa, y los dos grandes catálogos que la siguieron. Cada objeto con su número, su página y sus fuentes.' : 'Messier\'s list, the most famous, and the two great catalogues that followed it. Each object with its number, its page and its sources.'}</p>`, { aside: `<a class="btn solid" href="${href(l, MESSIER_PATH)}">Messier</a> <a class="btn" href="${href(l, NGC_PATH)}">NGC · IC</a>` })
    + section(l, es ? 'Sistema Solar' : 'Solar System', es ? 'Planetas enanos' : 'Dwarf planets', `<div class="tiles two"><div class="card plain"><p class="eyebrow">${es ? 'Nombrados por la IAU' : 'Named by the IAU'}</p><p class="big">${dwarfSnap.dwarfs.length}</p></div><div class="card plain"><p class="eyebrow">${es ? 'El más grande' : 'The largest'}</p><p class="big">${es ? 'Plutón' : 'Pluto'}</p></div></div>
<p class="note">${es ? 'Ceres, Plutón, Haumea, Eris y Makemake: tamaño, masa, órbita y descubrimiento, con la fuente de cada dato.' : 'Ceres, Pluto, Haumea, Eris and Makemake: size, mass, orbit and discovery, with the source of each value.'}</p>`, { alt: true, aside: `<a class="btn solid" href="${href(l, DWARFS_PATH)}">${es ? 'Ver los planetas enanos' : 'See the dwarf planets'}</a>` })
    + (withImg.length ? section(l, es ? 'Imágenes reales' : 'Real images', es ? 'Objetos observados' : 'Observed objects', `<div class="thumbs">${withImg.map((o) => `<a href="${href(l, `/atlas/${o.id}/`)}"><img src="${imageOf(o.image).file}" alt="" loading="lazy" decoding="async" width="300" height="300"><span>${esc(tr(o.name, l))}</span></a>`).join('')}</div>`) : '')
    + section(l, es ? 'Orden' : 'Order', es ? 'Qué contiene a qué' : 'What holds what', `<ul class="tree">${objects.filter((o) => !o.parent).map(node).join('')}</ul>
<p class="note">${es ? 'El número 1 es lo más grande que se puede observar, no la Tierra.' : 'Number 1 is the largest thing that can be observed, not Earth.'} <a href="${href(l, '/documents/OMN-PRO-000001/')}">${es ? 'Cómo funcionan los números' : 'How the numbers work'}</a>.</p>`, { alt: true })
    + section(l, 'SPECULATIVE', es ? 'Objetos hipotéticos' : 'Hypothetical objects', `<p class="prose">${es ? 'Ninguno todavía. Cuando existan, estarán en una lista aparte y nunca mezclados con los observados.' : 'None yet. When they exist, they will be kept in a separate list and never mixed with observed ones.'}</p>`)
    + nextSection(d, l);
  page(l, '/atlas/', { title: tr(d.name, l), desc: tr(d.line, l), body, current: d.slug });

  for (const o of objects) {
    const img = imageOf(o.image);
    const parent = o.parent && objects.find((x) => x.id === o.parent);
    const ks = kids(o.id);
    const meta = `<dl class="meta">
<dt>${es ? 'Identificador' : 'Identifier'}</dt><dd><span class="id">${o.id}</span></dd>
<dt>${es ? 'Tipo' : 'Kind'}</dt><dd>${esc(tr(o.kind, l))}</dd>
${parent ? `<dt>${es ? 'Dentro de' : 'Inside'}</dt><dd><a href="${href(l, `/atlas/${parent.id}/`)}">${esc(tr(parent.name, l))}</a></dd>` : ''}
${ks.length ? `<dt>${es ? 'Contiene' : 'Holds'}</dt><dd>${ks.map((k) => `<a href="${href(l, `/atlas/${k.id}/`)}">${esc(tr(k.name, l))}</a>`).join(' · ')}</dd>` : ''}
${o.aliases && o.aliases.length ? `<dt>${es ? 'Otros nombres' : 'Other names'}</dt><dd>${o.aliases.map(esc).join(' · ')}</dd>` : ''}
${GALAXY_LIST.has(o.id) ? `<dt>${es ? 'Lista' : 'List'}</dt><dd><a href="${href(l, '/atlas/galaxies/')}">${es ? 'Galaxias cercanas' : 'Nearby galaxies'}</a></dd>` : ''}
${MOON_LIST.has(o.id) && moonCount(MOON_LIST.get(o.id)) ? `<dt>${es ? 'Lunas con órbita calculada por JPL' : 'Moons with an orbit computed by JPL'}</dt><dd><a href="${href(l, MOONS_PATH)}#${PLANETS[MOON_LIST.get(o.id)].key}">${big(moonCount(MOON_LIST.get(o.id)), l)}</a></dd>` : ''}
${o.id === 'OMN-OBJ-00000020' ? `<dt>${es ? 'Lista' : 'List'}</dt><dd><a href="${href(l, MOONS_PATH)}">${es ? 'Lunas del Sistema Solar' : 'Moons of the Solar System'}</a></dd>` : ''}
${BH_LIST.has(o.id) ? `<dt>${es ? 'Lista' : 'List'}</dt><dd><a href="${href(l, BH_PATH)}">${es ? 'Agujeros negros con masa medida' : 'Black holes with measured masses'}</a></dd>` : ''}
<dt>${es ? 'Datos' : 'Data'}</dt><dd><a href="/api/v1/objects/${o.id}.json">JSON</a></dd>
</dl>`;
    const pic = img ? figure(img, l, tr(o.name, l)) : `<p class="note">${esc(tr(o.noImage || L('No image yet.', 'Aún sin imagen.'), l))}</p>`;
    const body2 = head({ l, crumbs: [['Atlas', '/atlas/'], [o.id]], title: tr(o.name, l), lead: tr(o.line, l), extra: layerBadges(['OBSERVED']) })
      + `<section class="section"><div class="wrap cols even">${pic}${meta}</div></section>`
      + section(l, es ? 'Datos medidos' : 'Measured facts', es ? 'Cada número con su fuente' : 'Every number with its source', factsTable(o.facts, l) + (o.note ? `<p class="note">${esc(tr(o.note, l))}</p>` : ''), { alt: true })
      + (o.catalogStar ? section(l, es ? 'Planetas' : 'Planets', es ? 'Sus planetas conocidos' : 'Its known planets', `<ul class="rows" data-planets-of="${Number(o.id.slice(-8))}"><li><span class="muted">…</span></li></ul><p class="src">${es ? 'Fuente' : 'Source'}: <a href="https://exoplanetarchive.ipac.caltech.edu/" rel="noopener">NASA Exoplanet Archive</a></p>`) : '');
    page(l, `/atlas/${o.id}/`, { title: `${tr(o.name, l)} · ${o.id}`, desc: tr(o.line, l), body: body2, current: 'atlas' });
  }
}

function neighbours(l) {
  const es = l === 'es';
  const lead = es ? 'Todo lo conocido a unos 33 años luz del Sol. Cada objeto con su número.' : 'Everything known within about 33 light-years of the Sun. Each object with its number.';
  const i18n = {
    fail: es ? 'La lista no responde ahora. Intenta más tarde.' : 'The list is not answering now. Try later.', ready: es ? 'El Sol está en el centro' : 'The Sun is at the centre',
    hint: es ? 'Toca un punto para ver el objeto.' : 'Touch a dot to see the object.', none: es ? 'Nada coincide.' : 'Nothing matches.', doubt: es ? 'tipo en duda' : 'kind in doubt',
    sun: es ? 'Sol' : 'Sun', ly: es ? 'a.l.' : 'ly', lyLong: es ? 'años luz' : 'light-years', centre: es ? 'al centro de la galaxia' : 'to the centre of the galaxy', centreShort: es ? 'centro galáctico' : 'galactic centre',
    turn: es ? 'Girar' : 'Turn', pause: es ? 'Detener' : 'Stop',
    kinds: Object.fromEntries(Object.entries(NEAR_KINDS).map(([k, v]) => [k, v.name[l]])),
    cols: es ? { name: 'Objeto', kind: 'Tipo', dist: 'Distancia (años luz)', system: 'Sistema', planets: 'Planetas' } : { name: 'Object', kind: 'Kind', dist: 'Distance (light-years)', system: 'System', planets: 'Planets' },
  };
  const chips = [['all', L('All', 'Todos')], ['stars', L('Stars', 'Estrellas')], ['brown', L('Brown dwarfs', 'Enanas marrones')], ['white', L('White dwarfs', 'Enanas blancas')], ['planets', L('With planets', 'Con planetas')]];
  const tile = (label, stat, value, sub = '') => `<div class="card plain"><p class="eyebrow">${label}</p><p class="big"${stat ? ` data-stat="${stat}"` : ''}>${value}</p>${sub ? `<p class="small muted">${sub}</p>` : ''}</div>`;
  const kindsList = Object.values(NEAR_KINDS).map((k) => `<li><strong>${esc(k.name[l])}.</strong> ${k.note ? esc(k.note[l]) : (es ? 'Como el Sol, o mayor que una estrella de poca masa.' : 'Like the Sun, or larger than a low-mass star.')}</li>`).join('');
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [es ? 'Catálogo' : 'Catalogue']], title: es ? 'Estrellas vecinas' : 'Nearby stars', lead, extra: `${stateBadge('working', l)}${layerBadges(['OBSERVED'])}<span class="muted small" data-status>${es ? 'Cargando la lista' : 'Loading the list'}</span>` })
    .replace('<header class="page-head">', '<div data-neighbours><header class="page-head">')
    + `<section class="section"><div class="wrap"><div class="tiles">${tile(es ? 'Estrellas y enanas' : 'Stars and dwarfs', 'neighbours', big(near.objects, l))}${tile(es ? 'Sistemas' : 'Systems', 'systems', big(near.systems, l), es ? 'Estrellas que giran juntas cuentan como uno' : 'Stars that orbit each other count as one')}${tile(es ? 'Con planetas conocidos' : 'With known planets', 'neighbours_with_planets', near.planets == null ? '…' : big(near.planets, l), `<a href="${href(l, '/atlas/worlds/?show=near')}">${es ? 'Ver los planetas más cercanos' : 'See the nearest planets'}</a>`)}${tile(es ? 'Hasta dónde llega' : 'How far it reaches', '', '32.6', es ? 'años luz (10 pársecs)' : 'light-years (10 parsecs)')}</div></div></section>`
    + `<div data-ready hidden>`
    + section(l, es ? 'Mapa' : 'Map', es ? 'El vecindario del Sol' : 'The Sun\'s neighbourhood', `<div class="plot space"><canvas tabindex="0" role="img" aria-label="${es ? 'Mapa en tres dimensiones de las estrellas vecinas, con el Sol en el centro. La lista de abajo tiene los mismos datos.' : 'Map in three dimensions of the nearby stars, with the Sun at the centre. The list below holds the same data.'}"></canvas>
<div class="plot-tools"><button type="button" data-spin aria-pressed="false">${i18n.turn}</button><button type="button" data-view>${es ? 'Desde arriba' : 'From above'}</button><button type="button" data-zoom="in" aria-label="${es ? 'Acercar' : 'Closer'}">+</button><button type="button" data-zoom="out" aria-label="${es ? 'Alejar' : 'Farther'}">−</button></div>
<div class="plot-info" data-picked><span>${i18n.hint}</span></div></div>
<p class="src">${es ? 'Cada punto está donde está el objeto. Arrastra para girar. Los anillos marcan 10, 20 y 30 años luz en el plano de la galaxia; la línea fina de cada punto dice cuánto queda arriba o abajo de ese plano. Color: del blanco azulado (caliente) al rojo (frío); los más tenues son enanas marrones. Anillo dorado: tiene planetas conocidos.' : 'Each dot is where the object is. Drag to turn. The rings mark 10, 20 and 30 light-years in the plane of the galaxy; the thin line from each dot shows how far it lies above or below that plane. Colour: from blue-white (hot) to red (cool); the faintest are brown dwarfs. Gold ring: it has known planets.'}</p>`, { alt: true })
    + section(l, es ? 'Lista' : 'List', es ? 'Del más cercano al más lejano' : 'From the nearest to the farthest', `<div class="chips" role="group" aria-label="${es ? 'Mostrar' : 'Show'}">${chips.map(([k, t]) => `<button type="button" class="chip" data-preset="${k}" aria-pressed="${k === 'all'}">${esc(tr(t, l))}</button>`).join('')}</div>
<div class="filter"><input type="search" aria-label="${es ? 'Buscar' : 'Search'}" placeholder="${es ? 'Nombre, sistema o número' : 'Name, system or number'}"><span class="src" data-count></span></div>
<div class="table-wrap"><table class="near"><thead><tr></tr></thead><tbody></tbody></table></div>
<div class="pager"><span data-range></span><div><button type="button" data-prev>${es ? 'Anterior' : 'Previous'}</button><button type="button" data-next>${es ? 'Siguiente' : 'Next'}</button></div></div>`)
    + `</div></div>`
    + section(l, es ? 'Tipos' : 'Kinds', es ? 'Qué es cada cosa' : 'What each thing is', `<ul class="list prose">${kindsList}</ul>`, { alt: true })
    + section(l, es ? 'Cómo leerlo' : 'How to read it', es ? 'Reglas de la lista' : 'Rules of the list', `<ol class="list prose">
<li>${es ? 'Fuente única:' : 'One source:'} <a href="${NEAR_SOURCE.url}" rel="noopener">${esc(NEAR_SOURCE.name)}</a>. ${es ? `Versión de la tabla: «${esc(nearby.source.version)}». Copia tomada el ${date(nearby.retrieved, l)}.` : `Table version: “${esc(nearby.source.version)}”. Copy taken on ${date(nearby.retrieved, l)}.`} <a href="/api/v1/neighbours/source.json">${es ? 'Ver la copia' : 'See the copy'}</a>.</li>
<li>${es ? 'La lista incluye lo que está a 32.6 años luz o menos, y lo que podría estarlo según su margen de error.' : 'The list holds what lies at 32.6 light-years or less, and what may, given its margin of error.'}</li>
<li>${es ? 'La distancia sale de cuánto parece moverse el objeto en el cielo mientras la Tierra da la vuelta al Sol. Cada distancia cita su estudio.' : 'Distance comes from how much the object seems to shift in the sky as Earth goes around the Sun. Each distance cites its study.'}</li>
<li>${es ? 'Una estrella que ya estaba en el catálogo de otros mundos conserva su número. Las demás se numeraron de la más cercana a la más lejana.' : 'A star already in the catalogue of other worlds keeps its number. The rest were numbered from the nearest to the farthest.'}</li>
<li>${es ? 'Los planetas se cuentan del catálogo de otros mundos (NASA), no de esta tabla.' : 'Planets are counted from the catalogue of other worlds (NASA), not from this table.'}</li>
<li>${es ? 'Las posiciones son las del año 2000. Las estrellas se mueven; el mapa no lo muestra.' : 'Positions are for the year 2000. Stars move; the map does not show it.'}</li>
<li>${es ? 'Un valor sin fuente no se publica. Queda en una lista pública para revisión.' : 'A value with no source is not published. It goes to a public list for review.'} <a href="/api/v1/worlds/review">${es ? 'Ver cuáles' : 'See which'}</a>.</li>
</ol>`)
    + data('neighbours-i18n', i18n);
  page(l, '/atlas/neighbours/', { title: es ? 'Estrellas vecinas' : 'Nearby stars', desc: lead, body, scripts: ['/neighbours.js'], current: 'atlas' });
}

function worlds(l) {
  const es = l === 'es';
  const lead = es ? 'Todos los planetas confirmados fuera del Sistema Solar. Cada uno con un número permanente.' : 'Every confirmed planet outside the Solar System. Each with a permanent number.';
  const s = LIKE_EARTH;
  const i18n = {
    like: s, fail: es ? 'El catálogo no responde ahora. Intenta más tarde.' : 'The catalogue is not answering now. Try later.', checked: es ? 'Revisado contra NASA' : 'Checked against NASA',
    estimate: es ? 'Estimado por NASA, no medido' : 'Estimated by NASA, not measured', disputed: es ? 'en disputa' : 'disputed', none: es ? 'Nada coincide.' : 'Nothing matches.',
    hint: es ? 'Toca un punto para ver el planeta.' : 'Touch a dot to see the planet.',
    methods: Object.fromEntries(Object.entries(METHODS).map(([k, v]) => [k, v[l]])),
    cols: es ? { name: 'Planeta', dist: 'Distancia (años luz)', size: 'Tamaño (Tierra = 1)', mass: 'Masa (Tierra = 1)', year: 'Su año (días)', light: 'Luz (Tierra = 1)', found: 'Hallado' } : { name: 'Planet', dist: 'Distance (light-years)', size: 'Size (Earth = 1)', mass: 'Mass (Earth = 1)', year: 'Its year (days)', light: 'Light (Earth = 1)', found: 'Found' },
    axis: es ? { earth: 'Tierra', jupiter: 'Júpiter', day: '1 día', d10: '10 días', d100: '100 días', y1: '1 año', y10: '10 años', y100: '100 años', y1000: '1,000 años' } : { earth: 'Earth', jupiter: 'Jupiter', day: '1 day', d10: '10 days', d100: '100 days', y1: '1 year', y10: '10 years', y100: '100 years', y1000: '1,000 years' },
    explain: es ? { near: 'Ordenados por distancia al Sol.', new: 'Ordenados por la fecha en que se publicó el hallazgo.', size: `Tamaño medido entre ${s.size[0]} y ${s.size[1]} veces el de la Tierra.`, light: `Reciben entre ${s.light[0]} y ${s.light[1]} veces la luz que recibe la Tierra. Valor publicado, no estimado.`, both: 'Las dos condiciones a la vez. Esto no dice nada sobre vida.' }
      : { near: 'Sorted by distance from the Sun.', new: 'Sorted by the date the discovery was published.', size: `Measured size between ${s.size[0]} and ${s.size[1]} times Earth's.`, light: `They receive between ${s.light[0]} and ${s.light[1]} times the light Earth gets. Published value, not estimated.`, both: 'Both conditions at once. This says nothing about life.' },
  };
  const chips = [['all', L('All', 'Todos')], ['near', L('Nearest', 'Más cercanos')], ['new', L('Newest', 'Más nuevos')], ['size', L('Size like Earth', 'Tamaño como la Tierra')], ['light', L('Light like Earth', 'Luz como la Tierra')], ['both', L('Both', 'Ambos')]];
  const tile = (label, stat, value, sub = '') => `<div class="card plain"><p class="eyebrow">${label}</p><p class="big" data-stat="${stat}">${value}</p>${sub ? `<p class="small muted">${sub}</p>` : ''}</div>`;
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [es ? 'Catálogo' : 'Catalogue']], title: es ? 'Otros mundos' : 'Other worlds', lead, extra: `${stateBadge('working', l)}${layerBadges(['OBSERVED'])}<span class="muted small" data-status>${es ? 'Cargando el catálogo' : 'Loading the catalogue'}</span>` })
    .replace('<header class="page-head">', '<div data-worlds><header class="page-head">')
    + `<section class="section"><div class="wrap"><div class="tiles">${tile(es ? 'Planetas' : 'Planets', 'planets', big(catalog.planets, l))}${tile(es ? 'Estrellas con planetas' : 'Stars with planets', 'stars', big(catalog.stars, l))}${tile(es ? 'Último número emitido' : 'Last number issued', 'last_number', big(catalog.last_number, l), 'OMN-OBJ')}${tile(es ? 'Valores no publicados' : 'Values not published', 'held', big(catalog.held, l), `<a href="/api/v1/worlds/review">${es ? 'Fuera de rango. Ver cuáles' : 'Out of range. See which'}</a>`)}</div></div></section>`
    + `<div data-ready hidden>`
    + section(l, es ? 'Imagen' : 'Picture', es ? 'Duración del año y tamaño' : 'Length of year and size', `<div class="plot"><canvas role="img" aria-label="${es ? 'Gráfica: duración del año contra tamaño de cada planeta con tamaño medido' : 'Chart: length of year against size, for every planet with a measured size'}"></canvas><div class="plot-info" data-picked><span>${i18n.hint}</span></div></div>
<p class="src">${es ? 'Cada punto es un planeta con tamaño medido. El anillo dorado es la Tierra. Hacia la derecha, años más largos. Hacia arriba, planetas más grandes.' : 'Each dot is a planet with a measured size. The gold ring is Earth. To the right, longer years. Upward, larger planets.'}</p>`, { alt: true })
    + section(l, es ? 'Buscar' : 'Search', es ? 'Todos los planetas' : 'Every planet', `<div class="chips" role="group" aria-label="${es ? 'Mostrar' : 'Show'}">${chips.map(([k, t]) => `<button type="button" class="chip" data-preset="${k}" aria-pressed="${k === 'all'}">${esc(tr(t, l))}</button>`).join('')}</div>
<div class="filter"><input type="search" aria-label="${es ? 'Buscar' : 'Search'}" placeholder="${es ? 'Nombre del planeta, de la estrella o número' : 'Planet name, star name or number'}"><select aria-label="${es ? 'Cómo se encontró' : 'How it was found'}"><option value="">${es ? 'Cualquier forma de hallazgo' : 'Found in any way'}</option></select><span class="src" data-count></span></div>
<p class="small muted" data-explain></p>
<div class="table-wrap"><table class="worlds"><thead><tr></tr></thead><tbody></tbody></table></div>
<div class="pager"><span data-range></span><div><button type="button" data-prev>${es ? 'Anterior' : 'Previous'}</button><button type="button" data-next>${es ? 'Siguiente' : 'Next'}</button></div></div>`)
    + `</div></div>`
    + section(l, es ? 'Cómo leerlo' : 'How to read it', es ? 'Reglas del catálogo' : 'Rules of the catalogue', `<ol class="list prose">
<li>${es ? 'Fuente única: NASA Exoplanet Archive. Se revisa todos los días.' : 'One source: NASA Exoplanet Archive. Checked every day.'}</li>
<li>${es ? 'Los números se emitieron por orden de hallazgo. El primero es OMN-OBJ-00001001. Un planeta nuevo recibe el siguiente.' : 'Numbers were issued in order of discovery. The first is OMN-OBJ-00001001. A new planet gets the next one.'}</li>
<li>${es ? 'Un número nunca cambia. Si NASA retira un planeta, su registro queda marcado, no borrado.' : 'A number never changes. If NASA withdraws a planet, its record is marked, not deleted.'}</li>
<li>${es ? '“≈” marca un valor que NASA estimó en vez de medir.' : '“≈” marks a value NASA estimated instead of measuring.'}</li>
<li>${es ? 'Un valor fuera de rango no se publica. Queda en una lista pública para revisión.' : 'A value out of range is not published. It goes to a public list for review.'}</li>
<li>${es ? 'Cada cambio queda en el historial del registro.' : 'Every change is kept in the record\'s history.'} <a href="/api/v1/worlds/changes">${es ? 'Ver los cambios' : 'See the changes'}</a>.</li>
</ol>`, { alt: true })
    + data('worlds-i18n', i18n);
  page(l, '/atlas/worlds/', { title: es ? 'Otros mundos' : 'Other worlds', desc: lead, body, scripts: ['/worlds.js'], current: 'atlas' });
}

function simple(slug, l, extra, ls = []) {
  const d = div(slug);
  page(l, `/${slug}/`, { title: tr(d.name, l), desc: tr(d.line, l), body: divHead(d, l, ls) + extra + nextSection(d, l), current: slug });
}

function intelligence(l) {
  const es = l === 'es';
  simple('intelligence', l, section(l, es ? 'Hoy' : 'Today', es ? 'Aún no hemos probado ningún modelo.' : 'We have not tested any model yet.', `<div class="prose"><p>${es ? 'Por eso aquí no hay tablas de resultados. No publicamos números que no medimos.' : 'So there are no result tables here. We do not publish numbers we did not measure.'}</p><p>${es ? 'Cuando citemos resultados de otros, dirán de quién son.' : 'When we quote results from others, they will say whose they are.'}</p></div>`), ['PROPOSED']);
}

function network(l) {
  const es = l === 'es';
  simple('network', l, section(l, es ? 'Hoy' : 'Today', es ? 'Un estudio. Ninguna red propia.' : 'One study. No network of our own.', docRows(documents.filter((x) => x.division === 'network'), l)
    + `<p class="note">${es ? 'omniarch.space es un sitio web en Internet. No es una red independiente.' : 'omniarch.space is a website on the Internet. It is not an independent network.'} <a href="${href(l, '/futures/#signal-delay')}">${es ? 'Calcula el retraso de una señal entre planetas' : 'Calculate the signal delay between planets'}</a>.</p>`), ['OBSERVED', 'PROPOSED']);
}

function cloud(l) {
  const es = l === 'es';
  simple('cloud', l, section(l, es ? 'Hoy' : 'Today', es ? 'Omniarch no tiene computadoras propias.' : 'Omniarch owns no computers.', `<div class="prose"><p>${es ? 'Este sitio corre en la red de Cloudflare, una empresa de la Tierra. Los datos de las fuentes en vivo vienen de NASA.' : 'This site runs on the network of Cloudflare, a company on Earth. The live feeds come from NASA.'}</p><p>${es ? 'Cuando encendamos una máquina propia, aparecerá aquí con prueba. Hasta entonces, este panel está vacío.' : 'When we switch on a machine of our own, it will appear here with proof. Until then this panel is empty.'}</p></div>
<div class="table-wrap"><table><thead><tr><th>${es ? 'Máquina' : 'Machine'}</th><th>${es ? 'Lugar' : 'Place'}</th><th>${es ? 'Estado' : 'State'}</th></tr></thead><tbody><tr><td colspan="3" class="muted">${es ? 'Ninguna.' : 'None.'}</td></tr></tbody></table></div>`), ['PROPOSED']);
}

function registryPage(l) {
  const es = l === 'es', d = div('registry');
  const classes = [...new Set(registry.map((e) => classOf(e.id)))];
  const rows = registry.map((e) => `<tr data-row data-s="${esc(`${e.id} ${tr(e.name, 'en')} ${tr(e.name, 'es')} ${tr(e.kind, l)}`.toLowerCase())}" data-t="${classOf(e.id)}"><td><span class="id">${e.id}</span></td><td><a class="strong" href="${href(l, e.path)}">${esc(tr(e.name, l))}</a><span class="sub">${esc(tr(e.summary, l))}</span></td><td>${esc(tr(e.kind, l))}</td><td>${layerBadges(e.layers)}</td></tr>`).join('\n');
  const recs = records.map((r) => `<article class="card plain" id="${r.id}"><div class="top"><span class="id">${r.id}</span><span class="num">${esc(tr(r.kind, l))}</span></div><h3>${esc(tr(r.name, l))}</h3><p>${inline(tr(r.line, l), l)}</p>${r.facts ? `<p class="foot">${r.facts.map((f) => `${esc(tr(f.k, l))}: ${esc(tr(f.v, l))} (<a href="${sources[f.src].url}" rel="noopener">${esc(sources[f.src].name)}</a>${sources[f.src].date ? `, ${esc(sources[f.src].date)}` : ''})`).join('<br>')}</p>` : ''}</article>`).join('');
  const body = divHead(d, l, ['OBSERVED', 'PROPOSED'])
    + section(l, es ? 'Buscar' : 'Search', es ? 'Todo lo que Omniarch registra' : 'Everything Omniarch records', `${searchForm(l)}
<p class="small muted" data-search-status aria-live="polite">${es ? 'Planetas, estrellas, documentos, instituciones y terminaciones de Internet. Por cualquiera de sus nombres o por su número.' : 'Planets, stars, documents, institutions and top-level Internet names. By any of their names or by number.'}</p>
<ul class="rows" data-search-results></ul>`, { id: 'search' })
    + section(l, es ? 'A mano' : 'By hand', es ? 'Identificadores asignados a mano' : 'Identifiers given by hand', `<div class="filter" data-filter="tr[data-row]" hidden><input type="search" aria-label="${es ? 'Buscar' : 'Search'}" placeholder="${es ? 'Nombre o número' : 'Name or number'}"><select aria-label="${es ? 'Clase' : 'Class'}"><option value="">${es ? 'Todas las clases' : 'All classes'}</option>${classes.map((c) => `<option value="${c}">${c} · ${esc(tr(docTypes[c], l))}</option>`).join('')}</select><span class="src"><span data-count>${registry.length}</span> / ${registry.length}</span></div>
<div class="table-wrap"><table><thead><tr><th>${es ? 'Identificador' : 'Identifier'}</th><th>${es ? 'Nombre' : 'Name'}</th><th>${es ? 'Tipo' : 'Kind'}</th><th>${es ? 'Conocimiento' : 'Knowledge'}</th></tr></thead><tbody>
${rows}
</tbody></table></div>
<p class="note">${es ? `Además: ${big(catalog.last_number - 1000, l)} identificadores del catálogo de otros mundos (del OMN-OBJ-00001001 en adelante).` : `Also: ${big(catalog.last_number - 1000, l)} identifiers in the catalogue of other worlds (from OMN-OBJ-00001001 on).`} <a href="${href(l, '/atlas/worlds/')}">${es ? 'Buscarlos' : 'Search them'}</a>.</p>
<p class="note">${es ? 'Estos nombres son internos de Omniarch. No son dominios de Internet.' : 'These names are internal to Omniarch. They are not Internet domains.'} <a href="${href(l, '/documents/OMN-PRO-000001/')}">${es ? 'Regla de los identificadores' : 'Rule for identifiers'}</a>.</p>`, { alt: true })
    + section(l, es ? 'Nombres de la Tierra' : 'Earth\'s names', es ? 'El sistema de nombres de Internet' : 'The Internet\'s name system', `<div class="tiles two"><div class="card plain"><p class="eyebrow">${es ? 'Terminaciones de Internet' : 'Top-level Internet names'}</p><p class="big">${namesStats ? big(namesStats.names, l) : '…'}</p></div><div class="card plain"><p class="eyebrow">${es ? 'De países y territorios' : 'Of countries and territories'}</p><p class="big">${namesStats ? big(namesStats.countries, l) : '…'}</p></div></div>
<p class="note">${es ? '.com, .mx, .space y todas las demás. Quién administra cada una y cómo se sirve. Se revisa todos los días.' : '.com, .mx, .space and all the others. Who runs each one and how it is served. Checked every day.'}</p>`, { aside: `<a class="btn solid" href="${href(l, '/registry/names/')}">${es ? 'Ver todas' : 'See them all'}</a>` })
    + section(l, es ? 'Redes, nombres y organizaciones' : 'Networks, names and organizations', es ? 'Internet es una red registrada, no la única posible.' : 'The Internet is one registered network, not the only possible one.', `<div class="grid two">${recs}</div>`, { alt: true })
    + section(l, es ? 'Reserva de nombres' : 'Name reservations', es ? 'Cerrada.' : 'Closed.', `<p class="prose">${es ? 'Se abrirá cuando existan cuentas, bitácora de cambios y control de abuso. Antes no.' : 'It will open when accounts, a change log and abuse controls exist. Not before.'}</p>`)
    + nextSection(d, l);
  page(l, '/registry/', { title: tr(d.name, l), desc: tr(d.line, l), body, scripts: ['/search.js'], current: d.slug });
}

function galaxiesPage(l) {
  const es = l === 'es';
  const lead = es ? 'La Vía Láctea, Andrómeda y las galaxias a su alrededor, hasta unos 11 millones de años luz. Cada una con su número.' : 'The Milky Way, Andromeda and the galaxies around them, out to about 11 million light-years. Each with its number.';
  const names = Object.fromEntries(Object.values(HAND).map((h) => [h.n, tr(objects.find((o) => o.id === `OMN-OBJ-${String(h.n).padStart(8, '0')}`).name, l)]));
  const i18n = {
    fail: es ? 'La lista no responde ahora. Intenta más tarde.' : 'The list is not answering now. Try later.', ready: es ? 'El Sol está en el centro, dentro de la Vía Láctea' : 'The Sun is at the centre, inside the Milky Way',
    hint: es ? 'Toca un punto para ver la galaxia.' : 'Touch a dot to see the galaxy.', none: es ? 'Nada coincide.' : 'Nothing matches.',
    ly: es ? 'a.l.' : 'ly', lyLong: es ? 'años luz' : 'light-years', million: es ? 'millones' : 'million', oneMillion: es ? 'millón' : 'million', suns: es ? 'Soles' : 'Suns',
    turn: es ? 'Girar' : 'Turn', pause: es ? 'Detener' : 'Stop', boundTo: es ? 'Ligada a' : 'Bound to',
    names, groups: es ? { mw: 'Vía Láctea', m31: 'Andrómeda', other: 'Ninguna' } : { mw: 'Milky Way', m31: 'Andromeda', other: 'Neither' },
    kinds: es ? { 1: 'Galaxia', 0: 'Galaxia enana' } : { 1: 'Galaxy', 0: 'Dwarf galaxy' },
    cols: es ? { name: 'Galaxia', group: 'Familia', dist: 'Distancia (años luz)', bright: 'Brillo (Soles)', size: 'Tamaño (años luz)' } : { name: 'Galaxy', group: 'Family', dist: 'Distance (light-years)', bright: 'Brightness (Suns)', size: 'Size (light-years)' },
  };
  const chips = [['all', L('All', 'Todas')], ['mw', L('Milky Way\'s', 'De la Vía Láctea')], ['m31', L('Andromeda\'s', 'De Andrómeda')], ['other', L('Neither', 'De ninguna')]];
  const tile = (label, value, sub = '') => `<div class="card plain"><p class="eyebrow">${label}</p><p class="big">${value}</p>${sub ? `<p class="small muted">${sub}</p>` : ''}</div>`;
  const src = galaxySnap.source;
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [es ? 'Catálogo' : 'Catalogue']], title: es ? 'Galaxias cercanas' : 'Nearby galaxies', lead, extra: `${stateBadge('working', l)}${layerBadges(['OBSERVED'])}<span class="muted small" data-status>${es ? 'Cargando la lista' : 'Loading the list'}</span>` })
    .replace('<header class="page-head">', '<div data-galaxies><header class="page-head">')
    + `<section class="section"><div class="wrap"><div class="tiles">${tile(es ? 'Galaxias' : 'Galaxies', big(gal.count, l))}${tile(es ? 'Ligadas a la Vía Láctea' : 'Bound to the Milky Way', big(gal.mw, l))}${tile(es ? 'Ligadas a Andrómeda' : 'Bound to Andromeda', big(gal.m31, l))}${tile(es ? 'De ninguna de las dos' : 'Bound to neither', big(gal.other, l))}</div></div></section>`
    + `<div data-ready hidden>`
    + section(l, es ? 'Mapa' : 'Map', es ? 'Nuestro vecindario de galaxias' : 'Our neighbourhood of galaxies', `<div class="plot space"><canvas tabindex="0" role="img" aria-label="${es ? 'Mapa en tres dimensiones de las galaxias cercanas. Usa las flechas para girarlo.' : 'Map in three dimensions of the nearby galaxies. Use the arrow keys to turn it.'}"></canvas>
<div class="plot-tools"><button type="button" data-spin aria-pressed="false">${i18n.turn}</button><button type="button" data-view>${es ? 'Desde arriba' : 'From above'}</button><button type="button" data-zoom="in" aria-label="${es ? 'Acercar' : 'Closer'}">+</button><button type="button" data-zoom="out" aria-label="${es ? 'Alejar' : 'Farther'}">−</button></div>
<div class="plot-info" data-picked><span>${i18n.hint}</span></div></div>
<p class="src">${es ? 'Cada punto está donde está la galaxia; su tamaño no está a escala. Blanco: ligadas a la Vía Láctea. Dorado: ligadas a Andrómeda. Azul: ninguna de las dos. Arrastra para girar; los anillos están en el plano de la Vía Láctea.' : 'Each dot is where the galaxy is; its size is not to scale. White: bound to the Milky Way. Gold: bound to Andromeda. Blue: neither. Drag to turn; the rings lie in the plane of the Milky Way.'}</p>`, { alt: true })
    + section(l, es ? 'Lista' : 'List', es ? 'De la más cercana a la más lejana' : 'From the nearest to the farthest', `<div class="chips" role="group" aria-label="${es ? 'Mostrar' : 'Show'}">${chips.map(([k, t]) => `<button type="button" class="chip" data-preset="${k}" aria-pressed="${k === 'all'}">${esc(tr(t, l))}</button>`).join('')}</div>
<div class="filter"><input type="search" aria-label="${es ? 'Buscar' : 'Search'}" placeholder="${es ? 'Nombre o número' : 'Name or number'}"><span class="src" data-count></span></div>
<div class="table-wrap"><table class="galaxies"><thead><tr></tr></thead><tbody></tbody></table></div>
<div class="pager"><span data-range></span><div><button type="button" data-prev>${es ? 'Anterior' : 'Previous'}</button><button type="button" data-next>${es ? 'Siguiente' : 'Next'}</button></div></div>`)
    + `</div></div>`
    + section(l, es ? 'Palabras' : 'Words', es ? 'Qué es cada cosa' : 'What each thing is', `<ul class="list prose">
<li><strong>${es ? 'Galaxia enana' : 'Dwarf galaxy'}.</strong> ${es ? 'Una galaxia pequeña: de mil a mil millones de estrellas. Casi todas las de esta lista.' : 'A small galaxy: from a thousand to a billion stars. Almost all on this list.'}</li>
<li><strong>${es ? 'Ligada a' : 'Bound to'}.</strong> ${es ? 'Gira alrededor de otra galaxia, atada por su gravedad.' : 'It goes around another galaxy, held by its gravity.'}</li>
<li><strong>${es ? 'Brillo' : 'Brightness'}.</strong> ${es ? 'Cuántos Soles harían falta para dar la misma luz visible.' : 'How many Suns it would take to give the same visible light.'}</li>
<li><strong>${es ? 'Tamaño' : 'Size'}.</strong> ${es ? 'De lado a lado, la parte que da la mitad de su luz. Sus bordes son difusos.' : 'Across the part that gives half of its light. Its edges are faint.'}</li>
<li><strong>${es ? 'Grupo Local' : 'Local Group'}.</strong> ${es ? 'La Vía Láctea, Andrómeda y todo lo ligado a ellas. Las de «ninguna» cercanas también suelen contarse en él.' : 'The Milky Way, Andromeda and everything bound to them. Nearby ones bound to neither are often counted in it too.'} <a href="${href(l, '/atlas/OMN-OBJ-00000002/')}">OMN-OBJ-00000002</a></li>
</ul>`, { alt: true })
    + section(l, es ? 'Cómo leerlo' : 'How to read it', es ? 'Reglas de la lista' : 'Rules of the list', `<ol class="list prose">
<li>${es ? 'Fuente única:' : 'One source:'} <a href="${src.url}" rel="noopener">${esc(src.name)}</a>, ${es ? 'versión' : 'release'} ${esc(src.release)} (${date(src.released, l)}). ${es ? 'De dominio público. Copia tomada el' : 'Public domain. Copy taken on'} ${date(galaxySnap.retrieved, l)}: <a href="/api/v1/galaxies/source.json">${es ? 'ver la copia' : 'see the copy'}</a>.</li>
<li>${es ? 'Solo galaxias confirmadas. Quedan fuera' : 'Confirmed galaxies only. Left out:'} ${big(galaxySnap.maybe.length, l)} ${es ? 'objetos que podrían ser galaxias o cúmulos de estrellas:' : 'objects that may be galaxies or star clusters:'} ${galaxySnap.maybe.map(esc).join(', ')}.</li>
<li>${es ? 'Cada valor cita el estudio de donde sale. Un valor sin fuente no se publica; queda en una lista pública para revisión.' : 'Each value cites the study it comes from. A value with no source is not published; it goes to a public list for review.'} <a href="/api/v1/worlds/review">${es ? 'Ver cuáles' : 'See which'}</a>.</li>
<li>${es ? 'Las cinco galaxias registradas a mano antes de esta lista conservan su número. Las demás se numeraron de la más cercana a la más lejana.' : 'The five galaxies registered by hand before this list keep their numbers. The rest were numbered from the nearest to the farthest.'}</li>
<li>${es ? 'El brillo en Soles es un cálculo de Omniarch con la magnitud publicada (el Sol: 4.83). Todo lo demás es tal como lo publica la fuente.' : 'Brightness in Suns is Omniarch\'s calculation from the published magnitude (the Sun: 4.83). Everything else is as the source publishes it.'}</li>
<li>${es ? 'La Vía Láctea se dibuja en su centro, a 27,000 años luz del Sol.' : 'The Milky Way is drawn at its centre, 27,000 light-years from the Sun.'}</li>
</ol>`)
    + data('galaxies-i18n', i18n);
  page(l, '/atlas/galaxies/', { title: es ? 'Galaxias cercanas' : 'Nearby galaxies', desc: lead, body, scripts: ['/galaxies.js'], current: 'atlas' });
}

function missionsPage(l) {
  const es = l === 'es';
  const lead = es ? 'Las naves que la humanidad tiene lejos de la Tierra: dónde está cada una ahora, y si la Tierra está hablando con ella.' : 'The spacecraft humanity has far from Earth: where each one is now, and whether Earth is talking to it.';
  const i18n = {
    fail: es ? 'La fuente no responde ahora. Intenta más tarde.' : 'The source is not answering now. Try later.', ready: es ? 'En vivo' : 'Live',
    none: es ? 'Ahora mismo no está hablando con ninguna.' : 'It is not talking to any right now.',
    what: Object.fromEntries(missionTexts.map((m) => [m.key, m.what[l]])),
    km: 'km', million: es ? 'millones de km' : 'million km', billion: es ? 'mil millones de km' : 'billion km',
    s: 's', min: 'min', h: 'h', day: es ? 'día' : 'day', days: es ? 'días' : 'days',
    ago: es ? 'hace' : '', agoAfter: es ? '' : 'ago', notYet: es ? 'Aún no' : 'Not yet', notListed: es ? 'Fuera de la red' : 'Not in the network',
    receiving: es ? 'Recibe su señal' : 'Receiving its signal', sending: es ? 'Le envía' : 'Sending to it', both: es ? 'Recibe y envía' : 'Receiving and sending',
    dish: es ? 'antena de' : 'dish,', m: 'm', at: es ? 'Datos de las' : 'Data from', every: es ? 'Se renueva cada minuto.' : 'Refreshed every minute.',
    positions: es ? 'Posiciones calculadas a las' : 'Positions computed at', since: es ? 'Omniarch escucha desde el' : 'Omniarch has been listening since',
    launched: es ? 'Lanzada en' : 'Launched in', far: es ? 'lejos' : 'away', light: es ? 'luz' : 'light', sun: es ? 'del Sol' : 'from the Sun',
    count: (n) => (es ? `${n} ${n === 1 ? 'nave' : 'naves'}` : `${n} ${n === 1 ? 'spacecraft' : 'spacecraft'}`),
    cols: es ? { name: 'Nave', dist: 'Distancia a la Tierra', light: 'La señal tarda', sun: 'Distancia al Sol', heard: 'Última señal recibida', year: 'Lanzada' } : { name: 'Spacecraft', dist: 'Distance from Earth', light: 'The signal takes', sun: 'Distance from the Sun', heard: 'Last signal received', year: 'Launched' },
    now: es ? { name: 'Nave', where: 'Antena', signal: 'Señal', dist: 'Distancia', light: 'La señal tarda' } : { name: 'Spacecraft', where: 'Antenna', signal: 'Signal', dist: 'Distance', light: 'The signal takes' },
  };
  const left = missionTexts.filter((m) => !missionSnap.missions.some((x) => x.key === m.key)).map((m) => m.name);
  const body = head({ l, crumbs: [[es ? 'Observatorio' : 'Observatory', '/observatory/'], [es ? 'Misiones' : 'Missions']], title: es ? 'Misiones espaciales' : 'Space missions', lead, extra: `${stateBadge('working', l)}${layerBadges(['OBSERVED'])}<span class="muted small" data-status>${es ? 'Consultando las fuentes' : 'Asking the sources'}</span>` })
    .replace('<header class="page-head">', '<div data-missions><header class="page-head">')
    + section(l, es ? 'Ahora · NASA DSN' : 'Now · NASA DSN', es ? 'La Tierra está hablando con…' : 'Earth is talking to…', `<p class="big" data-now="count">…</p>
<div class="table-wrap"><table class="now"><thead><tr><th>${i18n.now.name}</th><th>${i18n.now.where}</th><th>${i18n.now.signal}</th><th class="n">${i18n.now.dist}</th><th class="n">${i18n.now.light}</th></tr></thead><tbody data-now="rows"><tr><td colspan="5" class="muted">…</td></tr></tbody></table></div>
<p class="src"><a href="${DSN_SOURCE.url}" rel="noopener">${esc(DSN_SOURCE.name)}</a> · <span data-now="date"></span></p>
<p class="note">${es ? 'Tres estaciones en la Tierra, separadas por un tercio del planeta cada una: Goldstone (Estados Unidos), Madrid (España) y Canberra (Australia). Mientras la Tierra gira, siempre una puede ver cada nave.' : 'Three stations on Earth, each a third of the planet from the next: Goldstone (United States), Madrid (Spain) and Canberra (Australia). As Earth turns, one of them can always see each spacecraft.'}</p>`)
    + section(l, es ? 'Dónde está' : 'Where', es ? 'Cada nave, de la más cercana a la más lejana' : 'Each spacecraft, from the nearest to the farthest', `<div class="table-wrap"><table class="missions"><thead><tr><th>${i18n.cols.name}</th><th>${i18n.cols.dist}</th><th class="n">${i18n.cols.light}</th><th class="n">${i18n.cols.sun}</th><th>${i18n.cols.heard}</th></tr></thead><tbody data-where="rows"><tr><td colspan="5" class="muted">…</td></tr></tbody></table></div>
<p class="src"><a href="${HORIZONS_SOURCE.url}" rel="noopener">${esc(HORIZONS_SOURCE.name)}</a> · <span data-where="date"></span></p>
<p class="note">${es ? 'La barra crece diez veces por cada marca: la Luna está a la izquierda, Voyager 1 a la derecha.' : 'The bar grows ten times with each step: the Moon is to the left, Voyager 1 to the right.'}</p>`, { alt: true })
    + `</div>`
    + section(l, es ? 'Palabras' : 'Words', es ? 'Qué es cada cosa' : 'What each thing is', `<ul class="list prose">
<li><strong>${es ? 'Red del Espacio Profundo' : 'Deep Space Network'}.</strong> ${es ? 'Las antenas de NASA para hablar con naves lejanas, de 34 y 70 metros. También atienden naves de otras agencias.' : 'NASA\'s antennas for talking to faraway spacecraft, 34 and 70 metres across. They also serve other agencies\' spacecraft.'}</li>
<li><strong>${es ? 'La señal tarda' : 'The signal takes'}.</strong> ${es ? 'Lo que tarda la luz, o una señal de radio, en ir de la Tierra a la nave. Nada viaja más rápido.' : 'How long light, or a radio signal, takes to go from Earth to the spacecraft. Nothing travels faster.'}</li>
<li><strong>${es ? 'Última señal recibida' : 'Last signal received'}.</strong> ${es ? 'La última vez que Omniarch vio a una antena de la red recibiendo su señal. Omniarch mira cada diez minutos; entre dos miradas puede haber contactos que no ve.' : 'The last time Omniarch saw an antenna of the network receiving its signal. Omniarch looks every ten minutes; contacts between two looks can be missed.'}</li>
</ul>`)
    + section(l, es ? 'Cómo leerlo' : 'How to read it', es ? 'Reglas de la página' : 'Rules of the page', `<ol class="list prose">
<li>${es ? 'Ahora: lo que publica la Red del Espacio Profundo de NASA, tal cual, cada minuto. Solo las antenas que reciben o envían una señal; no las que están en pruebas o mantenimiento.' : 'Now: what NASA\'s Deep Space Network publishes, as it is, every minute. Only the antennas receiving or sending a signal; not those in tests or upkeep.'}</li>
<li>${es ? 'Dónde está: la distancia que calcula JPL Horizons para cada nave, pedida cada tres horas. Para las naves más lejanas es una predicción hecha con su último seguimiento.' : 'Where: the distance JPL Horizons computes for each spacecraft, asked every three hours. For the farthest ones it is a prediction made from their last tracking.'}</li>
<li>${es ? 'Cada nave de la lista se comprobó con JPL: su nombre, su código internacional de lanzamiento (sus cuatro primeras cifras son el año) y que JPL sabe dónde está hoy. Copia del' : 'Each spacecraft on the list was checked with JPL: its name, its international launch code (its first four digits are the year) and that JPL knows where it is today. Copy of'} ${date(missionSnap.retrieved, l)}: <a href="/api/v1/missions/source.json">${es ? 'ver la lista' : 'see the list'}</a>.</li>
${left.length ? `<li>${es ? 'Quedan fuera, porque JPL no da su posición de hoy:' : 'Left out, because JPL gives no position for them today:'} ${left.map(esc).join(', ')}. ${es ? 'Si la red habla con ellas, aparecen arriba en «Ahora».' : 'If the network talks to them, they appear above under "Now".'}</li>` : ''}
<li>${es ? 'Cada nave tiene su número de Omniarch y su página, en el orden de sus códigos de lanzamiento: de la más antigua a la más nueva.' : 'Each spacecraft has its Omniarch number and its page, in the order of their launch codes: from the oldest to the newest.'}</li>
</ol>`, { alt: true })
    + data('missions-i18n', { ...i18n, count: undefined, one: es ? 'nave' : 'spacecraft', many: es ? 'naves' : 'spacecraft' });
  page(l, MISSIONS_PATH, { title: es ? 'Misiones espaciales' : 'Space missions', desc: lead, body, scripts: ['/missions.js'], current: 'observatory' });
}

function moonsPage(l) {
  const es = l === 'es';
  const all = moonSnap.moons, back = all.filter((m) => m.orbit.i_deg > 90).length, sized = all.filter((m) => m.body && m.body.radius_km).length;
  const order = ['Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
  const lead = es ? `Las ${big(all.length, l)} lunas del Sistema Solar con órbita calculada por la NASA (JPL). Cada una con su número.` : `The ${big(all.length, l)} moons of the Solar System with an orbit computed by NASA (JPL). Each with its number.`;
  const i18n = {
    fail: es ? 'La lista no responde ahora. Intenta más tarde.' : 'The list is not answering now. Try later.', ready: es ? 'Dorado: giran como su planeta. Azul: giran al revés.' : 'Gold: they go round the way their planet turns. Blue: the other way.',
    hint: es ? 'Toca un punto para ver la luna.' : 'Touch a dot to see the moon.', none: es ? 'Nada coincide.' : 'Nothing matches.',
    names: { 20: es ? 'Luna' : 'Moon' }, planets: Object.fromEntries(order.map((p) => [p, es ? PLANETS[p].es : PLANETS[p].en])), keys: Object.fromEntries(order.map((p) => [PLANETS[p].key, p])),
    km: 'km', million: es ? 'millones de km' : 'million km', h: es ? 'horas' : 'hours', d: es ? 'días' : 'days', y: es ? 'años' : 'years',
    back: es ? 'Al revés' : 'Other way', fwd: es ? 'Como su planeta' : 'With its planet', none2: '—', moonsWord: es ? 'lunas' : 'moons', oneMoon: es ? 'luna' : 'moon',
    cols: es ? { name: 'Luna', planet: 'Planeta', dist: 'Distancia al planeta', turn: 'Una vuelta', size: 'Ancho (km)', way: 'Sentido' } : { name: 'Moon', planet: 'Planet', dist: 'Distance from planet', turn: 'One turn', size: 'Width (km)', way: 'Direction' },
    ticks: es ? ['1,000 km', '10,000', '100,000', '1 millón', '10 millones', '100 millones'] : ['1,000 km', '10,000', '100,000', '1 million', '10 million', '100 million'],
    label: es ? 'Cada planeta con sus lunas, a su distancia. La misma información está en la lista de abajo.' : 'Each planet with its moons, at their distances. The same information is in the list below.',
  };
  const chips = [['all', L('All', 'Todas')], ...order.filter((p) => moonCount(p)).map((p) => [PLANETS[p].key, L(PLANETS[p].en, PLANETS[p].es)])];
  const tile = (label, value, sub = '') => `<div class="card plain"><p class="eyebrow">${label}</p><p class="big">${value}</p>${sub ? `<p class="small muted">${sub}</p>` : ''}</div>`;
  const S = moonSnap.sources;
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [es ? 'Catálogo' : 'Catalogue']], title: es ? 'Lunas del Sistema Solar' : 'Moons of the Solar System', lead, extra: `${stateBadge('working', l)}${layerBadges(['OBSERVED'])}<span class="muted small" data-status>${es ? 'Cargando la lista' : 'Loading the list'}</span>` })
    .replace('<header class="page-head">', '<div data-moons><header class="page-head">')
    + `<section class="section"><div class="wrap"><div class="tiles">${tile(es ? 'Lunas' : 'Moons', big(all.length, l))}${tile(es ? 'De Saturno' : 'Saturn\'s', big(moonCount('Saturn'), l))}${tile(es ? 'De Júpiter' : 'Jupiter\'s', big(moonCount('Jupiter'), l))}${tile(es ? 'Giran al revés' : 'Go the other way', big(back, l))}</div></div></section>`
    + `<div data-ready hidden>`
    + section(l, es ? 'Sistemas' : 'Systems', es ? 'Cada planeta y sus lunas' : 'Each planet and its moons', `<div class="plot scale"><svg data-systems role="img" aria-label="${esc(i18n.label)}"></svg>
<div class="plot-info" data-picked><span>${i18n.hint}</span></div></div>
<p class="src">${es ? 'Cada punto es una luna, a su distancia media del planeta. Hacia la derecha, cada marca vale diez veces la anterior. El tamaño del punto sigue el de la luna cuando se midió. Dorado: giran como su planeta. Azul: giran al revés, casi todas lejanas y pequeñas.' : 'Each dot is a moon, at its mean distance from the planet. To the right, each mark is ten times the one before. The size of the dot follows the moon\'s when it was measured. Gold: they go round the way their planet turns. Blue: the other way, almost all far and small.'}</p>`, { alt: true })
    + section(l, es ? 'Lista' : 'List', es ? 'Planeta por planeta, de la más cercana a la más lejana' : 'Planet by planet, from the nearest to the farthest', `<div class="chips" role="group" aria-label="${es ? 'Mostrar' : 'Show'}">${chips.map(([k, t]) => `<button type="button" class="chip" data-preset="${k}" aria-pressed="${k === 'all'}">${esc(tr(t, l))}</button>`).join('')}</div>
<div class="filter"><input type="search" aria-label="${es ? 'Buscar' : 'Search'}" placeholder="${es ? 'Nombre o número' : 'Name or number'}"><span class="src" data-count></span></div>
<div class="table-wrap"><table class="moons"><thead><tr></tr></thead><tbody></tbody></table></div>
<div class="pager"><span data-range></span><div><button type="button" data-prev>${es ? 'Anterior' : 'Previous'}</button><button type="button" data-next>${es ? 'Siguiente' : 'Next'}</button></div></div>`)
    + `</div></div>`
    + section(l, es ? 'Palabras' : 'Words', es ? 'Qué es cada cosa' : 'What each thing is', `<ul class="list prose">
<li><strong>${es ? 'Luna' : 'Moon'}.</strong> ${es ? 'Un cuerpo que gira alrededor de un planeta, o de un planeta enano como Plutón.' : 'A body that goes around a planet, or around a dwarf planet such as Pluto.'}</li>
<li><strong>${es ? 'Gira al revés' : 'Goes the other way'}.</strong> ${es ? 'Da vueltas en sentido contrario al giro de su planeta. Casi siempre son lunas lejanas y pequeñas, quizá atrapadas tiempo después de que el planeta se formó.' : 'It goes around against the turn of its planet. Almost always far and small moons, perhaps captured long after the planet formed.'}</li>
<li><strong>${es ? 'Nombre provisional' : 'Provisional name'}.</strong> ${es ? 'Como «S/2023 S 57»: S de satélite, el año del hallazgo, la inicial del planeta y un número. Lo usa hasta que recibe un nombre.' : 'Like "S/2023 S 57": S for satellite, the year it was found, the planet\'s initial and a number. It keeps it until it gets a name.'}</li>
</ul>`, { alt: true })
    + section(l, es ? 'Cómo leerlo' : 'How to read it', es ? 'Reglas de la lista' : 'Rules of the list', `<ol class="list prose">
<li>${es ? 'Dos tablas de la NASA (JPL):' : 'Two tables of NASA (JPL):'} <a href="${S.orbits.url}" rel="noopener">${es ? 'órbitas' : 'orbits'}</a> ${es ? 'y' : 'and'} <a href="${S.bodies.url}" rel="noopener">${es ? 'tamaño y masa' : 'size and mass'}</a>. ${es ? 'Copia tomada el' : 'Copy taken on'} ${date(moonSnap.retrieved, l)}: <a href="/api/v1/moons/source.json">${es ? 'ver la copia' : 'see the copy'}</a>.</li>
<li>${es ? `Solo lunas con órbita calculada por JPL. La NASA cuenta a veces más lunas: las recién halladas pueden no tener órbita aún. Tamaño y masa medidos: ${big(sized, l)} de ${big(all.length, l)}.` : `Only moons with an orbit computed by JPL. NASA sometimes counts more moons: newly found ones may not have an orbit yet. Size and mass measured: ${big(sized, l)} of ${big(all.length, l)}.`}</li>
<li>${es ? 'Cada valor cita el estudio de donde sale. Si una luna aparece dos veces, se usa su órbita más reciente.' : 'Each value cites the study it comes from. If a moon appears twice, its most recent orbit is used.'}</li>
<li>${es ? 'La Luna conserva su número, 20. Las demás se numeraron planeta por planeta, de la más cercana a la más lejana.' : 'The Moon keeps its number, 20. The rest were numbered planet by planet, from the nearest to the farthest.'}</li>
<li>${es ? 'Cálculo de Omniarch: la masa como veces la de la Luna, con los GM publicados. Todo lo demás es tal como lo publica JPL.' : 'Omniarch\'s calculation: mass as times the Moon\'s, from the published GM values. Everything else is as JPL publishes it.'}</li>
</ol>`)
    + data('moons-i18n', i18n);
  page(l, MOONS_PATH, { title: es ? 'Lunas del Sistema Solar' : 'Moons of the Solar System', desc: lead, body, scripts: ['/moons.js'], current: 'atlas' });
}

function asteroidsPage(l) {
  const es = l === 'es';
  const all = astSnap.asteroids, passing = all.filter((a) => a.passes), watch = all.filter((a) => a.sentry), measured = all.filter((a) => a.diameter_km);
  const closest = passing.map((a) => ({ a, p: a.passes.reduce((x, y) => (y.au < x.au ? y : x)) })).sort((x, y) => x.p.au - y.p.au)[0];
  const n = (x, sig = 2) => new Intl.NumberFormat(es ? 'es-MX' : 'en-US', { maximumSignificantDigits: sig }).format(x);
  const nameOf = (a) => (a.name ? `${a.des} ${a.name}` : a.numbered ? a.full : a.des);
  const whenC = new Date(closest.p.at).toLocaleDateString(es ? 'es-MX' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const lead = es
    ? `Los ${big(all.length, l)} asteroides que la NASA llama potencialmente peligrosos: su órbita pasa cerca de la de la Tierra y miden más de unos 140 metros. Estar en la lista no quiere decir que vayan a chocar. El paso más cercano de los próximos 100 años: ${nameOf(closest.a)}, el ${whenC}, a ${big(Math.round(closest.p.au * AU_KM / 1000) * 1000, l)} km.`
    : `The ${big(all.length, l)} asteroids NASA calls potentially hazardous: their orbit comes near Earth's and they are larger than about 140 metres. Being on the list does not mean they will hit. The closest pass of the next 100 years: ${nameOf(closest.a)}, on ${whenC}, at ${big(Math.round(closest.p.au * AU_KM / 1000) * 1000, l)} km.`;
  const i18n = {
    fail: es ? 'La lista no responde ahora. Intenta más tarde.' : 'The list is not answering now. Try later.', ready: es ? 'Un punto por cada paso cerca de la Tierra.' : 'One dot for each pass near Earth.',
    hint: es ? 'Toca un punto para ver el paso.' : 'Touch a dot to see the pass.', none: es ? 'Nada coincide.' : 'Nothing matches.',
    m: 'm', ld: es ? 'veces la distancia a la Luna' : 'times the distance to the Moon', ldShort: es ? '× Luna' : '× Moon', km: 'km', million: es ? 'millones de km' : 'million km', est: es ? 'estimado' : 'estimate', noPass: '—',
    axisY: es ? 'Distancia, en veces la de la Luna' : 'Distance, in times the Moon\'s', moon: es ? 'La Luna' : 'The Moon',
    cols: es ? { name: 'Asteroide', size: 'Ancho (m)', next: 'Próximo paso cerca', dist: 'A cuánto (× Luna)', moid: 'Su órbita, a (km)' } : { name: 'Asteroid', size: 'Width (m)', next: 'Next close pass', dist: 'How close (× Moon)', moid: 'Its orbit, at (km)' },
    label: es ? 'Cada paso de un asteroide cerca de la Tierra en los próximos 100 años: cuándo y a qué distancia. La misma información está en la lista de abajo.' : 'Each pass of an asteroid near Earth in the next 100 years: when, and how close. The same information is in the list below.',
    AU_KM, LD_KM,
  };
  const chips = [['all', L('All', 'Todos')], ['soon', L('Pass in the next 10 years', 'Pasan en los próximos 10 años')], ['measured', L('Size measured', 'Tamaño medido')], ['named', L('With a name', 'Con nombre')], ['watch', L('On the impact list', 'En la lista de impactos')]];
  const tile = (label, value, sub = '') => `<div class="card plain"><p class="eyebrow">${label}</p><p class="big">${value}</p>${sub ? `<p class="small muted">${sub}</p>` : ''}</div>`;
  const S = astSnap.sources;
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [es ? 'Catálogo' : 'Catalogue']], title: es ? 'Asteroides que podrían ser peligrosos' : 'Asteroids that could be dangerous', lead, extra: `${stateBadge('working', l)}${layerBadges(['OBSERVED'])}<span class="muted small" data-status>${es ? 'Cargando la lista' : 'Loading the list'}</span>` })
    .replace('<header class="page-head">', '<div data-asteroids><header class="page-head">')
    + `<section class="section"><div class="wrap"><div class="tiles">${tile(es ? 'Asteroides' : 'Asteroids', big(all.length, l))}${tile(es ? 'Pasarán cerca en 100 años' : 'Will pass near in 100 years', big(passing.length, l))}${tile(es ? 'Con tamaño medido' : 'Size measured', big(measured.length, l))}${tile(es ? 'En la lista de posibles impactos' : 'On the list of possible impacts', big(watch.length, l), es ? 'Con probabilidades muy bajas' : 'With very low chances')}</div></div></section>`
    + `<div data-ready hidden>`
    + section(l, es ? 'Pasos' : 'Passes', es ? 'Los próximos 100 años' : 'The next 100 years', `<div class="plot scale"><svg data-passes role="img" aria-label="${esc(i18n.label)}"></svg>
<div class="plot-info" data-picked><span>${i18n.hint}</span></div></div>
<p class="src">${es ? 'Cada punto es un paso a menos de 7.5 millones de km de la Tierra. Hacia arriba, más cerca; la línea marca la distancia a la Luna. El tamaño del punto sigue el del asteroide.' : 'Each dot is a pass closer than 7.5 million km to Earth. Higher means closer; the line marks the distance to the Moon. The size of the dot follows the asteroid\'s.'}</p>`, { alt: true })
    + section(l, es ? 'Lista' : 'List', es ? 'Por su próximo paso cerca' : 'By their next close pass', `<div class="chips" role="group" aria-label="${es ? 'Mostrar' : 'Show'}">${chips.map(([k, t]) => `<button type="button" class="chip" data-preset="${k}" aria-pressed="${k === 'all'}">${esc(tr(t, l))}</button>`).join('')}</div>
<div class="filter"><input type="search" aria-label="${es ? 'Buscar' : 'Search'}" placeholder="${es ? 'Nombre o número' : 'Name or number'}"><span class="src" data-count></span></div>
<div class="table-wrap"><table class="asteroids"><thead><tr></tr></thead><tbody></tbody></table></div>
<div class="pager"><span data-range></span><div><button type="button" data-prev>${es ? 'Anterior' : 'Previous'}</button><button type="button" data-next>${es ? 'Siguiente' : 'Next'}</button></div></div>`)
    + `</div></div>`
    + section(l, es ? 'Palabras' : 'Words', es ? 'Qué es cada cosa' : 'What each thing is', `<ul class="list prose">
<li><strong>${es ? 'Potencialmente peligroso' : 'Potentially hazardous'}.</strong> ${es ? 'Término de la NASA: su órbita pasa a menos de 7.5 millones de km de la de la Tierra y su brillo dice que mide más de unos 140 m. Es una lista para vigilar, no una alarma.' : 'NASA\'s term: its orbit comes within 7.5 million km of Earth\'s and its brightness says it is larger than about 140 m. It is a list to watch, not an alarm.'}</li>
<li><strong>${es ? 'Lo más que se acerca su órbita' : 'Closest its orbit comes'}.</strong> ${es ? 'Donde los dos caminos, el suyo y el de la Tierra, pasan más cerca. No dice cuándo ni si los dos cuerpos estarán ahí a la vez.' : 'Where the two paths, its own and Earth\'s, come closest. It does not say when, or whether both bodies will be there at once.'}</li>
<li><strong>${es ? 'Paso cerca' : 'Close pass'}.</strong> ${es ? 'Una fecha en que sí estará cerca de la Tierra: a menos de 7.5 millones de km, unas 19 veces la distancia a la Luna.' : 'A date when it will be near Earth: closer than 7.5 million km, about 19 times the distance to the Moon.'}</li>
<li><strong>${es ? 'Lista de posibles impactos' : 'List of possible impacts'}.</strong> ${es ? 'Sentry, de la NASA, calcula si un asteroide podría chocar en los próximos 100 años. Cuando llegan observaciones nuevas, casi siempre sale de la lista.' : 'NASA\'s Sentry computes whether an asteroid could hit in the next 100 years. When new observations arrive, it almost always leaves the list.'}</li>
</ul>`, { alt: true })
    + section(l, es ? 'Cómo leerlo' : 'How to read it', es ? 'Reglas de la lista' : 'Rules of the list', `<ol class="list prose">
<li>${es ? 'Tres servicios de la NASA (JPL):' : 'Three NASA (JPL) services:'} <a href="${S.list.page}" rel="noopener">${es ? 'la lista y sus datos' : 'the list and its data'}</a>, <a href="${S.passes.page}" rel="noopener">${es ? 'los pasos cercanos' : 'the close passes'}</a> ${es ? 'y' : 'and'} <a href="${S.watch.page}" rel="noopener">${es ? 'la lista de posibles impactos' : 'the list of possible impacts'}</a>. ${es ? 'Copia tomada el' : 'Copy taken on'} ${date(astSnap.retrieved, l)}: <a href="/api/v1/asteroids/source.json">${es ? 'ver la copia' : 'see the copy'}</a>.</li>
<li>${es ? `Tamaño medido en ${big(measured.length, l)}. Para los demás, Omniarch lo estima con su brillo publicado, para una superficie que refleja entre el 25% y el 5% de la luz: por eso se da un intervalo.` : `Size measured for ${big(measured.length, l)}. For the rest, Omniarch estimates it from the published brightness, for a surface that reflects between 25% and 5% of light: hence a range.`}</li>
<li>${es ? 'Numerados en el orden de la NASA: primero los que tienen número oficial, por su número; luego los demás, por su designación.' : 'Numbered in NASA\'s order: first those with an official number, by number; then the rest, by designation.'}</li>
</ol>`)
    + data('asteroids-i18n', i18n);
  page(l, ASTEROIDS_PATH, { title: es ? 'Asteroides que podrían ser peligrosos' : 'Asteroids that could be dangerous', desc: lead, body, scripts: ['/asteroids.js'], current: 'atlas' });
}

function skyI18n(l) {
  const es = l === 'es';
  return {
    sun: es ? 'Sol' : 'Sun', moon: es ? 'Luna' : 'Moon', none: es ? 'Nada por ahora.' : 'Nothing for now.',
    types: es ? { Total: 'Total', Annular: 'Anular', Partial: 'Parcial', Hybrid: 'Híbrido', Penumbral: 'Penumbral' } : { Total: 'Total', Annular: 'Annular', Partial: 'Partial', Hybrid: 'Hybrid', Penumbral: 'Penumbral' },
    phases: es ? { new: 'Luna nueva', first: 'Cuarto creciente', full: 'Luna llena', last: 'Cuarto menguante' } : { new: 'New moon', first: 'First quarter', full: 'Full moon', last: 'Last quarter' },
    marks: es ? { T: 'con eclipse total de Sol', A: 'con eclipse anular de Sol', P: 'con eclipse parcial de Sol', H: 'con eclipse híbrido de Sol', t: 'con eclipse total de Luna', p: 'con eclipse parcial de Luna', n: 'con eclipse penumbral de Luna' } : { T: 'with a total solar eclipse', A: 'with an annular solar eclipse', P: 'with a partial solar eclipse', H: 'with a hybrid solar eclipse', t: 'with a total lunar eclipse', p: 'with a partial lunar eclipse', n: 'with a penumbral lunar eclipse' },
    lasts: es ? 'Dura' : 'Lasts', of: es ? 'de' : 'of', yourTime: es ? 'Horas en tu zona horaria' : 'Times in your time zone',
  };
}

function skyPage(l) {
  const es = l === 'es';
  const S = skySnap.source;
  const lead = es ? 'Los eclipses de Sol y de Luna hasta 2040, y las fases de la Luna. Las horas, en la de tu reloj.' : 'Solar and lunar eclipses up to 2040, and the phases of the Moon. Times in your own clock\'s.';
  const i18n = skyI18n(l);
  const body = head({ l, crumbs: [[es ? 'Observatorio' : 'Observatory', '/observatory/'], [es ? 'Calendario' : 'Calendar']], title: es ? 'Calendario del cielo' : 'Calendar of the sky', lead, extra: `${stateBadge('working', l)}${layerBadges(['OBSERVED'])}<span class="muted small" data-status></span>` })
    .replace('<header class="page-head">', '<div data-sky><header class="page-head">')
    + `<section class="section"><div class="wrap"><div class="tiles"><div class="card plain"><p class="eyebrow">${es ? 'Próximo eclipse de Sol' : 'Next solar eclipse'}</p><p class="big" data-sky="sun">…</p><p class="small muted" data-sky="sun-where"></p></div><div class="card plain"><p class="eyebrow">${es ? 'Próximo eclipse total de Sol' : 'Next total solar eclipse'}</p><p class="big" data-sky="total">…</p><p class="small muted" data-sky="total-where"></p></div><div class="card plain"><p class="eyebrow">${es ? 'Próximo eclipse de Luna' : 'Next lunar eclipse'}</p><p class="big" data-sky="moon">…</p><p class="small muted" data-sky="moon-where"></p></div><div class="card plain"><p class="eyebrow">${es ? 'Próxima luna llena' : 'Next full moon'}</p><p class="big" data-sky="full">…</p></div></div></div></section>`
    + section(l, es ? 'Eclipses' : 'Eclipses', es ? 'De aquí a 2040' : 'From now to 2040', `<div class="table-wrap"><table class="sky"><thead><tr><th>${es ? 'Fecha' : 'Date'}</th><th>${es ? 'Eclipse' : 'Eclipse'}</th><th class="n">${es ? 'Duración' : 'Duration'}</th><th>${es ? 'Dónde se ve' : 'Where it can be seen'}</th></tr></thead><tbody data-sky="eclipses"></tbody></table></div>
<p class="src"><a href="${S.url}" rel="noopener">${esc(S.name)}</a>. ${es ? 'Hora del momento máximo, en tu zona horaria. La duración es la de la parte total o anular en el centro del camino (Sol), o la de la parte en la sombra (Luna).' : 'Time of the greatest moment, in your time zone. The duration is that of the total or annular part at the centre of the path (Sun), or of the part in the shadow (Moon).'}</p>
<p class="note">${es ? 'Mirar el Sol sin un filtro hecho para eso daña los ojos, también durante un eclipse.' : 'Looking at the Sun without a filter made for it harms the eyes, also during an eclipse.'}</p>`, { alt: true })
    + section(l, es ? 'Meteoros' : 'Meteors', es ? 'Lluvias de estrellas' : 'Meteor showers', `<p class="prose">${es ? `Las ${big(meteorSnap.showers.length, l)} lluvias de estrellas establecidas por la IAU, con la fecha de su máximo cada año y el cometa del que vienen.` : `The ${big(meteorSnap.showers.length, l)} meteor showers established by the IAU, with the date of their peak each year and the comet they come from.`}</p>`, { aside: `<a class="btn" href="${href(l, METEORS_PATH)}">${es ? 'Ver las lluvias' : 'See the showers'}</a>` })
    + section(l, es ? 'Luna' : 'Moon', es ? 'Fases de los próximos meses' : 'Phases of the coming months', `<div class="table-wrap"><table class="phases"><thead><tr><th>${i18n.phases.new}</th><th>${i18n.phases.first}</th><th>${i18n.phases.full}</th><th>${i18n.phases.last}</th></tr></thead><tbody data-sky="phases"></tbody></table></div>
<p class="src"><a href="${S.phases}" rel="noopener">${es ? 'Fases de la Luna 2001–2100, NASA' : 'Phases of the Moon 2001–2100, NASA'}</a>. ${es ? 'En tu zona horaria.' : 'In your time zone.'}</p>`, { alt: true })
    + section(l, es ? 'Palabras' : 'Words', es ? 'Qué es cada cosa' : 'What each thing is', `<ul class="list prose">
<li><strong>${es ? 'Eclipse de Sol' : 'Solar eclipse'}.</strong> ${es ? 'La Luna pasa entre la Tierra y el Sol. Total: lo tapa por completo y se hace de noche unos minutos. Anular: queda un anillo de Sol. Parcial: tapa una parte. Híbrido: total en unos lugares, anular en otros. Solo se ve en una franja de la Tierra.' : 'The Moon passes between Earth and the Sun. Total: it covers it completely and night falls for a few minutes. Annular: a ring of Sun is left. Partial: it covers part of it. Hybrid: total in some places, annular in others. It is seen only along a strip of Earth.'}</li>
<li><strong>${es ? 'Eclipse de Luna' : 'Lunar eclipse'}.</strong> ${es ? 'La Tierra pasa entre el Sol y la Luna. Total: la Luna entra entera en la sombra y se ve rojiza. Parcial: entra una parte. Penumbral: solo se oscurece un poco; cuesta notarlo. Se ve desde toda la mitad de la Tierra donde es de noche.' : 'Earth passes between the Sun and the Moon. Total: the Moon goes fully into the shadow and looks reddish. Partial: part of it does. Penumbral: it only dims a little; hard to notice. It is seen from the whole half of Earth where it is night.'}</li>
<li><strong>${es ? 'Fases de la Luna' : 'Phases of the Moon'}.</strong> ${es ? 'Cuánto de su cara iluminada vemos. Nueva: nada. Cuarto creciente y menguante: la mitad. Llena: toda.' : 'How much of its lit face we see. New: none. First and last quarter: half. Full: all of it.'}</li>
</ul>`)
    + section(l, es ? 'Cómo leerlo' : 'How to read it', es ? 'Reglas del calendario' : 'Rules of the calendar', `<ol class="list prose">
<li>${es ? 'Fuente: el sitio de eclipses de la NASA, cálculos de Fred Espenak (NASA Goddard). La NASA permite reproducir estos datos con su crédito. Copia tomada el' : 'Source: NASA\'s eclipse site, calculations by Fred Espenak (NASA Goddard). NASA allows reproducing these data with credit. Copy taken on'} ${date(skySnap.retrieved, l)}: <a href="/api/v1/sky/source.json">${es ? 'ver la copia' : 'see the copy'}</a>.</li>
<li>${es ? 'Las tablas de eclipses dan la hora en tiempo dinámico, unos 69 segundos adelante de la hora universal. Omniarch resta esos segundos y la muestra en tu zona horaria; puede variar un minuto.' : 'The eclipse tables give the time in dynamical time, about 69 seconds ahead of universal time. Omniarch takes those seconds off and shows it in your time zone; it may be a minute off.'}</li>
<li>${es ? 'Las regiones donde se ve cada eclipse son las que escribe la NASA, traducidas por Omniarch.' : 'The regions where each eclipse can be seen are as NASA writes them.'}</li>
</ol>`, { alt: true })
    + `</div>` + data('sky-i18n', i18n) + data('sky-data', skyData(l));
  page(l, SKY_PATH, { title: es ? 'Calendario del cielo' : 'Calendar of the sky', desc: lead, body, scripts: ['/sky.js'], current: 'observatory' });
}

function starsPage(l) {
  const es = l === 'es';
  const all = brightSnap.stars, named = all.filter((x) => x.iau).length;
  const ly = (x) => (x.plx && x.plx.v > 0 && (!x.plx.e || x.plx.v / x.plx.e >= 5) ? 3261.5638 / x.plx.v : null);
  const within = all.filter((x) => ly(x) && ly(x) <= 100).length;
  const lead = es ? `Las ${big(all.length, l)} estrellas que se ven sin telescopio en una noche oscura, en un solo mapa del cielo. Cada una con su número.` : `The ${big(all.length, l)} stars seen without a telescope on a dark night, on one map of the sky. Each with its number.`;
  const i18n = {
    fail: es ? 'La lista no responde ahora. Intenta más tarde.' : 'The list is not answering now. Try later.', ready: es ? 'El cielo entero, visto desde la Tierra' : 'The whole sky, as seen from Earth',
    hint: es ? 'Toca una estrella para verla.' : 'Touch a star to see it.', none: es ? 'Nada coincide.' : 'Nothing matches.',
    cons: Object.fromEntries(Object.entries(CONS).map(([k, c]) => [k, c[es ? 'es' : 'en']])), ly: es ? 'años luz' : 'light-years', mag: es ? 'brillo' : 'brightness',
    colours: es ? ['blanco azulado', 'blanca', 'blanco amarillento', 'amarilla', 'anaranjada', 'roja'] : ['bluish white', 'white', 'yellowish white', 'yellow', 'orange', 'red'],
    cols: es ? { name: 'Estrella', con: 'Constelación', v: 'Brillo', dist: 'Distancia (años luz)', colour: 'Color' } : { name: 'Star', con: 'Constellation', v: 'Brightness', dist: 'Distance (light-years)', colour: 'Colour' },
    north: es ? 'Norte' : 'North', south: es ? 'Sur' : 'South', equator: es ? 'Ecuador celeste' : 'Celestial equator',
    label: es ? 'Mapa del cielo entero con las estrellas que se ven a simple vista. La misma información está en la lista de abajo.' : 'Map of the whole sky with the stars seen with the naked eye. The same information is in the list below.',
  };
  const chips = [['all', L('All', 'Todas')], ['bright', L('Brightest', 'Las más brillantes')], ['named', L('With a name', 'Con nombre')], ['near', L('Within 100 light-years', 'A menos de 100 años luz')]];
  const tile = (label, value, sub = '') => `<div class="card plain"><p class="eyebrow">${label}</p><p class="big">${value}</p>${sub ? `<p class="small muted">${sub}</p>` : ''}</div>`;
  const S = brightSnap.sources, ads = (bib) => `https://ui.adsabs.harvard.edu/abs/${encodeURIComponent(bib)}`;
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [es ? 'Catálogo' : 'Catalogue']], title: es ? 'Estrellas a simple vista' : 'Naked-eye stars', lead, extra: `${stateBadge('working', l)}${layerBadges(['OBSERVED'])}<span class="muted small" data-status>${es ? 'Cargando el cielo' : 'Loading the sky'}</span>` })
    .replace('<header class="page-head">', '<div data-stars><header class="page-head">')
    + `<section class="section"><div class="wrap"><div class="tiles">${tile(es ? 'Estrellas' : 'Stars', big(all.length, l))}${tile(es ? 'Con nombre oficial' : 'With an official name', big(named, l))}${tile(es ? 'A menos de 100 años luz' : 'Within 100 light-years', big(within, l))}${tile(es ? 'Constela&shy;ciones' : 'Constel&shy;lations', '88')}</div></div></section>`
    + `<div data-ready hidden>`
    + section(l, es ? 'Mapa' : 'Map', es ? 'El cielo entero' : 'The whole sky', `<div class="plot sky"><canvas tabindex="0" role="img" aria-label="${esc(i18n.label)}"></canvas>
<div class="plot-info" data-picked><span>${i18n.hint}</span></div></div>
<p class="src">${es ? 'Todo el cielo, el del norte arriba y el del sur abajo, como un globo abierto. El tamaño del punto sigue su brillo; el color, el de la estrella. Las de una misma constelación se ven a la vez solo desde algunos lugares y en algunas épocas.' : 'The whole sky, north above and south below, like an opened globe. The size of each dot follows its brightness; the colour, the star\'s. Stars of one constellation are seen together only from some places and at some times of year.'}</p>`, { alt: true })
    + section(l, es ? 'Lista' : 'List', es ? 'De la más brillante a la más tenue' : 'From the brightest to the faintest', `<div class="chips" role="group" aria-label="${es ? 'Mostrar' : 'Show'}">${chips.map(([k, t]) => `<button type="button" class="chip" data-preset="${k}" aria-pressed="${k === 'all'}">${esc(tr(t, l))}</button>`).join('')}</div>
<div class="filter"><input type="search" aria-label="${es ? 'Buscar' : 'Search'}" placeholder="${es ? 'Nombre, constelación o número' : 'Name, constellation or number'}"><span class="src" data-count></span></div>
<div class="table-wrap"><table class="stars"><thead><tr></tr></thead><tbody></tbody></table></div>
<div class="pager"><span data-range></span><div><button type="button" data-prev>${es ? 'Anterior' : 'Previous'}</button><button type="button" data-next>${es ? 'Siguiente' : 'Next'}</button></div></div>`)
    + `</div></div>`
    + section(l, es ? 'Palabras' : 'Words', es ? 'Qué es cada cosa' : 'What each thing is', `<ul class="list prose">
<li><strong>${es ? 'Brillo (magnitud)' : 'Brightness (magnitude)'}.</strong> ${es ? 'Cuanto menor el número, más brillante. Las más brillantes tienen números negativos. A simple vista, en una noche oscura, se ve hasta cerca de 6.' : 'The smaller the number, the brighter. The brightest have negative numbers. With the naked eye, on a dark night, one sees down to about 6.'}</li>
<li><strong>${es ? 'Constelación' : 'Constellation'}.</strong> ${es ? 'Una de las 88 zonas en que se divide el cielo, con límites oficiales desde 1930.' : 'One of the 88 areas the sky is divided into, with official boundaries since 1930.'}</li>
<li><strong>${es ? 'Letra griega' : 'Greek letter'}.</strong> ${es ? 'Como «α Tauri»: una letra y la constelación en latín. Casi siempre α es la más brillante de su constelación.' : 'Like "α Tauri": a letter and the constellation in Latin. α is usually the brightest of its constellation.'}</li>
<li><strong>${es ? 'Nombre oficial' : 'Official name'}.</strong> ${es ? 'Los nombres propios que aprobó la Unión Astronómica Internacional, como Aldebaran o Polaris.' : 'The proper names approved by the International Astronomical Union, such as Aldebaran or Polaris.'}</li>
</ul>`, { alt: true })
    + section(l, es ? 'Cómo leerlo' : 'How to read it', es ? 'Reglas de la lista' : 'Rules of the list', `<ol class="list prose">
<li>${es ? 'Las estrellas: el' : 'The stars: the'} <a href="${S.stars.data}" rel="noopener">${es ? 'Catálogo de Estrellas Brillantes de Yale' : 'Yale Bright Star Catalogue'}</a> ${es ? '(5.ª edición), las de brillo menor que 6. La distancia: el paralaje de' : '(5th edition), those brighter than magnitude 6. The distance: the parallax from'} <a href="${ads(S.parallax.bib)}" rel="noopener">Hipparcos (van Leeuwen 2007)</a>${es ? ', emparejado por posición y brillo. Los nombres:' : ', matched by position and brightness. The names:'} <a href="${S.names.url}" rel="noopener">${es ? 'catálogo de nombres de estrellas de la IAU' : 'IAU Catalog of Star Names'}</a>. ${es ? 'Las constelaciones:' : 'The constellations:'} <a href="${ads(S.constellations.bib)}" rel="noopener">${es ? 'límites oficiales (Roman 1987)' : 'official boundaries (Roman 1987)'}</a>. ${es ? 'Copia tomada el' : 'Copy taken on'} ${date(brightSnap.retrieved, l)}: <a href="/api/v1/stars/source.json">${es ? 'ver la copia' : 'see the copy'}</a>.</li>
<li>${es ? 'La constelación de cada estrella sale de su posición y de los límites oficiales. Se comprobó: las 2,727 que traen su constelación en el nombre caen dentro de ella.' : 'Each star\'s constellation comes from its position and the official boundaries. It was checked: the 2,727 that carry their constellation in their name fall inside it.'}</li>
<li>${es ? 'Una estrella que el Atlas ya tenía (vecina del Sol o con planetas) conserva su número. Las demás se numeraron de la más brillante a la más tenue.' : 'A star the Atlas already held (a neighbour of the Sun, or one with planets) keeps its number. The rest were numbered from the brightest to the faintest.'}</li>
<li>${es ? 'La distancia se da solo cuando el paralaje es al menos cinco veces su margen. La luz que emite es un cálculo de Omniarch con su brillo y su distancia.' : 'The distance is given only when the parallax is at least five times its margin. The light it gives off is Omniarch\'s calculation from its brightness and distance.'}</li>
</ol>`)
    + data('stars-i18n', i18n);
  page(l, BRIGHT_PATH, { title: es ? 'Estrellas a simple vista' : 'Naked-eye stars', desc: lead, body, scripts: ['/stars.js'], current: 'atlas' });
}

function cometsPage(l) {
  const es = l === 'es';
  const all = cometSnap.comets, gone = all.filter((c) => c.gone).length, sized = all.filter((c) => c.diameter_km).length;
  const lead = es ? `Los ${big(all.length, l)} cometas periódicos numerados: los que se han visto volver al menos dos veces. Cada uno con su número.` : `The ${big(all.length, l)} numbered periodic comets: those seen coming back at least twice. Each with its number.`;
  const i18n = {
    fail: es ? 'La lista no responde ahora. Intenta más tarde.' : 'The list is not answering now. Try later.', ready: es ? 'De los que vuelven cada pocos años a los que tardan siglos' : 'From those that come back every few years to those that take centuries',
    hint: es ? 'Toca un punto para ver el cometa.' : 'Touch a dot to see the comet.', none: es ? 'Nada coincide.' : 'Nothing matches.',
    years: es ? 'años' : 'years', every: es ? 'cada' : 'every', next: es ? 'próximo, hacia' : 'next, around', gone: es ? 'perdido o deshecho' : 'lost or broken up', million: es ? 'millones de km' : 'million km',
    axis: es ? 'Vuelve cada… (años)' : 'Comes back every… (years)',
    cols: es ? { name: 'Cometa', every: 'Vuelve cada (años)', q: 'Lo más cerca del Sol', last: 'Último paso', next: 'Próximo, hacia' } : { name: 'Comet', every: 'Every (years)', q: 'Closest to the Sun', last: 'Last pass', next: 'Next, around' },
    AU_KM, label: es ? 'Cada cometa por cada cuánto vuelve. La misma información está en la lista de abajo.' : 'Each comet by how often it comes back. The same information is in the list below.',
  };
  const chips = [['all', L('All', 'Todos')], ['soon', L('Back in the next 5 years', 'Vuelven en los próximos 5 años')], ['long', L('Every 20 years or more', 'Cada 20 años o más')], ['gone', L('Lost', 'Perdidos')]];
  const tile = (label, value, sub = '') => `<div class="card plain"><p class="eyebrow">${label}</p><p class="big">${value}</p>${sub ? `<p class="small muted">${sub}</p>` : ''}</div>`;
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [es ? 'Catálogo' : 'Catalogue']], title: es ? 'Cometas' : 'Comets', lead, extra: `${stateBadge('working', l)}${layerBadges(['OBSERVED'])}<span class="muted small" data-status>${es ? 'Cargando la lista' : 'Loading the list'}</span>` })
    .replace('<header class="page-head">', '<div data-comets><header class="page-head">')
    + `<section class="section"><div class="wrap"><div class="tiles">${tile(es ? 'Cometas' : 'Comets', big(all.length, l))}${tile(es ? 'Con tamaño medido' : 'Size measured', big(sized, l))}${tile(es ? 'Perdidos o deshechos' : 'Lost or broken up', big(gone, l))}${tile(es ? 'Vuelven en los próximos 5 años' : 'Back in the next 5 years', big(all.filter((c) => (nextReturn(c) || 1e9) <= new Date().getUTCFullYear() + 5).length, l))}</div></div></section>`
    + `<div data-ready hidden>`
    + section(l, es ? 'Escala' : 'Scale', es ? 'Cada cuánto vuelven' : 'How often they come back', `<div class="plot scale"><svg data-scale role="img" aria-label="${esc(i18n.label)}"></svg>
<div class="plot-info" data-picked><span>${i18n.hint}</span></div></div>
<p class="src">${es ? 'Cada punto es un cometa. Hacia la derecha, cada marca vale diez veces la anterior. El punto más grande, el núcleo más grande cuando se midió.' : 'Each dot is a comet. To the right, each mark is ten times the one before. The bigger the dot, the bigger the core, when it was measured.'}</p>`, { alt: true })
    + section(l, es ? 'Lista' : 'List', es ? 'Por su número' : 'By their number', `<div class="chips" role="group" aria-label="${es ? 'Mostrar' : 'Show'}">${chips.map(([k, t]) => `<button type="button" class="chip" data-preset="${k}" aria-pressed="${k === 'all'}">${esc(tr(t, l))}</button>`).join('')}</div>
<div class="filter"><input type="search" aria-label="${es ? 'Buscar' : 'Search'}" placeholder="${es ? 'Nombre o número' : 'Name or number'}"><span class="src" data-count></span></div>
<div class="table-wrap"><table class="comets"><thead><tr></tr></thead><tbody></tbody></table></div>
<div class="pager"><span data-range></span><div><button type="button" data-prev>${es ? 'Anterior' : 'Previous'}</button><button type="button" data-next>${es ? 'Siguiente' : 'Next'}</button></div></div>`)
    + `</div></div>`
    + section(l, es ? 'Palabras' : 'Words', es ? 'Qué es cada cosa' : 'What each thing is', `<ul class="list prose">
<li><strong>${es ? 'Cometa' : 'Comet'}.</strong> ${es ? 'Un cuerpo de hielo y polvo. Cerca del Sol el hielo se evapora y forma la cola.' : 'A body of ice and dust. Near the Sun the ice turns to gas and makes the tail.'}</li>
<li><strong>${es ? 'Periódico numerado' : 'Numbered periodic'}.</strong> ${es ? 'Uno que se ha visto volver al menos dos veces. Su nombre empieza con su número y una P: 1P/Halley.' : 'One seen coming back at least twice. Its name starts with its number and a P: 1P/Halley.'}</li>
<li><strong>D</strong>. ${es ? 'En lugar de P: un cometa perdido o que se deshizo, como 3D/Biela.' : 'Instead of P: a comet lost or broken up, like 3D/Biela.'}</li>
</ul>`, { alt: true })
    + section(l, es ? 'Cómo leerlo' : 'How to read it', es ? 'Reglas de la lista' : 'Rules of the list', `<ol class="list prose">
<li>${es ? 'Fuente: la' : 'Source: the'} <a href="${cometSnap.source.page}" rel="noopener">${es ? 'base de datos de cuerpos pequeños de la NASA (JPL)' : 'Small-Body Database of NASA (JPL)'}</a>${es ? ', todos los cometas periódicos numerados. Copia tomada el' : ', every numbered periodic comet. Copy taken on'} ${date(cometSnap.retrieved, l)}: <a href="/api/v1/comets/source.json">${es ? 'ver la copia' : 'see the copy'}</a>.</li>
<li>${es ? 'El próximo paso es una estimación de Omniarch: el último más su periodo, como si ningún planeta lo jalara. Puede variar semanas o meses; por eso solo se da el año, y solo para los que vuelven en 20 años o menos.' : 'The next pass is Omniarch\'s estimate: the last one plus its period, as if no planet pulled it. It can be off by weeks or months; hence only the year, and only for those that come back within 20 years.'}</li>
<li>${es ? 'Numerados en el orden de sus propios números: 1P/Halley primero.' : 'Numbered in the order of their own numbers: 1P/Halley first.'}</li>
</ol>`)
    + data('comets-i18n', i18n);
  page(l, COMETS_PATH, { title: es ? 'Cometas' : 'Comets', desc: lead, body, scripts: ['/comets.js'], current: 'atlas' });
}

function meteorsPage(l) {
  const es = l === 'es';
  const all = meteorSnap.showers, withParent = all.filter((x) => x.parent).length;
  const lead = es ? `Las ${big(all.length, l)} lluvias de estrellas establecidas por la Unión Astronómica Internacional: cuándo es su máximo este año, de qué parte del cielo vienen y de qué cometa o asteroide.` : `The ${big(all.length, l)} meteor showers established by the International Astronomical Union: when they peak this year, which part of the sky they come from, and from which comet or asteroid.`;
  // The parent body, as a search: "109P/Swift-Tuttle" → "109P", "(3200) Phaethon" → "3200 Phaethon".
  const q = (p) => { if (!p) return null; let m = /^(\d+[PD])\//.exec(p); if (m) return m[1]; m = /^\((\d+)\)\s*(.*)$/.exec(p); if (m) return `${m[1]} ${m[2]}`.trim(); return null; };
  const rows = all.map((x) => [x.code, (es && SHOWER_ES[x.code]) || x.name, x.peak_sun, x.from_sun, x.to_sun, x.con ? CONS[x.con][es ? 'es' : 'en'] : null, x.speed_km_s, x.parent, q(x.parent), x.meteors, x.source.name, x.source.url]);
  const i18n = {
    none: es ? 'Nada coincide.' : 'Nothing matches.', active: es ? 'activa' : 'active', to: es ? 'al' : 'to', kms: 'km/s',
    cols: es ? { when: 'Máximo', name: 'Lluvia', sky: 'Radiante en', speed: 'Velocidad', parent: 'Cuerpo de origen' } : { when: 'Peak', name: 'Shower', sky: 'Radiant in', speed: 'Speed', parent: 'Parent body' },
    search: href(l, '/registry/'), unknown: es ? 'Sin identificar' : 'Not identified', yourTime: es ? 'Fechas de este año, en tu zona horaria' : 'This year\'s dates, in your time zone',
  };
  const chips = [['all', L('All', 'Todas')], ['parent', L('Parent body known', 'Con cuerpo de origen')], ['soon', L('Next 30 days', 'Próximos 30 días')]];
  const S = meteorSnap.source;
  const body = head({ l, crumbs: [[es ? 'Observatorio' : 'Observatory', '/observatory/'], [es ? 'Calendario' : 'Calendar', SKY_PATH], [es ? 'Lluvias de estrellas' : 'Meteor showers']], title: es ? 'Lluvias de estrellas' : 'Meteor showers', lead, extra: `${stateBadge('working', l)}${layerBadges(['OBSERVED'])}<span class="muted small" data-status></span>` })
    .replace('<header class="page-head">', '<div data-meteors><header class="page-head">')
    + section(l, es ? 'Lista' : 'List', es ? 'De la próxima a la más lejana' : 'From the next to the farthest', `<div class="chips" role="group" aria-label="${es ? 'Mostrar' : 'Show'}">${chips.map(([k, t]) => `<button type="button" class="chip" data-preset="${k}" aria-pressed="${k === 'all'}">${esc(tr(t, l))}</button>`).join('')}</div>
<div class="table-wrap"><table class="meteors"><thead><tr><th>${i18n.cols.when}</th><th>${i18n.cols.name}</th><th>${i18n.cols.sky}</th><th class="n">${i18n.cols.speed}</th><th>${i18n.cols.parent}</th></tr></thead><tbody data-meteors="rows"></tbody></table></div>
<p class="src"><a href="${S.url}" rel="noopener">${esc(S.name)}</a>${S.updated ? ` · ${es ? 'actualizada el' : 'updated'} ${esc(S.updated.replace(/,? \d\d:\d\d:\d\d UTC,?/, ','))}` : ''}</p>`)
    + section(l, es ? 'Palabras' : 'Words', es ? 'Qué es cada cosa' : 'What each thing is', `<ul class="list prose">
<li><strong>${es ? 'Lluvia de estrellas' : 'Meteor shower'}.</strong> ${es ? 'No son estrellas: son granos de polvo que dejó un cometa o un asteroide en su camino. Cada año la Tierra cruza ese camino en la misma fecha, y los granos arden al entrar al aire.' : 'They are not stars: they are grains of dust left by a comet or an asteroid along its path. Each year Earth crosses that path on the same date, and the grains burn up as they enter the air.'}</li>
<li><strong>${es ? 'Radiante' : 'Radiant'}.</strong> ${es ? 'El punto del cielo del que parecen salir todos los meteoros de una lluvia. Su constelación le da nombre casi siempre.' : 'The point in the sky all the meteors of a shower seem to come from. Its constellation almost always gives the shower its name.'}</li>
<li><strong>${es ? 'Máximo' : 'Peak'}.</strong> ${es ? 'La noche con más meteoros. Se ven mejor después de medianoche, lejos de las luces de la ciudad.' : 'The night with the most meteors. They are best seen after midnight, far from city lights.'}</li>
</ul>`, { alt: true })
    + section(l, es ? 'Cómo leerlo' : 'How to read it', es ? 'Reglas de la lista' : 'Rules of the list', `<ol class="list prose">
<li>${es ? 'Fuente: el' : 'Source: the'} <a href="${S.url}" rel="noopener">${es ? 'Centro de Datos de Meteoros de la IAU' : 'IAU Meteor Data Center'}</a>${es ? ', sus lluvias establecidas. Cada lluvia tiene varias mediciones, de distintos estudios: se usa la que reúne más meteoros, y el cuerpo de origen se toma de cualquiera de ellas. Copia tomada el' : ', its established showers. Each shower has several solutions, from different studies: the one with the most meteors is used, and the parent body is taken from any of them. Copy taken on'} ${date(meteorSnap.retrieved, l)}: <a href="/api/v1/meteors/source.json">${es ? 'ver la copia' : 'see the copy'}</a>.</li>
<li>${es ? 'La fuente da el máximo como la posición del Sol en el cielo, que se repite cada año. Omniarch la convierte en la fecha de este año; puede variar unas horas.' : 'The source gives the peak as the Sun\'s position in the sky, which repeats every year. Omniarch turns it into this year\'s date; it can be off by a few hours.'}</li>
<li>${es ? 'La constelación de cada radiante es un cálculo de Omniarch con su posición y los límites oficiales. Algunas lluvias llevan el nombre de una constelación vecina: el radiante se mueve día a día.' : 'The constellation of each radiant is Omniarch\'s calculation from its position and the official boundaries. Some showers carry the name of a neighbouring constellation: the radiant moves day by day.'}</li>
<li>${es ? `Cuerpo de origen conocido: ${big(withParent, l)} de ${big(all.length, l)}. El enlace busca ese cometa o asteroide en Omniarch.` : `Parent body known: ${big(withParent, l)} of ${big(all.length, l)}. The link looks for that comet or asteroid in Omniarch.`}</li>
<li>${es ? 'La fuente no da cuántos meteoros se ven por hora; por eso la lista no dice cuáles son las más vistosas.' : 'The source does not give how many meteors are seen per hour; hence the list does not say which are the most striking.'}</li>
</ol>`)
    + `</div>` + data('meteors-i18n', i18n) + data('meteors-data', rows);
  page(l, METEORS_PATH, { title: es ? 'Lluvias de estrellas' : 'Meteor showers', desc: lead, body, scripts: ['/meteors.js'], current: 'observatory' });
}

// The NGC and IC catalogues: a map of the whole sky and the list, from OpenNGC (CC BY-SA 4.0).
function ngcPage(l) {
  const es = l === 'es', all = ngcSnap.objects, count = (k) => all.filter((o) => o.kind === k).length;
  const left = ngcSnap.left_out, skipped = Object.entries(left).filter(([k]) => k !== 'addendum').reduce((x, [, v]) => x + v, 0);
  const lead = es ? 'El Nuevo Catálogo General (1888) y su Catálogo Índice (1895 y 1908): miles de galaxias, cúmulos de estrellas y nebulosas. Cada uno con su número.' : 'The New General Catalogue (1888) and its Index Catalogue (1895 and 1908): thousands of galaxies, star clusters and nebulae. Each with its number.';
  const i18n = {
    fail: es ? 'La lista no responde ahora. Intenta más tarde.' : 'The list is not answering now. Try later.', ready: es ? 'Azul: galaxias. Dorado: cúmulos. Rosa: nebulosas.' : 'Blue: galaxies. Gold: clusters. Pink: nebulae.',
    hint: es ? 'Toca un punto para ver el objeto.' : 'Touch a dot to see the object.', none: es ? 'Nada coincide.' : 'Nothing matches.',
    types: Object.fromEntries(Object.entries(NGC_TYPES).map(([k, v]) => [k, v[es ? 'es' : 'en']])),
    cons: Object.fromEntries(Object.entries(CONS).map(([k, c]) => [k, c[es ? 'es' : 'en']])),
    // Spanish names: the Messier list's for Messier objects, otherwise the few in common use.
    common: es ? Object.fromEntries([...all.filter((o) => o.m && o.common[0] && MESSIER_NAMES[o.m]).map((o) => [o.common[0], MESSIER_NAMES[o.m].es]), ...[...new Set(all.map((o) => o.common[0]).filter(Boolean))].map((c) => [c, commonEs(c)]).filter(([a, b]) => a !== b)]) : {},
    cols: es ? { name: 'Objeto', kind: 'Tipo', con: 'Constelación', mag: 'Brillo', dist: 'Distancia (millones de años luz)' } : { name: 'Object', kind: 'Kind', con: 'Constellation', mag: 'Brightness', dist: 'Distance (million light-years)' },
    north: es ? 'Norte' : 'North', south: es ? 'Sur' : 'South', prev: es ? 'Anteriores' : 'Previous', next: es ? 'Siguientes' : 'Next',
    label: es ? 'Mapa del cielo con los objetos NGC e IC. La misma información está en la lista de abajo.' : 'Map of the sky with the NGC and IC objects. The same information is in the list below.',
  };
  const chips = [['all', L('All', 'Todos')], ['g', L('Galaxies', 'Galaxias')], ['c', L('Clusters', 'Cúmulos')], ['n', L('Nebulae', 'Nebulosas')], ['named', L('With a name', 'Con nombre')], ['dist', L('With a measured distance', 'Con distancia medida')], ['eye', L('Brighter than 9', 'Más brillantes que 9')]];
  const tile = (label, value) => `<div class="card plain"><p class="eyebrow">${label}</p><p class="big">${value}</p></div>`;
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], ['NGC · IC']], title: es ? 'NGC e IC' : 'NGC and IC', lead, extra: `${stateBadge('working', l)}${layerBadges(['OBSERVED'])}<span class="muted small" data-status>${es ? 'Cargando la lista' : 'Loading the list'}</span>` })
    .replace('<header class="page-head">', '<div data-ngc><header class="page-head">')
    + `<section class="section"><div class="wrap"><div class="tiles">${tile(es ? 'Galaxias' : 'Galaxies', big(count('galaxy'), l))}${tile(es ? 'Cúmulos de estrellas' : 'Star clusters', big(count('cluster'), l))}${tile(es ? 'Nebulosas' : 'Nebulae', big(count('nebula'), l))}${tile(es ? 'Galaxias con distancia' : 'Galaxies with a distance', big(ngcSnap.distances.galaxies, l))}</div></div></section>`
    + `<div data-ready hidden>`
    + section(l, es ? 'Mapa' : 'Map', es ? 'Dónde está cada uno' : 'Where each one is', `<div class="plot sky"><canvas tabindex="0" role="img" aria-label="${esc(i18n.label)}"></canvas>
<div class="plot-info" data-picked><span>${i18n.hint}</span></div></div>
<p class="src">${es ? 'Todo el cielo, el del norte arriba y el del sur abajo. La franja sin galaxias es la Vía Láctea: su polvo tapa lo que hay detrás.' : 'The whole sky, north above and south below. The band without galaxies is the Milky Way: its dust hides what lies behind.'}</p>`, { alt: true })
    + section(l, es ? 'Lista' : 'List', es ? 'En el orden del catálogo' : 'In catalogue order', `<div class="filter"><input type="search" aria-label="${es ? 'Buscar' : 'Search'}" placeholder="${es ? 'NGC 7293, Hélice, Orión…' : 'NGC 7293, Helix, Orion…'}"><span class="src" data-count></span></div>
<div class="chips" role="group" aria-label="${es ? 'Mostrar' : 'Show'}">${chips.map(([k, t]) => `<button type="button" class="chip" data-preset="${k}" aria-pressed="${k === 'all'}">${esc(tr(t, l))}</button>`).join('')}</div>
<div class="table-wrap"><table class="ngc"><thead><tr></tr></thead><tbody></tbody></table></div>
<div class="pager"><span data-range></span><div><button type="button" data-prev>${es ? 'Anterior' : 'Previous'}</button><button type="button" data-next>${es ? 'Siguiente' : 'Next'}</button></div></div>`)
    + `</div></div>`
    + section(l, es ? 'Cómo leerlo' : 'How to read it', es ? 'Reglas de la lista' : 'Rules of the list', `<ol class="list prose">
<li>${es ? 'Fuente:' : 'Source:'} <a href="${ngcSnap.source.url}" rel="noopener">OpenNGC</a> (Mattia Verga), ${es ? 'versión' : 'release'} ${esc(ngcSnap.source.release)}, ${es ? 'que revisa cada entrada del NGC y el IC contra NED, SIMBAD, HyperLeda y otras fuentes, y anota de dónde tomó cada dato. Copia tomada el' : 'which checks every NGC and IC entry against NED, SIMBAD, HyperLeda and other sources, and notes where it took each value. Copy taken on'} ${date(ngcSnap.retrieved, l)}: <a href="/api/v1/ngc/source.json">${es ? 'ver la copia' : 'see the copy'}</a>.</li>
<li>${es ? 'Licencia: OpenNGC se comparte con' : 'Licence: OpenNGC is shared under'} <a href="${ngcSnap.source.licence.url}" rel="noopener">${ngcSnap.source.licence.name}</a>${es ? '; esta lista y sus páginas también. El resto de Omniarch sigue con CC BY 4.0.' : '; so are this list and its pages. The rest of Omniarch stays CC BY 4.0.'}</li>
<li>${es ? `Quedan fuera, y no reciben número, ${big(skipped, l)} entradas que no son galaxias, cúmulos ni nebulosas: estrellas sueltas (${left['*'] || 0}), estrellas dobles (${left['**'] || 0}), novas (${left.Nova || 0}), entradas que no corresponden a nada (${left.NonEx || 0}) y otras (${left.Other || 0}). Las ${big(ngcSnap.duplicates_joined, l)} entradas que repiten a otra quedan como otro nombre de esa.` : `Left out, with no number, are ${big(skipped, l)} entries that are not galaxies, clusters or nebulae: single stars (${left['*'] || 0}), double stars (${left['**'] || 0}), novae (${left.Nova || 0}), entries that name nothing (${left.NonEx || 0}) and others (${left.Other || 0}). The ${big(ngcSnap.duplicates_joined, l)} entries that repeat another are kept as another name of it.`}</li>
<li>${es ? 'Lo que el Atlas ya tenía conserva su número: los objetos Messier y las galaxias cercanas.' : 'What the Atlas already held keeps its number: the Messier objects and the nearby galaxies.'}</li>
<li>${es ? 'Distancias de galaxias:' : 'Distances to galaxies:'} <a href="${ngcSnap.distances.url}" rel="noopener">Cosmicflows-4</a> (Tully et al. 2023), ${es ? `que combina ocho métodos y fija la escala con estrellas cefeidas, gigantes rojas y el máser de NGC 4258. Se une por el número PGC: ${big(ngcSnap.distances.galaxies, l)} galaxias tienen distancia. Las demás no: no se calculan por su corrimiento al rojo, y el paralaje que trae OpenNGC para galaxias no sirve para medirlas.` : `which combines eight methods and sets the scale with Cepheid stars, red giants and the maser in NGC 4258. Matched by PGC number: ${big(ngcSnap.distances.galaxies, l)} galaxies have a distance. The rest do not: none is worked out from redshift, and the parallax OpenNGC gives for galaxies cannot measure them.`}</li>
</ol>`, { alt: true })
    + data('ngc-i18n', i18n);
  page(l, NGC_PATH, { title: es ? 'NGC e IC' : 'NGC and IC', desc: lead, body, scripts: ['/ngc.js'], current: 'atlas' });
}

// The International Space Station: where it is now and when it passes over the reader, computed in the browser
// from the trajectory NASA's flight controllers publish. The reader's location never leaves the browser.
function issPage(l) {
  const es = l === 'es';
  const lead = es ? 'Da la vuelta a la Tierra en hora y media. Aquí, dónde está ahora y cuándo pasa sobre ti, calculado en tu navegador con la trayectoria que publica la NASA.' : 'It goes around Earth in an hour and a half. Here, where it is now and when it passes over you, computed in your browser from the trajectory NASA publishes.';
  const i18n = {
    fail: es ? 'La órbita no responde ahora. Intenta más tarde.' : 'The orbit is not answering now. Try later.',
    lat: es ? 'Latitud' : 'Latitude', lon: es ? 'Longitud' : 'Longitude', height: es ? 'Altura' : 'Height', speed: es ? 'Velocidad' : 'Speed',
    N: es ? 'N' : 'N', S: es ? 'S' : 'S', E: es ? 'E' : 'E', W: es ? 'O' : 'W', kmh: 'km/h', km: 'km',
    lit: es ? 'Al Sol' : 'In sunlight', shadow: es ? 'En la sombra de la Tierra' : 'In Earth\'s shadow',
    made: es ? 'trayectoria hecha el' : 'trajectory made on', old: es ? 'La trayectoria disponible no cubre este momento.' : 'The trajectory at hand does not cover this moment.',
    next: es ? 'próximos' : 'next', days: es ? 'días' : 'days', visible: es ? 'visibles' : 'visible', zone: es ? 'horas de tu dispositivo:' : 'times on your device:',
    compass: es ? ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'] : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'],
    asking: es ? 'Pidiendo tu ubicación al navegador…' : 'Asking your browser for your location…',
    denied: es ? 'Sin permiso para usar tu ubicación. Puedes escribirla abajo.' : 'No permission to use your location. You can type it below.',
    working: es ? 'Calculando los próximos 7 días…' : 'Working out the next 7 days…',
    none: es ? 'No pasa por encima de ti en los próximos 7 días.' : 'It does not pass over you in the next 7 days.',
    here: es ? 'Para' : 'For', days7: es ? 'próximos 7 días' : 'next 7 days',
    cols: es ? ['Cuándo', 'Dura', 'Lo más alto', 'De → a', '¿Se ve?'] : ['When', 'Lasts', 'Highest', 'From → to', 'Seen?'],
    min: es ? 'min' : 'min', yes: es ? 'Sí: brilla en el cielo oscuro' : 'Yes: it shines in a dark sky', day: es ? 'No: es de día' : 'No: it is daytime', dark: es ? 'No: va en la sombra de la Tierra' : 'No: it is in Earth\'s shadow',
    bad: es ? 'Escribe latitud y longitud en grados, por ejemplo 19.43, −99.13.' : 'Type latitude and longitude in degrees, for example 51.51, −0.13.',
    label: es ? 'Mapa de la Tierra con la posición de la estación ahora, su camino y la parte del planeta donde es de noche.' : 'Map of Earth with the station\'s position now, its path and the part of the planet where it is night.',
  };
  const tile = (k, label) => `<div class="card plain"><p class="eyebrow">${label}</p><p class="big" data-iss="${k}">…</p></div>`;
  const body = head({ l, crumbs: [[es ? 'Observatorio' : 'Observatory', '/observatory/'], [es ? 'Estación Espacial' : 'Space Station']], title: es ? 'La Estación Espacial Internacional' : 'The International Space Station', lead, extra: `${stateBadge('working', l)}${layerBadges(['OBSERVED'])}<span class="muted small" data-iss="status">${es ? 'Cargando su órbita' : 'Loading its orbit'}</span>` })
    .replace('<header class="page-head">', '<div data-issroot><header class="page-head">')
    + section(l, es ? 'Ahora' : 'Now', es ? 'Dónde está' : 'Where it is', `<div class="tiles">${tile('lat', i18n.lat)}${tile('lon', i18n.lon)}${tile('height', i18n.height)}${tile('speed', i18n.speed)}</div>
<div class="plot earth"><canvas data-iss="map" role="img" aria-label="${esc(i18n.label)}"></canvas><div class="plot-info"><span data-iss="sun">…</span></div></div>
<p class="src">${es ? 'Punto dorado: la estación ahora. Línea: su camino en la última media hora y en la próxima hora y media. Sombra: donde es de noche.' : 'Gold dot: the station now. Line: its path over the last half hour and the next hour and a half. Shade: where it is night.'}</p>`, { alt: true })
    + section(l, es ? 'Sobre ti' : 'Over you', es ? 'Cuándo pasa' : 'When it passes', `<p class="prose">${es ? 'Se ve como una estrella muy brillante que cruza el cielo en unos minutos, sin parpadear. Solo se ve poco después de que anochece o antes de que amanezca: el cielo está oscuro y a ella todavía le da el Sol.' : 'It looks like a very bright star crossing the sky in a few minutes, without blinking. It is only seen shortly after dark or before dawn: the sky is dark and the Sun still shines on it.'}</p>
<div class="row-btns"><button type="button" class="btn solid" data-iss="locate">${es ? 'Usar mi ubicación' : 'Use my location'}</button></div>
<form class="filter iss-where" data-iss="form"><label for="iss-ll" class="small muted">${es ? 'O escribe latitud y longitud' : 'Or type latitude and longitude'}</label><input id="iss-ll" type="search" name="ll" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="${es ? '19.43, -99.13' : '51.51, -0.13'}"><button type="submit" class="btn">${es ? 'Calcular' : 'Work out'}</button></form>
<p class="small muted">${es ? 'Tu ubicación se usa solo en tu navegador: no se envía a ningún lado.' : 'Your location is used only in your browser: it is not sent anywhere.'}</p>
<p class="small" data-iss="passes-status"></p>
<div class="table-wrap" data-iss="passes" hidden><table class="passes"><thead><tr></tr></thead><tbody></tbody></table></div>`)
    + `</div>`
    + section(l, es ? 'Cómo leerlo' : 'How to read it', es ? 'Reglas de esta página' : 'Rules of this page', `<ol class="list prose">
<li>${es ? 'Trayectoria:' : 'Trajectory:'} <a href="https://spotthestation.nasa.gov/" rel="noopener">${es ? 'la que publica el control de vuelo de la estación en la NASA (Houston)' : 'the one the station\'s flight controllers at NASA (Houston) publish'}</a>${es ? ', con su posición cada 4 minutos para 15 días; la renuevan unas tres veces por semana. Omniarch la toma cada 6 horas:' : ', with its position every 4 minutes for 15 days; they renew it about three times a week. Omniarch takes it every 6 hours:'} <a href="/api/v1/live/iss">${es ? 'ver los datos' : 'see the data'}</a>.</li>
<li>${es ? 'Entre esos puntos, la posición se interpola; luego se pasa a un lugar sobre la Tierra (precesión IAU 1976, tiempo sidéreo IAU 1982, elipsoide WGS84). Cálculos de Omniarch en tu navegador.' : 'Between those points the position is interpolated, then turned into a place on Earth (IAU 1976 precession, IAU 1982 sidereal time, WGS84 ellipsoid). Omniarch\'s calculations in your browser.'}</li>
<li>${es ? 'Un paso cuenta cuando sube más de 10° sobre el horizonte. Se ve si el Sol está más de 6° bajo tu horizonte y a la estación le da el Sol (fuera de la sombra de la Tierra, tomada como un cilindro). Posición del Sol: fórmula de baja precisión del Astronomical Almanac. Cálculos de Omniarch.' : 'A pass counts when it rises more than 10° above the horizon. It is seen if the Sun is more than 6° below your horizon and the station is in sunlight (outside Earth\'s shadow, taken as a cylinder). The Sun\'s position: the low-precision formula of the Astronomical Almanac. Omniarch\'s calculations.'}</li>
<li>${es ? 'Mapa:' : 'Map:'} <a href="https://www.naturalearthdata.com/" rel="noopener">Natural Earth</a> ${es ? '(dominio público).' : '(public domain).'}</li>
</ol>`, { alt: true })
    + data('iss-i18n', i18n);
  page(l, ISS_PATH, { title: es ? 'La Estación Espacial Internacional' : 'The International Space Station', desc: lead, body, scripts: ['/iss.js'], current: 'observatory' });
}

// Drawn to one scale: the size of the drawing's text sets it (CSS), so phones get a smaller copy of the same picture.
const EM_PER_KM = 0.0028;
function dwarfsPage(l) {
  const es = l === 'es', loc = es ? 'es-MX' : 'en-US';
  const n0 = (v) => new Intl.NumberFormat(loc).format(Math.round(v));
  const sig = (v, d) => new Intl.NumberFormat(loc, { maximumSignificantDigits: d }).format(v);
  const all = dwarfSnap.dwarfs, moonKm = 2 * dwarfSnap.moon.radius_km;
  const nm = (d) => DWARF_NAMES[d.number][es ? 'es' : 'en'];
  const largest = [...all].sort((a, b) => b.size.km - a.size.km)[0];
  const lead = es ? 'Mundos redondos que giran alrededor del Sol pero comparten su camino con otros cuerpos. La Unión Astronómica Internacional ha nombrado cinco.' : 'Round worlds that go around the Sun but share their path with other bodies. The International Astronomical Union has named five.';
  // To scale: the Moon and the five, side by side. Haumea as it was seen against a star on 21 January 2017.
  const figs = [{ name: es ? 'La Luna' : 'The Moon', w: moonKm, h: moonKm, moon: true, cap: `${n0(moonKm)} km` }, ...[...all].sort((a, b) => b.size.km - a.size.km).map((d) => d.limb
    ? { name: nm(d), w: d.limb.km[0], h: d.limb.km[1], cap: es ? `${n0(d.limb.km[0])} × ${n0(d.limb.km[1])} km, visto el 21 ene 2017` : `${n0(d.limb.km[0])} × ${n0(d.limb.km[1])} km, seen 21 Jan 2017` }
    : { name: nm(d), w: d.size.km, h: d.size.km, cap: `${n0(d.size.km)} km` })];
  const scale = `<div class="to-scale" role="img" aria-label="${es ? 'La Luna y los cinco planetas enanos dibujados a la misma escala.' : 'The Moon and the five dwarf planets drawn to the same scale.'}">${figs.map((f) => `<figure><svg viewBox="0 0 ${f.w} ${f.h}" width="${(f.w * EM_PER_KM).toFixed(3)}em" height="${(f.h * EM_PER_KM).toFixed(3)}em" aria-hidden="true"><ellipse cx="${f.w / 2}" cy="${f.h / 2}" rx="${f.w / 2}" ry="${f.h / 2}" class="${f.moon ? 'moon' : 'dwarf'}" vector-effect="non-scaling-stroke"/></svg><figcaption><strong>${esc(f.name)}</strong><span>${esc(f.cap)}</span></figcaption></figure>`).join('')}</div>`;
  const yrs = (d) => sig(d.orbit.period_days / 365.25, digitsOf(d.orbit.period_days));
  const width = (d) => `${d.size.at_least ? (es ? 'al menos ' : 'at least ') : ''}${n0(d.size.km)}`;
  const rows = all.map((d) => `<tr><td><a class="strong" data-mpn="${d.number}">${esc(nm(d))}</a><span class="sub mono">${d.number} · ${esc(d.designation || '')}</span></td><td class="n">${width(d)}</td><td class="n">${yrs(d)}</td><td class="n">${d.moons}</td><td class="n">${d.discovery.date ? d.discovery.date.slice(0, 4) : '—'}</td></tr>`).join('');
  const papers = [...new Map(all.flatMap((d) => [d.size, d.mass, d.rotation_hours].filter((x) => x && x.source && x.source.url.startsWith('https://doi.org/')).map((x) => [x.source.url, x.source]))).values()];
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [es ? 'Planetas enanos' : 'Dwarf planets']], title: es ? 'Planetas enanos' : 'Dwarf planets', lead, extra: `${stateBadge('working', l)}${layerBadges(['OBSERVED'])}` })
    + `<section class="section"><div class="wrap"><div class="tiles">${[[es ? 'Planetas enanos' : 'Dwarf planets', all.length], [es ? 'El más grande' : 'The largest', esc(nm(largest))], [es ? 'Con lunas' : 'With moons', all.filter((d) => d.moons).length], [es ? 'Lunas en total' : 'Moons in all', all.reduce((x, d) => x + d.moons, 0)]].map(([k, v]) => `<div class="card plain"><p class="eyebrow">${k}</p><p class="big">${v}</p></div>`).join('')}</div></div></section>`
    + section(l, es ? 'A escala' : 'To scale', es ? 'Junto a la Luna' : 'Next to the Moon', `${scale}<p class="src">${es ? 'Ancho de la Luna: radio medio de' : 'Width of the Moon: mean radius from'} <a href="${dwarfSnap.moon.source.url}" rel="noopener">JPL Horizons</a>, ${es ? 'por dos. Haumea gira tan rápido que se estiró: se dibuja con la silueta medida cuando pasó frente a una estrella.' : 'times two. Haumea spins so fast it has stretched: it is drawn with the outline measured when it passed in front of a star.'}</p>`, { alt: true })
    + section(l, es ? 'Lista' : 'List', es ? 'Los cinco' : 'The five', `<div class="table-wrap" data-dwarfs><table class="dwarfs"><thead><tr><th>${es ? 'Nombre' : 'Name'}</th><th class="n">${es ? 'Ancho (km)' : 'Width (km)'}</th><th class="n">${es ? 'Vuelta al Sol (años)' : 'Around the Sun (years)'}</th><th class="n">${es ? 'Lunas' : 'Moons'}</th><th class="n">${es ? 'Hallado' : 'Found'}</th></tr></thead><tbody>${rows}</tbody></table></div>`)
    + section(l, es ? 'Cómo leerlo' : 'How to read it', es ? 'Reglas de la lista' : 'Rules of the list', `<ol class="list prose">
<li>${es ? 'Cuáles son:' : 'Which ones:'} <a href="${dwarfSnap.list.url}" rel="noopener">${es ? 'los cinco que la IAU ha nombrado planetas enanos; Haumea fue el quinto, en 2008' : 'the five the IAU has named dwarf planets; Haumea was the fifth, in 2008'}</a>.</li>
<li>${es ? 'Órbita, rotación, lunas y descubrimiento:' : 'Orbit, rotation, moons and discovery:'} <a href="${dwarfSnap.source.url}" rel="noopener">${es ? 'base de datos de cuerpos pequeños de JPL' : 'JPL\'s Small-Body Database'}</a>. ${es ? 'Copia tomada el' : 'Copy taken on'} ${date(dwarfSnap.retrieved, l)}: <a href="/api/v1/dwarfs/source.json">${es ? 'ver la copia' : 'see the copy'}</a>.</li>
<li>${es ? 'Tamaño y masa: de JPL para Ceres y Plutón; para los demás, del estudio que los midió, cada uno revisado en su texto y su DOI:' : 'Size and mass: from JPL for Ceres and Pluto; for the rest, from the study that measured them, each checked against its text and its DOI:'} ${papers.map((p) => `<a href="${p.url}" rel="noopener">${esc(p.name)}</a>`).join('; ')}.</li>
<li>${es ? 'La masa de Makemake no se ha publicado con margen de error: no se da. La de Eris incluye a su luna Disnomia.' : 'Makemake\'s mass has not been published with a margin of error: none is given. Eris\'s includes its moon Dysnomia.'}</li>
</ol>`, { alt: true });
  page(l, DWARFS_PATH, { title: es ? 'Planetas enanos' : 'Dwarf planets', desc: lead, body, scripts: ['/dwarfs.js'], current: 'atlas' });
}

function messierPage(l) {
  const es = l === 'es';
  const all = messierSnap.objects, kindOf = (o) => (MESSIER_KINDS[o.otype] || { kind: 'galaxy' }).kind;
  const count = (k) => all.filter((o) => kindOf(o) === k).length;
  const north = all.filter((o) => o.dec > 0).length, south = all.reduce((x, o) => (o.dec < x.dec ? o : x));
  const lead = es ? 'Los 110 objetos que Charles Messier anotó para no confundirlos con cometas: nebulosas, cúmulos de estrellas y galaxias. Cada uno con su número.' : 'The 110 objects Charles Messier noted so as not to mistake them for comets: nebulae, star clusters and galaxies. Each with its number.';
  const i18n = {
    fail: es ? 'La lista no responde ahora. Intenta más tarde.' : 'The list is not answering now. Try later.', ready: es ? 'Dorado: cúmulos. Rosa: nebulosas. Azul: galaxias.' : 'Gold: clusters. Pink: nebulae. Blue: galaxies.',
    hint: es ? 'Toca un punto para ver el objeto.' : 'Touch a dot to see the object.', none: es ? 'Nada coincide.' : 'Nothing matches.',
    names: Object.fromEntries(Object.entries(MESSIER_NAMES).map(([k, v]) => [k, v[es ? 'es' : 'en']])),
    kinds: Object.fromEntries(Object.entries(MESSIER_KINDS).map(([k, v]) => [k, v.short[es ? 1 : 0]])), galaxy: es ? 'Galaxia' : 'Galaxy',
    cons: Object.fromEntries(Object.entries(CONS).map(([k, c]) => [k, c[es ? 'es' : 'en']])), ly: es ? 'años luz' : 'light-years', million: es ? 'millones' : 'million',
    cols: es ? { name: 'Objeto', kind: 'Tipo', con: 'Constelación', v: 'Brillo', dist: 'Años luz' } : { name: 'Object', kind: 'Kind', con: 'Constellation', v: 'Brightness', dist: 'Light-years' },
    north: es ? 'Norte' : 'North', south: es ? 'Sur' : 'South',
    label: es ? 'Mapa del cielo con los 110 objetos Messier. La misma información está en la lista de abajo.' : 'Map of the sky with the 110 Messier objects. The same information is in the list below.',
  };
  const chips = [['all', L('All', 'Todos')], ['cluster', L('Clusters', 'Cúmulos')], ['nebula', L('Nebulae', 'Nebulosas')], ['galaxy', L('Galaxies', 'Galaxias')]];
  const tile = (label, value) => `<div class="card plain"><p class="eyebrow">${label}</p><p class="big">${value}</p></div>`;
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [es ? 'Catálogo' : 'Catalogue']], title: es ? 'El catálogo Messier' : 'The Messier catalogue', lead, extra: `${stateBadge('working', l)}${layerBadges(['OBSERVED'])}<span class="muted small" data-status>${es ? 'Cargando la lista' : 'Loading the list'}</span>` })
    .replace('<header class="page-head">', '<div data-messier><header class="page-head">')
    + `<section class="section"><div class="wrap"><div class="tiles">${tile(es ? 'Cúmulos de estrellas' : 'Star clusters', big(count('cluster'), l))}${tile(es ? 'Nebulosas' : 'Nebulae', big(count('nebula'), l))}${tile(es ? 'Galaxias' : 'Galaxies', big(count('galaxy'), l))}${tile(es ? 'Otros' : 'Others', big(count('asterism'), l))}</div></div></section>`
    + `<div data-ready hidden>`
    + section(l, es ? 'Mapa' : 'Map', es ? 'Dónde está cada uno' : 'Where each one is', `<div class="plot sky"><canvas tabindex="0" role="img" aria-label="${esc(i18n.label)}"></canvas>
<div class="plot-info" data-picked><span>${i18n.hint}</span></div></div>
<p class="src">${es ? `Todo el cielo, el del norte arriba y el del sur abajo. ${north} de los 110 están al norte del ecuador del cielo. Messier observaba desde París: ninguno está más al sur que M${south.messier}, a ${new Intl.NumberFormat(es ? 'es-MX' : 'en-US', { maximumSignificantDigits: 3 }).format(south.dec).replace('-', '−')}°.` : `The whole sky, north above and south below. ${north} of the 110 are north of the sky's equator. Messier observed from Paris: none lies farther south than M${south.messier}, at ${new Intl.NumberFormat(es ? 'es-MX' : 'en-US', { maximumSignificantDigits: 3 }).format(south.dec).replace('-', '−')}°.`}</p>`, { alt: true })
    + section(l, es ? 'Lista' : 'List', es ? 'En el orden de Messier' : 'In Messier\'s order', `<div class="chips" role="group" aria-label="${es ? 'Mostrar' : 'Show'}">${chips.map(([k, t]) => `<button type="button" class="chip" data-preset="${k}" aria-pressed="${k === 'all'}">${esc(tr(t, l))}</button>`).join('')}</div>
<div class="table-wrap"><table class="messier"><thead><tr></tr></thead><tbody></tbody></table></div>`)
    + `</div></div>`
    + section(l, es ? 'Cómo leerlo' : 'How to read it', es ? 'Reglas de la lista' : 'Rules of the list', `<ol class="list prose">
<li>${es ? 'Fuente:' : 'Source:'} <a href="${messierSnap.source.url}" rel="noopener">SIMBAD</a> ${es ? '(CDS, Estrasburgo): tipo, posición, tamaño, brillo y nombres. Copia tomada el' : '(CDS, Strasbourg): kind, position, size, brightness and names. Copy taken on'} ${date(messierSnap.retrieved, l)}: <a href="/api/v1/messier/source.json">${es ? 'ver la copia' : 'see the copy'}</a>.</li>
<li>${es ? 'Distancia de cúmulos y nebulosas: de las mediciones que SIMBAD reúne para cada objeto, la más reciente que da margen de error; si ninguna lo da, la más reciente.' : 'Distance to clusters and nebulae: of the measurements SIMBAD gathers for each object, the most recent that gives a margin of error; if none does, the most recent.'}</li>
<li>${es ? 'Distancia de galaxias:' : 'Distance to galaxies:'} <a href="https://doi.org/10.3847/1538-4357/ac94d8" rel="noopener">Cosmicflows-4</a> (Tully et al. 2023) ${es ? `cuando la incluye (${messierSnap.objects.filter((o) => o.distance && o.distance.cf4).length} galaxias); si no, de SIMBAD, la medición hecha con el método más preciso disponible (máser, estrellas cefeidas, gigantes rojas) y, de esas, la más reciente con margen. No se usan distancias sacadas del corrimiento al rojo. Cada página cita su estudio.` : `when it lists them (${messierSnap.objects.filter((o) => o.distance && o.distance.cf4).length} galaxies); otherwise from SIMBAD, the measurement made with the most precise method available (maser, Cepheid stars, red giants) and, of those, the most recent with a margin. Distances worked out from redshift are not used. Each page cites its study.`}</li>
<li>${es ? 'La Galaxia de Andrómeda, la del Triángulo y dos galaxias pequeñas cercanas ya estaban en el Atlas y conservan su número. Los demás se numeraron en el orden de Messier.' : 'The Andromeda Galaxy, the Triangulum Galaxy and two small nearby galaxies were already in the Atlas and keep their numbers. The rest were numbered in Messier\'s order.'}</li>
<li>${es ? 'Constelación y ancho real: cálculos de Omniarch con la posición, los límites oficiales, el tamaño aparente y la distancia.' : 'Constellation and real width: Omniarch\'s calculations from the position, the official boundaries, the apparent size and the distance.'}</li>
</ol>`, { alt: true })
    + data('messier-i18n', i18n);
  page(l, MESSIER_PATH, { title: es ? 'El catálogo Messier' : 'The Messier catalogue', desc: lead, body, scripts: ['/messier.js'], current: 'atlas' });
}

function blackHolesPage(l) {
  const es = l === 'es';
  const near = bh.nearest, heavy = bh.heaviest;
  const heavyName = heavy.own ? heavy.name : es ? `el agujero negro de ${heavy.host}` : `the black hole in ${heavy.host}`;
  const lyOf = (o) => distLy(o.dist), round2 = (v) => new Intl.NumberFormat(es ? 'es-MX' : 'en-US', { maximumSignificantDigits: 2 }).format(v);
  const words = (v, en, esu) => (v >= 1e9 ? `${round2(v / 1e9)} ${es ? `mil millones de ${esu}` : `billion ${en}`}` : v >= 1e6 ? `${round2(v / 1e6)} ${es ? `millones de ${esu}` : `million ${en}`}` : `${round2(v)} ${es ? esu : en}`);
  const lead = es
    ? `Los agujeros negros cuya masa se ha medido: de unos pocos Soles a miles de millones. Cada uno con su número. El más cercano, ${near.name}, está a ${words(lyOf(near), 'light-years', 'años luz')}. El más pesado, ${heavyName}, tiene ${words(middle(heavy.mass, true), 'Suns', 'Soles')}.`
    : `The black holes whose mass has been measured: from a few Suns to billions. Each with its number. The nearest, ${near.name}, is ${words(lyOf(near), 'light-years', 'años luz')} away. The heaviest, ${heavyName}, has ${words(middle(heavy.mass, true), 'Suns', 'Soles')}.`;
  const i18n = {
    fail: es ? 'La lista no responde ahora. Intenta más tarde.' : 'The list is not answering now. Try later.', ready: es ? 'Azul: nacidos de estrellas. Verde: nacidos de un choque. Dorado: en el centro de galaxias.' : 'Blue: born from stars. Green: born from a collision. Gold: at the centres of galaxies.',
    hint: es ? 'Toca un punto para ver el agujero negro.' : 'Touch a dot to see the black hole.', none: es ? 'Nada coincide.' : 'Nothing matches.',
    ly: es ? 'años luz' : 'light-years', suns: es ? 'Soles' : 'Suns', million: es ? 'millones' : 'million', billion: es ? 'mil millones' : 'billion',
    bhOf: es ? 'Agujero negro de' : 'Black hole in', inside: es ? 'En' : 'In', mass: es ? 'Masa' : 'Mass',
    names: Object.fromEntries(Object.values(BH_HAND).map((h) => [h.n, es ? h.es : h.name])),
    families: es ? { centre: 'Centro de galaxia', star: 'Nacido de estrella', merger: 'Nacido de un choque' } : { centre: 'Galaxy centre', star: 'Born from a star', merger: 'Born from a collision' },
    methods: Object.fromEntries(Object.entries(BH_METHODS).map(([k, v]) => [k, v[l][0]])),
    is: es ? { 'at least': 'al menos', 'at most': 'como mucho', about: 'unos', range: '' } : { 'at least': 'at least', 'at most': 'at most', about: 'about', range: '' },
    ticks: es ? ['1', '10', '100', '1 mil', '10 mil', '100 mil', '1 M', '10 M', '100 M', '1,000 M', '10,000 M', '100,000 M'] : ['1', '10', '100', '1K', '10K', '100K', '1M', '10M', '100M', '1B', '10B', '100B'],
    axis: es ? 'Masa, en Soles' : 'Mass, in Suns',
    cols: es ? { name: 'Agujero negro', family: 'Familia', mass: 'Masa (Soles)', dist: 'Distancia (años luz)', method: 'Medida por' } : { name: 'Black hole', family: 'Family', mass: 'Mass (Suns)', dist: 'Distance (light-years)', method: 'Measured by' },
    label: es ? 'Escala de masas de los agujeros negros medidos. La misma información está en la lista de abajo.' : 'Mass scale of the measured black holes. The same information is in the list below.',
  };
  const chips = [['all', L('All', 'Todos')], ['centre', L('At galaxy centres', 'En el centro de galaxias')], ['star', L('Born from stars', 'Nacidos de estrellas')], ['merger', L('Born from collisions', 'Nacidos de un choque')]];
  const tile = (label, value, sub = '') => `<div class="card plain"><p class="eyebrow">${label}</p><p class="big">${value}</p>${sub ? `<p class="small muted">${sub}</p>` : ''}</div>`;
  const S = bhSnap.sources, link = (src, text) => `<a href="https://ui.adsabs.harvard.edu/abs/${encodeURIComponent(src.bib)}" rel="noopener">${esc(text)}</a>`;
  const n = (x) => new Intl.NumberFormat(es ? 'es-MX' : 'en-US', { maximumSignificantDigits: 2 }).format(x);
  const limits = bhSnap.left_out.filter(([, r]) => r === 'upper limit only').map(([x]) => x), maybeNs = bhSnap.left_out.filter(([, r]) => r !== 'upper limit only').map(([x]) => x);
  const body = head({ l, crumbs: [['Atlas', '/atlas/'], [es ? 'Catálogo' : 'Catalogue']], title: es ? 'Agujeros negros con masa medida' : 'Black holes with measured masses', lead, extra: `${stateBadge('working', l)}${layerBadges(['OBSERVED'])}<span class="muted small" data-status>${es ? 'Cargando la lista' : 'Loading the list'}</span>` })
    .replace('<header class="page-head">', '<div data-blackholes><header class="page-head">')
    + `<section class="section"><div class="wrap"><div class="tiles">${tile(es ? 'Agujeros negros' : 'Black holes', big(bh.count, l))}${tile(es ? 'En el centro de galaxias' : 'At the centres of galaxies', big(bh.centre, l))}${tile(es ? 'Nacidos de estrellas' : 'Born from stars', big(bh.star, l))}${tile(es ? 'Nacidos de un choque' : 'Born from collisions', big(bh.merger, l))}</div></div></section>`
    + `<div data-ready hidden>`
    + section(l, es ? 'Escala' : 'Scale', es ? 'Todos, por su masa' : 'All of them, by mass', `<div class="plot scale"><svg data-scale role="img" aria-label="${esc(i18n.label)}"></svg>
<div class="plot-info" data-picked><span>${i18n.hint}</span></div></div>
<p class="src">${es ? 'Cada punto es un agujero negro. Hacia la derecha, cada marca vale diez veces la anterior (M: millones). Azul: nacidos de estrellas. Verde: nacidos de un choque. Dorado: en el centro de galaxias. Un punto hueco es un límite: al menos o como mucho.' : 'Each dot is a black hole. To the right, each mark is ten times the one before (K: thousand, M: million, B: billion). Blue: born from stars. Green: born from a collision. Gold: at the centres of galaxies. A hollow dot is a limit: at least or at most.'}</p>
<p class="note">${es ? `Entre ${n(bh.gap[0])} y ${n(bh.gap[1])} Soles no hay ninguno en esta lista. Se conocen muy pocos de ese tamaño.` : `Between ${n(bh.gap[0])} and ${n(bh.gap[1])} Suns there is none on this list. Very few of that size are known.`}</p>`, { alt: true })
    + section(l, es ? 'Lista' : 'List', es ? 'Del más pesado al más ligero' : 'From the heaviest to the lightest', `<div class="chips" role="group" aria-label="${es ? 'Mostrar' : 'Show'}">${chips.map(([k, t]) => `<button type="button" class="chip" data-preset="${k}" aria-pressed="${k === 'all'}">${esc(tr(t, l))}</button>`).join('')}</div>
<div class="filter"><input type="search" aria-label="${es ? 'Buscar' : 'Search'}" placeholder="${es ? 'Nombre o número' : 'Name or number'}"><span class="src" data-count></span></div>
<div class="table-wrap"><table class="blackholes"><thead><tr></tr></thead><tbody></tbody></table></div>
<div class="pager"><span data-range></span><div><button type="button" data-prev>${es ? 'Anterior' : 'Previous'}</button><button type="button" data-next>${es ? 'Siguiente' : 'Next'}</button></div></div>`)
    + `</div></div>`
    + section(l, es ? 'Palabras' : 'Words', es ? 'Qué es cada cosa' : 'What each thing is', `<ul class="list prose">
<li><strong>${es ? 'Agujero negro' : 'Black hole'}.</strong> ${es ? 'Masa tan apretada que nada sale de ella, ni la luz. No se ve: se mide por lo que hace a su alrededor.' : 'Mass packed so tight that nothing gets out, not even light. It cannot be seen: it is measured by what it does around it.'}</li>
<li><strong>${es ? 'Nacido de una estrella' : 'Born from a star'}.</strong> ${es ? 'Lo que queda cuando una estrella muy grande se apaga: de unos pocos a unas decenas de Soles.' : 'What is left when a very large star dies: from a few to a few tens of Suns.'}</li>
<li><strong>${es ? 'En el centro de una galaxia' : 'At the centre of a galaxy'}.</strong> ${es ? 'De miles a miles de millones de Soles. La Vía Láctea tiene uno.' : 'From thousands to billions of Suns. The Milky Way has one.'} <a href="${href(l, '/atlas/OMN-OBJ-00000008/')}">${es ? 'Sagitario A*' : 'Sagittarius A*'}</a></li>
<li><strong>${es ? 'Nacido de un choque' : 'Born from a collision'}.</strong> ${es ? 'Dos agujeros negros giran uno alrededor del otro hasta fundirse en uno. El choque sacude el espacio; esa onda, la onda gravitacional, llega a la Tierra y la captan los detectores LIGO, Virgo y KAGRA.' : 'Two black holes circle each other until they merge into one. The collision shakes space; that wave, the gravitational wave, reaches Earth and is caught by the LIGO, Virgo and KAGRA detectors.'}</li>
<li><strong>${es ? 'Estrella compañera' : 'Companion star'}.</strong> ${es ? 'Una estrella que gira junto con él. Por su órbita se sabe su masa. Muchas le ceden gas, que brilla en rayos X antes de caer.' : 'A star that orbits together with it. Its orbit gives the mass. Many lose gas to it, which shines in X-rays before it falls in.'}</li>
<li><strong>${es ? 'Eco de luz' : 'Light echo'}.</strong> ${es ? 'La luz del centro tarda días en encender el gas cercano. Ese retraso da el tamaño de la órbita del gas, y con su velocidad, la masa.' : 'Light from the centre takes days to light up the gas near it. That delay gives the size of the gas\'s orbit, and with its speed, the mass.'}</li>
<li><strong>${es ? 'Nubes de agua' : 'Water clouds'}.</strong> ${es ? 'Vapor de agua que brilla como un láser natural. Su velocidad se mide con mucha precisión.' : 'Water vapour that shines like a natural laser. Its speed can be measured very precisely.'}</li>
<li><strong>${es ? 'Ancho de su borde' : 'Width of its edge'}.</strong> ${es ? 'El borde del que ni la luz regresa. Depende solo de la masa: unos 6 km por cada Sol si no gira.' : 'The edge from which not even light comes back. It depends only on the mass: about 6 km for each Sun, if it does not spin.'}</li>
</ul>`, { alt: true })
    + section(l, es ? 'Cómo leerlo' : 'How to read it', es ? 'Reglas de la lista' : 'Rules of the list', `<ol class="list prose">
<li>${es ? 'Tres fuentes.' : 'Three sources.'} ${es ? 'Centro de galaxias:' : 'Centres of galaxies:'} ${link(S.centres, 'van den Bosch (2016)')}, ${es ? 'tablas 2 y 3, distribuidas por' : 'tables 2 and 3, as distributed by'} <a href="${esc(S.centres.data)}" rel="noopener">VizieR</a>. ${es ? 'Nacidos de estrellas:' : 'Born from stars:'} ${link(S.stars, 'Marcel et al. (2026)')}, ${es ? 'tabla 1, leída del texto del estudio en' : 'Table 1, read from the paper\'s text on'} <a href="${esc(S.stars.arxiv)}" rel="noopener">arXiv</a>. ${es ? 'Nacidos de un choque:' : 'Born from a collision:'} <a href="${esc(S.collisions.page)}" rel="noopener">GWOSC</a>, ${es ? 'el catálogo de detecciones seguras de LIGO, Virgo y KAGRA (datos CC BY 4.0)' : 'the catalogue of confident detections of LIGO, Virgo and KAGRA (data CC BY 4.0)'}. ${es ? 'Copia tomada el' : 'Copy taken on'} ${date(bhSnap.retrieved, l)}: <a href="/api/v1/black-holes/source.json">${es ? 'ver la copia' : 'see the copy'}</a>.</li>
<li>${es ? 'Solo masas medidas. Quedan fuera' : 'Measured masses only. Left out:'} ${big(limits.length, l)} ${es ? 'galaxias cuya fuente solo da un límite de cuánto podría pesar su agujero negro:' : 'galaxies for which the source gives only a limit on how heavy their black hole could be:'} ${limits.map(esc).join(', ')}.</li>
<li>${es ? 'Choques: solo cuando los dos cuerpos pesan más de 3 Soles aun en el extremo bajo de su medición, así que ninguno puede ser una estrella de neutrones. Quedan fuera' : 'Collisions: only when both bodies weigh more than 3 Suns even at the low end of their measurement, so neither can be a neutron star. Left out:'} ${big(maybeNs.length, l)}: ${maybeNs.map(esc).join(', ')}. ${es ? `Tampoco entran ${big(S.collisions.without_masses, l)} detecciones que la lista publica sin masas.` : `Nor do ${big(S.collisions.without_masses, l)} detections the list publishes without masses.`}</li>
<li>${es ? 'Para un choque, la distancia es cuánto viajó su onda: cálculo de Omniarch con el corrimiento al rojo publicado y el modelo del universo de Planck 2018 (H0 = 67.4 km/s/Mpc, materia 0.315). La distancia que publica el catálogo, por la fuerza de la onda, está en su página.' : 'For a collision, the distance is how long its wave travelled: Omniarch\'s calculation from the published redshift and the Planck 2018 model of the universe (H0 = 67.4 km/s/Mpc, matter 0.315). The distance the catalogue publishes, from the strength of the wave, is on its page.'}</li>
<li>${es ? 'Cinco, a mano, de su propio estudio: Sagitario A* (GRAVITY, 2022), que conserva su número; M87* (Event Horizon Telescope, 2019), cuya otra medición sigue en su página; y Gaia BH1, BH2 y BH3 (2023 y 2024), tres agujeros negros callados que la tabla de 2026 no incluye.' : 'Five, by hand, from their own papers: Sagittarius A* (GRAVITY, 2022), which keeps its number; M87* (Event Horizon Telescope, 2019), whose other measurement stays on its page; and Gaia BH1, BH2 and BH3 (2023 and 2024), three quiet black holes the 2026 table does not include.'}</li>
<li>${es ? 'Cada valor cita el estudio de donde sale. Lo que no es una medición (como la masa de una estrella deducida de su tipo) no se publica; queda en una lista pública.' : 'Each value cites the study it comes from. What is not a measurement (such as a star\'s mass guessed from its type) is not published; it goes to a public list.'} <a href="/api/v1/worlds/review">${es ? 'Ver cuáles' : 'See which'}</a>.</li>
<li>${es ? 'Si la recopilación mide una galaxia dos veces, se usa la medición más precisa; la otra aparece en su página.' : 'If the compilation measures a galaxy twice, the more precise measurement is used; the other appears on its page.'}</li>
<li>${es ? 'Sagitario A* conserva su número. Los demás se numeraron del más cercano al más lejano.' : 'Sagittarius A* keeps its number. The rest were numbered from the nearest to the farthest.'}</li>
<li>${es ? 'Cálculos de Omniarch: el ancho del borde (4GM/c², como si no girara), las masas escritas en números comunes a partir de las potencias de diez publicadas, y las distancias en años luz. Todo lo demás es tal como lo publica la fuente.' : 'Omniarch\'s calculations: the width of the edge (4GM/c², as if it did not spin), masses written as plain numbers from the published powers of ten, and distances in light-years. Everything else is as the source publishes it.'}</li>
</ol>`)
    + data('blackholes-i18n', i18n);
  page(l, BH_PATH, { title: es ? 'Agujeros negros con masa medida' : 'Black holes with measured masses', desc: lead, body, scripts: ['/blackholes.js'], current: 'atlas' });
}

function namesPage(l) {
  const es = l === 'es';
  const lead = es ? 'Cada terminación de Internet: .com, .mx, .space y todas las demás. Quién la administra y cómo se sirve.' : 'Every top-level Internet name: .com, .mx, .space and all the others. Who runs it and how it is served.';
  const i18n = {
    fail: es ? 'La lista no responde ahora. Intenta más tarde.' : 'The list is not answering now. Try later.', checked: es ? 'Revisado contra IANA' : 'Checked against IANA',
    none: es ? 'Nada coincide.' : 'Nothing matches.', yes: es ? 'Sí' : 'Yes', no: es ? 'No' : 'No', ours: es ? 'Aquí vive Omniarch' : 'Omniarch lives here',
    kinds: es ? { g: 'Genérico', c: 'País o territorio', s: 'Uso especial' } : { g: 'Generic', c: 'Country or territory', s: 'Special use' },
    cols: es ? { name: 'Nombre', kind: 'Tipo', manager: 'Quién lo administra', ns: 'Servidores', signed: 'Firmado' } : { name: 'Name', kind: 'Kind', manager: 'Who runs it', ns: 'Servers', signed: 'Signed' },
    explain: es ? { countries: 'Uno por país o territorio. Los administra quien ese lugar designó.', generic: 'Abiertos a cualquiera, o de una marca, o de una comunidad.', scripts: 'Escritos en otros alfabetos: árabe, chino, cirílico, devanagari y más.', unsigned: 'Sus respuestas no llevan firma digital. No se pueden comprobar.' }
      : { countries: 'One per country or territory. Run by whoever that place appointed.', generic: 'Open to anyone, or of a brand, or of a community.', scripts: 'Written in other alphabets: Arabic, Chinese, Cyrillic, Devanagari and more.', unsigned: 'Their answers carry no digital signature. They cannot be checked.' },
    noChanges: es ? 'Sin cambios todavía. Omniarch vigila desde el {date}.' : 'No changes yet. Omniarch has been watching since {date}.',
    since: es ? 'Omniarch vigila desde el {date}.' : 'Omniarch has been watching since {date}.',
    added: es ? 'Alta' : 'Added', removed: es ? 'Baja' : 'Removed',
    fields: es ? { unicode: 'Escritura', kind: 'Tipo', manager: 'Administrador', script: 'Alfabeto', writing_system: 'Alfabeto', name_servers: 'Servidores', signed: 'Firma' } : { unicode: 'Written form', kind: 'Kind', manager: 'Manager', script: 'Script', writing_system: 'Script', name_servers: 'Servers', signed: 'Signature' },
  };
  const n = (k, v) => `<span data-n="${k}">${v}</span>`;
  const fallback = (k) => (namesStats && namesStats[k] != null ? big(namesStats[k], l) : '…');
  const tile = (label, k, v, sub = '') => `<div class="card plain"><p class="eyebrow">${label}</p><p class="big">${n(k, v)}</p>${sub ? `<p class="small muted">${sub}</p>` : ''}</div>`;
  const card = (tld, title, line) => `<article class="card plain" data-tld="${tld}"><div class="top"><span class="id">.${tld}</span><span class="num" data-k="kind">…</span></div><h3>${esc(title)}</h3><p>${esc(line)}</p><dl class="meta"><dt>${i18n.cols.manager}</dt><dd data-k="manager">…</dd><dt>${i18n.cols.ns}</dt><dd data-k="ns">…</dd><dt>${i18n.cols.signed}</dt><dd data-k="signed">…</dd></dl></article>`;
  const chips = [['all', L('All', 'Todos')], ['countries', L('Countries', 'Países')], ['generic', L('Generic', 'Genéricos')], ['scripts', L('Other alphabets', 'Otros alfabetos')], ['unsigned', L('Not signed', 'Sin firma')]];
  const signedPct = namesStats ? `${Math.round((namesStats.signed / namesStats.names) * 100)} %` : '…';
  const unsigned = n('unsigned', namesStats ? big(namesStats.names - namesStats.signed, l) : '…');
  const body = head({ l, crumbs: [[es ? 'Registro' : 'Registry', '/registry/'], ['OMN-REG-000003']], title: es ? 'Sistema de nombres de la Tierra' : 'Earth\'s name system', lead, extra: `${stateBadge('working', l)}${layerBadges(['OBSERVED'])}<span class="muted small" data-status>${es ? 'Cargando la lista' : 'Loading the list'}</span>` })
    .replace('<header class="page-head">', '<div data-names><header class="page-head">')
    + `<section class="section"><div class="wrap"><div class="tiles">${tile(es ? 'Terminaciones' : 'Top-level names', 'names', fallback('names'))}${tile(es ? 'De países y territorios' : 'Of countries and territories', 'countries', fallback('countries'))}${tile(es ? 'En otros alfabetos' : 'In other alphabets', 'scripts', fallback('other_scripts'))}${tile(es ? 'Firmadas' : 'Signed', 'signed', signedPct, `${es ? 'Sin firma' : 'Not signed'}: ${unsigned}`)}</div></div></section>`
    + section(l, es ? 'Dos de ellas' : 'Two of them', es ? 'Donde vive Omniarch, y México' : 'Where Omniarch lives, and Mexico', `<div class="grid two">${card('space', es ? 'Donde vive Omniarch' : 'Where Omniarch lives', es ? 'omniarch.space es un nombre dentro de .space. No es un sistema propio.' : 'omniarch.space is a name inside .space. It is not a system of its own.')}${card('mx', es ? 'México' : 'Mexico', es ? 'La terminación de México.' : 'Mexico\'s top-level name.')}</div>`, { alt: true })
    + `<div data-ready hidden>`
    + section(l, es ? 'Lista' : 'List', es ? 'Todas las terminaciones' : 'Every top-level name', `<div class="chips" role="group" aria-label="${es ? 'Mostrar' : 'Show'}">${chips.map(([k, t]) => `<button type="button" class="chip" data-preset="${k}" aria-pressed="${k === 'all'}">${esc(tr(t, l))}</button>`).join('')}</div>
<div class="filter"><input type="search" aria-label="${es ? 'Buscar' : 'Search'}" placeholder="${es ? 'Nombre o administrador' : 'Name or manager'}"><span class="src" data-count></span></div>
<p class="small muted" data-explain></p>
<div class="table-wrap"><table class="names"><thead><tr></tr></thead><tbody></tbody></table></div>
<div class="pager"><span data-range></span><div><button type="button" data-prev>${es ? 'Anterior' : 'Previous'}</button><button type="button" data-next>${es ? 'Siguiente' : 'Next'}</button></div></div>`)
    + section(l, es ? 'Bitácora' : 'Log', es ? 'Lo que cambia' : 'What changes', `<div data-changes><p class="muted">…</p></div>`, { alt: true })
    + `</div>`
    + section(l, es ? 'Palabras' : 'Words', es ? 'Qué es cada cosa' : 'What each thing is', `<ul class="list prose">
<li><strong>${es ? 'Terminación' : 'Top-level name'}.</strong> ${es ? 'La última parte de una dirección: el «.mx» de «gob.mx».' : 'The last part of an address: the “.mx” in “gob.mx”.'}</li>
<li><strong>${es ? 'Raíz' : 'Root'}.</strong> ${es ? 'La lista única de todas las terminaciones. Casi todo Internet la usa.' : 'The single list of every top-level name. Almost all of the Internet uses it.'}</li>
<li><strong>${es ? 'Servidores' : 'Servers'}.</strong> ${es ? 'Máquinas que responden dónde está cada nombre. Más de uno, por si uno falla.' : 'Machines that answer where each name is. More than one, in case one fails.'}</li>
<li><strong>${es ? 'Firmada' : 'Signed'}.</strong> ${es ? 'Sus respuestas llevan firma digital (DNSSEC). Cualquiera puede comprobar que nadie las alteró.' : 'Its answers carry a digital signature (DNSSEC). Anyone can check that nobody altered them.'}</li>
<li><strong>${es ? 'Reservadas sin uso' : 'Reserved, not in use'}.</strong> ${n('reserved', namesStats && namesStats.reserved ? namesStats.reserved.map((r) => '.' + r.name).join(' · ') : '…')}. ${es ? 'Códigos de lugares que podrían tener terminación y no la tienen.' : 'Codes of places that could have a top-level name and do not.'}</li>
</ul>`)
    + section(l, es ? 'Cómo leerlo' : 'How to read it', es ? 'Reglas de la lista' : 'Rules of the list', `<ol class="list prose">
<li>${es ? 'Tres fuentes oficiales, cada una para lo suyo:' : 'Three official sources, each for its own part:'} <a href="https://data.iana.org/TLD/tlds-alpha-by-domain.txt" rel="noopener">${es ? 'la lista de IANA' : 'IANA\'s list'}</a> (${es ? 'qué nombres existen' : 'which names exist'}), <a href="https://www.internic.net/domain/root.zone" rel="noopener">${es ? 'el archivo de la raíz' : 'the root zone file'}</a> (${es ? 'servidores y firma' : 'servers and signature'}), <a href="https://www.iana.org/domains/root/db" rel="noopener">${es ? 'la base de IANA' : 'IANA\'s database'}</a> (${es ? 'tipo, administrador y alfabeto' : 'kind, manager and alphabet'}).</li>
<li>${es ? 'Se revisa todos los días. Cada alta, baja o cambio queda en la bitácora.' : 'Checked every day. Every addition, removal or change goes into the log.'} <a href="/api/v1/names/changes">${es ? 'Bitácora en datos' : 'Log as data'}</a>.</li>
<li>${es ? 'Si la lista y el archivo de la raíz no coinciden, no se cambia nada ese día.' : 'If the list and the root zone file disagree, nothing changes that day.'}</li>
<li>${es ? 'Omniarch no da números propios a estos nombres. Son de la Tierra; Omniarch los registra.' : 'Omniarch gives these names no numbers of its own. They are Earth\'s; Omniarch records them.'} <a href="${href(l, '/registry/#OMN-REG-000003')}">OMN-REG-000003</a>.</li>
<li>${es ? 'Cada nombre de la lista lleva a su ficha oficial en IANA.' : 'Each name in the list links to its official record at IANA.'}</li>
</ol>`, { alt: true })
    + data('names-i18n', i18n);
  page(l, '/registry/names/', { title: es ? 'Sistema de nombres de la Tierra' : 'Earth\'s name system', desc: lead, body, scripts: ['/names.js'], current: 'registry' });
}

function protocols(l) {
  const es = l === 'es', d = div('protocols');
  const pros = documents.filter((x) => classOf(x.id) === 'PRO');
  const list = `<ul class="rows">${pros.map((p) => `<li><span class="id">${p.id}</span><span><a class="t" href="${href(l, `/documents/${p.id}/`)}">${esc(tr(p.title, l))}</a><span class="d">${esc(tr(p.summary, l))}</span></span><span class="r"><span class="badge PROPOSED">${esc(p.protocolState)}</span><span>v${p.version} · ${p.issued}</span></span></li>`).join('')}</ul>`;
  const body = divHead(d, l, ['PROPOSED'])
    + section(l, es ? 'Repositorio' : 'Repository', es ? 'Protocolos publicados' : 'Published protocols', list)
    + section(l, es ? 'Estados' : 'States', es ? 'La vida de un protocolo' : 'The life of a protocol', `<div class="table-wrap"><table><thead><tr><th>${es ? 'Estado' : 'State'}</th><th>${es ? 'Qué significa' : 'What it means'}</th><th class="n">${es ? 'Protocolos' : 'Protocols'}</th></tr></thead><tbody>${protocolStates.map((s) => `<tr><td><span class="badge${pros.some((p) => p.protocolState === s.key) ? ' PROPOSED' : ''}">${s.key}</span></td><td>${esc(s[l])}</td><td class="n">${pros.filter((p) => p.protocolState === s.key).length}</td></tr>`).join('')}</tbody></table></div>`, { alt: true })
    + section(l, es ? 'Hoja de ruta' : 'Roadmap', es ? 'Aún no escritos' : 'Not written yet', `<ol class="list prose">${plannedProtocols.map((p) => `<li>${esc(tr(p, l))}</li>`).join('')}</ol>`);
  page(l, '/protocols/', { title: tr(d.name, l), desc: tr(d.line, l), body, current: d.slug });
}

function archives(l) {
  const es = l === 'es', d = div('archives');
  const used = Object.keys(categories).filter((c) => documents.some((x) => x.categories.includes(c)));
  const body = divHead(d, l, ['OBSERVED', 'PROPOSED', 'SPECULATIVE'])
    + section(l, es ? 'Buscar' : 'Search', es ? 'Todos los documentos' : 'Every document', `<div class="filter" data-filter="li[data-row]" hidden><input type="search" aria-label="${es ? 'Buscar' : 'Search'}" placeholder="${es ? 'Título, tema o número' : 'Title, subject or number'}"><select aria-label="${es ? 'Categoría' : 'Category'}"><option value="">${es ? 'Todas las categorías' : 'All categories'}</option>${used.map((c) => `<option value="${c}">${esc(tr(categories[c], l))}</option>`).join('')}</select><span class="src"><span data-count>${documents.length}</span> / ${documents.length}</span></div>
${docRows(documents, l, { filter: true })}`, { aside: `<a class="btn" href="/api/v1/export.json">${es ? 'Descargar todo' : 'Download everything'}</a>` })
    + section(l, es ? 'Categorías' : 'Categories', es ? 'Cómo se ordena el archivo' : 'How the archive is ordered', `<div class="table-wrap"><table><thead><tr><th>${es ? 'Categoría' : 'Category'}</th><th class="n">${es ? 'Documentos' : 'Documents'}</th></tr></thead><tbody>${Object.entries(categories).map(([k, v]) => `<tr><td>${esc(tr(v, l))}</td><td class="n">${documents.filter((x) => x.categories.includes(k)).length}</td></tr>`).join('')}</tbody></table></div>
<p class="note">${es ? 'Cada documento se descarga como texto (Markdown) o como datos (JSON). Las imágenes y datos de terceros conservan su licencia.' : 'Each document downloads as text (Markdown) or data (JSON). Images and data from others keep their own licence.'}</p>`, { alt: true })
    + nextSection(d, l);
  page(l, '/archives/', { title: tr(d.name, l), desc: tr(d.line, l), body, current: d.slug });
}

function futures(l) {
  const es = l === 'es', d = div('futures');
  const [s1, s2, s3] = simulations;
  const bodies = [['sun', L('Sun', 'Sol')], ['mercury', L('Mercury', 'Mercurio')], ['venus', L('Venus', 'Venus')], ['earth', L('Earth', 'Tierra')], ['mars', L('Mars', 'Marte')], ['jupiter', L('Jupiter', 'Júpiter')], ['saturn', L('Saturn', 'Saturno')], ['uranus', L('Uranus', 'Urano')], ['neptune', L('Neptune', 'Neptuno')]];
  const opts = (sel) => bodies.map(([k, n]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${esc(tr(n, l))}</option>`).join('');
  const e = earth.energy;
  const marks = [
    [e.humanity.log, L('Humanity today', 'La humanidad hoy'), `${e.humanity.label} W`],
    ['16', L('Type I: all the power available on one planet', 'Tipo I: toda la potencia disponible en un planeta'), '10^16 W'],
    [e.sunlight.log, L('Sunlight reaching Earth', 'Luz del Sol que llega a la Tierra'), `${e.sunlight.label} W`],
    ['26', L('Type II: all the power of one star', 'Tipo II: toda la potencia de una estrella'), '10^26 W'],
    [e.sun.log, L('Total output of the Sun', 'Potencia total del Sol'), `${e.sun.label} W`],
    ['36', L('Type III: all the power of one galaxy', 'Tipo III: toda la potencia de una galaxia'), '10^36 W'],
  ];
  const sim1 = `<article class="sim" id="${s1.anchor}" data-sim="delay">
<div class="badges"><span class="id">${s1.id}</span>${layerBadges(s1.layers)}</div>
<h2>${esc(tr(s1.title, l))}</h2>
<p class="muted">${es ? 'Nada viaja más rápido que la luz. Esto es lo que tarda un mensaje, de ida.' : 'Nothing travels faster than light. This is how long a message takes, one way.'}</p>
<div class="controls"><div><label class="k" for="from">${es ? 'Desde' : 'From'}</label><select id="from" name="from">${opts('earth')}</select></div><div><label class="k" for="to">${es ? 'Hasta' : 'To'}</label><select id="to" name="to">${opts('mars')}</select></div></div>
<div class="out" aria-live="polite"><div><p class="k">${es ? 'Hoy' : 'Today'}</p><p class="big gold" data-out="now">—</p></div><div><p class="k">${es ? 'Mínimo – máximo' : 'Shortest – longest'}</p><p class="big" data-out="range">—</p></div><div><p class="k">${es ? 'Distancia hoy' : 'Distance today'}</p><p class="big" data-out="km">—</p></div></div>
<ul class="marks"><li>${es ? 'Tierra → Luna' : 'Earth → Moon'}<span>1.3 s</span></li><li>${es ? 'Sol → estrella más cercana (Próxima Centauri)' : 'Sun → nearest star (Proxima Centauri)'}<span>${earth.proximaYears} ${es ? 'años' : 'years'}</span></li><li>${es ? 'De un lado al otro de la Vía Láctea' : 'Across the Milky Way'}<span>${es ? 'unos 100,000 años' : 'about 100,000 years'}</span></li></ul>
<p class="src">${es ? 'Física conocida. Velocidad de la luz: 299,792.458 km/s (exacta). Posiciones aproximadas: órbitas tratadas como círculos, con datos de' : 'Known physics. Speed of light: 299,792.458 km/s (exact). Positions are approximate: orbits treated as circles, with data from'} <a href="https://ssd.jpl.nasa.gov/planets/approx_pos.html" rel="noopener">NASA/JPL</a>.</p>
</article>`;
  const sim2 = `<article class="sim" id="${s2.anchor}" data-sim="energy">
<div class="badges"><span class="id">${s2.id}</span>${layerBadges(s2.layers)}</div>
<h2>${esc(tr(s2.title, l))}</h2>
<p class="muted">${es ? 'Una forma de comparar civilizaciones: cuánta potencia usan. Es una idea, no una medición.' : 'One way to compare civilizations: how much power they use. It is an idea, not a measurement.'}</p>
<div class="controls one"><div><label class="k" for="power">${es ? 'Potencia usada' : 'Power used'}</label><input id="power" type="range" min="10" max="37" step="0.01" value="${e.humanity.log}"></div></div>
<div class="out" aria-live="polite"><div><p class="k">${es ? 'Potencia' : 'Power'}</p><p class="big"><span data-out="mant">—</span> × 10<sup data-out="exp"></sup> W</p></div><div><p class="k">${es ? 'Nivel en la escala' : 'Level on the scale'}</p><p class="big gold" data-out="k">—</p></div><div><p class="k">${es ? 'Tipo alcanzado' : 'Type reached'}</p><p class="big" data-out="type">—</p></div></div>
<ul class="marks">${marks.map(([v, n, w]) => `<li><button type="button" data-set="${v}">${esc(tr(n, l))}</button><span>${num(w)}</span></li>`).join('')}</ul>
<p class="src">${es ? 'Escala de Kardashev (1964) con la fórmula de Carl Sagan (1973): nivel = (log10 de la potencia en watts − 6) / 10. Los datos de hoy son reales:' : 'Kardashev scale (1964) with Carl Sagan\'s formula (1973): level = (log10 of power in watts − 6) / 10. Today\'s figures are real:'} ${['kardashev', 'energy', 'earthfact', 'sunfact'].filter((k) => sources[k]).map((k) => `<a href="${sources[k].url}" rel="noopener">${esc(sources[k].name)}</a>`).join(' · ')}.</p>
</article>`;
  // Speeds: km/s. Real ones measured by NASA; Starshot is a proposal, not built.
  const speeds = [
    ['17.0', L('Voyager 1 · 17 km/s', 'Voyager 1 · 17 km/s'), L('The most distant spacecraft. Its speed today, relative to the Sun.', 'La nave más lejana. Su velocidad hoy, respecto al Sol.'), 'voyager1'],
    ['192', L('Parker Solar Probe · 192 km/s', 'Parker Solar Probe · 192 km/s'), L('The fastest object people have made: 692,000 km/h, near the Sun, on 24 December 2024. It only goes that fast near the Sun.', 'Lo más rápido que ha hecho la humanidad: 692,000 km/h, junto al Sol, el 24 de diciembre de 2024. Solo va así de rápido cerca del Sol.'), 'parker'],
    [String(0.2 * 299792.458), L('Starshot · 20 % of light (idea)', 'Starshot · 20 % de la luz (idea)'), L('A proposal from 2016: one-gram sails pushed by lasers. Not built.', 'Una propuesta de 2016: velas de un gramo empujadas por láser. No construida.'), 'starshot'],
    ['299792.458', L('Light · 299,792 km/s', 'Luz · 299,792 km/s'), L('Nothing goes faster.', 'Nada va más rápido.'), null],
  ];
  const sc = earth.scale, KPC_LY = 3261.5638;
  const sim3 = `<article class="sim" id="${s3.anchor}" data-sim="trip" data-gc="${Math.round(sc.r0 * KPC_LY)}" data-m31="${Math.round(sc.m31 * KPC_LY)}">
<div class="badges"><span class="id">${s3.id}</span>${layerBadges(s3.layers)}</div>
<h2>${esc(tr(s3.title, l))}</h2>
<p class="muted">${es ? 'Las estrellas están lejos. Esto es lo que tardaría el viaje, de ida, a velocidad constante.' : 'The stars are far. This is how long the trip would take, one way, at a steady speed.'}</p>
<div class="controls"><div><label class="k" for="dest">${es ? 'Destino' : 'Destination'}</label><select id="dest" name="dest" disabled><option>${es ? 'Cargando las estrellas vecinas' : 'Loading the nearby stars'}</option></select></div><div><label class="k" for="speed">${es ? 'Velocidad' : 'Speed'}</label><select id="speed" name="speed">${speeds.map(([v, n, note], i) => `<option value="${v}" data-note="${esc(tr(note, l))}"${i === 0 ? ' selected' : ''}>${esc(tr(n, l))}</option>`).join('')}</select></div></div>
<div class="out" aria-live="polite"><div><p class="k">${es ? 'Viaje' : 'Trip'}</p><p class="big gold" data-out="trip">—</p></div><div><p class="k">${es ? 'Y el aviso de llegada tarda' : 'And the message of arrival takes'}</p><p class="big" data-out="news">—</p></div><div><p class="k">${es ? 'Distancia' : 'Distance'}</p><p class="big" data-out="dist">—</p></div></div>
<p class="small muted" data-out="note"></p>
<ul class="marks"><li>${es ? 'Centro de la Vía Láctea' : 'Centre of the Milky Way'} · ${big(Math.round(sc.r0 * KPC_LY / 1000) * 1000, l)} ${es ? 'años luz' : 'light-years'}<span data-mark="gc">—</span></li><li>${es ? 'Galaxia de Andrómeda' : 'Andromeda Galaxy'} · ${es ? '2.48 millones de años luz' : '2.48 million light-years'}<span data-mark="m31">—</span></li></ul>
<p class="src">${es ? 'Distancias:' : 'Distances:'} <a href="${href(l, '/atlas/neighbours/')}">${es ? 'estrellas vecinas' : 'nearby stars'}</a> (Reylé et al. 2021), <a href="${href(l, '/atlas/OMN-OBJ-00000008/')}">${es ? 'Sagitario A*' : 'Sagittarius A*'}</a>, <a href="${href(l, '/atlas/OMN-OBJ-00000004/')}">${es ? 'Andrómeda' : 'Andromeda'}</a>. ${es ? 'Velocidades:' : 'Speeds:'} ${['voyager1', 'parker', 'starshot'].map((k) => `<a href="${sources[k].url}" rel="noopener">${esc(sources[k].name)}</a>`).join(' · ')}. ${es ? 'Velocidad constante, sin acelerar ni frenar. Tiempo medido desde la Tierra.' : 'Steady speed, no speeding up or slowing down. Time as measured from Earth.'}</p>
</article>`;
  const body = divHead(d, l, ['OBSERVED', 'SPECULATIVE'])
    + `<section class="section"><div class="wrap stack-lg">${sim1}${sim2}${sim3}<p class="note">${es ? 'Regla de esta división: una hipótesis se presenta como hipótesis. Se separa lo que la física ya sabe, lo que la ciencia supone y lo que es ficción.' : 'Rule of this division: a hypothesis is shown as a hypothesis. Known physics, scientific guesswork and fiction are kept apart.'}</p></div></section>`
    + nextSection(d, l);
  page(l, '/futures/', { title: tr(d.name, l), desc: tr(d.line, l), body, scripts: ['/sims.js'], current: d.slug });
}

// The five UN treaties on outer space: what each says, and who is party to it (UNOOSA).
const depositEs = (s) => s.replace('Secretary-General of the United Nations', 'Secretario General de la ONU').replace('Russian Federation, United Kingdom of Great Britain and Northern Ireland and United States of America', 'Rusia, Reino Unido y Estados Unidos');
function treatiesPage(l) {
  const es = l === 'es', T = treatySnap, codes = T.treaties.map((t) => t.code);
  const all5 = T.states.filter((s) => s.iso && codes.every((c) => s.marks[c] === 'R')).map((s) => stateName(s, l)).sort((a, b) => a.localeCompare(b, l));
  const lead = es ? 'Cinco tratados de la ONU, de 1967 a 1979, son la base de la ley del espacio. Qué dice cada uno y qué países se comprometieron.' : 'Five UN treaties, from 1967 to 1979, are the basis of the law of space. What each says and which countries committed to it.';
  const fmtDate = (s) => { const d = new Date(`${s} UTC`); return Number.isNaN(+d) ? s : date(d.toISOString().slice(0, 10), l); };
  const cards = T.treaties.map((t) => { const n = T.totals_now[t.code], w = TREATY_WORDS[t.code]; return `<article class="card plain"><div class="top"><span class="num">${t.year}</span><span class="id">${t.code}</span></div>
<h3>${esc(tr(w.short, l))}</h3><p>${esc(tr(w.says, l))}</p>
<dl class="meta"><dt>${es ? 'Partes' : 'Parties'}</dt><dd>${n.R} ${es ? 'Estados' : 'states'}</dd>${n.S ? `<dt>${es ? 'Solo firmado' : 'Signed only'}</dt><dd>${n.S}</dd>` : ''}${n.D ? `<dt>${es ? 'Organizaciones que lo aceptan' : 'Organizations that accept it'}</dt><dd>${n.D}</dd>` : ''}
<dt>${es ? 'En vigor desde' : 'In force since'}</dt><dd>${esc(fmtDate(t.in_force))}</dd><dt>${es ? 'Depositario' : 'Depositary'}</dt><dd class="small">${esc(es ? depositEs(t.depositaries) : t.depositaries)}</dd></dl>
<p class="src"><a href="${t.text}" rel="noopener">${es ? 'Texto completo (UNOOSA)' : 'Full text (UNOOSA)'}</a> · ${es ? 'Resumen de Omniarch' : 'Omniarch\'s summary'}</p></article>`; }).join('');
  const mark = (m) => (m === 'R' ? (es ? 'Sí' : 'Yes') : m === 'S' ? (es ? 'Firmó' : 'Signed') : m === 'D' ? (es ? 'Acepta' : 'Accepts') : '');
  const rows = T.states.map((s) => ({ s, name: stateName(s, l) })).sort((a, b) => (a.s.organization ? 1 : 0) - (b.s.organization ? 1 : 0) || a.name.localeCompare(b.name, l)).map(({ s, name }) => `<tr data-name="${esc(name.toLowerCase())}"><td>${esc(name)}</td>${codes.map((c) => `<td class="${s.marks[c] === 'R' ? 'yes' : s.marks[c] ? 'part' : 'no'}">${mark(s.marks[c])}</td>`).join('')}</tr>`).join('');
  const ups = T.updates_after_document.map((u) => `<li><span class="r">${date(u.date, l)}</span> ${esc(es ? `${new Intl.DisplayNames(['es-MX'], { type: 'region' }).of((T.states.find((s) => s.name === u.state) || {}).iso || 'ZZ') || u.state} se adhirió al ${tr(TREATY_WORDS[u.code].short, l)}.` : `${u.state} acceded to the ${tr(TREATY_WORDS[u.code].short, l)}.`)} <span class="muted small">${esc(u.notification)}</span></li>`).join('');
  const odd = T.mismatches_in_document.filter((m) => !m.explained_by.length);
  const body = head({ l, crumbs: [[es ? 'Tierra' : 'Earth', '/earth/'], [es ? 'Tratados del espacio' : 'Space treaties']], title: es ? 'Los tratados del espacio' : 'The space treaties', lead, extra: `${stateBadge('working', l)}${layerBadges(['OBSERVED'])}` })
    + `<section class="section"><div class="wrap"><div class="tiles five">${T.treaties.map((t) => `<div class="card plain"><p class="eyebrow">${t.year}</p><p class="big">${T.totals_now[t.code].R}</p><p class="small muted">${esc(tr(TREATY_WORDS[t.code].short, l))}</p></div>`).join('')}</div>
<p class="note">${es ? `Partes de los cinco: ${all5.length} países. ${all5.join(', ')}.` : `Party to all five: ${all5.length} countries. ${all5.join(', ')}.`}</p></div></section>`
    + section(l, es ? 'Los cinco' : 'The five', es ? 'Qué dice cada uno' : 'What each one says', `<div class="grid two">${cards}</div>`, { alt: true })
    + section(l, es ? 'Por país' : 'By country', es ? 'Quién se comprometió' : 'Who committed', `<div class="filter"><input type="search" data-treaty-filter aria-label="${es ? 'Buscar un país' : 'Find a country'}" placeholder="${es ? 'México, Japón…' : 'Mexico, Japan…'}"></div>
<div class="table-wrap"><table class="treaties"><thead><tr><th>${es ? 'País' : 'Country'}</th>${T.treaties.map((t) => `<th title="${esc(tr(TREATY_WORDS[t.code].short, l))}">${t.year}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
<p class="src">${T.treaties.map((t) => `${t.year}: ${esc(tr(TREATY_WORDS[t.code].short, l))}`).join(' · ')}. ${es ? 'Sí: es parte (ratificó o se adhirió). Firmó: solo firmó. Acepta: una organización internacional que declaró aceptar sus derechos y obligaciones; están al final.' : 'Yes: a party (ratified or acceded). Signed: signed only. Accepts: an international organization that declared it accepts its rights and obligations; they are at the end.'}</p>`)
    + section(l, es ? 'Después del documento' : 'After the document', es ? 'Cambios en 2025' : 'Changes in 2025', `<ul class="rows compact">${ups}</ul><p class="src">${es ? 'Avisos de los depositarios, como los lista' : 'Depositaries\' notifications, as listed by'} <a href="${T.source.page}" rel="noopener">UNOOSA</a>.</p>`, { alt: true })
    + section(l, es ? 'Cómo leerlo' : 'How to read it', es ? 'Reglas de esta página' : 'Rules of this page', `<ol class="list prose">
<li>${es ? 'Fuente: el documento de UNOOSA' : 'Source: the UNOOSA document'} <a href="${T.source.document.url}" rel="noopener">${esc(T.source.document.symbol)}</a> ${es ? '(estado al 1 de enero de 2025) y su' : '(status as at 1 January 2025) and its'} <a href="${T.source.document.corrigendum.url}" rel="noopener">${es ? 'corrección' : 'corrigendum'}</a>${es ? ', que solo cambia acuerdos distintos de estos cinco. Luego, los avisos posteriores que UNOOSA lista. Copia tomada el' : ', which only changes agreements other than these five. Then the later notifications UNOOSA lists. Copy taken on'} ${date(T.retrieved, l)}: <a href="/api/v1/treaties/source.json">${es ? 'ver la copia' : 'see the copy'}</a>.</li>
<li>${es ? 'La tabla se comprobó contra los totales del propio documento. La fila de Ecuador ya incluía su adhesión del 17 de marzo de 2025, aunque el total era al 1 de enero; por eso el Convenio de Registro da una parte más, y cuadra con la ONU, su depositario.' : 'The table was checked against the document\'s own totals. Ecuador\'s row already included its accession of 17 March 2025, while the total was as at 1 January; that is why the Registration Convention gives one more party, which matches the UN, its depositary.'}</li>
${odd.length ? `<li>${es ? `El documento da ${odd.map((m) => `${m.document_total} «${m.mark}» en el ${tr(TREATY_WORDS[m.code].short, l)}`).join(', ')}, pero ninguna fila lo muestra. Aquí se cuentan las filas.` : `The document gives ${odd.map((m) => `${m.document_total} "${m.mark}" for the ${tr(TREATY_WORDS[m.code].short, l)}`).join(', ')}, but no row shows it. Rows are counted here.`}</li>` : ''}
<li>${es ? 'Los resúmenes de cada tratado son de Omniarch; el texto que vale es el de la ONU, enlazado en cada uno.' : 'The summary of each treaty is Omniarch\'s; the text that counts is the UN\'s, linked from each one.'}</li>
</ol>`)
    ;
  page(l, TREATIES_PATH, { title: es ? 'Los tratados del espacio' : 'The space treaties', desc: lead, body, scripts: ['/treaties.js'], current: 'earth' });
}

function earthPage(l) {
  const es = l === 'es', d = div('earth');
  const obj = objects.find((o) => o.slug === 'earth');
  const img = imageOf('earth');
  const orgs = institutions.map((i) => `<article class="card plain" id="${i.id}">
<div class="top"><span class="id">${i.id}</span><span class="num">${esc(tr(i.kind, l))}</span></div>
<h3>${esc(tr(i.name, l))}${i.short ? ` <span class="muted small mono">${esc(i.short)}</span>` : ''}</h3>
<p>${esc(tr(i.does, l))}</p>
<dl class="meta">${i.facts.map((f) => `<dt>${esc(tr(f.k, l))}</dt><dd>${esc(tr(f.v, l))}</dd>`).join('')}
<dt>${es ? 'Hecho' : 'Fact'}</dt><dd>${esc(tr(i.fact, l))}</dd>
<dt>${es ? 'Opinión de Omniarch' : 'Omniarch\'s view'}</dt><dd class="muted">${esc(tr(i.view, l))}</dd></dl>
<p class="src">${es ? 'Fuente' : 'Source'}: ${i.sources.map((s) => `<a href="${s.url}" rel="noopener">${esc(s.name)}</a>`).join(' · ')} · ${es ? 'revisado' : 'checked'} ${i.checked}</p>
</article>`).join('');
  const body = divHead(d, l, ['OBSERVED'])
    + section(l, es ? 'El planeta' : 'The planet', es ? 'La Tierra en números' : 'Earth in numbers', `<div class="cols even">${img ? figure(img, l, tr(obj.name, l)) : ''}<div class="stack">${factsTable(earth.facts, l)}<p class="small"><a href="${href(l, `/atlas/${obj.id}/`)}">${es ? 'Ficha de la Tierra en el Atlas' : 'Earth\'s record in the Atlas'}</a> <span class="id">${obj.id}</span></p></div></div>`)
    + section(l, es ? 'Instituciones' : 'Institutions', es ? 'Quién fija las reglas en la Tierra' : 'Who sets the rules on Earth', `<p class="note">${es ? 'En cada ficha, los hechos tienen fuente. La opinión es de Omniarch y está marcada como opinión. Reconocer una institución no es obedecerla.' : 'On each record, facts have a source. The view is Omniarch\'s and is marked as a view. To recognise an institution is not to obey it.'}</p><div class="grid two">${orgs}</div>`.replace('<p class="note">', '<p class="note">').replace('</p><div class="grid two">', '</p><br><div class="grid two">'), { alt: true })
    + section(l, es ? 'Tratados' : 'Treaties', es ? 'La ley del espacio' : 'The law of space', `<div class="table-wrap"><table><thead><tr><th>${es ? 'Tratado' : 'Treaty'}</th><th class="n">${es ? 'Año' : 'Year'}</th><th class="n">${es ? 'Partes' : 'Parties'}</th></tr></thead><tbody>${treatySnap.treaties.map((t) => `<tr><td>${esc(tr(TREATY_WORDS[t.code].short, l))}</td><td class="n">${t.year}</td><td class="n">${treatySnap.totals_now[t.code].R}</td></tr>`).join('')}</tbody></table></div>
<p class="src"><a href="${treatySnap.source.page}" rel="noopener">UNOOSA</a> · ${es ? 'Partes: Estados que lo ratificaron o se adhirieron.' : 'Parties: states that ratified or acceded to it.'}</p>`, { aside: `<a class="btn solid" href="${href(l, TREATIES_PATH)}">${es ? 'Quién firmó cada uno' : 'Who signed each one'}</a>` })
    + nextSection(d, l);
  page(l, '/earth/', { title: tr(d.name, l), desc: tr(d.line, l), body, current: d.slug });
}

function documentPages(l) {
  const es = l === 'es';
  for (const d of documents) {
    const dv = div(d.division);
    const aside = `<dl class="meta">
<dt>${es ? 'Identificador' : 'Identifier'}</dt><dd><span class="id">${d.id}</span></dd>
<dt>${es ? 'Tipo' : 'Type'}</dt><dd>${esc(tr(d.classification, l))}</dd>
<dt>${es ? 'Estado' : 'Status'}</dt><dd>${esc(tr(d.status, l))}</dd>
<dt>${es ? 'Versión' : 'Version'}</dt><dd>${d.version}</dd>
<dt>${es ? 'Emitido' : 'Issued'}</dt><dd>${date(d.issued, l)}</dd>
<dt>${es ? 'Autor' : 'Author'}</dt><dd>${esc(d.author)}</dd>
<dt>${es ? 'Historial' : 'History'}</dt><dd>${d.history.map((h) => `v${h.version} · ${h.date} · ${esc(tr(h.note, l))}`).join('<br>')}</dd>
${d.related.length ? `<dt>${es ? 'Relacionados' : 'Related'}</dt><dd>${d.related.map((r) => idLink(r, l)).join('<br>')}</dd>` : ''}
${d.references.length ? `<dt>${es ? 'Referencias' : 'References'}</dt><dd>${d.references.map((r) => `<a href="${r.url}" rel="noopener">${esc(r.name)}</a>`).join('<br>')}</dd>` : ''}
<dt>${es ? 'Descargar' : 'Download'}</dt><dd><a href="${href(l, `/documents/${d.id}/${d.id}.md`)}">${es ? 'Texto' : 'Text'} (.md)</a> · <a href="/api/v1/documents/${d.id}.json">${es ? 'Datos' : 'Data'} (.json)</a></dd>
<dt>${es ? 'Dirección fija' : 'Fixed address'}</dt><dd class="mono small">omniarch.space/id/${d.id}</dd>
</dl>`;
    const notes = [d.note && tr(d.note, l) ? tr(d.note, l) : '', d.legal ? (es ? 'No es ley. No obliga a ningún Estado ni a ninguna persona.' : 'Not a law. It binds no state and no person.') : ''].filter(Boolean);
    const body = head({ l, crumbs: [[tr(dv.name, l), `/${dv.slug}/`], [d.id]], title: tr(d.title, l), lead: tr(d.summary, l), extra: `${layerBadges(d.layers)}<span class="badge">${esc(tr(d.status, l))}</span><span class="muted small">v${d.version} · ${date(d.issued, l)}</span>` })
      + `<section class="section"><div class="wrap cols even"><div class="stack-lg"><div class="prose${d.declaration ? ' declaration' : ''}">${blocks(d.body, l)}</div>${notes.map((n) => `<p class="note">${esc(n)}</p>`).join('')}</div>${aside}</div></section>`;
    page(l, `/documents/${d.id}/`, { title: `${tr(d.title, l)} · ${d.id}`, desc: tr(d.summary, l), body, current: d.division });
    put(`${href(l, `/documents/${d.id}/${d.id}.md`)}`.replace(/^\//, ''), markdown(d, l));
  }
}

function apiPage(l) {
  const es = l === 'es';
  const rows = [
    ['/api/v1/index.json', L('List of addresses and counts.', 'Lista de direcciones y conteos.')],
    ['/api/v1/documents.json', L('All documents.', 'Todos los documentos.')],
    [`/api/v1/documents/${documents[0].id}.json`, L('One document, with full text.', 'Un documento, con texto completo.')],
    ['/api/v1/objects.json', L('All Atlas objects.', 'Todos los objetos del Atlas.')],
    [`/api/v1/objects/${objects[0].id}.json`, L('One object, with facts and sources.', 'Un objeto, con datos y fuentes.')],
    ['/api/v1/institutions.json', L('Earth institutions.', 'Instituciones de la Tierra.')],
    ['/api/v1/registry.json', L('Every identifier.', 'Todos los identificadores.')],
    ['/api/v1/export.json', L('Everything in one file.', 'Todo en un archivo.')],
    ['/api/v1/worlds/index.json', L('Catalogue of other worlds: every planet, key facts, one file.', 'Catálogo de otros mundos: todos los planetas, datos clave, un archivo.')],
    ['/api/v1/objects/OMN-OBJ-00001006.json', L('One catalogue object, with every value, margin of error, source and history.', 'Un objeto del catálogo, con cada valor, margen de error, fuente e historial.')],
    ['/api/v1/worlds/stats', L('Catalogue totals and time of the last check.', 'Totales del catálogo y hora de la última revisión.')],
    ['/api/v1/worlds/recent', L('Most recent discoveries.', 'Hallazgos más recientes.')],
    ['/api/v1/worlds/changes', L('What changed, and the log of every update.', 'Qué cambió, y la bitácora de cada actualización.')],
    ['/api/v1/worlds/review', L('Values that were not published, and why.', 'Valores que no se publicaron, y por qué.')],
    ['/api/v1/neighbours/index.json', L('Nearby stars: every object, its distance and its position in three dimensions, one file.', 'Estrellas vecinas: cada objeto, su distancia y su posición en tres dimensiones, un archivo.')],
    ['/api/v1/names/index.json', L('Earth\'s name system: every top-level Internet name, its kind, manager, servers and signature, one file.', 'Sistema de nombres de la Tierra: cada terminación de Internet, su tipo, administrador, servidores y firma, un archivo.')],
    ['/api/v1/names/changes', L('Every change seen in that list, by day.', 'Cada cambio visto en esa lista, por día.')],
    ['/api/v1/search?q=proxima', L('Search everything: objects by any name or number, documents, institutions, top-level names. Add &lang=es for Spanish.', 'Buscar todo: objetos por cualquier nombre o número, documentos, instituciones, terminaciones. Agrega &lang=es para español.')],
    ['/api/v1/galaxies/index.json', L('Nearby galaxies: every galaxy, its family, distance, brightness, size, speed and position in three dimensions, one file.', 'Galaxias cercanas: cada galaxia, su familia, distancia, brillo, tamaño, velocidad y posición en tres dimensiones, un archivo.')],
    ['/api/v1/galaxies/source.json', L('Nearby galaxies: the copy of the source table, as taken.', 'Galaxias cercanas: la copia de la tabla fuente, tal como se tomó.')],
    ['/api/v1/black-holes/index.json', L('Black holes with measured masses: every one, its family, mass with its margin, distance and how the mass was measured, one file.', 'Agujeros negros con masa medida: cada uno, su familia, su masa con su margen, su distancia y cómo se midió la masa, un archivo.')],
    ['/api/v1/black-holes/source.json', L('Black holes: the copy of the two source tables, as taken.', 'Agujeros negros: la copia de las dos tablas fuente, tal como se tomó.')],
    ['/api/v1/live/dsn', L('Live. Spacecraft NASA\'s Deep Space Network is talking to now: antenna, signal, distance, light time. Refreshed every minute.', 'En vivo. Naves con las que la Red del Espacio Profundo de NASA habla ahora: antena, señal, distancia, tiempo de la luz. Se renueva cada minuto.')],
    ['/api/v1/missions/index.json', L('Space missions: where each spacecraft is (JPL Horizons, every three hours) and when Earth last received its signal.', 'Misiones espaciales: dónde está cada nave (JPL Horizons, cada tres horas) y cuándo recibió la Tierra su señal por última vez.')],
    ['/api/v1/moons/index.json', L('Moons of the Solar System: every moon with an orbit computed by JPL, its distance, period, tilt, size and mass where measured, one file.', 'Lunas del Sistema Solar: cada luna con órbita calculada por JPL, su distancia, periodo, inclinación, tamaño y masa si se midieron, un archivo.')],
    ['/api/v1/moons/source.json', L('Moons: the copy of JPL\'s two tables, as taken.', 'Lunas: la copia de las dos tablas de JPL, tal como se tomó.')],
    ['/api/v1/asteroids/index.json', L('Asteroids that could be dangerous: each one, its size, how close its orbit comes, and every pass near Earth in the next 100 years, one file.', 'Asteroides que podrían ser peligrosos: cada uno, su tamaño, cuánto se acerca su órbita, y cada paso cerca de la Tierra en los próximos 100 años, un archivo.')],
    ['/api/v1/asteroids/source.json', L('Asteroids: the copy of JPL\'s three services, as taken.', 'Asteroides: la copia de los tres servicios de JPL, tal como se tomó.')],
    ['/api/v1/sky/source.json', L('Calendar of the sky: solar and lunar eclipses 2021–2040 and the phases of the Moon 2026–2040, from NASA\'s eclipse site.', 'Calendario del cielo: eclipses de Sol y de Luna 2021–2040 y fases de la Luna 2026–2040, del sitio de eclipses de la NASA.')],
    ['/api/v1/stars/index.json', L('Stars seen with the naked eye: each one, its constellation, brightness, distance, colour and position, one file.', 'Estrellas a simple vista: cada una, su constelación, brillo, distancia, color y posición, un archivo.')],
    ['/api/v1/stars/source.json', L('Naked-eye stars: the copy of the four source tables, as taken.', 'Estrellas a simple vista: la copia de las cuatro tablas fuente, tal como se tomó.')],
    ['/api/v1/comets/index.json', L('Comets: every numbered periodic comet, how often it comes back, how close it goes to the Sun, its last and next pass, one file.', 'Cometas: cada cometa periódico numerado, cada cuánto vuelve, cuánto se acerca al Sol, su último y próximo paso, un archivo.')],
    ['/api/v1/comets/source.json', L('Comets: the copy of JPL\'s list, as taken.', 'Cometas: la copia de la lista de JPL, tal como se tomó.')],
    ['/api/v1/meteors/source.json', L('Meteor showers: the copy of the IAU Meteor Data Center\'s established showers, with the constellation of each radiant.', 'Lluvias de estrellas: la copia de las lluvias establecidas del Centro de Datos de Meteoros de la IAU, con la constelación de cada radiante.')],
    ['/api/v1/treaties/source.json', L('The five UN treaties on outer space: each one, and who is party to it, as UNOOSA lists it, with the notifications after its document.', 'Los cinco tratados de la ONU sobre el espacio: cada uno, y quién es parte, como lo lista UNOOSA, con los avisos posteriores a su documento.')],
    ['/api/v1/ngc/index.json', L('The NGC and IC catalogues: every galaxy, star cluster and nebula, with its kind, constellation, brightness, size and position, one file. Licence CC BY-SA 4.0, as OpenNGC.', 'Los catálogos NGC e IC: cada galaxia, cúmulo y nebulosa, con su tipo, constelación, brillo, tamaño y posición, un archivo. Licencia CC BY-SA 4.0, como OpenNGC.')],
    ['/api/v1/ngc/source.json', L('NGC and IC: the copy from OpenNGC, as taken. Licence CC BY-SA 4.0.', 'NGC e IC: la copia de OpenNGC, tal como se tomó. Licencia CC BY-SA 4.0.')],
    ['/api/v1/dwarfs/source.json', L('The five dwarf planets: orbit, size, mass, rotation, moons and discovery, each value with its source, as taken.', 'Los cinco planetas enanos: órbita, tamaño, masa, rotación, lunas y descubrimiento, cada valor con su fuente, tal como se tomó.')],
    ['/api/v1/messier/index.json', L('The Messier catalogue: the 110 objects, their kind, constellation, brightness, size, distance and position, one file.', 'El catálogo Messier: los 110 objetos, su tipo, constelación, brillo, tamaño, distancia y posición, un archivo.')],
    ['/api/v1/messier/source.json', L('Messier: the copy from SIMBAD, as taken.', 'Messier: la copia de SIMBAD, tal como se tomó.')],
    ['/api/v1/neighbours/source.json', L('Nearby stars: the copy of the source table, as taken.', 'Estrellas vecinas: la copia de la tabla fuente, tal como se tomó.')],
    ['/api/v1/live/exoplanets', L('Live. Confirmed planets around other stars (NASA). Refreshed every 6 hours.', 'En vivo. Planetas confirmados en otras estrellas (NASA). Se renueva cada 6 horas.')],
    ['/api/v1/live/iss', L('Live. The International Space Station\'s trajectory as NASA publishes it: position (km) and velocity (km/s) in the EME2000 frame, for the next 8 days. Taken every 6 hours.', 'En vivo. La trayectoria de la Estación Espacial Internacional como la publica la NASA: posición (km) y velocidad (km/s) en el marco EME2000, para los próximos 8 días. Se toma cada 6 horas.')],
    ['/api/v1/live/space-weather', L('Live. Space weather from NOAA: the storm scales now and for three days, and the Kp index every three hours. Refreshed every 10 minutes.', 'En vivo. Clima espacial de NOAA: las escalas de tormenta ahora y en tres días, y el índice Kp cada tres horas. Se renueva cada 10 minutos.')],
    ['/api/v1/live/neo', L('Live. Objects passing near Earth (NASA/JPL). Refreshed every hour.', 'En vivo. Objetos que pasan cerca de la Tierra (NASA/JPL). Se renueva cada hora.')],
  ];
  const body = head({ l, crumbs: [['OMNIARCH', '/'], [es ? 'Servicio' : 'Service']], title: es ? 'Datos abiertos' : 'Open data', lead: es ? 'Todo lo publicado se puede leer con una máquina. Sin cuenta, sin llave, desde cualquier sitio.' : 'Everything published can be read by a machine. No account, no key, from any site.', extra: `${stateBadge('working', l)}<span class="muted small">${es ? 'Versión 1 · solo lectura' : 'Version 1 · read only'}</span>` })
    + section(l, es ? 'Direcciones' : 'Addresses', es ? 'Qué se puede pedir' : 'What can be asked', `<div class="table-wrap"><table><thead><tr><th>${es ? 'Dirección' : 'Address'}</th><th>${es ? 'Qué devuelve' : 'What it returns'}</th></tr></thead><tbody>${rows.map(([p, t]) => `<tr><td><a class="mono small" href="${p}">${p}</a></td><td>${esc(tr(t, l))}</td></tr>`).join('')}</tbody></table></div>`)
    + section(l, es ? 'Ejemplo' : 'Example', es ? 'Una línea' : 'One line', `<pre>curl ${site.url}/api/v1/objects/${objects.find((o) => o.slug === 'earth').id}.json</pre>
<div class="prose"><p>${es ? 'El formato es JSON. Cada dato trae su unidad y su fuente.' : 'The format is JSON. Each fact carries its unit and its source.'} <a href="${href(l, '/documents/OMN-PRO-000002/')}">${es ? 'Regla completa' : 'Full rule'}</a> <span class="id">OMN-PRO-000002</span></p>
<p>${es ? 'Cualquier identificador se resuelve en' : 'Any identifier resolves at'} <code>${site.url.replace('https://', '')}/id/…</code></p></div>`, { alt: true })
    + section(l, es ? 'Uso' : 'Use', es ? 'Libre, con crédito' : 'Free, with credit', `<ul class="list prose">
<li>${es ? 'Textos y datos de Omniarch' : 'Omniarch\'s texts and data'}: <a href="${site.licence.texts_url}" rel="license noopener">${site.licence.texts}</a>. ${es ? 'Úsalos para lo que quieras. Cita «OMNIARCH, omniarch.space».' : 'Use them for anything. Credit “OMNIARCH, omniarch.space”.'}</li>
<li>${es ? 'Código' : 'Code'}: <a href="${site.licence.code_url}" rel="license noopener">${site.licence.code}</a>. ${es ? 'Todo el sitio, abierto en' : 'The whole site, open on'} <a href="${site.code}" rel="noopener">GitHub</a>.</li>
<li>${es ? 'Datos e imágenes de otros (NASA, ESA, IANA y demás) conservan su licencia y su crédito. Cada uno lleva su fuente.' : 'Data and images from others (NASA, ESA, IANA and the rest) keep their own licence and credit. Each one carries its source.'}</li>
<li>${es ? 'Una excepción: los catálogos NGC e IC vienen de OpenNGC, con licencia' : 'One exception: the NGC and IC catalogues come from OpenNGC, under'} <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="license noopener">CC BY-SA 4.0</a>${es ? '; esa lista, sus páginas y sus datos se comparten con esa misma licencia.' : '; that list, its pages and its data are shared under that same licence.'}</li>
</ul>`);
  page(l, '/api/', { title: es ? 'Datos abiertos' : 'Open data', desc: es ? 'Datos abiertos de Omniarch.' : 'Omniarch open data.', body });
}

function notFound(l) {
  const es = l === 'es';
  const body = head({ l, crumbs: [['OMNIARCH', '/'], ['404']], title: es ? 'Aquí no hay nada.' : 'Nothing here.', lead: es ? 'Esta dirección no existe en Omniarch.' : 'This address does not exist in Omniarch.', extra: `<a class="btn solid" href="${href(l, '/')}">${es ? 'Ir al inicio' : 'Go to start'}</a><a class="btn" href="${href(l, '/registry/')}#search">${es ? 'Buscar en Omniarch' : 'Search Omniarch'}</a>` });
  put(l === 'en' ? '404.html' : 'es/404.html', layout({ l, path: '/404/', title: '404', desc: '404', body, noindex: true }));
}

for (const l of LANGS) {
  home(l); council(l); observatory(l); missionsPage(l); skyPage(l); meteorsPage(l); atlas(l); moonsPage(l); asteroidsPage(l); starsPage(l); cometsPage(l); messierPage(l); dwarfsPage(l); issPage(l); ngcPage(l); treatiesPage(l); worlds(l); neighbours(l); galaxiesPage(l); blackHolesPage(l); intelligence(l); network(l); registryPage(l); namesPage(l); cloud(l); protocols(l); archives(l); futures(l); earthPage(l); documentPages(l); apiPage(l); notFound(l);
}

// ---------- fixed addresses: /id/<identifier>/ ----------
for (const e of registry) {
  put(`id/${e.id}/index.html`, `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${e.id} — OMNIARCH</title><meta name="robots" content="noindex"><link rel="canonical" href="${site.url}${e.path}"><meta http-equiv="refresh" content="0; url=${e.path}"></head><body><p><a href="${e.path}">${e.id} · ${esc(tr(e.name, 'en'))}</a></p></body></html>\n`);
}

// ---------- open data ----------
const both = (x) => (x == null ? null : typeof x === 'string' ? x : { en: x.en, es: x.es ?? x.en });
const docJson = (d) => ({
  id: d.id, class: classOf(d.id), title: both(d.title), summary: both(d.summary), classification: both(d.classification), knowledge: d.layers,
  status: both(d.status), version: d.version, issued: d.issued, author: d.author, categories: d.categories, history: d.history.map((h) => ({ ...h, note: both(h.note) })),
  related: d.related, references: d.references, text: { en: markdown(d, 'en'), es: markdown(d, 'es') },
  url: `${site.url}/documents/${d.id}/`, fixed_address: `${site.url}/id/${d.id}/`,
});
const factJson = (f) => ({ label: both(f.k), value: tr(f.v, 'en'), uncertainty: f.unc || null, unit: f.unit ? both(f.unit) : null, as_published: f.pub ? both(f.pub) : null, source: sources[f.src] || null });
const objJson = (o) => {
  const img = imageOf(o.image);
  return {
    id: o.id, class: 'OBJ', name: both(o.name), kind: both(o.kind), knowledge: ['OBSERVED'], summary: both(o.line), other_names: o.aliases || [],
    inside: o.parent || null, holds: objects.filter((x) => x.parent === o.id).map((x) => x.id), facts: o.facts.map(factJson),
    image: img ? { url: site.url + img.file, what: img.what, credit: img.credit, license: img.license, source: img.source_url } : null,
    url: `${site.url}/atlas/${o.id}/`, fixed_address: `${site.url}/id/${o.id}/`,
  };
};
const instJson = (i) => ({ id: i.id, class: 'REG', name: both(i.name), short: i.short || null, kind: both(i.kind), does: both(i.does), facts: i.facts.map((f) => ({ label: both(f.k), value: both(f.v) })), documented_fact: both(i.fact), omniarch_view: both(i.view), sources: i.sources, checked: i.checked, url: `${site.url}/earth/#${i.id}` });
const regJson = registry.map((e) => ({ id: e.id, class: classOf(e.id), name: both(e.name), other_names: e.also || [], kind: both(e.kind), knowledge: e.layers, summary: both(e.summary), url: site.url + e.path, fixed_address: `${site.url}/id/${e.id}/` }));
const meta = { institution: 'OMNIARCH', version: site.version, built: BUILT, rule: 'OMN-PRO-000002', licence: { texts_and_data: site.licence.texts, url: site.licence.texts_url, credit: 'OMNIARCH, omniarch.space' }, note: 'Third-party images and data keep their own licence and credit.', code: site.code };

put('api/v1/index.json', json({ ...meta, counts: { documents: documents.length, objects: objects.length, institutions: institutions.length, identifiers: registry.length },
  addresses: { documents: '/api/v1/documents.json', document: '/api/v1/documents/{id}.json', objects: '/api/v1/objects.json', object: '/api/v1/objects/{id}.json', institutions: '/api/v1/institutions.json', registry: '/api/v1/registry.json', everything: '/api/v1/export.json', live_exoplanets: '/api/v1/live/exoplanets', live_near_earth: '/api/v1/live/neo', resolve: '/id/{id}/' } }));
put('api/v1/documents.json', json({ ...meta, documents: documents.map(docJson) }));
for (const d of documents) put(`api/v1/documents/${d.id}.json`, json(docJson(d)));
put('api/v1/objects.json', json({ ...meta, objects: objects.map(objJson) }));
for (const o of objects) put(`api/v1/objects/${o.id}.json`, json(objJson(o)));
put('api/v1/institutions.json', json({ ...meta, institutions: institutions.map(instJson) }));
put('api/v1/registry.json', json({ ...meta, registry: regJson }));
put('api/v1/neighbours/source.json', nearbyRaw);
put('api/v1/galaxies/source.json', galaxyRaw);
put('api/v1/black-holes/source.json', bhRaw);
put('api/v1/missions/source.json', missionsRaw);
put('api/v1/moons/source.json', moonsRaw);
put('api/v1/asteroids/source.json', asteroidsRaw);
put('api/v1/sky/source.json', skyRaw);
put('api/v1/stars/source.json', brightRaw);
put('api/v1/comets/source.json', cometsRaw);
put('api/v1/meteors/source.json', meteorsRaw);
put('api/v1/messier/source.json', messierRaw);
put('api/v1/dwarfs/source.json', dwarfsRaw);
put('api/v1/ngc/source.json', ngcRaw);
put('api/v1/treaties/source.json', treatiesRaw);
put('api/v1/export.json', json({ ...meta, documents: documents.map(docJson), objects: objects.map(objJson), institutions: institutions.map(instJson), simulations: simulations.map((s) => ({ id: s.id, title: both(s.title), summary: both(s.summary), knowledge: s.layers, version: s.version, issued: s.issued, url: `${site.url}/futures/#${s.anchor}` })), registry: regJson, sources }));

// ---------- site files ----------
put('favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#04060a"/><g fill="none" stroke="#eceef1" stroke-width="2.4"><circle cx="32" cy="32" r="27"/><ellipse cx="32" cy="32" rx="27" ry="9.5" transform="rotate(-24 32 32)"/><path d="M24 45.5V30.5a8 8 0 0 1 16 0v15" stroke="#04060a" stroke-width="7"/><path d="M24 45.5V30.5a8 8 0 0 1 16 0v15" stroke="#c4ad72" stroke-width="3.4"/></g></svg>\n`);
put('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\nSitemap: ${site.url}/sitemap-worlds.xml\n`);
put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>${site.url}${href(p.l, p.path)}</loc><lastmod>${BUILT.slice(0, 10)}</lastmod></url>`).join('\n')}\n</urlset>\n`);
put('_headers', `/*
${Object.entries(SECURITY).map(([k, v]) => `  ${k}: ${v}`).join('\n')}
${[ISS_PATH, `/es${ISS_PATH}`].map((p) => `${p}
  ! Permissions-Policy
  Permissions-Policy: ${SECURITY['Permissions-Policy'].replace('geolocation=()', 'geolocation=(self)')}`).join('\n')}
/fonts/*
  Cache-Control: public, max-age=31536000, immutable
/img/*
  Cache-Control: public, max-age=2592000
/api/*
  Access-Control-Allow-Origin: *
`);

await rm(OUT, { recursive: true, force: true });
await cp(join(ROOT, 'static'), OUT, { recursive: true });
for (const [path, body] of files) {
  const full = join(OUT, path);
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, body);
}
console.log(`OMNIARCH built: ${pages.length} pages, ${registry.length} identifiers, ${files.size} files → dist/`);
