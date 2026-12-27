import type { Metadata, Viewport } from 'next';
import { Fraunces, Instrument_Sans } from 'next/font/google';
import './globals.css';

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-instrument-sans',
});

const fraunces = Fraunces({
  subsets: ['latin'],
  display: 'swap',
  axes: ['opsz'],
  variable: '--font-fraunces',
});

// Acesso literal: o Next só embute NEXT_PUBLIC_* escritos assim.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');

export const metadata: Metadata = {
  // Base para as URLs de prévia (opengraph-image) saírem absolutas em todas as rotas.
  metadataBase: SITE_URL ? new URL(SITE_URL) : undefined,
  title: 'Desapegos da Fran',
};

export const viewport: Viewport = { themeColor: '#FAF7F2' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${instrumentSans.variable} ${fraunces.variable}`}>
      <body>{children}</body>
    </html>
  );
}
