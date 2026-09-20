import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('riachuelo page has its coupon and redeem link', () => {
  const html = readFileSync('dist/riachuelo/index.html', 'utf8');
  assert.match(html, /aria-label="Riachuelo"/);
  assert.match(html, /FRANCALHEIRA/);
  assert.match(html, /https:\/\/tidd\.ly\/47QfG1s/);
});

test('renner page has its coupon and redeem link', () => {
  const html = readFileSync('dist/renner/index.html', 'utf8');
  assert.match(html, /alt="Renner"/);
  assert.match(html, /FRANCALHEIRA/);
  assert.match(html, /https:\/\/tidd\.ly\/4ywSP6S/);
});
