// Black holes with measured masses: a dated copy, content/black-holes.json, made from two public tables.
//   1. Centres of galaxies: van den Bosch (2016, ApJ 831, 134), tables 2 and 3, as distributed by VizieR (CDS).
//      Only measured masses: a row whose lower margin reaches zero is an upper limit and is left out.
//   2. Black holes born from stars: Table 1 of Marcel et al. (2026, Space Science Reviews 222, 80), read from
//      the paper's own source on arXiv, with each value's reference resolved through the paper's bibliography.
//   3. Born from a collision: the confident detections of gravitational waves (GWOSC, catalogue GWTC).
// Five records are added by hand, each from its discovery paper (all opened on 14 December 2026):
//   Sagittarius A* (GRAVITY 2022), M87* (Event Horizon Telescope 2019), Gaia BH1, BH2 and BH3.
// The site never depends on these sources being online: the copy is published with it.
// Run: npm run black-holes   (then build and deploy; the daily update loads the copy into the database)
import { writeFile, readFile } from 'node:fs/promises';
import { distLy } from '../src/blackholes.mjs';
import { gunzipSync } from 'node:zlib';

const UA = { 'user-agent': 'omniarch-atlas/1.0' };
const OUT = new URL('../content/black-holes.json', import.meta.url);
const VIZIER = ['https://vizier.cfa.harvard.edu', 'https://vizier.cds.unistra.fr'];
const VDB = 'J/ApJ/831/134';
const REVIEW = '2606.19952';
const BLACKCAT = { by: 'Corral-Santana', bib: '2016A&A...587A..61C' }; // the review's reference when a cell names none
const REVIEW_REF = { by: 'Marcel', bib: '2026SSRv..222...80M' };
const COMPILATION = { by: 'van den Bosch', bib: '2016ApJ...831..134V' };

async function get(url, as = 'text') {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return as === 'buffer' ? Buffer.from(await res.arrayBuffer()) : res.text();
}

// ---------- 1. Centres of galaxies ----------
async function vizier(table) {
  let last;
  for (const host of VIZIER.flatMap((h) => [h, h, h])) { // the service sometimes answers with an empty file: up to three tries each
    try {
      const text = await get(`${host}/viz-bin/asu-tsv?-source=${VDB}/${table}&-out.max=unlimited&-out.all`);
      // Column names, a line of units, a line of dashes, then the rows.
      const lines = text.split('\n').filter((l) => !l.startsWith('#'));
      const rule = lines.findIndex((l) => /^-+(\t-+)*\s*$/.test(l));
      const head = rule > 1 ? lines[rule - 2].split('\t').map((h) => h.trim()) : [];
      if (!head.includes(table === 'refs' ? 'BibCode' : 'Name')) throw new Error(`${table}: not in the expected form`);
      const rights = (/rights_uri=(\S+)/.exec(text) || [])[1] || null;
      return { host, rights, rows: lines.slice(rule + 1).filter((l) => l.trim()).map((l) => Object.fromEntries(l.split('\t').map((c, i) => [head[i], c.trim()]))) };
    } catch (e) { last = e; console.warn(`${host}: ${e.message}`); }
  }
  throw last;
}
const num = (s) => (s === '' || s == null || !Number.isFinite(Number(s)) ? null : Number(s));
const sig = (v, d = 4) => Number(v.toPrecision(d));

// "NGC0221" → "NGC 221", "Mrk0110" → "Mrk 110", "3C390.3" → "3C 390.3". Names as astronomers write them.
function galaxyName(raw, simbad) {
  if (/^NAME /.test(simbad)) return simbad.slice(5);
  let m;
  if ((m = /^(NGC|IC|UGC|Mrk|Ark|Arp|Fairall)0*(\d+[A-Z]?)$/.exec(raw))) return `${m[1]} ${m[2]}`;
  if ((m = /^NGC0*(\d+)\(([NS])\)$/.exec(raw))) return `NGC ${m[1]} ${m[2]}`; // one of two nuclei
  if ((m = /^(ESO|SBS|Henize)(\d.*)$/.exec(raw))) return `${m[1]} ${m[2]}`;
  if ((m = /^3C(\d.*)$/.exec(raw))) return `3C ${m[1]}`;
  if ((m = /^(PG|H)(\d{4}[+-]\d+)$/.exec(raw))) return `${m[1]} ${m[2]}`;
  if ((m = /^1RXSJ(.*)$/.exec(raw))) return `1RXS J${m[1]}`;
  if ((m = /^Zw(\d.*)$/.exec(raw))) return `Zw ${m[1]}`;
  if ((m = /^A(\d+)BCG$/.exec(raw))) return `Abell ${m[1]} BCG`;
  return raw;
}

