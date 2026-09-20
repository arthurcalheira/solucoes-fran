import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('dressto page has code, current promo, special discounts and cashback', () => {
  const html = readFileSync('dist/dressto/index.html', 'utf8');
  assert.match(html, /5KP4/);
  assert.match(html, /BAZAR: 50% OFF/);
  assert.match(html, /BEMVINDA15/);
  assert.match(html, /NIVER15/);
  assert.match(html, /10% de volta na sua próxima compra/);
  assert.match(html, /https:\/\/dresstohelp\.zendesk\.com/);
  assert.match(html, /Grupo Farm \/ Dress to/);
});
