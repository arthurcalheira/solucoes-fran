import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer, insertProduct, shipping } from '../../../tests/helpers/factories';
import { applyPayment, placeOrder } from '@/lib/db/orders-sql';
import { claimLabelLock, getAdminOrder, releaseLabelLock, setLabelInfo } from '@/lib/db/admin-orders-sql';
import type { EmailMessage } from '@/lib/email/templates';
import { updateOrigin } from '@/lib/db/settings-sql';
import { ExternalServiceError } from '@/lib/errors';
import { LabelError, generateLabelForOrder, refundConflictOrder, sendTrackingEmailOnce, type LabelDeps } from './labels';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => {
  await t.reset();
  await updateOrigin(t.sql, { name: 'Fran', cpf: '52998224725', phone: '11999999999', email: 'fran@example.com', address: { ...customer.address, cep: '01001000' } });
});

async function paidOrder(packages = shipping.packages) {
  const p = await insertProduct(t.sql, { title: 'Vestido midi', price_cents: 12990 });
  const r = await placeOrder(t.sql, { productIds: [p.id], customer, shipping: { ...shipping, packages }, reserveMinutes: 30 });
  if (!r.ok) throw new Error('setup');
  await applyPayment(t.sql, r.orderId, 'pay-1', 'approved');
  return r.orderId;
}

function deps(shipmentStatus = 'pending'): Omit<LabelDeps, 'me'> & { me: { [K in keyof LabelDeps['me']]: LabelDeps['me'][K] & ReturnType<typeof vi.fn> } } {
  let status = shipmentStatus;
  const me = {
    addToCart: vi.fn(async () => 'me-1'),
    getShipment: vi.fn(async () => ({ id: 'me-1', status, tracking: status === 'generated' ? 'AB123BR' : null })),
    checkout: vi.fn(async () => { status = 'released'; }),
    generate: vi.fn(async () => { status = 'generated'; }),
    print: vi.fn(async () => 'https://me/print/1'),
  };
  return { sql: t.sql, me, sendEmail: vi.fn(async () => {}), siteUrl: 'https://site' } as never;
}

describe('generateLabelForOrder', () => {
  it('compra, gera, imprime, salva rastreio e avisa a compradora', async () => {
    const id = await paidOrder();
    const d = deps();
    expect(await generateLabelForOrder(d, id)).toEqual({ labelUrl: 'https://me/print/1', trackingCode: 'AB123BR' });
    const cart = d.me.addToCart.mock.calls[0][0];
    expect(cart).toMatchObject({
      serviceId: 1, insuranceCents: 12990, orderCode: expect.stringMatching(/^DF-/),
      from: { name: 'Fran', document: '52998224725', postalCode: '01001000' },
      to: { name: customer.name, document: customer.cpf, postalCode: customer.address.cep },
      products: [{ name: 'Vestido midi', unitaryValueCents: 12990 }],
      volume: shipping.packages[0],
    });
    expect(d.me.checkout).toHaveBeenCalledWith(['me-1']);
    expect(d.me.generate).toHaveBeenCalledWith(['me-1']);
    expect(await getAdminOrder(t.sql, id)).toMatchObject({ status: 'label_generated', meShipmentId: 'me-1', trackingCode: 'AB123BR' });
    expect(d.sendEmail).toHaveBeenCalledTimes(1);
  });

  it('retomada: envio já pago no Melhor Envio não é comprado de novo', async () => {
    const id = await paidOrder();
    await t.sql`update orders set me_shipment_id = 'me-1' where id = ${id}`;
    const d = deps('released');
    await generateLabelForOrder(d, id);
    expect(d.me.addToCart).not.toHaveBeenCalled();
    expect(d.me.checkout).not.toHaveBeenCalled();
    expect(d.me.generate).toHaveBeenCalled();
  });

  it('saldo insuficiente vira mensagem clara', async () => {
    const id = await paidOrder();
    const d = deps();
    d.me.checkout.mockRejectedValueOnce(new ExternalServiceError('melhor_envio', 422, { message: 'Saldo insuficiente para a compra' }));
    await expect(generateLabelForOrder(d, id)).rejects.toThrow(/Saldo insuficiente no Melhor Envio/);
    expect((await getAdminOrder(t.sql, id))!.meShipmentId).toBe('me-1');
  });

  it('estouro de tempo no Melhor Envio sobe como está (não vira recusa) e devolve a trava', async () => {
    const id = await paidOrder();
    const d = deps();
    const timeout = new DOMException('The operation was aborted due to timeout', 'TimeoutError');
    d.me.print.mockRejectedValueOnce(timeout);
    const error = await generateLabelForOrder(d, id).catch((e) => e);
    expect(error).toBe(timeout);
    expect(error).not.toBeInstanceOf(LabelError);
    expect(await claimLabelLock(t.sql, id)).toBe(true);
  });

  it('recusa pedido não pago e pedido com mais de um volume', async () => {
    const p = await insertProduct(t.sql);
    const pending = await placeOrder(t.sql, { productIds: [p.id], customer, shipping, reserveMinutes: 30 });
    if (!pending.ok) throw new Error('setup');
    await expect(generateLabelForOrder(deps(), pending.orderId)).rejects.toBeInstanceOf(LabelError);
    const multi = await paidOrder([shipping.packages[0], shipping.packages[0]]);
    await expect(generateLabelForOrder(deps(), multi)).rejects.toThrow(/mais de um volume/);
  });
});

