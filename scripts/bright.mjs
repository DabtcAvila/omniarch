// Stars seen with the naked eye: a dated copy, content/bright.json, from three public tables.
//   Yale Bright Star Catalogue, 5th edition (Hoffleit & Warren 1991, VizieR V/50): every star brighter than
//     magnitude 6.0 (about the faintest seen with the naked eye under a dark sky): position, brightness, colour, type.
//   Hipparcos, new reduction (van Leeuwen 2007, VizieR I/311): the parallax, from which the distance comes.
//     Matched by position (within one arcminute) and brightness (within one magnitude).
//   IAU Catalog of Star Names (IAU Working Group on Star Names): the official proper names, matched by HD number.
//   Constellation boundaries (Roman 1987, VizieR VI/42): the constellation of each star, from its position.
// Run: npm run bright   (then build and deploy; the daily update loads the copy into the database)
import { writeFile } from 'node:fs/promises';

const UA = { 'user-agent': 'omniarch-atlas/1.0' };
const OUT = new URL('../content/bright.json', import.meta.url);
const VIZIER = ['https://vizier.cfa.harvard.edu', 'https://vizier.cds.unistra.fr'];
const CSN = 'https://www.pas.rochester.edu/~emamajek/WGSN/IAU-CSN.txt';
const get = async (url) => { const r = await fetch(url, { headers: UA }); if (!r.ok) throw new Error(`${url} answered ${r.status}`); return r.text(); };
const num = (s) => (s == null || s.trim() === '' || !Number.isFinite(Number(s)) ? null : Number(s));

// VizieR as tab-separated text: column names, units, dashes, rows. The service sometimes answers with an empty file.
async function vizier(source, cols, filter) {
  let last;
  for (const host of VIZIER.flatMap((h) => [h, h, h])) {
    try {
      const text = await get(`${host}/viz-bin/asu-tsv?-source=${source}&-out=${cols}&${filter}&-out.max=unlimited`);
      const lines = text.split('\n').filter((l) => !l.startsWith('#'));
      const rule = lines.findIndex((l) => /^-+(\t-+)*\s*$/.test(l));
      if (rule < 2) throw new Error(`${source}: not in the expected form`);
      const head = lines[rule - 2].split('\t').map((h) => h.trim());
      const rows = lines.slice(rule + 1).filter((l) => l.trim()).map((l) => Object.fromEntries(l.split('\t').map((c, i) => [head[i], c])));
      rows.cites = (/cites=bibcode:(\S+)/.exec(text) || [])[1] || null;
      return rows;
    } catch (e) { last = e; console.warn(`${host}: ${e.message}`); }
  }
  throw last;
}

const bsc = await vizier('V/50/catalog', 'HR,Name,HD,RAJ2000,DEJ2000,Vmag,B-V,SpType', 'Vmag=%3C6.0');
const hip = await vizier('I/311/hip2', 'HIP,RArad,DErad,Plx,e_Plx,Hpmag', 'Hpmag=%3C7.5');
const bounds = (await vizier('VI/42/data', 'RA_low,RA_up,DE_low,const', '-out.all')).map((r) => ({ lo: Number(r.RA_low), hi: Number(r.RA_up), de: Number(r.DE_low), con: r.const.trim() }));
if (bounds.length < 350) throw new Error(`only ${bounds.length} constellation boundaries read`);
// The constellation of a position: the official boundaries (Delporte 1930) are drawn for the equinox of 1875,
// so the position is first carried back to 1875 (precession, IAU 1976 angles), then the table is read in order.
const D2R = Math.PI / 180, AS = D2R / 3600;
function constellation(ra, dec) {
  const T = -1.25, z1 = (2306.2181 * T + 0.30188 * T * T + 0.017998 * T ** 3) * AS, z2 = (2306.2181 * T + 1.09468 * T * T + 0.018203 * T ** 3) * AS, th = (2004.3109 * T - 0.42665 * T * T - 0.041833 * T ** 3) * AS;
  const a = ra * D2R, d = dec * D2R;
  const A = Math.cos(d) * Math.sin(a + z1), B = Math.cos(th) * Math.cos(d) * Math.cos(a + z1) - Math.sin(th) * Math.sin(d), C = Math.sin(th) * Math.cos(d) * Math.cos(a + z1) + Math.cos(th) * Math.sin(d);
  let h = ((Math.atan2(A, B) + z2) / D2R) / 15; if (h < 0) h += 24;
  const dd = Math.asin(C) / D2R;
  const row = bounds.find((r) => dd >= r.de && h >= r.lo && h < r.hi);
  return row ? row.con : null;
}
if (bsc.length < 4500 || hip.length < 9000) throw new Error(`tables too small: ${bsc.length} bright stars, ${hip.length} Hipparcos stars`);

