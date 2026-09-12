import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const routes = [
  'index',
  'farm',
  'live',
  'franindica',
  'oh-boy',
  'mariafilo',
  'animale',
  'voucherzzmall',
  'dressto',
  'fabula',
  'offpremium',
  'lelis',
  'riachuelo',
  'renner',
];

test('all 14 routes exist and load GTM', () => {
  for (const route of routes) {
    const path = route === 'index' ? 'dist/index.html' : `dist/${route}/index.html`;
    assert.ok(existsSync(path), `missing build output for ${route}`);
    const html = readFileSync(path, 'utf8');
    assert.match(html, /GTM-K7SLTP9D/, `${route} is missing the GTM tag`);
  }
});
