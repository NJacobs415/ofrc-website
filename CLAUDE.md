# Working in this repo

Old Florida Riverboat Co. website, built and maintained by DoHo Digital. Read `README.md` first.

## Rules that always apply

- The boat is **The Lillie**. Never "the boat" or "the riverboat".
- The CRM is **BizMate**. Never name the underlying platform in anything client-facing.
- Voice: warm, family-owned, story-rich. It should sound like the Weaver family.
- Do not invent facts, prices, reviews or policies. Unknowns stay as `[BRACKETED]` questions.
- The site stays a private preview (`noindex` meta tag and `X-Robots-Tag` header) until told otherwise. `robots.txt` allows crawling so review tools can read the pages.

## Making a change

1. Edit the page in `src/pages/launch/`, `src/pages/shared/` or `src/pages/v2/`.
   If a change belongs on both versions of a page, make it in both `launch/` and `v2/`.
2. `node build.js`. Fix anything it reports.
3. `node tools/serve.mjs` and look at the page at desktop and phone width.
4. Deploy only when asked: `npx wrangler pages deploy _site --project-name ofrc-website`.

## Design system

Navy `#111C28`, paper `#F7F5F0`, red `#B5301C`, coral on navy `#F0836B`, gold `#F6C56F`.
Sunset bands `#1A2740 #2C3157 #54375C #8A3B4C #C24A2C #EC8F45`.
Bodoni Moda for display and italics, Hanken Grotesk for everything else.
Motifs: the "Admit" ticket with a dashed perforation, numbered "No. N" rows,
the sunset stripe band on inner-page headers, a hard offset shadow `10px 10px 0 #111C28`.

Styles are inline on purpose so a section can be lifted into another page unchanged.
