// Atlas: observed objects only. Number 1 is the largest thing that can be observed.
// Every fact names its source. `pub` keeps the value exactly as the source published it
// when the page shows it converted to plainer units. All sources were opened on 14 December 2026.
const L = (en, es) => ({ en, es });

export const sources = {
  nssdca: { name: 'NASA NSSDCA Planetary Fact Sheet', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/', date: '13 Nov 2026' },
  moons: { name: 'NASA Science, Moons: Facts', url: 'https://science.nasa.gov/solar-system/moons/facts/', date: 'Oct 2026' },
  moonfact: { name: 'NASA NSSDCA Moon Fact Sheet', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html', date: '11 Jan 2024' },
  earthfact: { name: 'NASA NSSDCA Earth Fact Sheet', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html', date: '15 Nov 2024' },
  sunfact: { name: 'NASA NSSDCA Sun Fact Sheet', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html', date: '9 May 2024' },
  planck: { name: 'Planck Collaboration, A&A 641, A6', url: 'https://arxiv.org/abs/1807.06209', date: '2020' },
  gott: { name: 'Gott et al., ApJ 624, 463', url: 'https://arxiv.org/abs/astro-ph/0310571', date: '2005' },
  imagine: { name: 'NASA Goddard, Imagine the Universe', url: 'https://imagine.gsfc.nasa.gov/features/cosmic/local_group_info.html', date: null },
  nasagalaxies: { name: 'NASA Science, Galaxies', url: 'https://science.nasa.gov/universe/galaxies/', date: '12 Aug 2026' },
  nasamw: { name: 'NASA Science, Our Milky Way Galaxy', url: 'https://science.nasa.gov/universe/exoplanets/our-milky-way-galaxy-how-big-is-space/', date: '22 Apr 2024' },
  gravity: { name: 'GRAVITY Collaboration, A&A 657, L12', url: 'https://arxiv.org/abs/2112.07478', date: '2022' },
  voyager1: { name: 'NASA Science, Voyager 1', url: 'https://science.nasa.gov/mission/voyager/voyager-1/', date: '21 Aug 2024' },
  parker: { name: 'NASA Science, Parker Solar Probe closest pass', url: 'https://science.nasa.gov/science-research/heliophysics/nasas-parker-solar-probe-makes-history-with-closest-pass-to-sun/', date: '24 Dec 2024' },
  starshot: { name: 'Breakthrough Initiatives, Starshot', url: 'https://breakthroughinitiatives.org/news/4', date: '2016' },
  li2021: { name: 'Li et al., ApJ 920, 84', url: 'https://arxiv.org/abs/2107.08029', date: '2021' },
  breuval: { name: 'Breuval et al., ApJ 951, 118', url: 'https://arxiv.org/abs/2304.00037', date: '2023' },
  pietrzynski: { name: 'Pietrzyński et al., Nature 567, 200', url: 'https://arxiv.org/abs/1903.08096', date: '2019' },
  graczyk: { name: 'Graczyk et al., ApJ 904, 13', url: 'https://arxiv.org/abs/2010.08754', date: '2020' },
  connelly: { name: 'Connelly et al., Science 338, 651', url: 'https://pubmed.ncbi.nlm.nih.gov/23118187/', date: '2012' },
  voyager: { name: 'NASA Science, Voyager Interstellar Mission', url: 'https://science.nasa.gov/mission/voyager/interstellar-mission/', date: '5 Nov 2026' },
  iau: { name: 'IAU Resolutions', url: 'https://www.iau.org/Iau/Publications/List-of-Resolutions.aspx', date: null },
  gaia: { name: 'ESA Gaia Data Release 3', url: 'https://www.cosmos.esa.int/web/gaia/dr3', date: '2022' },
};

const K = {
  diameter: L('Diameter', 'Diámetro'),
  mass: L('Mass', 'Masa'),
  distance: L('Distance from the Sun', 'Distancia al Sol'),
  period: L('One orbit around the Sun', 'Una vuelta al Sol'),
  temperature: L('Average temperature', 'Temperatura media'),
  moons: L('Known moons', 'Lunas conocidas'),
};
const U = {
  mkm: L('million km', 'millones de km'), days: L('days', 'días'), ly: L('light-years', 'años luz'),
  mly: L('million light-years', 'millones de años luz'), gly: L('billion light-years', 'miles de millones de años luz'),
  gyr: L('billion years', 'miles de millones de años'), myr: L('million years', 'millones de años'),
  stars: L('billion', 'miles de millones'),
};
const about = (n) => L(`about ${n}`, `unos ${n}`);

const planet = (n, slug, name, line, [diameter, mass, distance, period, temperature, moons]) => ({
  id: `OMN-OBJ-${String(n).padStart(8, '0')}`, slug, name, line, planet: true,
  kind: L('Planet', 'Planeta'), parent: 'OMN-OBJ-00000009', image: slug,
  facts: [
    { id: 'diameter', k: K.diameter, v: diameter, unit: 'km', src: 'nssdca' },
    { id: 'mass', k: K.mass, v: `${mass} × 10^24`, raw: mass, unit: 'kg', src: 'nssdca' },
    { id: 'distance', k: K.distance, v: distance, unit: U.mkm, src: 'nssdca' },
    { id: 'period', k: K.period, v: period, unit: U.days, src: 'nssdca' },
    { id: 'temperature', k: K.temperature, v: temperature, unit: '°C', src: 'nssdca' },
    { id: 'moons', k: K.moons, v: moons, src: 'moons' },
  ],
});

const fromSun = L('Distance from the Sun', 'Distancia al Sol');

export const objects = [
  {
    id: 'OMN-OBJ-00000001', slug: 'observable-universe', parent: null, image: 'deep-field',
    name: L('Observable Universe', 'Universo observable'), kind: L('Region of space', 'Región del espacio'),
    line: L('Everything whose light has had time to reach an observer.', 'Todo aquello cuya luz ha tenido tiempo de llegar a un observador.'),
    facts: [
      { id: 'age', k: L('Age of the universe', 'Edad del universo'), v: '13.787', unc: '± 0.020', unit: U.gyr, src: 'planck' },
      { id: 'radius', k: L('Distance to the edge', 'Distancia al límite'), v: about('46.6'), unit: U.gly, pub: '14,283 Mpc', src: 'gott' },
      { id: 'width', k: L('Width', 'Ancho'), v: about('93'), unit: U.gly, pub: L('twice the distance to the edge', 'el doble de la distancia al límite'), src: 'gott' },
    ],
    note: L('The picture shows a tiny part of it. The edge is farther than its age in light-years because space has stretched while the light travelled. Each observer sees a different observable universe.', 'La imagen muestra una parte mínima. El límite está más lejos que su edad en años luz porque el espacio se estiró mientras la luz viajaba. Cada observador ve un universo observable distinto.'),
  },
  {
    id: 'OMN-OBJ-00000002', slug: 'local-group', parent: 'OMN-OBJ-00000001', image: null,
    name: L('Local Group', 'Grupo Local'), kind: L('Group of galaxies', 'Grupo de galaxias'),
    line: L('The group of galaxies that holds the Milky Way and Andromeda.', 'El grupo de galaxias que contiene a la Vía Láctea y a Andrómeda.'),
    noImage: L('No image exists. Nobody has seen the group from outside.', 'No existe imagen. Nadie ha visto el grupo desde fuera.'),
    facts: [
      { id: 'width', k: L('Width', 'Ancho'), v: L('nearly 10', 'casi 10'), unit: U.mly, src: 'imagine' },
      { id: 'members', k: L('Known galaxies', 'Galaxias conocidas'), v: L('over 50', 'más de 50'), src: 'nasagalaxies' },
    ],
  },
  {
    id: 'OMN-OBJ-00000003', slug: 'milky-way', parent: 'OMN-OBJ-00000002', image: 'milky-way',
    name: L('Milky Way', 'Vía Láctea'), kind: L('Galaxy', 'Galaxia'),
    line: L('The galaxy that holds the Sun.', 'La galaxia que contiene al Sol.'),
    facts: [
      { id: 'width', k: L('Width', 'Ancho'), v: about('100,000'), unit: U.ly, src: 'nasamw' },
      { id: 'stars', k: L('Stars', 'Estrellas'), v: L('100 to 400', '100 a 400'), unit: U.stars, src: 'nasamw' },
      { id: 'r0', k: L('From the Sun to the centre', 'Del Sol al centro'), v: about('27,000'), unit: U.ly, pub: '8,277 ± 9 pc', src: 'gravity' },
    ],
    note: L('The picture is taken from inside. No picture from outside exists.', 'La imagen está tomada desde dentro. No existe imagen desde fuera.'),
  },
  {
    id: 'OMN-OBJ-00000004', slug: 'andromeda', parent: 'OMN-OBJ-00000002', image: 'andromeda', aliases: ['M31', 'NGC 224'],
    name: L('Andromeda Galaxy', 'Galaxia de Andrómeda'), kind: L('Galaxy', 'Galaxia'),
    line: L('The nearest large galaxy to the Milky Way.', 'La galaxia grande más cercana a la Vía Láctea.'),
    facts: [{ id: 'distance', k: fromSun, v: about('2.48'), unit: U.mly, pub: '761 ± 11 kpc', src: 'li2021' }],
  },
  {
    id: 'OMN-OBJ-00000005', slug: 'triangulum', parent: 'OMN-OBJ-00000002', image: 'triangulum', aliases: ['M33', 'NGC 598'],
    name: L('Triangulum Galaxy', 'Galaxia del Triángulo'), kind: L('Galaxy', 'Galaxia'),
    line: L('A spiral galaxy near Andromeda.', 'Una galaxia espiral cerca de Andrómeda.'),
    facts: [{ id: 'distance', k: fromSun, v: about('2.74'), unit: U.mly, pub: '840 ± 11 kpc', src: 'breuval' }],
  },
  {
    id: 'OMN-OBJ-00000006', slug: 'lmc', parent: 'OMN-OBJ-00000002', image: 'lmc', aliases: ['LMC'],
    name: L('Large Magellanic Cloud', 'Nube Mayor de Magallanes'), kind: L('Galaxy', 'Galaxia'),
    line: L('A small galaxy next to the Milky Way.', 'Una galaxia pequeña junto a la Vía Láctea.'),
    facts: [{ id: 'distance', k: fromSun, v: about('162,000'), unit: U.ly, pub: '49.59 ± 0.09 ± 0.54 kpc', src: 'pietrzynski' }],
  },
  {
    id: 'OMN-OBJ-00000007', slug: 'smc', parent: 'OMN-OBJ-00000002', image: null, aliases: ['SMC'],
    name: L('Small Magellanic Cloud', 'Nube Menor de Magallanes'), kind: L('Galaxy', 'Galaxia'),
    line: L('A smaller galaxy next to the Milky Way.', 'Una galaxia más pequeña junto a la Vía Láctea.'),
    facts: [{ id: 'distance', k: fromSun, v: about('204,000'), unit: U.ly, pub: '62.44 ± 0.47 ± 0.81 kpc', src: 'graczyk' }],
  },
  {
    id: 'OMN-OBJ-00000008', slug: 'sagittarius-a', parent: 'OMN-OBJ-00000003', image: 'sagittarius-a', aliases: ['Sgr A*'],
    name: L('Sagittarius A*', 'Sagitario A*'), kind: L('Black hole', 'Agujero negro'),
    line: L('The black hole at the centre of the Milky Way.', 'El agujero negro en el centro de la Vía Láctea.'),
    facts: [
      { id: 'mass', k: K.mass, v: '4.297', unc: '± 0.012', unit: L('million Suns', 'millones de soles'), src: 'gravity' },
      { id: 'distance', k: fromSun, v: about('27,000'), unit: U.ly, pub: '8,277 ± 9 pc', src: 'gravity' },
    ],
  },
  {
    id: 'OMN-OBJ-00000009', slug: 'solar-system', parent: 'OMN-OBJ-00000003', image: null,
    name: L('Solar System', 'Sistema Solar'), kind: L('Planetary system', 'Sistema planetario'),
    line: L('The Sun and everything that orbits it.', 'El Sol y todo lo que gira a su alrededor.'),
    noImage: L('No single photograph of the whole system exists.', 'No existe una fotografía del sistema completo.'),
    facts: [
      { id: 'age', k: L('Age', 'Edad'), v: '4,567.30', unc: '± 0.16', unit: U.myr, src: 'connelly' },
      { id: 'planets', k: L('Planets', 'Planetas'), v: '8', pub: L('IAU definition, 24 August 2006', 'definición de la IAU, 24 de agosto de 2006'), src: 'iau' },
      { id: 'edge', k: L('Where the Sun\'s wind ends', 'Donde termina el viento del Sol'), v: about('18'), unit: L('billion km', 'mil millones de km'), pub: L('about 122 au, crossed by Voyager 1 on 25 August 2012', 'unas 122 ua, cruzado por Voyager 1 el 25 de agosto de 2012'), src: 'voyager' },
    ],
  },
  {
    id: 'OMN-OBJ-00000010', slug: 'sun', parent: 'OMN-OBJ-00000009', image: 'sun',
    name: L('Sun', 'Sol'), kind: L('Star', 'Estrella'),
    line: L('The star at the centre of the Solar System.', 'La estrella en el centro del Sistema Solar.'),
    facts: [
      { id: 'radius', k: L('Radius', 'Radio'), v: '695,700', unit: 'km', pub: L('IAU 2015 nominal value', 'valor nominal IAU 2015'), src: 'iau' },
      { id: 'temperature', k: L('Surface temperature', 'Temperatura de la superficie'), v: about('5,500'), unit: '°C', pub: '5,772 K', src: 'iau' },
      { id: 'mass', k: K.mass, v: '1.9884 × 10^30', unit: 'kg', src: 'sunfact' },
      { id: 'power', k: L('Power it gives off', 'Potencia que emite'), v: '3.828 × 10^26', unit: L('watts', 'watts'), src: 'sunfact' },
    ],
  },
  {
    id: 'OMN-OBJ-00000011', slug: 'proxima-centauri', parent: 'OMN-OBJ-00000003', image: 'proxima-centauri', aliases: ['Alpha Centauri C'], catalogStar: true,
    name: L('Proxima Centauri', 'Próxima Centauri'), kind: L('Star', 'Estrella'),
    line: L('The nearest known star to the Sun.', 'La estrella conocida más cercana al Sol.'),
    facts: [{ id: 'distance', k: fromSun, v: '4.2465', unc: '± 0.0003', unit: U.ly, pub: L('parallax 768.0665 ± 0.0499 mas', 'paralaje 768.0665 ± 0.0499 mas'), src: 'gaia' }],
  },
  planet(12, 'mercury', L('Mercury', 'Mercurio'), L('The smallest planet and the closest to the Sun.', 'El planeta más pequeño y el más cercano al Sol.'), ['4,879', '0.330', '57.9', '88.0', '167', '0']),
  planet(13, 'venus', L('Venus', 'Venus'), L('The hottest planet. Thick clouds trap the heat.', 'El planeta más caliente. Nubes densas atrapan el calor.'), ['12,104', '4.87', '108.2', '224.7', '464', '0']),
  planet(14, 'earth', L('Earth', 'Tierra'), L('The only world where life is known.', 'El único mundo donde se conoce vida.'), ['12,756', '5.97', '149.6', '365.2', '15', '1']),
  planet(15, 'mars', L('Mars', 'Marte'), L('A cold desert world. Robots from Earth have driven on it.', 'Un mundo desértico y frío. Robots de la Tierra han rodado sobre él.'), ['6,792', '0.642', '228.0', '687.0', '−65', '2']),
  planet(16, 'jupiter', L('Jupiter', 'Júpiter'), L('The largest planet. More than twice the mass of all the others together.', 'El planeta más grande. Más del doble de la masa de todos los demás juntos.'), ['142,984', '1,898', '778.5', '4,331', '−110', '115']),
  planet(17, 'saturn', L('Saturn', 'Saturno'), L('A giant with wide rings of ice.', 'Un gigante con anchos anillos de hielo.'), ['120,536', '568', '1,432.0', '10,747', '−140', '293']),
  planet(18, 'uranus', L('Uranus', 'Urano'), L('An ice giant that spins on its side.', 'Un gigante de hielo que gira de lado.'), ['51,118', '86.8', '2,867.0', '30,589', '−195', '29']),
  planet(19, 'neptune', L('Neptune', 'Neptuno'), L('The farthest planet from the Sun.', 'El planeta más lejano del Sol.'), ['49,528', '102', '4,515.0', '59,800', '−200', '16']),
  {
    id: 'OMN-OBJ-00000020', slug: 'moon', parent: 'OMN-OBJ-00000014', image: 'moon',
    name: L('Moon', 'Luna'), kind: L('Natural satellite', 'Satélite natural'),
    line: L('Earth\'s only natural satellite. Humans walked on it between 1969 and 1972.', 'El único satélite natural de la Tierra. Hubo humanos caminando en ella entre 1969 y 1972.'),
    facts: [
      { id: 'diameter', k: K.diameter, v: '3,475', unit: 'km', src: 'nssdca' },
      { id: 'mass', k: K.mass, v: '0.073 × 10^24', unit: 'kg', src: 'nssdca' },
      { id: 'distance', k: L('Distance from Earth', 'Distancia a la Tierra'), v: '384,400', unit: 'km', src: 'moonfact' },
      { id: 'period', k: L('One orbit around Earth', 'Una vuelta a la Tierra'), v: '27.3', unit: U.days, src: 'nssdca' },
      { id: 'temperature', k: K.temperature, v: '−20', unit: '°C', src: 'nssdca' },
    ],
  },
];
