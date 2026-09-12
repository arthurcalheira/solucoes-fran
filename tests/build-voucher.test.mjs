import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('voucherzzmall page has the voucher code and links', () => {
  const html = readFileSync('dist/voucherzzmall/index.html', 'utf8');
  assert.match(html, /ZZCUPOM4452/);
  assert.match(html, /https:\/\/zzmall\.com\.br\/\?influ=cupomdafran/);
  assert.match(html, /https:\/\/chat\.whatsapp\.com\/LMWfUAHeqOPGu49uqyXH50/);
});
