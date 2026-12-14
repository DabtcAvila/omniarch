# OMNIARCH

Site, open data and live observatory feeds of **omniarch.space**.

## What runs today

| Part | What it is | Where |
|---|---|---|
| Pages | Static HTML in English and Spanish | `dist/` (generated) |
| Open data | Static JSON at fixed addresses | `dist/api/v1/` |
| Live feeds | Two relays to NASA sources, cached | `src/worker.js` |
| Redirects | Sends `www.omniarch.space` and plain `http://` to `https://omniarch.space` | `www/` |

Not built yet: accounts, admin panel, name reservations, own network, own machines. The site says so on each page.

## Why this stack

- **No framework, no dependencies.** `build.mjs` is one Node script. Nothing to update, nothing to break in five years.
- **Static first.** Pages and data are plain files. Any web server can host them.
- **Content is data.** Everything lives in `content/*.mjs` as structured records with English and Spanish text. Git keeps the history of every change.
- **One small service.** Only the two live feeds need code at request time. It uses standard `fetch`, so it can move to another runtime.
- **Almost nothing from third parties in the browser.** Fonts and images are served from the site. A strict Content-Security-Policy blocks everything else. One exception: Cloudflare's cookie-free visit counter, which the zone adds by itself. Turn it off in the Cloudflare panel (Web Analytics) and remove its two hosts from the policy in `build.mjs` if you do not want it.

Cloudflare Workers hosts it today because the domain is already there and it costs nothing at this size. Moving away means copying `dist/` to another server and running `src/worker.js` (or any equivalent relay) for `/api/v1/live/*`.

## Use

```sh
npm run build     # content → dist/
npm run dev       # build, then local server with live feeds (needs wrangler)
npm run serve     # build, then plain static server on :8080 (no live feeds)
npm run deploy    # build and publish to omniarch.space
npm run backup    # full export to backups/omniarch-YYYY-MM-DD.json
```

Requires Node 20 or newer. `wrangler` is only needed for `dev` and `deploy`.

## Layout

```
content/site.mjs        institution, divisions, roadmap
content/documents.mjs   declarations, directives, protocols, research, simulations
content/objects.mjs     Atlas objects and their sources
content/earth.mjs       Earth facts, institutions, registered networks
content/images.json     real images: credit, licence, source
static/                 styles, scripts, fonts, images
src/worker.js           live feeds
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
- Images: NASA (public domain) and ESO, ESA/Hubble, ESA/Webb, NOIRLab, EHT (CC BY 4.0). Credits are in `content/images.json` and under each image.
- Fonts: Cormorant Garamond, IBM Plex Sans, IBM Plex Mono (SIL Open Font License 1.1).
