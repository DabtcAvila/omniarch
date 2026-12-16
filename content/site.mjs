// Institution, divisions, roadmap. Every text has English (official) and Spanish.
export const site = {
  name: 'OMNIARCH',
  url: 'https://omniarch.space',
  code: 'https://github.com/DabtcAvila/omniarch',
  // Texts and Omniarch's own data: CC BY 4.0. Code: MIT. Others' images and data keep their own licence.
  licence: { texts: 'CC BY 4.0', texts_url: 'https://creativecommons.org/licenses/by/4.0/', code: 'MIT', code_url: 'https://github.com/DabtcAvila/omniarch/blob/main/LICENSE' },
  founded: '2026-12-14',
  version: '1.25.0',
  classification: { en: 'Universal Experimental Institution', es: 'Institución Experimental Universal' },
  motto: { en: 'Beyond space. Beyond time. Beyond jurisdiction.', es: 'Más allá del espacio. Más allá del tiempo. Más allá de la jurisdicción.' },
  motto2: { en: 'The universe is not defined by its current observers.', es: 'El universo no lo definen quienes hoy lo observan.' },
  what: {
    en: 'Omniarch is an experimental institution. It records what exists, designs what can be built, and names what is not yet possible. It never mixes the three.',
    es: 'Omniarch es una institución experimental. Registra lo que existe, diseña lo que se puede construir y nombra lo que aún no es posible. Nunca mezcla las tres cosas.',
  },
  host: {
    en: 'Today this site runs on a commercial network on Earth. Omniarch owns no machines yet.',
    es: 'Hoy este sitio corre en una red comercial de la Tierra. Omniarch aún no tiene máquinas propias.',
  },
};

// The three kinds of knowledge. The codes stay in English in every language.
export const layers = {
  OBSERVED: { en: 'It exists. It has a source.', es: 'Existe. Tiene fuente.' },
  PROPOSED: { en: 'Designed by Omniarch. It can be built.', es: 'Diseñado por Omniarch. Se puede construir.' },
  SPECULATIVE: { en: 'A hypothesis. Not a fact.', es: 'Una hipótesis. No es un hecho.' },
};

export const states = {
  working: { en: 'Working', es: 'Funciona' },
  research: { en: 'In study', es: 'En estudio' },
  planned: { en: 'Planned', es: 'Planeado' },
};

