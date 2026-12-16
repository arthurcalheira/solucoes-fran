import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('lelis page has the headline, code, store link and both groups', () => {
  const html = readFileSync('dist/lelis/index.html', 'utf8');
  assert.match(html, /finalmente chegou/);
  assert.match(html, /FRANNOCLOSET/);
  assert.match(html, /https:\/\/www\.lelis\.com\.br\/listas\/workwear/);
  assert.match(html, /Grupo Farm \/ Dress to/);
  assert.match(html, /Grupo Renner \/ RCHLO \/ C&amp;A/);
});
