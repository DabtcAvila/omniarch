// Catalogue engine: asks NASA for every confirmed planet outside the Solar System,
// gives each new one a permanent Omniarch number, and records every change.
// Rules it enforces: no source → no number published; value out of range → held for review;
// a number is issued once, in order of discovery, and never reused.

export const SOURCE = {
  name: 'NASA Exoplanet Archive — Planetary Systems Composite Data',
  url: 'https://exoplanetarchive.ipac.caltech.edu/',
  calc: 'https://exoplanetarchive.ipac.caltech.edu/docs/pscp_calc.html',
};
const TAP = 'https://exoplanetarchive.ipac.caltech.edu/TAP/sync';
export const FIRST_NUMBER = 1001; // 1–1000 are kept for objects registered by hand
// Stars already registered by hand. Their planets point to that record.
export const CURATED = { 11: { source: 'Proxima Cen', name: 'Proxima Centauri', dist_pc: 1.30197 } };
const CURATED_BY_SOURCE = Object.fromEntries(Object.entries(CURATED).map(([n, c]) => [c.source, Number(n)]));
export const PC_LY = 3.2615638;
// The same star goes by different names in different sources. Compared without spaces, dots or capitals.
export const aliasKey = (s) => String(s).toLowerCase().replace(/[\s.]+/g, '');

// key: [source column, lowest believable value, highest believable value]
const PLANET = {
  period: ['pl_orbper', 0.01, 1e9], // days
  radius: ['pl_rade', 0.1, 100], // Earth = 1
  mass: ['pl_bmasse', 0.001, 30000], // Earth = 1
  orbit: ['pl_orbsmax', 0.0005, 1e5], // Sun–Earth distance = 1
  light: ['pl_insol', 0, 1e7], // Earth = 1
  temp: ['pl_eqt', 1, 10000], // kelvin
};
const STAR = {
  temp: ['st_teff', 300, 2e5], // kelvin
  size: ['st_rad', 0.005, 2000], // Sun = 1
  mass: ['st_mass', 0.001, 300], // Sun = 1
  dist: ['sy_dist', 1, 30000], // parsecs
};
const FIXED = ['pl_name', 'hostname', 'pl_letter', 'discoverymethod', 'disc_year', 'disc_pubdate', 'disc_facility', 'disc_refname', 'pl_controv_flag', 'cb_flag', 'ra', 'dec', 'sy_snum', 'hd_name', 'hip_name', 'tic_id', 'gaia_dr3_id', 'pl_bmassprov', 'sy_plx', 'sy_plxerr1'];
const cols = (set) => Object.values(set).flatMap(([c]) => [c, c + 'err1', c + 'err2', ...(c === 'sy_dist' ? [] : [c + 'lim']), c + '_reflink']);
const COLUMNS = [...FIXED, ...cols(PLANET), ...cols(STAR)].join(',');
// The download is split so no single answer is too large.
const CHUNKS = ['disc_year<2015', 'disc_year>=2015 and disc_year<2017', 'disc_year>=2017 and disc_year<2021', 'disc_year>=2021 and disc_year<2024', 'disc_year>=2024 or disc_year is null'];

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', aacute: 'á', iacute: 'í', oacute: 'ó', uacute: 'ú', yacute: 'ý', ntilde: 'ñ', ccedil: 'ç', auml: 'ä', euml: 'ë', iuml: 'ï', ouml: 'ö', uuml: 'ü', agrave: 'à', egrave: 'è', igrave: 'ì', ograve: 'ò', ugrave: 'ù', acirc: 'â', ecirc: 'ê', icirc: 'î', ocirc: 'ô', ucirc: 'û', atilde: 'ã', otilde: 'õ', aring: 'å', oslash: 'ø', aelig: 'æ', szlig: 'ß', scaron: 'š', zcaron: 'ž', ccaron: 'č', lstrok: 'ł' };
const decode = (s) => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(/x/i.test(e[1]) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  if (ENT[e]) return ENT[e];
  const low = ENT[e.toLowerCase()];
  return low ? low.toUpperCase() : m;
});

