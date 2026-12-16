// The Messier catalogue: 110 star clusters, nebulae and galaxies, from SIMBAD (see scripts/messier.mjs).
// An object the Atlas already held (Andromeda, Triangulum, the small galaxies near Andromeda) keeps its number;
// the rest get the next free ones, in Messier's order.
import { fingerprint, pieces, rebuild, changedKeys, recordChanges } from './catalog.mjs';

export const MESSIER_SNAPSHOT = '/api/v1/messier/source.json';
export const MESSIER_PATH = '/atlas/messier/';
// Common names, the same in both languages' lists of well-known objects.
const N = (en, es) => ({ en, es });
export const COMMON = {
  1: N('Crab Nebula', 'Nebulosa del Cangrejo'), 6: N('Butterfly Cluster', 'Cúmulo de la Mariposa'), 7: N('Ptolemy Cluster', 'Cúmulo de Ptolomeo'), 8: N('Lagoon Nebula', 'Nebulosa de la Laguna'),
  11: N('Wild Duck Cluster', 'Cúmulo del Pato Salvaje'), 13: N('Hercules Cluster', 'Cúmulo de Hércules'), 16: N('Eagle Nebula', 'Nebulosa del Águila'), 17: N('Omega Nebula', 'Nebulosa Omega'),
  20: N('Trifid Nebula', 'Nebulosa Trífida'), 24: N('Sagittarius Star Cloud', 'Nube Estelar de Sagitario'), 27: N('Dumbbell Nebula', 'Nebulosa Dumbbell'), 31: N('Andromeda Galaxy', 'Galaxia de Andrómeda'),
  33: N('Triangulum Galaxy', 'Galaxia del Triángulo'), 42: N('Orion Nebula', 'Nebulosa de Orión'), 44: N('Beehive Cluster', 'Cúmulo del Pesebre'), 45: N('Pleiades', 'Pléyades'),
  51: N('Whirlpool Galaxy', 'Galaxia del Remolino'), 57: N('Ring Nebula', 'Nebulosa del Anillo'), 63: N('Sunflower Galaxy', 'Galaxia del Girasol'), 64: N('Black Eye Galaxy', 'Galaxia del Ojo Negro'),
  81: N('Bode\'s Galaxy', 'Galaxia de Bode'), 82: N('Cigar Galaxy', 'Galaxia del Cigarro'), 83: N('Southern Pinwheel Galaxy', 'Galaxia del Molinete Austral'), 97: N('Owl Nebula', 'Nebulosa del Búho'),
  101: N('Pinwheel Galaxy', 'Galaxia del Molinete'), 104: N('Sombrero Galaxy', 'Galaxia del Sombrero'),
};
// SIMBAD's kind → Omniarch's kind, and its plain name.
const K = (kind, en, es, short) => ({ kind, en, es, short: short || [en.split(':')[0], es.split(':')[0]] });
export const KINDS = {
  OpC: K('cluster', 'Open star cluster', 'Cúmulo abierto de estrellas', ['Open cluster', 'Cúmulo abierto']), GlC: K('cluster', 'Globular star cluster', 'Cúmulo globular de estrellas', ['Globular cluster', 'Cúmulo globular']), 'As*': K('cluster', 'Star cloud', 'Nube de estrellas'),
  PN: K('nebula', 'Planetary nebula: the shed layers of a dying star', 'Nebulosa planetaria: las capas que soltó una estrella al morir'), HII: K('nebula', 'Emission nebula: glowing gas where stars are born', 'Nebulosa de emisión: gas que brilla donde nacen estrellas'),
  SNR: K('nebula', 'What is left of a star that exploded', 'Lo que queda de una estrella que estalló', ['Exploded star', 'Estrella que estalló']), RNe: K('nebula', 'Reflection nebula: dust lit by nearby stars', 'Nebulosa de reflexión: polvo iluminado por estrellas cercanas'),
  '?': K('asterism', 'Double star: two stars seen close together', 'Estrella doble: dos estrellas que se ven juntas'), err: K('asterism', 'Asterism: four stars that only look close from here', 'Asterismo: cuatro estrellas que solo se ven juntas desde aquí', ['Four stars', 'Cuatro estrellas']),
};
const GALAXY = K('galaxy', 'Galaxy', 'Galaxia');
export const messierKind = (o) => KINDS[o.otype] || GALAXY;
// Significant digits a distance deserves: three when the study gives a margin; otherwise as many as it published.
export const distanceDigits = (d) => (d.plus != null ? 3 : Math.max(1, String(d.published || d.pc).split(' ')[0].replace(/^[-0.]+|\.|e.*$/g, '').replace(/0+$/, '').length));
export const messierName = (o, l = 'en') => (COMMON[o.messier] ? COMMON[o.messier][l === 'es' ? 'es' : 'en'] : `Messier ${o.messier}`);
export const messierAlso = (o) => [`M ${o.messier}`, `M${o.messier}`, `Messier ${o.messier}`, o.simbad, ...(o.names || []).filter((x) => /[a-z]/.test(x))].filter((x, i, all) => x && all.indexOf(x) === i);

