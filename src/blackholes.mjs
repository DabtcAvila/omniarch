// Black holes with measured masses: at the centres of galaxies, and born from stars.
// Each one gets an Omniarch number. Sagittarius A*, registered by hand before this list existed, keeps its own;
// the rest receive the next free numbers, nearest first. A number is never reused.
// The list is read from the dated copy the site publishes (see scripts/black-holes.mjs).
import { REVIEW, fingerprint, pieces, rebuild } from './catalog.mjs';
import { KPC_LY } from './galaxies.mjs';

export const BH_SNAPSHOT = '/api/v1/black-holes/source.json';
export const BH_PATH = '/atlas/black-holes/';
// The two lists the copy is made from.
export const BH_SOURCES = {
  centres: { name: 'van den Bosch (2016), ApJ 831, 134', bib: '2016ApJ...831..134V', data: 'https://vizier.cfa.harvard.edu/viz-bin/VizieR?-source=J/ApJ/831/134' },
  stars: { name: 'Marcel et al. (2026), Space Science Reviews 222, 80, Table 1', bib: '2026SSRv..222...80M', doi: 'https://doi.org/10.1007/s11214-026-01331-5' },
  collisions: { name: 'GWOSC: LIGO, Virgo and KAGRA, catalogue GWTC', url: 'https://gwosc.org/eventapi/html/GWTC/' },
};
// Registered by hand: number and names.
export const BH_HAND = { mw: { n: 8, name: 'Sagittarius A*', es: 'Sagitario A*' } };
// Where the ones born from stars are: the galaxies registered by hand, if the list of galaxies is not loaded.
const WHERE = { mw: 3, lmc: 6, m_033: 5 };
// The width of the edge from which not even light comes back (twice the Schwarzschild radius), per Sun of mass.
// 4GM/c², with the Sun's GM from the IAU (2015, nominal) and the speed of light.
export const EDGE_KM_PER_SUN = (4 * 1.3271244e20) / 299792458 ** 2 / 1000;

// One number for a value given as a range or a limit: the middle of the range (for masses, the middle on a scale of tens).
export const middle = (x, log = false) => (x.v != null ? x.v : log ? Math.sqrt(x.lo * x.hi) : (x.lo + x.hi) / 2);
// How long light (or a gravitational wave) travelled to reach us from a redshift z: Omniarch's calculation with the
// flat model of the universe and the values in the Planck 2018 summary (H0 = 67.4 km/s/Mpc, matter 0.315).
export const COSMOLOGY = { H0: 67.4, matter: 0.315, source: { by: 'Planck Collaboration', bib: '2020A&A...641A...6P' } };
export function travelYears(z) {
  const hubbleYears = 977.792e9 / COSMOLOGY.H0, m = COSMOLOGY.matter, n = 400, h = z / n;
  const f = (x) => 1 / ((1 + x) * Math.sqrt(m * (1 + x) ** 3 + 1 - m));
  let sum = f(0) + f(z);
  for (let i = 1; i < n; i++) sum += f(i * h) * (i % 2 ? 4 : 2);
  return hubbleYears * (h / 3) * sum;
}
// Distance in light-years. For a collision, the distance its wave travelled (light-years = years of travel).
export const distLy = (d) => (d.unit === 'z' ? travelYears(middle(d)) : middle(d) * KPC_LY * (d.unit === 'Mpc' ? 1000 : 1));

// How each mass was measured: in short (for the list) and in full (for its page).
export const BH_METHODS = {
  stars: { en: ['Stars', 'The motion of the stars around it'], es: ['Estrellas', 'El movimiento de las estrellas a su alrededor'] },
  gas: { en: ['Gas', 'The motion of the gas around it'], es: ['Gas', 'El movimiento del gas a su alrededor'] },
  'cold-gas': { en: ['Cold gas', 'The motion of the cold gas around it'], es: ['Gas frío', 'El movimiento del gas frío a su alrededor'] },
  maser: { en: ['Water clouds', 'Clouds of water around it that shine like a laser, and their speed'], es: ['Nubes de agua', 'Nubes de agua a su alrededor que brillan como un láser, y su velocidad'] },
  echo: { en: ['Light echo', 'How long the light from its centre takes to light up the gas around it'], es: ['Eco de luz', 'Cuánto tarda la luz de su centro en encender el gas a su alrededor'] },
  companion: { en: ['Companion star', 'The orbit of its companion star'], es: ['Estrella compañera', 'La órbita de su estrella compañera'] },
  gaia: { en: ['Companion star (Gaia)', 'The orbit of its companion star, measured by the Gaia telescope'], es: ['Estrella compañera (Gaia)', 'La órbita de su estrella compañera, medida por el telescopio Gaia'] },
  orbits: { en: ['Star orbits', 'The orbits of the stars closest to it'], es: ['Órbitas de estrellas', 'Las órbitas de las estrellas más cercanas'] },
  waves: { en: ['Gravitational waves', 'The waves in space sent by the collision, caught on Earth'], es: ['Ondas gravitacionales', 'Las ondas en el espacio que mandó el choque, captadas en la Tierra'] },
  shadow: { en: ['Its shadow', 'The size of its shadow, photographed by the Event Horizon Telescope'], es: ['Su sombra', 'El tamaño de su sombra, fotografiada por el Event Horizon Telescope'] },
};
export const bhMethod = (m, l, full = false) => (BH_METHODS[m] ? BH_METHODS[m][l === 'es' ? 'es' : 'en'][full ? 1 : 0] : m || '—');

