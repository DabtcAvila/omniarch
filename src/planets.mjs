// The planets tonight: for each planet, JPL Horizons gives its brightness, how far it appears from the Sun, whether
// it rises before or after the Sun, and its constellation. Asked every six hours. From these, without knowing the
// place on Earth: too close to the Sun to see (under 15°), all night (150° or more), after sunset, or before sunrise.
export const PLANETS_NOW = [
  { key: 'mercury', naif: 199, n: 12 }, { key: 'venus', naif: 299, n: 13 }, { key: 'mars', naif: 499, n: 15 }, { key: 'jupiter', naif: 599, n: 16 },
  { key: 'saturn', naif: 699, n: 17 }, { key: 'uranus', naif: 799, n: 18 }, { key: 'neptune', naif: 899, n: 19 },
];
const UA = { 'user-agent': 'omniarch-observatory/1.0' };
const EVERY = 6 * 3600e3;

async function one(naif, now) {
  const t = now.toISOString().slice(0, 16).replace('T', ' '), stop = new Date(now.getTime() + 60e3).toISOString().slice(0, 16).replace('T', ' ');
  const q = new URLSearchParams({ format: 'json', COMMAND: `'${naif}'`, OBJ_DATA: 'NO', MAKE_EPHEM: 'YES', EPHEM_TYPE: 'OBSERVER', CENTER: "'500@399'", START_TIME: `'${t}'`, STOP_TIME: `'${stop}'`, STEP_SIZE: "'1 m'", QUANTITIES: "'9,23,29'", CSV_FORMAT: "'YES'" });
  const res = await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${q}`, { headers: UA });
  if (!res.ok) throw new Error(`Horizons answered ${res.status}`);
  const line = (/\$\$SOE\s*\n(.*)\n/.exec((await res.json()).result || '') || [])[1];
  if (!line) return null;
  // date, , , magnitude, surface brightness, elongation, /L or /T, constellation
  const c = line.split(',').map((s) => s.trim());
  const mag = Number(c[3]), elong = Number(c[5]);
  return Number.isFinite(mag) && Number.isFinite(elong) ? { mag, elong, side: c[6] === '/L' ? 'L' : 'T', con: c[7] || null } : null;
}
// After sunset (it trails the Sun) or before sunrise (it leads it); from 90° on, for half the night or more.
const when = (p) => (p.elong < 15 ? 'sun' : p.elong >= 150 ? 'night' : p.side === 'T' ? (p.elong >= 90 ? 'evening-late' : 'evening') : (p.elong >= 90 ? 'morning-early' : 'morning'));
// With the naked eye: easily up to brightness 5; barely, under a very dark sky, up to 6; beyond that, binoculars.
const eye = (x) => (x.elong < 15 ? 'no' : x.mag <= 5 ? 'yes' : x.mag <= 6 ? 'barely' : 'no');

export async function refreshPlanets(db, { now = new Date(), force = false } = {}) {
  const last = await db.prepare("SELECT updated FROM blobs WHERE key = 'planets-now'").first();
  if (last && !force && now - new Date(last.updated) < EVERY) return { unchanged: true };
  const rows = [];
  for (const p of PLANETS_NOW) { // one at a time: Horizons turns away several questions at once
    const x = await one(p.naif, now).catch(() => null);
    if (x) rows.push({ key: p.key, n: p.n, mag: x.mag, elong: Math.round(x.elong), when: when(x), naked_eye: eye(x), con: x.con });
  }
  if (rows.length < 5) throw new Error('Horizons answered for too few planets; the last answer is kept');
  const body = { computed_at: now.toISOString(), source: { name: 'NASA/JPL Horizons', url: 'https://ssd.jpl.nasa.gov/horizons/' },
    rule: 'Under 15° from the Sun: lost in its glare. 150° or more: up all night. Otherwise after sunset (it rises after the Sun) or before sunrise (it rises before); from 90°, for half the night or more. Naked eye: easily up to brightness 5, barely up to 6. Approximate: the exact hours depend on the place.', rows };
  await db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('planets-now', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(JSON.stringify(body), now.toISOString()).run();
  return { planets: rows.length };
}
