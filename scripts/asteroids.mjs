// Asteroids that could be dangerous: a dated copy, content/asteroids.json, from three public services of NASA/JPL.
//   SBDB Query API: every asteroid NASA calls "potentially hazardous": its orbit comes within 0.05 au (7.5 million km)
//                   of Earth's, and it is bright enough to be larger than about 140 m. Size, orbit, when it was seen.
//   Close Approach Data API: each pass within 0.05 au of Earth in the next 100 years.
//   Sentry API: the few of them on NASA's list of possible future impacts, with the chance JPL computes.
// The site never depends on JPL being online: the copy is published with it.
// Run: npm run asteroids   (then build and deploy; the daily update loads the copy into the database)
import { writeFile } from 'node:fs/promises';

const UA = { 'user-agent': 'omniarch-atlas/1.0' };
const OUT = new URL('../content/asteroids.json', import.meta.url);
const API = 'https://ssd-api.jpl.nasa.gov';
const get = async (url) => { const r = await fetch(url, { headers: UA }); if (!r.ok) throw new Error(`${url} answered ${r.status}`); return r.json(); };
const num = (s) => (s == null || s === '' || !Number.isFinite(Number(s)) ? null : Number(s));
const table = (d) => d.data.map((r) => Object.fromEntries(d.fields.map((f, i) => [f, r[i]])));
const today = new Date().toISOString().slice(0, 10);
const MONTHS = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };

const FIELDS = 'spkid,full_name,pdes,name,kind,diameter,H,albedo,moid,a,e,i,per_y,first_obs,last_obs,condition_code';
const sbdb = await get(`${API}/sbdb_query.api?fields=${FIELDS}&sb-group=pha`);
const cad = await get(`${API}/cad.api?pha=true&date-min=${today}&date-max=%2B36525&dist-max=0.05`);
const sentry = await get(`${API}/sentry.api`);
const list = table(sbdb);
if (list.length < 2000) throw new Error(`only ${list.length} asteroids in the list: refusing to write a partial copy`);

// Passes, by designation, in time order: "2029-Apr-13 21:46" → "2029-04-13T21:46Z".
const passes = new Map();
for (const p of table(cad)) {
  const [, y, mon, d, hm] = /^(\d{4})-(\w{3})-(\d{2}) (\d{2}:\d{2})$/.exec(p.cd) || [];
  if (!y) continue;
  const one = { at: `${y}-${MONTHS[mon]}-${d}T${hm}Z`, au: num(p.dist), au_min: num(p.dist_min), au_max: num(p.dist_max), km_s: num(p.v_rel) };
  passes.set(p.des, [...(passes.get(p.des) || []), one]);
}
const watch = new Map(sentry.data.map((s) => [s.des, { chance: num(s.ip), impacts: s.n_imp, years: s.range, palermo: num(s.ps_cum) }]));

const asteroids = list.map((r) => {
  const des = r.pdes;
  const a = {
    spkid: r.spkid, des, name: r.name || null, full: r.full_name.trim(), numbered: r.kind === 'an',
    h: num(r.H), diameter_km: num(r.diameter), albedo: num(r.albedo),
    moid_au: num(r.moid), a_au: num(r.a), e: num(r.e), i_deg: num(r.i), period_years: num(r.per_y),
    first_seen: r.first_obs || null, last_seen: r.last_obs || null, orbit_quality: num(r.condition_code),
  };
  if (passes.has(des)) a.passes = passes.get(des).sort((x, y) => x.at.localeCompare(y.at));
  if (watch.has(des)) a.sentry = watch.get(des);
  return a;
});
// Numbered ones by their number, then the rest by their designation (year of discovery first).
asteroids.sort((x, y) => (x.numbered === y.numbered ? (x.numbered ? Number(x.des) - Number(y.des) : x.des.localeCompare(y.des)) : x.numbered ? -1 : 1));

await writeFile(OUT, JSON.stringify({
  sources: {
    list: { name: 'NASA/JPL Small-Body Database (SBDB) Query API, group "pha"', url: `${API}/sbdb_query.api?fields=${FIELDS}&sb-group=pha`, page: 'https://ssd.jpl.nasa.gov/tools/sbdb_query.html' },
    passes: { name: 'NASA/JPL SBDB Close Approach Data API', url: `${API}/cad.api?pha=true&date-min=${today}&date-max=%2B36525&dist-max=0.05`, page: 'https://cneos.jpl.nasa.gov/ca/' },
    watch: { name: 'NASA/JPL Sentry: Earth impact monitoring', url: `${API}/sentry.api`, page: 'https://cneos.jpl.nasa.gov/sentry/' },
  },
  retrieved: today,
  scope: 'Every asteroid NASA lists as potentially hazardous: its orbit comes within 0.05 au of Earth\'s and its brightness (H 22 or less) means it is larger than about 140 m. Passes within 0.05 au in the next 100 years.',
  asteroids,
}) + '\n');
console.log(`asteroids: ${asteroids.length} · with measured size ${asteroids.filter((a) => a.diameter_km).length} · with a pass in 100 years ${asteroids.filter((a) => a.passes).length} · on Sentry ${asteroids.filter((a) => a.sentry).length}`);
