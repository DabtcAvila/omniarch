// Plain words for the catalogue, in both languages. Shared by pages, the explorer and the generator.
const L = (en, es) => ({ en, es });

// How a planet was found: NASA's term → what it means.
export const METHODS = {
  Transit: L('Its star dims when the planet passes in front', 'Su estrella se atenúa cuando el planeta pasa por delante'),
  'Radial Velocity': L('Its star wobbles', 'Su estrella se bambolea'),
  Microlensing: L('Its gravity bent the light of a farther star', 'Su gravedad curvó la luz de una estrella más lejana'),
  Imaging: L('Seen directly', 'Visto directamente'),
  'Transit Timing Variations': L('It shifts the timing of another planet\'s passes', 'Altera el ritmo de paso de otro planeta'),
  'Eclipse Timing Variations': L('It shifts the timing of its stars\' eclipses', 'Altera el ritmo de los eclipses de sus estrellas'),
  Astrometry: L('Its star shifts position in the sky', 'Su estrella cambia de posición en el cielo'),
  'Orbital Brightness Modulation': L('The system\'s light varies along the orbit', 'La luz del sistema varía a lo largo de la órbita'),
  'Pulsar Timing': L('It shifts the rhythm of a dead star\'s pulses', 'Altera el ritmo de los pulsos de una estrella muerta'),
  'Pulsation Timing Variations': L('It shifts the rhythm of its star\'s pulsing', 'Altera el ritmo de pulsación de su estrella'),
  'Disk Kinematics': L('It disturbs the disc of gas around its star', 'Perturba el disco de gas alrededor de su estrella'),
};
export const method = (m, l) => (METHODS[m] ? METHODS[m][l] : m || '—');

export const FIELDS = {
  radius: L('Size', 'Tamaño'),
  mass: L('Mass', 'Masa'),
  period: L('Its year', 'Su año'),
  orbit: L('Distance from its star', 'Distancia a su estrella'),
  light: L('Light it receives', 'Luz que recibe'),
  temp: L('Calculated temperature', 'Temperatura calculada'),
  dist: L('Distance from the Sun', 'Distancia al Sol'),
  size: L('Size', 'Tamaño'),
  name: L('Name', 'Nombre'),
  host: L('Star', 'Estrella'),
  method: L('How it was found', 'Cómo se encontró'),
  year: L('Year found', 'Año del hallazgo'),
  pubdate: L('Date published', 'Fecha de publicación'),
  facility: L('Found by', 'Hallado por'),
  disputed: L('Disputed', 'En disputa'),
  twoStars: L('Orbits two stars', 'Gira alrededor de dos estrellas'),
  massKind: L('Kind of mass', 'Tipo de masa'),
  stars: L('Stars in the system', 'Estrellas en el sistema'),
  status: L('Listing', 'Listado'),
  source: L('Sources', 'Fuentes'),
  neighbour: L('Nearby stars', 'Estrellas vecinas'),
};

// Nearby stars: the one source.
export const NEAR_SOURCE = { name: 'The 10 parsec sample in the Gaia era (Reylé et al. 2021)', url: 'https://ui.adsabs.harvard.edu/abs/2021A%26A...650A.201R', table: 'https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=J%2FA%2BA%2F650%2FA201' };
// Kinds as the source names them.
export const NEAR_KINDS = {
  '*': { name: L('Star', 'Estrella') },
  LM: { name: L('Low-mass star', 'Estrella de poca masa'), note: L('Small, cool and faint. The most common kind.', 'Pequeña, fría y tenue. El tipo más común.') },
  BD: { name: L('Brown dwarf', 'Enana marrón'), note: L('Too small to shine like a star.', 'Demasiado pequeña para brillar como una estrella.') },
  WD: { name: L('White dwarf', 'Enana blanca'), note: L('What is left of a star that burned out.', 'Lo que queda de una estrella que se apagó.') },
};
export const nearKind = (type, l) => {
  const k = NEAR_KINDS[type.replace('?', '')];
  return k ? k.name[l] + (type.endsWith('?') ? (l === 'es' ? ' (tipo en duda)' : ' (kind in doubt)') : '') : type;
};
// Spectral class → what it looks like. The letter is the published one.
const COLOURS = {
  O: L('blue, extremely hot', 'azul, extremadamente caliente'), B: L('blue-white, very hot', 'blanco azulado, muy caliente'),
  A: L('white, hot', 'blanca, caliente'), F: L('yellow-white', 'blanco amarillento'), G: L('yellow, like the Sun', 'amarilla, como el Sol'),
  K: L('orange', 'naranja'), M: L('red, cool', 'roja, fría'), L: L('dark red, very cool', 'rojo oscuro, muy fría'),
  T: L('almost dark, very cool', 'casi oscura, muy fría'), Y: L('dark, the coolest kind known', 'oscura, el tipo más frío conocido'),
  D: L('white dwarf', 'enana blanca'),
};
export const classLetter = (sp) => (/[OBAFGKMLTYD]/.exec((sp || '').replace(/^sd/, '')) || [''])[0];
export const colourOf = (sp, l) => (COLOURS[classLetter(sp)] ? COLOURS[classLetter(sp)][l] : '');

// A reference code (bibcode) → a short readable citation and its address.
const KNOWN_REFS = { '2020yCat.1350....0G': 'Gaia EDR3 (2020)', '2018yCat.1345....0G': 'Gaia DR2 (2018)', '2022yCat.1355....0G': 'Gaia DR3 (2022)', '2007A&A...474..653V': 'Hipparcos, van Leeuwen (2007)', '2023ApJ...944...94T': 'Cosmicflows-4, Tully et al. (2023)' };
export const citation = (bib) => {
  if (KNOWN_REFS[bib]) return KNOWN_REFS[bib];
  const journal = bib.slice(4, 9).replace(/\./g, ''), volume = bib.slice(9, 13).replace(/\./g, '');
  return `${journal}${volume ? ' ' + volume : ''} (${bib.slice(0, 4)})`;
};
export const refUrl = (bib) => `https://ui.adsabs.harvard.edu/abs/${encodeURIComponent(bib)}`;

// Explorer presets, stated in full so nobody has to guess what they mean.
export const LIKE_EARTH = { size: [0.8, 1.25], light: [0.5, 1.5] };
