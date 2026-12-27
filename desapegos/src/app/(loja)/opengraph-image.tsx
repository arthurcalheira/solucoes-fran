import { ImageResponse } from 'next/og';

export const alt = 'Desapegos da Fran: do meu closet para o seu';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const PAPER = '#FAF7F2';
const INK = '#302824';
const WINE = '#782D40';

/** Fraunces 600 do Google Fonts, só com os glifos usados (a imagem é gerada uma vez, no build). */
async function loadFraunces(text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (
      await fetch(
        `https://fonts.googleapis.com/css2?family=Fraunces:wght@600&text=${encodeURIComponent(text)}`,
        // Sem navegador moderno no User-Agent o Google devolve TTF, que o ImageResponse aceita.
        { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 6.1)' } },
      )
    ).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
    if (!url) return null;
    const res = await fetch(url);
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

export default async function Image() {
  const font = await loadFraunces('Desapegos da Fran Do meu closet para o seu');
  const family = font ? 'Fraunces' : 'serif';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '0 96px',
          background: PAPER,
          color: INK,
          fontFamily: family,
          fontWeight: 600,
        }}
      >
        <div style={{ display: 'flex', fontSize: 104, lineHeight: 1.04, whiteSpace: 'nowrap' }}>Desapegos da Fran</div>
        <div style={{ display: 'flex', width: 96, height: 6, background: WINE, margin: '44px 0' }} />
        <div style={{ display: 'flex', fontSize: 64, lineHeight: 1.12 }}>
          <span>Do meu closet&nbsp;</span>
          <span style={{ color: WINE }}>para o seu</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: font ? [{ name: 'Fraunces', data: font, style: 'normal', weight: 600 }] : undefined,
    },
  );
}