describe('refundConflictOrder', () => {
  it('estorna no MP e marca estornado; recusa pedido que não é conflito', async () => {
    const id = await paidOrder();
    const refund = vi.fn(async () => ({}));
    await expect(refundConflictOrder({ sql: t.sql, refund }, id)).rejects.toBeInstanceOf(LabelError);
    await t.sql`update orders set status = 'conflict' where id = ${id}`;
    await refundConflictOrder({ sql: t.sql, refund }, id);
    expect(refund).toHaveBeenCalledWith('pay-1');
    expect((await getAdminOrder(t.sql, id))!.status).toBe('refunded');
  });
});

const BUSY = 'A etiqueta deste pedido já está sendo gerada. Aguarde alguns segundos e atualize a página.';

describe('generateLabelForOrder — trava e corrida', () => {
  it('com outra geração em andamento, para antes de falar com o Melhor Envio', async () => {
    const id = await paidOrder();
    expect(await claimLabelLock(t.sql, id)).toBe(true);
    const d = deps();
    d.me.removeFromCart = vi.fn(async () => {});
    await expect(generateLabelForOrder(d, id)).rejects.toThrow(BUSY);
    await expect(generateLabelForOrder(d, id)).rejects.toBeInstanceOf(LabelError);
    for (const fn of Object.values(d.me)) expect(fn).not.toHaveBeenCalled();
    await releaseLabelLock(t.sql, id);
    expect(await generateLabelForOrder(d, id)).toEqual({ labelUrl: 'https://me/print/1', trackingCode: 'AB123BR' });
  });

  it('trava vencida não segura a etiqueta', async () => {
    const id = await paidOrder();
    await claimLabelLock(t.sql, id);
    await t.sql`update orders set label_lock_until = now() - interval '1 second' where id = ${id}`;
    await expect(generateLabelForOrder(deps(), id)).resolves.toMatchObject({ labelUrl: 'https://me/print/1' });
  });

  it('libera a trava quando termina, com sucesso ou com erro no meio', async () => {
    const ok = await paidOrder();
    await generateLabelForOrder(deps(), ok);
    expect(await claimLabelLock(t.sql, ok)).toBe(true);

    const failed = await paidOrder();
    const d = deps();
    d.me.addToCart.mockImplementationOnce(async () => 'me-2'); // o envio do primeiro pedido já é me-1 (id único)
    d.me.checkout.mockRejectedValueOnce(new ExternalServiceError('melhor_envio', 422, { message: 'Saldo insuficiente' }));
    await expect(generateLabelForOrder(d, failed)).rejects.toThrow(/Saldo insuficiente/);
    expect(await claimLabelLock(t.sql, failed)).toBe(true);
  });

  it('envio gravado por outra chamada no meio do caminho: segue com ele e tira o próprio do carrinho', async () => {
    const id = await paidOrder();
    const d = deps();
    d.me.removeFromCart = vi.fn(async () => {});
    d.me.addToCart.mockImplementationOnce(async () => {
      await t.sql`update orders set me_shipment_id = 'me-0' where id = ${id}`;
      return 'me-1';
    });
    await generateLabelForOrder(d, id);
    expect(d.me.removeFromCart).toHaveBeenCalledWith('me-1');
    expect(d.me.checkout.mock.calls).toEqual([[['me-0']]]);
    expect(d.me.generate).toHaveBeenCalledWith(['me-0']);
    expect(d.me.print).toHaveBeenCalledWith(['me-0']);
    expect(d.me.getShipment.mock.calls.every((c: unknown[]) => c[0] === 'me-0')).toBe(true);
    expect((await getAdminOrder(t.sql, id))!.meShipmentId).toBe('me-0');
  });

  it('falha ao tirar o envio perdedor do carrinho não derruba a etiqueta', async () => {
    const id = await paidOrder();
    const d = deps();
    d.me.removeFromCart = vi.fn(async () => { throw new ExternalServiceError('melhor_envio', 400, { message: 'No query results' }); });
    d.me.addToCart.mockImplementationOnce(async () => {
      await t.sql`update orders set me_shipment_id = 'me-0' where id = ${id}`;
      return 'me-1';
    });
    await expect(generateLabelForOrder(d, id)).resolves.toMatchObject({ labelUrl: 'https://me/print/1' });
    expect(d.me.removeFromCart).toHaveBeenCalledWith('me-1');
  });

  it('pedido que mudou de situação no meio do caminho não fica como se tivesse etiqueta', async () => {
    const id = await paidOrder();
    const d = deps();
    d.me.print.mockImplementationOnce(async () => {
      await t.sql`update orders set status = 'refunded' where id = ${id}`;
      return 'https://me/print/1';
    });
    await expect(generateLabelForOrder(d, id)).rejects.toThrow('Pedido não encontrado ou em estado inesperado.');
    expect((await getAdminOrder(t.sql, id))!.labelUrl).toBeNull();
  });
});

describe('sendTrackingEmailOnce', () => {
  it('e-mail que falhou volta para a fila e sai na próxima chamada', async () => {
    const id = await paidOrder();
    await setLabelInfo(t.sql, id, { trackingCode: 'AB123BR', labelUrl: 'u' });
    const sendEmail = vi.fn(async (_m: EmailMessage) => {});
    sendEmail.mockRejectedValueOnce(new Error('resend fora do ar'));
    const d = { sql: t.sql, sendEmail, siteUrl: 'https://site' };
    expect(await sendTrackingEmailOnce(d, id)).toBe(false);
    expect(await sendTrackingEmailOnce(d, id)).toBe(true);
    expect(await sendTrackingEmailOnce(d, id)).toBe(false);
    expect(sendEmail).toHaveBeenCalledTimes(2);
  });
});
