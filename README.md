# OMNIARCH

Site, open data, live observatory feeds, the catalogue of other worlds, the map of nearby stars and the record of Earth's name system of **omniarch.space**.

## What runs today

| Part | What it is | Where |
|---|---|---|
| Pages | Static HTML in English and Spanish | `dist/` (generated) |
| Open data | Static JSON at fixed addresses | `dist/api/v1/` |
| History | Every record keeps its versions: when a list's source changes a record, it gets one more version and a line naming what changed | `recordChanges` in `src/catalog.mjs` |
| Live feeds | Relays to NASA and NOAA, cached: planets around other stars, objects passing near Earth, NASA's Deep Space Network, space weather | `src/worker.js` |
| Space Station | NASA's published trajectory (Mission Control, Houston), taken every 6 hours; where it is and when it passes over the reader, computed in the browser. The reader's location never leaves the browser; only that page may ask for it (`_headers`). Map: Natural Earth 1:110m land, public domain (`static/land-110m.json`) | `src/iss.mjs`, `static/iss.js` |
| Catalogue | Every confirmed planet outside the Solar System and its star, each with a permanent number, a page, its sources and its history | database `omniarch` (Cloudflare D1), `src/catalog.mjs`, `src/pages.mjs` |
| Nearby stars | Everything known within 10 parsecs (32.6 light-years) of the Sun, with a map in three dimensions | `content/neighbours.json` (dated copy of the source), `src/neighbours.mjs`, `static/neighbours.js` |
| Nearby galaxies | The Milky Way, Andromeda and every confirmed galaxy around them up to 3.5 megaparsecs (about 11 million light-years), with a map in three dimensions | `content/galaxies.json` (dated copy of the source), `src/galaxies.mjs`, `static/galaxies.js` |
| Black holes | Every black hole whose mass has been measured: at the centres of galaxies and born from stars, on one scale of mass | `content/black-holes.json` (dated copy of the sources), `src/blackholes.mjs`, `static/blackholes.js` |
| Naked-eye stars | Every star of the Yale Bright Star Catalogue brighter than magnitude 6 (5,023) on a map of the whole sky: constellation, brightness, distance (Hipparcos), colour, IAU name | `content/bright.json` (dated copy of the sources), `src/bright.mjs`, `static/stars.js` |
| Comets | Every numbered periodic comet (610): how often it comes back, how close it goes to the Sun, its last pass and, within 20 years, an estimate of the next | `content/comets.json` (dated copy of JPL's list), `src/comets.mjs`, `static/comets.js` |
| Messier catalogue | The 110 objects (clusters, nebulae, galaxies): kind, constellation, brightness, size and a measured distance with its study. Clusters and nebulae: SIMBAD's most recent measurement with a margin. Galaxies: Cosmicflows-4, or else SIMBAD's measurement with the most precise method (never from redshift). Galaxies already in the Atlas keep their numbers | `content/messier.json` (dated copy from SIMBAD), `src/messier.mjs`, `static/messier.js` |
| Dwarf planets | The five the IAU has named: orbit, rotation, moons and discovery from JPL; size and mass from JPL or the study that measured them, each checked against its text and DOI. Eris's rotation from a later study (JPL still gives 25.9 h) | `content/dwarfs.json` (dated copy), `src/dwarfs.mjs`, `static/dwarfs.js` |
| NGC and IC | Every NGC and IC entry that is a galaxy, a star cluster or a nebula (12,097), from OpenNGC, each value with the source OpenNGC took it from; distances to 3,924 galaxies from Cosmicflows-4 (by PGC number). Duplicate entries become other names; stars, novae and entries that name nothing are left out and counted. Messier objects and nearby galaxies keep their numbers. **Licence: CC BY-SA 4.0**, as OpenNGC; the rest of Omniarch stays CC BY 4.0 | `content/ngc.json` (dated copy of a fixed release), `src/ngc.mjs`, `static/ngc.js` |
| Space treaties | The five UN treaties on outer space and who is party to each: UNOOSA's status document (read with `pdftotext`, checked against its own totals) plus the depositary notifications after it | `content/treaties.json` (dated copy), `scripts/treaties.mjs`, `static/treaties.js` |
| Asteroids | Every asteroid NASA calls potentially hazardous (2,557), its size, how close its orbit comes, its passes near Earth in the next 100 years and whether it is on NASA's impact watch list | `content/asteroids.json` (dated copy of the sources), `src/asteroids.mjs`, `static/asteroids.js` |
| Moons | Every moon of the planets and of Pluto with an orbit computed by JPL (460), its distance, turn, tilt, and size and mass where measured | `content/moons.json` (dated copy of the sources), `src/moons.mjs`, `static/moons.js` |
| Calendar of the sky | Solar and lunar eclipses 2021–2040 (where each can be seen) and the phases of the Moon 2026–2040, shown in the visitor's time zone | `content/sky.json` (dated copy of NASA's eclipse tables), `src/sky.mjs`, `static/sky.js` |
| Meteor showers | The IAU's established meteor showers (172): this year's peak in the visitor's time zone, the constellation of each radiant and the comet or asteroid it comes from | `content/meteors.json` (dated copy of the IAU Meteor Data Center), `static/meteors.js` |
| Planets tonight | For each planet: when it is seen (after sunset, before sunrise, all night, or not: next to the Sun), whether with the naked eye, its constellation and brightness, from JPL Horizons every six hours | `src/planets.mjs`, `static/live.js` |
| Space missions | Who NASA's Deep Space Network is talking to now (every minute), where each of 27 spacecraft is (JPL Horizons, every three hours) and when Earth last received each one's signal (looked at every ten minutes) | `content/missions.mjs` (the list), `content/missions.json` (checked copy), `src/missions.mjs`, `static/missions.js` |
| Earth's name system | Every top-level Internet name (.com, .mx, .space…): kind, manager, alphabet, servers, signature; log of every change | `src/names.mjs`, `static/names.js` |
| Search | One search for everything: catalogue objects by any of their names or number, documents, institutions, top-level names (`/api/v1/search?q=`). When no object carries that exact name, SIMBAD says what it is (`/api/v1/live/simbad?q=`, kept a day) | `src/search.mjs`, `src/simbad.mjs`, `static/search.js` |
| Daily update | Asks NASA what changed, every day at 09:17 UTC; then checks the copies of the source tables and Earth's top-level names. Every ten minutes, the spacecraft Earth is receiving | `scheduled` in `src/worker.js` |
| Redirects | Sends `www.omniarch.space` and plain `http://` to `https://omniarch.space` | `www/` |

