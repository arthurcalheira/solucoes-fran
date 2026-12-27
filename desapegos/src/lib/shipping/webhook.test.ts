import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer, insertProduct, shipping } from '../../../tests/helpers/factories';
import { applyPayment, placeOrder } from '@/lib/db/orders-sql';
import { getAdminOrder, markPosted, setLabelInfo, setShipmentId } from '@/lib/db/admin-orders-sql';
import { handleMeWebhook } from './webhook';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

async function labeledOrder() {
  const p = await insertProduct(t.sql);
  const r = await placeOrder(t.sql, { productIds: [p.id], customer, shipping, reserveMinutes: 30 });
  if (!r.ok) throw new Error('setup');
  await applyPayment(t.sql, r.orderId, 'pay-1', 'approved');
  await setShipmentId(t.sql, r.orderId, 'me-1');
  await setLabelInfo(t.sql, r.orderId, { trackingCode: null, labelUrl: 'u' });
  return r.orderId;
}

describe('handleMeWebhook', () => {
  it('postado grava rastreio e manda e-mail uma vez; entregue fecha o pedido', async () => {
    const id = await labeledOrder();
    const d = { sql: t.sql, sendEmail: vi.fn(async () => {}), siteUrl: 'https://site' };
    await handleMeWebhook(d, { event: 'order.posted', data: { id: 'me-1', tracking: 'AB123BR', posted_at: '2026-09-27T10:00:00+00:00' } });
    await handleMeWebhook(d, { event: 'order.posted', data: { id: 'me-1', tracking: 'AB123BR' } });
    expect(d.sendEmail).toHaveBeenCalledTimes(1);
    await handleMeWebhook(d, { event: 'order.delivered', data: { id: 'me-1', delivered_at: '2026-09-30T10:00:00+00:00' } });
    expect(await getAdminOrder(t.sql, id)).toMatchObject({ status: 'delivered', trackingCode: 'AB123BR' });
  });

  it('evento de envio desconhecido ou de outro app é ignorado', async () => {
    const d = { sql: t.sql, sendEmail: vi.fn(async () => {}), siteUrl: 'https://site' };
    await expect(handleMeWebhook(d, { event: 'order.posted', data: { id: 'nao-existe' } })).resolves.toBeUndefined();
    await expect(handleMeWebhook(d, { event: 'order.paused', data: { id: 'me-1' } })).resolves.toBeUndefined();
    expect(d.sendEmail).not.toHaveBeenCalled();
  });
});

