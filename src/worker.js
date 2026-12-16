// OMNIARCH — the part of the site that runs code.
// Plain pages and the base JSON are files. This Worker adds:
//   1. relays to public science feeds (so the browser never talks to third parties),
//   2. the catalogue of other worlds, the nearby stars, the nearby galaxies and the black holes with measured masses:
//      pages and data made from the database,
//   3. Earth's name system: every top-level Internet name,
//   4. one search for everything,
//   5. space missions: who Earth is talking to now (looked at every ten minutes) and where each spacecraft is,
//   6. the daily update of all of them.
import { SECURITY, objId } from './render.mjs';
import { sync, FIRST_NUMBER, CURATED } from './catalog.mjs';
import { planetPage, starPage, objectJson, galaxyPage, galaxyJson, blackHolePage, blackHoleJson, missionPage, missionJson, moonPage, moonJson, asteroidPage, asteroidJson, brightStarPage, brightStarJson, cometPage, cometJson, messierPage, messierJson, dwarfPage, dwarfJson, ngcPage, ngcJson } from './pages.mjs';
import { loadGalaxies, GALAXY_SNAPSHOT, groupOf, HAND } from './galaxies.mjs';
import { loadBlackHoles, BH_SNAPSHOT } from './blackholes.mjs';
import { loadMoons, MOONS_SNAPSHOT } from './moons.mjs';
import { loadAsteroids, ASTEROIDS_SNAPSHOT } from './asteroids.mjs';
import { loadBright, BRIGHT_SNAPSHOT } from './bright.mjs';
import { loadComets, COMETS_SNAPSHOT } from './comets.mjs';
import { loadMessier, MESSIER_SNAPSHOT, messierName } from './messier.mjs';
import { loadDwarfs, DWARFS_SNAPSHOT } from './dwarfs.mjs';
import { refreshIss } from './iss.mjs';
import { loadNgc, NGC_SNAPSHOT, commonEs } from './ngc.mjs';
import { dsnNow, logDsn, refreshMissions, missionsIndex, loadMissions, spacecraftOf, MISSIONS_SNAPSHOT } from './missions.mjs';
import { loadNeighbours, SNAPSHOT_PATH } from './neighbours.mjs';
import { syncNames } from './names.mjs';
import { search } from './search.mjs';
import { simbadLookup } from './simbad.mjs';
import { refreshPlanets } from './planets.mjs';

const AU_KM = 149597870.7; // IAU 2012, exact
const MOON_KM = 384400; // mean Earth–Moon distance

const FEEDS = {
  '/api/v1/live/neo': { ttl: 3600, load: neo },
  '/api/v1/live/exoplanets': { ttl: 21600, load: exoplanets },
  '/api/v1/live/dsn': { ttl: 60, load: dsnNow },
  '/api/v1/live/space-weather': { ttl: 600, load: spaceWeather },
};

const HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'access-control-allow-origin': '*',
  'x-content-type-options': 'nosniff',
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const feed = FEEDS[path.replace(/\/$/, '')];
    if (feed) return live(request, url, feed, ctx);

    if (path === '/api/v1/worlds/sync') return admin(request, env, () => sync(env.DB), url.origin);
    if (path === '/api/v1/names/sync') return admin(request, env, () => syncNames(env.DB), url.origin);
    if (path === '/api/v1/neighbours/sync') return admin(request, env, async () => loadNeighbours(env.DB, await snapshot(env), { force: url.searchParams.has('force') }), url.origin);
    if (path === '/api/v1/galaxies/sync') return admin(request, env, async () => loadGalaxies(env.DB, await snapshot(env, GALAXY_SNAPSHOT), { force: url.searchParams.has('force') }), url.origin);
    if (path === '/api/v1/ngc/sync') return admin(request, env, async () => loadNgc(env.DB, await snapshot(env, NGC_SNAPSHOT), { force: url.searchParams.has('force') }), url.origin);
    if (path === '/api/v1/iss/sync') return admin(request, env, async () => refreshIss(env.DB, { force: true }), url.origin);
    if (path === '/api/v1/dwarfs/sync') return admin(request, env, async () => loadDwarfs(env.DB, await snapshot(env, DWARFS_SNAPSHOT), { force: url.searchParams.has('force') }), url.origin);
    if (path === '/api/v1/messier/sync') return admin(request, env, async () => loadMessier(env.DB, await snapshot(env, MESSIER_SNAPSHOT), { force: url.searchParams.has('force') }), url.origin);
    if (path === '/api/v1/comets/sync') return admin(request, env, async () => loadComets(env.DB, await snapshot(env, COMETS_SNAPSHOT), { force: url.searchParams.has('force') }), url.origin);
    if (path === '/api/v1/stars/sync') return admin(request, env, async () => loadBright(env.DB, await snapshot(env, BRIGHT_SNAPSHOT), { force: url.searchParams.has('force') }), url.origin);
    if (path === '/api/v1/asteroids/sync') return admin(request, env, async () => loadAsteroids(env.DB, await snapshot(env, ASTEROIDS_SNAPSHOT), { force: url.searchParams.has('force') }), url.origin);
    if (path === '/api/v1/planets/sync') return admin(request, env, () => refreshPlanets(env.DB, { force: true }), url.origin);
    if (path === '/api/v1/moons/sync') return admin(request, env, async () => loadMoons(env.DB, await snapshot(env, MOONS_SNAPSHOT), { force: url.searchParams.has('force') }), url.origin);
    if (path === '/api/v1/missions/sync') return admin(request, env, async () => { const s = await snapshot(env, MISSIONS_SNAPSHOT), force = url.searchParams.has('force'); return { numbers: await loadMissions(env.DB, s, { force }), network: await logDsn(env.DB), positions: await refreshMissions(env.DB, s, { force }) }; }, url.origin);
    if (path === '/api/v1/black-holes/sync') return admin(request, env, async () => loadBlackHoles(env.DB, await snapshot(env, BH_SNAPSHOT), { force: url.searchParams.has('force') }), url.origin);

    // The gravitational-wave catalogue (gwosc.org) does not answer from every network. The administrator's copy script
    // reads it through here, from Cloudflare's network. Only that site; only with the token.
    if (path === '/api/v1/admin/gwosc') return admin(request, env, async () => { const u = url.searchParams.get('u') || ''; if (!/^https:\/\/gwosc\.org\//.test(u)) throw new Error('only gwosc.org'); const r = await fetch(u, { headers: { 'user-agent': 'omniarch-atlas/1.0', accept: 'application/json' } }); return { status: r.status, body: await r.text() }; }, url.origin);
    if (path === '/api/v1/search') return find(request, env, url, ctx);
    if (path === '/api/v1/live/simbad') return simbad(request, url, ctx);

    const route = catalogue(path);
    if (!route) return env.ASSETS.fetch(request);
    if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'method_not_allowed' }, 405);

    const cache = typeof caches !== 'undefined' && caches.default;
    const key = new Request(url.origin + path, { method: 'GET' });
    const hit = cache && (await cache.match(key));
    if (hit) return hit;
    let res;
    try {
      res = await route(env.DB, url);
    } catch (err) {
      console.error('catalogue', path, err);
      return json({ error: 'catalogue_unavailable' }, 503, 'no-store');
    }
    if (!res) return env.ASSETS.fetch(request); // not in the catalogue: the plain site answers (page or 404)
    if (cache && res.status === 200) ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  },

  // Every ten minutes: who Earth is talking to, and (every three hours) where each spacecraft is; every six hours,
  // the planets tonight and the Space Station's trajectory.
  // Every day: ask the source what changed. Then check the copies of the source tables (they rarely change).
  async scheduled(event, env, ctx) {
    if (event.cron === '*/10 * * * *') {
      ctx.waitUntil((async () => {
        await logDsn(env.DB).catch((e) => console.error('network log failed', e));
        await snapshot(env, MISSIONS_SNAPSHOT).then((s) => refreshMissions(env.DB, s)).catch((e) => console.error('mission positions failed', e));
        await refreshPlanets(env.DB).catch((e) => console.error('planets tonight failed', e));
        await refreshIss(env.DB).catch((e) => console.error('space station trajectory failed', e));
      })());
      return;
    }
    ctx.waitUntil((async () => {
      await sync(env.DB).then((r) => console.log('catalogue sync', JSON.stringify(r)), (e) => console.error('catalogue sync failed', e));
      await snapshot(env).then((s) => loadNeighbours(env.DB, s)).then((r) => console.log('nearby stars', JSON.stringify(r)), (e) => console.error('nearby stars failed', e));
      await snapshot(env, GALAXY_SNAPSHOT).then((s) => loadGalaxies(env.DB, s)).then((r) => console.log('galaxies', JSON.stringify(r)), (e) => console.error('galaxies failed', e));
      await snapshot(env, BH_SNAPSHOT).then((s) => loadBlackHoles(env.DB, s)).then((r) => console.log('black holes', JSON.stringify(r)), (e) => console.error('black holes failed', e));
      await snapshot(env, NGC_SNAPSHOT).then((s) => loadNgc(env.DB, s)).then((r) => console.log('ngc', JSON.stringify(r)), (e) => console.error('ngc failed', e));
      await snapshot(env, DWARFS_SNAPSHOT).then((s) => loadDwarfs(env.DB, s)).then((r) => console.log('dwarfs', JSON.stringify(r)), (e) => console.error('dwarfs failed', e));
      await snapshot(env, MESSIER_SNAPSHOT).then((s) => loadMessier(env.DB, s)).then((r) => console.log('messier', JSON.stringify(r)), (e) => console.error('messier failed', e));
      await snapshot(env, COMETS_SNAPSHOT).then((s) => loadComets(env.DB, s)).then((r) => console.log('comets', JSON.stringify(r)), (e) => console.error('comets failed', e));
      await snapshot(env, BRIGHT_SNAPSHOT).then((s) => loadBright(env.DB, s)).then((r) => console.log('stars', JSON.stringify(r)), (e) => console.error('stars failed', e));
      await snapshot(env, ASTEROIDS_SNAPSHOT).then((s) => loadAsteroids(env.DB, s)).then((r) => console.log('asteroids', JSON.stringify(r)), (e) => console.error('asteroids failed', e));
      await snapshot(env, MOONS_SNAPSHOT).then((s) => loadMoons(env.DB, s)).then((r) => console.log('moons', JSON.stringify(r)), (e) => console.error('moons failed', e));
      await snapshot(env, MISSIONS_SNAPSHOT).then((s) => loadMissions(env.DB, s)).then((r) => console.log('missions', JSON.stringify(r)), (e) => console.error('missions failed', e));
      await syncNames(env.DB).then((r) => console.log('names', JSON.stringify(r)), (e) => console.error('names failed', e));
    })());
  },
};