const vt = await vizier('table2'), v3 = await vizier('table3'), vr = await vizier('refs');
if (vt.rows.length < 200 || v3.rows.length < 25 || vr.rows.length < 100) throw new Error('the compilation is not complete');
const refOf = new Map(vr.rows.map((r) => [r.Ref, r]));
const held = [], leftOut = [];
// "32,60" or "84,95;46": each reference that gave the mass. One the compilation does not list is cited through it.
function refs(code, name) {
  return code.split(/[,;]/).map((c) => c.trim()).filter(Boolean).map((c) => {
    const r = refOf.get(c);
    if (r && r.BibCode) return { by: r.Auth.replace(/ et al\.$/, '').replace(/ & .*/, ''), bib: r.BibCode };
    if (r) return { by: r.Auth.replace(/ et al\.$/, ''), note: r.Comm || 'no reference code' };
    held.push([name, 'mass source', `reference ${c} is not in the compilation's list; cited through the compilation`, c]);
    return { ...COMPILATION, note: `its reference ${c}` };
  });
}
const METHOD = { star: 'stars', stars: 'stars', gas: 'gas', CO: 'cold-gas', maser: 'maser', reverb: 'echo' };
const centres = [];
for (const [table, set] of [['table2', vt], ['table3', v3]]) {
  for (const r of set.rows) {
    const x = num(r.logBHMass), up = num(r.E_logBHMass), down = num(r.e_logBHMass);
    const name = galaxyName(r.Name, r.SimbadName || '');
    if (x == null || up == null || down == null) { held.push([name, 'mass', 'incomplete in the source', r.logBHMass]); continue; }
    if (down >= x) { leftOut.push([name, 'upper limit only']); continue; } // the margin reaches zero mass
    const dist = num(r.Dist);
    if (!dist) { if (r.Name !== 'MW') held.push([name, 'distance', 'none in the source', r.Dist]); if (r.Name !== 'MW') continue; }
    const v = 10 ** x;
    centres.push({
      key: `vdb:${r.Name}`, table, family: 'centre', name, host: name, own: false,
      also: [...new Set([r.Name, r.SimbadName && !r.SimbadName.startsWith('NAME ') ? r.SimbadName : null])].filter((a) => a && a !== name),
      ra: num(r._RA), dec: num(r._DE),
      dist: dist ? { v: dist, ...(num(r.e_Dist) ? { m: num(r.e_Dist), p: num(r.e_Dist) } : {}), unit: 'Mpc', src: [COMPILATION] } : null,
      mass: { v: sig(v), p: sig(10 ** (x + up) - v, 3), m: sig(v - 10 ** (x - down), 3), log: [x, up, down], src: refs(r.Refs, name) },
      method: METHOD[r.Meth] || r.Meth,
    });
  }
}
// One black hole, one record: when the compilation lists a galaxy twice, the narrower measurement is kept.
const byName = new Map();
for (const c of centres) {
  const o = byName.get(c.key);
  const width = (x) => x.mass.log[1] + x.mass.log[2];
  if (!o) { byName.set(c.key, c); continue; }
  const [keep, drop] = width(c) < width(o) ? [c, o] : [o, c];
  keep.other = [...(keep.other || []), { mass: drop.mass, method: drop.method }];
  byName.set(c.key, keep);
}

