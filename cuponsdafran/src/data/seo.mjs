// src/data/seo.mjs
// Título, descrição e texto de apoio de cada página, derivados dos dados de
// pages.mjs — o código, a loja e os benefícios nunca são digitados aqui, então
// mudar um código em pages.mjs atualiza título, texto e schema junto.
import { heroPages, couponCardPages, voucherPages, sellerCodePages, dressto, lelis } from './pages.mjs';
import { HUB_SLUG, hubPage, hubCards, hubMoreCards } from './hub.mjs';

export const SITE_NAME = 'Cupons da Fran';
export const INSTAGRAM_URL = 'https://www.instagram.com/fran.calheira';
// Redes confirmadas pela dona em 2026-09-20 (mesmo @ nas três). O canal do
// YouTube responde e traz o nome dela no título; o TikTok bloqueia leitura
// automática, então esse entrou pela palavra dela, não por verificação — e ela
// reconfirmou o @ depois (2026-09-20).
// Alimentam o `sameAs` do schema — é assim que busca e resposta de IA ligam
// as contas à mesma pessoa.
export const TIKTOK_URL = 'https://www.tiktok.com/@fran.calheira';
export const YOUTUBE_URL = 'https://www.youtube.com/@fran.calheira';
export const SOCIAL_URLS = [INSTAGRAM_URL, TIKTOK_URL, YOUTUBE_URL];
export const VITRINE_URL = 'https://vitrine.cuponsdafran.com.br';
export const DESAPEGOS_URL = 'https://desapegos.cuponsdafran.com.br';

// Cor da barra do navegador coerente com o topo de cada marca (em /grupos o
// Layout mantém o verde-escuro #103529 exigido pelas landings de anúncio).
export const BRAND_THEME_COLORS = {
  farm: '#ffffff',
  live: '#1d1d1d',
  riachuelo: '#ece3d7',
  renner: '#efeeec',
  zzmall: '#000000',
  ohboy: '#f4efe4',
  mariafilo: '#fbf5ec',
  animale: '#000000',
  fabula: '#efe4d2',
  offpremium: '#ffffff',
  cea: '#232c6e',
  dressto: '#f7f2ea',
  lelis: '#ffffff',
  hub: '#ffffff',
};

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
export const UPDATED = { iso: '2026-11-05', label: '05/11/2026' };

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

// Tudo que vira rota indexável: as páginas de loja mais o hub. O sitemap e as
// checagens de <head> (canonical, og:image, favicon, data) andam por aqui; as
// que falam de código/benefício continuam andando por `pageEntries`, porque o
// hub não tem código próprio.
export const siteEntries = [...pageEntries, [HUB_SLUG, hubPage]];

export const routeFor = (slug) => (slug === 'home' ? '/' : `/${slug}`);