export async function loadMessier(db, snapshot, { now = new Date(), force = false } = {}) {
  const day = now.toISOString().slice(0, 10);
  const src = snapshot && snapshot.objects;
  if (!Array.isArray(src) || src.length !== 110) throw new Error('the copy of the Messier catalogue is missing or incomplete');
  const stamp = `${snapshot.retrieved} · ${src.length}`;
  const last = await db.prepare("SELECT body FROM blobs WHERE key = 'messier-source'").first();
  if (last && last.body === stamp && !force) return { unchanged: true };
  const have = new Map((await db.prepare('SELECT n, key, fp, data FROM messier').all()).results.map((h) => [h.key, h]));
  // Galaxies the Atlas holds, by position: Andromeda and Triangulum (registered by hand) and the list of nearby galaxies.
  const gals = (await db.prepare("SELECT n, json_extract(data, '$.ra') AS ra, json_extract(data, '$.dec') AS dec FROM galaxies").all()).results;
  const HAND = { 31: 4, 33: 5 };
  let next = Math.max((await db.prepare('SELECT max(n) AS n FROM objects').first()).n || 0, 1000) + 1;
  const rows = [], fresh = [], history = [], changes = [];
  let joined = 0, changed = 0;
  for (const o of src) {
    const key = `M${o.messier}`, old = have.get(key);
    let n = old ? old.n : HAND[o.messier] || null, isNew = false;
    if (!n && messierKind(o).kind === 'galaxy') {
      const g = gals.find((g) => g.ra != null && Math.abs(g.dec - o.dec) < 0.1 && Math.abs((g.ra - o.ra) * Math.cos((o.dec * Math.PI) / 180)) < 0.1);
      if (g) { n = g.n; joined++; }
    } else if (!old && HAND[o.messier]) joined++;
    if (!n) { n = next++; isNew = true; }
    const fp = await fingerprint(o);
    if (old && old.fp === fp) continue;
    rows.push({ n, key, fp, data: o });
    if (old) { changed++; changes.push({ n, keys: changedKeys(JSON.parse(old.data), o) }); }
    if (isNew) { fresh.push({ n, kind: messierKind(o).kind, name: `M ${o.messier}`, ra: o.ra, dec: o.dec, data: { name: `M ${o.messier}` } }); history.push({ n, version: 1, change: [{ f: 'registered' }] }); }
  }
  for (const part of pieces(fresh, 100)) {
    await db.prepare(`INSERT INTO objects (n, kind, name, registered, updated, version, status, fp, ra, dec, disputed, data, origin)
      SELECT json_extract(value,'$.n'), json_extract(value,'$.kind'), json_extract(value,'$.name'), ?2, ?2, 1, 'listed', 'messier', json_extract(value,'$.ra'), json_extract(value,'$.dec'), 0, json_extract(value,'$.data'), 'messier' FROM json_each(?1)`).bind(JSON.stringify(part), day).run();
  }
  for (const part of pieces(rows, 100)) {
    await db.prepare(`INSERT INTO messier (n, key, fp, data) SELECT json_extract(value,'$.n'), json_extract(value,'$.key'), json_extract(value,'$.fp'), json_extract(value,'$.data') FROM json_each(?1) WHERE true
      ON CONFLICT (n) DO UPDATE SET key = excluded.key, fp = excluded.fp, data = excluded.data`).bind(JSON.stringify(part)).run();
  }
  await recordChanges(db, changes, day, 'messier');
  for (const part of pieces(history, 2000)) await db.prepare("INSERT INTO history (n, version, date, change) SELECT json_extract(value,'$.n'), json_extract(value,'$.version'), ?2, json_extract(value,'$.change') FROM json_each(?1)").bind(JSON.stringify(part), day).run();
  const info = { source: snapshot.source, retrieved: snapshot.retrieved, scope: snapshot.scope };
  await db.batch([
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('messier-source', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(stamp, now.toISOString()),
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('messier-info', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(JSON.stringify(info), now.toISOString()),
  ]);
  await rebuild(db, now);
  return { messier: src.length, numbers_issued: fresh.length, already_in_the_atlas: joined, changed };
}
