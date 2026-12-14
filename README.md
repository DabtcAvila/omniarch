# OMNIARCH

Site, open data, live observatory feeds and the catalogue of other worlds of **omniarch.space**.

## What runs today

| Part | What it is | Where |
|---|---|---|
| Pages | Static HTML in English and Spanish | `dist/` (generated) |
| Open data | Static JSON at fixed addresses | `dist/api/v1/` |
| Live feeds | Two relays to NASA sources, cached | `src/worker.js` |
| Catalogue | Every confirmed planet outside the Solar System and its star, each with a permanent number, a page, its sources and its history | database `omniarch` (Cloudflare D1), `src/catalog.mjs`, `src/pages.mjs` |
| Daily update | Asks NASA what changed, every day at 09:17 UTC | `scheduled` in `src/worker.js` |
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

## Layout

```
content/site.mjs        institution, divisions, roadmap
content/documents.mjs   declarations, directives, protocols, research, simulations
content/objects.mjs     Atlas objects and their sources
content/earth.mjs       Earth facts, institutions, registered networks
content/images.json     real images: credit, licence, source
static/                 styles, scripts, fonts, images
src/worker.js           live feeds, catalogue addresses, daily update
src/catalog.mjs         catalogue engine: download, numbering, history, editorial hold
src/pages.mjs           catalogue pages (planet, star) and their JSON
src/render.mjs          page shell shared by the generator and the Worker
src/words.mjs           plain words for catalogue terms, in both languages
migrations/             database structure
static/worlds.js        explorer: search, filters, chart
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
- Images: NASA (public domain) and ESO, ESA/Hubble, ESA/Webb, NOIRLab, EHT (CC BY 4.0). Credits are in `content/images.json` and under each image.
- Fonts: Cormorant Garamond, IBM Plex Sans, IBM Plex Mono (SIL Open Font License 1.1).