const kindOf = (page) => page.eyebrow.toLowerCase();
const sentence = (text) => (/[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);
// "Farm, Dress To, Live, Riachuelo, C&A e Renner" — a vírgula final vira "e".
const storeList = () => {
  const names = hubCards.map((card) => card.store);
  return `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;
};

export function metaTitle(page) {
  if (page.kind === 'grupos') return `${page.metaTitle} | ${SITE_NAME}`;
  if (page.kind === 'hub') return `${SITE_NAME}: ${storeList()}`;
  // A C&A não tem código para citar no título — o que ela tem de diferente é
  // justamente não ter cupom. Ver `linkOnly` em pages.mjs.
  if (page.linkOnly) return `Desconto ${page.store} da Fran: compre pelo meu link | ${SITE_NAME}`;
  return `Cupom ${page.store} da Fran: código ${page.code} | ${SITE_NAME}`;
}

export function metaDescription(page) {
  if (page.kind === 'grupos') return page.metaDescription;
  if (page.kind === 'hub') {
    return `Os códigos da Fran (@fran.calheira) em um lugar só: ${storeList()}. Diga o que você procura e eu digo em qual loja clicar.`;
  }
  if (page.linkOnly) {
    return `${page.eyebrow} da Fran na ${page.store}: o desconto vem do link, não de cupom. Clique no botão, compre no site da ${page.store} e aproveite. Veja como funciona.`;
  }
  return `${page.eyebrow} da Fran na ${page.store}: ${page.code}. Copie o código, vá ao site da loja e aproveite o desconto. Veja como usar e tire dúvidas.`;
}

function perksOf(page) {
  const perks = [];
  for (const b of page.benefits ?? []) perks.push(sentence(`${b.title}: ${b.description}`));
  for (const d of page.specialDiscounts ?? []) perks.push(sentence(`${d.title}: ${d.description}`));
  if (page.cashback) perks.push(sentence(`${page.cashback.title}. ${page.cashback.description}`));
  return perks;
}

const WHO_IS_FRAN = {
  q: 'Quem é a Fran?',
  a: 'Fran Calheira (@fran.calheira) é criadora de conteúdo de moda no Instagram, com mais de 160 mil seguidores, e escolhe as lojas parceiras e os códigos que divulga aqui.',
};

// Hub: não há um código para explicar, e sim como a página inteira funciona.
// Fala de todas as lojas do hub, não só das seis em destaque — a página mostra as duas
// prateleiras, e um texto que citasse metade ficaria mentindo por omissão.
// É também a passagem que uma resposta de IA tem mais chance de citar inteira,
// então ela carrega loja, código e benefício juntos.
function hubAbout() {
  const all = [...hubCards, ...hubMoreCards];
  const withCode = all.filter((card) => card.code);
  return {
    heading: 'Como usar os cupons da Fran',
    lead: `Em destaque estão as seis lojas que a Fran mais usa — ${storeList()} —, e logo abaixo ficam outras parceiras: ${hubMoreCards
      .map((card) => card.store)
      .join(', ')}. Cada uma tem o seu próprio código; só a C&A não tem cupom, porque a indicação da Fran vai pelo link da página dela.`,
    steps: [
      'Escolha a loja na lista acima, ou digite o que você procura na busca.',
      'Abra a página da loja e copie o código que aparece lá.',
      'Clique no botão para ir ao site da loja e aplique o código antes de finalizar a compra.',
    ],
    faq: [
      {
        q: 'Quais lojas têm cupom da Fran, e qual é o código de cada uma?',
        a: `${withCode
          .map((card) => `Na ${card.store}: ${card.codeWord} ${card.code}, ${card.highlight}`)
          .join('. ')}. Na C&A o benefício vem do link de consultora, não de cupom.`,
      },
      {
        q: 'Usar os códigos da Fran custa alguma coisa?',
        a: 'Não. Você paga só o valor das suas compras. A Fran recebe uma comissão da loja quando a compra é feita com o código dela, sem custo adicional para você.',
      },
      {
        q: 'Os códigos desta página estão valendo?',
        a: `A Fran reconfere loja por loja e a data da última conferência aparece acima. Se um código não funcionar, chame no Direct do Instagram @fran.calheira.`,
      },
      WHO_IS_FRAN,
    ],
  };
}

// C&A: o mecanismo é o link parametrizado, não um cupom (ver `linkOnly`).
function linkAbout(page, perks) {
  const { store } = page;
  const faq = [];
  if (perks.length) faq.push({ q: `Que descontos a ${store} tem hoje?`, a: perks.join(' ') });
  faq.push(
    {
      q: `Por que a ${store} não tem cupom da Fran?`,
      a: `Porque a parceria da Fran com a ${store} é por link de consultora, e não por código. O desconto que você aproveita é o da própria loja; o link só faz a compra contar como indicação dela.`,
    },
    {
      q: `Comprar pelo link da Fran custa mais caro?`,
      a: `Não. Você paga o mesmo preço do site da ${store}. A Fran recebe uma comissão da loja, sem custo adicional para você.`,
    },
    WHO_IS_FRAN,
  );
  return {
    heading: `Como comprar na ${store} pela indicação da Fran`,
    lead: `A ${store} não tem cupom da Fran: a indicação vai pelo link desta página. Clique no botão, escolha suas peças e finalize a compra normalmente.`,
    steps: [
      `Clique no botão desta página para abrir o site da ${store} pelo link da Fran.`,
      'Escolha suas peças e finalize a compra no site da loja.',
      'Se for sua primeira compra, aplique o cupom da própria loja na sacola.',
    ],
    faq,
  };
}

export function buildAbout(slug, page) {
  // /grupos é uma tela só, sem código a explicar (src/data/grupos.mjs).
  if (page.kind === 'grupos') return null;
  if (page.kind === 'hub') return hubAbout();
  const { store, code } = page;
  const kind = kindOf(page);
  const cart = CART_WORD[slug];
  const perks = perksOf(page);
  if (page.linkOnly) return linkAbout(page, perks);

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
    WHO_IS_FRAN,
  );

  return { heading: `Como usar o ${kind} da Fran na ${store}`, lead, steps, faq };
}
