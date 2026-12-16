// The New General Catalogue and the Index Catalogue (NGC/IC): a dated copy, content/ngc.json, from OpenNGC
// (Mattia Verga), a fixed release. OpenNGC is shared under CC BY-SA 4.0, so this copy and everything Omniarch makes
// from it are shared under the same licence. Each value keeps the code of where OpenNGC took it from (NED, SIMBAD,
// HyperLeda...). Kept: galaxies, star clusters and nebulae. Left out, and counted: single and double stars, novae,
// entries that duplicate another, entries that name nothing, and "other".
// Distances to galaxies come from Cosmicflows-4, matched by PGC number.
// Run: npm run ngc   (then build and deploy; the daily update loads the copy into the database)
import { writeFile } from 'node:fs/promises';

const RELEASE = 'v20260501';
const UA = { 'user-agent': 'omniarch-atlas/1.0' };
const OUT = new URL('../content/ngc.json', import.meta.url);
const BASE = `https://raw.githubusercontent.com/mattiaverga/OpenNGC/${RELEASE}`;
const FILES = ['database_files/NGC.csv', 'database_files/addendum.csv'];

// OpenNGC's type → Omniarch's kind. Types not listed here are left out.
const KIND = {
  G: 'galaxy', GPair: 'galaxy', GTrpl: 'galaxy', GGroup: 'galaxy',
  OCl: 'cluster', GCl: 'cluster', 'Cl+N': 'cluster', '*Ass': 'cluster',
  PN: 'nebula', HII: 'nebula', EmN: 'nebula', Neb: 'nebula', RfN: 'nebula', SNR: 'nebula', DrkN: 'nebula',
};
// Values shown, and the other catalogues' names kept for search (long survey names are left out).
// Parallaxes are not used: for galaxies they are the parallax of a foreground star or of nothing (Andromeda: 6 mas).
const KEEP_SRC = ['Type', 'RA', 'Dec', 'MajAx', 'MinAx', 'B-Mag', 'V-Mag', 'Hubble', 'RadVel'];
const ID_KEEP = /^(PGC|UGC|ESO|MCG|C|Mrk|Arp|LBN|LDN|Sh2-|Cr|Mel|Tr|Mrk|VV|PN G|Abell|UGCA|DDO|vdB|Ced|RCW|Gum)\b/;
const SOURCES = { 1: 'NASA/IPAC Extragalactic Database (NED)', 2: 'SIMBAD', 3: 'HyperLeda', 4: 'Harold Corwin\'s NGC/IC Positions and Notes', 5: 'HEASARC mwsc', 6: 'HEASARC smcclustrs', 7: 'HEASARC lmcextobj', 8: 'HEASARC plnebulae', 9: 'HEASARC lbn', 10: 'HEASARC messier', 11: 'HEASARC lyngaclust', 99: 'OpenNGC revised data' };

