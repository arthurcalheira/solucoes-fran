import Link from 'next/link';
import { buttonClasses } from '@/components/ui/Button';
import type { listAdminOrders, OrderFilter } from '@/lib/db/admin-orders-sql';
import { formatBRL } from '@/lib/money';
import { OrderStatusLabel } from './OrderStatusLabel';

export type AdminOrderRow = Awaited<ReturnType<typeof listAdminOrders>>[number];

/** Os filtros que viram botão. Qualquer outra situação continua valendo em `?filtro=<status>` e aparece em "Todos". */
export const ORDER_FILTERS: [OrderFilter, string][] = [
  ['ativos', 'Em aberto'],
  ['paid', 'Pagos'],
  ['label_generated', 'A postar'],
  ['posted', 'Postados'],
  ['delivered', 'Entregues'],
  ['todos', 'Todos'],
];

const EMPTY: Partial<Record<OrderFilter, { title: string; text: string }>> = {
  ativos: { title: 'Nenhum pedido em aberto', text: 'Quando uma compradora pagar, o pedido aparece aqui para você gerar a etiqueta.' },
  paid: { title: 'Nenhum pedido esperando etiqueta', text: 'Os pedidos pagos ficam aqui até você gerar a etiqueta dos Correios.' },
  label_generated: { title: 'Nenhum pedido para postar', text: 'Depois de gerar a etiqueta, o pedido fica aqui até ser postado nos Correios.' },
  posted: { title: 'Nenhum pedido a caminho', text: 'Os pedidos postados ficam aqui até os Correios entregarem.' },
  delivered: { title: 'Nenhum pedido entregue ainda', text: 'Os pedidos que já chegaram na compradora ficam guardados aqui.' },
  todos: { title: 'Nenhum pedido ainda', text: 'Os pedidos feitos no site aparecem aqui, pagos ou não.' },
};

const OTHER_EMPTY = { title: 'Nenhum pedido nesta situação', text: 'Veja os outros pedidos nos filtros acima.' };

const WHEN = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo',
});

function listHref(filter: OrderFilter): string {
  return filter === 'ativos' ? '/painel/pedidos' : `/painel/pedidos?filtro=${filter}`;
}

function Row({ row }: { row: AdminOrderRow }) {
  const status = <OrderStatusLabel status={row.status} />;
  return (
    <li className="border-b border-line">
      <Link
        href={`/painel/pedidos/${row.id}`}
        prefetch={false}
        className="-mx-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl px-2 py-3 transition-colors duration-150 ease-out hover:bg-well sm:grid-cols-[minmax(0,1fr)_13rem_8rem]"
      >
        <div className="min-w-0">
          <p className="truncate font-display text-lg leading-[1.15]">{row.customerName}</p>
          <p className="caps mt-1 truncate text-ink-soft">
            {row.code} · {row.itemCount === 1 ? '1 peça' : `${row.itemCount} peças`}
          </p>
          <p className="mt-1.5 sm:hidden">{status}</p>
        </div>
        <p className="hidden sm:block">{status}</p>
        <p className="text-right">
          <span className="block font-semibold tabular-nums">{formatBRL(row.totalCents)}</span>
          <span className="block text-xs whitespace-nowrap text-ink-soft tabular-nums">{WHEN.format(row.createdAt)}</span>
        </p>
      </Link>
    </li>
  );
}

/** Lista de pedidos do painel: filtro por situação e uma linha por pedido, conflitos primeiro. */
export function OrderList({ rows, filter }: { rows: AdminOrderRow[]; filter: OrderFilter }) {
  const conflicts = rows.filter((row) => row.status === 'conflict').length;
  const empty = EMPTY[filter] ?? OTHER_EMPTY;

  return (
    <div>
      <h1 className="display text-title">Pedidos</h1>

      <nav aria-label="Filtrar por situação" className="mt-4">
        <ul role="list" className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
          {ORDER_FILTERS.map(([value, label]) => (
            <li key={value} className="flex">
              <Link
                href={listHref(value)}
                aria-current={value === filter ? 'page' : undefined}
                className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border-[1.5px] border-ink px-3 text-sm font-semibold whitespace-nowrap transition-colors duration-150 ease-out hover:bg-well aria-[current]:bg-ink aria-[current]:text-paper sm:px-4"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {rows.length > 0 ? (
        <>
          {conflicts > 0 && (
            <p className="mt-4 flex max-w-[40rem] gap-2.5 rounded-card bg-well px-4 py-3 text-[0.95rem] leading-snug">
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0 text-accent">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7.5v5.5M12 16.4v.1" />
              </svg>
              <span>
                <span className="font-semibold">
                  {conflicts === 1 ? '1 pedido em conflito precisa de você.' : `${conflicts} pedidos em conflito precisam de você.`}
                </span>{' '}
                O pagamento chegou depois que a reserva venceu. Abra o pedido para resolver.
              </span>
            </p>
          )}

          <p className="mt-4 py-1 text-sm font-semibold">{rows.length === 1 ? '1 pedido' : `${rows.length} pedidos`}</p>

          <ul role="list" className="mt-1 border-t border-line">
            {rows.map((row) => (
              <Row key={row.id} row={row} />
            ))}
          </ul>
          {rows.length >= 200 && <p className="mt-4 text-sm text-ink-soft">Aqui aparecem os 200 pedidos mais recentes.</p>}
        </>
      ) : (
        <div className="mt-10 max-w-[34rem] sm:mt-14">
          <h2 className="display text-heading">{empty.title}</h2>
          <p className="mt-2 text-ink-soft">{empty.text}</p>
          {filter !== 'todos' && (
            <p className="mt-6">
              <Link href={listHref('todos')} className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
                Ver todos os pedidos
              </Link>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
