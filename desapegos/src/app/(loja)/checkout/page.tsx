import type { Metadata } from 'next';
import { CheckoutForm } from '@/components/loja/CheckoutForm';

export const metadata: Metadata = {
  title: 'Finalizar compra — Desapegos da Fran',
  robots: { index: false },
};

export default function CheckoutPage() {
  return <CheckoutForm />;
}
