// Shared page shell. Used by the generator (build.mjs) and by the Worker (catalogue pages),
// so a page made from the database looks exactly like a page made from a file.
import { site, states, divisions } from '../content/site.mjs';

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const tr = (x, l) => (x == null ? '' : typeof x === 'string' ? x : x[l] ?? x.en ?? '');
export const L = (en, es) => ({ en, es });
export const href = (l, p) => (l === 'en' ? '' : '/es') + p;
export const num = (s) => esc(s).replace(/10\^(-?\d+)/g, '10<sup>$1</sup>');
export const inline = (s, l) => esc(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, url) => `<a href="${url.startsWith('/') ? href(l, url) : url}">${text}</a>`);
export const date = (iso, l) => new Intl.DateTimeFormat(l === 'es' ? 'es-MX' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso.length === 10 ? iso + 'T00:00:00Z' : iso));
export const classOf = (id) => id.split('-')[1];
export const objId = (n) => `OMN-OBJ-${String(n).padStart(8, '0')}`;
export const data = (id, x) => `<script type="application/json" id="${id}">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`;

export const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self' https://static.cloudflareinsights.com; connect-src 'self' https://cloudflareinsights.com; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
export const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), camera=(), microphone=(), payment=()',
  'Strict-Transport-Security': 'max-age=31536000',
  'Content-Security-Policy': CSP,
};

export const emblem = (size = 30) => `<svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><circle cx="32" cy="32" r="30"/><ellipse cx="32" cy="32" rx="30" ry="10.5" transform="rotate(-24 32 32)"/><ellipse cx="32" cy="32" rx="19.5" ry="6.8" transform="rotate(-24 32 32)"/><path d="M24.5 45V30.5a7.5 7.5 0 0 1 15 0V45" stroke="#04060a" stroke-width="5.5"/><path d="M24.5 45V30.5a7.5 7.5 0 0 1 15 0V45" stroke="#c4ad72" stroke-width="2"/><circle cx="59.4" cy="19.8" r="1.9" fill="currentColor" stroke="none"/><circle cx="14.2" cy="39.9" r="1.5" fill="currentColor" stroke="none"/></svg>`;
export const layerBadges = (ls) => ls.map((k) => `<span class="badge ${k}">${k}</span>`).join('');
export const stateBadge = (k, l) => `<span class="state ${k}">${esc(tr(states[k], l))}</span>`;

export function layout({ l, path, title, desc, body, scripts = [], current = '', noindex = false }) {
  const full = title ? `${title} — OMNIARCH` : `OMNIARCH — ${tr(site.classification, l)}`;
  const other = l === 'en' ? 'es' : 'en';
  const clean = path.replace(/#.*/, '');
  const nav = divisions.map((d) => `<li><a href="${href(l, `/${d.slug}/`)}"${current === d.slug ? ' aria-current="page"' : ''}>${esc(tr(d.name, l))}</a></li>`).join('');
  const foot = divisions.map((d) => `<li><a href="${href(l, `/${d.slug}/`)}">${esc(tr(d.name, l))}</a></li>`).join('');
  return `<!doctype html>
<html lang="${l}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${site.url}${href(l, clean)}">
<link rel="alternate" hreflang="en" href="${site.url}${clean}">
<link rel="alternate" hreflang="es" href="${site.url}/es${clean}">
<link rel="alternate" hreflang="x-default" href="${site.url}${clean}">`}
<meta name="theme-color" content="#04060a">
<meta property="og:site_name" content="OMNIARCH">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${site.url}${href(l, clean)}">
<meta property="og:image" content="${site.url}/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/cormorant-500.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/plex-sans-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/plex-mono-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/styles.css">
${['/site.js', ...scripts].map((s) => `<script src="${s}" defer></script>`).join('\n')}
</head>
<body>
<a class="skip" href="#main">${l === 'es' ? 'Ir al contenido' : 'Skip to content'}</a>
<header class="site-header"><div class="wrap">
<a class="brand" href="${href(l, '/')}" aria-label="OMNIARCH">${emblem()}<span>OMNIARCH</span></a>
<input class="menu-box" type="checkbox" id="menu" aria-label="${l === 'es' ? 'Abrir menú' : 'Open menu'}">
<label class="menu-btn" for="menu">${l === 'es' ? 'Menú' : 'Menu'}</label>
<nav class="nav" aria-label="${l === 'es' ? 'Divisiones' : 'Divisions'}"><ul>${nav}</ul></nav>
<a class="lang" href="${href(other, clean)}" hreflang="${other}" lang="${other}">${other === 'es' ? 'Español' : 'English'}</a>
</div></header>
<main id="main">
${body}
</main>
<footer class="site-footer"><div class="wrap">
<div class="top">
<div class="stack"><a class="brand" href="${href(l, '/')}">${emblem(34)}<span>OMNIARCH</span></a>
<p>${esc(tr(site.classification, l))}.<br>${esc(tr(site.motto, l))}</p>
<p class="small">${esc(tr(site.host, l))}</p></div>
<ul class="links">${foot}<li><a href="${href(l, '/api/')}">${l === 'es' ? 'Datos abiertos' : 'Open data'}</a></li><li><a href="${site.code}" rel="noopener">${l === 'es' ? 'Código fuente' : 'Source code'}</a></li></ul>
</div>
<div class="bottom"><span>OMNIARCH · ${l === 'es' ? 'Fundada el' : 'Founded'} ${date(site.founded, l)}</span><span>${l === 'es' ? 'Textos y datos' : 'Texts and data'}: <a href="${site.licence.texts_url}" rel="license noopener">${site.licence.texts}</a>${l === 'es' ? ', salvo donde se indique otra' : ', unless another is stated'} · ${l === 'es' ? 'Código' : 'Code'}: <a href="${site.licence.code_url}" rel="license noopener">${site.licence.code}</a></span><span>${l === 'es' ? 'Versión' : 'Version'} ${site.version}</span></div>
</div></footer>
</body>
</html>
`;
}

export function head({ l, crumbs = [], title, lead, extra = '' }) {
  const c = crumbs.map(([t, p]) => (p ? `<a href="${href(l, p)}">${esc(t)}</a>` : `<span>${esc(t)}</span>`)).join('<span aria-hidden="true">/</span>');
  return `<header class="page-head"><div class="wrap">
<p class="eyebrow">${c}</p>
<h1 class="title">${esc(title)}</h1>
${lead ? `<p class="lead wide">${esc(lead)}</p>` : ''}
${extra ? `<div class="badges">${extra}</div>` : ''}
</div></header>`;
}

export const section = (l, eyebrow, title, inner, { alt = false, id = '', aside = '' } = {}) => `<section class="section${alt ? ' alt' : ''}"${id ? ` id="${id}"` : ''}><div class="wrap">
<div class="section-head"><div><p class="eyebrow">${esc(eyebrow)}</p>${title ? `<h2>${esc(title)}</h2>` : ''}</div>${aside}</div>
${inner}
</div></section>`;
