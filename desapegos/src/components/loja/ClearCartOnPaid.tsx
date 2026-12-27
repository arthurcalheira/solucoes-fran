'use client';

import { useEffect } from 'react';
import { clearPendingCheckoutFor } from '@/lib/cart/pending-checkout';
import { clearCart } from '@/lib/cart/storage';
import type { OrderStatus } from '@/lib/types';

const DONE_KEY = 'desapegos:pedidos-pagos';

/** Pedido que virou compra: a sacola deste navegador foi paga. */
const PAID: ReadonlySet<OrderStatus> = new Set(['paid', 'label_generated', 'posted', 'delivered']);

/**
 * Pedido que deixou de aguardar pagamento: esquece o pagamento em andamento dele. Se foi pago, a sacola deste
 * navegador já virou compra e é esvaziada, uma vez por pedido.
 * Sem a marca por pedido, reabrir o link de acompanhamento dias depois apagaria uma sacola nova.
 * Aguardando pagamento: não mexe em nada, ela ainda pode pagar.
 */
export function ClearCartOnPaid({ code, status }: { code: string; status: OrderStatus }) {
  useEffect(() => {
    if (status === 'pending_payment') return;
    clearPendingCheckoutFor(code);
    if (!PAID.has(status)) return;

    let done: string[] = [];
    try {
      const parsed = JSON.parse(window.localStorage.getItem(DONE_KEY) ?? '[]');
      if (Array.isArray(parsed)) done = parsed.filter((x): x is string => typeof x === 'string');
    } catch {
      // armazenamento bloqueado ou corrompido: segue como se fosse a primeira vez
    }
    if (done.includes(code)) return;
    clearCart();
    try {
      window.localStorage.setItem(DONE_KEY, JSON.stringify([...done, code].slice(-20)));
    } catch {
      // sem armazenamento a sacola só existe em memória; nada a lembrar
    }
  }, [code, status]);

  return null;
}
