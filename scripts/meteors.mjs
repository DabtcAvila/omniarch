// Meteor showers: a dated copy, content/meteors.json, of the established showers of the IAU Meteor Data Center
// (Jenniskens et al. 2020; Jopek & Kaňuchová 2017). Each shower has several solutions, one per study; the one with
// the most meteors is kept, and its parent body is taken from any of them. The constellation of each radiant comes
// from the official boundaries (Roman 1987, VizieR VI/42).
// Run: npm run meteors   (then build and deploy)
import { writeFile } from 'node:fs/promises';
import { constellationOf } from '../src/constellation.mjs';

const UA = { 'user-agent': 'omniarch-observatory/1.0' };
const OUT = new URL('../content/meteors.json', import.meta.url);
const MDC = 'https://www.ta3.sk/IAUC22DB/MDC2022/';
const FILE = `${MDC}Etc/streamestablisheddata${new Date().getUTCFullYear()}.txt`;
const get = async (url) => { const r = await fetch(url, { headers: UA }); if (!r.ok) throw new Error(`${url} answered ${r.status}`); return Buffer.from(await r.arrayBuffer()).toString('latin1'); };
const num = (s) => (s == null || s.trim() === '' || !Number.isFinite(Number(s)) ? null : Number(s));

let text;
try { text = await get(FILE); } catch { text = await get(`${MDC}Etc/streamestablisheddata${new Date().getUTCFullYear() - 1}.txt`); }
const updated = (/Last update: ([^(]+?)\s+\(/.exec(text) || [])[1] || null;
// Columns: LP, IAUNo, AdNo, Code, s, date, name, activity, LoSb, LoSe, LoS, Ra, De, dRa, dDe, Vg, …, N (28), …, Origin (31), …, References (35).
const rows = text.split('\n').filter((l) => l.startsWith('"')).map((l) => l.split('|').map((c) => c.replace(/^"|"$/g, '').trim()));
const bounds = await (async () => {
  const t = await get('https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=VI/42/data&-out=RA_low,RA_up,DE_low,const&-out.max=unlimited');
  const lines = t.split('\n').filter((l) => !l.startsWith('#')), rule = lines.findIndex((l) => /^-+(\t-+)*\s*$/.test(l));
  return lines.slice(rule + 1).filter((l) => l.trim()).map((l) => { const c = l.split('\t'); return { lo: Number(c[0]), hi: Number(c[1]), de: Number(c[2]), con: c[3].trim() }; });
})();
if (bounds.length < 350) throw new Error('the constellation boundaries were not read');

const byShower = new Map();
for (const r of rows) {
  if (r[4] !== '1') continue; // established showers only
  const key = r[1];
  (byShower.get(key) || byShower.set(key, []).get(key)).push(r);
}
const showers = [];
for (const [no, list] of byShower) {
  const best = list.filter((r) => num(r[10]) != null && num(r[11]) != null).sort((a, b) => (num(b[28]) || 0) - (num(a[28]) || 0))[0];
  if (!best) continue;
  const span = list.find((r) => num(r[8]) != null && num(r[9]) != null && r === best) || list.filter((r) => num(r[8]) != null && num(r[9]) != null).sort((a, b) => (num(b[28]) || 0) - (num(a[28]) || 0))[0];
  const parents = list.map((r) => r[31]).filter((x) => x && !/^-+$/.test(x));
  const parent = parents.sort((a, b) => parents.filter((x) => x === b).length - parents.filter((x) => x === a).length)[0] || null;
  const ref = (/href='([^']+)'[^>]*>([^<]+)</.exec(best[35]) || []);
  const ra = num(best[11]), dec = num(best[12]);
  showers.push({
    no: Number(no), code: best[3], name: best[6], peak_sun: num(best[10]), from_sun: span ? num(span[8]) : null, to_sun: span ? num(span[9]) : null,
    ra, dec, con: constellationOf(bounds, ra, dec), speed_km_s: num(best[15]), meteors: num(best[28]), parent,
    source: ref[1] ? { name: ref[2].trim(), url: ref[1] } : { name: best[35].replace(/<[^>]+>/g, '').trim(), url: null },
  });
}
showers.sort((a, b) => a.peak_sun - b.peak_sun);
if (showers.length < 80) throw new Error(`only ${showers.length} established showers read`);

await writeFile(OUT, JSON.stringify({
  source: { name: 'IAU Meteor Data Center: established meteor showers', url: MDC, file: FILE, updated, cite: 'Jenniskens et al. (2020), Planetary and Space Science 182, 104821; Jopek & Kaňuchová (2017), Planetary and Space Science 143, 3' },
  retrieved: new Date().toISOString().slice(0, 10),
  scope: 'Every established meteor shower. For each, the solution with the most meteors; its parent body from any solution.',
  showers,
}) + '\n');
console.log(`showers: ${showers.length} · with a parent body: ${showers.filter((s) => s.parent).length} · with an activity span: ${showers.filter((s) => s.from_sun != null).length}`);
