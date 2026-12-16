# AGENTS.md

Fonte única de instruções de projeto, lida nativamente pelo Codex. O Claude
Code não lê `AGENTS.md` diretamente — `CLAUDE.md` neste repo é só a linha
`@AGENTS.md`, que o importa via sintaxe oficial de import do Claude Code.
Edite sempre este arquivo, nunca duplique conteúdo em `CLAUDE.md`.

## Commands

```bash
npm test          # rebuilds (via pretest) then runs the full suite — always run this, never `node --test` alone
npm run build     # astro build -> dist/
npm run dev       # local dev server
npm run preview   # serve the built dist/ locally
```

Run a single test file: `node --test tests/build-hero.test.mjs` (build `dist/` first with `npm run build`, since these tests read built HTML, not source).

No lint/typecheck script is configured.

## Architecture

Static Astro site (no backend, no client framework): 13 affiliate coupon landing pages,
one per partner store, plus `/cupons`, the hub that goes in the Instagram bio — for
`cuponsdafran.com.br`, migrated from a legacy Builderall Cheetah site. Real Google Ads
traffic depends on this content.

Only `mariafilo` is deactivated (`inactive: true` in the data, page renamed `_*.astro`,
redirected in `vercel.json`). `franindica` (C&A) was deactivated on 2026-09-20 and
reactivated the same day with a different mechanism — see **The C&A exception** below.

**All business data lives in one file: `src/data/pages.mjs`.** Coupon/seller codes,
destination URLs, WhatsApp group links, and per-store brand accent colors are data,
never hardcoded in a page or component. Six named exports group pages by which
component family renders them: `heroPages`, `couponCardPages`, `voucherPages`,
`sellerCodePages`, plus standalone `dressto` and `lelis` objects for the two pages
with page-specific sections. When editing content, edit this file — the `.astro`
files are thin composition only.

**Per-brand art direction.** Each page has its own hero in `src/components/brands/`
(`FarmHero`, `LiveHero`, … `LelisHero`), built from research of that store's official
site: fonts, colors, button shapes and graphic devices. `/farm` is a content-identical
alias of home (confirmed against the live Builderall site, not a mistake).
- Theme tokens per brand: `body[data-brand]` blocks in `src/styles/brands.css`
  (`Layout.astro` takes a `brand` prop); per-brand Google Fonts in `src/data/brands.mjs`.
- Official logos in `src/assets/logos/`, campaign photos in `src/assets/brands/`
  (brands authorize their use), Fran photos in `src/assets/fran/` — except
  `src/assets/fran-hero.png` (the cutout used by `FarmHero` and `RennerHero`),
  which lives directly under `src/assets/`, not in that folder.
- Shared pieces: `CodeBox` (code + copy button, styled by `--code-*`/`--copy-*`
  tokens), `CopyScript`, `Logo`, `Signed`, `BenefitList`, `GroupsList`, `HelpLink`,
  `SocialStrip`, `Icon` — never use a raw Unicode arrow (→, ↗) for a control.

**The C&A exception (`linkOnly`).** The FRANINDICA coupon stopped working; the
partnership is now a parameterised Minha C&A link (`?lcea=` is the consultant id).
`franindica` therefore has **no `code`** and carries `linkOnly: true` instead — it is
the one page in the site that has nothing to copy. Anything that reads `page.code` has
to branch on that flag: `metaTitle`/`metaDescription`/`buildAbout` in `seo.mjs`, the OG
card in `gen-og.mjs` (says "Desconto", not "Cupom"), `CeaHero` (renders `LinkBox`
instead of `CodeBox`) and `Signed` (takes a `label`, because the default signature
promises a code). `tests/build-franindica.test.mjs` fails if a copy button, the dead
code, or "Copiei o código" comes back. Putting `code` back is the owner's call.

**The hub (`/cupons`).** `src/data/hub.mjs` + `src/components/hub/`. Page order, set by
the owner: masthead, **offer groups**, the six curated stores, the other five, socials.

