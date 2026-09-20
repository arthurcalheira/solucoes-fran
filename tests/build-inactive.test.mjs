import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { sellerCodePages } from '../src/data/pages.mjs';
import { pageEntries } from '../src/data/seo.mjs';

// Maria Filó e C&A foram desativadas pela dona em 2026-09-20. O código e os
// componentes continuam no repo (reativar = `inactive: false` + renomear a
// página de volta), mas nada disso pode chegar ao ar.
const INACTIVE = ['mariafilo', 'franindica'];

test('inactive pages are flagged in the data and out of the page list', () => {
  for (const slug of INACTIVE) {
    assert.equal(sellerCodePages[slug].inactive, true, `${slug} deveria estar inactive`);
    assert.ok(!pageEntries.some(([s]) => s === slug), `${slug} ainda está em pageEntries`);
  }
});

test('inactive pages are not built and not in the sitemap', () => {
  const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
  for (const slug of INACTIVE) {
    assert.ok(!existsSync(`dist/${slug}/index.html`), `dist/${slug} não deveria existir`);
    assert.ok(!sitemap.includes(`/${slug}<`), `${slug} está no sitemap`);
    assert.ok(!existsSync(`public/og/${slug}.jpg`), `imagem OG de ${slug} sobrando`);
  }
});

test('inactive pages redirect to the home page (temporary, so it can be undone)', () => {
  const { redirects } = JSON.parse(readFileSync('vercel.json', 'utf8'));
  for (const slug of INACTIVE) {
    const rule = redirects.find((r) => r.source === `/${slug}`);
    assert.ok(rule, `sem redirect para /${slug}`);
    assert.equal(rule.destination, '/');
    assert.equal(rule.permanent, false);
  }
});
