import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  hubCards,
  hubMoreCards,
  hubExamples,
  hubTopics,
  hubShortcuts,
  hubOrder,
  matchHub,
  HUB_ROUTE,
} from '../src/data/hub.mjs';
import { pageEntries, SOCIAL_URLS } from '../src/data/seo.mjs';
import { achadinhosGroup } from '../src/data/pages.mjs';

// O cartão cola "R$" ao número e "frete" a "grátis" com espaço sem quebra, para
// a oferta não rachar no meio no celular. Normaliza antes de comparar.
const html = readFileSync('dist/cupons/index.html', 'utf8').replace(/ /g, ' ');
const esc = (text) => text.replace(/&/g, '&amp;');
const jsonLd = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);

test('the hub shows every store with its benefit, in both shelves', () => {
  for (const card of [...hubCards, ...hubMoreCards]) {
    assert.ok(html.includes(esc(card.store)), `${card.slug}: loja ausente do hub`);
    assert.ok(html.includes(esc(card.highlight)), `${card.slug}: benefício ausente`);
    // Cartão liga para a página da loja, não direto para a loja: é lá que
    // mora o botão de copiar, e é lá que o GTM mede a conversão.
    assert.match(html, new RegExp(`href="${card.href}"`), `${card.slug}: link do cartão`);
  }
  // O código aparece nas duas prateleiras, com a palavra que a loja usa.
  for (const card of [...hubCards, ...hubMoreCards]) {
    if (card.code) {
      assert.match(
        html,
        new RegExp(`card__code[^>]*>\\s*${card.codeWord} ${card.code}\\s*<`),
        `${card.slug}: linha "${card.codeWord} ${card.code}" ausente do cartão`,
      );
    }
  }
});

test('each card calls the discount by the word the owner asked for', () => {
  const word = (slug) => [...hubCards, ...hubMoreCards].find((c) => c.slug === slug).codeWord;
  // Pedido da dona (2026-09-20): cupom em Renner e Riachuelo; voucher na Live e na ZZ Mall.
  for (const slug of ['renner', 'riachuelo']) assert.equal(word(slug), 'cupom', slug);
  for (const slug of ['live', 'voucherzzmall']) assert.equal(word(slug), 'voucher', slug);
  assert.equal(word('home'), 'código', 'a Farm continua "código de vendedora"');
  // Nenhum cartão pode chamar de "código" o que ela pediu para chamar de cupom.
  assert.ok(!/card__code[^>]*>\s*código FRANCALHEIRA/.test(html), 'sobrou "código FRANCALHEIRA" em cartão');
});

test('the two shelves stay distinct: six curated, five more, no Oh Boy', () => {
  assert.equal(hubCards.length, 6);
  assert.equal(hubMoreCards.length, 5);
  // A dona tirou o botão da Oh Boy do hub; a página dela continua existindo.
  assert.ok(![...hubCards, ...hubMoreCards].some((c) => c.slug === 'oh-boy'));
  assert.ok(!html.includes('href="/oh-boy"'), 'o botão da Oh Boy voltou ao hub');
  assert.deepEqual(
    hubMoreCards.filter((card) => hubOrder.includes(card.slug)),
    [],
    'loja repetida nas duas prateleiras',
  );
  assert.match(html, /id="mais"/, 'sem a seção das outras lojas');
});

test('the hub sends the C&A card to the link, never to a coupon', () => {
  const cea = hubCards.find((card) => card.slug === 'franindica');
  assert.equal(cea.code, null, 'a C&A não pode voltar a ter código sem decisão da dona');
  assert.ok(cea.linkOnly);
  assert.match(html, /sem cupom/i, 'o cartão da C&A não avisa que não há cupom');
  assert.ok(!html.includes('FRANINDICA'), 'o código morto ainda aparece no hub');
});

test('the hub declares the store list in schema, with the real routes', () => {
  const list = jsonLd['@graph'].find((node) => node['@type'] === 'ItemList');
  assert.ok(list, 'sem ItemList no schema do hub');
  assert.equal(list.numberOfItems, hubCards.length);
  assert.equal(list.itemListElement.length, hubCards.length);
  for (const [i, card] of hubCards.entries()) {
    assert.equal(list.itemListElement[i].name, card.store);
    assert.equal(list.itemListElement[i].url, `https://cuponsdafran.com.br${card.href}`);
  }
});

