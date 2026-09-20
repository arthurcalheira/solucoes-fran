// src/data/hub.mjs
// Dados da página-hub (/cupons), o link que vai na bio do Instagram.
//
// A seleção de lojas NÃO é "todas as ativas": é a curadoria que a dona pediu
// em 2026-09-20 (Farm, Dress To, Live, Riachuelo, C&A e Renner), nessa ordem
// de importância. As outras páginas continuam no ar e no sitemap — só não
// aparecem aqui. Acrescentar ou tirar loja desta lista é decisão dela.
//
// Como nas outras páginas, nada de loja é digitado aqui: loja, código,
// benefício e URL saem de pages.mjs, então mudar um código lá muda o cartão,
// o texto do assistente e o schema junto.
import { heroPages, couponCardPages, voucherPages, sellerCodePages, dressto, lelis } from './pages.mjs';

export const HUB_SLUG = 'cupons';
export const HUB_ROUTE = '/cupons';

const source = [
  ['home', heroPages.home, 'farm'],
  ['dressto', dressto, 'dressto'],
  ['live', heroPages.live, 'live'],
  ['riachuelo', couponCardPages.riachuelo, 'riachuelo'],
  ['franindica', sellerCodePages.franindica, 'cea'],
  ['renner', couponCardPages.renner, 'renner'],
];

// As outras lojas ativas. Ficam numa seção própria abaixo das seis
// escolhidas: continuam no ar e no sitemap, e agora também têm porta de
// entrada pelo hub, sem disputar espaço com a curadoria dela.
// A Oh Boy ficou de fora a pedido da dona (2026-09-20): a página dela segue no
// ar, só não tem botão aqui.
const more = [
  ['animale', sellerCodePages.animale, 'animale'],
  ['fabula', sellerCodePages.fabula, 'fabula'],
  ['offpremium', sellerCodePages.offpremium, 'offpremium'],
  ['lelis', lelis, 'lelis'],
  ['voucherzzmall', voucherPages.voucherzzmall, 'zzmall'],
];

// Como cada loja chama o que a Fran dá: "cupom", "código" ou "voucher". Sai do
// `eyebrow` da própria página (Renner/Riachuelo/Le Lis dizem cupom, ZZ Mall diz
// voucher), então o cartão não inventa um vocabulário que a página desmente.
// A Live é a exceção: a página dela ainda diz "Código de vendedora", mas a dona
// confirmou que o dela é "voucher" e pediu essa palavra no cartão (2026-09-20).
const WORD_OVERRIDE = { live: 'voucher' };
const wordOf = (slug, page) => WORD_OVERRIDE[slug] ?? page.eyebrow.split(' ')[0].toLowerCase();

// Um cartão por loja. `brand` é a chave de body[data-brand] em brands.css —
// a placa do cartão veste a cor medida do site da própria loja.
const toCard = ([slug, page, brand]) => ({
  slug,
  brand,
  href: slug === 'home' ? '/' : `/${slug}`,
  store: page.store,
  highlight: page.highlight,
  code: page.code ?? null,
  codeWord: wordOf(slug, page),
  linkOnly: Boolean(page.linkOnly),
});

export const hubCards = source.map(toCard);
export const hubMoreCards = more.map(toCard);

const bySlug = Object.fromEntries([...source, ...more].map(([slug, page]) => [slug, page.store]));

// Frase pronta a partir das lojas, para não repetir redação em 30 tópicos.
const pick = (slugs) => {
  const names = slugs.map((slug) => bySlug[slug]);
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;
};

// Vocabulário do assistente.
//
// Convenção dos termos: casam como PALAVRA INTEIRA; `*` no fim libera o resto
// ("vestido*" pega vestidos e vestidinho). Sem isso, "calca" casaria dentro de
// "calcado" e "maio" dentro de "maior" — a busca tira o acento antes de
// comparar, então "calça" e "calçado" viram a mesma sequência de letras.
// A ordem das lojas dentro de cada tópico é a ordem em que elas saem na
// resposta: é recomendação, não alfabeto.
const topic = (words, slugs, lead) => ({ words, slugs, answer: `${lead} ${pick(slugs)}.` });

