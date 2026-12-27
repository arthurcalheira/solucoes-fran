import type { OrderStatus } from '@/lib/types';

const PILL = 'caps inline-flex h-6 items-center rounded-full px-2.5 whitespace-nowrap';

/** Situação do pedido nas palavras da Fran. */
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: 'Aguardando pagamento',
  paid: 'Pago',
  conflict: 'Conflito',
  label_generated: 'Etiqueta gerada',
  posted: 'Postado',
  delivered: 'Entregue',
  expired: 'Não pago',
  cancelled: 'Cancelado',
  refunded: 'Estornado',
};

/**
 * Mesmas cinco formas do selo das peças: marca-texto para o que espera a Fran (pago, etiqueta gerada),
 * vermelho só para o conflito, ponto verde para o que está andando sozinho e tinta cheia para o que terminou.
 */
export function OrderStatusLabel({ status }: { status: OrderStatus }) {
  const label = ORDER_STATUS_LABEL[status];
  if (status === 'conflict') return <span className={`${PILL} bg-accent text-accent-ink`}>{label}</span>;
  if (status === 'paid' || status === 'label_generated') return <span className={`${PILL} bg-mark text-ink`}>{label}</span>;
  if (status === 'delivered') return <span className={`${PILL} bg-ink text-paper`}>{label}</span>;
  if (status === 'pending_payment') return <span className={`${PILL} border border-dashed border-ink-soft text-ink-soft`}>{label}</span>;
  if (status === 'posted') {
    return (
      <span className="caps inline-flex h-6 items-center gap-1.5 whitespace-nowrap">
        <span aria-hidden="true" className="size-2 rounded-full bg-success" />
        {label}
      </span>
    );
  }
  return <span className={`${PILL} bg-well text-ink-soft`}>{label}</span>;
}
