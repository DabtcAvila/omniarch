// The Messier catalogue: a dated copy, content/messier.json, of the 110 objects, from SIMBAD (CDS; Harvard mirror):
// kind, position, apparent size, brightness, common name, and a measured distance with its study. For star clusters
// and nebulae, the most recent measurement that gives a margin of error (a margin of 0 counts as none); if none gives
// one, the most recent. For galaxies, see below. Needs content/ngc.json (npm run ngc) for Cosmicflows-4. The constellation
// comes from the official boundaries (Roman 1987, VizieR VI/42).
// Run: npm run messier   (then build and deploy; the daily update loads the copy into the database)
import { writeFile } from 'node:fs/promises';
import { readFile } from 'node:fs/promises';
import { constellationOf } from '../src/constellation.mjs';
import { KINDS } from '../src/messier.mjs';

const UA = { 'user-agent': 'omniarch-atlas/1.0' };
const OUT = new URL('../content/messier.json', import.meta.url);
const TAP = 'https://simbad.cfa.harvard.edu/simbad/sim-tap/sync';
async function adql(query) {
  const res = await fetch(`${TAP}?${new URLSearchParams({ request: 'doQuery', lang: 'adql', format: 'json', query })}`, { headers: UA });
  if (!res.ok) throw new Error(`SIMBAD answered ${res.status}`);
  const d = await res.json();
  return d.data.map((r) => Object.fromEntries(d.metadata.map((m, i) => [m.name, r[i]])));
}
const IDS = Array.from({ length: 110 }, (_, i) => `'M ${String(i + 1).padStart(3, ' ')}'`).join(',');

const base = await adql(`SELECT i.id AS m, b.oid, b.main_id, b.otype, b.ra, b.dec, b.galdim_majaxis AS major, b.galdim_minaxis AS minor, b.morph_type AS morph FROM ident AS i JOIN basic AS b ON b.oid = i.oidref WHERE i.id IN (${IDS})`);
if (base.length !== 110) throw new Error(`SIMBAD gave ${base.length} of the 110 objects`);
const oids = base.map((b) => b.oid).join(',');
const names = await adql(`SELECT oidref, id FROM ident WHERE oidref IN (${oids}) AND id LIKE 'NAME %'`);
const fluxes = await adql(`SELECT oidref, V FROM allfluxes WHERE oidref IN (${oids})`);
const dists = await adql(`SELECT oidref, dist, unit, plus_err, minus_err, method, bibcode FROM mesDistance WHERE oidref IN (${oids})`);

const bounds = await (async () => {
  const t = await (await fetch('https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=VI/42/data&-out=RA_low,RA_up,DE_low,const&-out.max=unlimited', { headers: UA })).text();
  const lines = t.split('\n').filter((l) => !l.startsWith('#')), rule = lines.findIndex((l) => /^-+(\t-+)*\s*$/.test(l));
  return lines.slice(rule + 1).filter((l) => l.trim()).map((l) => { const c = l.split('\t'); return { lo: Number(c[0]), hi: Number(c[1]), de: Number(c[2]), con: c[3].trim() }; });
})();
if (bounds.length < 350) throw new Error('the constellation boundaries were not read');

