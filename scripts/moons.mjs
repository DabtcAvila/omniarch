// Moons of the Solar System: a dated copy, content/moons.json, from two public tables of NASA/JPL's Solar System
// Dynamics group:
//   Planetary Satellite Mean Elements: every moon with a computed orbit (distance from its planet, period, tilt…).
//   Planetary Satellite Physical Parameters: mass (as GM), size and density, for the moons where they are measured.
// Each value keeps the reference the table gives for it. A moon listed twice keeps its newer orbit.
// The site never depends on JPL being online: the copy is published with it.
// Run: npm run moons   (then build and deploy; the daily update loads the copy into the database)
import { writeFile } from 'node:fs/promises';

const UA = { 'user-agent': 'omniarch-atlas/1.0' };
const OUT = new URL('../content/moons.json', import.meta.url);
const ELEM = 'https://ssd.jpl.nasa.gov/sats/elem/';
const PHYS = 'https://ssd.jpl.nasa.gov/sats/phys_par/';
const get = async (url) => { const r = await fetch(url, { headers: UA }); if (!r.ok) throw new Error(`${url} answered ${r.status}`); return r.text(); };
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', '#39': "'" };
const cell = (c) => c.replace(/<[^>]+>/g, ' ').replace(/&(#?\w+);/g, (m, e) => ENT[e] ?? (e[0] === '#' ? String.fromCodePoint(Number(e.slice(1))) : m)).replace(/~/g, ' ').replace(/\s+/g, ' ').trim();
const rows = (t) => [...t.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((r) => [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => cell(c[1])));
const refs = (t) => [...t.slice(t.indexOf('References')).matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => cell(m[1]));
const num = (s) => (s == null || s === '' || /^n\/a$/i.test(s) || !Number.isFinite(Number(s)) ? null : Number(s));
// "S2023_S_57" → "S/2023 S 57": provisional names as astronomers write them.
const nameOf = (s) => s.replace(/^S(\d{4})_([A-Z])_(\d+)$/, 'S/$1 $2 $3');

const [elemHtml, physHtml] = await Promise.all([get(ELEM), get(PHYS)]);
const elemRefs = refs(elemHtml), physRefs = refs(physHtml);
const held = [];

// 1. Orbits. Columns: ID, planet, moon, code, ephemeris, frame, epoch, a (km), e, ω, M, i (deg), node, P (days), …, ref.
const byCode = new Map();
for (const r of rows(elemHtml).filter((r) => r.length === 20 && /^\d+$/.test(r[0]))) {
  const [, planet, raw, code, ephemeris, frame, epoch, a, e, , , i, , P] = r;
  const ref = /^\d+$/.test(r[19]) ? { n: Number(r[19]), text: elemRefs[Number(r[19]) - 1] } : null;
  if (ref && !ref.text) throw new Error(`reference ${r[19]} of ${raw} is not in the list`);
  const moon = { code: Number(code), name: nameOf(raw), planet, orbit: { a_km: num(a), e: num(e), i_deg: num(i), period_days: num(P), frame, epoch, ephemeris, ref } };
  if (moon.orbit.a_km == null || moon.orbit.period_days == null) { held.push([moon.name, 'orbit', 'incomplete in the source', a]); continue; }
  const old = byCode.get(moon.code);
  if (!old || epoch > old.orbit.epoch) byCode.set(moon.code, moon);
}

// 2. Size and mass. Columns: planet, moon, code, "GM σ ref", "radius σ ref", "density σ ref".
const parts = (s) => { const w = s.split(' '); return { v: num(w[0]), m: num(w[1]), ref: w[w.length - 1] }; };
for (const r of rows(physHtml).filter((r) => r.length === 6 && /^\d+$/.test(r[2]))) {
  const moon = byCode.get(Number(r[2]));
  if (!moon) { held.push([r[1], 'size and mass', 'no orbit in the table of orbits', r[2]]); continue; }
  const gm = parts(r[3]), radius = parts(r[4]), density = parts(r[5]);
  const ref = (x) => (/^\d+$/.test(x.ref) ? { n: Number(x.ref), text: physRefs[Number(x.ref) - 1] } : x.ref === '*' ? { calc: true } : { ephemeris: x.ref });
  moon.body = {};
  if (gm.v != null) moon.body.gm = { v: gm.v, ...(gm.m != null ? { m: gm.m, p: gm.m } : {}), ref: ref(gm) };
  if (radius.v != null) moon.body.radius_km = { v: radius.v, ...(radius.m != null ? { m: radius.m, p: radius.m } : {}), ref: ref(radius) };
  if (density.v != null) moon.body.density = { v: density.v, ...(density.m != null ? { m: density.m, p: density.m } : {}), ref: ref(density) };
}

const ORDER = ['Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
const moons = [...byCode.values()].sort((a, b) => ORDER.indexOf(a.planet) - ORDER.indexOf(b.planet) || a.orbit.a_km - b.orbit.a_km);
if (moons.length < 400 || moons.some((m) => !ORDER.includes(m.planet))) throw new Error(`unexpected list: ${moons.length} moons`);
const seen = new Set();
for (const m of moons) { const k = `${m.planet}:${m.name}`; if (seen.has(k)) throw new Error(`two moons named ${k}`); seen.add(k); }

await writeFile(OUT, JSON.stringify({
  sources: {
    orbits: { name: 'NASA/JPL Solar System Dynamics: Planetary Satellite Mean Elements', url: ELEM },
    bodies: { name: 'NASA/JPL Solar System Dynamics: Planetary Satellite Physical Parameters', url: PHYS },
  },
  retrieved: new Date().toISOString().slice(0, 10),
  scope: 'Every moon of the planets and of Pluto with an orbit computed by JPL. Size and mass where JPL lists them.',
  moons, held,
}) + '\n');
const per = Object.fromEntries(ORDER.map((p) => [p, moons.filter((m) => m.planet === p).length]));
console.log(`moons: ${moons.length} ${JSON.stringify(per)} · with size or mass: ${moons.filter((m) => m.body).length} · held: ${held.length}`);
