# Old Florida Riverboat Co. website

The redesigned oldfloridariverboatcompany.com: 27 static pages, hand-built with
**no framework and no CSS library**. Built by DoHo Digital.

The build has one dependency: **Node 18 or newer**. There is no `package.json`,
no `node_modules`, and nothing to install.

> **This build is a private preview.** Every page carries `noindex, nofollow`,
> `robots.txt` allows crawling so review tools can read it, and the deployed site sends an `X-Robots-Tag`
> header. Do not remove any of this until the Weavers approve a public launch.

---

## Two versions in one repo

| Version | Lives at | Booking |
|---|---|---|
| **Launch** | `/` | FareHarbor (calendar embed on `/book/`) |
| **Held (v2)** | `/v2/` | Our own BizMate ticketing checkout, not wired yet |

Only seven pages differ between the two. They are in `src/pages/launch/` and
`src/pages/v2/`. The other pages are shared and live in `src/pages/shared/`.

**Cutting over to v2** means moving the seven `src/pages/v2/` pages over their
`src/pages/launch/` twins and changing their `route:` lines from `/v2/...` to `/...`.
Nothing in `shared/` changes.

## Run it locally

```bash
node build.js          # writes the site to _site/
node tools/serve.mjs   # serves _site/ at http://localhost:8788
```

There is no watch mode. Re-run `node build.js` after an edit and refresh.

## Build

```bash
node build.js
```

Output goes to `_site/`. The build **fails deliberately** if:

- a page is missing its `noindex` meta tag (while in preview)
- a page links to a route or asset that does not exist
- a `{{hole}}` in an interactive page has nothing bound to it
- two pages claim the same route
- `robots.txt` or `_headers` is missing from the output

If the build throws, read the message. It names the page and the problem.

## Deploy to Cloudflare Pages

```bash
npx wrangler login                                        # once, per machine
node build.js && npx wrangler pages deploy _site --project-name ofrc-website
```

Wrangler prints the live URL when it finishes (`https://ofrc-website.pages.dev`).
Re-running the command publishes a new version to the same project. No domain is
attached; that happens at launch, after DNS moves to Cloudflare.

To require a sign-in for reviewers, add the `pages.dev` hostname as a self-hosted
application in Cloudflare Zero Trust, the same way as the Tomahawk preview.

## How a page is written

Each page is one file in `src/pages/<group>/`:

```html
<!--
title: Sunset Cruise, Old Florida Riverboat Co.
route: /sunset-cruise/
nav: site
-->
<!-- site-header -->
...the page's HTML, styled inline...
```

- The ledger bar and navigation are defined once, in `siteHeader()` in `build.js` and the
  `.site-*` rules in `src/css/site.css`. A page places them with `<!-- site-header -->` and
  picks a variant with `nav:` (`home` for in-page anchors, `site` for the full menu,
  `compact` for the booking pages).

- Links are plain site paths (`/book/`, `/private-charters/`).
- Photos and the hero video are in `public/assets/` and referenced as `/assets/...`.
- Shared CSS (link colours, a few media queries) is `src/css/site.css`.
- Anything in `public/` is copied verbatim into `_site/`.

Six pages are interactive (both homepages and the v2 ticket, booking and gift pages).
They end with a `<script type="text/x-logic">` block whose `renderVals()` returns the
values for the `{{holes}}` in the markup. `src/js/runtime.js` (about 40 lines) re-fills
them when the logic calls `setState`.

## What is not wired yet

- **Forms** (charter, wedding, group, contact, newsletter) do not submit anywhere.
  They need a small Worker that posts into BizMate.
- **FareHarbor calendar** on `/book/` uses the standard embed for
  `oldfloridariverboatcompany`, flow `1395736`. Confirm it loads on the deployed site.
- **Gift certificates** show a placeholder for FareHarbor's gift checkout.
- **Google reviews** in the footer load from the Elfsight widget.
- **Text in [BRACKETS]** is a question for the Weavers, not final copy.
- **v2 checkout** has no payment or ticketing behind it.