test('the schema links every profile the owner confirmed', () => {
  const person = jsonLd['@graph'].find((node) => node['@type'] === 'Person');
  assert.deepEqual(person.sameAs, SOCIAL_URLS);
  assert.equal(SOCIAL_URLS.length, 3, 'Instagram, TikTok e YouTube');
  for (const url of SOCIAL_URLS) assert.ok(html.includes(url), `${url} não aparece na página`);
});

test('the offer groups come before the stores, and name the stores they cover', () => {
  // A dona pediu os grupos em cima: se um refactor os empurrar para baixo das
  // lojas de novo, isto aqui pega.
  const groups = html.indexOf('id="grupos"');
  const stores = html.indexOf('id="lojas"');
  assert.ok(groups > 0 && stores > 0, 'faltou uma das duas âncoras');
  assert.ok(groups < stores, 'o bloco de grupos caiu abaixo das lojas');

  // A frase de chamada voltou em 2026-09-22, a pedido da dona, porque a busca
  // saiu do fluxo e liberou a altura. Ela não pode virar parágrafo longo: o
  // cartão da Farm ainda tem que caber na primeira tela do celular.
  assert.match(html, /hgroups__pitch/, 'a frase de chamada dos grupos sumiu');

  // A busca vive num painel aberto pela lupa do topo, não no meio da página.
  assert.match(html, /data-ask-open/, 'a lupa do topo sumiu');
  assert.match(html, /<dialog[^>]*data-finder/, 'a busca voltou para o fluxo da página');
  assert.ok(html.indexOf('data-ask-open') < html.indexOf('id="grupos"'), 'a lupa saiu do topo');

  // Cada grupo mostra as lojas que cobre em vez de só repetir o rótulo.
  assert.match(html, /gcard__chip/, 'os grupos não mostram as lojas que cobrem');
  for (const slug of ['home', 'dressto', 'renner', 'riachuelo', 'franindica']) {
    const card = hubCards.find((c) => c.slug === slug);
    // 2026-11-10: o chip mostra o logo da loja, não o nome digitado; o nome fica
    // como rótulo acessível (aria-label no SVG, alt no bitmap) ou, sem logo, em texto.
    const band = html.slice(groups, stores);
    assert.match(
      band,
      new RegExp(
        `data-plate="${card.brand}"[^>]*>\\s*(?:<[^>]*(?:aria-label|alt)="${esc(card.store)}"|${esc(card.store)})`,
      ),
      `${slug}: sem etiqueta no cartão de grupo`,
    );
  }

  // O grupo de achadinhos (2026-09-26) entra na faixa, com os marketplaces no
  // lugar das lojas. Ele não tem placa de cor: marketplace não é parceira.
  const achadinhos = html.slice(html.indexOf('id="grupos"'), html.indexOf('id="lojas"'));
  assert.ok(achadinhos.includes(achadinhosGroup.url.replace(/&/g, '&amp;')), 'o grupo de achadinhos sumiu do hub');
  for (const name of achadinhosGroup.marketplaces) assert.ok(achadinhos.includes(name), `${name} sumiu do grupo de achadinhos`);
});

test('every store page links back to the hub, and the hub does not link to itself', () => {
  for (const [slug] of pageEntries) {
    const page = readFileSync(slug === 'home' ? 'dist/index.html' : `dist/${slug}/index.html`, 'utf8');
    assert.match(page, new RegExp(`href="${HUB_ROUTE}"`), `${slug}: sem link para o hub`);
  }
  assert.ok(!html.includes(`class="footer__index" href="${HUB_ROUTE}"`), 'o hub linka para ele mesmo');
});

test('the brand plates repeat the same pair the store pages already use', () => {
  // Regra única: a placa usa o par do painel de grupos daquela marca
  // (--group-bg/--group-ink), que cai em --accent/--accent-ink quando não há
  // override. O painel resolve o mesmo problema da placa — bloco chapado em
  // página clara — então onde o accent já falhava lá, a correção medida vale
  // aqui. Este teste é o que impede os dois lados de divergirem em silêncio.
  const css = readFileSync('src/styles/brands.css', 'utf8');
  const read = (selector) => {
    const i = css.indexOf(selector);
    assert.ok(i > 0, `sem bloco para ${selector}`);
    const block = css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i));
    return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  };
  for (const card of [...hubCards, ...hubMoreCards]) {
    const brand = read(`body[data-brand='${card.brand}']`);
    const plate = read(`[data-plate='${card.brand}']`);
    assert.equal(plate['plate-bg'], brand['group-bg'] ?? brand.accent, `${card.brand}: --plate-bg divergiu`);
    assert.equal(plate['plate-ink'], brand['group-ink'] ?? brand['accent-ink'], `${card.brand}: --plate-ink divergiu`);
  }
});