Two shelves, and the split is deliberate. `hubCards` is the owner's curation (Farm,
Dress To, Live, Riachuelo, C&A, Renner); `hubMoreCards` is the rest of the active stores,
in a quieter section below. Moving a store between them is her call, not a cleanup. Both
render `HubCard`; the second passes `compact` (smaller plate) and shows the code line
like the first. **Oh Boy has no hub card** (owner's request, 2026-09-20); its page stays
live and in the sitemap. Each card's code line uses `card.codeWord`, taken from the
page's `eyebrow` ("Cupom de desconto" -> cupom, "Voucher de vendedora" -> voucher,
"Código de vendedora" -> código), so the card never uses a word its page contradicts (Live and ZZ Mall are vouchers).

Each card's plate wears its store's colour through a `[data-plate]` block in
`brands.css`. **One rule for every brand: the plate uses the same pair that brand's
offer-group panel uses** (`--group-bg`/`--group-ink`, falling back to
`--accent`/`--accent-ink`). The panel solves the plate's exact problem — a flat block on
a light page — so where the accent already failed there (Fábula's
pale lilac, Animale white on coral) the measured fix already exists. The values are
repeated rather than inherited because inheriting the brand block would drag its
typography in; `tests/build-hub.test.mjs` compares both sides so they can't drift.

Some brands have no usable vector logo: Farm and Renner are bitmaps silhouetted
by a filter, and Off Premium and Le Lis have no file at all — those two render their name
in the hub's own serif, a shop sign rather than a fake logotype.

The **offer groups** sit above the shelves in `HubGroups`, not the shared `GroupsList`:
each group shows the stores it covers as chips in those stores' colours, so choosing is
recognition instead of reading a slash-separated label. The per-group store list is
`stores` in `pages.mjs`. `build-full-site.test.mjs` checks the shared panel on the store
pages only and skips the hub for this reason. The band is deliberately small — one row per
group (chips left, "Entrar" pill right), no supporting paragraph — so that at 390x844 the
first store card and its code sit inside the first screen. Measured on 2026-09-26, with
the third (achadinhos) row: Farm's card ends at **840px of 844 — no slack left**. If the
masthead, groups or the space above the search grow, that breaks; re-measure before
adding height up there.

**The achadinhos group** (`achadinhosGroup` in `pages.mjs`, 2026-09-26) is the one group
that covers no partner store: varied products from the marketplaces the owner named. It
is deliberately **not** in `offerGroups` — store pages only offer their stores' groups
(`build-full-site.test.mjs` fails if it shows up there). It appears in the hub band
(`hubPage.groups`) and at `/grupos/achadinhos`. With no store plates, it shows the word
"Achadinhos" and the marketplaces as neutral chips (`gcard__chip--plain`).

Logo plates: `.card__mark` has a fixed box and a fixed grid track, and the SVG fills it.
Without that, a square SVG with 56x56 attributes (C&A) overflowed the 2rem box and
landed 12px low; its viewBox is also cropped to the glyph in `HubCard` (`tight`).

The hub is also the site's internal index: every store page links to it from the footer,
which until then was the site's biggest SEO/AI-search gap — nothing linked to anything.

The hub's search assistant is **deterministic on purpose**. `matchHub()` in `hub.mjs`
matches the typed text against a vocabulary of topics and returns which stores to
surface plus the sentence to show; it runs in the browser with no network and no cost.
The owner asked for "AI support 24/7" — what the behaviour needs is routing over the
shelf, and a text generator on a site with live paid traffic could invent a coupon code,
the one thing PRODUCT.md marks inviolable. It lives in the data module, not in the
component, so the tests exercise the exact function the visitor's phone runs.

Topics may only name first-shelf stores: the shelf is what reorders, so a topic naming a
second-shelf store would point at a card that cannot move. Second-shelf stores are
reached through **shortcuts** instead (typing "animale" jumps to `#mais`), which is also
how `#grupos` and `#redes` work. Tests enforce both halves: topic slugs stay inside
`hubOrder`, and every shortcut's anchor exists in the built HTML. An answer that names
C&A may never use the word "cupom" — the card right under it says it has none.

