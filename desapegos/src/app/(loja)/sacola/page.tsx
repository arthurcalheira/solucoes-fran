import type { Metadata } from 'next';
import { CartView } from '@/components/loja/CartView';

export const metadata: Metadata = {
  title: 'Sacola — Desapegos da Fran',
  robots: { index: false },
};

// A sacola mora no navegador (localStorage): a página é só a casca; o CartView lê e confere as peças.
export default function SacolaPage() {
  return <CartView />;
}
