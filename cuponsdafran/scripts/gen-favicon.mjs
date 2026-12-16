// scripts/gen-favicon.mjs — gera os ícones de aba a partir de um desenho só.
// Rode `node scripts/gen-favicon.mjs`. Saída em public/.
//
// O site não tem logo. O ícone é um cupom destacável (recorte nas laterais) com
// a inicial da Fran. O "F" é deliberado: a direção do site recusa a linguagem
// de agregador de desconto (um "%" seria isso), porque o que se vende aqui é a
// curadoria de uma pessoa — ver .impeccable/surfaces/site.md.
// Vermelho #D91E36 é o vermelho do site registrado no histórico desse mesmo
// arquivo (v1); branco sobre ele dá 5.01:1.
// É um ícone só, do site: as 14 páginas vestem a marca parceira, mas a aba
// identifica "Cupons da Fran".
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(import.meta.dirname, '..');
const RED = '#D91E36';

// `inset` afasta o cupom da borda (ícone de home screen do iOS, que o sistema
// arredonda por fora). `notch` desenha o recorte lateral do cupom — desligado
// em 16px, onde ele come a letra e só vira ruído; a leitura lá é a cor + o F.
const art = ({ inset = 0, notch = true, letter = 44 } = {}) => {
  const s = 64 - inset * 2;
  const cut = notch
    ? `<circle cx="${inset}" cy="32" r="6.5" fill="#000"/>
       <circle cx="${64 - inset}" cy="32" r="6.5" fill="#000"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs><mask id="notch">
    <rect x="${inset}" y="${inset}" width="${s}" height="${s}" rx="${inset ? 6 : 9}" fill="#fff"/>
    ${cut}
  </mask></defs>
  <rect x="${inset}" y="${inset}" width="${s}" height="${s}" fill="${RED}" mask="url(#notch)"/>
  <text x="32" y="${48 + (letter - 44) * 0.18}" text-anchor="middle" fill="#ffffff"
        font-family="Georgia, 'Times New Roman', serif" font-weight="700"
        font-size="${letter}">F</text>
</svg>`;
};

mkdirSync(resolve(ROOT, 'public'), { recursive: true });
writeFileSync(resolve(ROOT, 'public/favicon.svg'), art());

for (const [name, size, opts] of [
  ['favicon-32.png', 32, {}],
  ['favicon-16.png', 16, { notch: false, letter: 56 }],
  ['apple-touch-icon.png', 180, { inset: 6, letter: 38 }],
]) {
  await sharp(Buffer.from(art(opts)), { density: 1200 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(resolve(ROOT, `public/${name}`));
  console.log('ok', name);
}
// favicon.ico: crawlers e agregadores pedem /favicon.ico direto, sem ler as
// tags do <head>. O container ICO aceita PNG embutido, então é só o cabeçalho.
const ico = await sharp(Buffer.from(art()), { density: 1200 }).resize(32, 32).png({ compressionLevel: 9 }).toBuffer();
const dir = Buffer.alloc(22);
dir.writeUInt16LE(0, 0); dir.writeUInt16LE(1, 2); dir.writeUInt16LE(1, 4); // reservado, tipo=ícone, 1 imagem
dir.writeUInt8(32, 6); dir.writeUInt8(32, 7); // largura, altura
dir.writeUInt16LE(1, 10); dir.writeUInt16LE(32, 12); // planos, bits por pixel
dir.writeUInt32LE(ico.length, 14); dir.writeUInt32LE(22, 18); // tamanho, offset
writeFileSync(resolve(ROOT, 'public/favicon.ico'), Buffer.concat([dir, ico]));
console.log('ok favicon.ico');
console.log('ok favicon.svg');
