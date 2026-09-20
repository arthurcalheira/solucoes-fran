// src/data/seo.mjs
// Título, descrição e texto de apoio de cada página, derivados dos dados de
// pages.mjs — o código, a loja e os benefícios nunca são digitados aqui, então
// mudar um código em pages.mjs atualiza título, texto e schema junto.
import { heroPages, couponCardPages, voucherPages, sellerCodePages, dressto, lelis } from './pages.mjs';

export const SITE_NAME = 'Cupons da Fran';
export const INSTAGRAM_URL = 'https://www.instagram.com/fran.calheira';

// Só as lojas em que o próprio site da loja chama o carrinho de outra coisa
// que "carrinho" — o texto das páginas em produção diz mochila/sacola.
const CART_WORD = {
  'oh-boy': 'mochila',
  mariafilo: 'mochila',
  animale: 'mochila',
  fabula: 'mochila',
  offpremium: 'mochila',
  franindica: 'sacola',
};

// Data em que a dona conferiu os códigos e benefícios de todas as lojas ativas.
// Atualize À MÃO quando reconferir — nenhum teste sabe se está velha, e uma data
// que avança sozinha (data de build) afirmaria uma verificação que não houve.
export const UPDATED = { iso: '2026-09-20', label: '20/09/2026' };

// slug (= caminho da rota) -> dados da página. `home` é a raiz. Só páginas
// ativas: `inactive: true` tira do sitemap, das imagens OG e dos testes.
export const pageEntries = [
  ...Object.entries(heroPages),
  ...Object.entries(couponCardPages),
  ...Object.entries(voucherPages),
  ...Object.entries(sellerCodePages),
  ['dressto', dressto],
  ['lelis', lelis],
].filter(([, page]) => !page.inactive);

export const routeFor = (slug) => (slug === 'home' ? '/' : `/${slug}`);

const kindOf = (page) => page.eyebrow.toLowerCase();
const sentence = (text) => (/[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

export function metaTitle(page) {
  return `Cupom ${page.store} da Fran: código ${page.code} | ${SITE_NAME}`;
}

export function metaDescription(page) {
  return `${page.eyebrow} da Fran na ${page.store}: ${page.code}. Copie o código, vá ao site da loja e aproveite o desconto. Veja como usar e tire dúvidas.`;
}

function perksOf(page) {
  const perks = [];
  for (const b of page.benefits ?? []) perks.push(sentence(`${b.title}: ${b.description}`));
  for (const d of page.specialDiscounts ?? []) perks.push(sentence(`${d.title}: ${d.description}`));
  if (page.cashback) perks.push(sentence(`${page.cashback.title}. ${page.cashback.description}`));
  return perks;
}

export function buildAbout(slug, page) {
  const { store, code } = page;
  const kind = kindOf(page);
  const cart = CART_WORD[slug];
  const perks = perksOf(page);

  const lead = `O ${kind} da Fran na ${store} é ${code}. Copie o código, vá ao site da ${store} e ${
    cart ? `adicione-o na ${cart}` : 'aplique-o antes de finalizar a compra'
  }.`;

  const steps = [
    `Copie o código ${code} no botão desta página.`,
    `Clique no botão para ir ao site da ${store}.`,
    cart
      ? `Escolha suas peças e adicione o código na ${cart}.`
      : 'Escolha suas peças e aplique o código antes de finalizar a compra.',
  ];

  const faq = [];
  if (perks.length) {
    faq.push({
      q: `Que benefícios o código ${code} dá na ${store}?`,
      a: perks.join(' '),
    });
  }
  faq.push(
    {
      q: `Usar o ${kind} da Fran custa alguma coisa?`,
      a: `Não. Você paga só o valor das suas compras na ${store}. A Fran recebe uma comissão da loja quando a compra é feita com o código, sem custo adicional para você.`,
    },
    {
      q: `O que fazer se o código ${code} não funcionar?`,
      a: `Confira se copiou o código exatamente como aparece nesta página, sem espaços. Se continuar sem funcionar, chame a Fran no Direct do Instagram @fran.calheira.`,
    },
    {
      q: 'Quem é a Fran?',
      a: 'Fran Calheira (@fran.calheira) é criadora de conteúdo de moda no Instagram, com mais de 160 mil seguidores, e escolhe as lojas parceiras e os códigos que divulga aqui.',
    },
  );

  return { heading: `Como usar o ${kind} da Fran na ${store}`, lead, steps, faq };
}
