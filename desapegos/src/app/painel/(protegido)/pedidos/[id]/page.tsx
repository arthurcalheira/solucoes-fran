import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { OrderDetail } from '@/components/painel/OrderDetail';
import { requireAdmin } from '@/lib/auth/admin';
import { getAdminOrder } from '@/lib/db/admin-orders-sql';
import { db } from '@/lib/db/client';
import { expireStaleOrders } from '@/lib/db/orders-sql';
import { isUuid } from '@/lib/products/form';

export const metadata: Metadata = { title: 'Pedido — Painel' };

// As Server Actions deste pedido rodam nesta rota: gerar a etiqueta faz várias chamadas ao Melhor Envio em sequência.
export const maxDuration = 60;

type Props = { params: Promise<{ id: string }> };

export default async function PedidoDoPainelPage({ params }: Props) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const sql = db();
  let order = await getAdminOrder(sql, id);
  if (!order) notFound();
  // Reserva vencida continua "aguardando pagamento" no banco até alguém tocar: acerta antes de mostrar.
  if (order.status === 'pending_payment' && order.expiresAt.getTime() < Date.now()) {
    await expireStaleOrders(sql);
    order = (await getAdminOrder(sql, id)) ?? order;
  }

  return <OrderDetail order={order} />;
}
