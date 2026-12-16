// Stars seen with the naked eye (see scripts/bright.mjs). A star the Atlas already holds (a nearby star, a star with
// planets) keeps its number and gains this record; the rest get the next free numbers, the brightest first.
import { fingerprint, pieces, rebuild } from './catalog.mjs';

export const BRIGHT_SNAPSHOT = '/api/v1/stars/source.json';
export const BRIGHT_PATH = '/atlas/stars/';

// The 88 constellations: abbreviation → Latin genitive (used in star names), and their names in English and Spanish.
const C = (gen, en, es) => ({ gen, en, es });
export const CONS = {
  And: C('Andromedae', 'Andromeda', 'Andrómeda'), Ant: C('Antliae', 'Antlia', 'Máquina Neumática'), Aps: C('Apodis', 'Apus', 'Ave del Paraíso'), Aqr: C('Aquarii', 'Aquarius', 'Acuario'),
  Aql: C('Aquilae', 'Aquila', 'Águila'), Ara: C('Arae', 'Ara', 'Altar'), Ari: C('Arietis', 'Aries', 'Aries'), Aur: C('Aurigae', 'Auriga', 'Cochero'), Boo: C('Bootis', 'Boötes', 'Boyero'),
  Cae: C('Caeli', 'Caelum', 'Cincel'), Cam: C('Camelopardalis', 'Camelopardalis', 'Jirafa'), Cnc: C('Cancri', 'Cancer', 'Cáncer'), CVn: C('Canum Venaticorum', 'Canes Venatici', 'Lebreles'),
  CMa: C('Canis Majoris', 'Canis Major', 'Can Mayor'), CMi: C('Canis Minoris', 'Canis Minor', 'Can Menor'), Cap: C('Capricorni', 'Capricornus', 'Capricornio'), Car: C('Carinae', 'Carina', 'Quilla'),
  Cas: C('Cassiopeiae', 'Cassiopeia', 'Casiopea'), Cen: C('Centauri', 'Centaurus', 'Centauro'), Cep: C('Cephei', 'Cepheus', 'Cefeo'), Cet: C('Ceti', 'Cetus', 'Ballena'), Cha: C('Chamaeleontis', 'Chamaeleon', 'Camaleón'),
  Cir: C('Circini', 'Circinus', 'Compás'), Col: C('Columbae', 'Columba', 'Paloma'), Com: C('Comae Berenices', 'Coma Berenices', 'Cabellera de Berenice'), CrA: C('Coronae Australis', 'Corona Australis', 'Corona Austral'),
  CrB: C('Coronae Borealis', 'Corona Borealis', 'Corona Boreal'), Crv: C('Corvi', 'Corvus', 'Cuervo'), Crt: C('Crateris', 'Crater', 'Copa'), Cru: C('Crucis', 'Crux', 'Cruz del Sur'), Cyg: C('Cygni', 'Cygnus', 'Cisne'),
  Del: C('Delphini', 'Delphinus', 'Delfín'), Dor: C('Doradus', 'Dorado', 'Dorado'), Dra: C('Draconis', 'Draco', 'Dragón'), Equ: C('Equulei', 'Equuleus', 'Caballito'), Eri: C('Eridani', 'Eridanus', 'Erídano'),
  For: C('Fornacis', 'Fornax', 'Horno'), Gem: C('Geminorum', 'Gemini', 'Géminis'), Gru: C('Gruis', 'Grus', 'Grulla'), Her: C('Herculis', 'Hercules', 'Hércules'), Hor: C('Horologii', 'Horologium', 'Reloj'),
  Hya: C('Hydrae', 'Hydra', 'Hidra'), Hyi: C('Hydri', 'Hydrus', 'Hidra Macho'), Ind: C('Indi', 'Indus', 'Indio'), Lac: C('Lacertae', 'Lacerta', 'Lagarto'), Leo: C('Leonis', 'Leo', 'Leo'),
  LMi: C('Leonis Minoris', 'Leo Minor', 'León Menor'), Lep: C('Leporis', 'Lepus', 'Liebre'), Lib: C('Librae', 'Libra', 'Libra'), Lup: C('Lupi', 'Lupus', 'Lobo'), Lyn: C('Lyncis', 'Lynx', 'Lince'),
  Lyr: C('Lyrae', 'Lyra', 'Lira'), Men: C('Mensae', 'Mensa', 'Mesa'), Mic: C('Microscopii', 'Microscopium', 'Microscopio'), Mon: C('Monocerotis', 'Monoceros', 'Unicornio'), Mus: C('Muscae', 'Musca', 'Mosca'),
  Nor: C('Normae', 'Norma', 'Escuadra'), Oct: C('Octantis', 'Octans', 'Octante'), Oph: C('Ophiuchi', 'Ophiuchus', 'Ofiuco'), Ori: C('Orionis', 'Orion', 'Orión'), Pav: C('Pavonis', 'Pavo', 'Pavo'),
  Peg: C('Pegasi', 'Pegasus', 'Pegaso'), Per: C('Persei', 'Perseus', 'Perseo'), Phe: C('Phoenicis', 'Phoenix', 'Fénix'), Pic: C('Pictoris', 'Pictor', 'Pintor'), Psc: C('Piscium', 'Pisces', 'Piscis'),
  PsA: C('Piscis Austrini', 'Piscis Austrinus', 'Pez Austral'), Pup: C('Puppis', 'Puppis', 'Popa'), Pyx: C('Pyxidis', 'Pyxis', 'Brújula'), Ret: C('Reticuli', 'Reticulum', 'Retículo'), Sge: C('Sagittae', 'Sagitta', 'Flecha'),
  Sgr: C('Sagittarii', 'Sagittarius', 'Sagitario'), Sco: C('Scorpii', 'Scorpius', 'Escorpio'), Scl: C('Sculptoris', 'Sculptor', 'Escultor'), Sct: C('Scuti', 'Scutum', 'Escudo'), Ser: C('Serpentis', 'Serpens', 'Serpiente'),
  Sex: C('Sextantis', 'Sextans', 'Sextante'), Tau: C('Tauri', 'Taurus', 'Tauro'), Tel: C('Telescopii', 'Telescopium', 'Telescopio'), Tri: C('Trianguli', 'Triangulum', 'Triángulo'), TrA: C('Trianguli Australis', 'Triangulum Australe', 'Triángulo Austral'),
  Tuc: C('Tucanae', 'Tucana', 'Tucán'), UMa: C('Ursae Majoris', 'Ursa Major', 'Osa Mayor'), UMi: C('Ursae Minoris', 'Ursa Minor', 'Osa Menor'), Vel: C('Velorum', 'Vela', 'Vela'), Vir: C('Virginis', 'Virgo', 'Virgo'),
  Vol: C('Volantis', 'Volans', 'Pez Volador'), Vul: C('Vulpeculae', 'Vulpecula', 'Zorra'),
};
const GREEK = { Alp: 'α', Bet: 'β', Gam: 'γ', Del: 'δ', Eps: 'ε', Zet: 'ζ', Eta: 'η', The: 'θ', Iot: 'ι', Kap: 'κ', Lam: 'λ', Mu: 'μ', Nu: 'ν', Xi: 'ξ', Omi: 'ο', Pi: 'π', Rho: 'ρ', Sig: 'σ', Tau: 'τ', Ups: 'υ', Phi: 'φ', Chi: 'χ', Psi: 'ψ', Ome: 'ω' };
const SUP = { 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const conOf = (abbr) => CONS[Object.keys(CONS).find((k) => k.toLowerCase() === (abbr || '').toLowerCase())] || null;

// "9Alp CMa" → { bayer: 'α Canis Majoris', flamsteed: '9 Canis Majoris' }.
export function designations(s) {
  const m = /^(\d+)?\s*([A-Z][a-z]{1,2})?\s?(\d)?\s*([A-Z][A-Za-z]{2})$/.exec(s.name || '');
  const c = m ? conOf(m[4]) : null;
  if (!m || !c) return {};
  return { bayer: m[2] && GREEK[m[2]] ? `${GREEK[m[2]]}${m[3] ? SUP[m[3]] : ''} ${c.gen}` : null, flamsteed: m[1] ? `${m[1]} ${c.gen}` : null };
}
// Its name: the IAU name, or its Greek letter, or its Flamsteed number, or its number in the catalogue.
export function starName(s) { const d = designations(s); return (s.iau && s.iau.name) || d.bayer || d.flamsteed || `HR ${s.hr}`; }
export function starAlso(s) { const d = designations(s); return [d.bayer, d.flamsteed, `HR ${s.hr}`, s.hd ? `HD ${s.hd}` : null, s.hip ? `HIP ${s.hip}` : null].filter((x) => x && x !== starName(s)); }
export const constellation = (s, l) => { const c = conOf(s.con); return c ? c[l === 'es' ? 'es' : 'en'] : null; };
// Distance in light-years from the parallax (milliarcseconds), when it is good enough to mean something.
export const lightYears = (plx) => (plx && plx.v > 0 && (!plx.e || plx.v / plx.e >= 5) ? 3261.5638 / plx.v : null);

// The stars the Atlas holds, by their Hipparcos and HD numbers and by position, to recognise them.
async function known(db) {
  const rows = (await db.prepare(`SELECT o.n, o.ra, o.dec, json_extract(o.data, '$.ids') AS ids, nb.data AS near FROM objects o LEFT JOIN neighbours nb ON nb.n = o.n
    WHERE o.kind = 'star' AND o.origin IN ('exo', 'near')`).all()).results;
  const byId = new Map(), byPos = new Map();
  for (const r of rows) {
    const names = [...(r.ids ? JSON.parse(r.ids) : []), ...(r.near ? JSON.parse(r.near).also || [] : [])];
    for (const x of names) { const m = /^(HIP|HD) (\d+)( A)?$/.exec(String(x)); if (m && !byId.has(`${m[1]} ${m[2]}`)) byId.set(`${m[1]} ${m[2]}`, r.n); }
    if (r.ra != null) { const k = Math.floor(r.dec); (byPos.get(k) || byPos.set(k, []).get(k)).push(r); }
  }
  return (s) => {
    if (s.hip && byId.has(`HIP ${s.hip}`)) return byId.get(`HIP ${s.hip}`);
    if (s.hd && byId.has(`HD ${s.hd}`)) return byId.get(`HD ${s.hd}`);
    for (const k of [Math.floor(s.dec) - 1, Math.floor(s.dec), Math.floor(s.dec) + 1]) {
      for (const r of byPos.get(k) || []) if (Math.hypot((r.ra - s.ra) * Math.cos((s.dec * Math.PI) / 180), r.dec - s.dec) < 1.5 / 60) return r.n;
    }
    return null;
  };
}

export async function loadBright(db, snapshot, { now = new Date(), force = false } = {}) {
  const day = now.toISOString().slice(0, 10);
  const src = snapshot && snapshot.stars;
  if (!Array.isArray(src) || src.length < 4500) throw new Error('the copy of the bright stars is missing or too small');
  const stamp = `${snapshot.retrieved} · ${src.length}`;
  const last = await db.prepare("SELECT body FROM blobs WHERE key = 'bright-source'").first();
  if (last && last.body === stamp && !force) return { unchanged: true };
  const have = (await db.prepare('SELECT n, key, fp FROM bright').all()).results;
  if (have.length && src.length < have.length * 0.9) throw new Error(`the copy lists ${src.length} stars, we hold ${have.length}: refusing to act on a partial list`);
  const haveByKey = new Map(have.map((h) => [h.key, h])), taken = new Set(have.map((h) => h.n));
  const match = await known(db);
  const used = new Set((await db.prepare("SELECT lower(name) AS name FROM objects WHERE kind = 'star'").all()).results.map((r) => r.name));
  let next = Math.max((await db.prepare('SELECT max(n) AS n FROM objects').first()).n || 0, 1000) + 1;
  const rows = [], fresh = [], history = [];
  let joined = 0;
  for (const s of src) { // the copy comes brightest first
    const key = String(s.hr), old = haveByKey.get(key);
    let n = old ? old.n : null, isNew = false;
    if (!n) { const m = match(s); if (m && !taken.has(m)) { n = m; joined++; } }
    if (!n) { n = next++; isNew = true; }
    taken.add(n);
    const fp = await fingerprint(s);
    if (old && old.fp === fp) continue;
    rows.push({ n, key, v: s.v, fp, data: s });
    if (isNew) {
      let name = starName(s);
      if (used.has(name.toLowerCase())) name = `${name} (HR ${s.hr})`;
      used.add(name.toLowerCase());
      fresh.push({ n, name, ra: s.ra, dec: s.dec, data: { name } });
      history.push({ n, version: 1, change: [{ f: 'registered' }] });
    } else if (!old) history.push({ n, version: null, change: [{ f: 'bright', b: 'listed' }] });
  }
  for (const part of pieces(fresh, 200)) {
    await db.prepare(`INSERT INTO objects (n, kind, name, registered, updated, version, status, fp, ra, dec, disputed, data, origin)
      SELECT json_extract(value,'$.n'), 'star', json_extract(value,'$.name'), ?2, ?2, 1, 'listed', 'bsc', json_extract(value,'$.ra'), json_extract(value,'$.dec'), 0, json_extract(value,'$.data'), 'bsc' FROM json_each(?1)`).bind(JSON.stringify(part), day).run();
  }
  for (const part of pieces(rows, 150)) {
    await db.prepare(`INSERT INTO bright (n, key, v, fp, data) SELECT json_extract(value,'$.n'), json_extract(value,'$.key'), json_extract(value,'$.v'), json_extract(value,'$.fp'), json_extract(value,'$.data') FROM json_each(?1) WHERE true
      ON CONFLICT (n) DO UPDATE SET key = excluded.key, v = excluded.v, fp = excluded.fp, data = excluded.data`).bind(JSON.stringify(part)).run();
  }
  // A star numbered from this list whose name changed (a new official name, say) takes the new one.
  for (const r of rows) {
    if (!haveByKey.has(r.key)) continue;
    const name = starName(r.data);
    await db.prepare("UPDATE objects SET name = ?2 WHERE n = ?1 AND origin = 'bsc' AND name <> ?2 AND NOT EXISTS (SELECT 1 FROM objects WHERE kind = 'star' AND name = ?2)").bind(r.n, name).run();
  }
  // A star the Atlas already held gains a line in its history, with its current version.
  const joinedRows = history.filter((h) => h.version == null);
  for (const part of pieces(joinedRows, 90)) {
    await db.prepare(`INSERT INTO history (n, version, date, change) SELECT json_extract(value,'$.n'), (SELECT version FROM objects WHERE n = json_extract(value,'$.n')), ?2, json_extract(value,'$.change') FROM json_each(?1)`).bind(JSON.stringify(part), day).run();
  }
  for (const part of pieces(history.filter((h) => h.version != null), 2000)) await db.prepare("INSERT INTO history (n, version, date, change) SELECT json_extract(value,'$.n'), json_extract(value,'$.version'), ?2, json_extract(value,'$.change') FROM json_each(?1)").bind(JSON.stringify(part), day).run();
  const info = { sources: snapshot.sources, retrieved: snapshot.retrieved, scope: snapshot.scope };
  await db.batch([
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('bright-source', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(stamp, now.toISOString()),
    db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('bright-info', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(JSON.stringify(info), now.toISOString()),
  ]);
  await rebuild(db, now);
  return { stars: src.length, numbers_issued: fresh.length, already_in_the_atlas: joined, changed: rows.length - fresh.length - joined };
}
