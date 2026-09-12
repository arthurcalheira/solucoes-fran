import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('home page has the Farm code and store link', () => {
  const html = readFileSync('dist/index.html', 'utf8');
  assert.match(html, /7B1313/);
  assert.match(html, /https:\/\/www\.farmrio\.com\.br\/\?utm_campaign=7b1313/);
  assert.match(html, /https:\/\/chat\.whatsapp\.com\/IiPRxjAbb8M2lzIpyOXAFy/);
});

test('live page has the Live code and store link', () => {
  const html = readFileSync('dist/live/index.html', 'utf8');
  assert.match(html, /FRANCALHEIRA/);
  assert.match(html, /https:\/\/www\.liveoficial\.com\.br\//);
  assert.match(html, /https:\/\/linktr\.ee\/FranNaFarm/);
});

test('farm page (alias of home) has the Farm code and store link', () => {
  const html = readFileSync('dist/farm/index.html', 'utf8');
  assert.match(html, /7B1313/);
  assert.match(html, /https:\/\/www\.farmrio\.com\.br\/\?utm_campaign=7b1313/);
  assert.match(html, /https:\/\/chat\.whatsapp\.com\/IiPRxjAbb8M2lzIpyOXAFy/);
});
