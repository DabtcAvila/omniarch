// Earth division: the planet, its institutions, and its registered networks.
// Facts carry a source. "view" is Omniarch's opinion and is always shown as opinion.
import { sources } from './objects.mjs';
const L = (en, es) => ({ en, es });
const CHECKED = '2026-12-14';

Object.assign(sources, {
  usgs: { name: 'U.S. Geological Survey', url: 'https://pubs.usgs.gov/gip/geotime/age.html', date: null },
  unwpp: { name: 'UN World Population Prospects 2024', url: 'https://www.un.org/development/desa/pd/', date: '11 Jul 2024' },
  unmembers: { name: 'United Nations, Member States', url: 'https://www.un.org/en/about-us/member-states', date: CHECKED },
  itufacts: { name: 'ITU Facts and Figures 2026', url: 'https://www.itu.int/itu-d/reports/statistics/facts-figures-2026/', date: '3 Nov 2026' },
  energy: { name: 'Energy Institute, Statistical Review of World Energy 2026', url: 'https://www.energyinst.org/statistical-review', date: '2026' },
  rootservers: { name: 'root-servers.org', url: 'https://root-servers.org/', date: CHECKED },
  kardashev: { name: 'Jiang et al., Galaxies 10, 68 (formula from Sagan 1973)', url: 'https://www.mdpi.com/2075-4434/10/3/68', date: '2022' },
});

// Numbers used by the scale drawing and the simulations. Each one is a fact published in the Atlas or below.
export const earth = {
  scale: { r0: 8.277, m31: 761, m33: 840, edge: 46.6 }, // kpc, kpc, kpc, billion light-years
  proximaYears: '4.25',
  energy: {
    // 600.31 EJ in 2025 ÷ seconds in a year = 1.90 × 10^13 W
    humanity: { log: '13.28', label: '1.9 × 10^13' },
    // 1,361 W/m² × the disc Earth shows to the Sun (radius 6,371 km) = 1.74 × 10^17 W
    sunlight: { log: '17.24', label: '1.7 × 10^17' },
    sun: { log: '26.58', label: '3.8 × 10^26' },
  },
  facts: [
    { id: 'age', k: L('Age', 'Edad'), v: '4.54', unc: '± 0.05', unit: L('billion years', 'miles de millones de años'), src: 'usgs' },
    { id: 'mass', k: L('Mass', 'Masa'), v: '5.9722 × 10^24', unit: 'kg', src: 'earthfact' },
    { id: 'radius', k: L('Average radius', 'Radio medio'), v: '6,371', unit: 'km', src: 'earthfact' },
    { id: 'people', k: L('Humans', 'Humanos'), v: '8.2', unit: L('billion (2024)', 'mil millones (2024)'), src: 'unwpp' },
    { id: 'states', k: L('States in the United Nations', 'Estados en Naciones Unidas'), v: '193', src: 'unmembers' },
    { id: 'online', k: L('Humans using the Internet', 'Humanos que usan Internet'), v: '6.3', unit: L('billion, 76 % (2026)', 'mil millones, 76 % (2026)'), src: 'itufacts' },
    { id: 'power', k: L('Power used by humanity', 'Potencia que usa la humanidad'), v: L('about 1.9 × 10^13', 'unos 1.9 × 10^13'), unit: L('watts', 'watts'), pub: L('600.31 EJ of energy in 2025', '600.31 EJ de energía en 2025'), src: 'energy' },
    { id: 'sunlight', k: L('Sunlight that reaches it', 'Luz del Sol que le llega'), v: L('about 1.7 × 10^17', 'unos 1.7 × 10^17'), unit: L('watts', 'watts'), pub: L('1,361 W per m², times the disc it shows to the Sun', '1,361 W por m², por el disco que muestra al Sol'), src: 'earthfact' },
  ],
};

