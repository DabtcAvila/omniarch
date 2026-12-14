// Nearby galaxies: the Local Group and its surroundings, from one public table (Local Volume Database).
// Each galaxy gets an Omniarch number. The five registered by hand before this list existed keep theirs;
// the rest receive the next free numbers, nearest first. A number is never reused.
// The table is read from the dated copy the site publishes (see scripts/galaxies.mjs).
import { REVIEW, fingerprint, pieces, rebuild } from './catalog.mjs';
import { position } from './neighbours.mjs';

export const GALAXY_SNAPSHOT = '/api/v1/galaxies/source.json';
export const GALAXY_SOURCE = { name: 'Local Volume Database (Pace 2025)', url: 'https://github.com/apace7/local_volume_database', paper: 'https://ui.adsabs.harvard.edu/abs/2025OJAp....8E.142P' };
export const KPC_LY = 3261.5638;
// Registered by hand: number and name. The Milky Way holds the Sun; its place is its centre (GRAVITY 2022).
export const HAND = {
  mw: { n: 3, name: 'Milky Way', es: 'Vía Láctea', dist: { v: 8.277, m: 0.009, p: 0.009, by: 'GRAVITY Collaboration', bib: '2022A&A...657L..12G' } },
  m_031: { n: 4, name: 'Andromeda Galaxy', es: 'Galaxia de Andrómeda' },
  m_033: { n: 5, name: 'Triangulum Galaxy', es: 'Galaxia del Triángulo' },
  lmc: { n: 6, name: 'Large Magellanic Cloud', es: 'Nube Mayor de Magallanes' },
  smc: { n: 7, name: 'Small Magellanic Cloud', es: 'Nube Menor de Magallanes' },
};
// A galaxy named in a sentence: these five take an article ("bound to the Milky Way", "ligada a la Vía Láctea").
const HAND_BY_N = new Map(Object.values(HAND).map((h) => [h.n, h]));
export const galaxyName = (n, name, l, inSentence = false) => {
  const h = HAND_BY_N.get(n);
  if (!h) return name;
  return (inSentence ? (l === 'es' ? 'la ' : 'the ') : '') + (l === 'es' ? h.es : h.name);
};

function record(o) {
  const hand = HAND[o.key];
  const dist = (hand && hand.dist) || o.dist;
  const rec = { key: o.key, name: hand ? hand.name : o.name, kind: o.table === 'misc' ? 'galaxy' : 'dwarf', host: o.host, host_name: o.host_name || null, ra: o.ra, dec: o.dec, dist };
  if (hand && hand.name !== o.name) rec.also = [o.name];
  for (const k of ['mv', 'rh', 'vel']) if (o[k]) rec[k] = o[k];
  const ly = dist.v * KPC_LY;
  rec.pos = o.key === 'mw' ? [Number(ly.toFixed(1)), 0, 0] : position(o.ra, o.dec, ly);
  return { rec, ly };
}

// What changed in a record, value by value.
function diff(a, b) {
  const out = [];
  for (const f of ['name', 'host']) if ((a[f] ?? null) !== (b[f] ?? null)) out.push({ f, a: a[f] ?? null, b: b[f] ?? null });
  for (const f of ['dist', 'mv', 'rh', 'vel']) {
    const x = a[f], y = b[f];
    if (JSON.stringify(x ?? null) === JSON.stringify(y ?? null)) continue;
    out.push(x && y && x.v === y.v ? { f, note: 'margin or source' } : { f, a: x ? x.v : null, b: y ? y.v : null });
  }
  return out.length ? out : [{ f: 'galaxy', note: 'updated' }];
}

const INSERT_OBJECT = `INSERT INTO objects (n, kind, name, registered, updated, version, status, fp, ra, dec, dist_pc, disputed, data, origin)
SELECT json_extract(value,'$.n'), 'galaxy', json_extract(value,'$.name'), ?2, ?2, 1, 'listed', 'lvdb', json_extract(value,'$.ra'), json_extract(value,'$.dec'), json_extract(value,'$.pc'), 0, json_extract(value,'$.data'), 'lvdb' FROM json_each(?1)`;
const UPSERT = `INSERT INTO galaxies (n, key, dist_ly, fp, data)
SELECT json_extract(value,'$.n'), json_extract(value,'$.key'), json_extract(value,'$.ly'), json_extract(value,'$.fp'), json_extract(value,'$.data') FROM json_each(?1) WHERE true
ON CONFLICT (n) DO UPDATE SET key = excluded.key, dist_ly = excluded.dist_ly, fp = excluded.fp, data = excluded.data`;
const HISTORY = `INSERT INTO history (n, version, date, change) SELECT json_extract(value,'$.n'), json_extract(value,'$.version'), ?2, json_extract(value,'$.change') FROM json_each(?1)`;

