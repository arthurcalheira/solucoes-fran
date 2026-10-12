import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { heroPages, couponCardPages, voucherPages, sellerCodePages, dressto, lelis, achadinhosGroup } from '../src/data/pages.mjs';
import { grupos, GRUPOS_ROUTE } from '../src/data/grupos.mjs';

// As landings do anúncio de Google Ads dos grupos de WhatsApp: uma por grupo,
// em /grupos/<slug>, com um botão só.
const read = (route) => readFileSync(`dist${route}/index.html`, 'utf8');
const pages = grupos.map((grupo) => ({
  route: grupo.route,
  urls: [grupo.url],
  names: grupo.stores.map((s) => s.name),
  grupo,
}));
const hrefsOf = (html) => [...html.matchAll(/href="(https:\/\/chat\.whatsapp\.com\/[^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
const textOf = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ');

test('every group in offerGroups gets its own page, at a fixed slug', () => {
  // as páginas leem os mesmos grupos das outras (o de achadinhos fica fora de
  // offerGroups: as páginas de loja só oferecem os grupos das lojas)
  assert.deepEqual(
    grupos.map((grupo) => grupo.url),
    [...heroPages.home.groups, achadinhosGroup].map((group) => group.url),
  );
  for (const grupo of grupos) assert.match(grupo.slug ?? '', /^[a-z0-9-]+$/, 'grupo sem slug fixo em offerGroups');
  // /grupos com os dois botões saiu: a dona não usa
  assert.throws(() => read(GRUPOS_ROUTE));
});

test('the Meta pixel stays on the ad landings, off the hub and the store pages', () => {
  for (const page of ['index.html', 'cupons/index.html', 'renner/index.html']) {
    assert.ok(!readFileSync(`dist/${page}`, 'utf8').includes('fbevents.js'), `${page} carrega o pixel do Meta`);
  }
});

for (const { route, urls, names, grupo } of pages) {
  test(`${route}: Meta pixel sends the events the Meta ads optimize for`, () => {
    const html = read(route);
    // Os anúncios do Meta dos grupos otimizam para o Lead deste pixel; sem ele
    // o clique chega e o Meta não vê visita nem lead (visto em 2026-10-05).
    assert.ok(html.includes('1333079899040505'));
    assert.ok(html.includes('connect.facebook.net/en_US/fbevents.js'));
    for (const call of [
      "fbq('init'",
      "fbq('track', 'PageView')",
      "fbq('trackCustom', 'ViewLP'",
      "fbq('track', 'Lead'",
      "fbq('trackCustom', 'ClickGrupo'",
    ]) {
      assert.ok(html.includes(call), call);
    }
    // cada grupo se identifica nos eventos pelo slug da própria página
    assert.ok(html.includes(`"${grupo.slug}"`), 'slug do grupo não chegou ao script do pixel');
  });


  test(`${route}: GTM loads, and each group appears once as a plain link from offerGroups`, () => {
    const html = read(route);
    // o gatilho de clique do GTM é a conversão do anúncio
    assert.ok(html.includes('GTM-K7SLTP9D'));
    assert.deepEqual(hrefsOf(html), urls);
    // gtm.linkClick só enxerga <a href>; um onclick/redirect por JS perderia a conversão.
    assert.ok(!/window\.location[^;]*chat\.whatsapp/.test(html));
    for (const m of html.matchAll(/<a\b[^>]*href="https:\/\/chat\.whatsapp[^"]*"[^>]*>/g)) {
      assert.ok(!/target="_blank"/.test(m[0]), 'nova aba atrasa o WhatsApp no celular e não ajuda o clique');
    }
  });

  test(`${route}: nothing blocks the first paint, and tracking waits for the page`, () => {
    const html = read(route);
    // leads saíam antes do clique porque a tela demorava (2026-10-12): nenhum
    // CSS externo, nenhuma fonte de terceiro, foto sem lazy
    assert.ok(!/<link[^>]+rel="stylesheet"/.test(html), 'folha de estilo externa segura o primeiro desenho');
    assert.ok(!/fonts\.(googleapis|gstatic)\.com/.test(html), 'fonte voltou a vir do Google Fonts');
    const faces = [...html.matchAll(/@font-face\{[^}]*font-display:swap;src:url\(([^)]+\.woff2)\)/g)].map((m) => m[1]);
    assert.equal(faces.length, 2);
    for (const href of faces) assert.ok(readFileSync(`dist${href}`).length > 10000, `${href} não foi construída`);
    // preload de fonte atrasa a primeira pintura no Chromium (medido)
    assert.ok(!/rel="preload"[^>]+as="font"/.test(html));
    assert.match(html, /<img[^>]+avatar[^>]+loading="eager"/);
    assert.match(html, /<img[^>]+avatar[^>]+fetchpriority="high"/);
    // GTM e pixel só baixam depois do load (com teto), nas landings
    assert.match(html, /const afterLoad = true;/);
    assert.equal(html.match(/addEventListener\('load', start\)/g)?.length, 2);
    assert.equal(html.match(/setTimeout\(start, 3000\)/g)?.length, 2);
  });

  test(`${route}: ad-only — noindex, out of the sitemap, not linked from other pages`, () => {
    assert.match(read(route), /<meta name="robots" content="noindex/);
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    assert.ok(!sitemap.includes(route), `${route} entrou no sitemap`);
    for (const page of ['index.html', 'cupons/index.html', 'renner/index.html']) {
      assert.ok(!readFileSync(`dist/${page}`, 'utf8').includes(`href="${route}"`), `${page} linka ${route}`);
    }
  });

  test(`${route}: one screen in one colour, but its own content (Google Ads bridge-page policy)`, () => {
    const html = read(route);
    // sem as faixas brancas do iPhone: barra do navegador no verde da página
    assert.ok(html.includes('<meta name="theme-color" content="#103529">'));
    assert.ok(!html.includes('class="footer"'), 'rodapé força rolagem');
    // quem é a Fran e como ela ganha: o que a página diz por si, além do botão
    assert.ok(html.includes('@fran.calheira'));
    // A frase da comissão saiu do de achadinhos a pedido da dona (2026-09-26).
    if (grupo.slug === 'achadinhos') assert.ok(!html.includes('comissão'));
    else assert.ok(html.includes('recebe comissão'));
    for (const name of [...names, ...grupo.marketplaces]) assert.ok(html.includes(name.replace(/&/g, '&amp;')), name);
  });

  test(`${route}: only facts the owner gave, and no coupon code`, () => {
    const text = textOf(read(route));
    assert.ok(text.includes('Vagas limitadas'));
    // Cada grupo só diz o que a dona confirmou para ele. No de achadinhos ela
    // não confirmou número de pessoas nem que só a Fran posta (2026-09-26).
    if (grupo.proof) assert.ok(text.includes(grupo.proof));
    for (const item of grupo.trust) assert.ok(text.includes(item), item);
    if (grupo.slug === 'achadinhos') {
      assert.ok(!text.includes('mil mulheres'), 'número de pessoas não confirmado para achadinhos');
      assert.ok(!text.includes('Só a Fran posta'), 'não confirmado para achadinhos');
    } else {
      assert.ok(text.includes('+15 mil mulheres'));
      assert.ok(text.includes('Só a Fran posta'));
    }
    // Ela pediu para não divulgar quantas mensagens chegam.
    assert.ok(!/por dia|mensagens diárias|todo dia|todos os dias|\b\d{1,2}:\d{2}\b/i.test(text));
    const stores = [
      ...Object.values(heroPages),
      ...Object.values(couponCardPages),
      ...Object.values(voucherPages),
      ...Object.values(sellerCodePages),
      dressto,
      lelis,
    ];
    for (const page of stores) {
      if (page.code) assert.ok(!text.includes(page.code), `código ${page.code} vazou para ${route}`);
    }
  });
}
