import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { pageEntries, siteEntries, routeFor } from '../src/data/seo.mjs';

// `pageEntries` = páginas de loja (têm código e benefício).
// `siteEntries` = tudo que vira rota indexável, o hub /cupons incluído.
const SITE = 'https://cuponsdafran.com.br';
const htmlFor = (slug) =>
  readFileSync(slug === 'home' ? 'dist/index.html' : `dist/${slug}/index.html`, 'utf8');
const esc = (text) => text.replace(/&/g, '&amp;');
const jsonLdOf = (html) =>
  JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);

test('every page has a unique title with store and code, and a bounded description', () => {
  const titles = new Set();
  for (const [slug, page] of siteEntries) {
    const html = htmlFor(slug);
    const title = html.match(/<title>([^<]*)<\/title>/)[1];
    assert.ok(title.includes(esc(page.store)), `${slug}: title ${title}`);
    // A C&A não tem código (`linkOnly`) e o hub não é loja: o que o título
    // precisa prometer neles é o mecanismo, não um código que não existe.
    if (page.code) assert.ok(title.includes(page.code), `${slug}: title sem o código`);
    else if (page.linkOnly) assert.match(title, /link/i, `${slug}: title não fala do link`);
    assert.ok(!titles.has(title), `${slug}: duplicate title`);
    titles.add(title);
    const desc = html.match(/<meta name="description" content="([^"]*)"/)[1];
    assert.ok(desc.length >= 80 && desc.length <= 160, `${slug}: description is ${desc.length} chars`);
    assert.match(html, /<meta property="og:title"/);
    assert.match(html, /<meta property="og:url"/);
  }
});

test('canonical has no trailing slash (Vercel redirects the slashed URL)', () => {
  for (const [slug] of siteEntries) {
    const href = htmlFor(slug).match(/<link rel="canonical" href="([^"]*)"/)[1];
    assert.equal(href, new URL(routeFor(slug), SITE).href, slug);
    assert.ok(href === `${SITE}/` || !href.endsWith('/'), `${slug}: ${href}`);
  }
  const farm = readFileSync('dist/farm/index.html', 'utf8');
  assert.match(farm, new RegExp(`<link rel="canonical" href="${SITE}/">`));
});

test('every page carries valid JSON-LD with WebSite, Person and WebPage', () => {
  for (const [slug] of siteEntries) {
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
    // A C&A não tem código: o que o texto dela tem que explicar é o link.
    if (page.code) assert.ok(section.includes(page.code), `${slug}: about lacks code`);
    else assert.match(section, /link/i, `${slug}: about não explica o link`);
    assert.ok(section.includes(esc(page.store)), `${slug}: about lacks store`);
    assert.ok((section.match(/<h3/g) ?? []).length >= 3, `${slug}: FAQ too short`);
  }
});

test('sitemap lists every canonical page once and leaves out the /farm alias', () => {
  const xml = readFileSync('dist/sitemap.xml', 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, siteEntries.length);
  assert.equal(new Set(locs).size, locs.length);
  assert.ok(!locs.includes(`${SITE}/farm`));
  for (const [slug] of siteEntries) assert.ok(locs.includes(new URL(routeFor(slug), SITE).href), slug);
});