// `now` is filled with real counts at build time ({docs}, {objects}, {ids}, {orgs}).
export const divisions = [
  {
    slug: 'council', name: { en: 'Council', es: 'Consejo' }, state: 'working',
    line: { en: 'Founding documents and rules.', es: 'Documentos fundacionales y reglas.' },
    now: { en: '{council} documents in force.', es: '{council} documentos vigentes.' },
    next: [
      { en: 'Compare how Earth settles disputes between states.', es: 'Comparar cómo la Tierra resuelve disputas entre Estados.' },
      { en: 'Draft rules for cooperation between civilizations.', es: 'Redactar reglas de cooperación entre civilizaciones.' },
    ],
  },
  {
    slug: 'observatory', name: { en: 'Observatory', es: 'Observatorio' }, state: 'working',
    line: { en: 'Real sky data, with sources.', es: 'Datos reales del cielo, con fuente.' },
    now: { en: '8 planets, and which ones are seen tonight. 5 live feeds, space weather among them. {missions} space missions followed: where each one is, and whether Earth is talking to it. The Space Station: where it is and when it passes over you. Eclipses up to 2040, the phases of the Moon and {meteors} meteor showers.', es: '8 planetas, y cuáles se ven esta noche. 5 fuentes en vivo, entre ellas el clima espacial. {missions} misiones espaciales seguidas: dónde está cada una y si la Tierra habla con ella. Eclipses hasta 2040, fases de la Luna y {meteors} lluvias de estrellas. La Estación Espacial: dónde está y cuándo pasa sobre ti.' },
    next: [
      { en: 'Star catalogue from ESA Gaia.', es: 'Catálogo de estrellas de ESA Gaia.' },
    ],
  },
  {
    slug: 'atlas', name: { en: 'Atlas', es: 'Atlas' }, state: 'working',
    line: { en: 'Every object has a page and a number.', es: 'Cada objeto tiene página y número.' },
    now: { en: '{planets} planets, their {stars} stars, {neighbours} neighbours of the Sun, {galaxies} nearby galaxies, {black_holes} black holes with measured masses, {moons} moons, {asteroids} asteroids that could be dangerous, {bright} naked-eye stars, {comets} comets, {dwarfs} dwarf planets, the {messier} objects of the Messier catalogue, {ngc} galaxies, clusters and nebulae of the NGC and IC catalogues and {missions} spacecraft catalogued. {objects} objects registered by hand.', es: '{planets} planetas, sus {stars} estrellas, {neighbours} vecinas del Sol, {galaxies} galaxias cercanas, {black_holes} agujeros negros con masa medida, {moons} lunas, {asteroids} asteroides que podrían ser peligrosos, {bright} estrellas a simple vista, {comets} cometas, {dwarfs} planetas enanos, los {messier} objetos del catálogo Messier, {ngc} galaxias, cúmulos y nebulosas de los catálogos NGC e IC y {missions} naves espaciales catalogados. {objects} objetos registrados a mano.' },
    next: [
      { en: 'Supernovae seen in other galaxies, linked to the galaxy.', es: 'Supernovas vistas en otras galaxias, enlazadas con su galaxia.' },
    ],
  },
  {
    slug: 'intelligence', name: { en: 'Intelligence', es: 'Inteligencia' }, state: 'planned',
    line: { en: 'Tests of thinking machines.', es: 'Pruebas a máquinas que piensan.' },
    now: { en: 'Nothing tested yet.', es: 'Aún nada probado.' },
    next: [
      { en: 'A fixed, public set of tasks.', es: 'Un conjunto fijo y público de tareas.' },
      { en: 'Run it on open and closed models.', es: 'Correrlo en modelos abiertos y cerrados.' },
      { en: 'Publish every run: date, model, settings, cost.', es: 'Publicar cada corrida: fecha, modelo, ajustes, costo.' },
      { en: 'Test what one local machine can run.', es: 'Probar qué corre en una sola máquina local.' },
    ],
  },
  {
    slug: 'network', name: { en: 'Network', es: 'Red' }, state: 'research',
    line: { en: 'Networks that do not depend on one Internet.', es: 'Redes que no dependen de un solo Internet.' },
    now: { en: '1 study. Nothing deployed.', es: '1 estudio. Nada desplegado.' },
    next: [
      { en: 'Run our own name root in a lab.', es: 'Correr una raíz de nombres propia en laboratorio.' },
      { en: 'Link two machines without the Internet.', es: 'Unir dos máquinas sin Internet.' },
      { en: 'Test messages that survive long delays.', es: 'Probar mensajes que resisten retrasos largos.' },
    ],
  },
  {
    slug: 'registry', name: { en: 'Registry', es: 'Registro' }, state: 'working',
    line: { en: 'One list of every identifier.', es: 'Una lista de todos los identificadores.' },
    now: { en: '{ids} identifiers. Search works. {tlds} top-level names of Earth, checked daily. Reservations closed.', es: '{ids} identificadores. La búsqueda funciona. {tlds} terminaciones de la Tierra, revisadas a diario. Reservas cerradas.' },
    next: [
      { en: 'Accounts, audit trail and abuse controls.', es: 'Cuentas, bitácora y control de abuso.' },
      { en: 'Then: name reservations.', es: 'Después: reserva de nombres.' },
      { en: 'Later: an experimental name server.', es: 'Más adelante: un servidor de nombres experimental.' },
    ],
  },
  {
    slug: 'cloud', name: { en: 'Cloud', es: 'Nube' }, state: 'planned',
    line: { en: 'Our own computers. None yet.', es: 'Computadoras propias. Aún ninguna.' },
    now: { en: 'No machines of our own.', es: 'Sin máquinas propias.' },
    next: [
      { en: 'Cost study: owning versus renting.', es: 'Estudio de costos: comprar contra rentar.' },
      { en: 'First own machine, listed here with proof.', es: 'Primera máquina propia, listada aquí con prueba.' },
      { en: 'A panel that shows real machines only.', es: 'Un panel que solo muestra máquinas reales.' },
    ],
  },
  {
    slug: 'protocols', name: { en: 'Protocols', es: 'Protocolos' }, state: 'working',
    line: { en: 'Open rules so systems can work together.', es: 'Reglas abiertas para que los sistemas trabajen juntos.' },
    now: { en: '{protocols} drafts. Both in use on this site.', es: '{protocols} borradores. Ambos en uso en este sitio.' },
    next: [],
  },
  {
    slug: 'archives', name: { en: 'Archives', es: 'Archivos' }, state: 'working',
    line: { en: 'Everything published. Searchable.', es: 'Todo lo publicado. Con búsqueda.' },
    now: { en: '{docs} documents. Search, filter, download.', es: '{docs} documentos. Buscar, filtrar, descargar.' },
    next: [
      { en: 'Copies kept in more than one place.', es: 'Copias guardadas en más de un lugar.' },
      { en: 'Original sources stored with each record.', es: 'Fuentes originales guardadas con cada registro.' },
    ],
  },
  {
    slug: 'futures', name: { en: 'Futures', es: 'Futuros' }, state: 'working',
    line: { en: 'Scenarios you can calculate.', es: 'Escenarios que puedes calcular.' },
    now: { en: '3 simulations.', es: '3 simulaciones.' },
    next: [
      { en: 'How long a message can be preserved.', es: 'Cuánto tiempo puede preservarse un mensaje.' },
    ],
  },
  {
    slug: 'earth', name: { en: 'Earth', es: 'Tierra' }, state: 'working',
    line: { en: 'One planet, studied from outside.', es: 'Un planeta, estudiado desde fuera.' },
    now: { en: '1 planet profile. {orgs} institutions. The 5 UN treaties on outer space: who is party to each.', es: '1 perfil de planeta. {orgs} instituciones. Los 5 tratados de la ONU sobre el espacio: quién es parte de cada uno.' },
    next: [
      { en: 'More institutions: finance, science, law.', es: 'Más instituciones: finanzas, ciencia, derecho.' },
      { en: 'More treaties: the sea, Antarctica, the climate.', es: 'Más tratados: el mar, la Antártida, el clima.' },
    ],
  },
];

