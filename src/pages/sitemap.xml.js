import { pageEntries, routeFor } from '../data/seo.mjs';

// `/farm` fica de fora: é alias de `/` (canonical aponta para a home).
// Sem <lastmod>: uma data fixa seria chute, e data de build mente a cada deploy.
export function GET({ site }) {
  const urls = pageEntries
    .map(([slug]) => new URL(routeFor(slug), site).href)
    .map((loc) => `  <url><loc>${loc}</loc></url>`)
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
