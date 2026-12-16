// The NGC and IC catalogues: galaxies, star clusters and nebulae, from OpenNGC (see scripts/ngc.mjs).
// An object the Atlas already holds keeps its number: a Messier object (by OpenNGC's Messier number) or a nearby
// galaxy (by name). The rest get the next free numbers, NGC first, in catalogue order.
// OpenNGC is shared under CC BY-SA 4.0; so are these records and pages.
import { fingerprint, pieces, rebuild, changedKeys, recordChanges } from './catalog.mjs';

export const NGC_SNAPSHOT = '/api/v1/ngc/source.json';
export const NGC_PATH = '/atlas/ngc/';
export const NGC_LICENCE = { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' };
const T = (kind, en, es) => ({ kind, en, es });
export const NGC_TYPES = {
  G: T('galaxy', 'Galaxy', 'Galaxia'), GPair: T('galaxy', 'Pair of galaxies', 'Par de galaxias'), GTrpl: T('galaxy', 'Three galaxies together', 'Tres galaxias juntas'), GGroup: T('galaxy', 'Group of galaxies', 'Grupo de galaxias'),
  OCl: T('cluster', 'Open cluster', 'Cúmulo abierto'), GCl: T('cluster', 'Globular cluster', 'Cúmulo globular'), 'Cl+N': T('cluster', 'Star cluster with a nebula', 'Cúmulo con nebulosa'), '*Ass': T('cluster', 'Group of young stars', 'Grupo de estrellas jóvenes'),
  PN: T('nebula', 'Planetary nebula', 'Nebulosa planetaria'), HII: T('nebula', 'Glowing gas where stars are born', 'Gas que brilla donde nacen estrellas'), EmN: T('nebula', 'Emission nebula', 'Nebulosa de emisión'), Neb: T('nebula', 'Nebula', 'Nebulosa'),
  RfN: T('nebula', 'Reflection nebula', 'Nebulosa de reflexión'), SNR: T('nebula', 'Remains of an exploded star', 'Restos de una estrella que estalló'), DrkN: T('nebula', 'Dark nebula', 'Nebulosa oscura'),
};
// How a distance was measured, in plain words: Cosmicflows-4's methods and SIMBAD's method codes.
export const CF4_WORDS = {
  snIa: ['Type Ia supernovae', 'supernovas tipo Ia'], tf: ['how fast it spins (Tully–Fisher)', 'qué tan rápido gira (Tully–Fisher)'], fp: ['how its stars move (fundamental plane)', 'cómo se mueven sus estrellas (plano fundamental)'],
  sbf: ['the graininess of its light', 'el granulado de su luz'], snII: ['core-collapse supernovae', 'supernovas de colapso'], trgb: ['its brightest red giants', 'sus gigantes rojas más brillantes'],
  ceph: ['Cepheid stars', 'estrellas cefeidas'], mas: ['a maser, by geometry', 'un máser, por geometría'],
};
export const methodWords = (m, l = 'en') => {
  const k = /^(mas|maser)/i.test(m) ? 'mas' : /^cep/i.test(m) ? 'ceph' : /^(t-?rgb|t-rdb)/i.test(m) ? 'trgb' : /^sbf/i.test(m) ? 'sbf' : /^sn ?ia/i.test(m) ? 'snIa' : /^t-?f$/i.test(m) ? 'tf' : null;
  return k ? CF4_WORDS[k][l === 'es' ? 1 : 0] : null;
};
export const ngcType = (d) => NGC_TYPES[d.type] || T(d.kind, d.kind, d.kind);
// Spanish names of the best known, where one is in common use; the rest keep the English name.
const ES = {
  'Helix Nebula': 'Nebulosa de la Hélice', 'Tarantula Nebula': 'Nebulosa de la Tarántula', "Cat's Eye Nebula": 'Nebulosa Ojo de Gato', 'Eskimo Nebula': 'Nebulosa del Esquimal', 'Eastern Veil': 'Velo Oriental', 'Helix Galaxy': 'Galaxia Hélice', 'North America Nebula': 'Nebulosa Norteamérica',
  'Pelican Nebula': 'Nebulosa del Pelícano', 'Rosette Nebula': 'Nebulosa Roseta', 'Sculptor Galaxy': 'Galaxia del Escultor', 'Veil Nebula': 'Nebulosa del Velo', "Herschel's Jewel Box": 'Joyero de Herschel', 'Cone Nebula': 'Nebulosa del Cono',
  'Christmas Tree Cluster': 'Cúmulo del Árbol de Navidad', 'Bubble Nebula': 'Nebulosa de la Burbuja', 'Crescent Nebula': 'Nebulosa Creciente', 'Saturn Nebula': 'Nebulosa Saturno', "Jupiter's Ghost Nebula": 'Nebulosa Fantasma de Júpiter',
  "Copeland's Blue Snowball": 'Bola de Nieve Azul de Copeland', 'Antennae Galaxies': 'Galaxias Antena', 'Mice Galaxy': 'Galaxias Ratones', "Stephan's Quintet": 'Quinteto de Stephan', 'California Nebula': 'Nebulosa California',
  'Flaming Star Nebula': 'Nebulosa de la Estrella Llameante', 'Flame Nebula': 'Nebulosa de la Llama', 'Omega Centauri': 'Omega Centauri', 'Silver Coin Galaxy': 'Galaxia Moneda de Plata', 'Spindle Galaxy': 'Galaxia del Huso',
  "Barnard's Galaxy": 'Galaxia de Barnard', 'Southern Pleiades': 'Pléyades del Sur', 'Double Cluster': 'Doble Cúmulo', 'Little Dumbbell Nebula': 'Pequeña Nebulosa Dumbbell', 'the Witch Head Nebula': 'Nebulosa Cabeza de Bruja',
};
export const commonEs = (en) => ES[en] || en;
export const ngcName = (d) => (d.common && d.common.length ? `${d.name} · ${d.common[0]}` : d.name);
// Other names for search: with and without the space, catalogue numbers also without leading zeros ("PGC 2557"), Spanish names.
const unpad = (x) => x.replace(/^(PGC|UGC|UGCA|C|DDO) 0+(\d)/, '$1 $2');
export const ngcAlso = (d) => [d.name, d.name.replace(' ', ''), ...(d.also || []), ...(d.also || []).map((x) => x.replace(' ', '')), ...(d.ids || []), ...(d.ids || []).map(unpad), ...(d.common || []), ...(d.common || []).map(commonEs), d.m ? `M ${d.m}` : null, d.m ? `M${d.m}` : null].filter((x, i, all) => x && all.indexOf(x) === i);

export async function loadNgc(db, snapshot, { now = new Date(), force = false } = {}) {
  const day = now.toISOString().slice(0, 10);
  const src = snapshot && snapshot.objects;
  if (!Array.isArray(src) || src.length < 11000) throw new Error('the copy of the NGC and IC catalogues is missing or incomplete');
  const stamp = `${snapshot.source.release} · ${snapshot.retrieved} · ${src.length}`;
  const last = await db.prepare("SELECT body FROM blobs WHERE key = 'ngc-source'").first();
  if (last && last.body === stamp && !force) return { unchanged: true };
  const have = new Map((await db.prepare('SELECT n, key, fp, data FROM ngc').all()).results.map((h) => [h.key, h]));
  // Objects the Atlas already holds: Messier objects by number, nearby galaxies by name.
  const messier = new Map((await db.prepare('SELECT n, key FROM messier').all()).results.map((r) => [Number(r.key.slice(1)), r.n]));
  const galaxies = new Map((await db.prepare("SELECT n, name FROM objects WHERE origin = 'lvdb'").all()).results.map((r) => [r.name.replace(/\s+/g, ' '), r.n]));
  const taken = new Set((await db.prepare('SELECT n FROM ngc').all()).results.map((r) => r.n));
  let next = Math.max((await db.prepare('SELECT max(n) AS n FROM objects').first()).n || 0, 1000) + 1;
  const rows = [], fresh = [], history = [], changes = [];
  let joined = 0, changed = 0;
  for (const d of src) {
    const old = have.get(d.name), fp = await fingerprint(d);
    if (old && old.fp === fp) continue;
    let n = old ? old.n : null, isNew = false;
    if (!n) {
      const held = (d.m && messier.get(d.m)) || [d.name, ...(d.also || [])].map((x) => galaxies.get(x)).find(Boolean);
      if (held && !taken.has(held)) { n = held; joined++; }
    }
    if (!n) { n = next++; isNew = true; }
    taken.add(n);
    rows.push({ n, key: d.name, fp, data: d });
    if (old) { changed++; changes.push({ n, keys: changedKeys(JSON.parse(old.data), d) }); }
    if (isNew) { fresh.push({ n, kind: d.kind, name: d.name, ra: d.ra, dec: d.dec, data: { name: d.name } }); history.push({ n, version: 1, change: [{ f: 'registered' }] }); }
  }
  for (const part of pieces(fresh, 100)) {
    await db.prepare(`INSERT INTO objects (n, kind, name, registered, updated, version, status, fp, ra, dec, disputed, data, origin)
      SELECT json_extract(value,'$.n'), json_extract(value,'$.kind'), json_extract(value,'$.name'), ?2, ?2, 1, 'listed', 'ngc', json_extract(value,'$.ra'), json_extract(value,'$.dec'), 0, json_extract(value,'$.data'), 'ngc' FROM json_each(?1)`).bind(JSON.stringify(part), day).run();
  }
  for (const part of pieces(rows, 100)) {
    await db.prepare(`INSERT INTO ngc (n, key, fp, data) SELECT json_extract(value,'$.n'), json_extract(value,'$.key'), json_extract(value,'$.fp'), json_extract(value,'$.data') FROM json_each(?1) WHERE true
      ON CONFLICT (n) DO UPDATE SET key = excluded.key, fp = excluded.fp, data = excluded.data`).bind(JSON.stringify(part)).run();
  }
  await recordChanges(db, changes, day, 'ngc');
  for (const part of pieces(history, 2000)) await db.prepare("INSERT INTO history (n, version, date, change) SELECT json_extract(value,'$.n'), json_extract(value,'$.version'), ?2, json_extract(value,'$.change') FROM json_each(?1)").bind(JSON.stringify(part), day).run();
  const info = { source: snapshot.source, value_sources: snapshot.value_sources, distances: snapshot.distances, retrieved: snapshot.retrieved, scope: snapshot.scope, left_out: snapshot.left_out, duplicates_joined: snapshot.duplicates_joined };
  await db.batch([
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('ngc-source', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(stamp, now.toISOString()),
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('ngc-info', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(JSON.stringify(info), now.toISOString()),
  ]);
  await rebuild(db, now);
  return { ngc: src.length, numbers_issued: fresh.length, already_in_the_atlas: joined, changed };
}
