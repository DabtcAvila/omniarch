// Nearby stars: everything known within 10 parsecs of the Sun, from one published table.
// Each object gets an Omniarch number. A star that the catalogue of other worlds already
// holds keeps its number; the rest receive the next free numbers, nearest first.
// The table is read from the dated copy the site publishes (see scripts/neighbours.mjs).
import { CURATED, PC_LY, REVIEW, aliasKey, fingerprint, pieces, rebuild } from './catalog.mjs';

export const SNAPSHOT_PATH = '/api/v1/neighbours/source.json';

// Direction in the sky (year 2000) → position in the galaxy's own frame, in light-years.
// x: toward the centre of the galaxy. y: the way the Sun travels around it. z: up from its plane.
const RAD = Math.PI / 180;
const TO_GALACTIC = [[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.44482963, 0.7469822445], [-0.867666149, -0.1980763734, 0.4559837762]];
export function position(ra, dec, ly) {
  const a = ra * RAD, d = dec * RAD, e = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
  return TO_GALACTIC.map((r) => Number(((r[0] * e[0] + r[1] * e[1] + r[2] * e[2]) * ly).toFixed(3)));
}

// A variable-star designation such as "CN Leo" is no friendlier than the catalogue name.
const VARIABLE = /^(V\d+|[A-Z]{2}) [A-Z][A-Za-z]{2}( [A-D][a-b]?)?$/;
const friendly = (o) => { const c = o.names.common; return !c || VARIABLE.test(c) || o.name.startsWith(c) ? null : c; };

function record(o) {
  const pc = 1000 / o.plx, ly = pc * PC_LY;
  const dist = { pc: Number(pc.toFixed(5)), plx: o.plx, ref: o.plx_ref };
  if (o.plx_err != null && o.plx_err > 0 && o.plx_err < o.plx) {
    dist.plx_err = o.plx_err;
    dist.p = Number((1000 / (o.plx - o.plx_err) - pc).toFixed(5)); // farther, if the parallax is smaller
    dist.m = Number((pc - 1000 / (o.plx + o.plx_err)).toFixed(5));
  }
  if (o.plx_from) dist.from = o.plx_from;
  const proper = friendly(o);
  const rec = { key: o.name, name: proper || o.name, system: o.system, sys: o.sys, type: o.type, dist, ra: o.ra, dec: o.dec, pos: position(o.ra, o.dec, ly) };
  if (proper) rec.proper = 1;
  if (o.sp) rec.sp = { v: o.sp, ref: o.sp_ref };
  const also = [o.name, ...Object.values(o.names)].filter((x, i, all) => x && x !== rec.name && all.indexOf(x) === i);
  if (also.length) rec.also = also;
  return { rec, ly };
}

const STRONG = (o) => [o.name, o.names.simbad, o.names.common, o.names.gj, o.names.gaia].filter(Boolean);
const WEAK = (o) => [o.names.hd, o.names.hip].filter(Boolean);

const INSERT_OBJECT = `INSERT INTO objects (n, kind, name, registered, updated, version, status, fp, ra, dec, dist_pc, disputed, data, origin)
SELECT json_extract(value,'$.n'), 'star', json_extract(value,'$.name'), ?2, ?2, 1, 'listed', 'near', json_extract(value,'$.ra'), json_extract(value,'$.dec'), json_extract(value,'$.pc'), 0, json_extract(value,'$.data'), 'near' FROM json_each(?1)`;
const UPSERT = `INSERT INTO neighbours (n, key, sys, dist_ly, fp, data)
SELECT json_extract(value,'$.n'), json_extract(value,'$.key'), json_extract(value,'$.sys'), json_extract(value,'$.ly'), json_extract(value,'$.fp'), json_extract(value,'$.data') FROM json_each(?1) WHERE true
ON CONFLICT (n) DO UPDATE SET key = excluded.key, sys = excluded.sys, dist_ly = excluded.dist_ly, fp = excluded.fp, data = excluded.data`;
const HISTORY = `INSERT INTO history (n, version, date, change) SELECT json_extract(value,'$.n'), json_extract(value,'$.version'), ?2, json_extract(value,'$.change') FROM json_each(?1)`;