Not built yet: accounts, admin panel, name reservations, own network, own machines. The site says so on each page.

## Why this stack

- **No framework, no dependencies.** `build.mjs` is one Node script. Nothing to update, nothing to break in five years.
- **Static first.** Pages and data are plain files. Any web server can host them.
- **Content is data.** Everything lives in `content/*.mjs` as structured records with English and Spanish text. Git keeps the history of every change.
- **One small service.** Only the live feeds and the catalogue need code at request time. It uses standard `fetch` and plain SQL (SQLite), so it can move to another runtime.
- **Almost nothing from third parties in the browser.** Fonts and images are served from the site. A strict Content-Security-Policy blocks everything else. One exception: Cloudflare's cookie-free visit counter, which the zone adds by itself. Turn it off in the Cloudflare panel (Web Analytics) and remove its two hosts from the policy in `build.mjs` if you do not want it.

Cloudflare Workers hosts it today because the domain is already there and it costs nothing at this size. Moving away means copying `dist/` to another server, running `src/worker.js` (or an equivalent) for `/api/v1/live/*` and the catalogue, and loading the database from a backup (`npm run backup` writes plain SQL).

## Use

```sh
npm run build     # content → dist/
npm run dev       # build, then local server with live feeds (needs wrangler)
npm run serve     # build, then plain static server on :8080 (no live feeds)
npm run check     # editorial check: published numbers against their sources
npm run deploy    # build and publish to omniarch.space (also applies database changes)
npm run sync      # ask NASA now, without waiting for the daily update
npm run neighbours        # download a fresh dated copy of the nearby-stars table (then build and deploy)
npm run sync-neighbours   # load that copy into the database now
npm run sync-names        # check Earth's top-level names now
npm run galaxies          # download a fresh dated copy of the nearby-galaxies table (then build and deploy)
npm run sync-galaxies     # load that copy into the database now
npm run black-holes       # download a fresh dated copy of the two black-hole tables (then build and deploy)
npm run sync-black-holes  # load that copy into the database now
npm run sky               # download a fresh dated copy of NASA's eclipse and Moon-phase tables (then build and deploy)
npm run bright            # download a fresh dated copy of the naked-eye star tables (then build and deploy)
npm run sync-stars        # load that copy into the database now
npm run comets            # download a fresh dated copy of JPL's numbered periodic comets (then build and deploy)
npm run sync-comets       # load that copy into the database now
npm run messier           # download a fresh dated copy of the Messier catalogue from SIMBAD (then build and deploy)
npm run sync-messier      # load that copy into the database now
npm run dwarfs            # download a fresh dated copy of the five dwarf planets (then build and deploy)
npm run sync-dwarfs       # load that copy into the database now
npm run ngc               # download a fresh dated copy of OpenNGC's NGC and IC (then build and deploy)
npm run sync-ngc          # load that copy into the database now
npm run treaties          # read UNOOSA's treaty status again (needs pdftotext; then build and deploy)
npm run meteors           # download a fresh dated copy of the IAU's established meteor showers (then build and deploy)
npm run asteroids         # download a fresh dated copy of JPL's three asteroid services (then build and deploy)
npm run sync-asteroids    # load that copy into the database now
npm run moons             # download a fresh dated copy of JPL's two tables of moons (then build and deploy)
npm run sync-moons        # load that copy into the database now
npm run missions          # check the list of missions against JPL and NASA's network (then build and deploy)
npm run sync-missions     # ask for every spacecraft's position now
npm run backup    # full export: backups/omniarch-YYYY-MM-DD.json and backups/catalogue-YYYY-MM-DD.sql
```