export async function loadGalaxies(db, snapshot, { now = new Date(), force = false } = {}) {
  const day = now.toISOString().slice(0, 10);
  const src = snapshot && snapshot.objects;
  if (!Array.isArray(src) || src.length < 120) throw new Error('the copy of the source is missing or too small');
  const stamp = `${snapshot.source.release} · ${snapshot.retrieved}`;
  const last = await db.prepare("SELECT body FROM blobs WHERE key = 'galaxies-source'").first();
  if (last && last.body === stamp && !force) return { unchanged: true };

  const have = (await db.prepare('SELECT n, key, fp, data FROM galaxies').all()).results;
  if (have.length && src.length < have.length * 0.9) throw new Error(`the copy lists ${src.length} galaxies, we hold ${have.length}: refusing to act on a partial table`);
  const haveByKey = new Map(have.map((h) => [h.key, h]));
  const objs = (await db.prepare("SELECT n, name, version FROM objects WHERE kind = 'galaxy'").all()).results;
  const versionOf = new Map(objs.map((o) => [o.n, o.version])), usedNames = new Set(objs.map((o) => o.name.toLowerCase()));

  // Numbers: kept if held, by hand if registered by hand, otherwise the next free ones, nearest first.
  let next = Math.max((await db.prepare('SELECT max(n) AS n FROM objects').first()).n || 0, 1000) + 1;
  const numberOf = new Map();
  for (const o of src) {
    const h = haveByKey.get(o.key);
    if (h) numberOf.set(o.key, h.n);
    else if (HAND[o.key]) numberOf.set(o.key, HAND[o.key].n);
  }
  for (const o of src) if (!numberOf.has(o.key)) numberOf.set(o.key, next++); // src comes nearest first

  const rows = [], newObjects = [], history = [], bump = [];
  let changed = 0;
  for (const o of src) {
    const { rec, ly } = record(o);
    const n = numberOf.get(o.key), old = haveByKey.get(o.key);
    const fp = await fingerprint(rec);
    if (old && old.fp === fp) continue;
    rows.push({ n, key: o.key, ly: Number(ly.toFixed(1)), fp, data: rec });
    if (old) {
      changed++;
      if (versionOf.has(n)) { bump.push(n); history.push({ n, version: versionOf.get(n) + 1, change: diff(JSON.parse(old.data), rec) }); }
      continue;
    }
    if (HAND[o.key]) continue; // its page is the one registered by hand
    if (usedNames.has(rec.name.toLowerCase())) throw new Error(`the name ${rec.name} is already in the catalogue under another galaxy`);
    usedNames.add(rec.name.toLowerCase());
    newObjects.push({ n, name: rec.name, ra: o.ra, dec: o.dec, pc: Number((rec.dist.v * 1000).toFixed(2)), data: { name: rec.name } });
    history.push({ n, version: 1, change: [{ f: 'registered' }] });
  }
  // Galaxies the table no longer lists: the row leaves the list; the object and its number stay.
  const keys = new Set(src.map((o) => o.key));
  const gone = have.filter((h) => !keys.has(h.key));
  for (const g of gone) if (versionOf.has(g.n)) { bump.push(g.n); history.push({ n: g.n, version: versionOf.get(g.n) + 1, change: [{ f: 'galaxy', a: 'listed', b: 'unlisted' }] }); }

  for (const part of pieces(newObjects, 300)) await db.prepare(INSERT_OBJECT).bind(JSON.stringify(part), day).run();
  for (const part of pieces(rows, 300)) await db.prepare(UPSERT).bind(JSON.stringify(part)).run();
  for (const part of pieces(bump, 90)) await db.prepare(`UPDATE objects SET version = version + 1, updated = ? WHERE n IN (${part.map(() => '?').join(',')})`).bind(day, ...part).run();
  for (const part of pieces(gone, 90)) {
    const q = part.map(() => '?').join(','), ns = part.map((g) => g.n);
    await db.prepare(`DELETE FROM galaxies WHERE n IN (${q})`).bind(...ns).run();
    await db.prepare(`UPDATE objects SET status = 'unlisted' WHERE origin = 'lvdb' AND n IN (${q})`).bind(...ns).run();
  }
  for (const part of pieces(history, 2000)) await db.prepare(HISTORY).bind(JSON.stringify(part), day).run();
  for (const part of pieces(snapshot.held || [], 2000)) await db.prepare(REVIEW).bind(JSON.stringify(part), day).run();
  const info = { source: snapshot.source, retrieved: snapshot.retrieved, maybe: snapshot.maybe || [] };
  await db.batch([
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('galaxies-source', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(stamp, now.toISOString()),
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('galaxies-info', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(JSON.stringify(info), now.toISOString()),
  ]);
  await rebuild(db, now);
  return { galaxies: src.length, numbers_issued: newObjects.length, registered_by_hand: src.filter((o) => HAND[o.key]).length, changed, removed: gone.length, held: (snapshot.held || []).length };
}

// For the list and the map: the Milky Way's family, Andromeda's, or neither. Hosts are followed upward
// (the Small Magellanic Cloud goes with the Large one, which goes with the Milky Way).
export function groupOf(key, hostOf) {
  for (let k = key, i = 0; k && i < 6; k = hostOf.get(k), i++) {
    if (k === 'mw') return 'mw';
    if (k === 'm_031') return 'm31';
  }
  return 'other';
}
// Brightness in Suns, from the absolute magnitude in visible light (the Sun: 4.83).
export const suns = (mv) => 10 ** (-0.4 * (mv - 4.83));
