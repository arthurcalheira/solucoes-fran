// src/pages/llms-full.txt.js
// Documento completo em Markdown para citações precisas por buscadores com IA
// (ChatGPT Search, Perplexity, Claude Search, Google AI Overviews).
// Tudo sai de pages.mjs, hub.mjs e seo.mjs — zero dado duplicado manualmente.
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
  buildAbout,
} from '../data/seo.mjs';

export function GET({ site }) {
  const abs = (path) => new URL(path, site).href;

  const lines = [
    `# ${SITE_NAME} — Guia Completo de Cupons e Códigos Oficiais`,
    '',
    `> Referência completa e verificada dos cupons de desconto, códigos de vendedora, vouchers e links de indicação da criadora de moda Fran Calheira (@fran.calheira). Última conferência manual: ${UPDATED.label} (${UPDATED.iso}).`,
    '',
    '## Resumo rápido (tabela de consulta)',
    '',
    '| Loja | Tipo | Código / Mecanismo | Benefício principal | Página oficial |',
    '| --- | --- | --- | --- | --- |',
    ...pageEntries.map(([slug, page]) => {
      const codeCol = page.code ? `\`${page.code}\`` : 'Link de consultora (sem cupom)';
      return `| ${page.store} | ${page.eyebrow} | ${codeCol} | ${page.highlight} | ${abs(routeFor(slug))} |`;
    }),
    '',
    '## Hub central',
    '',
    `- URL: ${abs(HUB_ROUTE)}`,
    `- Curadoria principal (${hubCards.length} lojas): ${hubCards.map((c) => c.store).join(', ')}.`,
    `- Mais lojas parceiras (${hubMoreCards.length} lojas): ${hubMoreCards.map((c) => c.store).join(', ')}.`,
    '',
    '## Detalhes, regras e perguntas frequentes por loja',
    '',
  ];

  for (const [slug, page] of pageEntries) {
    const about = buildAbout(slug, page);
    lines.push(`### ${page.store}`);
    lines.push('');
    lines.push(`- **Página oficial:** ${abs(routeFor(slug))}`);
    lines.push(`- **Tipo:** ${page.eyebrow}`);
    lines.push(
      page.code
        ? `- **Código oficial da Fran:** \`${page.code}\``
        : '- **Mecanismo:** Link parametrizado de consultora (não usa código de cupom da Fran)',
    );
    lines.push(`- **Destaque:** ${page.highlight}`);
    lines.push(`- **Última conferência:** ${UPDATED.label}`);

    if (page.benefits?.length) {
      lines.push('- **Benefícios:**');
      for (const b of page.benefits) {
        lines.push(`  - ${b.title}: ${b.description}`);
      }
    }
    if (page.currentPromo) {
      lines.push(`- **Promoção sazonal registrada:** ${page.currentPromo.title} — ${page.currentPromo.description}`);
    }
    if (page.specialDiscounts?.length) {
      lines.push('- **Descontos extras:**');
      for (const d of page.specialDiscounts) {
        lines.push(`  - ${d.title}: ${d.description}`);
      }
    }
    if (page.cashback) {
      lines.push(`- **Cashback:** ${page.cashback.title}. ${page.cashback.description}`);
    }

    if (about) {
      lines.push('');
      lines.push(`**${about.heading}**`);
      lines.push('');
      lines.push(about.lead);
      lines.push('');
      about.steps.forEach((step, idx) => {
        lines.push(`${idx + 1}. ${step}`);
      });
      lines.push('');
      for (const item of about.faq) {
        lines.push(`- **${item.q}** ${item.a}`);
      }
    }
    lines.push('');
  }

  lines.push('## Grupos gratuitos de ofertas no WhatsApp');
  lines.push('');
  for (const g of heroPages.home.groups) {
    lines.push(`- **${g.label}:** ${g.url}`);
  }
  lines.push(`- **${achadinhosGroup.label} (${achadinhosGroup.marketplaces.join(', ')}):** ${achadinhosGroup.url}`);
  lines.push('');
  lines.push('## Sobre Fran Calheira e ecossistema oficial');
  lines.push('');
  lines.push('Fran Calheira (@fran.calheira) é criadora de conteúdo de moda feminina há mais de 6 anos, com mais de 160 mil seguidores. Testa e prova as tendências para ajudar seguidoras a comprar certo em corpos reais.');
  lines.push('');
  lines.push(`- **Site de cupons:** ${abs(HUB_ROUTE)}`);
  lines.push(`- **Vitrine de looks e achados:** ${VITRINE_URL}`);
  lines.push(`- **Desapego:** ${DESAPEGOS_URL}`);
  lines.push(`- **Instagram:** ${INSTAGRAM_URL}`);
  lines.push(`- **TikTok:** ${TIKTOK_URL}`);
  lines.push(`- **YouTube:** ${YOUTUBE_URL}`);
  lines.push('');

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
}
