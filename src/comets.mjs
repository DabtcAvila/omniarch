// Comets: every numbered periodic comet, from NASA/JPL's Small-Body Database (see scripts/comets.mjs).
// Each one gets an Omniarch number, in the order of its own number (1P/Halley first).
import { fingerprint, pieces, rebuild } from './catalog.mjs';

export const COMETS_SNAPSHOT = '/api/v1/comets/source.json';
export const COMETS_PATH = '/atlas/comets/';
// Its next pass closest to the Sun, from the last one and its period: Omniarch's estimate, as if nothing pulled it.
// The planets do pull, so it can be off by weeks or months; the year is what is shown. Not given for comets that take
// more than 20 years: over that long the pull can move it by a year or more (Halley's estimate would say 2062; it is 2061).
export const NEXT_MAX_YEARS = 20;
export function nextReturn(c, now = Date.now()) {
  if (!c.perihelion || !c.period_years || c.gone || c.period_years > NEXT_MAX_YEARS) return null;
  const year = 365.25 * 864e5, p = c.period_years * year;
  let t = Date.parse(c.perihelion);
  if (!Number.isFinite(t)) return null;
  while (t < now) t += p;
  return new Date(t).getUTCFullYear();
}

export async function loadComets(db, snapshot, { now = new Date(), force = false } = {}) {
  const day = now.toISOString().slice(0, 10);
  const src = snapshot && snapshot.comets;
  if (!Array.isArray(src) || src.length < 500) throw new Error('the copy of the list of comets is missing or too small');
  const stamp = `${snapshot.retrieved} · ${src.length}`;
  const last = await db.prepare("SELECT body FROM blobs WHERE key = 'comets-source'").first();
  if (last && last.body === stamp && !force) return { unchanged: true };
  const have = (await db.prepare('SELECT n, key, fp FROM comets').all()).results;
  if (have.length && src.length < have.length * 0.9) throw new Error(`the copy lists ${src.length} comets, we hold ${have.length}: refusing to act on a partial list`);
  const haveByKey = new Map(have.map((h) => [h.key, h]));
  const objs = (await db.prepare("SELECT n, version FROM objects WHERE kind = 'comet'").all()).results;
  const versionOf = new Map(objs.map((o) => [o.n, o.version]));
  let next = Math.max((await db.prepare('SELECT max(n) AS n FROM objects').first()).n || 0, 1000) + 1;
  const rows = [], fresh = [], history = [], bump = [];
  for (const c of src) {
    const key = String(c.spkid), old = haveByKey.get(key), n = old ? old.n : next++;
    const fp = await fingerprint(c);
    if (old && old.fp === fp) continue;
    rows.push({ n, key, fp, data: c });
    if (!old) { fresh.push({ n, name: c.full, data: { name: c.full } }); history.push({ n, version: 1, change: [{ f: 'registered' }] }); }
    else if (versionOf.has(n)) { bump.push(n); history.push({ n, version: versionOf.get(n) + 1, change: [{ f: 'comet', note: 'updated' }] }); }
  }
  const keys = new Set(src.map((c) => String(c.spkid))), gone = have.filter((h) => !keys.has(h.key));
  for (const g of gone) if (versionOf.has(g.n)) { bump.push(g.n); history.push({ n: g.n, version: versionOf.get(g.n) + 1, change: [{ f: 'comet', a: 'listed', b: 'unlisted' }] }); }
  for (const part of pieces(fresh, 200)) {
    await db.prepare(`INSERT INTO objects (n, kind, name, registered, updated, version, status, fp, disputed, data, origin)
      SELECT json_extract(value,'$.n'), 'comet', json_extract(value,'$.name'), ?2, ?2, 1, 'listed', 'sbdbc', 0, json_extract(value,'$.data'), 'sbdbc' FROM json_each(?1)`).bind(JSON.stringify(part), day).run();
  }
  for (const part of pieces(rows, 150)) {
    await db.prepare(`INSERT INTO comets (n, key, fp, data) SELECT json_extract(value,'$.n'), json_extract(value,'$.key'), json_extract(value,'$.fp'), json_extract(value,'$.data') FROM json_each(?1) WHERE true
      ON CONFLICT (n) DO UPDATE SET key = excluded.key, fp = excluded.fp, data = excluded.data`).bind(JSON.stringify(part)).run();
  }
  for (const part of pieces(bump, 90)) await db.prepare(`UPDATE objects SET version = version + 1, updated = ? WHERE n IN (${part.map(() => '?').join(',')})`).bind(day, ...part).run();
  for (const part of pieces(gone, 90)) {
    const q = part.map(() => '?').join(','), ns = part.map((g) => g.n);
    await db.prepare(`DELETE FROM comets WHERE n IN (${q})`).bind(...ns).run();
    await db.prepare(`UPDATE objects SET status = 'unlisted' WHERE origin = 'sbdbc' AND n IN (${q})`).bind(...ns).run();
  }
  for (const part of pieces(history, 2000)) await db.prepare("INSERT INTO history (n, version, date, change) SELECT json_extract(value,'$.n'), json_extract(value,'$.version'), ?2, json_extract(value,'$.change') FROM json_each(?1)").bind(JSON.stringify(part), day).run();
  const info = { source: snapshot.source, retrieved: snapshot.retrieved, scope: snapshot.scope };
  await db.batch([
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('comets-source', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(stamp, now.toISOString()),
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('comets-info', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(JSON.stringify(info), now.toISOString()),
  ]);
  await rebuild(db, now);
  return { comets: src.length, numbers_issued: fresh.length, changed: rows.length - fresh.length, removed: gone.length };
}