// Its name in a sentence or a title: its own name, or the galaxy at whose centre it is.
export function bhName(b, l) {
  const h = BH_HAND[b.key];
  if (h) return l === 'es' ? h.es : h.name;
  if (b.own) return b.name;
  return l === 'es' ? `Agujero negro de ${b.host}` : `Black hole in ${b.host}`;
}

function record(o, gals) {
  const rec = { ...o };
  // Which galaxy holds it: named by the source (born from stars), or the galaxy of the list at the same place.
  if (o.where) rec.inside = (gals.find((g) => g.key === o.where) || {}).n || WHERE[o.where] || null;
  else if (o.ra != null && o.dist && distLy(o.dist) < 15e6) {
    const g = gals.find((g) => g.ra != null && Math.abs(g.dec - o.dec) < 0.05 && Math.abs((g.ra - o.ra) * Math.cos((o.dec * Math.PI) / 180)) < 0.05);
    rec.inside = g ? g.n : null;
  } else rec.inside = null;
  return rec;
}

// What changed in a record, value by value.
function diff(a, b) {
  const out = [];
  for (const f of ['name', 'host', 'method', 'inside']) if ((a[f] ?? null) !== (b[f] ?? null)) out.push({ f, a: a[f] ?? null, b: b[f] ?? null });
  for (const f of ['mass', 'dist', 'companion', 'period', 'lum']) {
    const x = a[f], y = b[f];
    if (JSON.stringify(x ?? null) === JSON.stringify(y ?? null)) continue;
    out.push(x && y && middle(x) === middle(y) ? { f, note: 'margin or source' } : { f, a: x ? middle(x) : null, b: y ? middle(y) : null });
  }
  return out.length ? out : [{ f: 'blackhole', note: 'updated' }];
}

const INSERT_OBJECT = `INSERT INTO objects (n, kind, name, registered, updated, version, status, fp, ra, dec, dist_pc, disputed, data, origin)
SELECT json_extract(value,'$.n'), 'blackhole', json_extract(value,'$.name'), ?2, ?2, 1, 'listed', 'bh', json_extract(value,'$.ra'), json_extract(value,'$.dec'), json_extract(value,'$.pc'), 0, json_extract(value,'$.data'), 'bh' FROM json_each(?1)`;
const UPSERT = `INSERT INTO black_holes (n, key, dist_ly, mass, fp, data)
SELECT json_extract(value,'$.n'), json_extract(value,'$.key'), json_extract(value,'$.ly'), json_extract(value,'$.mass'), json_extract(value,'$.fp'), json_extract(value,'$.data') FROM json_each(?1) WHERE true
ON CONFLICT (n) DO UPDATE SET key = excluded.key, dist_ly = excluded.dist_ly, mass = excluded.mass, fp = excluded.fp, data = excluded.data`;
const HISTORY = `INSERT INTO history (n, version, date, change) SELECT json_extract(value,'$.n'), json_extract(value,'$.version'), ?2, json_extract(value,'$.change') FROM json_each(?1)`;

