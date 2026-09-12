import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('franindica page has the consultant code, coupon and store link', () => {
  const html = readFileSync('dist/franindica/index.html', 'utf8');
  assert.match(html, /FRANINDICA/);
  assert.match(html, /NOVOMINHA/);
  assert.match(html, /https:\/\/www\.cea\.com\.br\//);
  assert.match(html, /https:\/\/wa\.link\/rvdfjr/);
});