// ---------- 2. Black holes born from stars ----------
// The paper's source is a gzip'd tar file: read the two files needed straight from it.
function untar(buf) {
  const out = new Map();
  for (let at = 0; at + 512 <= buf.length;) {
    const name = buf.toString('utf8', at, at + 100).replace(/\0.*$/s, '');
    if (!name) break;
    const size = parseInt(buf.toString('utf8', at + 124, at + 136).replace(/\0.*$/s, '').trim() || '0', 8);
    out.set(name.replace(/^\.\//, ''), buf.subarray(at + 512, at + 512 + size));
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}
const meta = await get(`https://export.arxiv.org/api/query?id_list=${REVIEW}`);
const version = (new RegExp(`abs/${REVIEW.replace('.', '\\.')}(v\\d+)`).exec(meta) || [])[1];
if (!version) throw new Error('arXiv does not list the review');
const tar = untar(gunzipSync(await get(`https://arxiv.org/e-print/${REVIEW}${version}`, 'buffer')));
const tex = tar.get('main.tex')?.toString('utf8'), bibtex = tar.get('sn-bibliography.bib')?.toString('utf8');
if (!tex || !bibtex) throw new Error('the review source is not in the expected form');

// LaTeX accents in names: {\\'a} → á, {\\~n} → ñ, {\\"o} → ö.
const ACCENT = { "'": '\u0301', '~': '\u0303', '"': '\u0308', '`': '\u0300', '^': '\u0302' };
const latex = (s) => s.replace(/\\([`'"^~])\{?\\?(\w)\}?/g, (_, a, c) => (c === 'i' ? 'ı' : c) + ACCENT[a]).replace(/ı\u0301/g, 'í').normalize('NFC').replace(/[{}]/g, '').replace(/~/g, ' ').trim();
// The bibliography: cite key → first author and reference code (bibcode).
const bib = new Map();
for (const entry of bibtex.split(/\n@/).slice(1)) {
  const key = (/^\w+\{([^,]+),/.exec(entry) || [])[1];
  const ads = (/adsurl\s*=\s*\{[^}]*\/abs\/([^}\s]+)\}/.exec(entry) || [])[1];
  const authors = (/author\s*=\s*\{(.*?)\},?\s*\n/s.exec(entry) || [])[1];
  if (key) bib.set(key, { by: authors ? latex(authors.split(/\s+and\s+/)[0].split(',')[0]) : null, bib: ads ? decodeURIComponent(ads) : /^\d{4}\S{15}$/.test(key) ? key : null });
}
const block = (/\\label\{tab:BHXBs\}[\s\S]*?\\end\{table\}/.exec(tex) || [])[0];
if (!block) throw new Error('Table 1 of the review was not found');
// "[30]~\citet{MillerJones2021}" → 30 → MillerJones2021
const numbered = new Map([...block.matchAll(/\[(\d+)\]~\\citet\{([^}]+)\}/g)].map((m) => [m[1], m[2]]));
const ALIASES = Object.fromEntries([...block.slice(block.indexOf('Alternative names')).matchAll(/\$\^([a-f])\$([^,$.]+(?: or [^,$.]+)?)/g)].map((m) => [m[1], m[2].split(' or ').map((s) => s.trim().replace(/~/g, ' '))]));
const cite = (key) => {
  const b = bib.get(key);
  if (!b || !b.bib) throw new Error(`reference ${key} has no code in the review's bibliography`);
  return { by: b.by, bib: b.bib };
};
// One cell: "21.2$\pm$2.2\reftab{ii,30}" → { v: 21.2, m: 2.2, p: 2.2, src: [...] }
function cell(raw, name, field) {
  const marks = [...raw.matchAll(/\\reftab\{([^}]+)\}/g)].flatMap((m) => m[1].split(','));
  let s = raw.replace(/\\reftab\{[^}]+\}/g, '').replace(/\$\^[a-z]\$/g, '').trim();
  const nums = marks.filter((m) => /^\d+$/.test(m));
  const notes = marks.filter((m) => !/^\d+$/.test(m));
  if (notes.includes('v')) { held.push([name, field, 'not measured: estimated from the kind of star', s.replace(/\$\\lesssim\s*/, '≲ ').replace(/\$/g, '')]); return null; }
  const src = nums.length ? nums.map((n) => { if (!numbered.has(n)) throw new Error(`reference [${n}] is not listed`); return cite(numbered.get(n)); }) : notes.includes('iii') ? [{ ...REVIEW_REF, note: 'Gaia DR3' }] : [BLACKCAT];
  const out = { src };
  let m;
  s = s.replace(/\s+/g, '');
  if ((m = /^\$\\(sim|gtrsim|lesssim|leq|geq)\$|^\$([<>])\$/.exec(s))) {
    const w = m[1] || m[2];
    if (w === 'sim') out.approx = true;
    if (w === 'gtrsim' || w === 'geq' || w === '>') out.lim = -1;
    if (w === 'lesssim' || w === 'leq' || w === '<') out.lim = 1;
    if (w === 'gtrsim' || w === 'lesssim') out.approx = true;
    s = s.slice(m[0].length);
  }
  if ((m = /^([\d.]+)--([\d.]+)$/.exec(s))) return { lo: Number(m[1]), hi: Number(m[2]), ...out };
  if ((m = /^([\d.]+)(?:\$\\pm\$([\d.]+))?$/.exec(s))) return { v: Number(m[1]), ...(m[2] ? { m: Number(m[2]), p: Number(m[2]) } : {}), ...out };
  throw new Error(`cannot read ${field} of ${name}: ${raw}`);
}
const lines = block.split('\n').filter((l) => /\\\\\s*$/.test(l) && /&/.test(l) && !/^(Object|&)/.test(l.trim()));
const stars = [];
let massive = true; // the table lists the high-mass X-ray binaries first, then a rule, then the low-mass ones
for (const raw of block.split('\n')) {
  if (/^\\hline\s*$/.test(raw.trim()) && stars.length) massive = false;
  if (!lines.includes(raw)) continue;
  const cols = raw.replace(/\\\\\s*$/, '').split('&').map((c) => c.trim());
  if (cols.length !== 6) throw new Error(`unexpected row: ${raw}`);
  const alias = (/\$\^([a-f])\$/.exec(cols[0]) || [])[1];
  const name = cols[0].replace(/\\reftab\{[^}]+\}/g, '').replace(/\$\^[a-f]\$/, '').replace(/~/g, ' ').replace(/--/g, '-').trim();
  const where = /^LMC/.test(name) ? 'lmc' : /^M33/.test(name) ? 'm_033' : 'mw';
  const o = { key: `xrb:${name}`, family: 'star', name, own: true, also: alias ? ALIASES[alias] : [], where, feeds: true, companion_kind: massive ? 'massive' : 'small' };
  o.period = cell(cols[1], name, 'period'); if (o.period) o.period.unit = 'd';
  o.dist = cell(cols[2], name, 'distance'); if (o.dist) o.dist.unit = 'kpc';
  o.mass = cell(cols[3], name, 'mass');
  o.companion = cell(cols[4], name, 'companion mass');
  o.method = 'companion';
  if (!o.mass) throw new Error(`${name} has no mass`);
  stars.push(o);
}
if (stars.length < 20) throw new Error(`only ${stars.length} rows read from the review's table`);

// ---------- 3. By hand, from the discovery papers ----------
const GRAVITY = { by: 'GRAVITY Collaboration', bib: '2022A&A...657L..12G' };
const EHT = { by: 'Event Horizon Telescope Collaboration', bib: '2019ApJ...875L...6E' };
const hand = [
  // Sagittarius A*: registered by hand as OMN-OBJ-00000008; the same values as its page.
  { key: 'mw', replaces: 'vdb:MW', family: 'centre', name: 'Sagittarius A*', own: true, also: ['Sgr A*'], where: 'mw', host: 'Milky Way',
    dist: { v: 8.277, m: 0.009, p: 0.009, unit: 'kpc', src: [GRAVITY] }, mass: { v: 4.297e6, m: 0.012e6, p: 0.012e6, src: [GRAVITY] }, method: 'orbits' },
  // M87*: the first black hole photographed. Mass and distance from the Event Horizon Telescope (paper VI).
  { key: 'm87', replaces: 'vdb:NGC4486', family: 'centre', name: 'M87*', own: true, also: ['NGC 4486', 'M87', 'Messier 87', 'Virgo A'], host: 'M87',
    dist: { v: 16.8, m: 0.7, p: 0.8, unit: 'Mpc', src: [EHT] }, mass: { v: 6.5e9, m: 0.7e9, p: 0.7e9, parts: [0.2e9, 0.7e9], src: [EHT] }, method: 'shadow' },
  // Gaia BH1, BH2, BH3: quiet black holes found by the motion of their companion star in Gaia's measurements.
  { key: 'gaia-bh1', family: 'star', name: 'Gaia BH1', own: true, also: [], where: 'mw', feeds: false, companion_kind: 'sunlike',
    dist: { v: 0.48, unit: 'kpc', src: [{ by: 'El-Badry', bib: '2023MNRAS.518.1057E' }] }, mass: { v: 9.62, m: 0.18, p: 0.18, src: [{ by: 'El-Badry', bib: '2023MNRAS.518.1057E' }] },
    period: { v: 185.6, unit: 'd', src: [{ by: 'El-Badry', bib: '2023MNRAS.518.1057E' }] }, companion: { v: 0.93, src: [{ by: 'El-Badry', bib: '2023MNRAS.518.1057E' }] }, method: 'gaia' },
  { key: 'gaia-bh2', family: 'star', name: 'Gaia BH2', own: true, also: [], where: 'mw', feeds: false, companion_kind: 'giant',
    dist: { v: 1.16, unit: 'kpc', src: [{ by: 'El-Badry', bib: '2023MNRAS.521.4323E' }] }, mass: { v: 8.9, m: 0.3, p: 0.3, src: [{ by: 'El-Badry', bib: '2023MNRAS.521.4323E' }] },
    period: { v: 1277, unit: 'd', src: [{ by: 'El-Badry', bib: '2023MNRAS.521.4323E' }] }, companion: { v: 1, approx: true, src: [{ by: 'El-Badry', bib: '2023MNRAS.521.4323E' }] }, method: 'gaia' },
  { key: 'gaia-bh3', family: 'star', name: 'Gaia BH3', own: true, also: [], where: 'mw', feeds: false, companion_kind: 'giant',
    dist: { v: 0.59, unit: 'kpc', src: [{ by: 'Gaia Collaboration', bib: '2024A&A...686L...2G' }] }, mass: { v: 32.7, m: 0.82, p: 0.82, src: [{ by: 'Gaia Collaboration', bib: '2024A&A...686L...2G' }] },
    period: { v: 11.6, unit: 'yr', src: [{ by: 'Gaia Collaboration', bib: '2024A&A...686L...2G' }] }, method: 'gaia' },
];
for (const h of hand.filter((x) => x.replaces)) {
  const old = byName.get(h.replaces);
  if (h.replaces === 'vdb:MW' && !old) throw new Error('the compilation no longer lists the Milky Way');
  if (old) { byName.delete(h.replaces); if (h.key === 'm87') { h.ra = old.ra; h.dec = old.dec; h.other = [{ mass: old.mass, method: old.method }]; } }
}

// ---------- 3. Born from a collision ----------
// The confident detections of gravitational waves (GWOSC, catalogue "GWTC": LIGO, Virgo and KAGRA). Each one is two
// black holes that merged into one; the record is the one left. Rule: both bodies weigh more than 3 Suns even at the
// low end of their measurement, so neither can be a neutron star. Detections without masses in the list are left out.
// GWOSC is read directly; if it does not answer from here, through Omniarch's administrator reader on Cloudflare.
async function gwosc(url) {
  try { return JSON.parse(await get(url)); } catch (direct) {
    const token = (await readFile(new URL('../.admin-token', import.meta.url), 'utf8').catch(() => '')).trim();
    if (!token) throw direct;
    const res = await fetch(`https://omniarch.space/api/v1/admin/gwosc?u=${encodeURIComponent(url)}`, { method: 'POST', headers: { ...UA, authorization: `Bearer ${token}` } });
    const r = await res.json();
    if (!res.ok || r.status !== 200) throw new Error(`GWOSC through Omniarch answered ${r.status || res.status}: ${r.detail || ''}`);
    return JSON.parse(r.body);
  }
}
const GW = 'https://gwosc.org/eventapi/json/GWTC/';
const events = Object.values((await gwosc(GW)).events || {});
if (events.length < 200) throw new Error(`only ${events.length} detections in GWOSC's list`);
const gwValue = (e, k, unit) => (e[k] == null ? null : { v: e[k], ...(e[`${k}_lower`] != null ? { m: Math.abs(e[`${k}_lower`]) } : {}), ...(e[`${k}_upper`] != null ? { p: e[`${k}_upper`] } : {}), ...(unit ? { unit } : {}) });
// "GW150914" → 2015-09-14; "GW250120_042414" → 2025-01-20T04:24:14Z: the moment the wave reached Earth.
const gwWhen = (name) => { const m = /^GW(\d\d)(\d\d)(\d\d)(?:_(\d\d)(\d\d)(\d\d))?/.exec(name); return m ? `20${m[1]}-${m[2]}-${m[3]}${m[4] ? `T${m[4]}:${m[5]}:${m[6]}Z` : ''}` : null; };
const collisions = [], noMass = [];
for (const e of events.sort((a, b) => a.commonName.localeCompare(b.commonName))) {
  const name = e.commonName;
  if (e.final_mass_source == null || e.mass_1_source == null || e.mass_2_source == null || e.redshift == null) { noMass.push(name); continue; }
  const low2 = e.mass_2_source - Math.abs(e.mass_2_source_lower || 0);
  if (low2 <= 3) { leftOut.push([name, 'one of the two may be a neutron star']); continue; }
  const page = `https://gwosc.org/eventapi/html/${e['catalog.shortName']}/${name}/v${e.version}/`;
  const src = [{ by: 'LIGO, Virgo and KAGRA', url: page, note: e['catalog.shortName'] }];
  collisions.push({
    key: `gw:${name}`, family: 'merger', name, own: true, also: [], when: gwWhen(name), catalogue: e['catalog.shortName'],
    mass: { ...gwValue(e, 'final_mass_source'), src },
    parts: [{ ...gwValue(e, 'mass_1_source'), src }, { ...gwValue(e, 'mass_2_source'), src }],
    dist: { ...gwValue(e, 'redshift', 'z'), src }, lum: { ...gwValue(e, 'luminosity_distance', 'Mpc'), src },
    method: 'waves',
  });
}
if (collisions.length < 150) throw new Error(`only ${collisions.length} collisions passed the rule`);

// ---------- the copy ----------
const about = (x) => distLy(x); // light-years: for a collision, the years its wave travelled
const objects = [...byName.values(), ...stars, ...hand.map(({ replaces, ...h }) => h), ...collisions].map(({ table, ...o }) => o);
const seen = new Set();
for (const o of objects) { if (seen.has(o.name)) throw new Error(`two records named ${o.name}`); seen.add(o.name); }
objects.sort((a, b) => about(a.dist) - about(b.dist) || a.key.localeCompare(b.key));

const snapshot = {
  sources: {
    centres: { name: 'van den Bosch (2016), Unification of the fundamental plane and super massive black hole masses', bib: COMPILATION.bib, doi: '10.3847/0004-637X/831/2/134', data: `${vt.host}/viz-bin/VizieR?-source=${VDB}`, tables: ['table2', 'table3', 'refs'], rights: vt.rights, positions: 'SIMBAD, added by VizieR (CDS)' },
    stars: { name: 'Marcel et al. (2026), Accreting stellar-mass black holes, Table 1', bib: REVIEW_REF.bib, doi: '10.1007/s11214-026-01331-5', arxiv: `https://arxiv.org/abs/${REVIEW}${version}` },
    collisions: { name: 'GWOSC: LIGO, Virgo and KAGRA, cumulative catalogue of confident detections (GWTC)', url: GW, page: 'https://gwosc.org/eventapi/html/GWTC/', licence: 'GWOSC data: CC BY 4.0', rule: 'Both bodies above 3 Suns at the low end of their measurement.', without_masses: noMass.length },
    hand: 'Sagittarius A* (GRAVITY Collaboration 2022), M87* (Event Horizon Telescope Collaboration 2019), Gaia BH1 and BH2 (El-Badry et al. 2023), Gaia BH3 (Gaia Collaboration 2024): values from each paper\'s summary.',
  },
  retrieved: new Date().toISOString().slice(0, 10),
  scope: 'Black holes whose mass has been measured: at the centres of galaxies (a 2016 compilation), born from stars in the Milky Way and two nearby galaxies (a 2026 review), five added by hand from their papers, and those born from a collision of two black holes, caught as gravitational waves (GWOSC). Upper limits and possible neutron stars are left out.',
  objects, left_out: leftOut.sort((a, b) => a[0].localeCompare(b[0])), held,
};
await writeFile(OUT, JSON.stringify(snapshot) + '\n');
const fam = (f) => objects.filter((o) => o.family === f).length;
console.log(`black holes: ${objects.length} (centres ${fam('centre')}, from stars ${fam('star')}, from collisions ${fam('merger')}) · left out ${leftOut.length} · held ${held.length} · review ${version}`);