const get = async (url) => { const r = await fetch(url, { headers: UA }); if (!r.ok) throw new Error(`${url} answered ${r.status}`); return r.text(); };
const name = (s) => { const m = /^(NGC|IC)0*(\d+)(.*)$/.exec(s.trim()); return m ? `${m[1]} ${m[2]}${m[3].trim() ? ` ${m[3].trim()}` : ''}`.replace(/ ([A-Z])$/, '$1') : s.trim(); };
const deg = (s, hours) => { const m = /^([+-]?)(\d+):(\d+):([\d.]+)$/.exec(s.trim()); if (!m) return null; const v = Number(m[2]) + Number(m[3]) / 60 + Number(m[4]) / 3600; return (m[1] === '-' ? -v : v) * (hours ? 15 : 1); };
const num = (s) => (s == null || s.trim() === '' || !Number.isFinite(Number(s)) ? null : Number(s));
const cross = (s, cat) => (s || '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => name(`${cat}${x.padStart(4, '0')}`));

const rows = [];
for (const f of FILES) {
  const text = await get(`${BASE}/${f}`);
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const head = lines[0].split(';');
  for (const l of lines.slice(1)) { const c = l.split(';'); rows.push(Object.fromEntries(head.map((h, i) => [h, (c[i] || '').trim()]))); }
}
if (rows.length < 13000) throw new Error(`only ${rows.length} rows read`);

const byName = new Map(), dups = [], left = {};
for (const r of rows) {
  if (!/^(NGC|IC)\d/.test(r.Name)) { left.addendum = (left.addendum || 0) + 1; continue; } // the addendum's other catalogues
  if (r.Type === 'Dup') { dups.push(r); continue; }
  if (!KIND[r.Type]) { left[r.Type] = (left[r.Type] || 0) + 1; continue; }
  // Where OpenNGC took each value Omniarch shows.
  const src = Object.fromEntries((r.Sources || '').split('|').filter(Boolean).map((x) => x.split(':')).filter(([k]) => KEEP_SRC.includes(k)).map(([k, v]) => [k, Number(v)]));
  const o = {
    name: name(r.Name), type: r.Type, kind: KIND[r.Type],
    ra: deg(r.RA, true), dec: deg(r.Dec, false), con: r.Const === 'Se1' || r.Const === 'Se2' ? 'Ser' : r.Const || null,
    size: num(r.MajAx) != null ? [num(r.MajAx), num(r.MinAx)] : null, b: num(r['B-Mag']), v: num(r['V-Mag']),
    hubble: r.Hubble || null, rv: num(r.RadVel),
    m: num(r.M), also: [...cross(r.NGC, 'NGC'), ...cross(r.IC, 'IC')],
    ids: (r.Identifiers || '').split(',').map((x) => x.trim()).filter((x) => ID_KEEP.test(x)), common: (r['Common names'] || '').split(',').map((x) => x.trim()).filter(Boolean),
    src,
  };
  if (o.ra == null || o.dec == null) { left.no_position = (left.no_position || 0) + 1; continue; }
  byName.set(o.name, o);
}
// A duplicate entry becomes another name of the object it repeats.
let dupJoined = 0;
for (const d of dups) {
  const master = [...cross(d.NGC, 'NGC'), ...cross(d.IC, 'IC')].map((x) => byName.get(x)).find(Boolean);
  if (master) { master.also.push(name(d.Name)); dupJoined++; } else left.Dup = (left.Dup || 0) + 1;
}
// Distances to galaxies: Cosmicflows-4 (Tully et al. 2023, ApJ 944, 94), table 2, by PGC number. One distance per
// galaxy, all its methods combined; the scale is set by Cepheids, the brightest red giants and the maser in NGC 4258.
const CF4 = { name: 'Cosmicflows-4 (Tully et al. 2023), table 2', url: 'https://doi.org/10.3847/1538-4357/ac94d8', bib: '2023ApJ...944...94T', vizier: 'https://vizier.cfa.harvard.edu/viz-bin/VizieR?-source=J/ApJ/944/94' };
const METHODS = ['snIa', 'tf', 'fp', 'sbf', 'snII', 'trgb', 'ceph', 'mas'];
const cf4 = await (async () => {
  const cols = ['PGC', 'DM', 'e_DM', ...METHODS.map((m) => `DM${m}`)];
  let t = '';
  for (let i = 0; i < 3 && !/^-+\t/m.test(t); i++) t = await get(`https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=J/ApJ/944/94/table2&-out=${cols.join(',')}&-out.max=unlimited`).catch(() => '');
  const lines = t.split('\n').filter((l) => !l.startsWith('#')), rule = lines.findIndex((l) => /^-+(\t-+)*\s*$/.test(l));
  const map = new Map();
  for (const l of lines.slice(rule + 1)) { const c = l.split('\t'); if (!c[0] || !c[0].trim()) continue; map.set(Number(c[0]), { dm: num(c[1]), e: num(c[2]), methods: METHODS.filter((m, i) => num(c[3 + i]) != null) }); }
  return map;
})();
if (cf4.size < 50000) throw new Error(`only ${cf4.size} Cosmicflows-4 distances read`);
let withCf4 = 0;
for (const o of byName.values()) {
  if (o.kind !== 'galaxy') continue;
  const pgc = o.ids.map((x) => /^PGC 0*(\d+)$/.exec(x)).find(Boolean), c = pgc && cf4.get(Number(pgc[1]));
  if (c && c.dm != null) { o.cf4 = { pgc: Number(pgc[1]), dm: c.dm, e: c.e, methods: c.methods }; withCf4++; }
}
const objects = [...byName.values()].sort((a, b) => (a.name.startsWith('NGC') === b.name.startsWith('NGC') ? Number(/\d+/.exec(a.name)[0]) - Number(/\d+/.exec(b.name)[0]) || a.name.localeCompare(b.name) : a.name.startsWith('NGC') ? -1 : 1));
for (const o of objects) o.also = [...new Set(o.also)].filter((x) => x !== o.name);

await writeFile(OUT, JSON.stringify({
  source: { name: 'OpenNGC (Mattia Verga)', url: 'https://github.com/mattiaverga/OpenNGC', release: RELEASE, files: FILES.map((f) => `${BASE}/${f}`), licence: { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' }, doi: '10.21938/y.1ejWUD_MQ6b_eDFoVbbw' },
  value_sources: SOURCES,
  distances: { ...CF4, galaxies: withCf4, methods: METHODS },
  retrieved: new Date().toISOString().slice(0, 10),
  scope: 'Every NGC and IC entry that is a galaxy, a star cluster or a nebula. Duplicate entries are kept as other names of the object they repeat.',
  left_out: left, duplicates_joined: dupJoined,
  objects,
}) + '\n');
const count = (k) => objects.filter((o) => o.kind === k).length;
console.log(`ngc: ${objects.length} · Cosmicflows-4 distances: ${withCf4} (galaxies ${count('galaxy')}, clusters ${count('cluster')}, nebulae ${count('nebula')}) · Messier ${objects.filter((o) => o.m).length} · duplicates joined ${dupJoined} · left out ${JSON.stringify(left)}`);
