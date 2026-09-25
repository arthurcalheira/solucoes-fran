// src/data/grupos.mjs
// Dados da /grupos, a landing do anúncio de Google Ads dos grupos de ofertas.
//
// Os links são os mesmos `offerGroups` de pages.mjs que o hub e as lojas leem:
// quando um grupo enche e a dona manda o link novo, muda lá e muda aqui.
// As lojas de cada grupo viram nomes e placas pelo hub, não digitadas.
//
// Fatos confirmados pela dona em 2026-09-22 — só estes podem virar texto:
// 10 grupos com cerca de 1000 pessoas cada; chega cupom, promoção relâmpago,
// melhores ofertas e novidades; só a Fran posta. Quantas mensagens chegam NÃO
// entra na página, a pedido dela.
import { heroPages } from './pages.mjs';
import { hubCards } from './hub.mjs';

export const GRUPOS_SLUG = 'grupos';
export const GRUPOS_ROUTE = '/grupos';

const bySlug = Object.fromEntries(hubCards.map((card) => [card.slug, card]));
const groups = heroPages.home.groups;

// Cada grupo com as suas lojas já resolvidas (nome + placa de cor).
export const grupos = groups.map((group) => ({
  url: group.url,
  stores: group.stores.map((slug) => ({ name: bySlug[slug].store, plate: bySlug[slug].brand })),
}));

const storeNames = grupos.flatMap((group) => group.stores.map((store) => store.name));
// "Farm, Dress To, Renner, Riachuelo e C&A"
export const storeList = `${storeNames.slice(0, -1).join(', ')} e ${storeNames.at(-1)}`;

export const gruposPage = {
  kind: 'grupos',
  store: 'Grupos de ofertas da Fran',
  groups,
  storeNames,
  instagramUrl: heroPages.home.instagramUrl,
  // Página de anúncio: fora da busca, do sitemap e dos links internos.
  noindex: true,
  // Prévia de link: a do hub serve, é a mesma assinatura "Cupons da Fran".
  ogSlug: 'cupons',
};

export const proof = 'Cerca de 10 mil mulheres já estão nos grupos';
export const trust = ['Grátis', 'Só a Fran posta', 'Sai quando quiser'];

export const steps = [
  'Toque no botão verde do grupo das lojas que você mais compra.',
  'O WhatsApp abre direto no convite do grupo.',
  'Toque em “Participar do grupo” e pronto: as ofertas começam a chegar.',
];

export const faq = [
  {
    q: 'É grátis?',
    a: 'Sim. Entrar e ficar no grupo não custa nada. A Fran recebe uma comissão das lojas quando você compra pelos códigos dela, sem custo a mais para você.',
  },
  {
    q: 'Posso sair quando quiser?',
    a: 'Pode. É só sair do grupo pelo próprio WhatsApp, a qualquer momento, sem precisar avisar ninguém.',
  },
  {
    q: 'Vou receber spam?',
    a: 'Não. Só a Fran posta no grupo: chegam as ofertas que ela escolhe, sem conversa paralela. Se preferir, dá para silenciar o grupo e olhar quando quiser.',
  },
  {
    q: 'Qual grupo eu escolho?',
    a: `O das lojas que você mais compra. Um grupo é de ${grupos[0].stores.map((s) => s.name).join(' e ')}; o outro, de ${grupos[1].stores
      .map((s) => s.name)
      .join(', ')
      .replace(/, ([^,]*)$/, ' e $1')}. Pode entrar nos dois.`,
  },
  {
    q: 'Preciso preencher algum cadastro?',
    a: 'Não. Não tem formulário nem cadastro: você toca no botão e entra pelo WhatsApp.',
  },
];
