# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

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

Static Astro site (no backend, no client framework) rebuilding 14 affiliate coupon
landing pages — one per partner store — for `cuponsdafran.com.br`, migrated from a
legacy Builderall Cheetah site. Real Google Ads traffic depends on this content.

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
  (brands authorize their use), Fran photos in `src/assets/fran/`.
- Shared pieces: `CodeBox` (code + copy button, styled by `--code-*`/`--copy-*`
  tokens), `CopyScript`, `Logo`, `Signed`, `BenefitList`, `GroupsList`, `HelpLink`,
  `SocialStrip`, `Icon` — never use a raw Unicode arrow (→, ↗) for a control.

`src/styles/global.css` is structural and brand-agnostic (`.cta`, `.perks`, `.groups`,
`.strip`, `.section`). `Layout.astro` owns the `<head>`, font loading, and the Google
Tag Manager snippet — the GTM ID is a single `GTM_ID` constant there; every page
inherits it automatically and must not embed its own copy.

**Design system record:** `.impeccable/surfaces/site.md` holds the committed direction
contract ("Encarte de Loja" — Brazilian department-store promo-flyer visual world);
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
- The coupon-code display color is always the site's own universal red
  (`--red` / `--accent` default), independent of the per-store accent — that
  distinction (site brand vs. partner-store brand, both visible at once) is
  deliberate, not an inconsistency to unify.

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

## Testing pattern

Every test file reads real built HTML out of `dist/` (via `node:fs`) and asserts on
literal content — codes, URLs, GTM tag presence — never a mock or a rendered
in-memory component. `tests/build-full-site.test.mjs` is the full-site regression net
checking all 14 routes exist and carry the GTM tag; page-family tests
(`build-hero.test.mjs`, `build-coupon-card.test.mjs`, etc.) check one family's shared
component output across the pages that use it. `tests/pages-data.test.mjs` checks the
data module directly, no build required.
