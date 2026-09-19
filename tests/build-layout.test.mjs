import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('home page includes the GTM container', () => {
  const html = readFileSync('dist/index.html', 'utf8');
  assert.match(html, /GTM-K7SLTP9D/);
});

test('home page has a real title', () => {
  const html = readFileSync('dist/index.html', 'utf8');
  assert.match(html, /<title>Cupom Farm da Fran: código 7B1313 \| Cupons da Fran<\/title>/);
});
