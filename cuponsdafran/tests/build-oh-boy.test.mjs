import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('oh-boy page has the seller code, benefits and help link', () => {
  const html = readFileSync('dist/oh-boy/index.html', 'utf8');
  assert.match(html, /BG37/);
  assert.match(html, /BEMVINDA20/);
  assert.match(html, /15% de cashback/);
  assert.match(html, /https:\/\/www\.ohboy\.com\.br\//);
  assert.match(html, /https:\/\/wa\.link\/ymk973/);
});
