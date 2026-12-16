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
//
// Grupo de achadinhos (2026-09-26): ela confirmou só "Gratuito", "Vagas
// limitadas" e "Sai quando quiser" — sem número de pessoas e sem "Só a Fran
// posta". Por isso a prova e os checks são de cada grupo, não da página.
import { heroPages, achadinhosGroup } from './pages.mjs';
import { hubCards } from './hub.mjs';

export const GRUPOS_ROUTE = '/grupos';

const bySlug = Object.fromEntries(hubCards.map((card) => [card.slug, card]));
const groups = heroPages.home.groups;

// "Farm, Dress To e C&A"
const joinPt = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names.at(-1)}` : names[0]);

// Cada grupo com as suas lojas já resolvidas (nome + placa de cor).
const storeGrupos = groups.map((group) => {
  const stores = group.stores.map((slug) => ({ name: bySlug[slug].store, plate: bySlug[slug].brand }));
  const storeText = joinPt(stores.map((store) => store.name));
  return {
    slug: group.slug,
    route: `${GRUPOS_ROUTE}/${group.slug}`,
    url: group.url,
    stores,
    marketplaces: [],
    storeText,
    heading: `Grupo de ofertas ${storeText}`,
    proof: '+15 mil mulheres',
    // "Grátis" já está no selo do topo do cartão.
    trust: ['Só a Fran posta', 'Sai quando quiser'],
  };
});

// Achadinhos: marketplaces no lugar das lojas, sem placa de cor (não são
// parceiras do site).
const achadinhos = {
  slug: achadinhosGroup.slug,
  route: `${GRUPOS_ROUTE}/${achadinhosGroup.slug}`,
  url: achadinhosGroup.url,
  stores: [],
  marketplaces: achadinhosGroup.marketplaces,
  storeText: joinPt(achadinhosGroup.marketplaces),
  heading: 'Grupo de achadinhos da Fran',
  proof: null,
  trust: ['Sai quando quiser'],
};

export const grupos = [...storeGrupos, achadinhos];


// Páginas de anúncio: fora da busca, do sitemap e dos links internos. A prévia
// de link é a do hub (mesma assinatura "Cupons da Fran").
const adPage = { kind: 'grupos', noindex: true, instagramUrl: heroPages.home.instagramUrl, ogSlug: 'cupons' };

export const grupoPage = (grupo) => ({
  ...adPage,
  store: grupo.heading,
  grupos: [grupo],
  storeNames: grupo.stores.map((store) => store.name),
  heading: grupo.heading,
  ...(grupo.marketplaces.length
    ? {
        metaTitle: 'Grupo de achadinhos da Fran no WhatsApp',
        metaDescription: `Entre no grupo de achadinhos da Fran (@fran.calheira) no WhatsApp: produtos variados de ${grupo.storeText}.`,
      }
    : {
        metaTitle: `Grupo de ofertas ${grupo.storeText} da Fran no WhatsApp`,
        metaDescription: `Entre no grupo de ofertas da Fran (@fran.calheira) no WhatsApp: cupom, promoção relâmpago e as melhores ofertas de ${grupo.storeText}.`,
      }),
});

export const badge = 'Gratuito · Vagas limitadas';
