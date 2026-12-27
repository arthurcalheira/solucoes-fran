import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer, insertProduct, shipping } from '../../../tests/helpers/factories';
import { applyPayment, placeOrder, setPreference } from './orders-sql';
import { getOrderSummary, getPublicOrderByCode } from './orders-read';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

async function newOrder() {
  const p = await insertProduct(t.sql, { title: 'Saia plissada', price_cents: 8000 });
  await t.sql`insert into product_photos (product_id, storage_path, position) values (${p.id}, 'products/x/a.webp', 0)`;
  const r = await placeOrder(t.sql, { productIds: [p.id], customer, shipping, reserveMinutes: 30 });
  if (!r.ok) throw new Error('setup');
  return r;
}

describe('orders-read', () => {
  it('resumo traz itens e dados de contato', async () => {
    const r = await newOrder();
    const s = await getOrderSummary(t.sql, r.orderId);
    expect(s).toMatchObject({
      code: r.code, status: 'pending_payment', customerEmail: customer.email,
      items: [{ title: 'Saia plissada', priceCents: 8000 }], shippingService: 'pac', totalCents: 8000 + shipping.cents,
    });
  });

  it('pedido público não expõe CPF nem endereço e mostra expirado quando venceu', async () => {
    const r = await newOrder();
    const pub = await getPublicOrderByCode(t.sql, r.code);
    expect(pub).toMatchObject({ code: r.code, status: 'pending_payment', shippingLabel: 'PAC' });
    expect(pub!.items[0]).toEqual({ title: 'Saia plissada', priceCents: 8000, coverPath: 'products/x/a.webp' });
    expect(JSON.stringify(pub)).not.toContain(customer.cpf);
    expect(JSON.stringify(pub)).not.toContain('Paulista');

    await t.sql`update orders set expires_at = now() - interval '1 minute'`;
    expect((await getPublicOrderByCode(t.sql, r.code))!.status).toBe('expired');
  });

  it('link de pagamento só aparece enquanto o pedido aguarda pagamento dentro do prazo', async () => {
    const r = await newOrder();
    expect((await getPublicOrderByCode(t.sql, r.code))!.paymentUrl).toBeNull(); // preferência ainda não gravada

    await setPreference(t.sql, r.orderId, { id: 'pref-1', initPoint: 'https://mp/pay/pref-1' });
    expect((await getPublicOrderByCode(t.sql, r.code))!.paymentUrl).toBe('https://mp/pay/pref-1');

    await t.sql`update orders set expires_at = now() - interval '1 minute'`;
    expect(await getPublicOrderByCode(t.sql, r.code)).toMatchObject({ status: 'expired', paymentUrl: null });
  });

  it('pedido pago não devolve link de pagamento', async () => {
    const r = await newOrder();
    await setPreference(t.sql, r.orderId, { id: 'pref-1', initPoint: 'https://mp/pay/pref-1' });
    await applyPayment(t.sql, r.orderId, 'pay-1', 'approved');
    expect(await getPublicOrderByCode(t.sql, r.code)).toMatchObject({ status: 'paid', paymentUrl: null });
  });

  it('código malformado ou inexistente retorna null', async () => {
    expect(await getPublicOrderByCode(t.sql, "DF-'; drop")).toBeNull();
    expect(await getPublicOrderByCode(t.sql, 'DF-ZZZZZZ')).toBeNull();
  });
});
