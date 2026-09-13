import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('fabula page has code, store link and both groups', () => {
  const html = readFileSync('dist/fabula/index.html', 'utf8');
  assert.match(html, /7B1313/);
  assert.match(html, /https:\/\/www\.afabula\.com\.br\/\?utm_campaign=7b1313/);
  assert.match(html, /Grupo Renner \/ RCHLO \/ C&amp;A/);
});

test('offpremium page has code, clean store link (no gclid) and both groups', () => {
  const html = readFileSync('dist/offpremium/index.html', 'utf8');
  assert.match(html, /7C2336/);
  assert.match(html, /https:\/\/www\.offpremium\.com\.br\/"/);
  assert.doesNotMatch(html, /gclid/);
  assert.match(html, /Grupo Renner \/ RCHLO \/ C&amp;A/);
});