export const hubTopics = [
  topic(['festa*', 'casamento*', 'madrinha*', 'formatura*', 'convidada*', 'evento*'], ['dressto', 'home'], 'Para festa e casamento:'),
  topic(['vestido*'], ['home', 'dressto'], 'Para vestido eu iria de'),
  topic(['estampa*', 'floral*', 'colorid*', 'tropical*', 'praia', 'verao', 'biquini*', 'maio', 'saida de praia'], ['home', 'franindica'], 'Estampa e praia:'),
  topic(['macacao', 'macacoes', 'saia', 'saias', 'short', 'shorts', 'cropped'], ['home', 'dressto'], 'Macacão, saia e short:'),
  topic(['alfaiataria', 'blazer*', 'social', 'sociais', 'trabalho', 'escritorio', 'terninho*'], ['dressto', 'riachuelo'], 'Alfaiataria e look de trabalho:'),
  topic(['academia', 'treino*', 'treinar', 'legging*', 'fitness', 'esportiv*', 'corrida', 'correr', 'yoga', 'pilates', 'top', 'tops'], ['live'], 'Para treinar, sem dúvida'),
  topic(['jeans', 'jean', 'calca', 'calcas'], ['riachuelo', 'renner', 'franindica'], 'Jeans e calça com bom preço:'),
  topic(['camiseta*', 'basic*', 'blusa*', 'regata*', 'dia a dia'], ['riachuelo', 'renner', 'franindica'], 'Para básico do dia a dia:'),
  topic(['casaco*', 'inverno', 'frio', 'tricot', 'moletom', 'jaqueta*', 'sobretudo'], ['renner', 'riachuelo'], 'Peça de frio:'),
  topic(['infantil', 'crianca*', 'menino*', 'menina*', 'bebe*', 'filho*', 'filha*'], ['franindica', 'renner', 'riachuelo'], 'Infantil:'),
  topic(['masculino', 'marido', 'namorado', 'homem', 'ele'], ['renner', 'riachuelo', 'franindica'], 'Para eles:'),
  topic(['plus size', 'plus', 'curve', 'gg', 'tamanho grande'], ['riachuelo', 'renner', 'franindica'], 'Plus size:'),
  topic(['sapato*', 'tenis', 'sandalia*', 'bota', 'botas', 'calcado*', 'rasteir*', 'salto'], ['renner', 'riachuelo'], 'Calçado:'),
  topic(['bolsa*', 'acessorio*', 'brinco*', 'colar', 'cinto*', 'oculos'], ['home', 'renner'], 'Bolsa e acessório:'),
  topic(['casa', 'cama', 'banho', 'mesa', 'toalha*', 'decor*', 'cozinha'], ['riachuelo', 'renner'], 'Para casa:'),
  topic(['maquiagem', 'beleza', 'perfume*', 'batom', 'skincare'], ['riachuelo'], 'Beleza e perfumaria:'),
  topic(['barat*', 'econom*', 'em conta', 'promo*', 'liquida*', 'gastar pouco', 'pouco dinheiro'], ['riachuelo', 'renner', 'franindica'], 'Melhor custo-benefício:'),
  topic(['frete', 'frete gratis'], ['live', 'dressto'], 'Com frete grátis pelo meu código:'),
  topic(['cashback', 'dinheiro de volta'], ['live', 'dressto'], 'Com cashback:'),
  // Dress To primeiro: é ela que tem cupom de boas-vindas. Na C&A o benefício
  // é da própria loja, então a frase não pode chamar isso de "cupom meu".
  topic(['primeira compra', 'primeira vez', 'nunca comprei'], ['dressto', 'franindica'], 'Primeira compra rende desconto extra:'),
  topic(['aniversario', 'niver'], ['dressto'], 'No mês do aniversário tem 15% extra na'),
  topic(['presente*', 'presentear'], ['home', 'dressto'], 'Para presentear:'),
  topic(['maior desconto', 'mais desconto', 'melhor cupom', 'maior cupom'], ['renner', 'home'], 'Os maiores descontos de hoje:'),
  // Nome da loja digitado direto, nas grafias que a visitante usa.
  topic(['farm', 'farmrio', 'farm rio'], ['home'], 'Cupom da'),
  topic(['dress', 'dress to', 'dressto', 'dresto'], ['dressto'], 'Cupom da'),
  topic(['live'], ['live'], 'Cupom da'),
  topic(['riachuelo', 'rchlo'], ['riachuelo'], 'Cupom da'),
  topic(['c&a', 'cea', 'cia'], ['franindica'], 'Meu link da'),
  topic(['renner'], ['renner'], 'Cupom da'),
];

