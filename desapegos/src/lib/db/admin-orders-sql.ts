import type { Sql } from './client';
import type { Address, MePackage, OrderStatus, ShippingService } from '@/lib/types';

export type AdminOrder = {
  id: string; code: string; status: OrderStatus;
  customerName: string; customerEmail: string; customerCpf: string; customerPhone: string;
  address: Address; shippingService: ShippingService; shippingServiceId: number; shippingCents: number;
  shippingDays: number | null; packages: MePackage[]; subtotalCents: number; totalCents: number;
  expiresAt: Date; mpPaymentId: string | null; meShipmentId: string | null; trackingCode: string | null;
  labelUrl: string | null; createdAt: Date; paidAt: Date | null;
  items: { productId: string; title: string; priceCents: number; coverPath: string | null }[];
};

export type OrderFilter = 'ativos' | 'todos' | OrderStatus;

function toOrder(o: Record<string, any>): Omit<AdminOrder, 'items'> {
  return {
    id: o.id, code: o.code, status: o.status, customerName: o.customer_name, customerEmail: o.customer_email,
    customerCpf: o.customer_cpf, customerPhone: o.customer_phone, address: o.address,
    shippingService: o.shipping_service, shippingServiceId: o.shipping_service_id, shippingCents: o.shipping_cents,
    shippingDays: o.shipping_days, packages: o.packages, subtotalCents: o.subtotal_cents, totalCents: o.total_cents,
    expiresAt: o.expires_at, mpPaymentId: o.mp_payment_id, meShipmentId: o.me_shipment_id,
    trackingCode: o.tracking_code, labelUrl: o.label_url, createdAt: o.created_at, paidAt: o.paid_at,
  };
}

export async function listAdminOrders(sql: Sql, filter: OrderFilter) {
  const where =
    filter === 'todos' ? sql`true` :
    filter === 'ativos' ? sql`o.status in ('paid', 'conflict', 'label_generated', 'posted')` :
    sql`o.status = ${filter}::order_status`;
  const rows = await sql`
    select o.*, (select count(*)::int from order_items oi where oi.order_id = o.id) as item_count
    from orders o where ${where}
    order by (o.status = 'conflict') desc, o.created_at desc limit 200`;
  return rows.map((r) => {
    const { address: _a, packages: _p, ...rest } = toOrder(r);
    return { ...rest, itemCount: r.item_count as number };
  });
}

export async function getAdminOrder(sql: Sql, id: string): Promise<AdminOrder | null> {
  const [o] = await sql`select * from orders where id = ${id}`;
  if (!o) return null;
  const items = await sql`
    select oi.product_id, oi.title, oi.price_cents,
           (select ph.storage_path from product_photos ph where ph.product_id = oi.product_id order by ph.position limit 1) as cover_path
    from order_items oi where oi.order_id = ${id} order by oi.title`;
  return {
    ...toOrder(o),
    items: items.map((i) => ({ productId: i.product_id, title: i.title, priceCents: i.price_cents, coverPath: i.cover_path })),
  };
}

/**
 * Grava o envio do Melhor Envio só se o pedido ainda não tem um, e devolve o que ficou gravado.
 * Duas chamadas ao mesmo tempo recebem o mesmo id: quem chegou depois sabe que o seu envio sobrou.
 */
export async function setShipmentId(sql: Sql, orderId: string, meId: string): Promise<string> {
  const [r] = await sql`
    update orders set me_shipment_id = coalesce(me_shipment_id, ${meId})
    where id = ${orderId} returning me_shipment_id`;
  if (!r) throw new Error(`pedido ${orderId} não encontrado ao gravar o envio`);
  return r.me_shipment_id as string;
}

/** Trava curta da geração de etiqueta: só uma chamada compra por vez. Vence sozinha se o processo morrer no meio. */
export async function claimLabelLock(sql: Sql, orderId: string, seconds = 120): Promise<boolean> {
  const r = await sql`
    update orders set label_lock_until = now() + make_interval(secs => ${seconds})
    where id = ${orderId} and (label_lock_until is null or label_lock_until < now()) returning id`;
  return r.length === 1;
}

export async function releaseLabelLock(sql: Sql, orderId: string): Promise<void> {
  await sql`update orders set label_lock_until = null where id = ${orderId}`;
}

export async function setLabelInfo(sql: Sql, orderId: string, info: { trackingCode: string | null; labelUrl: string }) {
  const r = await sql`
    update orders set
      status = case when status in ('paid', 'label_generated') then 'label_generated'::order_status else status end,
      label_url = ${info.labelUrl},
      tracking_code = coalesce(${info.trackingCode}, tracking_code)
    where id = ${orderId} and status in ('paid', 'label_generated', 'posted', 'delivered') returning id`;
  return r.length === 1;
}

/**
 * Marca como postado à mão. Pedido de vários volumes não tem etiqueta gerada pelo painel (a Fran gera no site do Melhor Envio),
 * então para ele o passo vale a partir de `paid`.
 */
export async function markPosted(sql: Sql, orderId: string): Promise<boolean> {
  const r = await sql`
    update orders set status = 'posted', posted_at = now()
    where id = ${orderId}
      and (status = 'label_generated' or (status = 'paid' and jsonb_array_length(packages) <> 1))
    returning id`;
  return r.length === 1;
}

export async function markPostedByShipment(sql: Sql, meId: string, tracking: string | null, at: Date) {
  const [r] = await sql`
    update orders set status = 'posted', posted_at = ${at}, tracking_code = coalesce(${tracking}, tracking_code)
    where me_shipment_id = ${meId} and status in ('paid', 'label_generated') returning id`;
  return (r?.id as string | undefined) ?? null;
}

/** Grava o rastreio em qualquer situação do pedido e mantém o primeiro código recebido. */
export async function setTrackingByShipment(sql: Sql, meId: string, tracking: string) {
  const [r] = await sql`update orders set tracking_code = coalesce(tracking_code, ${tracking}) where me_shipment_id = ${meId} returning id`;
  return (r?.id as string | undefined) ?? null;
}

export async function markDeliveredByShipment(sql: Sql, meId: string, at: Date) {
  const [r] = await sql`
    update orders set status = 'delivered', delivered_at = ${at}
    where me_shipment_id = ${meId} and status in ('paid', 'label_generated', 'posted') returning id`;
  return (r?.id as string | undefined) ?? null;
}

export async function markRefunded(sql: Sql, orderId: string): Promise<boolean> {
  const r = await sql`update orders set status = 'refunded', refunded_at = now() where id = ${orderId} and status = 'conflict' returning id`;
  return r.length === 1;
}

export async function claimTrackingEmail(sql: Sql, orderId: string) {
  const [r] = await sql`
    update orders set tracking_emailed_at = now()
    where id = ${orderId} and tracking_emailed_at is null and tracking_code is not null
    returning code, customer_name, customer_email, tracking_code`;
  if (!r) return null;
  return { code: r.code as string, customerName: r.customer_name as string, customerEmail: r.customer_email as string, trackingCode: r.tracking_code as string };
}

/** Devolve o e-mail de rastreio para a fila quando o envio falhou: o próximo aviso do Melhor Envio tenta de novo. */
export async function releaseTrackingEmailClaim(sql: Sql, orderId: string): Promise<void> {
  await sql`update orders set tracking_emailed_at = null where id = ${orderId}`;
}
