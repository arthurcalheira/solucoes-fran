import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const routes = [
  'index',
  'farm',
  'live',
  'oh-boy',
  'animale',
  'voucherzzmall',
  'dressto',
  'fabula',
  'offpremium',
  'lelis',
  'riachuelo',
  'renner',
  'franindica',
  'cupons',
];

test('all 14 active routes exist and load GTM', () => {
  for (const route of routes) {
    const path = route === 'index' ? 'dist/index.html' : `dist/${route}/index.html`;
    assert.ok(existsSync(path), `missing build output for ${route}`);
    const html = readFileSync(path, 'utf8');
    assert.match(html, /GTM-K7SLTP9D/, `${route} is missing the GTM tag`);
  }
});

test('every store page shows the shared offer-group panel with both groups', () => {
  // O hub tem bloco de grupos próprio (reestruturado a pedido da dona, com as
  // lojas de cada grupo em etiquetas de cor em vez de um rótulo escrito), e
  // fica acima das lojas. Quem cobre aquele é tests/build-hub.test.mjs.
  for (const route of routes.filter((r) => r !== 'cupons')) {
    const path = route === 'index' ? 'dist/index.html' : `dist/${route}/index.html`;
    const html = readFileSync(path, 'utf8');
    assert.match(html, /groups__panel/, `${route} is missing the offer-group panel`);
    assert.match(html, /Grupo Farm \/ Dress to/, `${route} is missing the Farm/Dress to group`);
    assert.match(html, /Grupo Renner \/ RCHLO \/ C&amp;A/, `${route} is missing the Renner/RCHLO/C&A group`);
    // O de achadinhos fica no hub e na landing dele, não nas páginas de loja.
    assert.ok(!html.includes('chat.whatsapp.com/LAUSupgcVpcJeQOszczPfq'), `${route} shows the achadinhos group`);
  }
});

test('farm duplicates the home page and points its canonical at it', () => {
  const html = readFileSync('dist/farm/index.html', 'utf8');
  assert.match(html, /<link rel="canonical" href="https:\/\/cuponsdafran\.com\.br\/"/);
  assert.match(readFileSync('dist/index.html', 'utf8'), /<link rel="canonical" href="https:\/\/cuponsdafran\.com\.br\/"/);
});
