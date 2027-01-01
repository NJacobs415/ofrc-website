#!/usr/bin/env node
/* Zero-dependency static build. `node build.js` -> _site/
 *
 * Launch version (FareHarbor booking) builds at /.
 * Held version (BizMate ticketing) builds at /v2/.
 * Shared pages are built once, at /.
 */
import fs from 'node:fs';
import path from 'node:path';

const OUT = '_site';
/* PREVIEW keeps the whole site out of search engines. Set PREVIEW=false only for the public launch. */
const PREVIEW = process.env.PREVIEW !== 'false';
/* Used for absolute social-sharing URLs. Set SITE_URL to the real domain at launch. */
const SITE_URL = (process.env.SITE_URL || 'https://ofrc-website.pages.dev').replace(/\/$/, '');
const DEFAULT_DESCRIPTION = 'Authentic paddleboat cruises aboard The Lillie on East Lake Tohopekaliga in St. Cloud, Florida, with the family-owned Old Florida Riverboat Co.';
/* Business schema: only facts already published on the site. */
const SCHEMA = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': ['TouristAttraction', 'LocalBusiness'],
  name: 'Old Florida Riverboat Co.',
  description: DEFAULT_DESCRIPTION,
  url: `${SITE_URL}/`,
  image: `${SITE_URL}/assets/hero-sunset-wide.jpg`,
  telephone: '+1-407-495-1075',
  email: 'Captain@oldfloridariverboatcompany.com',
  priceRange: '$19.99 to $34.99 per guest',
  address: { '@type': 'PostalAddress', streetAddress: '1402 Lakeshore Blvd', addressLocality: 'St. Cloud', addressRegion: 'FL', postalCode: '34769', addressCountry: 'US' },
  areaServed: ['St. Cloud', 'Kissimmee', 'Orlando', 'Lake Nona', 'Osceola County'].map((name) => ({ '@type': 'Place', name })),
  openingHoursSpecification: [
    { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:00', closes: '18:00' },
    { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Saturday', opens: '10:00', closes: '16:00' },
  ],
  makesOffer: [
    { '@type': 'Offer', name: 'Sunset Cruise', price: '34.99', priceCurrency: 'USD', url: `${SITE_URL}/sunset-cruise/` },
    { '@type': 'Offer', name: 'Friday Night Cruise', price: '29.99', priceCurrency: 'USD', url: `${SITE_URL}/sunset-cruise/` },
    { '@type': 'Offer', name: 'Afternoon Cruise', price: '19.99', priceCurrency: 'USD', url: `${SITE_URL}/day-cruise/` },
    { '@type': 'Offer', name: 'Private Charter', url: `${SITE_URL}/private-charters/` },
  ],
});

const FONTS = 'https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400..700;1,6..96,400..700&family=Hanken+Grotesk:wght@400;500;600&display=swap';
const css = fs.readFileSync('src/css/site.css', 'utf8');
const runtime = fs.readFileSync('src/js/runtime.js', 'utf8');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const HOLE = /\{\{\s*([\w.$]+)\s*\}\}/g;
const get = (v, k) => k.split('.').reduce((o, p) => (o == null ? o : o[p]), v);
const fill = (t, v) => t.replace(HOLE, (_, k) => { const x = get(v, k); return x == null || typeof x === 'function' ? '' : String(x); });
const VOID = new Set(['img', 'input', 'br', 'hr', 'meta', 'link', 'source', 'path', 'circle', 'rect', 'line', 'ellipse', 'polygon', 'polyline', 'use']);