// ---------- catalogue ----------
const page = (html, edge = 3600) => new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': `public, max-age=${Math.min(300, edge)}, s-maxage=${edge}`, ...SECURITY } });
const blob = (key, ttl) => async (db) => {
  const r = await db.prepare('SELECT body FROM blobs WHERE key = ?').bind(key).first();
  return r ? new Response(r.body, { headers: { ...HEADERS, 'cache-control': `public, max-age=300, s-maxage=${ttl}` } }) : json({ error: 'catalogue_empty' }, 503, 'no-store');
};
const get = (db, n) => db.prepare('SELECT * FROM objects WHERE n = ?').bind(n).first();
const historyOf = async (db, n) => (await db.prepare('SELECT version, date, change FROM history WHERE n = ? ORDER BY id DESC LIMIT 50').bind(n).all()).results;
// "+kind" keeps the planner on the star's index: with plain "kind" it walked every planet (6,000+ rows) for each page.
const planetsOf = async (db, n) => (await db.prepare("SELECT n, name, method, disc_year, disc_pubdate, radius, radius_calc, status FROM objects WHERE host_n = ? AND +kind = 'planet' ORDER BY disc_pubdate, name").bind(n).all()).results;
const starOf = async (db, o) => (CURATED[o.host_n] ? { n: o.host_n, name: CURATED[o.host_n].name } : get(db, o.host_n));
// A nearby star: its record in that list, and the other objects of its system.
const nearOf = async (db, n) => {
  const r = await db.prepare('SELECT sys, data FROM neighbours WHERE n = ?').bind(n).first();
  if (!r) return null;
  const others = await db.prepare('SELECT nb.n, nb.data, o.name FROM neighbours nb LEFT JOIN objects o ON o.n = nb.n WHERE nb.sys = ? AND nb.n <> ? ORDER BY nb.dist_ly, nb.n').bind(r.sys, n).all();
  return { ...JSON.parse(r.data), companions: others.results.map((x) => ({ n: x.n, name: CURATED[x.n] ? CURATED[x.n].name : x.name || JSON.parse(x.data).name })) };
};
// The dated copies of the source tables (nearby stars, nearby galaxies), published with the site.
async function snapshot(env, path = SNAPSHOT_PATH) {
  const res = await env.ASSETS.fetch(new Request('https://omniarch.space' + path));
  if (!res.ok) throw new Error(`the copy ${path} is not published (${res.status})`);
  return res.json();
}

// A galaxy: its record in the list, what it is bound to, and what is bound to it.
async function galaxy(db, o, lang, asJson) {
  const [r, all, history] = await Promise.all([
    db.prepare('SELECT data FROM galaxies WHERE n = ?').bind(o.n).first(),
    db.prepare("SELECT n, json_extract(data, '$.key') AS key, json_extract(data, '$.host') AS host, json_extract(data, '$.name') AS name FROM galaxies ORDER BY dist_ly").all(),
    historyOf(db, o.n),
  ]);
  const g = r ? JSON.parse(r.data) : null, list = all.results;
  const hostOf = new Map(list.map((x) => [x.key, x.host]));
  const h = g && g.host ? list.find((x) => x.key === g.host) : null;
  const ctx = {
    host: g && g.host ? (h ? { n: h.n, name: h.name } : { n: null, name: g.host_name || g.host }) : null,
    satellites: g ? list.filter((x) => x.host === g.key).map((x) => ({ n: x.n, name: x.name })) : [],
    group: g ? groupOf(g.key, hostOf) : null,
  };
  if (asJson) return json(galaxyJson(o, g, ctx, history), 200, 'public, max-age=300, s-maxage=3600');
  return page(galaxyPage(lang, o, g, ctx, history));
}

