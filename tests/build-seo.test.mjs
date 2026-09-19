import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pageEntries, routeFor } from '../src/data/seo.mjs';

const SITE = 'https://cuponsdafran.com.br';
const htmlFor = (slug) =>
  readFileSync(slug === 'home' ? 'dist/index.html' : `dist/${slug}/index.html`, 'utf8');
const esc = (text) => text.replace(/&/g, '&amp;');
const jsonLdOf = (html) =>
  JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);

test('every page has a unique title with store and code, and a bounded description', () => {
  const titles = new Set();
  for (const [slug, page] of pageEntries) {
    const html = htmlFor(slug);
    const title = html.match(/<title>([^<]*)<\/title>/)[1];
    assert.ok(title.includes(esc(page.store)) && title.includes(page.code), `${slug}: title ${title}`);
    assert.ok(!titles.has(title), `${slug}: duplicate title`);
    titles.add(title);
    const desc = html.match(/<meta name="description" content="([^"]*)"/)[1];
    assert.ok(desc.length >= 80 && desc.length <= 160, `${slug}: description is ${desc.length} chars`);
    assert.match(html, /<meta property="og:title"/);
    assert.match(html, /<meta property="og:url"/);
  }
});

test('canonical has no trailing slash (Vercel redirects the slashed URL)', () => {
  for (const [slug] of pageEntries) {
    const href = htmlFor(slug).match(/<link rel="canonical" href="([^"]*)"/)[1];
    assert.equal(href, new URL(routeFor(slug), SITE).href, slug);
    assert.ok(href === `${SITE}/` || !href.endsWith('/'), `${slug}: ${href}`);
  }
  const farm = readFileSync('dist/farm/index.html', 'utf8');
  assert.match(farm, new RegExp(`<link rel="canonical" href="${SITE}/">`));
});

test('every page carries valid JSON-LD with WebSite, Person and WebPage', () => {
  for (const [slug] of pageEntries) {
    const data = jsonLdOf(htmlFor(slug));
    const types = data['@graph'].map((n) => n['@type']);
    for (const t of ['WebSite', 'Person', 'WebPage']) assert.ok(types.includes(t), `${slug}: ${t}`);
    assert.equal(types.includes('BreadcrumbList'), slug !== 'home', `${slug}: breadcrumb`);
  }
});

test('every page has a how-to section that states its own code and store', () => {
  for (const [slug, page] of pageEntries) {
    const html = htmlFor(slug);
    const section = html.match(/<section class="section about[\s\S]*?<\/section>/)?.[0];
    assert.ok(section, `${slug}: missing about section`);
    assert.ok(section.includes(page.code), `${slug}: about lacks code`);
    assert.ok(section.includes(esc(page.store)), `${slug}: about lacks store`);
    assert.ok((section.match(/<h3/g) ?? []).length >= 3, `${slug}: FAQ too short`);
  }
});
