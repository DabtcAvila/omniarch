// Looking up any named object in SIMBAD (CDS, Strasbourg; the Harvard mirror answers from everywhere), for the
// search: when Omniarch does not hold an object by that name, SIMBAD says what it is. SIMBAD's script service
// resolves names the way its own page does ("Betelgeuse", "M 31", "Crab Nebula").
export const SIMBAD = { name: 'SIMBAD astronomical database (CDS, Strasbourg)', url: 'https://simbad.cfa.harvard.edu/simbad/' };
const SCRIPT = 'https://simbad.cfa.harvard.edu/simbad/sim-script';
const FORMAT = 'format object "%MAIN_ID|%OTYPE(V)|%OTYPE(S)|%COO(d;A|D)|%PLX(V|E)|%FLUXLIST(V;F)|%SP(S)|%RV(Z)|%DIM(X|Y)"';
const num = (s) => { const t = (s || '').trim(); return t === '' || t === '~' || !Number.isFinite(Number(t)) ? null : Number(t); };

export async function simbadLookup(raw) {
  const q = String(raw || '').replace(/[\r\n"]+/g, ' ').trim().slice(0, 60);
  if (!q || !/[\p{L}\p{N}]/u.test(q)) return { q, found: false };
  const body = new URLSearchParams({ script: `output console=off script=off\n${FORMAT}\nquery id ${q}` });
  const res = await fetch(SCRIPT, { method: 'POST', body, headers: { 'user-agent': 'omniarch-observatory/1.0' } });
  if (!res.ok) throw new Error(`SIMBAD answered ${res.status}`);
  const text = await res.text();
  // With the console off, the answer is just the data line; a name SIMBAD does not know comes back as an error section.
  const part = text.includes('::data::') ? text.split('::data::')[1] : text.includes('::error::') ? '' : text;
  const line = part.split('\n').map((l) => l.trim()).find((l) => l.includes('|'));
  if (!line) return { q, found: false, source: SIMBAD };
  const c = line.split('|');
  const plx = num(c[5]), plxErr = num(c[6]);
  const out = {
    q, found: true, name: c[0].replace(/\s+/g, ' ').trim(), type: c[1].trim(), code: c[2].trim(),
    ra_deg: num(c[3]), dec_deg: num(c[4]),
    parallax_mas: plx, parallax_error_mas: plxErr,
    // Omniarch's calculation: distance from the parallax, only when the parallax is at least five times its margin.
    distance_ly: plx && plxErr && plx / plxErr >= 5 ? Number((3261.5638 / plx).toPrecision(3)) : null,
    v_mag: num(c[7]), spectral_type: c[8] && c[8].trim() !== '~' ? c[8].trim() : null, redshift: num(c[9]),
    size_arcmin: num(c[10]) != null ? [num(c[10]), num(c[11])] : null,
    url: `https://simbad.cfa.harvard.edu/simbad/sim-id?Ident=${encodeURIComponent(q)}`, source: SIMBAD,
  };
  return out;
}
