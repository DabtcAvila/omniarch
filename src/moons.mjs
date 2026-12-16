// Moons of the Solar System, from two tables of NASA/JPL's Solar System Dynamics group (see scripts/moons.mjs).
// Each moon gets an Omniarch number. The Moon, registered by hand before this list existed, keeps number 20;
// the rest receive the next free numbers, planet by planet, from the nearest to its planet outward.
import { REVIEW, fingerprint, pieces, rebuild } from './catalog.mjs';

export const MOONS_SNAPSHOT = '/api/v1/moons/source.json';
export const MOONS_PATH = '/atlas/moons/';
export const MOON_HAND = { 301: 20 };
// The planets registered by hand, and their names. Pluto is a dwarf planet: its number was issued with the dwarf planets list.
export const PLANETS = {
  Earth: { n: 14, en: 'Earth', es: 'Tierra', esIn: 'la Tierra', key: 'earth' }, Mars: { n: 15, en: 'Mars', es: 'Marte', key: 'mars' }, Jupiter: { n: 16, en: 'Jupiter', es: 'Júpiter', key: 'jupiter' },
  Saturn: { n: 17, en: 'Saturn', es: 'Saturno', key: 'saturn' }, Uranus: { n: 18, en: 'Uranus', es: 'Urano', key: 'uranus' }, Neptune: { n: 19, en: 'Neptune', es: 'Neptuno', key: 'neptune' },
  Pluto: { n: 22057, en: 'Pluto', es: 'Plutón', key: 'pluto' },
};
// The planet's name, alone or in a sentence ("a moon of Earth", "una luna de la Tierra").
export const planetName = (p, l, inSentence = false) => { const x = PLANETS[p]; if (!x) return p; return l === 'es' ? (inSentence && x.esIn) || x.es : x.en; };
export const MOON_GM = 4902.8; // the Moon's GM in the same table (km³/s²): masses are shown as times the Moon's

const FIELDS = ['name', 'planet'];
export async function loadMoons(db, snapshot, { now = new Date(), force = false } = {}) {
  const day = now.toISOString().slice(0, 10);
  const src = snapshot && snapshot.moons;
  if (!Array.isArray(src) || src.length < 400) throw new Error('the copy of the list of moons is missing or too small');
  const stamp = `${snapshot.retrieved} · ${src.length}`;
  const last = await db.prepare("SELECT body FROM blobs WHERE key = 'moons-source'").first();
  if (last && last.body === stamp && !force) return { unchanged: true };
  const have = (await db.prepare('SELECT n, key, fp, data FROM moons').all()).results;
  if (have.length && src.length < have.length * 0.9) throw new Error(`the copy lists ${src.length} moons, we hold ${have.length}: refusing to act on a partial list`);
  const haveByKey = new Map(have.map((h) => [h.key, h]));
  const objs = (await db.prepare("SELECT n, name, version FROM objects WHERE kind = 'moon'").all()).results;
  const versionOf = new Map(objs.map((o) => [o.n, o.version])), usedNames = new Set(objs.map((o) => o.name.toLowerCase()));
  let next = Math.max((await db.prepare('SELECT max(n) AS n FROM objects').first()).n || 0, 1000) + 1;
  const rows = [], fresh = [], history = [], bump = [];
  for (const m of src) { // the copy comes planet by planet, nearest first
    const key = String(m.code), old = haveByKey.get(key), hand = MOON_HAND[m.code];
    const n = old ? old.n : hand || next++;
    const fp = await fingerprint(m);
    if (old && old.fp === fp) continue;
    rows.push({ n, key, planet: m.planet, a: m.orbit.a_km, fp, data: m });
    if (old) {
      const before = JSON.parse(old.data);
      const change = [...FIELDS.filter((f) => before[f] !== m[f]).map((f) => ({ f, a: before[f], b: m[f] })),
        ...(JSON.stringify(before.orbit) !== JSON.stringify(m.orbit) ? [{ f: 'orbit', note: 'updated' }] : []), ...(JSON.stringify(before.body ?? null) !== JSON.stringify(m.body ?? null) ? [{ f: 'body', note: 'updated' }] : [])];
      if (versionOf.has(n)) { bump.push(n); history.push({ n, version: versionOf.get(n) + 1, change: change.length ? change : [{ f: 'moon', note: 'updated' }] }); }
      continue;
    }
    if (hand) continue; // its page is the one registered by hand
    if (usedNames.has(m.name.toLowerCase())) throw new Error(`the name ${m.name} is already in the catalogue under another moon`);
    usedNames.add(m.name.toLowerCase());
    fresh.push({ n, name: m.name, data: { name: m.name } });
    history.push({ n, version: 1, change: [{ f: 'registered' }] });
  }
  const keys = new Set(src.map((m) => String(m.code))), gone = have.filter((h) => !keys.has(h.key));
  for (const g of gone) if (versionOf.has(g.n)) { bump.push(g.n); history.push({ n: g.n, version: versionOf.get(g.n) + 1, change: [{ f: 'moon', a: 'listed', b: 'unlisted' }] }); }
  for (const part of pieces(fresh, 200)) {
    await db.prepare(`INSERT INTO objects (n, kind, name, registered, updated, version, status, fp, disputed, data, origin)
      SELECT json_extract(value,'$.n'), 'moon', json_extract(value,'$.name'), ?2, ?2, 1, 'listed', 'jplsat', 0, json_extract(value,'$.data'), 'jplsat' FROM json_each(?1)`).bind(JSON.stringify(part), day).run();
  }
  for (const part of pieces(rows, 150)) {
    await db.prepare(`INSERT INTO moons (n, key, planet, a_km, fp, data) SELECT json_extract(value,'$.n'), json_extract(value,'$.key'), json_extract(value,'$.planet'), json_extract(value,'$.a'), json_extract(value,'$.fp'), json_extract(value,'$.data') FROM json_each(?1) WHERE true
      ON CONFLICT (n) DO UPDATE SET key = excluded.key, planet = excluded.planet, a_km = excluded.a_km, fp = excluded.fp, data = excluded.data`).bind(JSON.stringify(part)).run();
  }
  for (const part of pieces(bump, 90)) await db.prepare(`UPDATE objects SET version = version + 1, updated = ? WHERE n IN (${part.map(() => '?').join(',')})`).bind(day, ...part).run();
  for (const part of pieces(gone, 90)) {
    const q = part.map(() => '?').join(','), ns = part.map((g) => g.n);
    await db.prepare(`DELETE FROM moons WHERE n IN (${q})`).bind(...ns).run();
    await db.prepare(`UPDATE objects SET status = 'unlisted' WHERE origin = 'jplsat' AND n IN (${q})`).bind(...ns).run();
  }
  for (const part of pieces(history, 2000)) await db.prepare("INSERT INTO history (n, version, date, change) SELECT json_extract(value,'$.n'), json_extract(value,'$.version'), ?2, json_extract(value,'$.change') FROM json_each(?1)").bind(JSON.stringify(part), day).run();
  for (const part of pieces(snapshot.held || [], 2000)) await db.prepare(REVIEW).bind(JSON.stringify(part), day).run();
  const info = { sources: snapshot.sources, retrieved: snapshot.retrieved, scope: snapshot.scope };
  await db.batch([
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('moons-source', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(stamp, now.toISOString()),
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('moons-info', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(JSON.stringify(info), now.toISOString()),
  ]);
  await rebuild(db, now);
  return { moons: src.length, numbers_issued: fresh.length, registered_by_hand: src.filter((m) => MOON_HAND[m.code]).length, changed: rows.filter((r) => haveByKey.has(r.key)).length, removed: gone.length };
}