// "06 45 08.9" → degrees.
const sexa = (s, hours) => { const p = s.trim().split(/\s+/).map(Number); if (p.length < 3 || p.some((x) => !Number.isFinite(x))) return null; const sign = /^-/.test(s.trim()) ? -1 : 1; return sign * (Math.abs(p[0]) + p[1] / 60 + p[2] / 3600) * (hours ? 15 : 1); };
// Hipparcos stars on a grid of one degree, to find neighbours quickly.
const grid = new Map();
for (const h of hip) {
  const ra = num(h.RArad), dec = num(h.DErad);
  if (ra == null || dec == null) continue;
  const k = `${Math.floor(dec)}`;
  (grid.get(k) || grid.set(k, []).get(k)).push({ hip: Number(h.HIP), ra, dec, plx: num(h.Plx), e: num(h.e_Plx), hp: num(h.Hpmag) });
}
const near = (ra, dec, v) => {
  let best = null, bestD = 1 / 60; // one arcminute
  for (const k of [Math.floor(dec) - 1, Math.floor(dec), Math.floor(dec) + 1]) {
    for (const h of grid.get(`${k}`) || []) {
      const d = Math.hypot((h.ra - ra) * Math.cos((dec * Math.PI) / 180), h.dec - dec);
      if (d < bestD && (h.hp == null || v == null || Math.abs(h.hp - v) < 1)) { best = h; bestD = d; }
    }
  }
  return best;
};

// IAU names, by HD number.
const names = new Map();
for (const line of (await get(CSN)).split('\n')) {
  if (!line.trim() || /^[#$]/.test(line)) continue;
  const w = line.trim().split(/\s+/);
  // Name/ASCII, Name/Diacritics, Designation (two words), ID, ID, Con, #, WDS, mag, band, HIP, HD, RA, Dec, Date
  const date = w.find((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)), di = w.indexOf(date);
  const hd = w[di - 3];
  // The name with its accents is the second column, fixed width (characters 18 to 36): names can have spaces.
  if (/^\d+$/.test(hd)) names.set(Number(hd), { name: line.slice(18, 36).trim(), adopted: date });
}
if (names.size < 300) throw new Error(`only ${names.size} IAU names read`);

const stars = [], held = [];
for (const s of bsc) {
  const v = num(s.Vmag), ra = sexa(s.RAJ2000, true), dec = sexa(s.DEJ2000, false);
  if (v == null || ra == null || dec == null) { held.push([`HR ${s.HR.trim()}`, 'record', 'no position or brightness', s.Vmag]); continue; }
  const hd = num(s.HD), h = near(ra, dec, v), iau = hd ? names.get(hd) : null;
  const star = { hr: Number(s.HR), hd, name: s.Name.trim() || null, con: constellation(ra, dec), ra: Number(ra.toFixed(5)), dec: Number(dec.toFixed(5)), v, bv: num(s['B-V']), sp: s.SpType.trim() || null };
  // A check of the boundaries: a star whose designation names its constellation must fall inside it.
  const named = /([A-Z][A-Za-z]{2})$/.exec(star.name || '');
  if (named && named[1].toLowerCase() !== (star.con || '').toLowerCase()) throw new Error(`${star.name} falls in ${star.con}: the boundaries were read wrong`);
  if (iau) star.iau = iau;
  if (h) { star.hip = h.hip; if (h.plx != null) star.plx = { v: h.plx, e: h.e }; }
  stars.push(star);
}
stars.sort((a, b) => a.v - b.v || a.hr - b.hr);
const withPlx = stars.filter((s) => s.plx).length;
if (withPlx < stars.length * 0.9) throw new Error(`only ${withPlx} of ${stars.length} matched a Hipparcos parallax: refusing to write`);

await writeFile(OUT, JSON.stringify({
  sources: {
    stars: { name: 'Yale Bright Star Catalogue, 5th edition (Hoffleit & Warren 1991)', bib: bsc.cites, data: `${VIZIER[0]}/viz-bin/VizieR?-source=V/50` },
    parallax: { name: 'Hipparcos, the new reduction (van Leeuwen 2007)', bib: hip.cites, data: `${VIZIER[0]}/viz-bin/VizieR?-source=I/311` },
    constellations: { name: 'Constellation boundaries (Roman 1987, from Delporte 1930)', bib: (await vizier('VI/42/data', 'const', '-out.max=1')).cites, data: `${VIZIER[0]}/viz-bin/VizieR?-source=VI/42` },
    names: { name: 'IAU Catalog of Star Names (IAU Working Group on Star Names)', url: 'https://www.iau.org/public/themes/naming_stars/', data: CSN, licence: 'IAU products: CC BY' },
  },
  retrieved: new Date().toISOString().slice(0, 10),
  scope: 'Every star of the Yale Bright Star Catalogue brighter than magnitude 6.0, about the faintest seen with the naked eye under a dark sky. Distance from the Hipparcos parallax, matched within one arcminute and one magnitude.',
  stars, held,
}) + '\n');
console.log(`stars: ${stars.length} · with a Hipparcos parallax: ${withPlx} · with an IAU name: ${stars.filter((s) => s.iau).length} · constellations: ${new Set(stars.map((s) => s.con)).size} · held: ${held.length} · cites: ${bsc.cites} ${hip.cites}`);
