// scripts/gen-og.mjs — gera public/og/<slug>.jpg (1200x630), a prévia de link
// (Open Graph) de cada página. Rode `node scripts/gen-og.mjs [slug ...]`.
//
// Proveniência dos rasters gerados (contrato em .impeccable/surfaces/site.md):
//  - fotos: src/assets/brands/*.jpg (campanhas das próprias marcas, uso autorizado)
//    e src/assets/fran/avatar.jpg (foto da Fran);
//  - cores/fontes: tokens de src/styles/brands.css + fontes do Google de
//    src/data/brands.mjs — a imagem veste a mesma direção de arte da página;
//  - renderização: HTML deste script -> Edge headless -> sharp (JPEG).
// O código do cupom NÃO entra na imagem: ela fica no ar meses, e o código é
// dado de negócio que pode mudar sem que o PNG/JPEG acompanhe.
//
// Precisa do Microsoft Edge (ou EDGE_PATH apontando para um Chromium) e de rede
// (as fontes vêm do Google Fonts). Roda local; o resultado é commitado.
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { pageEntries } from '../src/data/seo.mjs';
import { brandFonts } from '../src/data/brands.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const EDGE =
  process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const TMP = resolve(ROOT, '_scratch/og');

// slug da rota -> atributo data-brand + foto de campanha da marca
const VISUAL = {
  home: ['farm', 'farm-flores.jpg'],
  live: ['live', 'live.jpg'],
  riachuelo: ['riachuelo', 'riachuelo-loja.jpg'],
  renner: ['renner', 'renner-colagem.jpg'],
  voucherzzmall: ['zzmall', 'zzmall.jpg'],
  'oh-boy': ['ohboy', 'ohboy.jpg'],
  mariafilo: ['mariafilo', 'mariafilo.jpg'],
  animale: ['animale', 'animale.jpg'],
  fabula: ['fabula', 'fabula.jpg'],
  offpremium: ['offpremium', 'offpremium.jpg'],
  franindica: ['cea', 'cea.jpg'],
  dressto: ['dressto', 'dressto.jpg'],
  lelis: ['lelis', 'lelis.jpg'],
};

const css = readFileSync(resolve(ROOT, 'src/styles/brands.css'), 'utf8');
function tokensOf(brand) {
  const block = css.match(new RegExp(`body\\[data-brand='${brand}'\\]\\s*\\{([^}]*)\\}`))?.[1];
  if (!block) throw new Error(`sem tokens para ${brand}`);
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

const lum = (hex) => {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function html(slug, page) {
  const [brand, photo] = VISUAL[slug];
  const t = tokensOf(brand);
  // Bloco da etiqueta e faixa da foto: --accent da marca; se ele quase não se
  // separa do fundo (ex.: branco sobre creme), cai na cor real da loja (pages.mjs)
  // e, por último, na tinta. O texto da etiqueta usa o primeiro par >= 4.5:1.
  // Cor "viva" (amarelo da Farm) vale mesmo com pouca diferença de luminância.
  const vivid = (c) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v) >= 120; };
  const block = [t.accent, page.accent, t.ink].find((c) => c.startsWith('#') && (contrast(c, t.bg) >= 1.6 || vivid(c)));
  const signInk = [t['accent-ink'], t.bg, t.ink, '#000000', '#ffffff'].find((c) => contrast(c, block) >= 4.5);
  if (!signInk) throw new Error(`${slug}: nenhuma tinta passa em 4.5:1 sobre ${block}`);
  if (contrast(t.ink, t.bg) < 4.5) throw new Error(`${slug}: ink sobre bg abaixo de 4.5:1`);
  console.log(`${slug}: bloco ${block} (${contrast(block, t.bg).toFixed(1)} vs fundo), texto ${signInk}`);
  const url = (p) => pathToFileURL(resolve(ROOT, p)).href;
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?${brandFonts[brand]}&display=block" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{width:1200px;height:630px;overflow:hidden;display:grid;grid-template-columns:1fr 460px;
  background:${t.bg};color:${t.ink};font-family:${t['font-body']}}
.left{padding:52px 48px 46px 64px;display:flex;flex-direction:column;justify-content:space-between;min-width:0}
.kicker{font-size:22px;font-weight:600;letter-spacing:.2em;text-transform:uppercase}
.h{font-family:${t['font-display']};font-weight:${t['display-weight'] ?? 400};
  text-transform:${t['display-transform'] ?? 'none'};letter-spacing:${t['display-tracking'] ?? 0};line-height:1.02}
.pre{display:block;font-size:64px;margin-bottom:6px}
.store{display:inline-block;font-size:150px;white-space:nowrap}
.sign{display:inline-block;margin-top:22px;padding:8px 22px 12px;background:${block};color:${signInk};
  font-family:${t['font-display']};font-weight:${t['display-weight'] ?? 400};text-transform:${t['display-transform'] ?? 'none'};
  font-size:56px;line-height:1;border-radius:${t['card-radius'] === '0' ? '0' : '6px'}}
.by{display:flex;align-items:center;gap:16px;font-size:26px;font-weight:500}
.by img{width:60px;height:60px;border-radius:50%;object-fit:cover}
.photo{border-left:14px solid ${block};overflow:hidden}
.photo img{width:100%;height:100%;object-fit:cover;object-position:center 22%;display:block}
</style></head><body>
<div class="left">
  <div class="kicker">Cupons da Fran</div>
  <div><div class="h"><span class="pre">Cupom</span><span class="store" id="store">${esc(page.store)}</span></div>
  <div class="sign">da Fran</div></div>
  <div class="by"><img src="${url('src/assets/fran/avatar.jpg')}" alt=""><span>@fran.calheira</span></div>
</div>
<div class="photo"><img src="${url('src/assets/brands/' + photo)}" alt=""></div>
<script>
document.fonts.ready.then(() => {
  const s = document.getElementById('store'), box = document.querySelector('.left').clientWidth - 112;
  let size = 150;
  while (s.scrollWidth > box && size > 40) s.style.fontSize = (size -= 4) + 'px';
  document.title = 'ready';
});
</script></body></html>`;
}

const only = process.argv.slice(2);
mkdirSync(TMP, { recursive: true });
mkdirSync(resolve(ROOT, 'public/og'), { recursive: true });
if (!existsSync(EDGE)) throw new Error(`Edge não encontrado em ${EDGE} (defina EDGE_PATH)`);

for (const [slug, page] of pageEntries) {
  if (only.length && !only.includes(slug)) continue;
  const file = resolve(TMP, `${slug}.html`);
  const shot = resolve(TMP, `${slug}.png`);
  writeFileSync(file, html(slug, page));
  execFileSync(
    EDGE,
    [
      '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
      `--user-data-dir=${resolve(TMP, 'profile')}`,
      '--window-size=1200,630', '--virtual-time-budget=12000',
      `--screenshot=${shot}`, pathToFileURL(file).href,
    ],
    { stdio: 'ignore', timeout: 90000 },
  );
  const out = resolve(ROOT, `public/og/${slug}.jpg`);
  await sharp(shot).extract({ left: 0, top: 0, width: 1200, height: 630 }).jpeg({ quality: 86, mozjpeg: true }).toFile(out);
  console.log(`ok ${slug}`);
}
rmSync(resolve(TMP, 'profile'), { recursive: true, force: true });
