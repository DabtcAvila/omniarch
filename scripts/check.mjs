#!/usr/bin/env node
// Editorial check. Run before publishing: `npm run check`.
// 1. Compares the planet numbers we publish with NASA's fact sheet as it is today.
// 2. Asks every cited source whether its address still answers.
// It changes nothing. A person decides what to update.
import { readFile } from 'node:fs/promises';
import { objects, sources } from '../content/objects.mjs';
import { institutions } from '../content/earth.mjs';
import { documents } from '../content/documents.mjs';

const clean = (s) => String(s).replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/[,*\s]/g, '').replace('−', '-');
let problems = 0;
const say = (ok, text) => { if (!ok) problems++; console.log(`${ok ? '  ok ' : '  !! '} ${text}`); };

console.log('Planet numbers against NASA NSSDCA');
const html = await (await fetch(sources.nssdca.url)).text();
const rows = [...html.matchAll(/<tr>(.*?)<\/tr>/gis)].map((m) => [...m[1].matchAll(/<t[dh][^>]*>(.*?)<\/t[dh]>/gis)].map((c) => c[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim()));
const head = rows.find((r) => r.includes('MERCURY'));
const ROW = { diameter: 'Diameter', mass: 'Mass', distance: 'Distance from Sun', period: 'Orbital Period', temperature: 'Mean Temperature', moons: 'Number of Moons' };
for (const o of objects.filter((x) => x.planet)) {
  const col = head.indexOf(o.name.en.toUpperCase());
  for (const f of o.facts.filter((x) => x.src === 'nssdca')) {
    const theirs = clean(rows.find((r) => r[0].startsWith(ROW[f.id]))[col]);
    const ours = clean(f.raw ?? f.v);
    if (theirs !== ours) say(false, `${o.name.en} ${f.id}: we publish ${ours}, NASA now says ${theirs}`);
  }
}
const updated = (/Last Updated:\s*([^<,]+)/.exec(html) || [])[1];
say(true, `fact sheet last updated: ${updated} (we cite: ${sources.nssdca.date})`);

console.log('\nSource addresses');
const images = JSON.parse(await readFile(new URL('../content/images.json', import.meta.url), 'utf8'));
const urls = new Set([
  ...Object.values(sources).map((s) => s.url),
  ...institutions.flatMap((i) => i.sources.map((s) => s.url)),
  ...documents.flatMap((d) => d.references.map((r) => r.url)),
  ...images.map((i) => i.source_url),
]);
await Promise.all([...urls].map(async (url) => {
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(25000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; source-check)' } });
    if (res.ok) return;
    if ([401, 403, 429].includes(res.status)) console.log(`  ??   ${res.status} (refuses automatic checks; open it by hand) ${url}`);
    else say(false, `${res.status} ${url}`);
  } catch (e) { say(false, `no answer (${e.name}) ${url}`); }
}));
console.log(`\n${urls.size} addresses asked. ${problems ? problems + ' problem(s) to review.' : 'Nothing to review.'}`);
process.exit(problems ? 1 : 0);
