// Space missions: who Earth is talking to now, and where each spacecraft is.
//   Now: NASA's Deep Space Network publishes, every few seconds, what each of its antennas is doing (DSN Now).
//   Heard: every ten minutes Omniarch looks, and keeps the last time each spacecraft's signal was being received.
//   Where: JPL Horizons computes each spacecraft's distance from Earth and from the Sun; asked every three hours.
// The list of missions is the dated copy the site publishes (see scripts/missions.mjs).
import { fingerprint, pieces, rebuild } from './catalog.mjs';

export const MISSIONS_SNAPSHOT = '/api/v1/missions/source.json';
export const MISSIONS_PATH = '/observatory/missions/';
export const DSN_SOURCE = { name: 'NASA Deep Space Network — DSN Now', url: 'https://eyes.nasa.gov/dsn/dsn.html' };
export const HORIZONS_SOURCE = { name: 'NASA/JPL Horizons', url: 'https://ssd.jpl.nasa.gov/horizons/' };
const DSN_DATA = 'https://eyes.nasa.gov/dsn/data/dsn.xml';
const DSN_CONFIG = 'https://eyes.nasa.gov/dsn/config.xml';
const AU_KM = 149597870.7; // IAU 2012, exact
const UA = { 'user-agent': 'omniarch-observatory/1.0' };
const EVERY = 3 * 3600e3; // positions are asked again after three hours

async function text(url) {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.text();
}
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const num = (s) => (s == null || s === '' || !Number.isFinite(Number(s)) ? null : Number(s));

// The network's list of spacecraft and dishes changes rarely: kept for a day.
let CONFIG = null;
async function config() {
  if (CONFIG && Date.now() - CONFIG.at < 86400e3) return CONFIG;
  const x = await text(DSN_CONFIG);
  const names = new Map([...x.matchAll(/<spacecraft ([^>]*)>/g)].map((m) => attrs(m[1])).map((a) => [a.name.toUpperCase(), a.friendlyName || a.name.toUpperCase()]));
  const dishes = new Map([...x.matchAll(/<dish ([^>]*)>/g)].map((m) => attrs(m[1])).map((a) => [a.name, a.type]));
  CONFIG = { at: Date.now(), names, dishes };
  return CONFIG;
}

// What every antenna is doing now. A contact: one spacecraft, its signal received ("down"), or sent to it ("up").
export async function dsnNow() {
  const [x, cfg] = await Promise.all([text(DSN_DATA), config()]);
  const time = num((/<timestamp>(\d+)<\/timestamp>/.exec(x) || [])[1]);
  const sites = [], contacts = new Map();
  let site = null;
  for (const m of x.matchAll(/<station ([^>]*)\/>|<dish ([^>]*)>([\s\S]*?)<\/dish>/g)) {
    if (m[1]) { const a = attrs(m[1]); site = a.friendlyName; sites.push(site); continue; }
    const d = attrs(m[2]), inner = m[3];
    const downs = [...inner.matchAll(/<downSignal ([^>]*)\/>/g)].map((s) => attrs(s[1]));
    const ups = [...inner.matchAll(/<upSignal ([^>]*)\/>/g)].map((s) => attrs(s[1]));
    for (const t of [...inner.matchAll(/<target ([^>]*)\/>/g)].map((s) => attrs(s[1]))) {
      if (t.id === '99' || !cfg.names.has(t.name)) continue; // the network's own tests and upkeep
      const mine = (s) => s.spacecraft === t.name;
      const receiving = downs.some((s) => mine(s) && s.active === 'true'), sending = ups.some((s) => mine(s) && s.active === 'true');
      if (!receiving && !sending) continue;
      const km = num(t.downlegRange) > 0 ? num(t.downlegRange) : num(t.uplegRange) > 0 ? num(t.uplegRange) : null;
      const rtlt = num(t.rtlt) > 0 ? num(t.rtlt) : null;
      const rate = Math.max(0, ...downs.filter((s) => mine(s) && s.active === 'true').map((s) => num(s.dataRate) || 0));
      const c = contacts.get(t.name) || { code: t.name, name: cfg.names.get(t.name), naif: -Number(t.id), dishes: [], receiving: false, sending: false, rate_bps: 0, distance_km: null, light_seconds: null };
      c.dishes.push({ site, dish: d.name, size: (cfg.dishes.get(d.name) || '').replace(/^(\d+)M.*/, '$1') || null });
      c.receiving ||= receiving; c.sending ||= sending; c.rate_bps = Math.max(c.rate_bps, rate);
      if (km) c.distance_km = km;
      if (rtlt) c.light_seconds = Number((rtlt / 2).toFixed(2));
      contacts.set(t.name, c);
    }
  }
  return {
    source: DSN_SOURCE, time: time ? new Date(time).toISOString() : null,
    scope: 'Spacecraft that NASA\'s Deep Space Network is talking to now: receiving their signal, sending them one, or both. Distance and light time as the network gives them; light time is one way.',
    sites, contacts: [...contacts.values()].sort((a, b) => (b.distance_km ?? 0) - (a.distance_km ?? 0)),
  };
}