// "<a refstr=X href=URL target=ref>Name</a>" → { name, url }, or { calc: true } for NASA's own calculations.
function reference(html) {
  if (!html) return null;
  if (/CALCULATED_VALUE/i.test(html)) return { calc: true };
  const m = /href=["']?([^\s"'>]+)[^>]*>(.*?)<\/a>/i.exec(html);
  if (!m) return null;
  const url = m[1].startsWith('/') ? 'https://exoplanetarchive.ipac.caltech.edu' + m[1] : m[1];
  return /^https?:\/\//.test(url) ? { name: decode(m[2]).replace(/<[^>]+>/g, '').trim(), url } : null;
}

function reader(raw, name, held) {
  const refs = [];
  const refIndex = (r) => {
    let i = refs.findIndex((x) => x.url === r.url);
    if (i < 0) i = refs.push(r) - 1;
    return i;
  };
  const value = (key, [col, lo, hi]) => {
    const v = raw[col];
    if (v == null) return null;
    const r = reference(raw[col + '_reflink']);
    if (!r) { held.push([name, key, 'no source', String(v)]); return null; }
    if (!(v > lo && v < hi)) { held.push([name, key, 'out of range', String(v)]); return null; }
    const out = { v };
    if (raw[col + 'err1'] != null) out.p = raw[col + 'err1'];
    if (raw[col + 'err2'] != null) out.m = Math.abs(raw[col + 'err2']);
    if (raw[col + 'lim']) out.lim = raw[col + 'lim']; // 1: at most; -1: at least
    if (r.calc) out.calc = 1; else out.r = refIndex(r);
    return out;
  };
  return { refs, refIndex, value };
}

function planetOf(raw, held) {
  const name = (raw.pl_name || '').trim(), host = (raw.hostname || '').trim();
  if (!name || !host) { held.push([name || '(no name)', 'record', 'no name or no star', '']); return null; }
  const year = raw.disc_year, thisYear = new Date().getUTCFullYear();
  if (!(year >= 1988 && year <= thisYear)) { held.push([name, 'record', 'discovery year out of range', String(year)]); return null; }
  const { refs, refIndex, value } = reader(raw, name, held);
  const v = {};
  for (const [key, def] of Object.entries(PLANET)) { const x = value(key, def); if (x) v[key] = x; }
  const disc = reference(raw.disc_refname);
  const rec = {
    name, host, letter: raw.pl_letter || null, method: raw.discoverymethod || null, year,
    pubdate: /^\d{4}-\d{2}$/.test(raw.disc_pubdate || '') ? raw.disc_pubdate : `${year}-00`,
    facility: raw.disc_facility || null,
    v, refs,
  };
  if (disc && !disc.calc) rec.disc = refIndex(disc);
  if (v.mass && !v.mass.calc) rec.massKind = /sin/i.test(raw.pl_bmassprov || '') ? 'least' : 'mass';
  if (raw.pl_controv_flag) rec.disputed = 1;
  if (raw.cb_flag) rec.twoStars = 1;
  return { rec, ra: raw.ra ?? null, dec: raw.dec ?? null };
}

function starOf(raw, held) {
  const name = raw.hostname.trim();
  const { refs, value } = reader(raw, name, held);
  const v = {};
  for (const [key, def] of Object.entries(STAR)) { const x = value(key, def); if (x) v[key] = x; }
  // The source gives a distance and, apart, the parallax it should come from (distance = 1000 / parallax).
  // When the parallax is precise and the two disagree by more than a fifth, the distance is not published.
  const plx = raw.sy_plx, plxErr = raw.sy_plxerr1;
  if (v.dist && plx > 0 && plxErr > 0 && plx / plxErr > 20 && Math.abs(v.dist.v - 1000 / plx) / (1000 / plx) > 0.2) {
    held.push([name, 'dist', 'contradicts the parallax in the same source', String(v.dist.v)]);
    delete v.dist;
  }
  const rec = { name, v, refs };
  if (raw.sy_snum > 1) rec.stars = raw.sy_snum;
  const ids = [raw.hd_name, raw.hip_name, raw.tic_id, raw.gaia_dr3_id].filter(Boolean).map((s) => s.trim());
  if (ids.length) rec.ids = ids;
  return { rec, ra: raw.ra ?? null, dec: raw.dec ?? null, letter: raw.pl_letter || 'z' };
}

export async function fingerprint(rec) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(rec)));
  return [...new Uint8Array(buf).slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function ask(query, fetcher) {
  const res = await fetcher(`${TAP}?format=json&query=${encodeURIComponent(query)}`, { headers: { 'user-agent': 'omniarch-catalogue/1.0' } });
  if (!res.ok) throw new Error(`source answered ${res.status}`);
  const text = await res.text();
  if (text.trimStart()[0] !== '[') throw new Error('source answered with an error: ' + text.slice(0, 200).replace(/\s+/g, ' '));
  return JSON.parse(text);
}

// What changed between two versions of a record.
function diff(a, b) {
  const out = [];
  for (const f of ['name', 'host', 'method', 'year', 'pubdate', 'facility', 'type', 'stars', 'disputed', 'twoStars', 'massKind']) {
    if ((a[f] ?? null) !== (b[f] ?? null)) out.push({ f, a: a[f] ?? null, b: b[f] ?? null });
  }
  for (const k of new Set([...Object.keys(a.v || {}), ...Object.keys(b.v || {})])) {
    const x = a.v?.[k], y = b.v?.[k];
    const src = (rec, val) => (val ? (val.calc ? 'calc' : rec.refs[val.r]?.url) : null);
    if (JSON.stringify(x ? { ...x, r: src(a, x) } : null) === JSON.stringify(y ? { ...y, r: src(b, y) } : null)) continue;
    out.push(x?.v === y?.v ? { f: k, note: 'margin or source' } : { f: k, a: x?.v ?? null, b: y?.v ?? null });
  }
  return out.length ? out : [{ f: 'source', note: 'references' }];
}

const columns = (kind, r) => (kind === 'planet'
  ? { disc_pubdate: r.rec.pubdate, disc_year: r.rec.year, method: r.rec.method, radius: r.rec.v.radius?.v ?? null, radius_calc: r.rec.v.radius?.calc ?? 0, mass: r.rec.v.mass?.v ?? null, mass_calc: r.rec.v.mass?.calc ?? 0, period: r.rec.v.period?.v ?? null, light: r.rec.v.light?.v ?? null, light_calc: r.rec.v.light?.calc ?? 0, temp: r.rec.v.temp?.v ?? null, disputed: r.rec.disputed ?? 0, dist_pc: null }
  : { disc_pubdate: null, disc_year: null, method: null, radius: null, radius_calc: 0, mass: null, mass_calc: 0, period: null, light: null, light_calc: 0, temp: null, disputed: 0, dist_pc: r.rec.v.dist?.v ?? null });

const near = (a, b) => a.ra != null && b.ra != null && Math.abs(a.ra - b.ra) < 0.02 && Math.abs(a.dec - b.dec) < 0.02;
export const pieces = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

const INSERT = `INSERT INTO objects (n, kind, name, host_n, registered, updated, version, status, fp, ra, dec, dist_pc, disc_pubdate, disc_year, method, radius, radius_calc, mass, mass_calc, period, light, light_calc, temp, disputed, data)
SELECT json_extract(value,'$.n'), json_extract(value,'$.kind'), json_extract(value,'$.name'), json_extract(value,'$.host_n'), json_extract(value,'$.day'), json_extract(value,'$.day'), 1, 'listed', json_extract(value,'$.fp'), json_extract(value,'$.ra'), json_extract(value,'$.dec'), json_extract(value,'$.dist_pc'), json_extract(value,'$.disc_pubdate'), json_extract(value,'$.disc_year'), json_extract(value,'$.method'), json_extract(value,'$.radius'), json_extract(value,'$.radius_calc'), json_extract(value,'$.mass'), json_extract(value,'$.mass_calc'), json_extract(value,'$.period'), json_extract(value,'$.light'), json_extract(value,'$.light_calc'), json_extract(value,'$.temp'), json_extract(value,'$.disputed'), json_extract(value,'$.data') FROM json_each(?1)`;
const UPDATE = `UPDATE objects SET name = json_extract(j.value,'$.name'), host_n = json_extract(j.value,'$.host_n'), updated = json_extract(j.value,'$.day'), version = json_extract(j.value,'$.version'), status = 'listed', origin = 'exo', fp = json_extract(j.value,'$.fp'), ra = json_extract(j.value,'$.ra'), dec = json_extract(j.value,'$.dec'), dist_pc = json_extract(j.value,'$.dist_pc'), disc_pubdate = json_extract(j.value,'$.disc_pubdate'), disc_year = json_extract(j.value,'$.disc_year'), method = json_extract(j.value,'$.method'), radius = json_extract(j.value,'$.radius'), radius_calc = json_extract(j.value,'$.radius_calc'), mass = json_extract(j.value,'$.mass'), mass_calc = json_extract(j.value,'$.mass_calc'), period = json_extract(j.value,'$.period'), light = json_extract(j.value,'$.light'), light_calc = json_extract(j.value,'$.light_calc'), temp = json_extract(j.value,'$.temp'), disputed = json_extract(j.value,'$.disputed'), data = json_extract(j.value,'$.data')
FROM json_each(?1) AS j WHERE objects.n = json_extract(j.value,'$.n')`;
const HISTORY = `INSERT INTO history (n, version, date, change) SELECT json_extract(value,'$.n'), json_extract(value,'$.version'), json_extract(value,'$.day'), json_extract(value,'$.change') FROM json_each(?1)`;
export const REVIEW = `INSERT OR IGNORE INTO review (date, name, field, reason, value) SELECT ?2, json_extract(value,'$[0]'), json_extract(value,'$[1]'), json_extract(value,'$[2]'), json_extract(value,'$[3]') FROM json_each(?1)`;

export async function sync(db, { fetcher = fetch, now = new Date() } = {}) {
  const day = now.toISOString().slice(0, 10);
  const busy = await db.prepare("SELECT id FROM runs WHERE finished IS NULL AND started > ?").bind(new Date(now - 15 * 60000).toISOString()).first();
  if (busy) return { skipped: 'another run is in progress' };
  const run = await db.prepare('INSERT INTO runs (started) VALUES (?) RETURNING id').bind(now.toISOString()).first();
  const done = (ok, s) => db.prepare('UPDATE runs SET finished = ?, ok = ?, source_rows = ?, added = ?, changed = ?, unlisted = ?, held = ?, note = ? WHERE id = ?')
    .bind(new Date().toISOString(), ok ? 1 : 0, s.source_rows ?? null, s.added ?? null, s.changed ?? null, s.unlisted ?? null, s.held ?? null, s.note ?? null, run.id).run();
  try {
    // 1. Ask the source.
    const [{ n: expected }] = await ask('select count(*) as n from pscomppars', fetcher);
    const held = [], planets = new Map(), stars = new Map();
    let rows = 0;
    for (const where of CHUNKS) {
      for (const raw of await ask(`select ${COLUMNS} from pscomppars where ${where}`, fetcher)) {
        rows++;
        const p = planetOf(raw, held);
        if (!p) continue;
        planets.set(p.rec.name, p);
        const quiet = [], s = starOf(raw, quiet), prev = stars.get(s.rec.name);
        if (!prev || s.letter < prev.letter) { stars.set(s.rec.name, s); s.held = quiet; }
      }
    }
    for (const s of stars.values()) held.push(...s.held);
    if (rows !== Number(expected)) throw new Error(`source gave ${rows} rows but counts ${expected}`);

    // 2. What we already have.
    const have = (await db.prepare('SELECT n, kind, name, fp, status, version, host_n, ra, dec, period, origin FROM objects').all()).results;
    const haveP = new Map(), haveS = new Map(), byN = new Map();
    for (const h of have) { if (h.kind === 'planet') haveP.set(h.name, h); else if (h.kind === 'star') haveS.set(h.name, h); byN.set(h.n, h); }
    // Nearby stars are also objects. NASA does not list the ones without planets: they are not "gone".
    // If NASA starts listing one (a planet was found), it keeps its number.
    const nearby = (await db.prepare('SELECT n, data FROM neighbours').all()).results;
    const isNearby = new Set(nearby.map((r) => r.n)), nearOnly = new Map();
    for (const r of nearby) {
      const h = byN.get(r.n);
      if (!h || h.origin !== 'near') continue;
      const d = JSON.parse(r.data);
      for (const a of [d.key, d.name, ...(d.also || [])]) if (!nearOnly.has(aliasKey(a))) nearOnly.set(aliasKey(a), h);
    }
    const listed = have.filter((h) => h.kind === 'planet' && h.status === 'listed').length;
    if (listed && planets.size < listed * 0.9) throw new Error(`source lists ${planets.size} planets, we hold ${listed}: refusing to act on a partial answer`);

    // 3. Decide. New records get the next number, oldest discovery first.
    let next = have.reduce((max, h) => Math.max(max, h.n), FIRST_NUMBER - 1) + 1;
    const fresh = [], changed = [], renamed = [];
    const orphanP = have.filter((h) => h.kind === 'planet' && !planets.has(h.name));
    // Only NASA's own stars can leave NASA's list. Stars from the other lists (nearby, naked-eye) are not NASA's to remove.
    const orphanS = have.filter((h) => h.kind === 'star' && h.origin === 'exo' && !stars.has(h.name));
    const adopted = new Set();
    const starNumber = new Map();
    const entry = async (kind, r, n, host_n, extra) => ({ n, kind, name: r.rec.name, host_n, day, fp: await fingerprint(r.rec), ra: r.ra, dec: r.dec, ...columns(kind, r), data: r.rec, ...extra });

    const ordered = [...planets.values()].sort((a, b) => a.rec.pubdate.localeCompare(b.rec.pubdate) || a.rec.name.localeCompare(b.rec.name));
    for (const p of ordered) {
      const hostName = p.rec.host;
      let hostN = CURATED_BY_SOURCE[hostName] ?? starNumber.get(hostName);
      if (hostN == null) {
        const s = stars.get(hostName);
        let old = haveS.get(hostName);
        if (!old) { // a nearby star we already hold, under another of its names? Exact name and Gaia number first.
          const ids = s.rec.ids || [];
          for (const a of [s.rec.name, ...ids.filter((x) => x.startsWith('Gaia')), ...ids.filter((x) => !x.startsWith('Gaia'))]) {
            const h = nearOnly.get(aliasKey(a));
            if (h && !adopted.has(h.n) && !stars.has(h.name)) { old = h; adopted.add(h.n); renamed.push(h.n); break; }
          }
        }
        if (!old) { // same star under a new name?
          const i = orphanS.findIndex((o) => near(o, s));
          if (i >= 0) { old = orphanS.splice(i, 1)[0]; renamed.push(old.n); }
        }
        if (old) {
          hostN = old.n;
          const e = await entry('star', s, old.n, null, { version: old.version + 1 });
          if (e.fp !== old.fp || old.status !== 'listed' || old.name !== s.rec.name) changed.push({ e, old });
        } else {
          hostN = next++;
          fresh.push(await entry('star', s, hostN, null));
        }
        starNumber.set(hostName, hostN);
      }
      let old = haveP.get(p.rec.name);
      if (!old) { // same planet under a new name?
        const i = orphanP.findIndex((o) => near(o, p) && (o.period && p.rec.v.period ? Math.abs(o.period - p.rec.v.period.v) / o.period < 0.02 : o.name.split(' ').pop() === p.rec.name.split(' ').pop()));
        if (i >= 0) { old = orphanP.splice(i, 1)[0]; renamed.push(old.n); }
      }
      if (old) {
        const e = await entry('planet', p, old.n, hostN, { version: old.version + 1 });
        if (e.fp !== old.fp || old.status !== 'listed' || old.host_n !== hostN || old.name !== p.rec.name) changed.push({ e, old });
      } else fresh.push(await entry('planet', p, next++, hostN));
    }
    const gone = [...orphanP, ...orphanS].filter((o) => o.status === 'listed' && !isNearby.has(o.n));

    // 4. Write. History first needs the old records of what changed.
    const before = new Map();
    for (const part of pieces(changed.map((c) => c.old.n), 90)) {
      const r = await db.prepare(`SELECT n, data FROM objects WHERE n IN (${part.map(() => '?').join(',')})`).bind(...part).all();
      for (const x of r.results) before.set(x.n, JSON.parse(x.data));
    }
    const history = [
      ...fresh.map((e) => ({ n: e.n, version: 1, day, change: [{ f: 'registered' }] })),
      ...changed.map(({ e, old }) => {
        const change = diff(before.get(old.n), e.data);
        if (old.status !== 'listed') change.unshift({ f: 'status', a: 'unlisted', b: 'listed' });
        return { n: e.n, version: e.version, day, change };
      }),
      ...gone.map((o) => ({ n: o.n, version: o.version + 1, day, change: [{ f: 'status', a: 'listed', b: 'unlisted' }] })),
    ];
    for (const part of pieces(fresh, 300)) await db.prepare(INSERT).bind(JSON.stringify(part)).run();
    for (const part of pieces(changed.map((c) => c.e), 300)) await db.prepare(UPDATE).bind(JSON.stringify(part)).run();
    for (const part of pieces(gone, 90)) await db.prepare(`UPDATE objects SET status = 'unlisted', version = version + 1, updated = ? WHERE n IN (${part.map(() => '?').join(',')})`).bind(day, ...part.map((o) => o.n)).run();
    for (const part of pieces(history, 2000)) await db.prepare(HISTORY).bind(JSON.stringify(part)).run();
    for (const part of pieces(held, 2000)) await db.prepare(REVIEW).bind(JSON.stringify(part), day).run();

    const summary = { source_rows: rows, added: fresh.length, changed: changed.length, unlisted: gone.length, held: held.length, note: renamed.length ? `renamed: ${renamed.join(',')}` : null };
    await rebuild(db, now);
    await done(true, summary);
    return summary;
  } catch (err) {
    await done(false, { note: String(err.message || err).slice(0, 500) });
    throw err;
  }
}

import { searchRows } from './search.mjs';
import { groupOf, suns } from './galaxies.mjs';
import { BH_HAND } from './blackholes.mjs';
import { MOON_GM } from './moons.mjs';
import { asteroidName } from './asteroids.mjs';
import { starName, lightYears } from './bright.mjs';
import { nextReturn } from './comets.mjs';
import { messierKind, distanceDigits } from './messier.mjs';

// Ready-made answers for the explorer and the counters. One row to read instead of thousands.
// A record whose source data changed: one more version, and a history line naming what changed ("distance, size").
// Objects registered by hand (not in the objects table) keep their own history and are skipped.
export function changedKeys(a, b) {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  return [...keys].filter((k) => JSON.stringify((a || {})[k] ?? null) !== JSON.stringify((b || {})[k] ?? null)).sort();
}
export async function recordChanges(db, changes, day, tag) {
  if (!changes.length) return 0;
  const versions = new Map();
  for (const part of pieces(changes, 90)) for (const r of (await db.prepare(`SELECT n, version FROM objects WHERE n IN (${part.map(() => '?').join(',')})`).bind(...part.map((c) => c.n)).all()).results) versions.set(r.n, r.version);
  const lines = changes.filter((c) => versions.has(c.n)).map((c) => ({ n: c.n, version: versions.get(c.n) + 1, change: [{ f: tag, k: c.keys }] }));
  for (const part of pieces(lines, 2000)) await db.prepare("INSERT INTO history (n, version, date, change) SELECT json_extract(value,'$.n'), json_extract(value,'$.version'), ?2, json_extract(value,'$.change') FROM json_each(?1)").bind(JSON.stringify(part), day).run();
  for (const part of pieces(lines, 90)) await db.prepare(`UPDATE objects SET version = version + 1, updated = ? WHERE n IN (${part.map(() => '?').join(',')})`).bind(day, ...part.map((c) => c.n)).run();
  return lines.length;
}

export async function rebuild(db, now = new Date()) {
  const r = await db.prepare(`SELECT p.n, p.name, p.host_n, s.name AS host, s.dist_pc, p.radius, p.radius_calc, p.mass, p.mass_calc, p.period, p.light, p.light_calc, p.temp, p.disc_pubdate, p.method, p.disputed
    FROM objects p LEFT JOIN objects s ON s.n = p.host_n WHERE p.kind = 'planet' AND p.status = 'listed' ORDER BY p.n`).all();
  const methods = [];
  const round = (v, d) => (v == null ? null : Number(v.toPrecision(d)));
  // Nearby stars: one file for the map and the list. Rebuilt here because it counts each star's planets.
  const near = await db.prepare(`SELECT nb.n, nb.sys, nb.dist_ly, nb.data, o.name,
    (SELECT count(*) FROM objects p WHERE p.host_n = nb.n AND +p.kind = 'planet' AND p.status = 'listed') AS planets
    FROM neighbours nb LEFT JOIN objects o ON o.n = nb.n ORDER BY nb.dist_ly, nb.n`).all();
  const nearLy = new Map(near.results.map((x) => [x.n, x.dist_ly]));
  const rows = r.results.map((p) => {
    let m = methods.indexOf(p.method);
    if (m < 0) m = methods.push(p.method) - 1;
    const cur = CURATED[p.host_n];
    const dist = cur ? cur.dist_pc : p.dist_pc;
    return [p.n, p.name, p.host_n, cur ? cur.name : p.host, dist != null ? round(dist * PC_LY, 4) : nearLy.has(p.host_n) ? round(nearLy.get(p.host_n), 4) : null, round(p.radius, 4), p.radius_calc, round(p.mass, 4), p.mass_calc, round(p.period, 5), round(p.light, 4), p.light_calc, p.temp == null ? null : Math.round(p.temp - 273.15), p.disc_pubdate, m, p.disputed];
  });
  const counts = await db.prepare(`SELECT (SELECT count(*) FROM objects WHERE kind='planet' AND status='listed') AS planets, (SELECT count(DISTINCT host_n) FROM objects WHERE kind='planet' AND status='listed') AS stars,
    (SELECT count(*) FROM objects WHERE status='unlisted') AS unlisted, (SELECT count(*) FROM review) AS held, (SELECT max(n) FROM objects) AS last_number, (SELECT max(date) FROM history) AS last_change`).first();
  const stamp = now.toISOString();
  const index = { source: SOURCE, checked: stamp, distance_note: 'From NASA. Where NASA gives none, or its value was held back, from the list of nearby stars.', fields: ['number', 'name', 'star_number', 'star', 'distance_ly', 'size_earth', 'size_is_estimate', 'mass_earth', 'mass_is_estimate', 'year_days', 'light_earth', 'light_is_estimate', 'temperature_c', 'found', 'method', 'disputed'], methods, rows };
  const info = await db.prepare("SELECT body FROM blobs WHERE key = 'neighbours-info'").first();
  const kinds = [], order = new Map();
  const nearRows = near.results.map((r) => {
    const d = JSON.parse(r.data);
    let k = kinds.indexOf(d.type);
    if (k < 0) k = kinds.push(d.type) - 1;
    if (!order.has(r.sys)) order.set(r.sys, order.size + 1); // systems numbered by distance
    const name = CURATED[r.n] ? CURATED[r.n].name : r.name || d.name;
    const other = [d.name, d.key].find((x) => x !== name) || null;
    return [r.n, name, other, order.get(r.sys), d.system, k, d.sp ? d.sp.v : null, round(r.dist_ly, 4), d.pos[0], d.pos[1], d.pos[2], r.planets, d.proper ? 1 : 0];
  });
  const neighbours = { ...(info ? JSON.parse(info.body) : {}), built: stamp, fields: ['number', 'name', 'other_name', 'system_rank', 'system', 'kind', 'spectral_class', 'distance_ly', 'x_ly', 'y_ly', 'z_ly', 'planets', 'has_proper_name'], frame: 'x: toward the centre of the galaxy. y: the way the Sun travels around it. z: up from the plane of the galaxy. The Sun is at 0, 0, 0.', kinds, rows: nearRows };
  const stats = { ...counts, checked: stamp, source: SOURCE, neighbours: nearRows.length, systems: order.size, neighbours_with_planets: nearRows.filter((r) => r[11] > 0).length };
  // Nearby galaxies: one file for the map and the list.
  const gal = (await db.prepare('SELECT n, dist_ly, data FROM galaxies ORDER BY dist_ly, n').all()).results.map((g) => ({ ...g, d: JSON.parse(g.data) }));
  const ginfo = await db.prepare("SELECT body FROM blobs WHERE key = 'galaxies-info'").first();
  const hostOf = new Map(gal.map((g) => [g.d.key, g.d.host])), byKey = new Map(gal.map((g) => [g.d.key, g]));
  const galRows = gal.map(({ n, dist_ly, d }) => {
    const h = d.host ? byKey.get(d.host) : null;
    return [n, d.name, groupOf(d.key, hostOf), d.kind === 'galaxy' ? 1 : 0, h ? h.n : null, h ? h.d.name : d.host_name, round(dist_ly, 4), d.pos[0], d.pos[1], d.pos[2], d.mv ? round(suns(d.mv.v), 2) : null, d.rh ? round(2 * d.rh.v * PC_LY, 2) : null, d.vel ? d.vel.v : null];
  });
  const galaxies = { ...(ginfo ? JSON.parse(ginfo.body) : {}), built: stamp, fields: ['number', 'name', 'group', 'large', 'host_number', 'host_name', 'distance_ly', 'x_ly', 'y_ly', 'z_ly', 'brightness_suns', 'size_ly', 'speed_km_s'],
    groups: { mw: 'The Milky Way and the galaxies bound to it', m31: 'Andromeda and the galaxies bound to it', other: 'Bound to neither: on their own or in other small groups' },
    notes: { brightness_suns: 'Visible light, from the absolute magnitude (the Sun: 4.83). Omniarch\'s calculation.', size_ly: 'Across the part that gives half of its light.', speed_km_s: 'Along the line of sight, relative to the Sun. Positive: moving away.' },
    frame: 'x: toward the centre of the Milky Way. y: the way the Sun travels around it. z: up from its plane. The Sun is at 0, 0, 0.', rows: galRows };
  stats.galaxies = galRows.length;
  stats.galaxies_mw = galRows.filter((r) => r[2] === 'mw').length;
  stats.galaxies_m31 = galRows.filter((r) => r[2] === 'm31').length;
  // Black holes with measured masses: one file for the scale and the list, heaviest first.
  const bhs = (await db.prepare('SELECT n, dist_ly, mass, data FROM black_holes ORDER BY mass DESC, n').all()).results.map((b) => ({ ...b, d: JSON.parse(b.data) }));
  const binfo = await db.prepare("SELECT body FROM blobs WHERE key = 'black-holes-info'").first();
  const is = (x) => (x.lim === -1 ? 'at least' : x.lim === 1 ? 'at most' : x.v == null ? 'range' : x.approx ? 'about' : 'value');
  const bhRows = bhs.map(({ n, dist_ly, mass, d }) => {
    const m = d.mass, k = is(m);
    const low = k === 'range' ? m.lo : k === 'value' && m.m != null ? m.v - m.m : null;
    const high = k === 'range' ? m.hi : k === 'value' && m.p != null ? m.v + m.p : null;
    return [n, BH_HAND[d.key] ? BH_HAND[d.key].name : d.name, d.family, d.own ? 1 : 0, d.host || null, d.inside || null, round(mass, 4), low == null ? null : round(low, 3), high == null ? null : round(high, 3), k, round(dist_ly, 4), d.dist.unit === 'z' ? 'about' : is(d.dist), d.method];
  });
  const blackHoles = { ...(binfo ? JSON.parse(binfo.body) : {}), built: stamp, fields: ['number', 'name', 'family', 'has_own_name', 'galaxy', 'inside_number', 'mass_suns', 'mass_low', 'mass_high', 'mass_is', 'distance_ly', 'distance_is', 'method'],
    families: { centre: 'At the centre of a galaxy', star: 'Born from a star', merger: 'Born from a collision of two black holes' },
    notes: { distance_ly: 'For one born from a collision: the years its wave travelled, Omniarch\'s calculation from the published redshift (Planck 2018).', mass_suns: 'The published value; for a range, its middle on a scale of tens.', mass_low: 'Lower end of the margin or range.', galaxy: 'For one at the centre of a galaxy: that galaxy.', inside_number: 'The galaxy that holds it, when Omniarch lists that galaxy.' },
    rows: bhRows };
  stats.black_holes = bhRows.length;
  stats.black_holes_centre = bhRows.filter((r) => r[2] === 'centre').length;
  stats.black_holes_star = bhRows.filter((r) => r[2] === 'star').length;
  stats.black_holes_merger = bhRows.filter((r) => r[2] === 'merger').length;
  stats.spacecraft = (await db.prepare("SELECT count(*) AS c FROM objects WHERE kind = 'spacecraft' AND status = 'listed'").first()).c;
  // Moons: one file for the list and the pictures, planet by planet, nearest first.
  const moonRows = (await db.prepare('SELECT n, data FROM moons ORDER BY planet, a_km').all()).results.map(({ n, data }) => {
    const m = JSON.parse(data), b = m.body || {};
    return [n, m.name, m.planet, m.orbit.a_km, m.orbit.period_days, m.orbit.i_deg, m.orbit.e, b.radius_km ? b.radius_km.v : null, b.gm ? round(b.gm.v / MOON_GM, 4) : null];
  });
  const minfo = await db.prepare("SELECT body FROM blobs WHERE key = 'moons-info'").first();
  const moonsBlob = { ...(minfo ? JSON.parse(minfo.body) : {}), built: stamp, fields: ['number', 'name', 'planet', 'distance_km', 'period_days', 'tilt_deg', 'eccentricity', 'radius_km', 'mass_moons'],
    notes: { distance_km: 'Mean distance from its planet.', tilt_deg: 'Over 90: it goes around the other way.', mass_moons: 'Times the Moon\'s mass: Omniarch\'s calculation from the published GM values.' }, rows: moonRows };
  stats.moons = moonRows.length;
  // Asteroids that could be dangerous: one file for the list and the picture of their passes.
  const astRows = (await db.prepare('SELECT n, data FROM asteroids ORDER BY n').all()).results.map(({ n, data }) => {
    const a = JSON.parse(data), p = a.passes ? a.passes[0] : null;
    return [n, asteroidName(a), a.diameter_km, a.h, a.moid_au, p ? p.at : null, p ? round(p.au, 4) : null, a.passes ? a.passes.length : 0, a.sentry ? a.sentry.chance : null, a.name ? 1 : 0];
  });
  const ainfo = await db.prepare("SELECT body FROM blobs WHERE key = 'asteroids-info'").first();
  const astPasses = (await db.prepare('SELECT n, data FROM asteroids WHERE next_at IS NOT NULL').all()).results.flatMap(({ n, data }) => (JSON.parse(data).passes || []).map((p) => [n, p.at.slice(0, 10), round(p.au, 5)])).sort((x, y) => x[1].localeCompare(y[1]));
  const asteroidsBlob = { ...(ainfo ? JSON.parse(ainfo.body) : {}), built: stamp, passes_fields: ['number', 'date', 'distance_au'], passes: astPasses, fields: ['number', 'name', 'diameter_km', 'h', 'moid_au', 'next_pass', 'next_pass_au', 'passes_in_100_years', 'impact_chance', 'has_proper_name'],
    notes: { diameter_km: 'Measured; null when only its brightness (h) is known.', moid_au: 'Closest distance between its orbit and Earth\'s.', next_pass: 'Next pass within 0.05 au of Earth in the next 100 years.', impact_chance: 'From NASA\'s Sentry list, when it is on it.' }, rows: astRows };
  stats.asteroids = astRows.length;
  // Stars seen with the naked eye: one file for the sky map and the list, brightest first.
  const brightRows = (await db.prepare('SELECT b.n, b.data, o.name FROM bright b LEFT JOIN objects o ON o.n = b.n ORDER BY b.v').all()).results.map(({ n, data }) => {
    const s = JSON.parse(data), ly = lightYears(s.plx);
    return [n, starName(s), s.con, s.v, s.bv, ly == null ? null : round(ly, 4), s.sp, s.iau ? 1 : 0, s.ra, s.dec];
  });
  const binfo2 = await db.prepare("SELECT body FROM blobs WHERE key = 'bright-info'").first();
  const brightBlob = { ...(binfo2 ? JSON.parse(binfo2.body) : {}), built: stamp, fields: ['number', 'name', 'constellation', 'magnitude', 'b_v', 'distance_ly', 'spectral_type', 'iau_name', 'ra_deg', 'dec_deg'],
    notes: { magnitude: 'Apparent brightness: the smaller, the brighter.', distance_ly: 'From the Hipparcos parallax; null when it is not good enough (under five times its margin).', b_v: 'Colour index: the higher, the redder.' }, rows: brightRows };
  stats.bright = brightRows.length;
  // Comets: one file for the list and the scale of how often they come back.
  const cometRows = (await db.prepare('SELECT n, data FROM comets ORDER BY n').all()).results.map(({ n, data }) => {
    const c = JSON.parse(data);
    return [n, c.full, c.period_years, c.q_au, c.diameter_km, c.perihelion ? c.perihelion.slice(0, 10) : null, nextReturn(c, now.getTime()), c.gone ? 1 : 0, c.i_deg];
  });
  const cinfo = await db.prepare("SELECT body FROM blobs WHERE key = 'comets-info'").first();
  const cometsBlob = { ...(cinfo ? JSON.parse(cinfo.body) : {}), built: stamp, fields: ['number', 'name', 'period_years', 'perihelion_au', 'diameter_km', 'last_perihelion', 'next_return_year', 'gone', 'tilt_deg'],
    notes: { perihelion_au: 'Closest distance to the Sun, in au (Earth–Sun distance).', next_return_year: 'Omniarch\'s estimate from the last pass and the period, as if no planet pulled it.', gone: 'Lost or broken up.' }, rows: cometRows };
  stats.comets = cometRows.length;
  // The NGC and IC catalogues: one file for the sky map and the list.
  const ngcKind = { galaxy: 'g', cluster: 'c', nebula: 'n' };
  const ngcRows = (await db.prepare('SELECT n, data FROM ngc').all()).results.map(({ n, data }) => {
    const d = JSON.parse(data), mag = d.v ?? d.b;
    return [n, d.name, ngcKind[d.kind] || 'g', d.type, d.con, mag != null ? Math.round(mag * 10) / 10 : null, d.size && d.size[0] != null ? Math.round(d.size[0] * 10) / 10 : null, Math.round(d.ra * 1000) / 1000, Math.round(d.dec * 1000) / 1000, d.m || null, d.common && d.common[0] ? d.common[0] : null, d.cf4 ? Number((10 ** ((d.cf4.dm + 5) / 5) * 3.2615638 / 1e6).toPrecision(3)) : null];
  }).sort((a, b) => (a[1].startsWith('NGC') === b[1].startsWith('NGC') ? Number(/\d+/.exec(a[1])[0]) - Number(/\d+/.exec(b[1])[0]) || a[1].localeCompare(b[1]) : a[1].startsWith('NGC') ? -1 : 1));
  const ngcInfo = await db.prepare("SELECT body FROM blobs WHERE key = 'ngc-info'").first();
  const ngcBlob = { ...(ngcInfo ? JSON.parse(ngcInfo.body) : {}), built: stamp, licence: 'CC BY-SA 4.0, as OpenNGC', fields: ['number', 'name', 'kind', 'openngc_type', 'constellation', 'magnitude', 'size_arcmin', 'ra_deg', 'dec_deg', 'messier', 'common_name', 'distance_million_ly'], rows: ngcRows };
  stats.ngc = ngcRows.length;
  // The dwarf planets: their numbers, for the list's links.
  const dwarfRows = (await db.prepare('SELECT n, key FROM dwarfs ORDER BY CAST(key AS INTEGER)').all()).results.map(({ n, key }) => [n, Number(key)]);
  const dwarfsBlob = { built: stamp, fields: ['number', 'minor_planet_number'], rows: dwarfRows };
  stats.dwarfs = dwarfRows.length;
  // The Messier catalogue: one file for the sky map and the list.
  const messierRows = (await db.prepare('SELECT n, data FROM messier').all()).results.map(({ n, data }) => {
    const o = JSON.parse(data), k = messierKind(o);
    return [n, o.messier, k.kind, o.otype, o.con, o.v, o.size_arcmin ? o.size_arcmin[0] : null, o.distance ? round(o.distance.pc * 3.2615638, distanceDigits(o.distance)) : null, o.ra, o.dec];
  }).sort((a, b) => a[1] - b[1]);
  const minfo2 = await db.prepare("SELECT body FROM blobs WHERE key = 'messier-info'").first();
  const messierBlob = { ...(minfo2 ? JSON.parse(minfo2.body) : {}), built: stamp, fields: ['number', 'messier', 'kind', 'simbad_kind', 'constellation', 'magnitude_v', 'size_arcmin', 'distance_ly', 'ra_deg', 'dec_deg'], rows: messierRows };
  stats.messier = messierRows.length;
  // Every name of every object, for the search.
  // The search rows, in parts: a stored value can hold at most 2 MB. 'search' carries the first part and the count.
  const allRows = await searchRows(db, near.results), parts = [];
  for (let i = 0, cur = [], size = 0; i <= allRows.length; i++) {
    const r = allRows[i], len = r ? JSON.stringify(r).length + 1 : 0;
    if (!r || size + len > 1.5e6) { parts.push(cur); cur = []; size = 0; if (!r) break; }
    cur.push(r); size += len;
  }
  const search = { built: stamp, fields: ['number', 'kind', 'name', 'other_names'], parts: parts.length, rows: parts[0] };
  const put = (key, body) => db.prepare('INSERT INTO blobs (key, body, updated) VALUES (?1, ?2, ?3) ON CONFLICT (key) DO UPDATE SET body = ?2, updated = ?3').bind(key, JSON.stringify(body), stamp);
  await db.batch([put('index', index), put('stats', stats), put('neighbours', neighbours), put('search', search), ...parts.slice(1).map((rows, i) => put(`search-${i + 2}`, { built: stamp, rows })), put('galaxies', galaxies), put('black-holes', blackHoles), put('moons', moonsBlob), put('asteroids', asteroidsBlob), put('bright', brightBlob), put('comets', cometsBlob), put('messier', messierBlob), put('dwarfs', dwarfsBlob), put('ngc', ngcBlob)]);
  return stats;
}
