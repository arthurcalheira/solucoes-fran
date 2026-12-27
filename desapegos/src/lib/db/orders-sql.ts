import { json, type Sql } from './client';
import type { CustomerInput, OrderStatus, ShippingChoice } from '@/lib/types';

export type PlaceOrderResult =
  | { ok: true; orderId: string; code: string; subtotalCents: number; totalCents: number; expiresAt: Date }
  | { ok: false; taken: string[] }
  | { ok: false; reason: 'too_many_pending' };

export async function placeOrder(
  sql: Sql,
  input: { productIds: string[]; customer: CustomerInput; shipping: ShippingChoice; reserveMinutes: number },
): Promise<PlaceOrderResult> {
  const shipping = {
    service: input.shipping.service,
    service_id: input.shipping.serviceId,
    cents: input.shipping.cents,
    days: input.shipping.days,
    packages: input.shipping.packages,
  };
  const [row] = await sql`
    select place_order(
      ${input.productIds}::uuid[], ${json(sql, input.customer)}::jsonb,
      ${json(sql, shipping)}::jsonb, ${input.reserveMinutes}::integer
    ) as r`;
  const r = row.r;
  if (!r.ok) return r.reason === 'too_many_pending' ? { ok: false, reason: 'too_many_pending' } : { ok: false, taken: r.taken };
  return {
    ok: true,
    orderId: r.order_id,
    code: r.code,
    subtotalCents: r.subtotal_cents,
    totalCents: r.total_cents,
    expiresAt: new Date(r.expires_at),
  };
}

/** `extra`: o pedido já estava resolvido e este é outro pagamento aprovado dele (só na primeira vez que o pagamento aparece). */
export async function applyPayment(
  sql: Sql, orderId: string, paymentId: string, mpStatus: string,
): Promise<{ status: OrderStatus | null; changed: boolean; extra: boolean }> {
  const [row] = await sql`select apply_payment(${orderId}::uuid, ${paymentId}, ${mpStatus}) as r`;
  return { status: row.r.status, changed: row.r.changed, extra: row.r.extra === true };
}

/** Devolve o pagamento a mais para a fila quando o aviso à Fran falhou: a próxima notificação do mesmo pagamento avisa de novo. */
export async function releaseExtraPayment(sql: Sql, paymentId: string): Promise<void> {
  await sql`delete from extra_payments where payment_id = ${paymentId}`;
}

/** Reivindica os e-mails de pedido pago (compradora e Fran): só quem conseguir marcar envia. */
export async function claimConfirmationEmail(sql: Sql, orderId: string): Promise<boolean> {
  const r = await sql`
    update orders set confirmation_emailed_at = now()
    where id = ${orderId} and confirmation_emailed_at is null and status = 'paid' returning id`;
  return r.length === 1;
}

/** Devolve os e-mails de pedido pago para a fila quando o envio falhou: a próxima notificação do pagamento tenta de novo. */
export async function releaseConfirmationEmailClaim(sql: Sql, orderId: string): Promise<void> {
  await sql`update orders set confirmation_emailed_at = null where id = ${orderId}`;
}

export async function cancelOrder(sql: Sql, orderId: string): Promise<void> {
  await sql`select cancel_order(${orderId}::uuid)`;
}

export async function expireStaleOrders(sql: Sql): Promise<number> {
  const [row] = await sql`select expire_stale_orders() as n`;
  return row.n;
}

export async function markSoldOffline(sql: Sql, productId: string): Promise<boolean> {
  const [row] = await sql`select mark_sold_offline(${productId}::uuid) as ok`;
  return row.ok;
}

/** Guarda a preferência do Mercado Pago; o link (`initPoint`) deixa a compradora voltar ao pagamento pela página do pedido. */
export async function setPreference(sql: Sql, orderId: string, pref: { id: string; initPoint: string }): Promise<void> {
  await sql`update orders set mp_preference_id = ${pref.id}, mp_init_point = ${pref.initPoint} where id = ${orderId}`;
}