test('the assistant only ever points at something that exists on the page', () => {
  const known = new Set(hubOrder);
  for (const topic of hubTopics) {
    assert.ok(topic.slugs.length > 0, `tópico "${topic.words[0]}" sem loja`);
    for (const slug of topic.slugs) {
      // Um tópico só pode recomendar loja da prateleira de cima: a de baixo não
      // é reordenável, então a frase apontaria para um cartão que não se move.
      assert.ok(known.has(slug), `tópico "${topic.words[0]}" aponta para ${slug}, fora da prateleira`);
    }
  }
  for (const cut of hubShortcuts) {
    assert.match(cut.target, /^#/, 'atalho tem que apontar para a própria página');
    assert.ok(html.includes(`id="${cut.target.slice(1)}"`), `âncora ${cut.target} não existe na página`);
  }
});

test('the assistant never announces a coupon for the store that has none', () => {
  // A resposta aparece logo acima do cartão da C&A, que diz "sem cupom". Uma
  // frase do assistente prometendo cupom ali contradiz a própria prateleira —
  // foi exatamente o que aconteceu com "primeira compra".
  for (const topic of hubTopics) {
    if (!topic.slugs.includes('franindica')) continue;
    assert.doesNotMatch(
      topic.answer,
      /cupom/i,
      `"${topic.words[0]}": a frase promete cupom e cita a C&A, que não tem`,
    );
  }
  assert.equal(matchHub('primeira compra').picked[0], 'dressto');
});

test('every suggestion chip actually returns an answer', () => {
  // Um chip visível que não casa com nada é uma promessa quebrada na cara da
  // visitante — e é fácil de acontecer ao editar o vocabulário.
  for (const example of hubExamples) {
    const result = matchHub(example);
    assert.ok(result && result.kind === 'hit', `a sugestão "${example}" não achou loja nenhuma`);
    assert.ok(result.picked.length > 0);
    assert.equal(result.order.length, hubOrder.length, `"${example}": a prateleira perdeu ou ganhou loja`);
  }
});

test('typing a secondary store name leads to it instead of recommending it', () => {
  for (const card of hubMoreCards) {
    const result = matchHub(card.store);
    assert.ok(result, `"${card.store}" não casou com nada`);
    assert.equal(result.kind, 'shortcut', `"${card.store}" deveria ser atalho, não recomendação`);
    assert.equal(result.target, '#mais');
    assert.ok(result.answer.includes(card.store), `o atalho de ${card.store} não cita a loja`);
  }
});

test('the assistant reads what a real visitor types', () => {
  const cases = [
    ['vestido de festa', ['dressto', 'home']],
    ['calça jeans', ['riachuelo', 'renner', 'franindica']],
    ['roupa pra academia', ['live']],
    ['quero algo baratinho', ['riachuelo', 'renner', 'franindica']],
    ['C&A', ['franindica']],
    ['renner', ['renner']],
  ];
  for (const [query, expected] of cases) {
    const result = matchHub(query);
    assert.ok(result && result.kind === 'hit', `"${query}" não casou com nada`);
    assert.deepEqual(result.picked.slice(0, expected.length), expected, `"${query}"`);
  }

  // Acento não pode mudar a resposta, e palavra inteira não pode vazar para
  // dentro de outra: "calça" e "calçado" são lojas diferentes na prática.
  assert.deepEqual(matchHub('calca').picked, matchHub('calça').picked);
  assert.deepEqual(matchHub('calçado').picked, ['renner', 'riachuelo']);
  assert.equal(matchHub('maior desconto').picked[0], 'renner');

  assert.equal(matchHub('entrar no grupo').kind, 'shortcut');
  assert.equal(matchHub('quero uma bicicleta ergométrica de titânio').kind, 'miss');
  assert.equal(matchHub('a'), null, 'uma letra só não deveria disparar resposta');
});
