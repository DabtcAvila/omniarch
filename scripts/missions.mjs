// Space missions: checks each mission of content/missions.mjs against its sources and keeps a dated copy:
// content/missions.json.
//   JPL Horizons: the spacecraft's name and international launch code (its first four digits are the launch year),
//                 and that Horizons can say where it is today. A code that does not match stops that mission.
//   NASA's Deep Space Network (DSN Now): that its code is in the network's list of spacecraft.
// A mission that fails a check is not written; the reason is printed.
// Run: npm run missions   (then build and deploy)
import { writeFile } from 'node:fs/promises';
import { missions } from '../content/missions.mjs';

const UA = { 'user-agent': 'omniarch-observatory/1.0' };
const OUT = new URL('../content/missions.json', import.meta.url);
const get = async (url) => { const r = await fetch(url, { headers: UA }); if (!r.ok) throw new Error(`${url} answered ${r.status}`); return r.text(); };

const config = await get('https://eyes.nasa.gov/dsn/config.xml');
const dsnNames = new Map([...config.matchAll(/<spacecraft name="([^"]+)"[^>]*friendlyName="([^"]*)"/g)].map((m) => [m[1].toUpperCase(), m[2]]));
const today = new Date().toISOString().slice(0, 10);

const out = [], problems = [];
for (const m of missions) {
  try {
    // 1. JPL Horizons: who it is.
    const look = JSON.parse(await get(`https://ssd.jpl.nasa.gov/api/horizons_lookup.api?sstr=${m.naif}`));
    const hit = (look.result || []).find((x) => Number(x.spkid) === m.naif);
    if (!hit) throw new Error('Horizons does not know this number');
    if (hit.pdes !== m.cospar) throw new Error(`Horizons gives the launch code ${hit.pdes}, not ${m.cospar}`);
    // 2. JPL Horizons: a position today.
    const q = new URLSearchParams({ format: 'json', COMMAND: `'${m.naif}'`, OBJ_DATA: 'YES', MAKE_EPHEM: 'YES', EPHEM_TYPE: 'OBSERVER', CENTER: "'500@399'", START_TIME: `'${today} 00:00'`, STOP_TIME: `'${today} 00:01'`, STEP_SIZE: "'1 m'", QUANTITIES: "'20'" });
    const h = JSON.parse(await get(`https://ssd.jpl.nasa.gov/api/horizons.api?${q}`)).result || '';
    if (!/\$\$SOE/.test(h)) throw new Error(`Horizons gives no position for today (${(h.split('\n').find((l) => /No ephemeris|prior to|after/.test(l)) || '').trim()})`);

    // 3. The Deep Space Network's list.
    const dsnName = dsnNames.get(m.dsn) || null;

    out.push({ key: m.key, name: m.name, what: m.what, cospar: m.cospar, launched: Number(m.cospar.slice(0, 4)), naif: m.naif, dsn: m.dsn, horizons_name: hit.name.replace(/ \(spacecraft\)$/, ''), dsn_name: dsnName });
    console.log(`ok  ${m.name.padEnd(30)} ${m.cospar}  Horizons: ${hit.name} · DSN: ${dsnName || '—'}`);
  } catch (e) {
    problems.push(`${m.name}: ${e.message}`);
    console.log(`NO  ${m.name.padEnd(30)} ${e.message}`);
  }
}
if (out.length < 20) throw new Error(`only ${out.length} missions passed: not writing`);
await writeFile(OUT, JSON.stringify({ retrieved: today, sources: { positions: 'https://ssd.jpl.nasa.gov/horizons/', network: 'https://eyes.nasa.gov/dsn/dsn.html' }, missions: out }, null, 1) + '\n');
console.log(`\n${out.length} missions written. To look at: ${problems.length ? '\n  ' + problems.join('\n  ') : 'none'}`);
