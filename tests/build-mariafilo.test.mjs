import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('mariafilo page has the seller code and both benefits', () => {
  const html = readFileSync('dist/mariafilo/index.html', 'utf8');
  assert.match(html, /7C2336/);
  assert.match(html, /BEMVINDA15/);
  assert.match(html, /https:\/\/www\.mariafilo\.com\.br\/\?utm_campaign=7b1313/);
});