The reorder is animated with FLIP in `HubStores.astro` (measure, move, animate back from
the old box), the page's one authored motion, skipped entirely under
`prefers-reduced-motion` — the measurement does not even run.

**The Ads landings (`/grupos/<slug>`).** `src/data/grupos.mjs` +
`src/components/grupos/` + `src/pages/grupos/[grupo].astro`. The pages built only for
paid traffic: the Google Ads campaign for the WhatsApp groups. Each group in
`offerGroups` gets its own one-button page at its fixed `slug` (changing a slug breaks
the ad URL); there is no `/grupos` page (the owner dropped the two-button one). Each is a single no-scroll card (the owner
asked for it on 2026-09-25, after a reference page) with no footer (`Layout` drops it
for `kind: 'grupos'`) and in one colour: html/body and `theme-color` are `--wa-deep`,
because with the hub's white body iPhone Safari painted white bars above and below.
Re-measure 360x640 and 390x664 before adding anything to it.
They are `noindex` (`page.noindex` in `Layout`), out of `siteEntries`/the sitemap, and no
page links to them — keep it that way. It reads the same `offerGroups`, so a full group's
new link changes it together with the hub and the stores. Its buttons are plain
`<a href>` on purpose: the Ads conversion is the GTM link-click trigger on
`chat.whatsapp` URLs, which a JS redirect would bypass. The card still carries its own
lines (who Fran is, what arrives, how she earns) because Google Ads rejects "bridge
pages" that only send the visitor elsewhere; a no-scroll page is closer to that line
than the old long one, so don't strip those lines. Copy facts are limited to what the owner
gave, **per group** (`proof`/`trust` on each entry in `grupos.mjs`): the store groups say
only Fran posts, "+15 mil mulheres" and "vagas limitadas" (since 2026-09-25); the
achadinhos group has only "Gratuito", "Vagas limitadas" and "Sai quando quiser" — no
member count, no "Só a Fran posta" (not confirmed for it), and its note drops the
commission sentence at the owner's request (it keeps "who Fran is"). **Message frequency
must never appear** (no "por dia", no timestamps). The owner had a sample WhatsApp
chat mockup removed on 2026-09-25 — don't bring a phone/chat mock back. `tests/build-grupos.test.mjs`
enforces all of this. Design brief: `.impeccable/surfaces/grupos.md`.

**Load speed on the Ads landings (2026-10-12).** Leads were leaving before the click
because the page was slow, so nothing may block the first paint there: CSS is inlined
site-wide (`build.inlineStylesheets: 'always'`), the two fonts are self-hosted
(`src/assets/fonts/`, the same latin files Google Fonts served, declared by `Layout` for
`kind: 'grupos'` only — the other pages still use Google Fonts), the avatar is
`loading="eager"`, and GTM + the Meta pixel start downloading on `load` (3s cap) instead
of in the head, because their ~540 KB competed with the photo and fonts. **Do not add
`rel="preload"` for the fonts**: measured here, Chromium holds the first paint until a
preloaded font arrives (~300ms worse on Slow 4G). `tests/build-grupos.test.mjs` guards
all of it.

**The site's own colour.** `body[data-brand='hub']` is the first place the site commits
to a colour that is not a partner's: `#d91e36`, the red the favicon already ships. It
fills the offer-group band and marks the assistant's recommendation. Farm's `#ecfb00`
survives on the hub only as the h1 marker and as Farm's own plate. Store pages are
unchanged — the coupon code still renders in each brand's `--ink`.

**Profiles.** `SOCIAL_URLS` in `seo.mjs` (Instagram, TikTok and YouTube, all
`@fran.calheira`) feeds the schema's `sameAs` and the hub's social strip. The YouTube
channel was verified by fetch; TikTok blocks automated reads, so that one is recorded on
the owner's word — noted in the source rather than presented as checked.

