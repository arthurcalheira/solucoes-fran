import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer, insertProduct } from '../../../tests/helpers/factories';
import { updateOrigin } from '@/lib/db/settings-sql';
import type { QuoteOption } from '@/lib/shipping/melhor-envio';
import { ExternalServiceError } from '@/lib/errors';
import { OriginNotConfiguredError, isInvalidCepError, quoteForCart, startCheckout, validateCart, type CheckoutDeps } from './service';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => {
  await t.reset();
  await updateOrigin(t.sql, { name: 'Fran', cpf: '52998224725', phone: '11999999999', email: 'fran@example.com', address: { ...customer.address, cep: '01001000' } });
});

const PAC: QuoteOption = {
  serviceId: 1, service: 'pac', label: 'PAC', priceCents: 2350, days: 6,
  packages: [{ weightKg: 0.4, heightCm: 10, widthCm: 20, lengthCm: 30 }],
};

function deps(overrides: Partial<CheckoutDeps> = {}): CheckoutDeps {
  return {
    sql: t.sql,
    quote: vi.fn(async () => [PAC]),
    createPreference: vi.fn(async () => ({ id: 'pref-1', initPoint: 'https://mp/pay/pref-1' })),
    siteUrl: 'https://site',
    reserveMinutes: 30,
    ...overrides,
  };
}

const input = (productIds: string[], serviceId: 1 | 2 = 1) => ({
  productIds,
  customer: { name: customer.name, email: customer.email, cpf: customer.cpf, phone: customer.phone },
  address: customer.address,
  serviceId,
});

async function statusOf(id: string) {
  const [p] = await t.sql`select status from products where id = ${id}`;
  return p.status;
}

describe('validateCart', () => {
  it('separa disponíveis de vendidas, reservadas, ocultas e inexistentes', async () => {
    const ok = await insertProduct(t.sql);
    const sold = await insertProduct(t.sql, { status: 'sold', sold_at: new Date() });
    const hidden = await insertProduct(t.sql, { status: 'hidden' });
    const reserved = await insertProduct(t.sql, { status: 'reserved', reserved_until: new Date(Date.now() + 600_000) });
    const ghost = randomUUID();
    const r = await validateCart(t.sql, [ok.id, sold.id, hidden.id, reserved.id, ghost, ok.id]);
    expect(r.available.map((p) => p.id)).toEqual([ok.id]);
    expect(new Set(r.unavailable)).toEqual(new Set([sold.id, hidden.id, reserved.id, ghost]));
  });
});

describe('quoteForCart', () => {
  it('cota com CEP de origem e peso padrão da categoria', async () => {
    const p = await insertProduct(t.sql, { category: 'casacos', price_cents: 20000 });
    const d = deps();
    const r = await quoteForCart(d, [p.id], '20040002');
    expect(r.options).toEqual([PAC]);
    expect(d.quote).toHaveBeenCalledWith({
      fromCep: '01001000', toCep: '20040002',
      products: [{ id: p.id, weightG: 700, heightCm: 10, widthCm: 20, lengthCm: 30, valueCents: 20000 }],
    });
  });

  it('peso próprio da peça vence o padrão', async () => {
    const p = await insertProduct(t.sql, { weight_g: 900 });
    const d = deps();
    await quoteForCart(d, [p.id], '20040002');
    expect(vi.mocked(d.quote).mock.calls[0][0].products[0].weightG).toBe(900);
  });

  it('sem origem configurada lança OriginNotConfiguredError', async () => {
    await t.sql`update settings set origin = '{}'::jsonb`;
    const p = await insertProduct(t.sql);
    await expect(quoteForCart(deps(), [p.id], '20040002')).rejects.toBeInstanceOf(OriginNotConfiguredError);
  });
});