// Every ten minutes: the spacecraft whose signal is being received now are marked as heard.
export async function logDsn(db, now = new Date()) {
  const d = await dsnNow();
  const at = d.time || now.toISOString();
  const heard = d.contacts.filter((c) => c.receiving);
  if (heard.length) {
    await db.prepare(`INSERT INTO dsn_heard (code, name, first_heard, last_heard, last_site, last_dish, last_km, times)
      SELECT json_extract(value,'$.code'), json_extract(value,'$.name'), ?2, ?2, json_extract(value,'$.site'), json_extract(value,'$.dish'), json_extract(value,'$.km'), 1 FROM json_each(?1) WHERE true
      ON CONFLICT (code) DO UPDATE SET name = excluded.name, last_heard = excluded.last_heard, last_site = excluded.last_site, last_dish = excluded.last_dish, last_km = excluded.last_km, times = times + 1`)
      .bind(JSON.stringify(heard.map((c) => ({ code: c.code, name: c.name, site: c.dishes[0].site, dish: c.dishes[0].dish, km: c.distance_km }))), at).run();
  }
  return { time: at, talking: d.contacts.length, heard: heard.length };
}

// One spacecraft at JPL Horizons, at this minute: distance from the Sun (r), from Earth (delta), and the light time.
async function horizons(naif, now) {
  const t = now.toISOString().slice(0, 16).replace('T', ' ');
  const stop = new Date(now.getTime() + 60e3).toISOString().slice(0, 16).replace('T', ' ');
  const q = new URLSearchParams({ format: 'json', COMMAND: `'${naif}'`, OBJ_DATA: 'NO', MAKE_EPHEM: 'YES', EPHEM_TYPE: 'OBSERVER', CENTER: "'500@399'", START_TIME: `'${t}'`, STOP_TIME: `'${stop}'`, STEP_SIZE: "'1 m'", QUANTITIES: "'19,20,21'", CSV_FORMAT: "'YES'" });
  const res = await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${q}`, { headers: UA });
  if (!res.ok) throw new Error(`Horizons answered ${res.status}`);
  const out = (await res.json()).result || '';
  const line = (/\$\$SOE\s*\n(.*)\n/.exec(out) || [])[1];
  if (!line) return null;
  // date, (blank), (blank), r [au], rdot [km/s], delta [au], deldot [km/s], 1-way light time [minutes]
  const c = line.split(',').map((s) => s.trim());
  const r = num(c[3]), delta = num(c[5]), lt = num(c[7]);
  if (r == null || delta == null) return null;
  return { sun_km: Math.round(r * AU_KM), earth_km: Math.round(delta * AU_KM), light_minutes: lt };
}

// Positions for every mission. Asked again after three hours; when each was last heard is added on each request.
export async function refreshMissions(db, snapshot, { now = new Date(), force = false } = {}) {
  const last = await db.prepare("SELECT updated FROM blobs WHERE key = 'missions'").first();
  if (last && !force && now - new Date(last.updated) < EVERY) return { unchanged: true };
  const list = snapshot && snapshot.missions;
  if (!Array.isArray(list) || list.length < 20) throw new Error('the copy of the list of missions is missing or too small');
  // One at a time: Horizons turns away several questions at once. One more try after a pause.
  const pos = new Map(), why = [], pause = (ms) => new Promise((r) => setTimeout(r, ms));
  for (const m of list) {
    let p = await horizons(m.naif, now).catch((e) => { why.push(`${m.name}: ${e.message}`); return undefined; });
    if (p === undefined) { await pause(1500); p = await horizons(m.naif, now).catch((e) => { why.push(`${m.name}: ${e.message}`); return null; }); }
    else if (p === null) why.push(`${m.name}: no position`);
    pos.set(m.key, p);
  }
  // Too many failures means Horizons is not answering: keep the last good positions.
  if ([...pos.values()].filter(Boolean).length < list.length * 0.6) throw new Error(`Horizons answered for too few missions; the last positions are kept (${why.slice(0, 3).join('; ')})`);
  const rows = list.map((m) => {
    const p = pos.get(m.key);
    return [m.key, m.name, m.cospar, m.launched, p ? p.earth_km : null, p ? p.sun_km : null, p ? p.light_minutes : null, m.dsn_name ? m.dsn : null, null, null];
  });
  const body = {
    built: now.toISOString(), positions_at: now.toISOString(), watching_since: null,
    sources: { positions: HORIZONS_SOURCE, network: DSN_SOURCE, list: MISSIONS_SNAPSHOT },
    fields: ['key', 'name', 'launch_code', 'launched', 'distance_earth_km', 'distance_sun_km', 'light_minutes', 'network_code', 'last_heard', 'last_heard_at'],
    notes: { light_minutes: 'One way, from Earth, as JPL Horizons computes it.', network_code: 'Null when NASA\'s Deep Space Network does not list the spacecraft.', last_heard: 'Last time Omniarch saw the network receiving its signal. Omniarch looks every ten minutes, since watching_since.' },
    rows,
  };
  await db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('missions', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(JSON.stringify(body), now.toISOString()).run();
  return { missions: rows.length, positions: [...pos.values()].filter(Boolean).length };
}

// The list with the latest "last heard": positions from the stored file, the rest from the log.
export async function missionsIndex(db) {
  const b = await db.prepare("SELECT body FROM blobs WHERE key = 'missions'").first();
  if (!b) return null;
  const body = JSON.parse(b.body);
  const heard = new Map((await db.prepare('SELECT code, last_heard, last_site FROM dsn_heard').all()).results.map((h) => [h.code, h]));
  const since = await db.prepare('SELECT min(first_heard) AS t FROM dsn_heard').first();
  body.watching_since = since ? since.t : null;
  const numbers = new Map((await db.prepare('SELECT n, key FROM spacecraft').all()).results.map((x) => [x.key, x.n]));
  body.fields = [...body.fields.slice(0, 10), 'number'];
  body.rows = body.rows.map((r) => { const h = r[7] ? heard.get(r[7]) : null; return [...r.slice(0, 8), h ? h.last_heard : null, h ? h.last_site : null, numbers.get(r[0]) ?? null]; });
  return body;
}

// Each spacecraft of the checked list gets an Omniarch number: kept if held, otherwise the next free ones,
// in the order of their launch codes (the oldest first). A spacecraft the list no longer holds keeps its number.
const FIELDS = ['name', 'cospar', 'naif', 'dsn', 'dsn_name', 'horizons_name'];
export async function loadMissions(db, snapshot, { now = new Date(), force = false } = {}) {
  const day = now.toISOString().slice(0, 10);
  const src = snapshot && snapshot.missions;
  if (!Array.isArray(src) || src.length < 20) throw new Error('the copy of the list of missions is missing or too small');
  const stamp = `${snapshot.retrieved} · ${src.length}`;
  const last = await db.prepare("SELECT body FROM blobs WHERE key = 'missions-source'").first();
  if (last && last.body === stamp && !force) return { unchanged: true };
  const have = (await db.prepare('SELECT n, key, fp, data FROM spacecraft').all()).results;
  if (have.length && src.length < have.length * 0.8) throw new Error(`the copy lists ${src.length} missions, we hold ${have.length}: refusing to act on a partial list`);
  const haveByKey = new Map(have.map((h) => [h.key, h]));
  const objs = (await db.prepare("SELECT n, version FROM objects WHERE kind = 'spacecraft'").all()).results;
  const versionOf = new Map(objs.map((o) => [o.n, o.version]));
  let next = Math.max((await db.prepare('SELECT max(n) AS n FROM objects').first()).n || 0, 1000) + 1;
  const rows = [], fresh = [], history = [], bump = [];
  for (const m of src.slice().sort((a, b) => a.cospar.localeCompare(b.cospar))) {
    const old = haveByKey.get(m.key), n = old ? old.n : next++;
    const fp = await fingerprint(m);
    if (old && old.fp === fp) continue;
    rows.push({ n, key: m.key, fp, data: m });
    if (!old) { fresh.push({ n, name: m.name, data: { name: m.name } }); history.push({ n, version: 1, change: [{ f: 'registered' }] }); continue; }
    const before = JSON.parse(old.data), change = FIELDS.filter((f) => (before[f] ?? null) !== (m[f] ?? null)).map((f) => ({ f, a: before[f] ?? null, b: m[f] ?? null }));
    if (versionOf.has(n)) { bump.push(n); history.push({ n, version: versionOf.get(n) + 1, change: change.length ? change : [{ f: 'spacecraft', note: 'updated' }] }); }
  }
  const keys = new Set(src.map((m) => m.key)), gone = have.filter((h) => !keys.has(h.key));
  for (const g of gone) if (versionOf.has(g.n)) { bump.push(g.n); history.push({ n: g.n, version: versionOf.get(g.n) + 1, change: [{ f: 'spacecraft', a: 'listed', b: 'unlisted' }] }); }
  for (const part of pieces(fresh, 200)) {
    await db.prepare(`INSERT INTO objects (n, kind, name, registered, updated, version, status, fp, disputed, data, origin)
      SELECT json_extract(value,'$.n'), 'spacecraft', json_extract(value,'$.name'), ?2, ?2, 1, 'listed', 'mission', 0, json_extract(value,'$.data'), 'mission' FROM json_each(?1)`).bind(JSON.stringify(part), day).run();
  }
  for (const part of pieces(rows, 200)) {
    await db.prepare(`INSERT INTO spacecraft (n, key, fp, data) SELECT json_extract(value,'$.n'), json_extract(value,'$.key'), json_extract(value,'$.fp'), json_extract(value,'$.data') FROM json_each(?1) WHERE true
      ON CONFLICT (n) DO UPDATE SET key = excluded.key, fp = excluded.fp, data = excluded.data`).bind(JSON.stringify(part)).run();
    for (const r of part) await db.prepare("UPDATE objects SET name = ?2 WHERE n = ?1 AND kind = 'spacecraft'").bind(r.n, r.data.name).run();
  }
  for (const part of pieces(bump, 90)) await db.prepare(`UPDATE objects SET version = version + 1, updated = ? WHERE n IN (${part.map(() => '?').join(',')})`).bind(day, ...part).run();
  for (const part of pieces(gone, 90)) {
    const q = part.map(() => '?').join(','), ns = part.map((g) => g.n);
    await db.prepare(`DELETE FROM spacecraft WHERE n IN (${q})`).bind(...ns).run();
    await db.prepare(`UPDATE objects SET status = 'unlisted' WHERE origin = 'mission' AND n IN (${q})`).bind(...ns).run();
  }
  for (const part of pieces(history, 2000)) await db.prepare("INSERT INTO history (n, version, date, change) SELECT json_extract(value,'$.n'), json_extract(value,'$.version'), ?2, json_extract(value,'$.change') FROM json_each(?1)").bind(JSON.stringify(part), day).run();
  await db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('missions-source', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(stamp, now.toISOString()).run();
  await rebuild(db, now);
  return { missions: src.length, numbers_issued: fresh.length, changed: rows.length - fresh.length, removed: gone.length };
}

// One spacecraft, for its page: its record, its position from the stored file, and when it was last heard.
export async function spacecraftOf(db, n) {
  const r = await db.prepare('SELECT key, data FROM spacecraft WHERE n = ?').bind(n).first();
  if (!r) return { m: null, pos: null, heard: null, since: null };
  const m = JSON.parse(r.data);
  const blob = await db.prepare("SELECT body FROM blobs WHERE key = 'missions'").first();
  let pos = null;
  if (blob) {
    const b = JSON.parse(blob.body), K = Object.fromEntries(b.fields.map((f, i) => [f, i]));
    const row = b.rows.find((x) => x[K.key] === m.key);
    if (row) pos = { earth_km: row[K.distance_earth_km], sun_km: row[K.distance_sun_km], light_minutes: row[K.light_minutes], at: b.positions_at };
  }
  const heard = m.dsn_name ? await db.prepare('SELECT last_heard, last_site, last_dish, last_km, times, first_heard FROM dsn_heard WHERE code = ?').bind(m.dsn).first() : null;
  const since = await db.prepare('SELECT min(first_heard) AS t FROM dsn_heard').first();
  return { m, pos, heard, since: since ? since.t : null };
}