/* ---------- read a page source ---------- */
function readPage(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const head = raw.match(/^<!--\n([\s\S]*?)\n-->\n/);
  if (!head) throw new Error(`${file}: missing the title/route comment at the top`);
  const meta = Object.fromEntries(head[1].split('\n').map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  let body = raw.slice(head[0].length);
  let logic = null;
  const m = body.match(/<script type="text\/x-logic">\n([\s\S]*?)\n<\/script>\s*$/);
  if (m) { logic = m[1]; body = body.slice(0, m.index); }
  return { file, ...meta, body: body.trim(), logic };
}

/* ---------- compile {{holes}} into data- bindings the runtime updates ---------- */
function compile(page) {
  const Base = class { constructor() { this.state = {}; this.props = {}; } setState(p) { Object.assign(this.state, p); } };
  const Component = new Function('DCLogic', `${page.logic}\nreturn Component;`)(Base);
  const vals = new Component().renderVals();
  const tokens = page.body.match(/<!--[\s\S]*?-->|<script[\s\S]*?<\/script>|<\/?[a-zA-Z][^>]*>|[^<]+/g);
  const stack = [];
  const out = [];
  tokens.forEach((tok, i) => {
    if (tok.startsWith('<!--') || tok.startsWith('<script')) { out.push(tok); return; }
    if (tok.startsWith('</')) { stack.pop(); out.push(tok); return; }
    if (tok.startsWith('<')) {
      const name = tok.match(/^<([a-zA-Z0-9-]+)/)[1].toLowerCase();
      const bound = {};
      let tag = tok.replace(/\s(on[A-Z]\w*)="\{\{\s*([\w.$]+)\s*\}\}"/g, (_, ev, fn) => ` data-on-${ev.slice(2).toLowerCase()}="${fn}"`);
      tag = tag.replace(/\s([^\s=<>]+)="([^"]*)"/g, (full, attr, val) => {
        if (!val.includes('{{')) return full;
        bound[attr] = val;
        return ` ${attr}="${esc(fill(val, vals))}"`;
      });
      if (Object.keys(bound).length) tag = tag.replace(/(\/?>)$/, ` data-a="${esc(JSON.stringify(bound))}"$1`);
      if (!VOID.has(name) && !tok.endsWith('/>')) stack.push(out.length);
      out.push(tag);
      return;
    }
    if (!tok.includes('{{')) { out.push(tok); return; }
    /* text with holes: bind the parent when this text is its only child, otherwise wrap in a span */
    const parent = stack[stack.length - 1];
    const only = parent === out.length - 1 && tokens[i + 1] && tokens[i + 1].startsWith('</');
    if (only) {
      out[parent] = out[parent].replace(/(\/?>)$/, ` data-tt="${esc(tok)}"$1`);
      out.push(esc(fill(tok, vals)));
    } else {
      out.push(tok.replace(/([^{]*)(\{\{\s*[\w.$]+\s*\}\})/g, (_, pre, hole) => `${pre}<span data-tt="${esc(hole)}">${esc(fill(hole, vals))}</span>`));
    }
  });
  const html = out.join('');
  const leftover = html.replace(/data-(tt|a)="[^"]*"/g, '').match(HOLE);
  if (leftover) throw new Error(`${page.file}: unbound holes ${leftover.join(' ')}`);
  return html;
}

