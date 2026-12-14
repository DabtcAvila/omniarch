// Space missions: spacecraft working beyond Earth's orbit, or far from it.
// Each one is named by three public codes, so every fact can be asked of its source:
//   cospar: its international launch code; the first four digits are the year it was launched.
//   naif:   its number at JPL Horizons, which computes where it is now.
//   dsn:    its code in NASA's Deep Space Network, which says when Earth is talking to it.
// `what` says in a few words what it does.
const L = (en, es) => ({ en, es });
const ORBITS_MARS = L('Orbits Mars', 'En órbita de Marte');
const ON_MARS = L('Rover on Mars', 'Vehículo sobre Marte');
const ORBITS_MOON = L('Orbits the Moon', 'En órbita de la Luna');
const WATCHES_SUN = L('Watches the Sun', 'Observa el Sol');
const TELESCOPE = L('Space telescope', 'Telescopio espacial');

export const missions = [
  { key: 'voyager-1', cospar: '1977-084A', naif: -31, dsn: 'VGR1', name: 'Voyager 1', what: L('Beyond the Sun\'s wind, among the stars', 'Fuera del viento del Sol, entre las estrellas') },
  { key: 'voyager-2', cospar: '1977-076A', naif: -32, dsn: 'VGR2', name: 'Voyager 2', what: L('Beyond the Sun\'s wind, among the stars', 'Fuera del viento del Sol, entre las estrellas') },
  { key: 'soho', cospar: '1995-065A', naif: -21, dsn: 'SOHO', name: 'SOHO', what: WATCHES_SUN },
  { key: 'mars-odyssey', cospar: '2001-013A', naif: -53, dsn: 'M01O', name: 'Mars Odyssey', what: ORBITS_MARS },
  { key: 'mars-express', cospar: '2003-022A', naif: -41, dsn: 'MEX', name: 'Mars Express', what: ORBITS_MARS },
  { key: 'mro', cospar: '2005-029A', naif: -74, dsn: 'MRO', name: 'Mars Reconnaissance Orbiter', what: ORBITS_MARS },
  { key: 'new-horizons', cospar: '2006-001A', naif: -98, dsn: 'NHPC', name: 'New Horizons', what: L('Past Pluto, in the Kuiper Belt', 'Más allá de Plutón, en el cinturón de Kuiper') },
  { key: 'stereo-a', cospar: '2006-047A', naif: -234, dsn: 'STA', name: 'STEREO-A', what: WATCHES_SUN },
  { key: 'lro', cospar: '2009-031A', naif: -85, dsn: 'LRO', name: 'Lunar Reconnaissance Orbiter', what: ORBITS_MOON },
  { key: 'juno', cospar: '2011-040A', naif: -61, dsn: 'JNO', name: 'Juno', what: L('Orbits Jupiter', 'En órbita de Júpiter') },
  { key: 'curiosity', cospar: '2011-070A', naif: -76, dsn: 'MSL', name: 'Curiosity', what: ON_MARS },
  { key: 'maven', cospar: '2013-063A', naif: -202, dsn: 'MVN', name: 'MAVEN', what: ORBITS_MARS },
  { key: 'hayabusa2', cospar: '2014-076K', naif: -37, dsn: 'HYB2', name: 'Hayabusa2', what: L('Mission to asteroids', 'Misión a asteroides') },
  { key: 'tgo', cospar: '2016-017A', naif: -143, dsn: 'TGO', name: 'ExoMars Trace Gas Orbiter', what: ORBITS_MARS },
  { key: 'osiris-apex', cospar: '2016-055A', naif: -64, dsn: 'ORX', name: 'OSIRIS-APEX', what: L('On its way to the asteroid Apophis', 'En camino al asteroide Apofis') },
  { key: 'tess', cospar: '2018-038A', naif: -95, dsn: 'TESS', name: 'TESS', what: L('Looks for planets around other stars', 'Busca planetas en otras estrellas') },
  { key: 'parker', cospar: '2018-065A', naif: -96, dsn: 'SPP', name: 'Parker Solar Probe', what: L('Flies through the Sun\'s outer air', 'Vuela dentro de la atmósfera exterior del Sol') },
  { key: 'bepicolombo', cospar: '2018-080A', naif: -121, dsn: 'BEPI', name: 'BepiColombo', what: L('Mission to Mercury', 'Misión a Mercurio') },
  { key: 'solar-orbiter', cospar: '2020-010A', naif: -144, dsn: 'SOLO', name: 'Solar Orbiter', what: WATCHES_SUN },
  { key: 'hope', cospar: '2020-047A', naif: -62, dsn: 'EMM', name: 'Hope', what: ORBITS_MARS },
  { key: 'perseverance', cospar: '2020-052A', naif: -168, dsn: 'M20', name: 'Perseverance', what: ON_MARS },
  { key: 'lucy', cospar: '2021-093A', naif: -49, dsn: 'LUCY', name: 'Lucy', what: L('Visits asteroids that share Jupiter\'s orbit', 'Visita asteroides que comparten la órbita de Júpiter') },
  { key: 'jwst', cospar: '2021-130A', naif: -170, dsn: 'JWST', name: 'James Webb Space Telescope', what: TELESCOPE },
  { key: 'danuri', cospar: '2022-094A', naif: -155, dsn: 'KPLO', name: 'Danuri', what: ORBITS_MOON },
  { key: 'juice', cospar: '2023-053A', naif: -28, dsn: 'JUIC', name: 'JUICE', what: L('On its way to Jupiter\'s moons', 'En camino a las lunas de Júpiter') },
  { key: 'euclid', cospar: '2023-092A', naif: -680, dsn: 'EUCL', name: 'Euclid', what: TELESCOPE },
  { key: 'psyche', cospar: '2023-157A', naif: -255, dsn: 'PSYC', name: 'Psyche', what: L('On its way to the metal asteroid Psyche', 'En camino al asteroide metálico Psique') },
  { key: 'hera', cospar: '2024-180A', naif: -91, dsn: 'HERA', name: 'Hera', what: L('Mission to the asteroid Didymos', 'Misión al asteroide Dídimo') },
  { key: 'europa-clipper', cospar: '2024-182A', naif: -159, dsn: 'EURC', name: 'Europa Clipper', what: L('On its way to Europa, a moon of Jupiter', 'En camino a Europa, luna de Júpiter') },
];