export const institutions = [
  {
    id: 'OMN-REG-000005', short: 'UN', name: L('United Nations', 'Naciones Unidas'), kind: L('Organization of states', 'Organización de Estados'),
    does: L('The place where Earth\'s states negotiate peace, law and aid.', 'El lugar donde los Estados de la Tierra negocian paz, derecho y ayuda.'),
    facts: [
      { k: L('Founded', 'Fundada'), v: L('24 October 1945', '24 de octubre de 1945') },
      { k: L('Seat', 'Sede'), v: L('New York', 'Nueva York') },
      { k: L('Members', 'Miembros'), v: L('193 states', '193 Estados') },
    ],
    fact: L('Only states can be members. Five of them can each block the main decisions of the Security Council.', 'Solo los Estados pueden ser miembros. Cinco de ellos pueden, cada uno, bloquear las decisiones principales del Consejo de Seguridad.'),
    view: L('It speaks for states. No body yet speaks for Earth as one planet.', 'Habla por los Estados. Aún ningún organismo habla por la Tierra como un solo planeta.'),
    sources: [{ name: 'un.org', url: 'https://www.un.org/en/about-us/member-states' }, { name: 'UN Charter', url: 'https://www.un.org/en/about-us/un-charter' }], checked: CHECKED,
  },
  {
    id: 'OMN-REG-000006', short: 'ITU', name: L('International Telecommunication Union', 'Unión Internacional de Telecomunicaciones'), kind: L('UN agency', 'Agencia de la ONU'),
    does: L('Shares out radio frequencies and satellite orbits among states. Sets telecom standards.', 'Reparte frecuencias de radio y órbitas de satélite entre Estados. Fija normas de telecomunicación.'),
    facts: [
      { k: L('Founded', 'Fundada'), v: L('17 May 1865, Paris', '17 de mayo de 1865, París') },
      { k: L('Seat', 'Sede'), v: L('Geneva', 'Ginebra') },
      { k: L('Members', 'Miembros'), v: L('194 states', '194 Estados') },
    ],
    fact: L('States vote. Companies and universities can join but do not vote on treaties.', 'Los Estados votan. Empresas y universidades pueden unirse, pero no votan los tratados.'),
    view: L('A working example of sharing a scarce resource by agreement. Any network between worlds will need one.', 'Un ejemplo que funciona de cómo repartir un recurso escaso por acuerdo. Cualquier red entre mundos necesitará uno.'),
    sources: [{ name: 'itu.int', url: 'https://www.itu.int/en/about/Pages/default.aspx' }, { name: 'ITU history', url: 'https://www.itu.int/en/history/Pages/ITUsHistory.aspx' }], checked: CHECKED,
  },
  {
    id: 'OMN-REG-000007', short: 'ICANN', name: L('Internet Corporation for Assigned Names and Numbers', 'Corporación de Internet para la Asignación de Nombres y Números'), kind: L('Private non-profit', 'Entidad privada sin fines de lucro'),
    does: L('Coordinates the top-level names and the numbers of the Internet.', 'Coordina los nombres de primer nivel y los números de Internet.'),
    facts: [
      { k: L('Founded', 'Fundada'), v: L('30 September 1998, California', '30 de septiembre de 1998, California') },
      { k: L('Seat', 'Sede'), v: L('Los Angeles', 'Los Ángeles') },
    ],
    fact: L('It is a corporation under California law. United States government oversight of its core functions ended on 1 October 2016.', 'Es una corporación bajo la ley de California. La supervisión del gobierno de Estados Unidos sobre sus funciones centrales terminó el 1 de octubre de 2016.'),
    view: L('A name exists on the Internet if this root lists it. That is an agreement, not a law of nature. Other roots are possible; today almost nobody would see them.', 'Un nombre existe en Internet si esta raíz lo lista. Eso es un acuerdo, no una ley natural. Otras raíces son posibles; hoy casi nadie las vería.'),
    sources: [{ name: 'icann.org', url: 'https://www.icann.org/resources/pages/governance/articles-en' }, { name: 'ICANN, 1 October 2016', url: 'https://www.icann.org/en/announcements/details/stewardship-of-iana-functions-transitions-to-global-internet-community-as-contract-with-us-government-ends-1-10-2016-en' }], checked: CHECKED,
  },
  {
    id: 'OMN-REG-000008', short: 'IETF', name: L('Internet Engineering Task Force', 'Grupo de Trabajo de Ingeniería de Internet'), kind: L('Open standards body', 'Organismo abierto de normas'),
    does: L('Writes the open technical rules of the Internet, published as RFCs.', 'Escribe las reglas técnicas abiertas de Internet, publicadas como RFC.'),
    facts: [
      { k: L('First meeting', 'Primera reunión'), v: L('16–17 January 1986, San Diego', '16 y 17 de enero de 1986, San Diego') },
      { k: L('Members', 'Miembros'), v: L('None. Anyone can take part.', 'Ninguno. Cualquiera puede participar.') },
    ],
    fact: L('It has no formal membership and no voting. Decisions are taken by rough consensus.', 'No tiene membresía formal ni votaciones. Decide por consenso aproximado.'),
    view: L('The closest existing model to how Omniarch wants to write protocols: open text, public discussion, working code.', 'El modelo existente más cercano a como Omniarch quiere escribir protocolos: texto abierto, discusión pública, código que funciona.'),
    sources: [{ name: 'ietf.org', url: 'https://www.ietf.org/about/introduction/' }, { name: 'IETF past meetings', url: 'https://www.ietf.org/meeting/past/' }], checked: CHECKED,
  },
  {
    id: 'OMN-REG-000009', short: 'IAU', name: L('International Astronomical Union', 'Unión Astronómica Internacional'), kind: L('Scientific union', 'Unión científica'),
    does: L('Names stars, planets and their features. Defines the units and constants of astronomy.', 'Nombra estrellas, planetas y sus rasgos. Define las unidades y constantes de la astronomía.'),
    facts: [
      { k: L('Founded', 'Fundada'), v: L('28 July 1919, Brussels', '28 de julio de 1919, Bruselas') },
      { k: L('Seat', 'Sede'), v: L('Paris', 'París') },
    ],
    fact: L('On 24 August 2006 it defined the word “planet”. Pluto became a dwarf planet.', 'El 24 de agosto de 2006 definió la palabra «planeta». Plutón pasó a ser planeta enano.'),
    view: L('Its names are Earth\'s standard and Omniarch records them. Other observers would use other names. That is why Omniarch also gives numbers.', 'Sus nombres son el estándar de la Tierra y Omniarch los registra. Otros observadores usarían otros nombres. Por eso Omniarch también da números.'),
    sources: [{ name: 'iau.org', url: 'https://www.iau.org/Iau/About/About.aspx' }, { name: 'IAU, 24 August 2006', url: 'https://www.iau.org/Iau/News/PR2006/iau-2006-general-assembly-resolution-votes.aspx' }], checked: CHECKED,
  },
  {
    id: 'OMN-REG-000010', short: 'ISO', name: L('International Organization for Standardization', 'Organización Internacional de Normalización'), kind: L('Standards body', 'Organismo de normas'),
    does: L('Publishes voluntary international standards for products, services and systems.', 'Publica normas internacionales voluntarias para productos, servicios y sistemas.'),
    facts: [
      { k: L('Founded', 'Fundada'), v: L('23 February 1947', '23 de febrero de 1947') },
      { k: L('Seat', 'Sede'), v: L('Geneva', 'Ginebra') },
      { k: L('Members', 'Miembros'), v: L('177 national bodies (December 2026)', '177 organismos nacionales (diciembre de 2026)') },
    ],
    fact: L('Its members are national standards bodies, one per country. Most of its standards are sold, not free.', 'Sus miembros son organismos nacionales de normas, uno por país. La mayoría de sus normas se venden; no son gratuitas.'),
    view: L('A rule that must be bought can be read by fewer people. Omniarch publishes its rules for free.', 'Una regla que hay que comprar la leen menos personas. Omniarch publica sus reglas gratis.'),
    sources: [{ name: 'iso.org', url: 'https://www.iso.org/about' }, { name: 'ISO members', url: 'https://www.iso.org/about/members' }], checked: CHECKED,
  },
  {
    id: 'OMN-REG-000011', short: 'BIPM', name: L('International Bureau of Weights and Measures', 'Oficina Internacional de Pesas y Medidas'), kind: L('Treaty organization', 'Organización de tratado'),
    does: L('Keeps the International System of Units: the metre, the kilogram, the second and the rest.', 'Mantiene el Sistema Internacional de Unidades: el metro, el kilogramo, el segundo y los demás.'),
    facts: [
      { k: L('Founded', 'Fundada'), v: L('20 May 1875, Metre Convention', '20 de mayo de 1875, Convención del Metro') },
      { k: L('Seat', 'Sede'), v: L('Sèvres, France', 'Sèvres, Francia') },
      { k: L('Members', 'Miembros'), v: L('69 states', '69 Estados') },
    ],
    fact: L('Since 20 May 2019 every unit is defined by a constant of nature, not by an object kept in a vault.', 'Desde el 20 de mayo de 2019 cada unidad se define por una constante de la naturaleza, no por un objeto guardado en una bóveda.'),
    view: L('The most universal thing Earth has agreed on. A unit defined by nature can be rebuilt anywhere. Omniarch uses these units.', 'Lo más universal que la Tierra ha acordado. Una unidad definida por la naturaleza se puede reconstruir en cualquier lugar. Omniarch usa estas unidades.'),
    sources: [{ name: 'bipm.org', url: 'https://www.bipm.org/en/measurement-units' }, { name: 'BIPM member states', url: 'https://www.bipm.org/en/member-states' }], checked: CHECKED,
  },
  {
    id: 'OMN-REG-000012', short: 'UNOOSA', name: L('UN Office for Outer Space Affairs', 'Oficina de la ONU para Asuntos del Espacio Ultraterrestre'), kind: L('UN office', 'Oficina de la ONU'),
    does: L('Supports Earth\'s committee on the peaceful use of outer space and keeps the register of objects launched.', 'Apoya al comité de la Tierra sobre el uso pacífico del espacio y lleva el registro de objetos lanzados.'),
    facts: [
      { k: L('Seat', 'Sede'), v: L('Vienna', 'Viena') },
      { k: L('Committee', 'Comité'), v: L('COPUOS, permanent since 1959, 110 states', 'COPUOS, permanente desde 1959, 110 Estados') },
      { k: L('Main treaty', 'Tratado principal'), v: L('Outer Space Treaty, in force since 10 October 1967. 118 states have joined (1 January 2026).', 'Tratado del Espacio Ultraterrestre, vigente desde el 10 de octubre de 1967. 118 Estados se han adherido (1 de enero de 2026).') },
    ],
    fact: L('Article II of the treaty: “Outer space, including the moon and other celestial bodies, is not subject to national appropriation by claim of sovereignty, by means of use or occupation, or by any other means.”', 'Artículo II del tratado: el espacio, incluidos la Luna y otros cuerpos celestes, no puede ser objeto de apropiación nacional por reivindicación de soberanía, uso u ocupación, ni de ninguna otra manera.'),
    view: L('It is the only widely accepted law beyond Earth, and it was written by Earth alone. It binds only the states that joined.', 'Es el único derecho ampliamente aceptado más allá de la Tierra, y lo escribió solo la Tierra. Obliga solo a los Estados que se adhirieron.'),
    sources: [{ name: 'unoosa.org', url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/outerspacetreaty.html' }, { name: 'COPUOS', url: 'https://www.unoosa.org/oosa/en/ourwork/copuos/history.html' }], checked: CHECKED,
  },
];

export const records = [
  {
    id: 'OMN-REG-000001', name: L('Omniarch', 'Omniarch'), kind: L('Organization', 'Organización'),
    line: L('This institution. Experimental. Founded on Earth on 14 December 2026.', 'Esta institución. Experimental. Fundada en la Tierra el 14 de diciembre de 2026.'),
  },
  {
    id: 'OMN-REG-000002', name: L('The Internet', 'Internet'), kind: L('Network', 'Red'),
    line: L('Earth\'s main public network: many independent networks that agreed on common rules.', 'La principal red pública de la Tierra: muchas redes independientes que acordaron reglas comunes.'),
    facts: [{ k: L('Humans using it', 'Humanos que la usan'), v: L('6.3 billion, 76 % (2026)', '6,300 millones, 76 % (2026)'), src: 'itufacts' }],
  },
  {
    id: 'OMN-REG-000003', name: L('Internet name root (DNS)', 'Raíz de nombres de Internet (DNS)'), kind: L('Name system', 'Sistema de nombres'),
    line: L('The single list of top-level names that almost every Internet user relies on. Coordinated through [ICANN](/earth/#OMN-REG-000007). [Every name, checked daily](/registry/names/).', 'La lista única de nombres de primer nivel de la que depende casi todo usuario de Internet. Coordinada a través de [ICANN](/earth/#OMN-REG-000007). [Cada nombre, revisado a diario](/registry/names/).'),
    facts: [{ k: L('Root servers', 'Servidores raíz'), v: L('13 names (A to M), run by 12 organizations', '13 nombres (A a M), operados por 12 organizaciones'), src: 'rootservers' }],
  },
  {
    id: 'OMN-REG-000004', name: L('omniarch.space', 'omniarch.space'), kind: L('Internet domain', 'Dominio de Internet'),
    line: L('Omniarch\'s address on the Internet. It is a name inside Earth\'s name system (OMN-REG-000003), not inside a system of our own.', 'La dirección de Omniarch en Internet. Es un nombre dentro del sistema de nombres de la Tierra (OMN-REG-000003), no dentro de un sistema propio.'),
  },
];
