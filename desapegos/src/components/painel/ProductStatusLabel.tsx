import type { ProductStatus } from '@/lib/types';

const TIME = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

/** Reserva que ainda vale. A vencida conta como disponível, igual à vitrine. */
export function isReservedNow(status: ProductStatus, reservedUntil: Date | null, now = new Date()): boolean {
  return status === 'reserved' && reservedUntil !== null && reservedUntil.getTime() > now.getTime();
}

/** Horário de Brasília, para "reservada até 14:32". */
export const formatReservedUntil = (date: Date) => TIME.format(date);

const PILL = 'caps inline-flex h-6 items-center rounded-full px-2.5 whitespace-nowrap';

/** Situação da peça no painel, nas palavras da Fran. A mais comum (disponível) é a mais discreta. */
export function ProductStatusLabel({ status, reservedUntil = null }: { status: ProductStatus; reservedUntil?: Date | null }) {
  if (status === 'sold') return <span className={`${PILL} bg-ink text-paper`}>Vendida</span>;
  if (status === 'draft') return <span className={`${PILL} border border-dashed border-ink-soft text-ink-soft`}>Rascunho</span>;
  if (status === 'hidden') return <span className={`${PILL} bg-well text-ink-soft`}>Oculta</span>;
  if (isReservedNow(status, reservedUntil)) {
    return <span className={`${PILL} bg-mark text-ink`}>Reservada até {formatReservedUntil(reservedUntil!)}</span>;
  }
  return (
    <span className="caps inline-flex h-6 items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden="true" className="size-2 rounded-full bg-success" />
      Disponível
    </span>
  );
}