/* ---------- site header: one definition, placed where a page has <!-- site-header --> ---------- */
const PHONE = { label: '407-495-1075', href: 'tel:+14074951075' };
function siteHeader(page) {
  const v2 = page.file.includes(`${path.sep}v2${path.sep}`) ? '/v2' : '';
  const ledger = `<div class="site-ledger"><div class="site-ledger__in">
<div class="site-ledger__left"><span class="site-ledger__dot" aria-hidden="true"></span><span>St. Cloud Lakefront Park</span><span class="site-ledger__sep site-ledger__more" aria-hidden="true">/</span><span class="site-ledger__more">New lower fares for 2027, from $19.99</span></div>
<a href="${PHONE.href}">${PHONE.label}</a>
</div></div>`;
  const brand = (href) => `<a class="site-brand" href="${href}"><span class="site-brand__top">Old Florida</span><span class="site-brand__name">Riverboat Co.</span></a>`;
  if (page.nav === 'compact') {
    return `${ledger}
<header class="site-header site-header--static"><div class="site-header__in">
${brand(`${v2}/`)}
<nav class="site-nav" aria-label="Help"><a href="${v2}/">Back to the site</a><a href="${PHONE.href}">Need help? ${PHONE.label}</a></nav>
</div></header>`;
  }
  const home = page.nav === 'home';
  const links = home
    ? [['#sailings', 'Sailings'], ['#lillie', 'The Lillie'], ['#charters', 'Charters &amp; Weddings'], ['#crew', 'Our Family'], ['#visit', 'Plan Your Visit']]
    : [[`${v2}/sunset-cruise/`, 'Sunset'], [`${v2}/day-cruise/`, 'Afternoon'], ['/private-charters/', 'Charters'], ['/weddings/', 'Weddings'], ['/our-story/', 'Our Story'], ['/plan-your-visit/', 'Visit'], ['/contact/', 'Contact']];
  const nav = links.map(([href, label]) => `<a href="${href}"${href === page.route ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  return `${ledger}
<header class="site-header" id="site-header"><div class="site-header__in">
${brand(home ? '#top' : `${v2}/`)}
<nav class="site-nav" id="site-nav" aria-label="Main">${nav}<a class="site-nav__phone" href="${PHONE.href}">Call ${PHONE.label}</a></nav>
<a class="site-cta" href="${home ? '#sailings' : `${v2}/book/`}">Book a Cruise</a>
<button type="button" class="site-menu" id="site-menu" aria-label="Menu" aria-expanded="false" aria-controls="site-nav"><span></span><span></span><span></span></button>
</div></header>
<script>(function(){var h=document.getElementById('site-header');function f(){h.classList.toggle('is-scrolled',window.scrollY>340)}window.addEventListener('scroll',f,{passive:true});f();var b=document.getElementById('site-menu'),n=document.getElementById('site-nav');function set(o){h.classList.toggle('is-open',o);b.setAttribute('aria-expanded',o?'true':'false')}b.addEventListener('click',function(){set(!h.classList.contains('is-open'))});n.addEventListener('click',function(e){if(e.target.closest('a'))set(false)});document.addEventListener('keydown',function(e){if(e.key==='Escape')set(false)})})();</script>`;
}

/* ---------- layout ---------- */
function layout(page, bodyHtml) {
  const scripts = [];
  if (page.logic) scripts.push(`<script>\n${runtime}\n${page.logic}\nmountLogic(Component);\n</script>`);
  if (bodyHtml.includes('elfsight-app-')) scripts.push('<script src="https://elfsightcdn.com/platform.js" async></script>');
  if (bodyHtml.includes('fareharbor.com/embeds')) scripts.push('<script src="https://fareharbor.com/embeds/api/v1/?autolightframe=yes"></script>');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description || DEFAULT_DESCRIPTION)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Old Florida Riverboat Co.">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description || DEFAULT_DESCRIPTION)}">
<meta property="og:url" content="${SITE_URL}${esc(page.route)}">
<meta property="og:image" content="${SITE_URL}/assets/hero-sunset-wide.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<script type="application/ld+json">${SCHEMA}</script>
${PREVIEW ? '<meta name="robots" content="noindex, nofollow">\n' : ''}<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${esc(FONTS)}">
<style>
${css}</style>
</head>
<body>
${bodyHtml}
${scripts.join('\n')}
</body>
</html>
`;
}

/* ---------- build ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.cpSync('public', OUT, { recursive: true });

const pages = ['launch', 'shared', 'v2'].flatMap((g) =>
  fs.readdirSync(path.join('src/pages', g)).filter((f) => f.endsWith('.html')).sort().map((f) => readPage(path.join('src/pages', g, f))));

const routes = new Set();
for (const p of pages) {
  if (routes.has(p.route)) throw new Error(`two pages claim the route ${p.route}`);
  routes.add(p.route);
}

const problems = [];
for (const p of pages) {
  if (!p.body.includes('<!-- site-header -->')) throw new Error(`${p.file}: missing the <!-- site-header --> marker`);
  if (!['home', 'site', 'compact'].includes(p.nav)) throw new Error(`${p.file}: nav must be home, site or compact`);
  const html = layout(p, (p.logic ? compile(p) : p.body).replace('<!-- site-header -->', siteHeader(p)));
  const file = p.route.endsWith('/') ? path.join(OUT, p.route, 'index.html') : path.join(OUT, p.route);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);

  /* checks: the build fails if any of these regress */
  if (PREVIEW && !html.includes('name="robots" content="noindex, nofollow"')) problems.push(`${p.file}: missing noindex`);
  if (/\.dc\.html|\/_blob\//.test(html)) problems.push(`${p.file}: design-canvas link or asset left in the page`);
  for (const m of html.matchAll(/\s(?:href|src|poster)="(\/[^"#?]*)[^"]*"/g)) {
    const u = m[1];
    if (routes.has(u)) continue;
    if (fs.existsSync(path.join(OUT, u)) && fs.statSync(path.join(OUT, u)).isFile()) continue;
    problems.push(`${p.file}: broken link or asset ${u}`);
  }
}
for (const f of ['robots.txt', '_headers']) if (!fs.existsSync(path.join(OUT, f))) problems.push(`public/${f} is missing`);

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`built ${pages.length} pages to ${OUT}/ (${PREVIEW ? 'private preview: noindex' : 'PUBLIC: indexable'})`);
