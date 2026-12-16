import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('home page has the Farm code, store link and both groups', () => {
  const html = readFileSync('dist/index.html', 'utf8');
  assert.match(html, /7B1313/);
  assert.match(html, /https:\/\/www\.farmrio\.com\.br\/\?utm_campaign=7b1313/);
  assert.match(html, /Grupo Farm \/ Dress to/);
  assert.match(html, /Grupo Renner \/ RCHLO \/ C&amp;A/);
});

test('live page has the Live code, store link and both groups', () => {
  const html = readFileSync('dist/live/index.html', 'utf8');
  assert.match(html, /FRANCALHEIRA/);
  assert.match(html, /https:\/\/www\.liveoficial\.com\.br\//);
  assert.match(html, /Grupo Farm \/ Dress to/);
  assert.match(html, /Grupo Renner \/ RCHLO \/ C&amp;A/);
});

test('farm page (alias of home) has the Farm code, store link and both groups', () => {
  const html = readFileSync('dist/farm/index.html', 'utf8');
  assert.match(html, /7B1313/);
  assert.match(html, /https:\/\/www\.farmrio\.com\.br\/\?utm_campaign=7b1313/);
  assert.match(html, /Grupo Farm \/ Dress to/);
  assert.match(html, /Grupo Renner \/ RCHLO \/ C&amp;A/);
});
