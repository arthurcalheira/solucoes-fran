import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import { createTestDb, type TestDb } from '../../../../../tests/helpers/db';
import { customer, insertProduct, shipping } from '../../../../../tests/helpers/factories';
import { getAdminOrder } from '@/lib/db/admin-orders-sql';
import { placeOrder } from '@/lib/db/orders-sql';

const h = vi.hoisted(() => ({ sql: null as unknown, payment: { status: 'approved', externalReference: null as string | null } }));

vi.mock('@/lib/db/client', async (original) => ({ ...(await original<typeof import('@/lib/db/client')>()), db: () => h.sql }));
vi.mock('@/lib/email/send', () => ({ sendEmail: vi.fn(async () => {}) }));
vi.mock('@/lib/payments/mercado-pago', async (original) => ({
  ...(await original<typeof import('@/lib/payments/mercado-pago')>()),
  getPayment: vi.fn(async (_cfg: unknown, id: string) => ({ id, ...h.payment })),
}));

import { sendEmail } from '@/lib/email/send';
import { POST, maxDuration } from './route';

const SECRET = 'segredo-de-teste';
const ENV = ['MP_WEBHOOK_SECRET', 'MP_ACCESS_TOKEN', 'NEXT_PUBLIC_SITE_URL', 'FRAN_NOTIFY_EMAIL'] as const;
const saved = Object.fromEntries(ENV.map((k) => [k, process.env[k]]));

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
  h.sql = t.sql;
});
afterAll(async () => {
  await t.close();
  for (const k of ENV) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});
beforeEach(async () => {
  await t.reset();
  vi.mocked(sendEmail).mockClear();
  process.env.MP_WEBHOOK_SECRET = SECRET;
  process.env.MP_ACCESS_TOKEN = 'token';
  process.env.NEXT_PUBLIC_SITE_URL = 'https://site';
  process.env.FRAN_NOTIFY_EMAIL = 'fran@example.com';
});

const signature = (dataId: string, requestId: string, ts: string) =>
  `ts=${ts},v1=${createHmac('sha256', SECRET).update(`id:${dataId};request-id:${requestId};ts:${ts};`).digest('hex')}`;

function notify(dataId: string, headers: Record<string, string> = {}) {
  return POST(new Request(`https://site/api/webhooks/mercado-pago?type=payment&data.id=${dataId}`, {
    method: 'POST',
    body: JSON.stringify({ type: 'payment', data: { id: dataId } }),
    headers: { 'content-type': 'application/json', 'x-request-id': 'req-1', 'x-signature': signature(dataId, 'req-1', '1742505638683'), ...headers },
  }));
}

async function pendingOrder() {
  const p = await insertProduct(t.sql);
  const r = await placeOrder(t.sql, { productIds: [p.id], customer, shipping, reserveMinutes: 30 });
  if (!r.ok) throw new Error('setup');
  h.payment = { status: 'approved', externalReference: r.orderId };
  return r.orderId;
}

describe('POST /api/webhooks/mercado-pago', () => {
  it('declara 30 s de duração máxima para a função', () => {
    expect(maxDuration).toBe(30);
  });

  it('pagamento aprovado: pedido pago, e-mail para a compradora e para a Fran', async () => {
    const id = await pendingOrder();
    const res = await notify('987654321');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ orderStatus: 'paid', changed: true });
    expect((await getAdminOrder(t.sql, id))!.status).toBe('paid');
    expect(vi.mocked(sendEmail).mock.calls.map((c) => c[1].to).sort()).toEqual(['fran@example.com', customer.email]);
  });

  it('sem FRAN_NOTIFY_EMAIL o pagamento não fica travado: pedido pago, compradora avisada, só o aviso da Fran é pulado', async () => {
    delete process.env.FRAN_NOTIFY_EMAIL;
    const id = await pendingOrder();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await notify('987654321');
    expect(res.status).toBe(200);
    expect((await getAdminOrder(t.sql, id))!.status).toBe('paid');
    expect(vi.mocked(sendEmail).mock.calls.map((c) => c[1].to)).toEqual([customer.email]);
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
  });

  it('assinatura inválida: 401 e nada muda', async () => {
    const id = await pendingOrder();
    const res = await notify('987654321', { 'x-signature': 'ts=1,v1=00' });
    expect(res.status).toBe(401);
    expect((await getAdminOrder(t.sql, id))!.status).toBe('pending_payment');
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