**SEO copy is derived, not typed.** `src/data/seo.mjs` builds each page's `<title>`,
meta description and the "Como usar…" section (`AboutStore.astro`, rendered by
`Layout.astro`) from `pages.mjs` — store, code and benefits are never duplicated there,
so changing a code updates title, text and JSON-LD together. `Layout.astro` also emits
Open Graph tags and a JSON-LD graph (WebSite, Person, WebPage, BreadcrumbList, plus an
ItemList of the six stores on the hub) and takes `slug` + `page` props instead of a
title. `pageEntries` is the store pages; `siteEntries` adds the hub and is what the
sitemap and the `<head>` checks walk. Canonicals have no trailing slash (Vercel is
`trailingSlash: false` and 308-redirects the slashed URL). `src/pages/sitemap.xml.js`
and `public/robots.txt` are the crawl files; `/farm` is left out of the sitemap because
it canonicalizes to `/`. `tests/build-seo.test.mjs` covers all of it.

**Benefit visibility.** Each page's `highlight` (short string in `pages.mjs`, e.g.
"10% OFF a partir de R$ 399") renders as a tag glued under the code box (`CodeBox`
`benefit` prop, brand `--ink`/`--bg` pair). It duplicates facts that also live in
`benefits`, so a test checks that every number in `highlight` appears in the page's
details — edit both together. The tag costs ~60px, and the site's rule is that the code
and the main button stay in the first screen, so the mobile hero photo gives that
space back (`.art` heights in each `*Hero.astro`, measured at 390x844). Before adding
anything else above the fold, re-measure; on 2026-09-20 all 12 store pages kept the button on screen (the C&A `LinkBox`
replaces the code box at the same height; its `.art` went to 12.5rem like its peers).
`UPDATED` in `seo.mjs` is the "atualizado em" date shown on every page and in the schema
(`dateModified`): bump it by hand when the owner re-confirms the codes.

**Favicon.** `public/favicon.{svg,ico}`, `favicon-16/32.png` and `apple-touch-icon.png`
come from `node scripts/gen-favicon.mjs` (a red coupon with an "F"; the 16px variant
drops the coupon notches on purpose). One icon for the whole site, not one per brand —
the tab identifies "Cupons da Fran", not the partner store.

**Link previews.** `public/og/<slug>.jpg` (1200x630, one per page) are generated, not
hand-made: `node scripts/gen-og.mjs [slug ...]` renders an HTML card per store from the
`brands.css` tokens, the brand's Google Font and its campaign photo through Edge
headless, then commits the JPEGs (needs Edge or `EDGE_PATH`, and network for the fonts).
The coupon code is deliberately not in the image. Rerun it when a store is added or a
brand's tokens change; provenance of the rasters is in the script header.

`src/styles/global.css` is structural and brand-agnostic (`.cta`, `.perks`, `.groups`,
`.strip`, `.section`). `Layout.astro` owns the `<head>`, font loading, and the Google
Tag Manager snippet — the GTM ID is a single `GTM_ID` constant there; every page
inherits it automatically and must not embed its own copy.

**Design system record:** `.impeccable/surfaces/site.md` holds the committed direction
contract for the store pages ("Vitrine Emprestada" — each page wears its partner store's
own art direction and the Fran signs underneath; v1 "Encarte de Loja" was never built);
`.impeccable/surfaces/hub.md` holds the hub's ("Corredor de Vitrines" — the same heritage
seen from outside: six shop plates in a row, signed by a person);
`PRODUCT.md` holds product/business context (audience, positioning, constraints). Both
are read by the Impeccable design skill on future design work in this repo — keep them
current if the direction or product facts change.

## Working with the data

- Never change a code, URL, or the GTM ID without explicit instruction — these are
  live business/ad-tracking values, not placeholders. A known flagged issue is
  documented inline as a comment in `pages.mjs` (a cleaned `gclid` on `offpremium`) —
  don't silently resolve or re-break it. The `mariafilo` UTM was confirmed by the
  owner as `7c2336` (its own seller code).
  A new page needing a small deviation is a plan-mandated pattern, not a bug.