// Atalhos que não são loja: mandam para um bloco da própria página.
export const hubShortcuts = [
  {
    words: ['grupo*', 'whatsapp', 'zap', 'oferta*', 'vip', 'aviso*'],
    target: '#grupos',
    answer: 'Os grupos de ofertas estão logo abaixo — é lá que eu aviso das promoções relâmpago.',
  },
  {
    words: ['instagram', 'insta', 'seguir', 'direct', 'perfil', 'tiktok', 'youtube'],
    target: '#redes',
    answer: 'Me acha como @fran.calheira no Instagram, no TikTok e no YouTube. Os links estão no fim da página.',
  },
  // As lojas da seção de baixo entram como atalho, e não como tópico: a
  // prateleira de cima só conhece as seis escolhidas, então uma resposta que
  // recomendasse uma delas apontaria para um cartão que não está lá. Assim,
  // quem digita o nome é levado até ela; quem digita "vestido" continua
  // recebendo a curadoria. Oh Boy não está aqui porque não tem cartão.
  ...[
    ['Animale', ['animale']],
    ['Fábula', ['fabula']],
    ['Off Premium', ['off premium', 'offpremium']],
    ['Le Lis', ['le lis', 'lelis', 'le lis blanc']],
    ['ZZ Mall', ['zz mall', 'zzmall', 'zz']],
  ].map(([store, words]) => ({
    words,
    target: '#mais',
    answer: `A ${store} está logo abaixo, em "mais lojas parceiras".`,
  })),
];

// Sugestões visíveis: dão o tom do que dá para perguntar sem obrigar a
// visitante a adivinhar o vocabulário.
export const hubExamples = ['vestido de festa', 'jeans', 'academia', 'frete grátis', 'infantil'];

export const hubOrder = hubCards.map((card) => card.slug);

// ---------- O assistente ----------
//
// Responde no próprio navegador, comparando o que foi digitado com o
// vocabulário acima. Não é um modelo de linguagem de propósito: o site é
// estático e um gerador de texto poderia inventar um código de cupom, que é
// justamente o dado que não pode sair errado daqui. Mora neste módulo, e não
// dentro do componente, para que `tests/build-hub.test.mjs` rode exatamente a
// mesma função que roda no celular da visitante.

// Tira acento antes de comparar: quem digita no celular escreve "calca",
// "aniversario" e "biquini" tanto quanto as formas acentuadas.
const norm = (text) =>
  text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

// As bordas são "não é letra nem número" em vez de \b porque um termo pode
// conter `&` (c&a), onde \b se comporta ao contrário do esperado.
const compile = (term) => {
  const open = term.endsWith('*');
  const body = norm(open ? term.slice(0, -1) : term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${body}${open ? '' : '($|[^a-z0-9])'}`);
};

const compiled = hubTopics.map((t) => ({ ...t, rx: t.words.map(compile) }));
const compiledCuts = hubShortcuts.map((c) => ({ ...c, rx: c.words.map(compile) }));

export function matchHub(raw) {
  const query = norm(raw ?? '');
  if (query.length < 2) return null;

  const cut = compiledCuts.find((c) => c.rx.some((r) => r.test(query)));
  if (cut) return { kind: 'shortcut', answer: cut.answer, target: cut.target };

  // Pontua loja por loja: cada termo que casa vale 10, e a posição dentro do
  // tópico desempata — a primeira loja da lista é a que ela recomendaria.
  const score = new Map();
  const matched = [];
  for (const t of compiled) {
    const hits = t.rx.filter((r) => r.test(query)).length;
    if (!hits) continue;
    matched.push({ answer: t.answer, hits, slugs: t.slugs });
    t.slugs.forEach((slug, i) => score.set(slug, (score.get(slug) ?? 0) + hits * 10 - i));
  }
  if (!matched.length) return { kind: 'miss' };

  // A frase que aparece e a ordem da prateleira têm que ser a mesma
  // recomendação: as lojas do tópico vencedor vêm primeiro, na ordem em que a
  // frase as cita, e só depois as outras lojas que pontuaram. Sem isto a
  // resposta dizia "Dress To e Farm" com a Farm no topo da lista.
  matched.sort((a, b) => b.hits - a.hits);
  const lead = matched[0].slugs;
  const byScore = [...score.entries()].sort((a, b) => b[1] - a[1]).map(([slug]) => slug);
  const picked = [...lead, ...byScore.filter((slug) => !lead.includes(slug))];
  return {
    kind: 'hit',
    picked,
    order: [...picked, ...hubOrder.filter((slug) => !picked.includes(slug))],
    answer: matched[0].answer,
  };
}

export const hubPage = {
  kind: 'hub',
  store: 'Cupons da Fran',
  highlight: `${hubCards.length} lojas, ${hubCards.length} descontos meus`,
  groups: heroPages.home.groups,
  instagramUrl: heroPages.home.instagramUrl,
};
