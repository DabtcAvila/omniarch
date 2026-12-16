// Calendar of the sky: words for NASA's eclipse tables (see scripts/sky.mjs).
export const SKY_PATH = '/observatory/sky/';
export const METEORS_PATH = '/observatory/meteors/';
// Spanish names of the showers that have one in common use; the rest keep the IAU name.
export const SHOWER_ES = { QUA: 'Cuadrántidas', LYR: 'Líridas', ETA: 'Eta Acuáridas', SDA: 'Delta Acuáridas del Sur', NDA: 'Delta Acuáridas del Norte', CAP: 'Alfa Capricórnidas', PER: 'Perseidas', DRA: 'Dracónidas', ORI: 'Oriónidas', STA: 'Táuridas del Sur', NTA: 'Táuridas del Norte', LEO: 'Leónidas', GEM: 'Gemínidas', URS: 'Úrsidas', MON: 'Monocerótidas de diciembre', HYD: 'Sigma Hídridas', COM: 'Coma Berenícidas', AUR: 'Aurígidas', SPE: 'Septiembre Perseidas', AMO: 'Alfa Monocerótidas' };

// "w & s Africa [Total: Morocco, Spain]" → "oeste y sur de África · Total en: Marruecos, España".
// Place names and directions as NASA's tables write them; anything unknown is kept as written.
const PLACES = {
  'N. America': 'Norteamérica', 'N.A.': 'Norteamérica', 'S. America': 'Sudamérica', 'C. America': 'Centroamérica', 'C. & S. America': 'Centro y Sudamérica', 'N. & C. America': 'Norte y Centroamérica',
  Americas: 'América', Europe: 'Europa', Africa: 'África', Asia: 'Asia', 'SE Asia': 'sudeste de Asia', Australia: 'Australia', Pacific: 'Pacífico', Atlantic: 'Atlántico', 'Indian Oc.': 'océano Índico',
  Antarctica: 'Antártida', Arctic: 'Ártico', 'Mid East': 'Medio Oriente', 'E. Indies': 'Indias Orientales', 'East Indies': 'Indias Orientales', Alaska: 'Alaska', Greenland: 'Groenlandia', Iceland: 'Islandia',
  Canada: 'Canadá', US: 'Estados Unidos', Mexico: 'México', Spain: 'España', Portugal: 'Portugal', Morocco: 'Marruecos', Algeria: 'Argelia', Libya: 'Libia', Egypt: 'Egipto', 'Saudi Arabia': 'Arabia Saudita',
  Yemen: 'Yemen', Somalia: 'Somalia', Russia: 'Rusia', China: 'China', Japan: 'Japón', Korea: 'Corea', India: 'India', Indonesia: 'Indonesia', Philippines: 'Filipinas', 'N.Z.': 'Nueva Zelanda', 'N. Z.': 'Nueva Zelanda',
  'New Zealand': 'Nueva Zelanda', 'Papua New Guinea': 'Papúa Nueva Guinea', Brazil: 'Brasil', Argentina: 'Argentina', Chile: 'Chile', Peru: 'Perú', Bolivia: 'Bolivia', Paraguay: 'Paraguay', Ecuador: 'Ecuador',
  Colombia: 'Colombia', Venezuela: 'Venezuela', Suriname: 'Surinam', Panama: 'Panamá', Cuba: 'Cuba', 'Dom.Rep.': 'República Dominicana', Turkey: 'Turquía', Greece: 'Grecia', Iran: 'Irán', Afghanistan: 'Afganistán',
  Pakistan: 'Pakistán', Malaysia: 'Malasia', Finland: 'Finlandia', Sweden: 'Suecia', Norway: 'Noruega', Estonia: 'Estonia', Scandanavia: 'Escandinavia', Scandinavia: 'Escandinavia', Tunisia: 'Túnez', Sudan: 'Sudán',
  Chad: 'Chad', Niger: 'Níger', Nigeria: 'Nigeria', Cameroon: 'Camerún', Congo: 'Congo', Angola: 'Angola', Zambia: 'Zambia', Botswana: 'Botsuana', Tanzania: 'Tanzania', Kenya: 'Kenia', Ethiopia: 'Etiopía',
  Mali: 'Malí', Mauritania: 'Mauritania', Ghana: 'Ghana', "Cote d'Ivoire": 'Costa de Marfil', 'S. Africa': 'Sudáfrica',
};
const SIDES = { n: 'norte', s: 'sur', e: 'este', w: 'oeste', ne: 'noreste', nw: 'noroeste', se: 'sureste', sw: 'suroeste', c: 'centro' };
const LABELS = { Total: 'Total en', Annular: 'Anular en', Hybrid: 'Híbrido en', Partial: 'Parcial en' };

function place(item) {
  const s = item.trim();
  if (!s) return '';
  if (PLACES[s]) return PLACES[s];
  const m = /^((?:n|s|e|w|ne|nw|se|sw|c)\.?)(?: & ((?:n|s|e|w|ne|nw|se|sw|c)\.?))? (.+)$/.exec(s);
  if (m && PLACES[m[3]]) {
    const sides = [m[1], m[2]].filter(Boolean).map((x) => SIDES[x.replace('.', '')]);
    return `${sides.join(' y ')} de ${PLACES[m[3]]}`;
  }
  return s;
}
export function whereEs(text) {
  const main = text.replace(/\[.*$/, ''), extra = (/\[([^\]]*)\]?/.exec(text) || [])[1];
  const list = (t) => t.split(',').map(place).filter(Boolean).join(', ');
  let out = list(main);
  if (extra) {
    const m = /^\s*(\w+)\s*:\s*(.*)$/.exec(extra);
    out += m ? ` · ${LABELS[m[1]] || m[1]}: ${list(m[2])}` : ` · ${list(extra)}`;
  }
  return out;
}
export const whereEn = (text) => text.replace(/\s*\[\s*(\w+)\s*:\s*/, ' · $1: ').replace(/\]\s*$/, '').trim();

// The Sun's ecliptic longitude at a moment (degrees, equinox of date), by the low-precision formula of the
// Astronomical Almanac (good to about 0.01°). Used to turn a meteor shower's peak, given as a solar longitude,
// into a date of a given year: Omniarch's calculation, to within a few hours.
export function solarLongitude(ms) {
  const n = (ms - Date.UTC(2000, 0, 1, 12)) / 864e5, r = Math.PI / 180;
  const L = 280.46 + 0.9856474 * n, g = (357.528 + 0.9856003 * n) * r;
  return ((L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) % 360 + 360) % 360;
}
export function dateOfSolarLongitude(lon, year) {
  // Start from the March equinox (longitude 0) plus the days the Sun takes to get there; wrap into the same year.
  let t = Date.UTC(year, 2, 20) + (lon / 0.9856) * 864e5;
  if (new Date(t).getUTCFullYear() > year) t -= 365.2422 * 864e5;
  for (let i = 0; i < 8; i++) { let d = lon - solarLongitude(t); d = ((d + 540) % 360) - 180; t += (d / 0.9856) * 864e5; }
  return new Date(t);
}
