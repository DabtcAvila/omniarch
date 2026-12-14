// Earth's name system: every top-level Internet name (.com, .mx, .space…), checked every day.
// Three official sources, each for what it is the authority on:
//   1. IANA's list of top-level names: which names exist.
//   2. The root zone file: how each one is served (name servers, digital signature).
//   3. IANA's root zone database: kind, manager and script of each one.
// Omniarch gives these names no numbers of its own. They are Earth's; Omniarch records them (OMN-REG-000003).

export const NAMES_SOURCES = {
  list: { name: 'IANA — List of top-level domains', url: 'https://data.iana.org/TLD/tlds-alpha-by-domain.txt' },
  zone: { name: 'Root zone file (InterNIC)', url: 'https://www.internic.net/domain/root.zone' },
  db: { name: 'IANA — Root Zone Database', url: 'https://www.iana.org/domains/root/db' },
};
const KINDS = { Generic: 'g', 'Country Code': 'c', 'Special Use': 's' };

// One retry: a connection the source already closed fails at once, and a second try opens a new one.
async function get(url, fetcher, tries = 2) {
  try {
    const res = await fetcher(url, { headers: { 'user-agent': 'omniarch-registry/1.0' }, signal: AbortSignal.timeout(90000) });
    if (!res.ok) throw new Error(`${url} answered ${res.status}`);
    return await res.text();
  } catch (err) {
    if (tries > 1) return get(url, fetcher, tries - 1);
    throw err;
  }
}

function parseList(text) {
  const head = /^#\s*Version\s+(\d+)/m.exec(text);
  const names = text.split('\n').map((l) => l.trim().toLowerCase()).filter((l) => l && !l.startsWith('#'));
  if (!head || names.length < 1000 || names.some((n) => !/^[a-z0-9-]+$/.test(n))) throw new Error('the list of top-level names is not in the expected form');
  return { version: head[1], names };
}

function parseZone(text) {
  const soa = /^\.\s+\d+\s+IN\s+SOA\s+\S+\s+\S+\s+(\d+)/m.exec(text);
  const ns = new Map(), signed = new Set();
  for (const line of text.split('\n')) {
    const p = line.split(/\s+/);
    if (p.length < 5) continue;
    const owner = p[0].toLowerCase().replace(/\.$/, '');
    if (!owner || owner.includes('.')) continue; // only the names right under the root
    if (p[3] === 'NS') ns.set(owner, (ns.get(owner) || 0) + 1);
    else if (p[3] === 'DS') signed.add(owner);
  }
  if (!soa || ns.size < 1000) throw new Error('the root zone file is not in the expected form');
  return { serial: soa[1], ns, signed };
}

const text = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
function parseDb(html) {
  const start = html.indexOf('id="ddtable"');
  const body = start < 0 ? '' : html.slice(html.indexOf('<tbody>', start), html.indexOf('</tbody>', start));
  const rows = new Map();
  for (const [, tr] of body.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const td = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    const a = /\/domains\/root\/db\/([a-z0-9-]+)/.exec(td[0] || '');
    if (!a || td.length < 7) continue;
    const sort = text(td[6]), u = sort.includes('||') ? sort.split('||').pop() : '';
    rows.set(a[1], { status: text(td[1]), kind: KINDS[text(td[2])] || text(td[2]), manager: text(td[3]), script: text(td[4]), writing: text(td[5]), u: u && u !== a[1] ? u : null });
  }
  return rows;
}

// One row per name: [ascii, unicode or null, kind (g|c|s), manager, script, writing system, name servers, signed (1|0)]
const FIELDS = ['name', 'unicode', 'kind', 'manager', 'script', 'writing_system', 'name_servers', 'signed'];

function compare(a, b) {
  const out = [];
  for (const [i, f] of FIELDS.entries()) if (i && JSON.stringify(a[i]) !== JSON.stringify(b[i])) out.push({ f, a: a[i], b: b[i] });
  return out;
}