// The black holes a galaxy holds: matched by position to it when loaded, or named after it (NGC/IC name).
const holesIn = async (db, n) => {
  const k = await db.prepare('SELECT key FROM ngc WHERE n = ?').bind(n).first();
  return (await db.prepare("SELECT n, json_extract(data, '$.family') AS family FROM black_holes WHERE json_extract(data, '$.inside') = ?1 OR json_extract(data, '$.host') = ?2").bind(n, k ? k.key : '-').all()).results;
};
// A black hole: its record in the list, and the galaxy that holds it.
async function blackHole(db, o, lang, asJson) {
  const [r, history] = await Promise.all([db.prepare('SELECT data FROM black_holes WHERE n = ?').bind(o.n).first(), historyOf(db, o.n)]);
  const b = r ? JSON.parse(r.data) : null;
  let inside = null;
  if (b && b.inside) {
    const g = await db.prepare("SELECT json_extract(data, '$.name') AS name FROM galaxies WHERE n = ?").bind(b.inside).first();
    inside = { n: b.inside, name: g ? g.name : Object.values(HAND).find((h) => h.n === b.inside)?.name || null };
    if (!inside.name) inside = null;
  }
  // Otherwise, its galaxy in the NGC or IC catalogue, by name (a Messier galaxy keeps its Messier name).
  if (b && !inside && /^(NGC|IC) \d/.test(b.host || '')) {
    const g = await db.prepare("SELECT g.n, g.key, json_extract(g.data, '$.common[0]') AS common, m.data AS m FROM ngc g LEFT JOIN messier m ON m.n = g.n WHERE g.key = ?").bind(b.host).first();
    if (g) { const m = g.m ? JSON.parse(g.m) : null; inside = { n: g.n, name: m ? messierName(m, 'en') : g.common ? `${g.common} (${g.key})` : g.key, es: m ? messierName(m, 'es') : g.common ? `${commonEs(g.common)} (${g.key})` : g.key }; }
  }
  const ctx = { inside };
  if (asJson) return json(blackHoleJson(o, b, ctx, history), 200, 'public, max-age=300, s-maxage=3600');
  return page(blackHolePage(lang, o, b, ctx, history));
}

