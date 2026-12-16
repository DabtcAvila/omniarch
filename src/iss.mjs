// The International Space Station's trajectory, as NASA's flight controllers publish it (Orbit Ephemeris Message,
// CCSDS): position and velocity in the EME2000 frame, about every 4 minutes for 15 days, updated about three times a
// week. Taken every 6 hours; the next 8 days are kept in one blob for the page, which interpolates and turns them into
// places on Earth in the browser.
export const ISS_SOURCE = {
  name: 'NASA Johnson Space Center, ISS Mission Control: trajectory data',
  url: 'https://spotthestation.nasa.gov/',
  file: 'https://nasa-public-data.s3.amazonaws.com/iss-coords/current/ISS_OEM/ISS.OEM_J2K_EPH.txt',
};

export async function refreshIss(db, { now = new Date(), force = false } = {}) {
  const last = await db.prepare("SELECT updated FROM blobs WHERE key = 'iss-oem'").first();
  if (!force && last && now - Date.parse(last.updated) < 6 * 3600e3) return { fresh: true };
  const res = await fetch(ISS_SOURCE.file, { headers: { 'user-agent': 'omniarch-observatory/1.0' } });
  if (!res.ok) throw new Error(`NASA answered ${res.status}`);
  const text = await res.text();
  const head = (k) => ((new RegExp(`^${k}\\s*=\\s*(\\S+)`, 'm').exec(text) || [])[1] || null);
  if (head('REF_FRAME') !== 'EME2000' || head('CENTER_NAME') !== 'Earth') throw new Error('the trajectory is not in the expected frame');
  const from = now.getTime() - 2 * 3600e3, to = now.getTime() + 8 * 864e5;
  const t = [], v = [];
  let t0 = null, prev = -Infinity;
  for (const line of text.split('\n')) {
    if (!/^\d{4}-\d\d-\d\dT/.test(line)) continue;
    const c = line.trim().split(/\s+/);
    if (c.length < 7) continue;
    const ms = Date.parse(`${c[0]}Z`);
    if (!(ms > prev) || ms < from - 600e3 || ms > to + 600e3) { if (ms > prev && ms < from - 600e3) prev = ms; continue; }
    if (t0 == null) t0 = ms;
    prev = ms;
    t.push(Math.round((ms - t0) / 1000));
    v.push(...c.slice(1, 4).map((x) => Math.round(Number(x) * 1000) / 1000), ...c.slice(4, 7).map((x) => Math.round(Number(x) * 1e6) / 1e6));
  }
  if (t.length < 300) throw new Error(`only ${t.length} points of the trajectory cover the coming days`);
  const blob = {
    source: ISS_SOURCE, created: head('CREATION_DATE'), originator: head('ORIGINATOR'), usable_stop: head('USEABLE_STOP_TIME'),
    frame: 'EME2000 (J2000), km and km/s', start: new Date(t0).toISOString(), t, v,
  };
  await db.prepare("INSERT INTO blobs (key, body, updated) VALUES ('iss-oem', ?1, ?2) ON CONFLICT (key) DO UPDATE SET body = ?1, updated = ?2").bind(JSON.stringify(blob), now.toISOString()).run();
  return { points: t.length, from: blob.start, created: blob.created };
}