const PC = { pc: 1, kpc: 1e3, Mpc: 1e6 };
// Galaxies: Cosmicflows-4 when it lists them (through the NGC copy, which matches it by PGC number); otherwise the
// SIMBAD measurement made with the most precise kind of method available, then the most recent with a margin.
// Distances worked out from redshift, from flows or from motions are not measurements of distance and are not used.
const ngc = JSON.parse(await readFile(new URL('../content/ngc.json', import.meta.url), 'utf8'));
const cf4ByM = new Map(ngc.objects.filter((o) => o.m && o.cf4).map((o) => [o.m, o.cf4]));
const TIER = (m) => (/^(mas|maser)/i.test(m) ? 0 : /^cep/i.test(m) ? 1 : /^(t-?rgb|t-rdb)/i.test(m) ? 2 : /^(sbf|sn ?ia|snia)/i.test(m) ? 3 : /^(pnlf|gclf|mult)/i.test(m) ? 4 : /^t-?f$/i.test(m) ? 6 : 5);
const NOT_DISTANCE = /^(redshift|kin|flow)$/i;
const objects = base.map((b) => {
  const n = Number(b.m.slice(1));
  const mine = dists.filter((d) => d.oidref === b.oid && PC[d.unit.trim()] && d.dist > 0)
    .map((d) => ({ published: `${d.dist} ${d.unit.trim()}`, pc: d.dist * PC[d.unit.trim()], plus: d.plus_err ? Math.abs(d.plus_err) * PC[d.unit.trim()] : null, minus: d.minus_err ? Math.abs(d.minus_err) * PC[d.unit.trim()] : null, method: (d.method || '').trim() || null, bib: d.bibcode }));
  const year = (x) => Number(x.bib.slice(0, 4));
  const galaxy = !KINDS[b.otype.trim()], cf4 = galaxy ? cf4ByM.get(n) : null;
  const usable = galaxy ? mine.filter((x) => !NOT_DISTANCE.test(x.method || '')) : mine;
  const byTier = (x, y) => TIER(x.method || '') - TIER(y.method || '') || year(y) - year(x) || (x.plus ?? Infinity) - (y.plus ?? Infinity);
  const pick = galaxy
    ? usable.filter((x) => x.plus != null).sort(byTier)[0] || usable.sort(byTier)[0] || null
    : mine.filter((x) => x.plus != null).sort((x, y) => year(y) - year(x))[0] || mine.sort((x, y) => year(y) - year(x))[0] || null;
  const v = fluxes.find((f) => f.oidref === b.oid);
  return {
    messier: n, simbad: b.main_id.replace(/\s+/g, ' '), otype: b.otype.trim(), morph: b.morph ? b.morph.trim() : null,
    names: names.filter((x) => x.oidref === b.oid).map((x) => x.id.replace(/^NAME /, '').trim()),
    ra: b.ra, dec: b.dec, con: constellationOf(bounds, b.ra, b.dec),
    size_arcmin: b.major != null ? [b.major, b.minor ?? b.major] : null, v: v && v.V != null ? v.V : null,
    distance: cf4 ? (() => { const pc = 10 ** ((cf4.dm + 5) / 5); return { cf4: { dm: cf4.dm, e: cf4.e, methods: cf4.methods, pgc: cf4.pgc }, pc: Number(pc.toPrecision(6)), plus: Number((pc * (10 ** (cf4.e / 5) - 1)).toPrecision(3)), minus: Number((pc * (1 - 10 ** (-cf4.e / 5))).toPrecision(3)), method: 'Cosmicflows-4', bib: ngc.distances.bib, measurements: null }; })()
      : pick ? { published: pick.published, pc: Number(pick.pc.toPrecision(6)), plus: pick.plus, minus: pick.minus, method: pick.method, bib: pick.bib, measurements: mine.length, rule: galaxy ? 'best-method' : 'latest' } : null,
  };
}).sort((a, b) => a.messier - b.messier);

await writeFile(OUT, JSON.stringify({
  source: { name: 'SIMBAD astronomical database (CDS, Strasbourg)', url: 'https://simbad.cfa.harvard.edu/simbad/', tap: TAP },
  retrieved: new Date().toISOString().slice(0, 10),
  scope: 'The 110 objects of the Messier catalogue, as SIMBAD identifies them.',
  objects,
}) + '\n');
const kinds = {};
for (const o of objects) kinds[o.otype] = (kinds[o.otype] || 0) + 1;
console.log(`messier: ${objects.length} · with a distance: ${objects.filter((o) => o.distance).length} · with a brightness: ${objects.filter((o) => o.v != null).length} · named: ${objects.filter((o) => o.names.length).length}`);