Requires Node 20 or newer. `wrangler` is needed for `dev`, `deploy` and `backup`.

`npm run sync` needs the administrator key in `.admin-token` (not in git). The same key is stored in Cloudflare as the secret `ADMIN_TOKEN`. To change it: write a new one to `.admin-token`, then `wrangler secret put ADMIN_TOKEN < .admin-token`.

## Catalogue rules (enforced by `src/catalog.mjs`)

1. One source: NASA Exoplanet Archive, composite table. Asked in full on every run.
2. Numbers start at `OMN-OBJ-00001001`, issued in order of discovery. 1–1000 are for objects registered by hand.
3. A number never changes and is never reused. If NASA drops an object, its record is marked, not deleted.
4. A value with no source, or outside a believable range, is not published. It goes to a public list: `/api/v1/worlds/review`.
5. Every change to a record is kept: `/api/v1/worlds/changes`.
6. If NASA answers with fewer than 90% of the planets already held, the run stops and changes nothing.
7. A star's distance that disagrees by more than a fifth with the precise parallax NASA gives for the same star is not published (it goes to the review list).

## Nearby stars (enforced by `src/neighbours.mjs`)

1. One source: *The 10 parsec sample in the Gaia era* (Reylé et al. 2021), table version of 25 August 2023, from the CDS data centre in Strasbourg or its mirror at Harvard. The site keeps a dated copy (`content/neighbours.json`, published at `/api/v1/neighbours/source.json`), so it never depends on the source being online.
2. A star the catalogue of other worlds already holds keeps its number (matched by name, then Gaia number, then HD or HIP number). The rest were numbered from the nearest to the farthest.
3. Planets come only from NASA, never from this table.
4. Distance is 1 / parallax, with the study each parallax comes from. Spectral class keeps its own reference. A value without a reference is held for review.
5. Positions are for the year 2000, turned into the galaxy's own frame: x toward its centre, y the way the Sun travels, z up from its plane.

## Nearby galaxies (enforced by `src/galaxies.mjs`)

1. One source: the *Local Volume Database* (Pace 2025, public domain), latest release, file `comb_all.csv`. `npm run galaxies` takes a dated copy (`content/galaxies.json`, published at `/api/v1/galaxies/source.json`); the daily update loads it.
2. Scope: confirmed galaxies around the Milky Way, around Andromeda and in the field up to 3.5 Mpc, plus the large galaxies of the source's general table up to the same distance. Objects that may be galaxies or star clusters are left out and named on the page.
3. The five galaxies registered by hand (Milky Way, Andromeda, Triangulum, the two Magellanic Clouds) keep numbers 3–7. The rest were numbered from the nearest to the farthest.
4. Every value keeps the study it comes from (ADS bibcode). A value without one is held for review. Brightness in Suns is Omniarch's calculation from the published absolute magnitude (the Sun: 4.83).
5. Positions use the galaxy's own frame, like the nearby stars. The Milky Way is placed at its centre (GRAVITY 2022).