export async function syncNames(db, { fetcher = fetch, now = new Date() } = {}) {
  const day = now.toISOString().slice(0, 10), stamp = now.toISOString();
  const [listText, zoneText, dbHtml] = await Promise.all([
    get(NAMES_SOURCES.list.url, fetcher),
    get(NAMES_SOURCES.zone.url, fetcher),
    get(NAMES_SOURCES.db.url, fetcher).catch((e) => ({ error: String(e.message || e) })),
  ]);
  const list = parseList(listText), zone = parseZone(zoneText);
  const notes = [];

  // The list and the zone file must describe the same root. A few names may differ for a few hours.
  const inZone = list.names.filter((n) => zone.ns.has(n)).length;
  if (list.names.length - inZone > 10 || zone.ns.size - inZone > 10) throw new Error(`the list (${list.version}) and the zone file (${zone.serial}) disagree on ${list.names.length - inZone + zone.ns.size - inZone} names: nothing changed`);
  if (list.version !== zone.serial) notes.push(`list version ${list.version}, zone serial ${zone.serial}`);

  const previous = await db.prepare("SELECT body FROM blobs WHERE key = 'names'").first();
  const old = previous ? JSON.parse(previous.body) : null;
  if (old && list.names.length < old.rows.length * 0.9) throw new Error(`the list has ${list.names.length} names, we hold ${old.rows.length}: refusing to act on a partial answer`);
  const oldBy = new Map((old ? old.rows : []).map((r) => [r[0], r]));

  // Kind, manager and script: from the database page. If that page fails or changed its form, keep what we had.
  let meta = typeof dbHtml === 'string' ? parseDb(dbHtml) : new Map();
  const known = list.names.filter((n) => meta.has(n)).length;
  if (known < list.names.length * 0.95) {
    notes.push(typeof dbHtml === 'string' ? `database page understood for ${known} names only: kept the previous details` : `database page not reached (${dbHtml.error}): kept the previous details`);
    meta = null;
  }
  const rows = list.names.map((n) => {
    const m = meta ? meta.get(n) : null, o = oldBy.get(n);
    const keep = (i) => (o ? o[i] : null);
    return [n, m ? m.u : keep(1), m ? m.kind : keep(2), m ? m.manager || null : keep(3), m ? m.script || null : keep(4), m ? m.writing || null : keep(5), zone.ns.get(n) || 0, zone.signed.has(n) ? 1 : 0];
  });
  const reserved = meta ? [...meta.entries()].filter(([n, m]) => m.status !== 'Active' && !zone.ns.has(n)).map(([n, m]) => ({ name: n, status: m.status, kind: m.kind })) : (old ? old.reserved : []);

  // What changed since the last check. The first check changes nothing: it is where the log starts.
  const log = [];
  if (old) {
    const now_ = new Set(list.names);
    for (const r of rows) {
      const o = oldBy.get(r[0]);
      if (!o) log.push({ tld: r[0], change: [{ f: 'added', b: r[3] }] });
      else { const c = compare(o, r); if (c.length) log.push({ tld: r[0], change: c }); }
    }
    for (const o of old.rows) if (!now_.has(o[0])) log.push({ tld: o[0], change: [{ f: 'removed', a: o[3] }] });
  }
  for (let i = 0; i < log.length; i += 500) {
    await db.prepare("INSERT INTO names_log (date, tld, change) SELECT ?2, json_extract(value,'$.tld'), json_extract(value,'$.change') FROM json_each(?1)").bind(JSON.stringify(log.slice(i, i + 500)), day).run();
  }

  const count = (f) => rows.filter(f).length;
  const summary = {
    names: rows.length,
    countries: count((r) => r[2] === 'c'),
    generic: count((r) => r[2] === 'g'),
    special: count((r) => r[2] === 's'),
    other_scripts: count((r) => r[4] && r[4] !== 'Latn'),
    signed: count((r) => r[7] === 1),
    reserved,
    list_version: list.version, zone_serial: zone.serial,
    checked: stamp, watching_since: old ? old.summary.watching_since : day,
    changes_logged: log.length, note: notes.join('; ') || null,
    sources: NAMES_SOURCES,
  };
  const put = (key, body) => db.prepare('INSERT INTO blobs (key, body, updated) VALUES (?1, ?2, ?3) ON CONFLICT (key) DO UPDATE SET body = ?2, updated = ?3').bind(key, JSON.stringify(body), stamp);
  await db.batch([put('names', { summary, fields: FIELDS, kinds: { g: 'generic', c: 'country or territory', s: 'special use' }, rows }), put('names-summary', summary)]);
  return { names: rows.length, changes: log.length, note: summary.note };
}