export const stages = [
  {
    name: { en: 'Stage 1', es: 'Etapa 1' }, state: { en: 'Done', es: 'Hecha' }, done: true,
    items: [
      { en: 'Identity and this site', es: 'Identidad y este sitio' },
      { en: 'Founding documents', es: 'Documentos fundacionales' },
      { en: 'Observatory with real data', es: 'Observatorio con datos reales' },
      { en: 'Atlas and identifiers', es: 'Atlas e identificadores' },
      { en: 'First Earth institutions', es: 'Primeras instituciones de la Tierra' },
      { en: 'Open data', es: 'Datos abiertos' },
    ],
  },
  {
    name: { en: 'Stage 2', es: 'Etapa 2' }, state: { en: 'In progress', es: 'En curso' }, started: true,
    items: [
      { en: 'Done: database and catalogue of other worlds', es: 'Hecho: base de datos y catálogo de otros mundos' },
      { en: 'Done: nearby stars, with a map in three dimensions', es: 'Hecho: estrellas vecinas, con mapa en tres dimensiones' },
      { en: 'Done: Earth\'s name system in the Registry', es: 'Hecho: el sistema de nombres de la Tierra en el Registro' },
      { en: 'Done: nearby galaxies, with a map in three dimensions', es: 'Hecho: galaxias cercanas, con mapa en tres dimensiones' },
      { en: 'Done: black holes with measured masses, on one scale, including those born from collisions', es: 'Hecho: agujeros negros con masa medida, en una sola escala, también los nacidos de choques' },
      { en: 'Done: space missions, live from NASA\'s Deep Space Network, each with its number', es: 'Hecho: misiones espaciales, en vivo desde la Red del Espacio Profundo de NASA, cada una con su número' },
      { en: 'Done: the moons of the Solar System, each with its number', es: 'Hecho: las lunas del Sistema Solar, cada una con su número' },
      { en: 'Done: asteroids that could be dangerous, and their passes in the next 100 years', es: 'Hecho: asteroides que podrían ser peligrosos, y sus pasos en los próximos 100 años' },
      { en: 'Done: calendar of the sky, eclipses up to 2040 and phases of the Moon', es: 'Hecho: calendario del cielo, eclipses hasta 2040 y fases de la Luna' },
      { en: 'Done: the naked-eye stars on one map of the sky', es: 'Hecho: las estrellas a simple vista en un mapa del cielo' },
      { en: 'Done: the periodic comets, each with its number', es: 'Hecho: los cometas periódicos, cada uno con su número' },
      { en: 'Done: meteor showers, with the date of each peak and where they come from', es: 'Hecho: lluvias de estrellas, con la fecha de cada máximo y de dónde vienen' },
      { en: 'Done: the search asks SIMBAD about objects Omniarch does not hold yet', es: 'Hecho: la búsqueda consulta SIMBAD sobre objetos que Omniarch aún no tiene' },
      { en: 'Done: the planets tonight, from JPL Horizons', es: 'Hecho: los planetas esta noche, desde JPL Horizons' },
      { en: 'Done: space weather, live from NOAA', es: 'Hecho: clima espacial, en vivo desde NOAA' },
      { en: 'Done: the Messier catalogue, from SIMBAD', es: 'Hecho: el catálogo Messier, desde SIMBAD' },
      { en: 'Done: the five dwarf planets, from JPL and the studies that measured them', es: 'Hecho: los cinco planetas enanos, desde JPL y los estudios que los midieron' },
      { en: 'Done: the International Space Station, where it is and when it passes over you', es: 'Hecho: la Estación Espacial Internacional, dónde está y cuándo pasa sobre ti' },
      { en: 'Done: the NGC and IC catalogues, from OpenNGC', es: 'Hecho: los catálogos NGC e IC, desde OpenNGC' },
      { en: 'Done: distances to 3,924 galaxies, from Cosmicflows-4', es: 'Hecho: distancias a 3,924 galaxias, desde Cosmicflows-4' },
      { en: 'Done: black holes linked to their galaxies in the NGC and IC', es: 'Hecho: agujeros negros enlazados con sus galaxias del NGC e IC' },
      { en: 'Done: the five UN treaties on outer space, and who is party to each', es: 'Hecho: los cinco tratados de la ONU sobre el espacio, y quién es parte de cada uno' },
      { en: 'AI laboratory with own tests', es: 'Laboratorio de IA con pruebas propias' },
      { en: 'Name reservations', es: 'Reserva de nombres' },
      { en: 'More protocols', es: 'Más protocolos' },
      { en: 'Admin panel', es: 'Panel de administración' },
    ],
  },
  {
    name: { en: 'Stage 3', es: 'Etapa 3' }, state: { en: 'Later', es: 'Después' },
    items: [
      { en: 'Own network experiments', es: 'Experimentos de red propia' },
      { en: 'Own name system', es: 'Sistema de nombres propio' },
      { en: 'Own computers', es: 'Computadoras propias' },
      { en: 'Linked nodes', es: 'Nodos enlazados' },
      { en: 'Tools and data services for others', es: 'Herramientas y servicios de datos para otros' },
    ],
  },
];
