import type { Metadata } from 'next';
import { OrderList, ORDER_FILTERS } from '@/components/painel/OrderList';
import { ORDER_STATUS_LABEL } from '@/components/painel/OrderStatusLabel';
import { requireAdmin } from '@/lib/auth/admin';
import { listAdminOrders, type OrderFilter } from '@/lib/db/admin-orders-sql';
import { db } from '@/lib/db/client';
import { expireStaleOrders } from '@/lib/db/orders-sql';

export const metadata: Metadata = { title: 'Pedidos — Painel' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Só os filtros conhecidos passam: os botões da lista e as situações de pedido. O resto cai em "Em aberto". */
const FILTERS = new Set<string>([...ORDER_FILTERS.map(([value]) => value), ...Object.keys(ORDER_STATUS_LABEL)]);

export default async function PedidosPage({ searchParams }: Props) {
  await requireAdmin();
  const requested = first((await searchParams).filtro);
  const filter = (requested && FILTERS.has(requested) ? requested : 'ativos') as OrderFilter;

  const sql = db();
  // Reserva vencida só vira "não pago" quando alguém toca no pedido: acerta antes de listar.
  await expireStaleOrders(sql);
  const rows = await listAdminOrders(sql, filter);
  return <OrderList rows={rows} filter={filter} />;
}
