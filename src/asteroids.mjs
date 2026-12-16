// Asteroids that could be dangerous: NASA's list of "potentially hazardous" asteroids, their passes near Earth in
// the next 100 years, and NASA's watch list of possible impacts (see scripts/asteroids.mjs). Each gets a number.
import { fingerprint, pieces, rebuild } from './catalog.mjs';

export const ASTEROIDS_SNAPSHOT = '/api/v1/asteroids/source.json';
export const ASTEROIDS_PATH = '/atlas/asteroids/';
export const AU_KM = 149597870.7; // IAU 2012, exact
export const LD_KM = 384400;      // the Moon's mean distance, as JPL uses for "lunar distance"
// Its name as astronomers write it: "99942 Apophis", "53319 (1999 JM8)", "2020 OP3".
export const asteroidName = (a) => (a.name ? `${a.des} ${a.name}` : a.numbered ? a.full : a.des);
export const asteroidAlso = (a) => [a.des, (/\(([^)]+)\)/.exec(a.full) || [])[1], a.name].filter((x, i, all) => x && x !== asteroidName(a) && all.indexOf(x) === i);
// Size from brightness when it was not measured: the darkest (5% of light reflected) and the brightest (25%) cases.
export const sizeFromH = (h) => [0.25, 0.05].map((p) => (1329 / Math.sqrt(p)) * 10 ** (-0.2 * h));

export async function loadAsteroids(db, snapshot, { now = new Date(), force = false } = {}) {
  const day = now.toISOString().slice(0, 10);
  const src = snapshot && snapshot.asteroids;
  if (!Array.isArray(src) || src.length < 2000) throw new Error('the copy of the list of asteroids is missing or too small');
  const stamp = `${snapshot.retrieved} · ${src.length}`;
  const last = await db.prepare("SELECT body FROM blobs WHERE key = 'asteroids-source'").first();
  if (last && last.body === stamp && !force) return { unchanged: true };
  const have = (await db.prepare('SELECT n, key, fp FROM asteroids').all()).results;
  if (have.length && src.length < have.length * 0.9) throw new Error(`the copy lists ${src.length} asteroids, we hold ${have.length}: refusing to act on a partial list`);
  const haveByKey = new Map(have.map((h) => [h.key, h]));
  const objs = (await db.prepare("SELECT n, version FROM objects WHERE kind = 'asteroid'").all()).results;
  const versionOf = new Map(objs.map((o) => [o.n, o.version]));
  let next = Math.max((await db.prepare('SELECT max(n) AS n FROM objects').first()).n || 0, 1000) + 1;
  const rows = [], fresh = [], history = [], bump = [];
  for (const a of src) { // the copy comes in order: numbered by number, then the rest by designation
    const key = String(a.spkid), old = haveByKey.get(key), n = old ? old.n : next++;
    const fp = await fingerprint(a);
    if (old && old.fp === fp) continue;
    rows.push({ n, key, next_at: a.passes ? a.passes[0].at : null, fp, data: a });
    if (!old) { fresh.push({ n, name: asteroidName(a), data: { name: asteroidName(a) } }); history.push({ n, version: 1, change: [{ f: 'registered' }] }); }
    else if (versionOf.has(n)) { bump.push(n); history.push({ n, version: versionOf.get(n) + 1, change: [{ f: 'asteroid', note: 'updated' }] }); }
  }
  const keys = new Set(src.map((a) => String(a.spkid))), gone = have.filter((h) => !keys.has(h.key));
  for (const g of gone) if (versionOf.has(g.n)) { bump.push(g.n); history.push({ n: g.n, version: versionOf.get(g.n) + 1, change: [{ f: 'asteroid', a: 'listed', b: 'unlisted' }] }); }
  for (const part of pieces(fresh, 200)) {
    await db.prepare(`INSERT INTO objects (n, kind, name, registered, updated, version, status, fp, disputed, data, origin)
      SELECT json_extract(value,'$.n'), 'asteroid', json_extract(value,'$.name'), ?2, ?2, 1, 'listed', 'sbdb', 0, json_extract(value,'$.data'), 'sbdb' FROM json_each(?1)`).bind(JSON.stringify(part), day).run();
  }
  for (const part of pieces(rows, 100)) {
    await db.prepare(`INSERT INTO asteroids (n, key, next_at, fp, data) SELECT json_extract(value,'$.n'), json_extract(value,'$.key'), json_extract(value,'$.next_at'), json_extract(value,'$.fp'), json_extract(value,'$.data') FROM json_each(?1) WHERE true
      ON CONFLICT (n) DO UPDATE SET key = excluded.key, next_at = excluded.next_at, fp = excluded.fp, data = excluded.data`).bind(JSON.stringify(part)).run();
  }
  for (const part of pieces(bump, 90)) await db.prepare(`UPDATE objects SET version = version + 1, updated = ? WHERE n IN (${part.map(() => '?').join(',')})`).bind(day, ...part).run();
  for (const part of pieces(gone, 90)) {
    const q = part.map(() => '?').join(','), ns = part.map((g) => g.n);
    await db.prepare(`DELETE FROM asteroids WHERE n IN (${q})`).bind(...ns).run();
    await db.prepare(`UPDATE objects SET status = 'unlisted' WHERE origin = 'sbdb' AND n IN (${q})`).bind(...ns).run();
  }
  for (const part of pieces(history, 2000)) await db.prepare("INSERT INTO history (n, version, date, change) SELECT json_extract(value,'$.n'), json_extract(value,'$.version'), ?2, json_extract(value,'$.change') FROM json_each(?1)").bind(JSON.stringify(part), day).run();
  const info = { sources: snapshot.sources, retrieved: snapshot.retrieved, scope: snapshot.scope };
  await db.batch([
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('asteroids-source', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(stamp, now.toISOString()),
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('asteroids-info', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(JSON.stringify(info), now.toISOString()),
  ]);
  await rebuild(db, now);
  return { asteroids: src.length, numbers_issued: fresh.length, changed: rows.length - fresh.length, removed: gone.length };
}
