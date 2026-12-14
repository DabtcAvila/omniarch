#!/usr/bin/env node
// Nearby stars: downloads the published table of everything known within 10 parsecs of the Sun
// and writes a dated copy to content/neighbours.json. Run: `npm run neighbours`.
// The site reads that copy, so it does not depend on the source being online.
// The table is a published catalogue: it changes only when its authors release a new version.
import { writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NEAR_SOURCE } from '../src/words.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'content/neighbours.json');
const TABLE = 'J/A+A/650/A201';
// The data centre in Strasbourg first, then its mirror at Harvard.
const HOSTS = ['https://vizier.cds.unistra.fr', 'https://vizier.cfa.harvard.edu'];
const QUERY = `/viz-bin/asu-tsv?-source=${encodeURIComponent(TABLE)}&-out.all&-out.max=unlimited`;
const BIBCODE = /^\d{4}[A-Za-z&.]{5}[A-Za-z0-9.]{9}[A-Z]$/;
const TYPES = new Set(['*', 'LM', 'BD', 'WD', 'LM?', 'BD?', 'WD?']);

async function download() {
  for (const host of HOSTS) {
    try {
      const res = await fetch(host + QUERY, { headers: { 'user-agent': 'omniarch-catalogue/1.0' }, signal: AbortSignal.timeout(60000) });
      const text = await res.text();
      if (res.ok && text.includes('#Column\tObjName')) return { text, from: host + QUERY };
      console.log(`  ${host}: answered ${res.status}, no table`);
    } catch (err) {
      console.log(`  ${host}: ${err.message}`);
    }
  }
  throw new Error('No source answered. The existing copy was not changed.');
}

function parse(text) {
  const lines = text.split('\n').map((l) => l.replace(/\r$/, ''));
  const title = (lines.filter((l) => l.startsWith('#Title:')).pop() || '').replace('#Title:', '').trim();
  const body = lines.filter((l) => l && !l.startsWith('#'));
  const head = body[0].split('\t');
  const rows = body.slice(3).map((l) => Object.fromEntries(l.split('\t').map((c, i) => [head[i], c.trim()])));
  return { title, rows };
}

const { text, from } = await download();
const { title, rows } = parse(text);
const held = [];
const stars = rows.filter((r) => r.ObjType !== 'Planet'); // planets come from the exoplanet catalogue, one source per kind
const objects = [];
for (const r of stars) {
  const name = r.ObjName;
  const plx = Number(r.plx), err = r.e_plx === '' ? null : Number(r.e_plx);
  if (!name || !TYPES.has(r.ObjType) || !(plx > 50 && plx < 1000)) { held.push([name || '(no name)', 'record', 'not understood', `${r.ObjType} ${r.plx}`]); continue; }
  // "FROM:x" means the distance was taken from a companion: use that companion's reference.
  let ref = r.r_plx, via = null;
  if (ref.startsWith('FROM:')) {
    const origin = stars.find((x) => x.Sys === r.Sys && x !== r && !x.r_plx.startsWith('FROM:') && x.plx === r.plx);
    ref = origin ? origin.r_plx : '';
    via = origin ? origin.ObjName : null;
  }
  if (!BIBCODE.test(ref)) { held.push([name, 'distance', 'no source', r.plx]); continue; }
  const o = { name, system: r.Name, sys: Number(r.Sys), type: r.ObjType, plx, plx_err: err, plx_ref: ref };
  if (via) o.plx_from = via;
  if (r.SpType) {
    if (BIBCODE.test(r.r_SpType)) { o.sp = r.SpType; o.sp_ref = r.r_SpType; } else held.push([name, 'spectral class', 'no source', r.SpType]);
  }
  o.ra = Number(r['_RA.icrs']); o.dec = Number(r['_DE.icrs']); // position at the year 2000
  if (!(o.ra >= 0 && o.ra < 360 && o.dec >= -90 && o.dec <= 90)) { held.push([name, 'position', 'out of range', `${r['_RA.icrs']} ${r['_DE.icrs']}`]); continue; }
  const names = {};
  for (const [k, col] of [['common', 'Common'], ['simbad', 'SIMBAD'], ['gj', 'GJ'], ['hd', 'HD'], ['hip', 'HIP']]) if (r[col] && r[col] !== name) names[k] = r[col];
  if (r.GaiaEDR3) names.gaia = `Gaia DR3 ${r.GaiaEDR3}`; // EDR3 and DR3 use the same numbers
  o.names = names;
  if (Number(r.Nexopl) > 0) o.planets_in_source = Number(r.Nexopl);
  objects.push(o);
}
if (objects.length < 400) throw new Error(`Only ${objects.length} objects understood. Refusing to write a partial copy.`);
if (new Set(objects.map((o) => o.name)).size !== objects.length) throw new Error('Two objects share a name.');

const before = existsSync(OUT) ? JSON.parse(await readFile(OUT, 'utf8')) : null;
const same = before && JSON.stringify(before.objects) === JSON.stringify(objects) && JSON.stringify(before.held) === JSON.stringify(held) && before.source.version === title;
const snapshot = {
  source: {
    name: NEAR_SOURCE.name,
    version: title,
    table: `${TABLE}/tablea1`,
    url: NEAR_SOURCE.table,
    paper: NEAR_SOURCE.url,
  },
  retrieved: same ? before.retrieved : new Date().toISOString(),
  retrieved_from: same ? before.retrieved_from : from,
  note: 'Planets are not taken from this table. Distance is 1 / parallax. Positions are for the year 2000.',
  objects,
  held,
};
await writeFile(OUT, JSON.stringify(snapshot, null, 1) + '\n');
console.log(`${same ? 'No change' : 'Written'}: ${objects.length} objects in ${new Set(objects.map((o) => o.sys)).size} systems. ${held.length} values held back. Source: ${title}`);
for (const h of held) console.log('  held:', h.join(' | '));
