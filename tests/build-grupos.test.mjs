import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { heroPages, couponCardPages, voucherPages, sellerCodePages, dressto, lelis } from '../src/data/pages.mjs';
import { gruposPage, GRUPOS_ROUTE } from '../src/data/grupos.mjs';

// /grupos é a landing do anúncio de Google Ads dos grupos de WhatsApp.
const html = readFileSync('dist/grupos/index.html', 'utf8');
const hrefs = [...html.matchAll(/href="(https:\/\/chat\.whatsapp\.com\/[^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));

test('the page loads GTM, whose link-click trigger is the Ads conversion', () => {
  assert.ok(html.includes('GTM-K7SLTP9D'));
});

test('every group button points at a link from offerGroups, and both groups are offered', () => {
  const official = heroPages.home.groups.map((group) => group.url);
  assert.equal(gruposPage.groups, heroPages.home.groups, 'a página tem que ler os mesmos grupos das outras');
  assert.ok(hrefs.length >= official.length, 'botões de grupo ausentes');
  for (const href of hrefs) assert.ok(official.includes(href), `link fora de offerGroups: ${href}`);
  for (const url of official) {
    // topo, fechamento e barra fixa: o botão nunca some
    const count = hrefs.filter((href) => href === url).length;
    assert.ok(count >= 3, `${url} aparece ${count}x, esperado topo + fechamento + barra`);
  }
});

test('buttons are plain links, so the GTM click trigger fires without setup', () => {
  // gtm.linkClick só enxerga <a href>; um onclick/redirect por JS perderia a conversão.
  assert.ok(!/window\.location[^;]*chat\.whatsapp/.test(html));
  for (const m of html.matchAll(/<a\b[^>]*href="https:\/\/chat\.whatsapp[^"]*"[^>]*>/g)) {
    assert.ok(!/target="_blank"/.test(m[0]), 'nova aba atrasa o WhatsApp no celular e não ajuda o clique');
  }
});

test('ad-only page: noindex, out of the sitemap, not linked from other pages', () => {
  assert.match(html, /<meta name="robots" content="noindex/);
  const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
  assert.ok(!sitemap.includes(GRUPOS_ROUTE), '/grupos entrou no sitemap');
  for (const page of ['index.html', 'cupons/index.html', 'renner/index.html']) {
    assert.ok(!readFileSync(`dist/${page}`, 'utf8').includes(`href="${GRUPOS_ROUTE}"`), `${page} linka /grupos`);
  }
});

test('the page has its own content, not a bare redirect (Google Ads bridge-page policy)', () => {
  const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ');
  const words = text.split(/\s+/).filter(Boolean).length;
  // Piso nosso, não número do Google; caiu de 350 quando a conversa de exemplo saiu (2026-09-25).
  assert.ok(words >= 300, `só ${words} palavras de conteúdo`);
  assert.ok((html.match(/<h3/g) ?? []).length >= 5, 'FAQ curta demais');
  assert.ok(html.includes('Quem é a Fran'));
});

test('only facts the owner confirmed: ~10 mil, only Fran posts, no message frequency', () => {
  assert.ok(html.includes('Cerca de 10 mil mulheres'));
  assert.ok(html.includes('Só a Fran posta'));
  // Ela pediu para não divulgar quantas mensagens chegam — nem horário nos balões.
  assert.ok(!/por dia|mensagens diárias|todo dia|todos os dias|\b\d{1,2}:\d{2}\b/i.test(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '')));
});

test('no coupon code appears: this page sells the group, not a store', () => {
  const pages = [
    ...Object.values(heroPages),
    ...Object.values(couponCardPages),
    ...Object.values(voucherPages),
    ...Object.values(sellerCodePages),
    dressto,
    lelis,
  ];
  for (const page of pages) {
    if (page.code) assert.ok(!html.includes(page.code), `código ${page.code} vazou para /grupos`);
  }
});

test('the store names in the pitch come from the groups, not typed', () => {
  for (const name of gruposPage.storeNames) assert.ok(html.includes(name.replace(/&/g, '&amp;')), name);
});
