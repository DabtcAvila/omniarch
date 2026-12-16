// The five United Nations treaties on outer space: a dated copy, content/treaties.json, of who is party to each, from
// the Office for Outer Space Affairs (UNOOSA): "Status of International Agreements relating to activities in outer
// space as at 1 January 2025" (A/AC.105/C.2/2025/CRP.9, with its corrigendum), read with pdftotext, then the
// depositary notifications UNOOSA lists after that date. The table is checked against the document's own totals.
// Needs pdftotext (poppler). Run: npm run treaties   (then build and deploy)
import { writeFile, mkdtemp, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const UA = { 'user-agent': 'Mozilla/5.0 (omniarch-earth/1.0)' };
const OUT = new URL('../content/treaties.json', import.meta.url);
const PAGE = 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/status/index.html';
const DOC = { symbol: 'A/AC.105/C.2/2025/CRP.9', as_at: '2025-01-01', url: 'https://www.unoosa.org/res/oosadoc/data/documents/2025/aac_105c_22025crp/aac_105c_22025crp_9_0_html/AC105_C2_2025_CRP09E.pdf', corrigendum: { symbol: 'A/AC.105/C.2/2025/CRP.9/Corr.1', url: 'https://www.unoosa.org/documents/pdf/copuos/lsc/wg-tre/AC105_C2_2025_CRP09Corr01E.pdf', note: 'It replaces the row of Palau and one total, both for agreements other than the five UN treaties.' } };
const UN = ['OST', 'ARRA', 'LIAB', 'REG', 'MOON'];
const TEXTS = {
  OST: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/outerspacetreaty.html',
  ARRA: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/rescueagreement.html',
  LIAB: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/liability-convention.html',
  REG: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/registration-convention.html',
  MOON: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/moon-agreement.html',
};

const get = async (url) => { const r = await fetch(url, { headers: UA }); if (!r.ok) throw new Error(`${url} answered ${r.status}`); return Buffer.from(await r.arrayBuffer()); };
const dir = await mkdtemp(join(tmpdir(), 'omniarch-treaties-'));
const pdf = join(dir, 'status.pdf');
await import('node:fs/promises').then((fs) => get(DOC.url).then((b) => fs.writeFile(pdf, b)));
execFileSync('pdftotext', ['-layout', pdf, join(dir, 'status.txt')]);
const text = await readFile(join(dir, 'status.txt'), 'utf8');
const lines = text.split('\n');

// The five treaties: name, adoption, opening, entry into force, depositaries, as the document gives them.
const treaties = UN.map((code, i) => {
  const start = lines.findIndex((l) => new RegExp(`^\\s*${i + 1}\\. (\\d{4}) ${code}\\s`).test(l));
  const block = [];
  for (let k = start; k < lines.length && !/^\s*\(Sources?:/.test(lines[k]); k++) block.push(lines[k]);
  const year = Number(new RegExp(`${i + 1}\\. (\\d{4}) ${code}`).exec(lines[start])[1]);
  const right = block.map((l) => l.slice(43).trim());
  const field = (label) => { const k = block.findIndex((l) => l.includes(label)); if (k < 0) return null; const parts = [block[k].slice(block[k].indexOf(label) + label.length).replace(/^[^:]*:/, '').trim()]; for (let j = k + 1; j < block.length && !/:\s/.test(block[j].slice(0, 45)) && block[j].slice(0, 40).trim() === ''; j++) parts.push(block[j].trim()); return parts.join(' ').replace(/\s+/g, ' ').trim(); };
  const nameLines = []; for (let k = 0; k < block.length && !/Adoption by/.test(block[k]); k++) nameLines.push(right[k]);
  const name = nameLines.join(' ').replace(/\s+/g, ' ').trim();
  return { code, year, name, adopted: (/(\d{1,2} \w+ \d{4}) \(resolution ([\d/]+(?: \([IVXL]+\))?)\)/.exec(block.join(' ').replace(/\s+/g, ' ')) || []).slice(1, 3), opened: field('Opened for signature'), in_force: field('Entry into force'), depositaries: field('Depositar'), text: TEXTS[code] };
});
for (const t of treaties) if (!t.name || !t.in_force || !t.adopted.length) throw new Error(`could not read the details of ${t.code}`);

// The table. Its header line is set out of step with the data in the text, so the five UN columns are found where the
// marks fall: at characters 33, 43, 50, 57 and 64 on every page (checked against the document's totals below).
const AT = { 33: 'OST', 43: 'ARRA', 50: 'LIAB', 57: 'REG', 64: 'MOON' };
const colOf = (x) => { const k = Object.keys(AT).find((p) => Math.abs(Number(p) - x) <= 2); return k ? AT[k] : null; };
const entries = [];
let cols = null, cur = null, totals = {};
for (const l of lines) {
  if (/^State, area or organization\s+OST/.test(l)) { cols = [...l.matchAll(/\b(OST|ARRA|LIAB|REG|MOON|NTB|BRS|ITSO|INTR|ESA|ARB|INTC|IMSO|EUTL|EUM|ITU)\b/g)].map((m) => ({ code: m[1] })); cur = null; continue; }
  if (!cols) continue;
  const t = /^Total ([RSD])\s+(.*)$/.exec(l);
  if (t) { const nums = t[2].trim().split(/\s+/).map(Number); totals[t[1]] = Object.fromEntries(cols.map((c, i) => [c.code, nums[i]])); if (t[1] === 'D') break; cur = null; continue; }
  if (/^\s*(\(\d+\)|\d{4}\s+\d{4}|United Nations treaties)/.test(l) || /^\s*V\.\d/.test(l) || /^\s*\d+\/\d+\s/.test(l) || /A\/AC\.105/.test(l) || !l.trim()) continue;
  const marks = [...l.matchAll(/(?<=\s)([RSD])(?=\s|$)/g)].filter((m) => m.index > 28);
  const name = (marks.length ? l.slice(0, marks[0].index) : l).trim();
  if (marks.length && !name && cur) { for (const m of marks) { const c = colOf(m.index); if (c) cur.marks[c] = m[1]; } continue; } // a mark set below its row (Canada, ESA)
  if (marks.length) {
    cur = { name, marks: {} };
    for (const m of marks) { const c = colOf(m.index); if (c) cur.marks[c] = m[1]; }
    entries.push(cur);
  } else if (cur && name && /^[A-Z(a-z]/.test(name) && !/^(Total|Note|\(ratification|\(signature|\(declaration|acceptance|accession|and obligations|succession)/.test(name)) cur.name += ` ${name}`;
}
// Footnote letters glued to a name in the document ("Communicationse").
for (const e of entries) e.name = e.name.replace(/Communicationse$/, 'Communications').replace(/^Germanyc$/, 'Germany').replace(/’/g, "'").replace(/\s+[a-z]$/, '').replace(/\s+/g, ' ').trim();
// Check: the marks counted per column must equal the document's totals for the five UN treaties.
const counted = Object.fromEntries(['R', 'S', 'D'].map((k) => [k, Object.fromEntries(UN.map((c) => [c, entries.filter((e) => e.marks[c] === k).length]))]));
const mismatches = [];
for (const k of ['R', 'S', 'D']) for (const c of UN) if (counted[k][c] !== totals[k][c]) mismatches.push({ code: c, mark: k, document_total: totals[k][c], rows_counted: counted[k][c] });

// After the document: the depositary notifications UNOOSA's page lists, dated after 1 January 2025.
const page = (await get(PAGE)).toString('utf8').replace(/<[^>]+>/g, '\n').split('\n').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
const WHICH = [[/Treaty on Principles Governing/, 'OST'], [/Rescue of Astronauts/, 'ARRA'], [/International Liability/, 'LIAB'], [/Registration of Objects/, 'REG'], [/Activities of States on the Moon/, 'MOON']];
const updates = [];
for (const m of page.matchAll(/(\d{1,2} \w+ 20\d\d): (Accession|Ratification|Succession|Signature|Withdrawal|Acceptance|Approval) (?:of|by) (.+?) to the\n(.+?)\n(.+?)\n/g)) {
  const date = new Date(`${m[1]} UTC`).toISOString().slice(0, 10);
  if (date < DOC.as_at) continue;
  const code = (WHICH.find(([re]) => re.test(m[4])) || [])[1];
  if (!code) continue;
  const ref = m[5].replace(/\s*\(Depositary Notification\).*$/, '').trim(), note = (/\(\s*Note:\s*([^)]*)\)/.exec(m[5]) || [])[1] || null;
  updates.push({ date, act: m[2].toLowerCase(), state: m[3].trim(), code, notification: ref, note });
}
// A row may already show a change made after 1 January 2025 while the totals do not (Ecuador and the Registration
// Convention, 17 March 2025): such a difference is explained. Any other difference stops the copy, except a total
// with no row behind it, which is kept and shown.
for (const u of updates) { const e = entries.find((x) => x.name === u.state); u.already_in_rows = !!(e && e.marks[u.code] === 'R'); }
for (const m of mismatches) m.explained_by = updates.filter((u) => u.code === m.code && m.mark === 'R' && u.already_in_rows).map((u) => `${u.state} ${u.date}`);
const unexplained = mismatches.filter((m) => m.rows_counted - m.document_total !== m.explained_by.length);
if (unexplained.some((m) => m.rows_counted > m.document_total || m.mark !== 'D')) throw new Error(`the table does not add up: ${JSON.stringify(unexplained)}`);
for (const u of updates) {
  let e = entries.find((x) => x.name === u.state);
  if (!e) { e = { name: u.state, marks: {} }; entries.push(e); }
  e.marks[u.code] = /signature/.test(u.act) ? 'S' : /withdrawal/.test(u.act) ? undefined : 'R';
  e.after = [...(e.after || []), { code: u.code, date: u.date }];
}

// Each state's ISO code, for its name in any language: from the English names the runtime knows, plus the UN's forms.
const UN_NAMES = {
  'Bolivia (Plurinational State of)': 'BO', 'Iran (Islamic Republic of)': 'IR', 'Venezuela (Bolivarian Republic of)': 'VE', 'United Kingdom of Great Britain and Northern Ireland': 'GB', 'Republic of Korea': 'KR',
  "Democratic People's Republic of Korea": 'KP', 'Russian Federation': 'RU', 'Syrian Arab Republic': 'SY', 'Türkiye': 'TR', 'Viet Nam': 'VN', "Lao People's Democratic Republic": 'LA', 'Republic of Moldova': 'MD',
  'United Republic of Tanzania': 'TZ', "Côte d'Ivoire": 'CI', 'Czechia': 'CZ', 'Holy See': 'VA', 'Palestine': 'PS', 'State of Palestine': 'PS', 'Micronesia (Federated States of)': 'FM', 'Netherlands (Kingdom of the)': 'NL',
  'United States of America': 'US', 'China': 'CN', 'North Macedonia': 'MK', 'Eswatini': 'SZ', 'Cabo Verde': 'CV', 'Congo': 'CG', 'Democratic Republic of the Congo': 'CD', 'Brunei Darussalam': 'BN', 'Myanmar': 'MM',
  'Saint Kitts and Nevis': 'KN', 'Saint Lucia': 'LC', 'Saint Vincent and the Grenadines': 'VC', 'Sao Tome and Principe': 'ST', 'Timor-Leste': 'TL', 'Gambia': 'GM', 'Bahamas': 'BS', 'Libya': 'LY', 'Netherlands': 'NL',
};
const known = new Map();
const dn = new Intl.DisplayNames(['en'], { type: 'region' });
for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) { const code = String.fromCharCode(a, b); try { const n = dn.of(code); if (n && n !== code) known.set(n.toLowerCase().replace(/ & /g, ' and '), code); } catch {} }
const ORGS = { 'European Space Agency': 'ESA', 'European Organization for the Exploitation of Meteorological Satellites': 'EUMETSAT', 'European Telecommunications Satellite Organization': 'EUTELSAT', 'Intersputnik International Organization of Space Communications': 'Intersputnik' };
for (const e of entries) {
  if (ORGS[e.name]) { e.organization = ORGS[e.name]; continue; }
  const plain = e.name.replace(/\s*\(Formerly [^)]*\)$/i, '');
  e.iso = UN_NAMES[e.name] || UN_NAMES[plain] || known.get(plain.toLowerCase()) || null;
}
const missing = entries.filter((e) => !e.iso && !e.organization && UN.some((c) => e.marks[c])).map((e) => e.name);
if (missing.length) throw new Error(`no ISO code for: ${missing.join('; ')}`);

const states = entries.map((e) => ({ name: e.name, iso: e.iso || null, organization: e.organization || null, marks: Object.fromEntries(UN.filter((c) => e.marks[c]).map((c) => [c, e.marks[c]])), after: e.after || undefined })).filter((e) => Object.keys(e.marks).length);
const now = Object.fromEntries(UN.map((c) => [c, Object.fromEntries(['R', 'S', 'D'].map((k) => [k, states.filter((s) => s.marks[c] === k).length]))]));
await writeFile(OUT, JSON.stringify({
  source: { name: 'United Nations Office for Outer Space Affairs (UNOOSA)', page: PAGE, document: DOC },
  retrieved: new Date().toISOString().slice(0, 10),
  marks: { R: 'ratification, acceptance, approval, accession or succession', S: 'signature only', D: 'declaration of acceptance of rights and obligations (international organizations)' },
  treaties, totals_in_document: Object.fromEntries(['R', 'S', 'D'].map((k) => [k, Object.fromEntries(UN.map((c) => [c, totals[k][c]]))])), mismatches_in_document: mismatches,
  updates_after_document: updates, totals_now: now, states,
}) + '\n');
console.log(`treaties: ${treaties.map((t) => `${t.code} ${now[t.code].R}R/${now[t.code].S}S/${now[t.code].D}D`).join(' · ')} · entries ${states.length} · updates ${updates.length} · document mismatches ${JSON.stringify(mismatches)}`);
