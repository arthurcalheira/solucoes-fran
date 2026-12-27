import { beforeEach, describe, expect, it, vi } from 'vitest';
import { customer } from '../../../../tests/helpers/factories';

const h = vi.hoisted(() => ({ start: vi.fn() }));

vi.mock('@/lib/checkout/deps', () => ({ checkoutDeps: () => ({}) }));
vi.mock('@/lib/checkout/service', async (original) => ({
  ...(await original<typeof import('@/lib/checkout/service')>()),
  startCheckout: h.start,
}));

import { POST, maxDuration } from './route';

const body = {
  productIds: ['0b8a2f7e-3c1d-4e5f-9a6b-7c8d9e0f1a2b'],
  customer: { name: customer.name, email: customer.email, cpf: customer.cpf, phone: customer.phone },
  address: customer.address,
  serviceId: 1,
};
const call = (payload: unknown = body) =>
  POST(new Request('https://site/api/checkout', { method: 'POST', body: JSON.stringify(payload), headers: { 'content-type': 'application/json' } }));

beforeEach(() => h.start.mockReset());

describe('POST /api/checkout', () => {
  it('declara 60 s de duração máxima para a função', () => {
    expect(maxDuration).toBe(60);
  });

  it('sucesso devolve o código e o link do Mercado Pago', async () => {
    h.start.mockResolvedValueOnce({ ok: true, code: 'DF-ABC234', redirectUrl: 'https://mp/pay/1' });
    const res = await call();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ code: 'DF-ABC234', redirectUrl: 'https://mp/pay/1' });
  });

  it('já tem dois pedidos aguardando pagamento: 429 com a orientação, sem mexer na sacola', async () => {
    h.start.mockResolvedValueOnce({ ok: false, reason: 'too_many_pending' });
    const res = await call();
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({
      error: 'Você já tem pedidos aguardando pagamento. Finalize um deles ou aguarde até 30 minutos.',
    });
  });

  it('peça que saiu: 409 com as peças; frete que sumiu: 422', async () => {
    h.start.mockResolvedValueOnce({ ok: false, reason: 'unavailable', taken: ['p1'] });
    const gone = await call();
    expect(gone.status).toBe(409);
    expect(await gone.json()).toMatchObject({ taken: ['p1'] });

    h.start.mockResolvedValueOnce({ ok: false, reason: 'shipping_unavailable' });
    expect((await call()).status).toBe(422);
  });

  it('corpo inválido: 400 sem chamar o checkout', async () => {
    const res = await call({ ...body, productIds: [] });
    expect(res.status).toBe(400);
    expect(h.start).not.toHaveBeenCalled();
  });
});
