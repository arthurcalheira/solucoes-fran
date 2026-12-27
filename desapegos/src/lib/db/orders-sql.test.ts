import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer, insertProduct, shipping } from '../../../tests/helpers/factories';
import { applyPayment, cancelOrder, expireStaleOrders, markSoldOffline, placeOrder } from './orders-sql';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

const place = (ids: string[]) =>
  placeOrder(t.sql, { productIds: ids, customer, shipping, reserveMinutes: 30 });

async function productStatus(id: string) {
  const [p] = await t.sql`select status, reserved_order_id from products where id = ${id}`;
  return p;
}

async function expireReservations() {
  await t.sql`update products set reserved_until = now() - interval '1 minute' where status = 'reserved'`;
  await t.sql`update orders set expires_at = now() - interval '1 minute' where status = 'pending_payment'`;
}

describe('placeOrder', () => {
  // Estes testes exercitam a regra de reserva de forma sequencial (o PGlite atende uma conexão só).
  // A disputa concorrente de verdade depende dos locks `for update` em place_order e é verificada
  // contra um Postgres real (Supabase) na Task 15.
  it('reserva as peças e calcula totais com preço do banco', async () => {
    const a = await insertProduct(t.sql, { price_cents: 10000 });
    const b = await insertProduct(t.sql, { price_cents: 5000 });
    const r = await place([a.id, b.id]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.subtotalCents).toBe(15000);
    expect(r.totalCents).toBe(15000 + shipping.cents);
    expect(r.code).toMatch(/^DF-[2-9A-HJ-NP-Z]{6}$/);
    expect(await productStatus(a.id)).toMatchObject({ status: 'reserved', reserved_order_id: r.orderId });
  });

  it('recusa peça já reservada por outro pedido', async () => {
    const a = await insertProduct(t.sql);
    const b = await insertProduct(t.sql);
    await place([a.id]);
    const r = await place([a.id, b.id]);
    expect(r).toEqual({ ok: false, taken: [a.id] });
    expect((await productStatus(b.id)).status).toBe('available');
  });

  it('libera peça com reserva vencida para outra compradora', async () => {
    const a = await insertProduct(t.sql);
    await place([a.id]);
    await expireReservations();
    expect((await place([a.id])).ok).toBe(true);
  });

  it('trata id repetido como uma peça e id inexistente como indisponível', async () => {
    const a = await insertProduct(t.sql, { price_cents: 10000 });
    const r1 = await place([a.id, a.id]);
    expect(r1.ok && r1.subtotalCents).toBe(10000);
    const ghost = randomUUID();
    const b = await insertProduct(t.sql);
    expect(await place([b.id, ghost])).toEqual({ ok: false, taken: [ghost] });
  });

  it('recusa rascunho, oculta e vendida', async () => {
    const d = await insertProduct(t.sql, { status: 'draft' });
    const h = await insertProduct(t.sql, { status: 'hidden' });
    const s = await insertProduct(t.sql, { status: 'sold', sold_at: new Date() });
    const r = await place([d.id, h.id, s.id]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(new Set('taken' in r ? r.taken : [])).toEqual(new Set([d.id, h.id, s.id]));
  });
});

describe('placeOrder — limite de pedidos aguardando pagamento', () => {
  const OTHER_CPF = '11144477735';
  const placeFor = (who: typeof customer, ids: string[]) =>
    placeOrder(t.sql, { productIds: ids, customer: who, shipping, reserveMinutes: 30 });
  const fresh = async () => (await insertProduct(t.sql)).id;

  it('o terceiro pedido aguardando pagamento do mesmo e-mail é recusado, sem reservar nada', async () => {
    expect((await place([await fresh()])).ok).toBe(true);
    expect((await place([await fresh()])).ok).toBe(true);
    const third = await fresh();
    expect(await place([third])).toEqual({ ok: false, reason: 'too_many_pending' });
    expect((await productStatus(third)).status).toBe('available');
    expect(await t.sql`select 1 from orders`).toHaveLength(2);
  });

  it('vale para o mesmo CPF com outro e-mail e para o mesmo e-mail com outro CPF', async () => {
    await place([await fresh()]);
    await place([await fresh()]);
    expect(await placeFor({ ...customer, email: 'outra@example.com' }, [await fresh()])).toEqual({ ok: false, reason: 'too_many_pending' });
    expect(await placeFor({ ...customer, cpf: OTHER_CPF }, [await fresh()])).toEqual({ ok: false, reason: 'too_many_pending' });
  });

  it('outro e-mail e outro CPF não são afetados', async () => {
    await place([await fresh()]);
    await place([await fresh()]);
    const ana = { ...customer, email: 'ana@example.com', cpf: OTHER_CPF };
    expect((await placeFor(ana, [await fresh()])).ok).toBe(true);
  });

  it('pedido pago, cancelado ou vencido não conta', async () => {
    const first = await place([await fresh()]);
    const second = await place([await fresh()]);
    if (!first.ok || !second.ok) throw new Error('setup');
    expect(await place([await fresh()])).toEqual({ ok: false, reason: 'too_many_pending' });

    await applyPayment(t.sql, first.orderId, 'pay-1', 'approved');
    await cancelOrder(t.sql, second.orderId);
    const third = await place([await fresh()]);
    const fourth = await place([await fresh()]);
    expect(third.ok && fourth.ok).toBe(true);
    expect(await place([await fresh()])).toEqual({ ok: false, reason: 'too_many_pending' });

    await expireReservations();
    expect((await place([await fresh()])).ok).toBe(true);
  });
});

describe('applyPayment', () => {
  it('aprovado marca pedido pago e peças vendidas, uma única vez', async () => {
    const a = await insertProduct(t.sql);
    const r = await place([a.id]);
    if (!r.ok) throw new Error('setup');
    expect(await applyPayment(t.sql, r.orderId, 'pay-1', 'approved')).toEqual({ status: 'paid', changed: true, extra: false });
    expect(await applyPayment(t.sql, r.orderId, 'pay-1', 'approved')).toEqual({ status: 'paid', changed: false, extra: false });
    expect((await productStatus(a.id)).status).toBe('sold');
  });

  it('status diferente de approved não muda nada', async () => {
    const a = await insertProduct(t.sql);
    const r = await place([a.id]);
    if (!r.ok) throw new Error('setup');
    expect(await applyPayment(t.sql, r.orderId, 'pay-1', 'rejected')).toEqual({ status: 'pending_payment', changed: false, extra: false });
    expect((await productStatus(a.id)).status).toBe('reserved');
  });

  it('pago depois de vencer, com peça ainda livre, vira pago', async () => {
    const a = await insertProduct(t.sql);
    const r = await place([a.id]);
    if (!r.ok) throw new Error('setup');
    await expireReservations();
    await expireStaleOrders(t.sql);
    expect(await applyPayment(t.sql, r.orderId, 'pay-1', 'approved')).toEqual({ status: 'paid', changed: true, extra: false });
  });

  it('pago depois de a peça ir para outra pessoa vira conflito e solta as demais', async () => {
    const a = await insertProduct(t.sql);
    const b = await insertProduct(t.sql);
    const first = await place([a.id, b.id]);
    if (!first.ok) throw new Error('setup');
    await expireReservations();
    const second = await place([a.id]);
    if (!second.ok) throw new Error('setup');
    await applyPayment(t.sql, second.orderId, 'pay-2', 'approved');

    expect(await applyPayment(t.sql, first.orderId, 'pay-1', 'approved')).toEqual({ status: 'conflict', changed: true, extra: false });
    expect((await productStatus(a.id)).status).toBe('sold');
    expect((await productStatus(b.id)).status).toBe('available');
    expect(await applyPayment(t.sql, first.orderId, 'pay-1', 'approved')).toEqual({ status: 'conflict', changed: false, extra: false });
  });

  it('status nulo não paga o pedido', async () => {
    const a = await insertProduct(t.sql);
    const r = await place([a.id]);
    if (!r.ok) throw new Error('setup');
    const [row] = await t.sql`select apply_payment(${r.orderId}::uuid, 'pay-1', null) as r`;
    expect(row.r).toEqual({ status: 'pending_payment', changed: false });
    expect((await productStatus(a.id)).status).toBe('reserved');
  });

  it('pedido inexistente não quebra', async () => {
    expect(await applyPayment(t.sql, randomUUID(), 'pay-x', 'approved')).toEqual({ status: null, changed: false, extra: false });
  });
});

describe('applyPayment — segundo pagamento aprovado', () => {
  const extras = () => t.sql`select payment_id, order_id from extra_payments order by payment_id`;

  it('pedido já pago: outro pagamento aprovado é extra na primeira vez e silêncio nas seguintes', async () => {
    const a = await insertProduct(t.sql);
    const r = await place([a.id]);
    if (!r.ok) throw new Error('setup');
    await applyPayment(t.sql, r.orderId, 'pay-1', 'approved');
    expect(await applyPayment(t.sql, r.orderId, 'pay-2', 'approved')).toEqual({ status: 'paid', changed: false, extra: true });
    expect(await applyPayment(t.sql, r.orderId, 'pay-2', 'approved')).toEqual({ status: 'paid', changed: false, extra: false });
    expect(await applyPayment(t.sql, r.orderId, 'pay-1', 'approved')).toEqual({ status: 'paid', changed: false, extra: false });
    expect(await extras()).toEqual([{ payment_id: 'pay-2', order_id: r.orderId }]);
    expect((await productStatus(a.id)).status).toBe('sold');
  });

  it('o pagamento que pagou o pedido nunca vira extra, nem em pedido que já andou', async () => {
    const r = await place([(await insertProduct(t.sql)).id]);
    if (!r.ok) throw new Error('setup');
    await applyPayment(t.sql, r.orderId, 'pay-1', 'approved');
    await t.sql`update orders set status = 'posted' where id = ${r.orderId}`;
    expect(await applyPayment(t.sql, r.orderId, 'pay-1', 'approved')).toEqual({ status: 'posted', changed: false, extra: false });
    expect(await applyPayment(t.sql, r.orderId, 'pay-2', 'approved')).toEqual({ status: 'posted', changed: false, extra: true });
    expect(await extras()).toHaveLength(1);
  });

  it('pedido em conflito também registra o pagamento a mais', async () => {
    const a = await insertProduct(t.sql);
    const first = await place([a.id]);
    if (!first.ok) throw new Error('setup');
    await expireReservations();
    const second = await place([a.id]);
    if (!second.ok) throw new Error('setup');
    await applyPayment(t.sql, second.orderId, 'pay-2', 'approved');
    await applyPayment(t.sql, first.orderId, 'pay-1', 'approved');
    expect(await applyPayment(t.sql, first.orderId, 'pay-3', 'approved')).toEqual({ status: 'conflict', changed: false, extra: true });
  });

  it('pedido aguardando pagamento ou vencido não é afetado, e pagamento não aprovado nunca é extra', async () => {
    const r = await place([(await insertProduct(t.sql)).id]);
    if (!r.ok) throw new Error('setup');
    expect(await applyPayment(t.sql, r.orderId, 'pay-0', 'rejected')).toEqual({ status: 'pending_payment', changed: false, extra: false });
    await applyPayment(t.sql, r.orderId, 'pay-1', 'approved');
    expect(await applyPayment(t.sql, r.orderId, 'pay-9', 'rejected')).toEqual({ status: 'paid', changed: false, extra: false });
    expect(await applyPayment(t.sql, r.orderId, 'pay-8', 'pending')).toEqual({ status: 'paid', changed: false, extra: false });
    expect(await extras()).toHaveLength(0);

    const late = await place([(await insertProduct(t.sql)).id]);
    if (!late.ok) throw new Error('setup');
    await expireReservations();
    await expireStaleOrders(t.sql);
    expect(await applyPayment(t.sql, late.orderId, 'pay-5', 'approved')).toEqual({ status: 'paid', changed: true, extra: false });
  });
});

describe('cancelOrder / expireStaleOrders / markSoldOffline', () => {
  it('cancelOrder solta a reserva', async () => {
    const a = await insertProduct(t.sql);
    const r = await place([a.id]);
    if (!r.ok) throw new Error('setup');
    await cancelOrder(t.sql, r.orderId);
    expect((await productStatus(a.id)).status).toBe('available');
    const [o] = await t.sql`select status from orders where id = ${r.orderId}`;
    expect(o.status).toBe('cancelled');
  });

  it('expireStaleOrders expira pedidos vencidos e solta peças', async () => {
    const a = await insertProduct(t.sql);
    await place([a.id]);
    expect(await expireStaleOrders(t.sql)).toBe(0);
    await expireReservations();
    expect(await expireStaleOrders(t.sql)).toBe(1);
    expect((await productStatus(a.id)).status).toBe('available');
  });

  it('markSoldOffline vende disponível mas não mexe em reserva ativa', async () => {
    const a = await insertProduct(t.sql);
    const b = await insertProduct(t.sql);
    await place([b.id]);
    expect(await markSoldOffline(t.sql, a.id)).toBe(true);
    expect(await markSoldOffline(t.sql, b.id)).toBe(false);
  });
});

describe('storefront_products', () => {
  it('mostra disponíveis, reservadas e vendidas há até 7 dias; esconde rascunho e vendida antiga', async () => {
    const avail = await insertProduct(t.sql);
    const reservedExpired = await insertProduct(t.sql, {
      status: 'reserved', reserved_until: new Date(Date.now() - 60_000),
    });
    const soldRecent = await insertProduct(t.sql, { status: 'sold', sold_at: new Date() });
    await insertProduct(t.sql, { status: 'sold', sold_at: new Date(Date.now() - 8 * 86_400_000) });
    await insertProduct(t.sql, { status: 'draft', published_at: null });
    const rows = await t.sql`select id, display_status from storefront_products`;
    const byId = Object.fromEntries(rows.map((r) => [r.id, r.display_status]));
    expect(byId).toEqual({
      [avail.id]: 'available',
      [reservedExpired.id]: 'available',
      [soldRecent.id]: 'sold',
    });
  });
});
