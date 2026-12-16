// The dwarf planets: a dated copy, content/dwarfs.json, of the five the IAU recognizes (Ceres, Pluto, Haumea, Eris,
// Makemake). From JPL's Small-Body Database: orbit, discovery, rotation and number of moons. Size and mass: from JPL
// where it has them (Ceres; Pluto through Horizons), otherwise from the study that measured them, each checked against
// its abstract or full text (arXiv) and its DOI (Crossref). Makemake's mass has not been published with a margin: none is given.
// Run: npm run dwarfs   (then build and deploy; the daily update loads the copy into the database)
import { writeFile } from 'node:fs/promises';

const UA = { 'user-agent': 'omniarch-atlas/1.0' };
const OUT = new URL('../content/dwarfs.json', import.meta.url);
const SBDB = 'https://ssd-api.jpl.nasa.gov/sbdb.api';
const HORIZONS = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const G = 6.6743e-11; // CODATA 2018, m³ kg⁻¹ s⁻²
const paper = (name, doi, where) => ({ name, url: `https://doi.org/${doi}`, where });

// Measurements not in JPL's records, as published.
const MEASURED = {
  136199: {
    size: { what: 'diameter', km: 2326, pm: 12, source: paper('Sicardy et al. (2011), Nature 478, 493', '10.1038/nature10550', 'radius 1163 ± 6 km, from a stellar occultation') },
    mass: { kg: 1.6466e22, pm: 0.0085e22, with_moon: true, source: paper('Holler et al. (2021), Icarus 355, 114130', '10.1016/j.icarus.2020.114130', 'mass of Eris and Dysnomia together, (1.6466 ± 0.0085) × 10²² kg') },
    // JPL's record still gives 25.9 hours; this later study found the turn matches its moon's orbit.
    rotation_hours: { v: 15.8 * 24, days: 15.8, locked: true, source: paper('Szakáts et al. (2023), Astronomy & Astrophysics 669, L3', '10.1051/0004-6361/202245234', 'light curve period equal to the orbital period of Dysnomia, P = 15.8 d: the rotation of Eris is tidally locked') },
  },
  136108: {
    size: { what: 'longest', km: 2322, pm: 60, at_least: true, source: paper('Ortiz et al. (2017), Nature 550, 219', '10.1038/nature24051', 'largest axis at least 2,322 ± 60 km, from a stellar occultation') },
    limb: { km: [1704, 1138], date: '2017-01-21', source: paper('Ortiz et al. (2017), Nature 550, 219', '10.1038/nature24051', 'limb of 1,704 ± 4 km × 1,138 ± 26 km on 21 January 2017') },
    mass: { kg: 4.006e21, pm: 0.040e21, source: paper('Ragozzine & Brown (2009), Astronomical Journal 137, 4766', '10.1088/0004-6256/137/6/4766', 'mass (4.006 ± 0.040) × 10²¹ kg, from the orbits of its two moons') },
  },
  136472: {
    size: { what: 'equator', km: 1434, pm: 14, source: paper('Brown (2013), Astrophysical Journal Letters 767, L7', '10.1088/2041-8205/767/1/L7', 'equatorial diameter 1434 ± 14 km, from a stellar occultation') },
  },
};

async function sbdb(n) {
  const r = await fetch(`${SBDB}?${new URLSearchParams({ sstr: String(n), 'phys-par': '1', discovery: '1', sat: '1' })}`, { headers: UA });
  if (!r.ok) throw new Error(`SBDB answered ${r.status} for ${n}`);
  return r.json();
}
async function horizons(command) {
  const r = await fetch(`${HORIZONS}?${new URLSearchParams({ format: 'text', COMMAND: `'${command}'`, OBJ_DATA: 'YES', MAKE_EPHEM: 'NO' })}`, { headers: UA });
  if (!r.ok) throw new Error(`Horizons answered ${r.status} for ${command}`);
  return r.text();
}
const num = (x) => (x == null || x === '' ? null : Number(x));

const pluto = await horizons('999');
const pm = /Mass x10\^22 \(kg\)\s*=\s*([\d.]+)\+-([\d.]+)/.exec(pluto), pr = /Vol\. mean radius \(km\)\s*=\s*([\d.]+)\+-([\d.]+)/.exec(pluto);
if (!pm || !pr) throw new Error('Pluto\'s mass or radius was not found in Horizons');
const plutoRef = (/Revised: ([A-Za-z]{3} \d\d, \d{4})/.exec(pluto) || [])[1];
const moon = await horizons('301');
const mr = /Vol\. mean radius, km\s*=\s*([\d.]+)/i.exec(moon);
if (!mr) throw new Error('the Moon\'s radius was not found in Horizons');