async function object(db, n, lang, asJson) {
  const o = await get(db, n);
  if (!o) return null;
  if (o.origin === 'ngc') {
    const [r, info, history, holes] = await Promise.all([db.prepare('SELECT data FROM ngc WHERE n = ?').bind(o.n).first(), db.prepare("SELECT body FROM blobs WHERE key = 'ngc-info'").first(), historyOf(db, o.n), holesIn(db, o.n)]);
    if (!info) return null;
    const d = r ? JSON.parse(r.data) : null, i = JSON.parse(info.body);
    return asJson ? json(ngcJson(o, d, i, history, holes), 200, 'public, max-age=300, s-maxage=3600') : page(ngcPage(lang, o, d, i, history, holes));
  }
  if (o.origin === 'dwarf') {
    const [r, info, history] = await Promise.all([db.prepare('SELECT data FROM dwarfs WHERE n = ?').bind(o.n).first(), db.prepare("SELECT body FROM blobs WHERE key = 'dwarfs-info'").first(), historyOf(db, o.n)]);
    if (!info) return null;
    const d = r ? JSON.parse(r.data) : null, i = JSON.parse(info.body);
    const moons = d ? (await db.prepare('SELECT n, data FROM moons WHERE planet = ? ORDER BY a_km').bind(d.name).all()).results.map((m) => ({ n: m.n, name: JSON.parse(m.data).name })) : [];
    return asJson ? json(dwarfJson(o, d, i, history), 200, 'public, max-age=300, s-maxage=3600') : page(dwarfPage(lang, o, d, i, history, moons));
  }
  if (o.origin === 'messier') {
    const [r, info, history, holes] = await Promise.all([db.prepare('SELECT data FROM messier WHERE n = ?').bind(o.n).first(), db.prepare("SELECT body FROM blobs WHERE key = 'messier-info'").first(), historyOf(db, o.n), holesIn(db, o.n)]);
    if (!info) return null;
    const m = r ? JSON.parse(r.data) : null, source = JSON.parse(info.body).source;
    return asJson ? json(messierJson(o, m, source, history, holes), 200, 'public, max-age=300, s-maxage=3600') : page(messierPage(lang, o, m, source, history, holes));
  }
  if (o.kind === 'galaxy') return galaxy(db, o, lang, asJson);
  if (o.kind === 'blackhole') return blackHole(db, o, lang, asJson);
  if (o.kind === 'comet') {
    const [r, info, history] = await Promise.all([db.prepare('SELECT data FROM comets WHERE n = ?').bind(o.n).first(), db.prepare("SELECT body FROM blobs WHERE key = 'comets-info'").first(), historyOf(db, o.n)]);
    if (!info) return null;
    const c = r ? JSON.parse(r.data) : null, source = JSON.parse(info.body).source;
    return asJson ? json(cometJson(o, c, source, history), 200, 'public, max-age=300, s-maxage=3600') : page(cometPage(lang, o, c, source, history));
  }
  if (o.kind === 'asteroid') {
    const [r, info, history] = await Promise.all([db.prepare('SELECT data FROM asteroids WHERE n = ?').bind(o.n).first(), db.prepare("SELECT body FROM blobs WHERE key = 'asteroids-info'").first(), historyOf(db, o.n)]);
    if (!info) return null;
    const a = r ? JSON.parse(r.data) : null, i = JSON.parse(info.body), sources = { ...i.sources, retrieved: i.retrieved };
    return asJson ? json(asteroidJson(o, a, sources, history), 200, 'public, max-age=300, s-maxage=3600') : page(asteroidPage(lang, o, a, sources, history));
  }
  if (o.kind === 'moon') {
    const [r, info, history] = await Promise.all([db.prepare('SELECT data FROM moons WHERE n = ?').bind(o.n).first(), db.prepare("SELECT body FROM blobs WHERE key = 'moons-info'").first(), historyOf(db, o.n)]);
    const m = r ? JSON.parse(r.data) : null, sources = info ? JSON.parse(info.body).sources : null;
    if (!sources) return null;
    return asJson ? json(moonJson(o, m, sources, history), 200, 'public, max-age=300, s-maxage=3600') : page(moonPage(lang, o, m, sources, history));
  }
  if (o.kind === 'spacecraft') { const [ctx, history] = await Promise.all([spacecraftOf(db, o.n), historyOf(db, o.n)]); return asJson ? json(missionJson(o, ctx, history), 200, 'public, max-age=120, s-maxage=300') : page(missionPage(lang, o, ctx, history), 300); }
  const rec = JSON.parse(o.data);
  const [history, related, near, br] = await Promise.all([historyOf(db, n), o.kind === 'planet' ? starOf(db, o) : planetsOf(db, n), o.kind === 'star' ? nearOf(db, n) : null, o.kind === 'star' ? db.prepare('SELECT data FROM bright WHERE n = ?').bind(n).first() : null]);
  const bright = br ? JSON.parse(br.data) : null;
  if (o.origin === 'bsc') {
    const info = await db.prepare("SELECT body FROM blobs WHERE key = 'bright-info'").first();
    if (!info) return null;
    const sources = JSON.parse(info.body).sources;
    return asJson ? json(brightStarJson(o, bright, sources, history), 200, 'public, max-age=300, s-maxage=3600') : page(brightStarPage(lang, o, bright, sources, history));
  }
  if (asJson) return json({ ...objectJson(o, rec, related, history, near), ...(bright ? { naked_eye: { magnitude_v: bright.v, constellation: bright.con, official_name: bright.iau || null, hr: bright.hr } } : {}) }, 200, 'public, max-age=300, s-maxage=3600');
  return page(o.kind === 'planet' ? planetPage(lang, o, rec, related, history) : starPage(lang, o, rec, related, history, near, bright));
}