- Per-store `accent`/`accentText` pairs are real colors sampled from each partner
  store's own live site, picked for ≥4.5:1 contrast against `--ink` or white. If you
  add or change one, recompute contrast — don't eyeball it.
- The coupon code renders in the brand's own `--ink` (`CodeBox` falls back to it;
  no page sets `--code-ink`). There has never been a "universal red" for the code,
  and there still isn't — an early version of this file described one that was
  never built. What *does* exist now is a site signature colour, decided on
  2026-09-20 and scoped to the one page that wears no partner brand: `#d91e36` in
  `body[data-brand='hub']`, the same red the favicon and the v1 history in
  `.impeccable/surfaces/site.md` carry. Store pages are untouched by it.

## Visual QA

- Dev server: `npm run dev` binds the next free port — if a stale instance is
  still running on an earlier port (e.g. 4321), it will keep serving old HTML.
  Always check which port the *current* `npm run dev` process actually bound
  before measuring or screenshotting; don't assume 4321.
- Contrast must be computed (WCAG relative-luminance ratio), never eyeballed —
  but a DOM-based check that walks `getComputedStyle(el).backgroundColor` up
  the ancestor chain is blind to `background-image`/gradients/masks (no
  `background-color` set), and falls back to a phantom white. That produces
  false failures on gradient heroes (e.g. `MariaFiloHero`) and false passes
  nowhere — but it means a low ratio on a gradient/image background must be
  re-verified by sampling actual rendered pixels (e.g. screenshot with text
  set `color: transparent`, then read the pixel behind each text box) before
  treating it as a real defect.

## This machine has 3.7GB RAM

`astro build` runs out of memory (Rust-side OOM, not a V8 heap error) if a dev
server or headless Chromium is still running when the build starts. Kill
`chrome.exe` and any stale `npm run dev` process before running `npm run
build`/`npm test`, and never run a build while a CDP/Chromium screenshot
session is active in parallel — serialize them.

**The other memory hog is OneDrive, and it is not obvious.** This project lives inside
the OneDrive folder, so a session that writes many files sets `OneDrive.Sync.Service`
churning: on 2026-09-20 it held **4.1 GB of commit charge** and the build died with
`memory allocation of N bytes failed` while free physical memory merely looked low.
Diagnose by commit charge, not working set — sort processes by `PageFileUsage` with
`Get-CimInstance Win32_Process`, and compare total commit against
`TotalVirtualMemorySize`. If commit sits near the limit, stopping
`OneDrive.Sync.Service` frees it (14.4 GB to 9.6 GB here). It does **not** come back on
its own once `OneDrive.exe` is gone too, so relaunch OneDrive from
`%LOCALAPPDATA%\Microsoft\OneDrive\OneDrive.exe /background` afterwards — the owner's
sync must never be left stopped.

## Re-cutting a Fran photo (chroma-key)

If `fran-hero.png` (or a similar cutout) ever needs to be redone from a raw
photo, color-distance keying (measuring how far each pixel's RGB is from a
modeled background color, then treating that distance as alpha) is fragile
here: downscaling with the default Lanczos kernel creates ringing at
high-contrast edges (dark hair against a light studio wall) that reads as
false partial-alpha, and even with `kernel: 'mitchell'` a solid halo band can
remain from lens/chromatic-aberration fringing that no amount of alpha
decontamination math resolves correctly — confirmed on this actual photo, not
a hypothetical.

What worked: build a strict **binary** mask (in/out, no partial alpha) off
the color-distance threshold, keep only the **largest connected component**
(flood fill, explicit stack to avoid recursion on a multi-megapixel image),
**flood-fill from the frame border** to tell "outside" from "holes" and fill
the holes, **erode** the mask a couple of passes to eat contaminated edge
pixels, then apply a purely **geometric feather** — Gaussian blur of the 0/255
mask only, never the color channels. Original pixel color is used as-is,
because it was never blended with the background, so there's nothing to
decontaminate. Gotcha: `sharp(...).blur()` on a raw buffer declared as 1
channel silently returns 3 channels in its output — read
`.raw().toBuffer({ resolveWithObject: true })` and index by `info.channels`,
don't assume 1 byte/pixel, or the mask comes out striped.

