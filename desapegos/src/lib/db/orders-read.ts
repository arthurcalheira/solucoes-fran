import type { Sql } from './client';
import type { OrderStatus, ShippingService } from '@/lib/types';

export type OrderSummary = {
  id: string;
  code: string;
  status: OrderStatus;
  customerName: string;
  customerEmail: string;
  items: { title: string; priceCents: number }[];
  shippingService: ShippingService;
  shippingCents: number;
  subtotalCents: number;
  totalCents: number;
  trackingCode: string | null;
};

export async function getOrderSummary(sql: Sql, orderId: string): Promise<OrderSummary | null> {
  const [o] = await sql`
    select id, code, status, customer_name, customer_email, shipping_service, shipping_cents,
           subtotal_cents, total_cents, tracking_code
    from orders where id = ${orderId}`;
  if (!o) return null;
  const items = await sql`select title, price_cents from order_items where order_id = ${orderId} order by title`;
  return {
    id: o.id, code: o.code, status: o.status, customerName: o.customer_name, customerEmail: o.customer_email,
    items: items.map((i) => ({ title: i.title, priceCents: i.price_cents })),
    shippingService: o.shipping_service, shippingCents: o.shipping_cents,
    subtotalCents: o.subtotal_cents, totalCents: o.total_cents, trackingCode: o.tracking_code,
  };
}

export const ORDER_CODE_RE = /^DF-[2-9A-HJ-NP-Z]{6}$/;

export type PublicOrder = {
  code: string;
  status: OrderStatus;
  createdAt: Date;
  items: { title: string; priceCents: number; coverPath: string | null }[];
  shippingLabel: 'PAC' | 'SEDEX';
  shippingCents: number;
  subtotalCents: number;
  totalCents: number;
  trackingCode: string | null;
  /** Link do Mercado Pago para retomar o pagamento; só enquanto o pedido aguarda pagamento dentro do prazo. */
  paymentUrl: string | null;
};

export async function getPublicOrderByCode(sql: Sql, code: string): Promise<PublicOrder | null> {
  if (!ORDER_CODE_RE.test(code)) return null;
  const [o] = await sql`
    select id, code, created_at, shipping_service, shipping_cents, subtotal_cents, total_cents, tracking_code, mp_init_point,
           case when status = 'pending_payment' and expires_at < now() then 'expired' else status::text end as status
    from orders where code = ${code}`;
  if (!o) return null;
  const items = await sql`
    select oi.title, oi.price_cents,
           (select ph.storage_path from product_photos ph where ph.product_id = oi.product_id order by ph.position limit 1) as cover_path
    from order_items oi where oi.order_id = ${o.id} order by oi.title`;
  return {
    code: o.code,
    status: o.status,
    createdAt: o.created_at,
    items: items.map((i) => ({ title: i.title, priceCents: i.price_cents, coverPath: i.cover_path })),
    shippingLabel: o.shipping_service === 'sedex' ? 'SEDEX' : 'PAC',
    shippingCents: o.shipping_cents,
    subtotalCents: o.subtotal_cents,
    totalCents: o.total_cents,
    trackingCode: o.tracking_code,
    paymentUrl: o.status === 'pending_payment' ? (o.mp_init_point ?? null) : null,
  };
}