describe('startCheckout', () => {
  it('reserva, cria preferência com preço do banco e devolve link', async () => {
    const p = await insertProduct(t.sql, { price_cents: 12990, title: 'Vestido midi' });
    const d = deps();
    const r = await startCheckout(d, input([p.id]));
    expect(r).toMatchObject({ ok: true, redirectUrl: 'https://mp/pay/pref-1' });
    expect(await statusOf(p.id)).toBe('reserved');
    const pref = vi.mocked(d.createPreference).mock.calls[0][0];
    expect(pref.items).toEqual([{ id: p.id, title: 'Vestido midi', unitPriceCents: 12990 }]);
    expect(pref.shippingCents).toBe(2350);
    expect(pref.payer.cpf).toBe(customer.cpf);
    const [o] = await t.sql`select mp_preference_id, mp_init_point, total_cents from orders`;
    expect(o).toEqual({ mp_preference_id: 'pref-1', mp_init_point: 'https://mp/pay/pref-1', total_cents: 12990 + 2350 });
  });

  it('peça indisponível: não cria pedido nem preferência', async () => {
    const p = await insertProduct(t.sql, { status: 'sold', sold_at: new Date() });
    const d = deps();
    expect(await startCheckout(d, input([p.id]))).toEqual({ ok: false, reason: 'unavailable', taken: [p.id] });
    expect(d.createPreference).not.toHaveBeenCalled();
    expect(await t.sql`select 1 from orders`).toHaveLength(0);
  });

  it('serviço escolhido sumiu da cotação: shipping_unavailable sem reservar', async () => {
    const p = await insertProduct(t.sql);
    const r = await startCheckout(deps({ quote: vi.fn(async () => [PAC]) }), input([p.id], 2));
    expect(r).toEqual({ ok: false, reason: 'shipping_unavailable' });
    expect(await statusOf(p.id)).toBe('available');
  });

  it('Melhor Envio fora do ar: erro sobe e nada fica reservado', async () => {
    const p = await insertProduct(t.sql);
    await expect(startCheckout(deps({ quote: vi.fn(async () => { throw new Error('down'); }) }), input([p.id]))).rejects.toThrow('down');
    expect(await statusOf(p.id)).toBe('available');
  });

  it('terceiro checkout aguardando pagamento do mesmo e-mail: recusa sem criar preferência nem reservar', async () => {
    const [a, b, c] = [await insertProduct(t.sql), await insertProduct(t.sql), await insertProduct(t.sql)];
    expect(await startCheckout(deps(), input([a.id]))).toMatchObject({ ok: true });
    expect(await startCheckout(deps(), input([b.id]))).toMatchObject({ ok: true });
    const d = deps();
    expect(await startCheckout(d, input([c.id]))).toEqual({ ok: false, reason: 'too_many_pending' });
    expect(d.createPreference).not.toHaveBeenCalled();
    expect(await statusOf(c.id)).toBe('available');
    expect(await t.sql`select 1 from orders`).toHaveLength(2);
  });

  it('falha ao criar preferência solta a reserva e cancela o pedido', async () => {
    const p = await insertProduct(t.sql);
    const d = deps({ createPreference: vi.fn(async () => { throw new Error('mp down'); }) });
    await expect(startCheckout(d, input([p.id]))).rejects.toThrow('mp down');
    expect(await statusOf(p.id)).toBe('available');
    const [o] = await t.sql`select status from orders`;
    expect(o.status).toBe('cancelled');
  });

  it('preço alterado entre a cotação e a reserva: cancela e lança price_changed', async () => {
    const p = await insertProduct(t.sql, { price_cents: 10000 });
    const d = deps({
      quote: vi.fn(async () => {
        await t.sql`update products set price_cents = 15000 where id = ${p.id}`;
        return [PAC];
      }),
    });
    await expect(startCheckout(d, input([p.id]))).rejects.toThrow('price_changed');
    expect(await statusOf(p.id)).toBe('available');
    expect(d.createPreference).not.toHaveBeenCalled();
  });
});

describe('isInvalidCepError', () => {
  it('só vale para Melhor Envio 400/422', () => {
    expect(isInvalidCepError(new ExternalServiceError('melhor_envio', 422, {}))).toBe(true);
    expect(isInvalidCepError(new ExternalServiceError('melhor_envio', 400, {}))).toBe(true);
    expect(isInvalidCepError(new ExternalServiceError('melhor_envio', 500, {}))).toBe(false);
    expect(isInvalidCepError(new ExternalServiceError('mercado_pago', 422, {}))).toBe(false);
    expect(isInvalidCepError(new Error('x'))).toBe(false);
  });
});
