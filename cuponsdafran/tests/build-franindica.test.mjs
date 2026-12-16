import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sellerCodePages } from '../src/data/pages.mjs';

// A C&A voltou ao ar em 2026-09-20 com outro mecanismo: o cupom FRANINDICA não
// funciona mais e a parceria passou a ser por link parametrizado do programa
// Minha C&A. Estes testes existem para que a página nunca volte a oferecer um
// código que não funciona — é o tipo de erro que só aparece no caixa da loja.
const page = sellerCodePages.franindica;
const html = readFileSync('dist/franindica/index.html', 'utf8');
// "C&A" sai do Astro como "C&amp;A": comparar texto cru aqui dá falso negativo.
const esc = (text) => text.replace(/&/g, '&amp;');

test('the C&A page is link-only in the data', () => {
  assert.equal(page.linkOnly, true);
  assert.equal(page.inactive, undefined, 'a página não pode ficar desativada e ativa ao mesmo tempo');
  assert.equal(page.code, undefined, 'a C&A não tem código: repor `code` aqui é decisão da dona');
  assert.equal(page.storeUrl, 'https://minhacea.cea.com.br/?lcea=NDk1MjZfYmUxMDU2');
});

test('the page leads with the parameterised link and nothing to copy', () => {
  assert.ok(html.includes(page.storeUrl.replace(/&/g, '&amp;')), 'o link de consultora não está na página');
  assert.ok(!html.includes('FRANINDICA'), 'o código morto ainda aparece na página');
  assert.ok(!/data-copy=/.test(html), 'a página ainda tem botão de copiar código');
  assert.match(html, /class="linkbox[ "]/, "sem o bloco que explica o mecanismo");
  assert.ok(html.includes(esc(page.linkTitle)), 'a frase do bloco sumiu');
});

test('the page still states the benefit and loads the tracking tag', () => {
  assert.match(html, /class="codebox__benefit"/, 'sem a etiqueta de benefício');
  assert.ok(html.includes(esc(page.highlight)), 'o destaque não aparece no herói');
  assert.match(html, /GTM-K7SLTP9D/);
  assert.match(html, /class="perks"/, 'sem a lista de benefícios');
  assert.ok(html.includes('PRIMEIRA'), 'o cupom de primeira compra da própria loja sumiu');
});

test('the CTA names the mechanism instead of promising a copied code', () => {
  assert.ok(html.includes(esc(page.ctaLabel)));
  assert.ok(!/Copiei o código/.test(html), 'o botão ainda fala em copiar código');
});
