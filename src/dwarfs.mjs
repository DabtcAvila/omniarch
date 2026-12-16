// The dwarf planets: the five the IAU recognizes, from JPL and the studies that measured them (see scripts/dwarfs.mjs).
// Numbers are issued in the order of their minor-planet numbers: Ceres, Pluto, Haumea, Eris, Makemake.
import { fingerprint, pieces, rebuild, changedKeys, recordChanges } from './catalog.mjs';

export const DWARFS_SNAPSHOT = '/api/v1/dwarfs/source.json';
export const DWARFS_PATH = '/atlas/dwarf-planets/';
export const DWARF_NAMES = { 1: { en: 'Ceres', es: 'Ceres' }, 134340: { en: 'Pluto', es: 'Plutón' }, 136108: { en: 'Haumea', es: 'Haumea' }, 136199: { en: 'Eris', es: 'Eris' }, 136472: { en: 'Makemake', es: 'Makemake' } };
export const dwarfName = (d, l = 'en') => (DWARF_NAMES[d.number] ? DWARF_NAMES[d.number][l === 'es' ? 'es' : 'en'] : d.name);
export const dwarfAlso = (d) => [d.name, DWARF_NAMES[d.number] && DWARF_NAMES[d.number].es, `${d.number} ${d.name}`, `(${d.number}) ${d.name}`, d.designation].filter((x, i, all) => x && all.indexOf(x) === i);
// The Moon's mass, for comparing: its GM from JPL Horizons over the constant of gravitation.
export const moonKg = (snap) => (snap.moon.gm_km3_s2 * 1e9) / snap.G;
// Significant digits of a value JPL publishes as text ("91000" days → 2).
export const digitsOf = (s) => Math.max(1, String(s).replace(/^[-0.]+|\./g, '').replace(/e.*$/, '').replace(/0+$/, '').length);

export async function loadDwarfs(db, snapshot, { now = new Date(), force = false } = {}) {
  const day = now.toISOString().slice(0, 10);
  const src = snapshot && snapshot.dwarfs;
  if (!Array.isArray(src) || src.length !== 5) throw new Error('the copy of the dwarf planets is missing or incomplete');
  const stamp = `${snapshot.retrieved} · ${src.length}`;
  const last = await db.prepare("SELECT body FROM blobs WHERE key = 'dwarfs-source'").first();
  if (last && last.body === stamp && !force) return { unchanged: true };
  const have = new Map((await db.prepare('SELECT n, key, fp, data FROM dwarfs').all()).results.map((h) => [h.key, h]));
  let next = Math.max((await db.prepare('SELECT max(n) AS n FROM objects').first()).n || 0, 1000) + 1;
  const rows = [], fresh = [], history = [], changes = [];
  let changed = 0;
  for (const d of [...src].sort((a, b) => a.number - b.number)) {
    const key = String(d.number), old = have.get(key), fp = await fingerprint(d);
    if (old && old.fp === fp) continue;
    const n = old ? old.n : next++;
    rows.push({ n, key, fp, data: d });
    if (old) { changed++; changes.push({ n, keys: changedKeys(JSON.parse(old.data), d) }); }
    else { fresh.push({ n, name: d.name, data: { name: d.name } }); history.push({ n, version: 1, change: [{ f: 'registered' }] }); }
  }
  for (const part of pieces(fresh, 100)) {
    await db.prepare(`INSERT INTO objects (n, kind, name, registered, updated, version, status, fp, disputed, data, origin)
      SELECT json_extract(value,'$.n'), 'dwarf', json_extract(value,'$.name'), ?2, ?2, 1, 'listed', 'dwarf', 0, json_extract(value,'$.data'), 'dwarf' FROM json_each(?1)`).bind(JSON.stringify(part), day).run();
  }
  for (const part of pieces(rows, 100)) {
    await db.prepare(`INSERT INTO dwarfs (n, key, fp, data) SELECT json_extract(value,'$.n'), json_extract(value,'$.key'), json_extract(value,'$.fp'), json_extract(value,'$.data') FROM json_each(?1) WHERE true
      ON CONFLICT (n) DO UPDATE SET key = excluded.key, fp = excluded.fp, data = excluded.data`).bind(JSON.stringify(part)).run();
  }
  await recordChanges(db, changes, day, 'dwarf');
  for (const part of pieces(history, 2000)) await db.prepare("INSERT INTO history (n, version, date, change) SELECT json_extract(value,'$.n'), json_extract(value,'$.version'), ?2, json_extract(value,'$.change') FROM json_each(?1)").bind(JSON.stringify(part), day).run();
  const info = { source: snapshot.source, list: snapshot.list, moon: snapshot.moon, G: snapshot.G, retrieved: snapshot.retrieved, scope: snapshot.scope };
  await db.batch([
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('dwarfs-source', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(stamp, now.toISOString()),
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('dwarfs-info', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(JSON.stringify(info), now.toISOString()),
  ]);
  await rebuild(db, now);
  return { dwarfs: src.length, numbers_issued: fresh.length, changed };
}
