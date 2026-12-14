// OMNIARCH — live data service.
// Static pages and the JSON API are plain files. This code only relays two
// public science feeds, so the browser never talks to third parties.
// It uses standard fetch/Request/Response and can run on any such runtime.

const AU_KM = 149597870.7; // IAU 2012, exact
const MOON_KM = 384400; // mean Earth–Moon distance

const FEEDS = {
  '/api/v1/live/neo': { ttl: 3600, load: neo },
  '/api/v1/live/exoplanets': { ttl: 21600, load: exoplanets },
};

const HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'access-control-allow-origin': '*',
  'x-content-type-options': 'nosniff',
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const feed = FEEDS[url.pathname.replace(/\/$/, '')];
    if (!feed) return env.ASSETS.fetch(request);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return json({ error: 'method_not_allowed' }, 405);
    }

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
  },
};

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
