// One search for everything Omniarch holds: catalogue objects (by any of their names), identifiers
// registered by hand, documents, institutions and Earth's top-level Internet names. Spacecraft are catalogue objects too.
import { objId } from './render.mjs';
import { asteroidAlso } from './asteroids.mjs';
import { starName, starAlso } from './bright.mjs';
import { messierName, messierAlso } from './messier.mjs';
import { dwarfName, dwarfAlso } from './dwarfs.mjs';
import { ngcAlso, commonEs } from './ngc.mjs';

// Compared without capitals, accents, spaces or punctuation, word by word.
// "Próxima b" finds "Proxima Cen b"; "trappist 1" finds "TRAPPIST-1"; "Gliese 581" finds "GJ 581";
// "Epsilon Eridani" finds "eps Eri": Greek letters and constellations are read as astronomers abbreviate them.
const GREEK = 'alpha alf alp alf beta bet gamma gam delta del epsilon eps zeta zet theta tet iota iot kappa kap lambda lam xi ksi omicron omi sigma sig upsilon ups omega ome gliese gj gl gj';
const STARS_OF = 'andromedae and antliae ant apodis aps aquarii aqr aquilae aql arae ara arietis ari aurigae aur bootis boo caeli cae camelopardalis cam cancri cnc canum_venaticorum cvn canis_majoris cma canis_minoris cmi capricorni cap carinae car cassiopeiae cas centauri cen cephei cep ceti cet chamaeleontis cha circini cir columbae col comae_berenices com coronae_australis cra coronae_borealis crb corvi crv crateris crt crucis cru cygni cyg delphini del doradus dor draconis dra equulei equ eridani eri fornacis for geminorum gem gruis gru herculis her horologii hor hydrae hya hydri hyi indi ind lacertae lac leonis_minoris lmi leonis leo leporis lep librae lib lupi lup lyncis lyn lyrae lyr mensae men microscopii mic monocerotis mon muscae mus normae nor octantis oct ophiuchi oph orionis ori pavonis pav pegasi peg persei per phoenicis phe pictoris pic piscis_austrini psa piscium psc puppis pup pyxidis pyx reticuli ret sagittae sge sagittarii sgr scorpii sco sculptoris scl scuti sct serpentis ser sextantis sex tauri tau telescopii tel trianguli_australis tra trianguli tri tucanae tuc ursae_majoris uma ursae_minoris umi velorum vel virginis vir volantis vol vulpeculae vul';
const pairs = (t) => t.split(' ').reduce((a, w, i, all) => (i % 2 ? a : [...a, [w.replace(/_/g, ' '), all[i + 1]]]), []);
const PHRASES = pairs(STARS_OF).filter(([a]) => a.includes(' ')).map(([a, b]) => [new RegExp(`\\b${a}\\b`, 'g'), b]);
const SAME = Object.fromEntries([...pairs(GREEK), ...pairs(STARS_OF).filter(([a]) => !a.includes(' '))]);
const fold = (s) => String(s ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
// Words as written (split at spaces and signs), and the same words also split between letters and digits.
function words(s, astro = true) {
  let t = fold(s);
  if (astro) for (const [re, b] of PHRASES) t = t.replace(re, b);
  const own = t.split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => (astro && SAME[w]) || w);
  const parts = own.flatMap((w) => w.replace(/(\p{L})(\p{N})/gu, '$1 $2').replace(/(\p{N})(\p{L})/gu, '$1 $2').split(' '));
  return { own, all: [...new Set([...own, ...parts])], key: own.join('') };
}
export const norm = (s) => words(s).key;

const KINDS = {
  planet: { en: 'Planet', es: 'Planeta' },
  star: { en: 'Star', es: 'Estrella' },
  LM: { en: 'Low-mass star', es: 'Estrella de poca masa' },
  BD: { en: 'Brown dwarf', es: 'Enana marrón' },
  WD: { en: 'White dwarf', es: 'Enana blanca' },
  galaxy: { en: 'Galaxy', es: 'Galaxia' },
  blackhole: { en: 'Black hole', es: 'Agujero negro' },
  tld: { en: 'Top-level Internet name', es: 'Terminación de Internet' },
  spacecraft: { en: 'Spacecraft', es: 'Nave espacial' },
  moon: { en: 'Moon', es: 'Luna' },
  asteroid: { en: 'Asteroid', es: 'Asteroide' },
  comet: { en: 'Comet', es: 'Cometa' },
  cluster: { en: 'Star cluster', es: 'Cúmulo de estrellas' },
  nebula: { en: 'Nebula', es: 'Nebulosa' },
  asterism: { en: 'Group of stars', es: 'Grupo de estrellas' },
  dwarf: { en: 'Dwarf planet', es: 'Planeta enano' },
};
// Order among equal matches: things registered by hand first, then stars, planets, Internet names.
const ORDER = { reg: 0, spacecraft: 1, moon: 1, asteroid: 1, comet: 1, cluster: 1, nebula: 1, asterism: 1, dwarf: 1, galaxy: 1, blackhole: 1, star: 1, LM: 1, BD: 1, WD: 1, planet: 2, tld: 3 };

