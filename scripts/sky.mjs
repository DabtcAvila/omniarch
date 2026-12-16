// Calendar of the sky: eclipses and phases of the Moon, as a dated copy, content/sky.json, from NASA's eclipse site
// (Fred Espenak, NASA Goddard Space Flight Center). "Permission is freely granted to reproduce this data when
// accompanied by an acknowledgment."
//   Solar and lunar eclipses, 2021–2040: date, time of greatest eclipse, kind, duration, where it can be seen.
//   Phases of the Moon, 2026–2040: new, first quarter, full and last quarter, in Universal Time.
// Run: npm run sky   (then build and deploy)
import { writeFile } from 'node:fs/promises';

const UA = { 'user-agent': 'omniarch-observatory/1.0' };
const OUT = new URL('../content/sky.json', import.meta.url);
const SITE = 'https://eclipse.gsfc.nasa.gov';
const get = async (url) => { const r = await fetch(url, { headers: UA }); if (!r.ok) throw new Error(`${url} answered ${r.status}`); return Buffer.from(await r.arrayBuffer()).toString('latin1'); };
const cell = (c) => c.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const MONTHS = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };

// 1. Eclipses: one row per eclipse in each decade table.
async function eclipses(kind, decade) {
  const url = `${SITE}/${kind}decade/${kind}decade${decade}.html`;
  const t = await get(url);
  const out = [];
  for (const r of t.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const c = [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((x) => cell(x[1]));
    const m = /^(\d{4}) (\w{3}) (\d{2})$/.exec(c[0] || '');
    if (!m || c.length < 7) continue;
    const e = { sun: kind === 'SE', date: `${m[1]}-${MONTHS[m[2]]}-${m[3]}`, td: c[1], type: c[2], saros: Number(c[3]), magnitude: Number(c[4]), duration: c[5] === '-' ? null : c[5], where: c[6], table: url };
    out.push(e);
  }
  if (out.length < 15) throw new Error(`${url}: only ${out.length} eclipses read`);
  return out;
}
const all = [];
for (const [kind, decade] of [['SE', 2021], ['SE', 2031], ['LE', 2021], ['LE', 2031]]) all.push(...(await eclipses(kind, decade)));
all.sort((a, b) => a.date.localeCompare(b.date) || a.td.localeCompare(b.td));

// 2. Phases of the Moon: a fixed-width table; the column of each date says which phase it is.
const PHASES = `${SITE}/phase/phases2001.html`;
const text = (await get(PHASES)).replace(/<[^>]+>/g, '').replace(/&#916;/g, 'Δ');
const phases = [];
let year = null, cols = null;
for (const line of text.split('\n')) {
  if (/Year\s+New Moon\s+First Quarter\s+Full Moon\s+Last Quarter/.test(line)) { cols = ['New Moon', 'First Quarter', 'Full Moon', 'Last Quarter'].map((h) => line.indexOf(h)); continue; }
  const y = /^ (\d{4}) /.exec(line);
  if (y) year = Number(y[1]);
  if (!cols || !year || year < 2026 || year > 2040) continue;
  for (const m of line.matchAll(/(\w{3})\s+(\d{1,2})\s+(\d{2}:\d{2})( [TAPHtpn])?/g)) {
    if (!MONTHS[m[1]]) continue;
    const at = m.index, which = cols.reduce((best, c, i) => (Math.abs(c - at) < Math.abs(cols[best] - at) ? i : best), 0);
    phases.push({ phase: ['new', 'first', 'full', 'last'][which], at: `${year}-${MONTHS[m[1]]}-${m[2].padStart(2, '0')}T${m[3]}Z`, eclipse: m[4] ? m[4].trim() : null });
  }
}
phases.sort((a, b) => a.at.localeCompare(b.at));
// A check that the columns were read right: phases follow each other in order, about a week apart.
const ORDER = ['new', 'first', 'full', 'last'];
for (let i = 1; i < phases.length; i++) {
  if (ORDER[(ORDER.indexOf(phases[i - 1].phase) + 1) % 4] !== phases[i].phase) throw new Error(`phases out of order at ${phases[i].at}`);
}
if (phases.length < 600) throw new Error(`only ${phases.length} phases read`);

await writeFile(OUT, JSON.stringify({
  source: { name: 'NASA Eclipse Web Site (Fred Espenak, NASA Goddard Space Flight Center)', url: `${SITE}/eclipse.html`, phases: PHASES, terms: 'Permission is freely granted to reproduce this data when accompanied by an acknowledgment.' },
  retrieved: new Date().toISOString().slice(0, 10),
  notes: { td: 'Time of greatest eclipse in Terrestrial Dynamical Time, about 69 seconds ahead of Universal Time in these years.', phases: 'Universal Time.' },
  eclipses: all, phases,
}) + '\n');
console.log(`eclipses: ${all.length} (solar ${all.filter((e) => e.sun).length}, lunar ${all.filter((e) => !e.sun).length}) · phases: ${phases.length} (${phases[0].at} – ${phases[phases.length - 1].at})`);