export async function loadBlackHoles(db, snapshot, { now = new Date(), force = false } = {}) {
  const day = now.toISOString().slice(0, 10);
  const src = snapshot && snapshot.objects;
  if (!Array.isArray(src) || src.length < 200) throw new Error('the copy of the source is missing or too small');
  const stamp = `${snapshot.retrieved} · ${src.length}`;
  const last = await db.prepare("SELECT body FROM blobs WHERE key = 'black-holes-source'").first();
  if (last && last.body === stamp && !force) return { unchanged: true };

  const have = (await db.prepare('SELECT n, key, fp, data FROM black_holes').all()).results;
  if (have.length && src.length < have.length * 0.9) throw new Error(`the copy lists ${src.length} black holes, we hold ${have.length}: refusing to act on a partial list`);
  const haveByKey = new Map(have.map((h) => [h.key, h]));
  const objs = (await db.prepare("SELECT n, name, version FROM objects WHERE kind = 'blackhole'").all()).results;
  const versionOf = new Map(objs.map((o) => [o.n, o.version])), usedNames = new Set(objs.map((o) => o.name.toLowerCase()));
  const gals = (await db.prepare("SELECT n, json_extract(data, '$.key') AS key, json_extract(data, '$.ra') AS ra, json_extract(data, '$.dec') AS dec FROM galaxies").all()).results;

  // Numbers: kept if held, by hand if registered by hand, otherwise the next free ones, nearest first.
  let next = Math.max((await db.prepare('SELECT max(n) AS n FROM objects').first()).n || 0, 1000) + 1;
  const numberOf = new Map();
  for (const o of src) {
    const h = haveByKey.get(o.key);
    if (h) numberOf.set(o.key, h.n);
    else if (BH_HAND[o.key]) numberOf.set(o.key, BH_HAND[o.key].n);
  }
  for (const o of src) if (!numberOf.has(o.key)) numberOf.set(o.key, next++); // the copy comes nearest first

  const rows = [], newObjects = [], history = [], bump = [];
  let changed = 0;
  for (const o of src) {
    const rec = record(o, gals), ly = distLy(o.dist);
    const n = numberOf.get(o.key), old = haveByKey.get(o.key);
    const fp = await fingerprint(rec);
    if (old && old.fp === fp) continue;
    rows.push({ n, key: o.key, ly: Number(ly.toFixed(1)), mass: Number(middle(o.mass, true).toPrecision(6)), fp, data: rec });
    if (old) {
      changed++;
      if (versionOf.has(n)) { bump.push(n); history.push({ n, version: versionOf.get(n) + 1, change: diff(JSON.parse(old.data), rec) }); }
      continue;
    }
    if (BH_HAND[o.key]) continue; // its page is the one registered by hand
    if (usedNames.has(o.name.toLowerCase())) throw new Error(`the name ${o.name} is already in the catalogue under another black hole`);
    usedNames.add(o.name.toLowerCase());
    newObjects.push({ n, name: o.name, ra: o.ra ?? null, dec: o.dec ?? null, pc: Number((ly / 3.2615638).toPrecision(6)), data: { name: o.name } });
    history.push({ n, version: 1, change: [{ f: 'registered' }] });
  }
  // Black holes the copy no longer lists: the row leaves the list; the object and its number stay.
  const keys = new Set(src.map((o) => o.key));
  const gone = have.filter((h) => !keys.has(h.key));
  for (const g of gone) if (versionOf.has(g.n)) { bump.push(g.n); history.push({ n: g.n, version: versionOf.get(g.n) + 1, change: [{ f: 'blackhole', a: 'listed', b: 'unlisted' }] }); }

  for (const part of pieces(newObjects, 300)) await db.prepare(INSERT_OBJECT).bind(JSON.stringify(part), day).run();
  for (const part of pieces(rows, 200)) await db.prepare(UPSERT).bind(JSON.stringify(part)).run();
  for (const part of pieces(bump, 90)) await db.prepare(`UPDATE objects SET version = version + 1, updated = ? WHERE n IN (${part.map(() => '?').join(',')})`).bind(day, ...part).run();
  for (const part of pieces(gone, 90)) {
    const q = part.map(() => '?').join(','), ns = part.map((g) => g.n);
    await db.prepare(`DELETE FROM black_holes WHERE n IN (${q})`).bind(...ns).run();
    await db.prepare(`UPDATE objects SET status = 'unlisted' WHERE origin = 'bh' AND n IN (${q})`).bind(...ns).run();
  }
  for (const part of pieces(history, 2000)) await db.prepare(HISTORY).bind(JSON.stringify(part), day).run();
  for (const part of pieces(snapshot.held || [], 2000)) await db.prepare(REVIEW).bind(JSON.stringify(part), day).run();
  const info = { sources: snapshot.sources, retrieved: snapshot.retrieved, scope: snapshot.scope, left_out: snapshot.left_out || [] };
  await db.batch([
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('black-holes-source', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(stamp, now.toISOString()),
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('black-holes-info', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(JSON.stringify(info), now.toISOString()),
  ]);
  await rebuild(db, now);
  return { black_holes: src.length, numbers_issued: newObjects.length, registered_by_hand: src.filter((o) => BH_HAND[o.key]).length, changed, removed: gone.length, held: (snapshot.held || []).length };
}
