// Comets: a dated copy, content/comets.json, of every numbered periodic comet in NASA/JPL's Small-Body Database
// (SBDB Query API): its orbit (how often it comes back, how close it goes to the Sun), size when measured,
// when it was last closest to the Sun by its computed orbit, and when it was seen.
// Run: npm run comets   (then build and deploy; the daily update loads the copy into the database)
import { writeFile } from 'node:fs/promises';

const UA = { 'user-agent': 'omniarch-atlas/1.0' };
const OUT = new URL('../content/comets.json', import.meta.url);
const FIELDS = 'spkid,full_name,pdes,name,prefix,diameter,e,a,q,i,per_y,tp_cal,first_obs,last_obs,condition_code,moid';
const URL_ = `https://ssd-api.jpl.nasa.gov/sbdb_query.api?fields=${FIELDS}&sb-kind=c&sb-ns=n`;
const num = (s) => (s == null || s === '' || !Number.isFinite(Number(s)) ? null : Number(s));
const res = await fetch(URL_, { headers: UA });
if (!res.ok) throw new Error(`JPL answered ${res.status}`);
const d = await res.json();
const rows = d.data.map((r) => Object.fromEntries(d.fields.map((f, i) => [f, r[i]])));
if (rows.length < 500) throw new Error(`only ${rows.length} comets: refusing to write a partial copy`);
// "1986-02-08.4" → "1986-02-08T09:36Z" (the fraction is part of the day).
const when = (s) => { const m = /^(-?\d{4})-(\d{2})-(\d{2})(\.\d+)?$/.exec(s || ''); if (!m) return null; const f = Number(m[4] || 0) * 24, h = Math.floor(f), mi = Math.round((f - h) * 60); return `${m[1]}-${m[2]}-${m[3]}T${String(h).padStart(2, '0')}:${String(Math.min(59, mi)).padStart(2, '0')}Z`; };
const comets = rows.map((r) => ({
  spkid: r.spkid, des: r.pdes, name: r.name || null, full: r.full_name.trim(), gone: r.prefix === 'D',
  diameter_km: num(r.diameter), e: num(r.e), a_au: num(r.a), q_au: num(r.q), i_deg: num(r.i), period_years: num(r.per_y),
  perihelion: when(r.tp_cal), first_seen: r.first_obs || null, last_seen: r.last_obs || null, orbit_quality: num(r.condition_code), moid_au: num(r.moid),
})).sort((x, y) => parseInt(x.des) - parseInt(y.des));
await writeFile(OUT, JSON.stringify({
  source: { name: 'NASA/JPL Small-Body Database (SBDB) Query API: numbered periodic comets', url: URL_, page: 'https://ssd.jpl.nasa.gov/tools/sbdb_query.html' },
  retrieved: new Date().toISOString().slice(0, 10),
  scope: 'Every numbered periodic comet: those seen coming back at least twice, and those since lost or broken up (D).',
  comets,
}) + '\n');
console.log(`comets: ${comets.length} · gone: ${comets.filter((c) => c.gone).length} · with size: ${comets.filter((c) => c.diameter_km).length}`);