// Rows for the catalogue part, built with the daily update: [number, kind, name, other names, star number].
// A black hole without a name of its own is named by its galaxy, in both languages: { en, es }.
export async function searchRows(db, nearRows) {
  const near = new Map(nearRows.map((r) => [r.n, JSON.parse(r.data)]));
  const r = await db.prepare(`SELECT o.n, o.kind, o.name, o.host_n, CASE WHEN o.kind = 'star' THEN json_extract(o.data, '$.ids') END AS ids, b.data AS bh, s.data AS sc, a.data AS ast, br.data AS br, cm.data AS cm, mx.data AS mx, dw.data AS dw, ng.data AS ng
    FROM objects o LEFT JOIN black_holes b ON b.n = o.n AND o.kind = 'blackhole' LEFT JOIN spacecraft s ON s.n = o.n AND o.kind = 'spacecraft' LEFT JOIN asteroids a ON a.n = o.n AND o.kind = 'asteroid' LEFT JOIN bright br ON br.n = o.n AND o.kind = 'star' LEFT JOIN comets cm ON cm.n = o.n AND o.kind = 'comet' LEFT JOIN messier mx ON mx.n = o.n LEFT JOIN dwarfs dw ON dw.n = o.n AND o.kind = 'dwarf' LEFT JOIN ngc ng ON ng.n = o.n WHERE o.status = 'listed' ORDER BY o.n`).all();
  return r.results.map((o) => {
    const d = near.get(o.n), b = o.bh ? JSON.parse(o.bh) : null, sc = o.sc ? JSON.parse(o.sc) : null, ast = o.ast ? JSON.parse(o.ast) : null, br = o.br ? JSON.parse(o.br) : null, cm = o.cm ? JSON.parse(o.cm) : null, mx = o.mx ? JSON.parse(o.mx) : null, dw = o.dw ? JSON.parse(o.dw) : null, ng = o.ng ? JSON.parse(o.ng) : null;
    const kind = ['planet', 'galaxy', 'blackhole', 'spacecraft', 'moon', 'asteroid', 'comet', 'cluster', 'nebula', 'asterism', 'dwarf'].includes(o.kind) ? o.kind : d ? d.type.replace('?', '').replace('*', 'star') : 'star';
    const also = [...(o.ids ? JSON.parse(o.ids) : []), ...(d ? [d.name, d.key, ...(d.also || [])] : []), ...(b ? [b.host, ...(b.also || [])] : []), ...(sc ? [sc.horizons_name, sc.dsn_name, sc.cospar] : []), ...(ast ? asteroidAlso(ast) : []), ...(br ? [starName(br), ...starAlso(br)] : []), ...(cm ? [cm.name, cm.des] : []), ...(mx ? [messierName(mx, 'en'), messierName(mx, 'es'), ...messierAlso(mx)] : []), ...(dw ? dwarfAlso(dw) : []), ...(ng ? ngcAlso(ng) : [])].filter((x, i, all) => x && x !== o.name && all.indexOf(x) === i);
    if (dw) return [o.n, kind, { en: dwarfName(dw, 'en'), es: dwarfName(dw, 'es') }, also];
    if (ng && !mx && ng.common && ng.common[0]) return [o.n, kind, { en: `${ng.common[0]} (${ng.name})`, es: `${commonEs(ng.common[0])} (${ng.name})` }, also];
    if (mx && messierName(mx, 'en') !== `Messier ${mx.messier}`) return [o.n, kind, { en: messierName(mx, 'en'), es: messierName(mx, 'es') }, [o.name, ...also]];
    if (br && br.iau && br.iau.name !== o.name) return [o.n, kind, br.iau.name, [o.name, ...also.filter((x) => x !== br.iau.name)]];
    if (b && !b.own) return [o.n, kind, { en: `Black hole in ${b.host}`, es: `Agujero negro de ${b.host}` }, [o.name, ...also]];
    return o.kind === 'planet' ? [o.n, kind, o.name, also, o.host_n] : [o.n, kind, o.name, also];
  });
}

