// src/data/grupos.mjs
// Dados das landings do anúncio de Google Ads dos grupos de ofertas: uma por
// grupo, em /grupos/<slug>, com um botão só. (/grupos com os dois saiu em
// 2026-09-25: a dona não ia usar.)
//
// Os links são os mesmos `offerGroups` de pages.mjs que o hub e as lojas leem:
// quando um grupo enche e a dona manda o link novo, muda lá e muda aqui.
// As lojas de cada grupo viram nomes e placas pelo hub, não digitadas.
//
// Fatos dados pela dona — só estes podem virar texto: chega cupom, promoção
// relâmpago, melhores ofertas e novidades; só a Fran posta (2026-09-22);
// "+15 mil mulheres" e "vagas limitadas", pedidos por ela em 2026-09-25 (antes
// era "cerca de 10 mil": 10 grupos de ~1000). Quantas mensagens chegam NÃO
// entra na página, a pedido dela.
import { heroPages } from './pages.mjs';
import { hubCards } from './hub.mjs';

export const GRUPOS_ROUTE = '/grupos';

const bySlug = Object.fromEntries(hubCards.map((card) => [card.slug, card]));
const groups = heroPages.home.groups;

// "Farm, Dress To e C&A"
const joinPt = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names.at(-1)}` : names[0]);

// Cada grupo com as suas lojas já resolvidas (nome + placa de cor).
export const grupos = groups.map((group) => {
  const stores = group.stores.map((slug) => ({ name: bySlug[slug].store, plate: bySlug[slug].brand }));
  return {
    slug: group.slug,
    route: `${GRUPOS_ROUTE}/${group.slug}`,
    url: group.url,
    stores,
    storeText: joinPt(stores.map((store) => store.name)),
  };
});


// Páginas de anúncio: fora da busca, do sitemap e dos links internos. A prévia
// de link é a do hub (mesma assinatura "Cupons da Fran").
const adPage = { kind: 'grupos', noindex: true, instagramUrl: heroPages.home.instagramUrl, ogSlug: 'cupons' };

export const grupoPage = (grupo) => ({
  ...adPage,
  store: `Grupo de ofertas ${grupo.storeText}`,
  grupos: [grupo],
  storeNames: grupo.stores.map((store) => store.name),
  heading: `Grupo de ofertas ${grupo.storeText}`,
  metaTitle: `Grupo de ofertas ${grupo.storeText} da Fran no WhatsApp`,
  metaDescription: `Entre no grupo de ofertas da Fran (@fran.calheira) no WhatsApp: cupom, promoção relâmpago e as melhores ofertas de ${grupo.storeText}.`,
});

export const proof = '+15 mil mulheres';
export const badge = 'Gratuito · Vagas limitadas';
// "Grátis" já está no selo do topo do cartão.
export const trust = ['Só a Fran posta', 'Sai quando quiser'];