## Black holes with measured masses (enforced by `src/blackholes.mjs`)

1. Three sources. Centres of galaxies: van den Bosch (2016, ApJ 831, 134), tables 2 and 3 as distributed by VizieR. Born from stars: Table 1 of Marcel et al. (2026, Space Science Reviews 222, 80), read from the paper's LaTeX source on arXiv, each reference resolved through its bibliography. Born from a collision: GWOSC's cumulative catalogue of confident detections (GWTC, LIGO, Virgo and KAGRA), read directly or, when gwosc.org does not answer from the maintainer's network, through the administrator-only reader `/api/v1/admin/gwosc`. `npm run black-holes` takes a dated copy (`content/black-holes.json`, published at `/api/v1/black-holes/source.json`); the daily update loads it.
2. Measured masses only: a row whose lower margin reaches zero is an upper limit, left out and named on the page. A collision counts only when both bodies weigh more than 3 Suns at the low end of their measurement (no possible neutron star).
3. Five by hand from their papers: Sagittarius A* (GRAVITY 2022; keeps number 8), M87* (Event Horizon Telescope 2019; the compilation's value stays on its page as another measurement), Gaia BH1, BH2, BH3.
4. Every value keeps the study it comes from. Values that are not measurements (a companion's mass guessed from its type) and references the compilation does not list are held for review.
5. A galaxy measured twice keeps the narrower measurement; the other is shown on its page. The rest were numbered from the nearest to the farthest.
6. Omniarch calculates the width of the edge (4GM/c², as if it did not spin), writes the published powers of ten as plain numbers, and for each collision the years its wave travelled, from the published redshift with the Planck 2018 values (H0 = 67.4 km/s/Mpc, matter 0.315).

## Naked-eye stars (enforced by `src/bright.mjs`)

1. Four sources: the Yale Bright Star Catalogue, 5th edition (VizieR V/50), stars brighter than magnitude 6.0; the Hipparcos new reduction (van Leeuwen 2007, VizieR I/311), matched by position within one arcminute and brightness within one magnitude; the IAU Catalog of Star Names, matched by HD number; the official constellation boundaries (Roman 1987, VizieR VI/42). `npm run bright` takes a dated copy (`content/bright.json`, at `/api/v1/stars/source.json`).
2. Each star's constellation is computed from its position (precessed to 1875, the boundaries' equinox). The copy is refused if any star whose designation names its constellation falls outside it; all 2,727 agree.
3. A star the Atlas already held (nearby star or planet host, recognised by its HIP or HD number, or position within 1.5 arcminutes) keeps its number and gains this record. The rest are numbered from the brightest to the faintest.
4. Distance only when the parallax is at least five times its margin. The light given off, in Suns, is Omniarch's calculation (the Sun: 4.83; dust not counted).

## Asteroids that could be dangerous (enforced by `src/asteroids.mjs`)

1. Three services of NASA/JPL: the SBDB Query API (group "pha": the list and each asteroid's data), the Close Approach Data API (passes within 0.05 au in the next 100 years) and Sentry (possible impacts). `npm run asteroids` takes a dated copy (`content/asteroids.json`, at `/api/v1/asteroids/source.json`); the daily update loads it.
2. Numbered in NASA's order: numbered asteroids by number, then the rest by designation.
3. Size is the measured one; when there is none, Omniarch estimates a range from the published brightness H for a surface reflecting 25% to 5% of light, and says so.
4. Being on the list does not mean an asteroid will hit; each page says whether it is on Sentry's list, as of the copy's date.

## Moons (enforced by `src/moons.mjs`)

1. Two tables of NASA/JPL's Solar System Dynamics group: Planetary Satellite Mean Elements (orbits) and Planetary Satellite Physical Parameters (GM, radius, density). `npm run moons` takes a dated copy (`content/moons.json`, at `/api/v1/moons/source.json`); the daily update loads it.
2. Only moons with an orbit computed by JPL. A moon listed twice keeps its newer orbit. Each value keeps the reference the table gives for it.
3. The Moon keeps number 20. The rest were numbered planet by planet, from the nearest to its planet outward.
4. Omniarch calculates the mass as times the Moon's, from the published GM values. Everything else is as JPL publishes it.

## Space missions (enforced by `src/missions.mjs`)

1. The list is written by hand (`content/missions.mjs`): each spacecraft with its international launch code, its number at JPL Horizons and its code in NASA's Deep Space Network. `npm run missions` checks each one with JPL (name, launch code, a position today) and with the network's list; only the ones that pass are published (`content/missions.json`, at `/api/v1/missions/source.json`).
2. Now: `/api/v1/live/dsn` relays DSN Now as it is, kept one minute. Only antennas receiving or sending a signal; tests and upkeep are left out.
3. Heard: every ten minutes the Worker looks at DSN Now and keeps, per spacecraft, the last time its signal was being received. Nothing before the first look (14 December 2026) is claimed.
4. Where: every three hours the Worker asks JPL Horizons for each spacecraft's distance from Earth and from the Sun and the light time. If fewer than 60% answer, the last positions are kept.
5. The year of launch is the first four digits of the launch code. The spacecraft have no Omniarch numbers yet.

## Earth's name system (enforced by `src/names.mjs`)

1. Three official sources, each for its own part: IANA's list (which names exist), the root zone file from InterNIC (name servers, DNSSEC signature), IANA's Root Zone Database page (kind, manager, alphabet).
2. If the list and the zone file disagree on more than 10 names, nothing changes that day. If the list has under 90% of the names held, nothing changes.
3. If the database page fails or changes its form, the other details are kept from the last check; the list and the zone still update.
4. Every addition, removal or change is logged by day (`/api/v1/names/changes`). The log starts on the first check, 14 December 2026; IANA no longer publishes when each name was added, so no earlier history is claimed.
5. These names get no Omniarch numbers. They are Earth's; Omniarch records them under `OMN-REG-000003`.

## Licence

- Code: [MIT](LICENSE).
- Omniarch's texts and its own data: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit: “OMNIARCH, omniarch.space”.
- Data and images from others (NASA, ESA, IANA, CDS and the rest) keep their own licence and credit. Each one carries its source.

## Layout

```
content/site.mjs        institution, divisions, roadmap
content/documents.mjs   declarations, directives, protocols, research, simulations
content/directive.mjs   full text of the Foundational Directive (Spanish original, English translation)
content/objects.mjs     Atlas objects and their sources
content/earth.mjs       Earth facts, institutions, registered networks
content/images.json     real images: credit, licence, source
static/                 styles, scripts, fonts, images
src/worker.js           live feeds, catalogue addresses, daily update
src/catalog.mjs         catalogue engine: download, numbering, history, editorial hold
src/pages.mjs           catalogue pages (planet, star) and their JSON
src/render.mjs          page shell shared by the generator and the Worker
src/neighbours.mjs      nearby stars: numbering, links to the catalogue, history
src/names.mjs           Earth's name system: download, checks, change log
src/words.mjs           plain words for catalogue terms, in both languages
migrations/             database structure
static/worlds.js        explorer: search, filters, chart
static/neighbours.js    map of nearby stars and its list
static/names.js         list of Earth's top-level names
scripts/neighbours.mjs  makes the dated copy of the nearby-stars table
scripts/check.mjs       editorial check
build.mjs               generator
```

## Rules for content

1. Every record gets an identifier (`OMN-PRO-000001`). Numbers are never reused.
2. Every number names its source, unit and date. No source, no number.
3. Each record is marked OBSERVED, PROPOSED or SPECULATIVE. They are never mixed.
4. Nothing is shown as working unless it works.
5. A new scientific claim is checked against its primary source before it is published.

## Sources and licences

- Planet data: NASA NSSDCA Planetary Fact Sheet.
- Live feeds: NASA Exoplanet Archive; NASA/JPL CNEOS Close Approach Data.
- Catalogue: NASA Exoplanet Archive, Planetary Systems Composite Data. Each value links to the study it came from.
- Nearby stars: Reylé et al. 2021, A&A 650, A201, via VizieR (CDS). Each distance and class links to its study.
- Earth's name system: IANA (list of top-level domains, Root Zone Database) and the root zone file published by InterNIC.
- Images: NASA (public domain) and ESO, ESA/Hubble, ESA/Webb, NOIRLab, EHT (CC BY 4.0). Credits are in `content/images.json` and under each image.
- Fonts: Cormorant Garamond, IBM Plex Sans, IBM Plex Mono (SIL Open Font License 1.1).
