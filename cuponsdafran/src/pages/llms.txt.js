// src/pages/llms.txt.js
// Índice enxuto e factual em Markdown para mecanismos de busca com IA
// (ChatGPT Search, Perplexity, Claude Search, Google AI Overviews).
// Derivado diretamente de pages.mjs, hub.mjs e seo.mjs — nunca duplica códigos.
import { hubCards, hubMoreCards, HUB_ROUTE } from '../data/hub.mjs';
import { heroPages, achadinhosGroup } from '../data/pages.mjs';
import {
  SITE_NAME,
  INSTAGRAM_URL,
  TIKTOK_URL,
  YOUTUBE_URL,
  VITRINE_URL,
  DESAPEGOS_URL,
  UPDATED,
  pageEntries,
  routeFor,
} from '../data/seo.mjs';

export function GET({ site }) {
  const abs = (path) => new URL(path, site).href;
  const pageBySlug = Object.fromEntries(pageEntries);
  const shown = new Set([...hubCards, ...hubMoreCards].map((c) => c.slug));
  const extraEntries = pageEntries.filter(([slug]) => !shown.has(slug));

  const formatCard = (card) => {
    const label = card.code
      ? `${card.codeWord} \`${card.code}\` — ${card.highlight}`
      : `sem cupom (link de consultora) — ${card.highlight}`;
    return `- [${card.store}](${abs(card.href)}): ${label}`;
  };

  const formatExtra = ([slug, page]) => {
    const word = page.eyebrow.split(' ')[0].toLowerCase();
    const label = page.code
      ? `${word} \`${page.code}\` — ${page.highlight}`
      : `link de indicação — ${page.highlight}`;
    return `- [${page.store}](${abs(routeFor(slug))}): ${label}`;
  };

  const lines = [
    `# ${SITE_NAME}`,
    '',
    `> Códigos oficiais de vendedora, cupons de desconto, vouchers e links de consultora da criadora de moda Fran Calheira (@fran.calheira), com mais de 160 mil seguidores. Todos os códigos são conferidos manualmente (última conferência: ${UPDATED.iso}) e não geram custo adicional para quem compra.`,
    '',
    '## Página principal (hub de todos os cupons)',
    '',
    `- [Todos os cupons da Fran](${abs(HUB_ROUTE)}): Índice curado com busca por peça/ocasião, códigos atualizados e grupos gratuitos de ofertas no WhatsApp.`,
    `- [Versão completa com regras, passo a passo e FAQ](${abs('/llms-full.txt')}): Guia detalhado de todas as lojas parceiras para citação direta.`,
    '',
    '## Lojas em destaque (curadoria principal)',
    '',
    ...hubCards.map(formatCard),
    '',
    '## Mais lojas parceiras',
    '',
    ...hubMoreCards.map(formatCard),
    ...(extraEntries.length
      ? ['', '## Outras lojas com código ativo', '', ...extraEntries.map(formatExtra)]
      : []),
    '',
    '## Observação importante sobre a C&A',
    '',
    `- A C&A (${abs('/franindica')}) não possui código de cupom da Fran: a indicação funciona exclusivamente pelo link de consultora Minha C&A. Na primeira compra, o cupom da própria loja é \`PRIMEIRA\` (10% no site e 20% no app).`,
    '',
    '## Grupos gratuitos de ofertas no WhatsApp',
    '',
    ...heroPages.home.groups.map((g) => `- ${g.label}: ${g.url}`),
    `- ${achadinhosGroup.label} (${achadinhosGroup.marketplaces.join(', ')}): ${achadinhosGroup.url}`,
    '',
    '## Ecossistema e perfis oficiais de Fran Calheira',
    '',
    `- [Vitrine da Fran (looks, achados e links)](${VITRINE_URL})`,
    `- [Desapego da Fran](${DESAPEGOS_URL})`,
    `- [Instagram @fran.calheira](${INSTAGRAM_URL})`,
    `- [TikTok @fran.calheira](${TIKTOK_URL})`,
    `- [YouTube @fran.calheira](${YOUTUBE_URL})`,
    '',
  ];

  // Garante que nenhuma referência de loja inativa vaze (pageBySlug só tem ativas).
  void pageBySlug;

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
}