export async function loadNeighbours(db, snapshot, { now = new Date(), force = false } = {}) {
  const day = now.toISOString().slice(0, 10);
  const src = snapshot && snapshot.objects;
  if (!Array.isArray(src) || src.length < 400) throw new Error('the copy of the source is missing or too small');
  const stamp = `${snapshot.source.version} · ${snapshot.retrieved}`;
  const last = await db.prepare("SELECT body FROM blobs WHERE key = 'neighbours-source'").first();
  if (last && last.body === stamp && !force) return { unchanged: true };

  const have = (await db.prepare('SELECT n, key, fp FROM neighbours').all()).results;
  if (have.length && src.length < have.length * 0.9) throw new Error(`the copy lists ${src.length} objects, we hold ${have.length}: refusing to act on a partial table`);
  const haveByKey = new Map(have.map((h) => [h.key, h]));

  // Stars the catalogue already holds, by every name they go by.
  const stars = (await db.prepare("SELECT n, name, data, version FROM objects WHERE kind = 'star'").all()).results;
  const byAlias = new Map(), versionOf = new Map(), usedNames = new Set();
  const taken = new Set(have.map((h) => h.n));
  const alias = (a, n) => { const k = aliasKey(a); if (!byAlias.has(k)) byAlias.set(k, n); };
  for (const s of stars) {
    versionOf.set(s.n, s.version); usedNames.add(s.name.toLowerCase());
    alias(s.name, s.n);
    for (const id of JSON.parse(s.data).ids || []) alias(id, s.n);
  }
  for (const [n, c] of Object.entries(CURATED)) { alias(c.source, Number(n)); alias(c.name, Number(n)); }
  const find = (names) => { for (const a of names) { const n = byAlias.get(aliasKey(a)); if (n != null && !taken.has(n)) return n; } return null; };

  const fresh = src.filter((o) => !haveByKey.has(o.name));
  const numberOf = new Map();
  for (const names of [STRONG, WEAK]) { // exact names and Gaia numbers first; shared catalogue numbers only for what is left
    for (const o of fresh) {
      if (numberOf.has(o.name)) continue;
      const n = find(names(o));
      if (n != null) { numberOf.set(o.name, n); taken.add(n); }
    }
  }
  const linked = fresh.filter((o) => numberOf.has(o.name));
  let next = Math.max((await db.prepare('SELECT max(n) AS n FROM objects').first()).n || 0, 1000) + 1;
  const created = fresh.filter((o) => !numberOf.has(o.name)).sort((a, b) => b.plx - a.plx || a.name.localeCompare(b.name));
  for (const o of created) numberOf.set(o.name, next++);

  const rows = [], newObjects = [], history = [], bump = [];
  let changed = 0;
  for (const o of src) {
    const { rec, ly } = record(o);
    const old = haveByKey.get(o.name);
    const n = old ? old.n : numberOf.get(o.name);
    const fp = await fingerprint(rec);
    if (old && old.fp === fp) continue;
    rows.push({ n, key: o.name, sys: o.sys, ly: Number(ly.toFixed(4)), fp, data: rec });
    if (old) { changed++; if (versionOf.has(n)) { bump.push(n); history.push({ n, version: versionOf.get(n) + 1, change: [{ f: 'neighbour', note: 'updated' }] }); } continue; }
    if (created.includes(o)) {
      let name = rec.name;
      if (usedNames.has(name.toLowerCase())) name = o.name;
      if (usedNames.has(name.toLowerCase())) throw new Error(`the name ${name} is already in the catalogue under another star`);
      usedNames.add(name.toLowerCase());
      newObjects.push({ n, name, ra: o.ra, dec: o.dec, pc: rec.dist.pc, data: { name, v: {}, refs: [] } });
      history.push({ n, version: 1, change: [{ f: 'registered' }] });
    } else if (versionOf.has(n)) { // a star the catalogue already had
      bump.push(n); history.push({ n, version: versionOf.get(n) + 1, change: [{ f: 'neighbour', b: 'listed' }] });
    }
  }
  // Objects the table no longer lists: the row leaves the list; the object and its number stay.
  const keys = new Set(src.map((o) => o.name));
  const gone = have.filter((h) => !keys.has(h.key));
  for (const g of gone) if (versionOf.has(g.n)) { bump.push(g.n); history.push({ n: g.n, version: versionOf.get(g.n) + 1, change: [{ f: 'neighbour', a: 'listed', b: 'unlisted' }] }); }

  for (const part of pieces(newObjects, 300)) await db.prepare(INSERT_OBJECT).bind(JSON.stringify(part), day).run();
  for (const part of pieces(rows, 300)) await db.prepare(UPSERT).bind(JSON.stringify(part)).run();
  for (const part of pieces(bump, 90)) await db.prepare(`UPDATE objects SET version = version + 1, updated = ? WHERE n IN (${part.map(() => '?').join(',')})`).bind(day, ...part).run();
  for (const part of pieces(gone, 90)) {
    const q = part.map(() => '?').join(','), ns = part.map((g) => g.n);
    await db.prepare(`DELETE FROM neighbours WHERE n IN (${q})`).bind(...ns).run();
    await db.prepare(`UPDATE objects SET status = 'unlisted' WHERE origin = 'near' AND n IN (${q})`).bind(...ns).run();
  }
  for (const part of pieces(history, 2000)) await db.prepare(HISTORY).bind(JSON.stringify(part), day).run();
  for (const part of pieces(snapshot.held || [], 2000)) await db.prepare(REVIEW).bind(JSON.stringify(part), day).run();
  await db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('neighbours-source', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(stamp, now.toISOString()).run();
  await db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('neighbours-info', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(JSON.stringify({ source: snapshot.source, retrieved: snapshot.retrieved }), now.toISOString()).run();
  await rebuild(db, now);
  return { objects: src.length, systems: new Set(src.map((o) => o.sys)).size, numbers_issued: newObjects.length, already_in_catalogue: linked.length, changed, removed: gone.length, held: (snapshot.held || []).length };
}
