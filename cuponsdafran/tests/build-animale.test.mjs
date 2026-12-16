import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('animale page has code, benefit and both group links', () => {
  const html = readFileSync('dist/animale/index.html', 'utf8');
  assert.match(html, /7C2336/);
  assert.match(html, /https:\/\/www\.animale\.com\.br\/\?utm_campaign=7c2336/);
  assert.match(html, /Grupo Farm \/ Dress to/);
  assert.match(html, /Grupo Renner \/ RCHLO \/ C&amp;A/);
  assert.match(html, /https:\/\/chat\.whatsapp\.com\/D2crYYtbMXtBcMNVUjARoZ/);
  assert.match(html, /https:\/\/chat\.whatsapp\.com\/CwzqwgfRNUd91qbHxTZdS5/);
});