test('robots.txt allows crawling and points at the sitemap', () => {
  const robots = readFileSync('dist/robots.txt', 'utf8');
  assert.match(robots, /User-agent: \*\s+Allow: \//);
  assert.match(robots, new RegExp(`Sitemap: ${SITE}/sitemap.xml`));
  assert.ok(!/Disallow:\s*\//.test(robots));
});

test('every page has an og:image that exists on disk and is 1200x630', () => {
  for (const [slug] of siteEntries) {
    const html = htmlFor(slug);
    assert.match(html, new RegExp(`<meta property="og:image" content="${SITE}/og/${slug}\.jpg"`), slug);
    assert.match(html, /<meta name="twitter:card" content="summary_large_image"/);
    const file = `public/og/${slug}.jpg`;
    assert.ok(existsSync(file), `${slug}: ${file} missing`);
    const buf = readFileSync(file);
    assert.ok(buf.length < 300_000, `${slug}: ${buf.length} bytes is heavy for a link preview`);
    // JPEG: procura o marcador SOF0/SOF2 (0xFFC0/0xFFC2) e lê altura/largura
    let i = 2;
    while (i < buf.length && !(buf[i] === 0xff && (buf[i + 1] === 0xc0 || buf[i + 1] === 0xc2))) i += 2 + buf.readUInt16BE(i + 2);
    assert.equal(buf.readUInt16BE(i + 5), 630, `${slug}: height`);
    assert.equal(buf.readUInt16BE(i + 7), 1200, `${slug}: width`);
  }
});

test('every page declares the favicons, and each icon file is built', () => {
  for (const [slug] of siteEntries) {
    const html = htmlFor(slug);
    assert.match(html, /<link rel="icon" href="\/favicon\.svg" type="image\/svg\+xml"/, slug);
    assert.match(html, /<link rel="icon" href="\/favicon-32\.png"/, slug);
    assert.match(html, /<link rel="icon" href="\/favicon-16\.png"/, slug);
    assert.match(html, /<link rel="apple-touch-icon" href="\/apple-touch-icon\.png"/, slug);
  }
  for (const f of ['favicon.svg', 'favicon.ico', 'favicon-16.png', 'favicon-32.png', 'apple-touch-icon.png']) {
    assert.ok(existsSync(`dist/${f}`), `dist/${f} missing`);
  }
  // O .ico precisa do cabeçalho ICO (0,1,1), senão o navegador ignora
  const ico = readFileSync('dist/favicon.ico');
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1);
});

test('no page quotes another page\'s seller code in its benefits', () => {
  // As descrições repetem o código de propósito ("Use o código BG37 e..."),
  // então um copiar-e-colar entre lojas passaria despercebido. Códigos de
  // cupom da própria loja (PRIMEIRA, BEMVINDA15) não entram nessa checagem.
  const codes = new Set(pageEntries.map(([, p]) => p.code).filter(Boolean));
  for (const [slug, page] of pageEntries) {
    const texts = [
      ...(page.benefits ?? []),
      ...(page.specialDiscounts ?? []),
    ].map((b) => `${b.title} ${b.description}`).join(' ');
    for (const code of codes) {
      if (code === page.code) continue;
      assert.ok(!texts.includes(code), `${slug}: benefício cita o código ${code}, que é de outra loja`);
    }
  }
});

test('the six pages that gained a benefit list render it', () => {
  for (const slug of ['home', 'live', 'riachuelo', 'renner', 'voucherzzmall']) {
    const html = htmlFor(slug);
    assert.match(html, /class="perks"/, `${slug}: sem lista de benefícios`);
  }
  assert.match(readFileSync('dist/farm/index.html', 'utf8'), /class="perks"/);
});

test('every benefit is visible in the page body, not only in the FAQ text', () => {
  // O herói do Dress To mostra só benefits[0]; um benefício adicionado depois
  // ficaria só no texto do FAQ. A checagem exclui a seção "about".
  // Le Lis: o frete grátis aparece no herói pelo `note` (outra redação); o campo
  // `benefits` existe só para alimentar o texto do FAQ.
  const shownElsewhere = new Set(['lelis']);
  for (const [slug, page] of pageEntries) {
    if (shownElsewhere.has(slug)) continue;
    const html = htmlFor(slug).replace(/<section class="section about[\s\S]*?<\/section>/, '');
    for (const b of [...(page.benefits ?? []), ...(page.specialDiscounts ?? [])]) {
      const first = b.description.split(/[.:]/)[0].slice(0, 28).replace(/&/g, '&amp;');
      assert.ok(html.includes(first), `${slug}: "${b.title}" não aparece fora do FAQ`);
    }
  }
});

test('every page states the "atualizado em" date, in text and in the schema', () => {
  for (const [slug] of siteEntries) {
    const html = htmlFor(slug);
    assert.match(html, /Atualizado em <time[^>]*datetime="2026-11-05"[^>]*>05\/11\/2026<\/time>/, slug);
    const page = jsonLdOf(html)['@graph'].find((n) => n['@type'] === 'WebPage');
    assert.equal(page.dateModified, '2026-11-05', slug);
  }
});

test('the hero shows each page\'s benefit highlight, and its numbers match the details', () => {
  for (const [slug, page] of pageEntries) {
    assert.ok(page.highlight, `${slug}: sem highlight`);
    const html = htmlFor(slug);
    const tag = html.match(/<p class="codebox__benefit"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '';
    // o herói cola "R$" ao número com espaço sem quebra: normaliza antes de comparar
    assert.ok(tag.replace(/\u00a0/g, ' ').includes(page.highlight.replace(/&/g, '&amp;')), `${slug}: destaque ausente do herói`);
    // O destaque duplica fatos que já estão em benefits/specialDiscounts: se um
    // for editado sozinho (280 -> 450 num lugar só), o teste pega a divergência.
    const { highlight, ...rest } = page;
    const details = JSON.stringify(rest);
    for (const n of highlight.match(/\d+/g) ?? []) {
      assert.ok(details.includes(n), `${slug}: "${highlight}" cita ${n}, que não consta nos detalhes`);
    }
  }
});