// path → handler, or null when the path is not the catalogue's.
function catalogue(path) {
  let m;
  if ((m = /^(\/es)?\/atlas\/OMN-OBJ-(\d{8})\/?$/.exec(path))) {
    const n = Number(m[2]);
    if (n < FIRST_NUMBER) return null;
    if (!path.endsWith('/')) return async (db, url) => Response.redirect(url.origin + path + '/', 301);
    return (db) => object(db, n, m[1] ? 'es' : 'en', false);
  }
  if ((m = /^\/api\/v1\/objects\/OMN-OBJ-(\d{8})\.json$/.exec(path))) {
    const n = Number(m[1]);
    return n < FIRST_NUMBER ? null : (db) => object(db, n, 'en', true);
  }
  if ((m = /^\/id\/OMN-OBJ-(\d{8})\/?$/.exec(path))) {
    const n = Number(m[1]);
    return n < FIRST_NUMBER ? null : async (db, url) => ((await db.prepare('SELECT n FROM objects WHERE n = ?').bind(n).first()) ? Response.redirect(`${url.origin}/atlas/${objId(n)}/`, 302) : null);
  }
  if (path === '/sitemap-worlds.xml') return async (db) => {
    const r = await db.prepare("SELECT n FROM objects WHERE status = 'listed' ORDER BY n").all();
    const locs = r.results.map((o) => `<url><loc>https://omniarch.space/atlas/${objId(o.n)}/</loc></url>`).join('\n');
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locs}\n</urlset>\n`, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600, s-maxage=86400' } });
  };
  if (path === '/api/v1/worlds/index.json') return blob('index', 3600);
  if (path === '/api/v1/worlds/stats') return blob('stats', 600);
  if (path === '/api/v1/neighbours/index.json') return blob('neighbours', 3600);
  if (path === '/api/v1/galaxies/index.json') return blob('galaxies', 3600);
  if (path === '/api/v1/black-holes/index.json') return blob('black-holes', 3600);
  if (path === '/api/v1/moons/index.json') return blob('moons', 3600);
  if (path === '/api/v1/planets/now') return blob('planets-now', 1800);
  if (path === '/api/v1/asteroids/index.json') return blob('asteroids', 3600);
  if (path === '/api/v1/stars/index.json') return blob('bright', 3600);
  if (path === '/api/v1/comets/index.json') return blob('comets', 3600);
  if (path === '/api/v1/messier/index.json') return blob('messier', 3600);
  if (path === '/api/v1/dwarfs/index.json') return blob('dwarfs', 3600);
  if (path === '/api/v1/ngc/index.json') return blob('ngc', 3600);
  if (path === '/api/v1/live/iss') return blob('iss-oem', 600);
  if (path === '/api/v1/missions/index.json') return async (db) => { const b = await missionsIndex(db); return b ? json(b, 200, 'public, max-age=120, s-maxage=300') : json({ error: 'catalogue_empty' }, 503, 'no-store'); };
  if (path === '/api/v1/names/index.json') return blob('names', 3600);
  if (path === '/api/v1/names/summary') return blob('names-summary', 600);
  if (path === '/api/v1/names/changes') return async (db) => {
    const r = await db.prepare('SELECT date, tld, change FROM names_log ORDER BY id DESC LIMIT 500').all();
    const since = await db.prepare("SELECT json_extract(body, '$.watching_since') AS since FROM blobs WHERE key = 'names-summary'").first();
    return json({ watching_since: since ? since.since : null, changes: r.results.map((x) => ({ date: x.date, name: x.tld, change: JSON.parse(x.change) })) }, 200, 'public, max-age=300, s-maxage=1800');
  };
  if (path === '/api/v1/worlds/recent') return async (db) => {
    const r = await db.prepare("SELECT p.n, p.name, p.host_n, s.name AS star, s.dist_pc, p.disc_pubdate, p.method, p.radius, p.radius_calc FROM objects p LEFT JOIN objects s ON s.n = p.host_n WHERE p.kind = 'planet' AND p.status = 'listed' ORDER BY p.disc_pubdate DESC, p.n DESC LIMIT 12").all();
    return json({ planets: r.results.map((p) => ({ id: objId(p.n), name: p.name, star: p.star || CURATED[p.host_n]?.name || null, star_id: objId(p.host_n), distance_ly: p.dist_pc ? Number((p.dist_pc * 3.2615638).toPrecision(4)) : null, found: p.disc_pubdate, method: p.method, size_earth: p.radius, size_is_estimate: !!p.radius_calc })) }, 200, 'public, max-age=300, s-maxage=1800');
  };
  if (path === '/api/v1/worlds/changes') return async (db) => {
    const r = await db.prepare("SELECT h.n, o.name, o.kind, h.version, h.date, h.change FROM history h JOIN objects o ON o.n = h.n WHERE h.version > 1 ORDER BY h.id DESC LIMIT 200").all();
    const runs = await db.prepare('SELECT started, finished, ok, source_rows, added, changed, unlisted, held, note FROM runs ORDER BY id DESC LIMIT 30').all();
    return json({ changes: r.results.map((h) => ({ id: objId(h.n), name: h.name, kind: h.kind, version: h.version, date: h.date, change: JSON.parse(h.change) })), runs: runs.results }, 200, 'public, max-age=300, s-maxage=1800');
  };
  if (path === '/api/v1/worlds/review') return async (db) => {
    const r = await db.prepare('SELECT date, name, field, reason, value FROM review ORDER BY id DESC LIMIT 1000').all();
    return json({ note: 'Values that were not published, and why.', held: r.results }, 200, 'public, max-age=300, s-maxage=1800');
  };
  if ((m = /^\/api\/v1\/worlds\/star\/(\d{1,8})$/.exec(path))) {
    const n = Number(m[1]);
    return async (db) => json({ star: objId(n), planets: (await planetsOf(db, n)).filter((p) => p.status === 'listed').map((p) => ({ id: objId(p.n), name: p.name, found: p.disc_pubdate, method: p.method })) }, 200, 'public, max-age=300, s-maxage=3600');
  }
  return null;
}

// Search: answers kept five minutes per question.
async function find(request, env, url, ctx) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'method_not_allowed' }, 405);
  const cache = typeof caches !== 'undefined' && caches.default;
  const key = new Request(url.toString(), { method: 'GET' });
  const hit = cache && (await cache.match(key));
  if (hit) return hit;
  try {
    const res = json(await search(env, url), 200, 'public, max-age=300, s-maxage=300');
    if (cache) ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  } catch (err) {
    console.error('search', err);
    return json({ error: 'search_unavailable' }, 503, 'no-store');
  }
}

// SIMBAD, for names Omniarch does not hold. Each answer is kept a day in this data centre, per question.
async function simbad(request, url, ctx) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'method_not_allowed' }, 405);
  const q = (url.searchParams.get('q') || '').trim().slice(0, 60);
  const cache = typeof caches !== 'undefined' && caches.default;
  const key = new Request(`${url.origin}/api/v1/live/simbad?q=${encodeURIComponent(q.toLowerCase())}`, { method: 'GET' });
  const hit = cache && (await cache.match(key));
  if (hit) return hit;
  try {
    const res = json({ ...(await simbadLookup(q)), retrieved: new Date().toISOString() }, 200, 'public, max-age=3600, s-maxage=86400');
    if (cache) ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  } catch (err) {
    return json({ error: 'source_unreachable', detail: String(err.message || err) }, 502, 'no-store');
  }
}

// Summaries kept in this data centre's cache; a manual update clears them so the result shows at once.
const SUMMARIES = ['/api/v1/worlds/index.json', '/api/v1/worlds/stats', '/api/v1/worlds/recent', '/api/v1/worlds/changes', '/api/v1/worlds/review', '/api/v1/neighbours/index.json', '/api/v1/galaxies/index.json', '/api/v1/black-holes/index.json', '/api/v1/missions/index.json', '/api/v1/moons/index.json', '/api/v1/planets/now', '/api/v1/asteroids/index.json', '/api/v1/stars/index.json', '/api/v1/comets/index.json', '/api/v1/messier/index.json', '/api/v1/dwarfs/index.json', '/api/v1/ngc/index.json', '/api/v1/names/index.json', '/api/v1/names/summary', '/api/v1/names/changes', '/sitemap-worlds.xml'];

// Manual update, for the administrator. Needs the secret token.
async function admin(request, env, run, origin) {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const given = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!env.ADMIN_TOKEN || given.length !== env.ADMIN_TOKEN.length || !same(given, env.ADMIN_TOKEN)) return json({ error: 'forbidden' }, 403);
  try {
    const result = await run();
    const cache = typeof caches !== 'undefined' && caches.default;
    if (cache) await Promise.all(SUMMARIES.map((p) => cache.delete(new Request(origin + p, { method: 'GET' }))));
    return json(result);
  } catch (err) {
    return json({ error: 'sync_failed', detail: String(err.message || err) }, 500);
  }
}
function same(a, b) { // constant-time comparison
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// ---------- live feeds ----------
async function live(request, url, feed, ctx) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'method_not_allowed' }, 405);
  const cache = typeof caches !== 'undefined' && caches.default;
  const key = new Request(url.origin + url.pathname, { method: 'GET' });
  const old = new Request(url.origin + url.pathname + '?last-good', { method: 'GET' });
  if (cache) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }
  try {
    const body = await feed.load();
    body.retrieved = new Date().toISOString();
    const res = json(body, 200, `public, max-age=300, s-maxage=${feed.ttl}`);
    if (cache) {
      ctx.waitUntil(cache.put(key, res.clone()));
      ctx.waitUntil(cache.put(old, json(body, 200, 'public, s-maxage=1209600')));
    }
    return res;
  } catch (err) {
    // Source down: serve the last good copy. Its "retrieved" date tells the truth.
    const last = cache && (await cache.match(old));
    if (last) {
      const res = new Response(last.body, last);
      res.headers.set('cache-control', 'public, max-age=60');
      res.headers.set('x-omniarch-stale', '1');
      return res;
    }
    return json({ error: 'source_unreachable', detail: String(err.message || err) }, 502, 'no-store');
  }
}

function json(body, status = 200, cacheControl = 'no-store') {
  return new Response(JSON.stringify(body), { status, headers: { ...HEADERS, 'cache-control': cacheControl } });
}

async function upstream(url) {
  const res = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'omniarch-observatory/1.0' } });
  if (!res.ok) throw new Error(`source answered ${res.status}`);
  return res.json();
}

const MONTHS = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };

// Asteroids and comets passing within 0.05 au of Earth in the next 60 days.
async function neo() {
  const raw = await upstream('https://ssd-api.jpl.nasa.gov/cad.api?dist-max=0.05&date-min=now&date-max=%2B60&sort=date&diameter=true');
  const f = Object.fromEntries(raw.fields.map((name, i) => [name, i]));
  const items = (raw.data || []).map((r) => {
    const [, y, mon, d, hm] = /^(\d{4})-(\w{3})-(\d{2}) (\d{2}:\d{2})$/.exec(r[f.cd]) || [];
    const h = r[f.h] == null ? null : Number(r[f.h]);
    const known = r[f.diameter] == null ? null : Number(r[f.diameter]) * 1000;
    // Size from brightness, assuming the surface reflects 25% (smallest) to 5% (largest) of light.
    const size = (p) => (h == null ? null : Math.round((1329 / Math.sqrt(p)) * 10 ** (-0.2 * h) * 1000));
    return {
      name: r[f.des],
      closest_utc: y ? `${y}-${MONTHS[mon]}-${d}T${hm}Z` : null,
      distance_km: Math.round(Number(r[f.dist]) * AU_KM),
      distance_min_km: Math.round(Number(r[f.dist_min]) * AU_KM),
      distance_max_km: Math.round(Number(r[f.dist_max]) * AU_KM),
      distance_moon: Number((Number(r[f.dist]) * AU_KM / MOON_KM).toFixed(2)),
      speed_km_s: Number(Number(r[f.v_rel]).toFixed(2)),
      size_m: known ? { measured: Math.round(known) } : { estimate_min: size(0.25), estimate_max: size(0.05) },
    };
  });
  return {
    source: { name: 'NASA/JPL CNEOS — SBDB Close Approach Data API', url: 'https://ssd-api.jpl.nasa.gov/doc/cad.html' },
    scope: 'Objects passing within 0.05 au (7.5 million km) of Earth in the next 60 days. Distance range is the 3-sigma uncertainty.',
    count: items.length,
    items,
  };
}

// Space weather, from NOAA's Space Weather Prediction Center: the storm scales now and for three days, and the
// planetary Kp index every three hours (observed, estimated and predicted).
async function spaceWeather() {
  const [scales, kp] = await Promise.all([upstream('https://services.swpc.noaa.gov/products/noaa-scales.json'), upstream('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json')]);
  const n = (x) => (x == null || x === '' ? null : Number(x));
  const now = scales['0'] || {};
  const days = ['1', '2', '3'].map((k) => scales[k]).filter(Boolean).map((d) => ({ date: d.DateStamp, g: n(d.G && d.G.Scale), radio_minor_prob: n(d.R && d.R.MinorProb), radio_major_prob: n(d.R && d.R.MajorProb), radiation_prob: n(d.S && d.S.Prob) }));
  const series = kp.map((x) => ({ at: `${x.time_tag}Z`, kp: n(x.kp), kind: x.observed, g: x.noaa_scale ? Number(String(x.noaa_scale).replace('G', '')) : 0 }));
  const t = Date.now(), past = series.filter((x) => Date.parse(x.at) <= t && x.kind !== 'predicted');
  const latest = past[past.length - 1] || null;
  return {
    source: { name: 'NOAA Space Weather Prediction Center', url: 'https://www.swpc.noaa.gov/' },
    scales_explained: 'https://www.swpc.noaa.gov/noaa-scales-explanation',
    now: { at: `${now.DateStamp}T${now.TimeStamp}Z`, geomagnetic_storm: n(now.G && now.G.Scale), solar_radiation_storm: n(now.S && now.S.Scale), radio_blackout: n(now.R && now.R.Scale), kp: latest ? latest.kp : null, kp_at: latest ? latest.at : null },
    next_days: days,
    kp: series.filter((x) => Date.parse(x.at) >= t - 24 * 3600e3 && Date.parse(x.at) <= t + 3 * 86400e3),
  };
}

// Confirmed planets around other stars, by how they were found.
async function exoplanets() {
  const q = 'select discoverymethod,count(*) as n from pscomppars group by discoverymethod order by n desc';
  const raw = await upstream('https://exoplanetarchive.ipac.caltech.edu/TAP/sync?format=json&query=' + encodeURIComponent(q));
  const methods = raw.map((r) => ({ method: r.discoverymethod, count: Number(r.n) }));
  return {
    source: { name: 'NASA Exoplanet Archive — Planetary Systems Composite Data', url: 'https://exoplanetarchive.ipac.caltech.edu/' },
    scope: 'Confirmed planets outside the Solar System.',
    count: methods.reduce((a, m) => a + m.count, 0),
    methods,
  };
}