// The index lives in memory for an hour, then is read again.
let INDEX = null;
async function load(env, origin) {
  if (INDEX && Date.now() - INDEX.at < 3600e3) return INDEX.entries;
  const asset = (path) => env.ASSETS.fetch(new Request(origin + path)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const [cat, names, reg] = await Promise.all([
    // The search rows are stored in parts ('search', 'search-2', …); 'search' says how many.
    env.DB.prepare("SELECT body FROM blobs WHERE key = 'search'").first().then(async (first) => {
      if (!first) return null;
      const head = JSON.parse(first.body), more = head.parts > 1 ? (await env.DB.prepare("SELECT key, body FROM blobs WHERE key LIKE 'search-%'").all()).results : [];
      const tail = more.map((r) => [Number(r.key.slice(7)), JSON.parse(r.body)]).filter(([k, b]) => k <= head.parts && b.built === head.built).sort((a, b) => a[0] - b[0]).flatMap(([, b]) => b.rows);
      return { body: null, rows: [...head.rows, ...tail] };
    }),
    env.DB.prepare("SELECT body FROM blobs WHERE key = 'names'").first(),
    asset('/api/v1/registry.json'),
  ]);
  const entries = [], byN = new Map(), planets = [];
  const add = (e, shown) => { e.shown = shown.filter((x, i) => x && shown.indexOf(x) === i); entries.push(e); if (e.n) byN.set(e.n, e); return e; };
  for (const x of reg ? reg.registry : []) {
    const u = new URL(x.url), m = /^OMN-OBJ-(\d{8})$/.exec(x.id);
    add({ id: x.id, n: m ? Number(m[1]) : null, name: x.name, kind: x.kind, order: ORDER.reg, path: u.pathname + u.hash }, [x.name.en, x.id, x.name.es, ...(x.other_names || [])]);
  }
  for (const [n, kind, name, also, host] of cat ? cat.rows : []) {
    const own = typeof name === 'string' ? [name] : [name.en, name.es];
    const e = add({ id: objId(n), n, name, kind: KINDS[kind], order: ORDER[kind] ?? 2, path: `/atlas/${objId(n)}/`, both: own.length > 1 }, [...own, ...also, objId(n)]);
    if (host) planets.push([e, host]);
  }
  // A planet can also be found by any name of its star: "Lalande 21185 b" is GJ 411 b.
  for (const [e, host] of planets) {
    const letter = /\s([a-z])$/.exec(e.name), h = byN.get(host);
    if (letter && h) e.shown.push(...h.shown.filter((x) => !x.startsWith('OMN-') && !/^(Gaia|TIC)\b/.test(x)).map((x) => `${x} ${letter[1]}`).filter((x) => !e.shown.includes(x)));
  }
  for (const r of names ? JSON.parse(names.body).rows : []) {
    add({ id: null, name: '.' + (r[1] || r[0]), kind: KINDS.tld, order: ORDER.tld, path: `/registry/names/?q=${r[0]}` }, r[1] ? ['.' + r[1], '.' + r[0]] : ['.' + r[0]]);
  }
  // Internet names are matched whole: ".mx" must not find ".xn--mxtq1m".
  for (const e of entries) { const w = e.shown.map((x) => words(x, e.kind !== KINDS.tld)); e.keys = w.map((x) => x.key); e.words = e.kind === KINDS.tld ? e.keys.map((k) => [k]) : w.map((x) => x.all); }
  // An index without the catalogue (database not ready) is tried again in a minute, not kept for an hour.
  INDEX = { at: cat ? Date.now() : Date.now() - 3540e3, entries };
  return entries;
}

// 0 same name · 1 name starts with it · 2 every word starts a word of the name · 3 a word of the name contains it.
function score(k, qw, key, kw) {
  if (key === k) return 0;
  if (key.startsWith(k)) return 1;
  if (qw.every((w) => kw.some((x) => x.startsWith(w)))) return 2;
  if (k.length >= 4 && kw.some((x) => x.includes(k))) return 3;
  return 9;
}

export async function search(env, url) {
  const q = (url.searchParams.get('q') || '').slice(0, 80);
  const lang = url.searchParams.get('lang') === 'es' ? 'es' : 'en';
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit')) || 20));
  const Q = words(q), Q0 = words(q, false);
  if (!Q.key) return { q, total: 0, results: [] };
  const k = Q.key;
  const num = /^\d{1,8}$/.test(k) ? Number(k) : null;
  const hits = [];
  for (const e of await load(env, url.origin)) {
    let best = 9, via = 0;
    for (let i = 0; i < e.keys.length && best; i++) {
      const s = e.kind === KINDS.tld ? score(Q0.key, Q0.own, e.keys[i], e.words[i]) : score(Q.key, Q.own, e.keys[i], e.words[i]);
      if (s < best) { best = s; via = i; }
    }
    if (num != null && e.n === num) { best = 0; via = 0; }
    if (best < 9) hits.push({ e, best, via });
  }
  hits.sort((a, b) => a.best - b.best || a.e.order - b.e.order || a.e.shown[a.via].length - b.e.shown[b.via].length || (a.e.n || 0) - (b.e.n || 0));
  const say = (x) => (x && typeof x === 'object' ? x[lang] || x.en : x);
  return {
    q, total: hits.length,
    results: hits.slice(0, limit).map(({ e, via, best }) => {
      const name = say(e.name), matched = e.shown[via];
      return { id: e.id, name, kind: say(e.kind), url: (lang === 'es' ? '/es' : '') + e.path, ...(best === 0 ? { exact: true } : {}), ...(matched !== e.id && !norm(name).includes(norm(matched)) && !(e.both && e.shown.slice(0, 2).some((x) => norm(x) === norm(matched))) ? { matched } : {}) };
    }),
  };
}
