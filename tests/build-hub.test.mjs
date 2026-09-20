import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hubCards, hubExamples, hubTopics, hubShortcuts, hubOrder, matchHub, HUB_ROUTE } from '../src/data/hub.mjs';
import { pageEntries } from '../src/data/seo.mjs';

// O cartão cola "R$" ao número e "frete" a "grátis" com espaço sem quebra, para
// a oferta não rachar no meio no celular. Normaliza antes de comparar.
const html = readFileSync('dist/cupons/index.html', 'utf8').replace(/ /g, ' ');
const esc = (text) => text.replace(/&/g, '&amp;');
const jsonLd = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);

test('the hub shows every store with its benefit and its code', () => {
  for (const card of hubCards) {
    assert.ok(html.includes(esc(card.store)), `${card.slug}: loja ausente do hub`);
    assert.ok(html.includes(esc(card.highlight)), `${card.slug}: benefício ausente`);
    if (card.code) assert.ok(html.includes(card.code), `${card.slug}: código ausente`);
    // Cartão liga para a página da loja, não direto para a loja: é lá que
    // mora o botão de copiar, e é lá que o GTM mede a conversão.
    assert.match(html, new RegExp(`class="card" href="${card.href}"`), `${card.slug}: link do cartão`);
  }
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

test('the hub carries both offer groups, which is why it goes in the bio', () => {
  assert.match(html, /groups__panel/);
  assert.match(html, /Grupo Farm \/ Dress to/);
  assert.match(html, /Grupo Renner \/ RCHLO \/ C&amp;A/);
});

test('every store page links back to the hub, and the hub does not link to itself', () => {
  for (const [slug] of pageEntries) {
    const page = readFileSync(slug === 'home' ? 'dist/index.html' : `dist/${slug}/index.html`, 'utf8');
    assert.match(page, new RegExp(`href="${HUB_ROUTE}"`), `${slug}: sem link para o hub`);
  }
  assert.ok(!html.includes(`class="footer__index" href="${HUB_ROUTE}"`), 'o hub linka para ele mesmo');
});

test('the brand plates repeat the same colors the store pages use', () => {
  // As placas dos cartões repetem --accent/--accent-ink de cada marca de
  // propósito (herdar o bloco inteiro traria a tipografia junto). Este teste é
  // o que impede os dois lados de divergirem em silêncio.
  const css = readFileSync('src/styles/brands.css', 'utf8');
  const read = (selector) => {
    const block = css.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`))?.[1];
    assert.ok(block, `sem bloco para ${selector}`);
    return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  };
  for (const card of hubCards) {
    const brand = read(`body\\[data-brand='${card.brand}'\\]`);
    const plate = read(`\\[data-plate='${card.brand}'\\]`);
    assert.equal(plate['plate-bg'], brand.accent, `${card.brand}: --plate-bg divergiu de --accent`);
    assert.equal(plate['plate-ink'], brand['accent-ink'], `${card.brand}: --plate-ink divergiu`);
  }
});

test('the assistant only ever recommends stores that are on the shelf', () => {
  const known = new Set(hubOrder);
  for (const topic of hubTopics) {
    assert.ok(topic.slugs.length > 0, `tópico "${topic.words[0]}" sem loja`);
    for (const slug of topic.slugs) {
      assert.ok(known.has(slug), `tópico "${topic.words[0]}" aponta para ${slug}, que não está no hub`);
    }
  }
  for (const cut of hubShortcuts) assert.match(cut.target, /^#/, 'atalho tem que apontar para a própria página');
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
