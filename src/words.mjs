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
};

// Explorer presets, stated in full so nobody has to guess what they mean.
export const LIKE_EARTH = { size: [0.8, 1.25], light: [0.5, 1.5] };
