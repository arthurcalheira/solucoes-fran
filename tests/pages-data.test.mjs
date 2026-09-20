import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  heroPages,
  couponCardPages,
  voucherPages,
  sellerCodePages,
  dressto,
  lelis,
} from '../src/data/pages.mjs';

test('heroPages has home and live with required fields', () => {
  for (const key of ['home', 'live']) {
    const p = heroPages[key];
    assert.ok(p, `missing heroPages.${key}`);
    assert.equal(typeof p.code, 'string');
    assert.match(p.storeUrl, /^https:\/\//);
    assert.match(p.instagramUrl, /^https:\/\/www\.instagram\.com\//);
    assert.match(p.whatsappUrl, /^https:\/\//);
  }
});

test('couponCardPages has riachuelo and renner with required fields', () => {
  for (const key of ['riachuelo', 'renner']) {
    const p = couponCardPages[key];
    assert.ok(p, `missing couponCardPages.${key}`);
    assert.equal(p.code, 'FRANCALHEIRA');
    assert.match(p.storeUrl, /^https:\/\//);
    assert.match(p.whatsappUrl, /^https:\/\/chat\.whatsapp\.com\//);
  }
});

test('voucherPages has voucherzzmall', () => {
  const p = voucherPages.voucherzzmall;
  assert.equal(p.code, 'ZZCUPOM4452');
  assert.match(p.storeUrl, /^https:\/\/zzmall\.com\.br/);
});

test('sellerCodePages covers all six seller-code stores', () => {
  for (const key of ['oh-boy', 'mariafilo', 'animale', 'fabula', 'offpremium', 'franindica']) {
    const p = sellerCodePages[key];
    assert.ok(p, `missing sellerCodePages.${key}`);
    // A C&A perdeu o cupom em 2026-09-20 e virou `linkOnly`: continua nesta
    // família porque o componente é o mesmo, mas ela não tem código.
    if (p.linkOnly) assert.equal(p.code, undefined, `${key}: linkOnly com código`);
    else assert.equal(typeof p.code, 'string');
    assert.match(p.storeUrl, /^https:\/\//);
    assert.match(p.ctaLabel, /loja/i);
  }
});

test('offpremium storeUrl has no leftover gclid', () => {
  assert.doesNotMatch(sellerCodePages.offpremium.storeUrl, /gclid/);
});

test('dressto has the four content sections', () => {
  assert.equal(dressto.code, '5KP4');
  assert.ok(dressto.currentPromo.title);
  assert.ok(dressto.cashback.rulesUrl);
  assert.equal(dressto.groups.length, 2);
});

test('lelis has code and store link', () => {
  assert.equal(lelis.code, 'FRANNOCLOSET');
  assert.match(lelis.storeUrl, /lelis\.com\.br/);
});
