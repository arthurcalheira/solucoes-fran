import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { pageEntries, siteEntries, routeFor, UPDATED } from '../src/data/seo.mjs';
import { hubCards, hubMoreCards } from '../src/data/hub.mjs';

const SITE = 'https://cuponsdafran.com.br';
const htmlFor = (slug) =>
  readFileSync(slug === 'home' ? 'dist/index.html' : `dist/${slug}/index.html`, 'utf8');
const jsonLdOf = (html) =>
  JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);

test('llms.txt and llms-full.txt are built, accurate, and exclude inactive/ad routes', () => {
  for (const file of ['dist/llms.txt', 'dist/llms-full.txt']) {
    assert.ok(existsSync(file), `${file} missing`);
    const body = readFileSync(file, 'utf8');
    assert.ok(body.includes(UPDATED.iso), `${file} missing updated date`);
    assert.ok(!/Maria Filó|mariafilo/i.test(body), `${file} leaked inactive store`);
    assert.ok(!body.includes('/grupos/'), `${file} leaked noindex ad route`);
    assert.ok(!body.includes('FRANINDICA'), `${file} leaked dead C&A code`);
    for (const [slug, page] of pageEntries) {
      assert.ok(body.includes(page.store), `${file} missing store ${page.store}`);
      assert.ok(body.includes(new URL(routeFor(slug), SITE).href), `${file} missing URL for ${slug}`);
      if (page.code) assert.ok(body.includes(page.code), `${file} missing code ${page.code}`);
    }
  }
});

test('robots.txt allows AI search bots and references llms.txt', () => {
  const robots = readFileSync('dist/robots.txt', 'utf8');
  for (const bot of ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended']) {
    assert.ok(robots.includes(bot), `robots.txt missing ${bot}`);
  }
  assert.ok(robots.includes(`${SITE}/llms.txt`), 'robots.txt missing llms.txt reference');
});

test('every indexable page has rich GEO/AEO JSON-LD (FAQPage, HowTo, Offer/ItemLists, speakable)', () => {
  for (const [slug, page] of siteEntries) {
    const html = htmlFor(slug);
    const graph = jsonLdOf(html)['@graph'];
    const byType = (t) => graph.filter((n) => n['@type'] === t);

    assert.equal(byType('FAQPage').length, 1, `${slug}: missing FAQPage`);
    assert.ok(byType('FAQPage')[0].mainEntity.length >= 3, `${slug}: FAQPage too short`);
    assert.equal(byType('HowTo').length, 1, `${slug}: missing HowTo`);
    assert.ok(byType('HowTo')[0].step.length >= 3, `${slug}: HowTo too short`);

    const wp = byType('WebPage')[0];
    assert.equal(wp.speakable?.['@type'], 'SpeakableSpecification', `${slug}: missing speakable`);

    if (page.kind === 'hub') {
      const lists = byType('ItemList');
      assert.equal(lists.length, 2, 'hub should expose both curated and secondary ItemLists');
      assert.equal(lists[0].numberOfItems, hubCards.length);
      assert.equal(lists[1].numberOfItems, hubMoreCards.length);
    } else {
      const offers = byType('Offer');
      assert.equal(offers.length, 1, `${slug}: missing Offer schema`);
      assert.equal(offers[0].seller?.name, page.store, `${slug}: Offer seller mismatch`);
      if (page.code) assert.equal(offers[0].identifier, page.code, `${slug}: Offer code mismatch`);
    }
  }
});

test('every indexable page has full meta robots, Twitter cards, llms alternate, and a11y landmarks', () => {
  for (const [slug, page] of siteEntries) {
    const html = htmlFor(slug);
    assert.match(html, /<html lang="pt-BR">/, `${slug}: lang pt-BR`);
    assert.match(html, /<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1/, slug);
    assert.match(html, /<meta property="og:image:type" content="image\/jpeg"/, slug);
    assert.match(html, /<meta name="twitter:title"/, slug);
    assert.match(html, /<meta name="twitter:description"/, slug);
    assert.match(html, /<meta name="twitter:image:alt"/, slug);
    assert.match(html, /<link rel="alternate" type="text\/markdown" href="\/llms\.txt"/, slug);
    assert.match(html, /<main id="conteudo">/, `${slug}: missing <main> landmark`);
    assert.match(html, /class="skip-link"/, `${slug}: missing skip-link`);
    if (page.kind !== 'hub') {
      assert.match(html, /id="outros-cupons-titulo"/, `${slug}: missing cross-store internal links`);
    }
  }
});

test('clipboard fallback, long-code single-line guard, and SVG weight budgets hold', () => {
  for (const slug of ['renner', 'riachuelo', 'live', 'voucherzzmall', 'lelis']) {
    const html = htmlFor(slug);
    assert.match(html, /codebox--long/, `${slug}: long code missing codebox--long guard`);
  }
  const home = htmlFor('home');
  assert.match(home, /codebox__copy-icon/, 'missing copy icon before click');

  // Script bundle or inline must include execCommand fallback for in-app WebViews
  const copyScripts = [
    home,
    ...[...home.matchAll(/src="(\/_astro\/[^"]+\.js)"/g)].map((m) => readFileSync(`dist${m[1]}`, 'utf8')),
  ];
  assert.ok(
    copyScripts.some((js) => js.includes('execCommand')),
    'CopyScript missing execCommand fallback for Instagram/WhatsApp WebViews',
  );

  assert.ok(readFileSync('dist/cupons/index.html').length < 140_000, 'cupons HTML payload exceeded 140 KB budget');
  assert.ok(readFileSync('dist/riachuelo/index.html').length < 65_000, 'riachuelo HTML payload exceeded 65 KB budget');
});

test('vercel.json includes security, caching, and llms.txt headers', () => {
  const cfg = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const raw = JSON.stringify(cfg.headers ?? []);
  for (const h of ['X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'Permissions-Policy', 'immutable', 'text/markdown', 'noindex, follow']) {
    assert.ok(raw.includes(h), `vercel.json missing header token ${h}`);
  }
});
