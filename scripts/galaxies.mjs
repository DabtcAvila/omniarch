// Nearby galaxies: downloads the latest release of the Local Volume Database (Pace 2025, public domain)
// and keeps the galaxies of the Local Group and its surroundings as a dated copy: content/galaxies.json.
// The site never depends on the source being online: the copy is published with it.
// Run: npm run galaxies   (then build and deploy; the daily update loads the copy into the database)
import { writeFile } from 'node:fs/promises';

const REPO = 'apace7/local_volume_database';
const UA = { 'user-agent': 'omniarch-atlas/1.0' };
const OUT = new URL('../content/galaxies.json', import.meta.url);
const DWARFS = ['dwarf_mw', 'dwarf_m31', 'dwarf_local_field'];
const FAR_KPC = 3500; // large galaxies from the "misc" table are kept up to the same distance as the dwarf tables reach

// CSV with quoted fields.
function csv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; continue; }
    if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.length > 1);
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
const num = (s) => (s === '' || s == null || !Number.isFinite(Number(s)) ? null : Number(s));
// "Vivas2022ApJ...926...78V" → { by: 'Vivas', bib: '2022ApJ...926...78V' }. The bibcode is the 19 characters from the year on.
function ref(s) {
  const m = /^(\D*)(\d{4}.{15})$/.exec((s || '').trim());
  return m ? { by: m[1] || null, bib: m[2] } : null;
}

const release = await (await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { ...UA, accept: 'application/vnd.github+json' } })).json();
const asset = (release.assets || []).find((a) => a.name === 'comb_all.csv');
if (!asset) throw new Error('the latest release has no comb_all.csv');
const res = await fetch(asset.browser_download_url, { headers: UA });
if (!res.ok) throw new Error(`download answered ${res.status}`);
const all = csv(await res.text());
if (all.length < 1000 || !('confirmed_galaxy' in all[0])) throw new Error('the table is not in the expected form');

const inScope = (r) => (DWARFS.includes(r.table) && r.confirmed_galaxy === '1')
  || (r.table === 'misc' && r.confirmed_galaxy !== '0' && (r.key === 'mw' || (num(r.distance) != null && num(r.distance) <= FAR_KPC)));
const nameOf = new Map(all.map((r) => [r.key, r.name.trim()]));
const objects = [], held = [];
const value = (r, name, field, v, em, ep, refCol) => {
  const x = num(r[v]);
  if (x == null) return null;
  const src = ref(r[refCol]);
  if (!src) { held.push([name, field, 'no source', String(x)]); return null; }
  const out = { v: x, ...src };
  if (num(r[em])) out.m = num(r[em]);
  if (num(r[ep])) out.p = num(r[ep]);
  return out;
};
for (const r of all.filter(inScope)) {
  const name = r.name.trim();
  const o = { key: r.key, name, host: r.host || null, table: r.table, ra: num(r.ra), dec: num(r.dec) };
  if (o.host) o.host_name = nameOf.get(o.host) || o.host;
  if (r.key !== 'mw') { // the Milky Way holds the Sun: its distance is the one to its centre, kept in the Atlas
    o.dist = value(r, name, 'dist', 'distance', 'distance_em', 'distance_ep', 'ref_distance');
    if (!o.dist) { held.push([name, 'record', 'no distance with a source', r.distance || '']); continue; }
    if (r.distance_measurement_method) o.dist.method = r.distance_measurement_method;
  }
  const mv = value(r, name, 'mv', 'M_V', 'M_V_em', 'M_V_ep', 'ref_m_v');
  if (mv) o.mv = mv;
  const rh = value(r, name, 'rh', 'rhalf_physical', 'rhalf_physical_em', 'rhalf_physical_ep', 'ref_structure');
  if (rh) o.rh = rh;
  const vel = value(r, name, 'vel', 'vlos_systemic', 'vlos_systemic_em', 'vlos_systemic_ep', 'ref_vlos');
  if (vel) o.vel = vel;
  objects.push(o);
}
// Objects that may be galaxies or star clusters: not listed until the source confirms them.
const maybe = all.filter((r) => DWARFS.includes(r.table) && r.confirmed_galaxy === '0' && r.confirmed_real === '1').map((r) => r.name.trim()).sort();
if (objects.length < 120) throw new Error(`only ${objects.length} galaxies in scope: refusing to write a partial copy`);
objects.sort((a, b) => (a.dist ? a.dist.v : 0) - (b.dist ? b.dist.v : 0) || a.key.localeCompare(b.key));

const snapshot = {
  source: {
    name: 'Local Volume Database (Pace 2025)', url: `https://github.com/${REPO}`, paper: '2025OJAp....8E.142P',
    release: release.tag_name, released: (release.published_at || '').slice(0, 10), file: asset.browser_download_url, licence: 'CC0 1.0 (public domain)',
  },
  retrieved: new Date().toISOString().slice(0, 10),
  scope: 'Confirmed galaxies around the Milky Way, around Andromeda, and on their own up to 3.5 megaparsecs (about 11 million light-years); large galaxies of the source\'s general table up to the same distance.',
  objects, maybe, held,
};
await writeFile(OUT, JSON.stringify(snapshot) + '\n');
console.log(`galaxies: ${objects.length} · held values: ${held.length} · maybe galaxies left out: ${maybe.length} · release ${release.tag_name}`);
