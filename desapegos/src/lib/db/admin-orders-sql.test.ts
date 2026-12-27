import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer, insertProduct, shipping } from '../../../tests/helpers/factories';
import { applyPayment, placeOrder } from './orders-sql';
import {
  claimTrackingEmail, getAdminOrder, listAdminOrders, markDeliveredByShipment, markPosted,
  markPostedByShipment, markRefunded, setLabelInfo, setShipmentId,
  claimLabelLock, releaseLabelLock, releaseTrackingEmailClaim,
} from './admin-orders-sql';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

async function paidOrder(packages = shipping.packages) {
  const p = await insertProduct(t.sql, { title: 'Casaco de lã' });
  const r = await placeOrder(t.sql, { productIds: [p.id], customer, shipping: { ...shipping, packages }, reserveMinutes: 30 });
  if (!r.ok) throw new Error('setup');
  await applyPayment(t.sql, r.orderId, 'pay-1', 'approved');
  return r.orderId;
}

describe('admin orders', () => {
  it('detalhe traz endereço, volumes e itens', async () => {
    const id = await paidOrder();
    const o = await getAdminOrder(t.sql, id);
    expect(o).toMatchObject({ status: 'paid', customerCpf: customer.cpf, address: customer.address, packages: shipping.packages });
    expect(o!.items[0].title).toBe('Casaco de lã');
  });

  it('ciclo paid → etiqueta → postado → entregue', async () => {
    const id = await paidOrder();
    await setShipmentId(t.sql, id, 'me-1');
    expect(await setLabelInfo(t.sql, id, { trackingCode: null, labelUrl: 'https://me/print' })).toBe(true);
    expect(await markPostedByShipment(t.sql, 'me-1', 'AB123BR', new Date())).toBe(id);
    expect(await markDeliveredByShipment(t.sql, 'me-1', new Date())).toBe(id);
    expect((await getAdminOrder(t.sql, id))).toMatchObject({ status: 'delivered', trackingCode: 'AB123BR' });
    expect(await markPostedByShipment(t.sql, 'me-1', null, new Date())).toBeNull();
  });

  it('postado manual só depois da etiqueta', async () => {
    const id = await paidOrder();
    expect(await markPosted(t.sql, id)).toBe(false);
    await setLabelInfo(t.sql, id, { trackingCode: 'X', labelUrl: 'u' });
    expect(await markPosted(t.sql, id)).toBe(true);
  });

  it('postado manual: pedido pago de vários volumes já pode (o painel não gera essas etiquetas); sem pagamento, nunca', async () => {
    const [pkg] = shipping.packages;
    const single = await paidOrder();
    expect(await markPosted(t.sql, single)).toBe(false);

    const multi = await paidOrder([pkg, pkg]);
    expect(await markPosted(t.sql, multi)).toBe(true);
    expect(await getAdminOrder(t.sql, multi)).toMatchObject({ status: 'posted' });
    expect(await markPosted(t.sql, multi)).toBe(false);

    const p = await insertProduct(t.sql);
    const pending = await placeOrder(t.sql, { productIds: [p.id], customer, shipping: { ...shipping, packages: [pkg, pkg] }, reserveMinutes: 30 });
    if (!pending.ok) throw new Error('setup');
    expect(await markPosted(t.sql, pending.orderId)).toBe(false);
  });

  it('e-mail de rastreio é reivindicado uma única vez e só com código', async () => {
    const id = await paidOrder();
    expect(await claimTrackingEmail(t.sql, id)).toBeNull();
    await setLabelInfo(t.sql, id, { trackingCode: 'AB123BR', labelUrl: 'u' });
    expect(await claimTrackingEmail(t.sql, id)).toMatchObject({ trackingCode: 'AB123BR', customerEmail: customer.email });
    expect(await claimTrackingEmail(t.sql, id)).toBeNull();
  });

  it('estorno só para conflito; lista ativa põe conflito primeiro e esconde pendentes', async () => {
    const paid = await paidOrder();
    const p = await insertProduct(t.sql);
    const pending = await placeOrder(t.sql, { productIds: [p.id], customer, shipping, reserveMinutes: 30 });
    await t.sql`update orders set status = 'conflict' where id = ${paid}`;
    const other = await paidOrder();
    const list = await listAdminOrders(t.sql, 'ativos');
    expect(list.map((o) => o.id)).toEqual([paid, other]);
    expect(list.find((o) => pending.ok && o.id === pending.orderId)).toBeUndefined();
    expect(await markRefunded(t.sql, other)).toBe(false);
    expect(await markRefunded(t.sql, paid)).toBe(true);
  });
});

describe('admin orders — correção 1', () => {
  it('setShipmentId: o primeiro envio gravado vale e é o que volta para as duas chamadas', async () => {
    const id = await paidOrder();
    expect(await setShipmentId(t.sql, id, 'me-1')).toBe('me-1');
    expect(await setShipmentId(t.sql, id, 'me-2')).toBe('me-1');
    expect((await getAdminOrder(t.sql, id))!.meShipmentId).toBe('me-1');
  });

  it('setLabelInfo em pedido que o webhook já marcou guarda a etiqueta sem voltar a situação', async () => {
    const posted = await paidOrder();
    await setShipmentId(t.sql, posted, 'me-1');
    await markPostedByShipment(t.sql, 'me-1', null, new Date());
    expect(await setLabelInfo(t.sql, posted, { trackingCode: 'AB123BR', labelUrl: 'https://me/print/1' })).toBe(true);
    expect(await getAdminOrder(t.sql, posted)).toMatchObject({ status: 'posted', labelUrl: 'https://me/print/1', trackingCode: 'AB123BR' });

    const delivered = await paidOrder();
    await setShipmentId(t.sql, delivered, 'me-2');
    await markDeliveredByShipment(t.sql, 'me-2', new Date());
    expect(await setLabelInfo(t.sql, delivered, { trackingCode: null, labelUrl: 'https://me/print/2' })).toBe(true);
    expect(await getAdminOrder(t.sql, delivered)).toMatchObject({ status: 'delivered', labelUrl: 'https://me/print/2' });

    const conflict = await paidOrder();
    await t.sql`update orders set status = 'conflict' where id = ${conflict}`;
    expect(await setLabelInfo(t.sql, conflict, { trackingCode: null, labelUrl: 'u' })).toBe(false);
  });

  it('trava da etiqueta: uma geração por vez; liberada ou vencida, pode de novo', async () => {
    const id = await paidOrder();
    expect(await claimLabelLock(t.sql, id)).toBe(true);
    expect(await claimLabelLock(t.sql, id)).toBe(false);
    await releaseLabelLock(t.sql, id);
    expect(await claimLabelLock(t.sql, id)).toBe(true);
    await t.sql`update orders set label_lock_until = now() - interval '1 second' where id = ${id}`;
    expect(await claimLabelLock(t.sql, id)).toBe(true);
    expect(await claimLabelLock(t.sql, '00000000-0000-4000-8000-000000000000')).toBe(false);
  });

  it('releaseTrackingEmailClaim devolve o e-mail de rastreio para a fila', async () => {
    const id = await paidOrder();
    await setLabelInfo(t.sql, id, { trackingCode: 'AB123BR', labelUrl: 'u' });
    expect(await claimTrackingEmail(t.sql, id)).not.toBeNull();
    expect(await claimTrackingEmail(t.sql, id)).toBeNull();
    await releaseTrackingEmailClaim(t.sql, id);
    expect(await claimTrackingEmail(t.sql, id)).toMatchObject({ trackingCode: 'AB123BR' });
  });
});