describe('handleMeWebhook — rastreio nunca se perde', () => {
  const makeDeps = () => ({ sql: t.sql, sendEmail: vi.fn(async () => {}), siteUrl: 'https://site' });

  it('pedido marcado como postado à mão, sem rastreio: o aviso de postagem grava o código e avisa a compradora uma vez', async () => {
    const id = await labeledOrder();
    expect(await markPosted(t.sql, id)).toBe(true);
    expect(await getAdminOrder(t.sql, id)).toMatchObject({ status: 'posted', trackingCode: null });
    const d = makeDeps();
    await handleMeWebhook(d, { event: 'order.posted', data: { id: 'me-1', tracking: 'AB123BR' } });
    await handleMeWebhook(d, { event: 'order.posted', data: { id: 'me-1', tracking: 'AB123BR' } });
    expect(await getAdminOrder(t.sql, id)).toMatchObject({ status: 'posted', trackingCode: 'AB123BR' });
    expect(d.sendEmail).toHaveBeenCalledTimes(1);
  });

  it('entregue com rastreio num pedido que ainda não tinha: grava o código e fecha o pedido', async () => {
    const id = await labeledOrder();
    const d = makeDeps();
    await handleMeWebhook(d, { event: 'order.delivered', data: { id: 'me-1', tracking: 'AB123BR' } });
    expect(await getAdminOrder(t.sql, id)).toMatchObject({ status: 'delivered', trackingCode: 'AB123BR' });
    expect(d.sendEmail).toHaveBeenCalledTimes(1);
  });

  it('qualquer evento com rastreio grava sem mudar a situação; o primeiro código gravado fica', async () => {
    const id = await labeledOrder();
    const d = makeDeps();
    await handleMeWebhook(d, { event: 'order.generated', data: { id: 'me-1', tracking: 'AB123BR' } });
    await handleMeWebhook(d, { event: 'order.released', data: { id: 'me-1', tracking: 'ZZ999BR' } });
    expect(await getAdminOrder(t.sql, id)).toMatchObject({ status: 'label_generated', trackingCode: 'AB123BR' });
    expect(d.sendEmail).toHaveBeenCalledTimes(1);
  });

  it('aviso de postagem sem rastreio ainda tenta o e-mail que ficou pendente de um envio anterior', async () => {
    const id = await labeledOrder();
    await t.sql`update orders set tracking_code = 'AB123BR' where id = ${id}`;
    const d = makeDeps();
    d.sendEmail.mockRejectedValueOnce(new Error('resend fora do ar'));
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    await handleMeWebhook(d, { event: 'order.generated', data: { id: 'me-1', tracking: 'AB123BR' } });
    err.mockRestore();
    expect(d.sendEmail).toHaveBeenCalledTimes(1);
    await handleMeWebhook(d, { event: 'order.posted', data: { id: 'me-1' } });
    expect(d.sendEmail).toHaveBeenCalledTimes(2);
    expect(await getAdminOrder(t.sql, id)).toMatchObject({ status: 'posted', trackingCode: 'AB123BR' });
  });

  it('rastreio vazio ou que não é texto não grava nada, mas a postagem continua valendo', async () => {
    const id = await labeledOrder();
    const d = makeDeps();
    await handleMeWebhook(d, { event: 'order.posted', data: { id: 'me-1', tracking: '' } });
    await handleMeWebhook(d, { event: 'order.generated', data: { id: 'me-1', tracking: 123 as never } });
    expect(await getAdminOrder(t.sql, id)).toMatchObject({ status: 'posted', trackingCode: null });
    expect(d.sendEmail).not.toHaveBeenCalled();
  });
});

describe('handleMeWebhook — payload estranho', () => {
  it('id que não é texto (ou vazio, ou sem data) é ignorado', async () => {
    const id = await labeledOrder();
    await t.sql`update orders set me_shipment_id = '123' where id = ${id}`;
    const d = { sql: t.sql, sendEmail: vi.fn(async () => {}), siteUrl: 'https://site' };
    for (const payload of [
      { event: 'order.posted', data: { id: 123, tracking: 'AB123BR' } },
      { event: 'order.delivered', data: { id: 123 } },
      { event: 'order.posted', data: { id: '' } },
      { event: 'order.posted' },
      null,
    ]) {
      await expect(handleMeWebhook(d, payload as never)).resolves.toBeUndefined();
    }
    expect((await getAdminOrder(t.sql, id))!.status).toBe('label_generated');
    expect(d.sendEmail).not.toHaveBeenCalled();
  });

  it('data inválida vira o momento do aviso, nunca uma data inválida', async () => {
    const id = await labeledOrder();
    const d = { sql: t.sql, sendEmail: vi.fn(async () => {}), siteUrl: 'https://site' };
    const before = Date.now() - 1000;
    await handleMeWebhook(d, { event: 'order.posted', data: { id: 'me-1', tracking: 'AB123BR', posted_at: 'lixo' } });
    await handleMeWebhook(d, { event: 'order.delivered', data: { id: 'me-1', delivered_at: 'lixo' } });
    const [o] = await t.sql`select status, posted_at, delivered_at from orders where id = ${id}`;
    expect(o.status).toBe('delivered');
    for (const at of [o.posted_at, o.delivered_at]) {
      expect(at).toBeInstanceOf(Date);
      expect(at.getTime()).toBeGreaterThanOrEqual(before);
    }
  });
});