To swap in a new cutout without touching any `.astro`/CSS (which is tuned to
the current photo's crop), reframe the new cutout by searching crop
offsets/scale for the one that maximizes IoU (intersection-over-union)
against the old asset's alpha silhouette at the target output resolution,
then resize to the old asset's exact pixel dimensions before replacing the
file.

## Deploy & domain

- Hospedagem: Vercel, projeto `cuponsdafran` (org/team `team_R4pxuD8D8bh7VP0ohOFsr5QN`,
  ver `.vercel/project.json`). Deploy de produção: `vercel --prod --yes --scope arthurcalheira`
  a partir desta pasta — a CLI já está linkada ao projeto, não precisa reautenticar nem
  recriar o projeto. O `--scope` é obrigatório: sem ele o deploy morre com `Not authorized`,
  mesmo com `vercel whoami` e `vercel project ls` respondendo normalmente. O slug do
  time mudou de `fran-calheira` para `arthurcalheira` (mesmo id); o antigo dá
  `The specified scope does not exist` (visto em 2026-09-25).
- O código vive na pasta `cuponsdafran/` do repositório GitHub `arthurcalheira/solucoes-fran`
  (desde 2026-12-15; antes era um repo só local). O projeto da Vercel **não** está ligado ao
  GitHub: push não publica nada. Deploy vai do filesystem via Vercel CLI, rodado de dentro
  desta pasta. `.vercel/` é gitignored — num clone novo, ligue antes com
  `vercel link --yes --scope arthurcalheira --project cuponsdafran`.
  Publique só a partir de um checkout atualizado (`git pull`): deploy de cópia velha
  desfaz em produção o que foi feito em outro lugar.
- Produção: `https://cuponsdafran.com.br` (e o alias `cuponsdafran.vercel.app`).
  O DNS continua gerenciado no painel do Builderall (nameservers `ns5/ns6.l4dns.com`,
  não os da Vercel): só o registro `@ A` aponta para `76.76.21.21`; `www` é CNAME
  para o apex e a Vercel redireciona para ele. Os demais registros (MX, SPF, e-mail,
  subdomínios antigos) seguem no Builderall. Certificado SSL cobre apex + `www`, com
  renovação automática — mas a primeira emissão **não** aconteceu sozinha (a
  tentativa automática falhou antes do DNS apontar e não houve retry); se um dia
  precisar reemitir: `vercel certs issue cuponsdafran.com.br www.cuponsdafran.com.br
  --scope arthurcalheira`.

## Testing pattern

Every test file reads real built HTML out of `dist/` (via `node:fs`) and asserts on
literal content — codes, URLs, GTM tag presence — never a mock or a rendered
in-memory component. `tests/build-full-site.test.mjs` is the full-site regression net
checking all 14 active routes exist and carry the GTM tag; page-family tests
(`build-hero.test.mjs`, `build-coupon-card.test.mjs`, etc.) check one family's shared
component output across the pages that use it. `tests/pages-data.test.mjs` checks the
data module directly, no build required.

## Continuidade entre sessões e ferramentas

- Este arquivo (`AGENTS.md`) é a fonte única de instruções de projeto.
  `CLAUDE.md` é só `@AGENTS.md` — o Claude Code resolve esse import sozinho
  (sintaxe oficial, ver `docs.anthropic.com/en/docs/claude-code/memory`), sem
  precisar duplicar conteúdo nem manter dois arquivos em sincronia manual.
- `STATE.md` é o handoff de sessão: antes de parar com trabalho pendente
  relevante (não commitado, ou commitado mas com próximo passo não óbvio),
  atualize esse arquivo com o que falta e por quê. Qualquer agente (Claude
  Code ou Codex) começando uma sessão nova deve checar `STATE.md` e
  `git status` antes de assumir que o repo está limpo.