const dwarfs = [];
for (const n of [1, 134340, 136108, 136199, 136472]) {
  const d = await sbdb(n);
  const o = d.object, el = Object.fromEntries(d.orbit.elements.map((e) => [e.name, e.value]));
  const phys = Object.fromEntries((d.phys_par || []).map((p) => [p.name, p]));
  const disc = d.discovery || {};
  const rec = {
    number: n, name: o.fullname.replace(/^\d+\s+/, '').replace(/\s*\(.*\)$/, ''), designation: (/\(([^)]+)\)/.exec(o.fullname) || [])[1] || null, spkid: o.spkid,
    orbit: { a_au: num(el.a), e: num(el.e), i_deg: num(el.i), q_au: num(el.q), ad_au: num(el.ad), period_days: num(el.per), epoch: d.orbit.epoch, source: 'JPL Small-Body Database' },
    rotation_hours: phys.rot_per ? { v: num(phys.rot_per.value), source: { name: 'JPL Small-Body Database', url: `https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=${n}`, where: phys.rot_per.ref } } : null,
    moons: Array.isArray(d.sat) ? d.sat.length : 0,
    discovery: { date: disc.date || null, who: disc.who || null, where: disc.location || null, text: disc.discovery || null },
  };
  if (n === 1) {
    rec.size = { what: 'diameter', km: num(phys.diameter.value), pm: num(phys.diameter.sigma), source: { name: 'JPL Small-Body Database', url: `https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=1`, where: `diameter ${phys.diameter.value} ± ${phys.diameter.sigma} km; ${phys.diameter.ref}` } };
    const gm = num(phys.GM.value), gs = num(phys.GM.sigma);
    rec.mass = { kg: (gm * 1e9) / G, pm: (gs * 1e9) / G, from_gm: gm, source: { name: 'JPL Small-Body Database', url: `https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=1`, where: `GM ${phys.GM.value} ± ${phys.GM.sigma} km³/s²; ${phys.GM.ref}` } };
  } else if (n === 134340) {
    rec.size = { what: 'diameter', km: 2 * Number(pr[1]), pm: 2 * Number(pr[2]), source: paper('Nimmo et al. (2017), Icarus 287, 12', '10.1016/j.icarus.2016.06.027', `mean radius ${pr[1]} ± ${pr[2]} km, from New Horizons images (as also given by JPL Horizons)`) };
    rec.mass = { kg: Number(pm[1]) * 1e22, pm: Number(pm[2]) * 1e22, source: { name: 'JPL Horizons', url: 'https://ssd.jpl.nasa.gov/horizons/', where: `mass (${pm[1]} ± ${pm[2]}) × 10²² kg; record revised ${plutoRef}` } };
  } else Object.assign(rec, MEASURED[n]);
  dwarfs.push(rec);
  await new Promise((r) => setTimeout(r, 500));
}
if (dwarfs.length !== 5 || dwarfs.some((d) => !d.size || !d.orbit.a_au)) throw new Error('a dwarf planet came back incomplete');

await writeFile(OUT, JSON.stringify({
  source: { name: 'JPL Small-Body Database', url: 'https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html', api: SBDB },
  list: { name: 'IAU: "IAU names fifth dwarf planet Haumea" (17 September 2008)', url: 'https://www.iau.org/IAU/Iau/News/PR2008/iau-names-fifth-dwarf-planet-haumea.aspx' },
  moon: { radius_km: Number(mr[1]), source: { name: 'JPL Horizons', url: 'https://ssd.jpl.nasa.gov/horizons/' }, gm_km3_s2: 4902.8 },
  G,
  retrieved: new Date().toISOString().slice(0, 10),
  scope: 'The five dwarf planets the IAU recognizes: Ceres, Pluto, Haumea, Eris and Makemake.',
  dwarfs,
}) + '\n');
console.log(`dwarfs: ${dwarfs.map((d) => `${d.name} ${d.size.km} km${d.mass ? ` ${d.mass.kg.toPrecision(4)} kg` : ''} · ${d.moons} moons`).join(' | ')} · Moon radius ${mr[1]} km`);
