import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer, insertProduct, shipping } from '../../../tests/helpers/factories';
import { applyPayment, placeOrder } from '@/lib/db/orders-sql';
import { handlePaymentNotification, type PaymentWebhookDeps } from './webhook';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

async function order(productIds?: string[]) {
  const ids = productIds ?? [(await insertProduct(t.sql)).id];
  const r = await placeOrder(t.sql, { productIds: ids, customer, shipping, reserveMinutes: 30 });
  if (!r.ok) throw new Error('setup');
  return r;
}

function deps(payment: { status: string; externalReference: string | null }): PaymentWebhookDeps {
  return {
    sql: t.sql,
    getPayment: vi.fn(async (id: string) => ({ id, ...payment })),
    sendEmail: vi.fn(async () => {}),
    siteUrl: 'https://site',
    franEmail: () => 'fran@example.com',
  };
}

const brokenEmail = () => vi.fn(async () => { throw new Error('resend down'); });
const confirmationClaim = async (orderId: string) => {
  const [o] = await t.sql`select confirmation_emailed_at from orders where id = ${orderId}`;
  return o.confirmation_emailed_at as Date | null;
};

describe('handlePaymentNotification', () => {
  it('aprovado: pedido pago + e-mail para compradora e para a Fran, uma vez só', async () => {
    const o = await order();
    const d = deps({ status: 'approved', externalReference: o.orderId });
    expect(await handlePaymentNotification(d, 'pay-1')).toEqual({ orderStatus: 'paid', changed: true });
    expect(d.sendEmail).toHaveBeenCalledTimes(2);
    const to = vi.mocked(d.sendEmail).mock.calls.map((c) => c[0].to).sort();
    expect(to).toEqual(['fran@example.com', customer.email]);

    expect(await handlePaymentNotification(d, 'pay-1')).toEqual({ orderStatus: 'paid', changed: false });
    expect(d.sendEmail).toHaveBeenCalledTimes(2);
  });

  it('pendente e depois aprovado (fora de ordem ou repetido) não duplica nada', async () => {
    const o = await order();
    const pending = deps({ status: 'pending', externalReference: o.orderId });
    expect(await handlePaymentNotification(pending, 'pay-1')).toEqual({ orderStatus: 'pending_payment', changed: false });
    expect(pending.sendEmail).not.toHaveBeenCalled();
    const approved = deps({ status: 'approved', externalReference: o.orderId });
    await handlePaymentNotification(approved, 'pay-1');
    await handlePaymentNotification(approved, 'pay-1');
    expect(approved.sendEmail).toHaveBeenCalledTimes(2);
  });

  it('conflito avisa só a Fran', async () => {
    const p = await insertProduct(t.sql);
    const first = await order([p.id]);
    await t.sql`update products set reserved_until = now() - interval '1 minute'`;
    const second = await order([p.id]);
    await applyPayment(t.sql, second.orderId, 'pay-2', 'approved');
    const d = deps({ status: 'approved', externalReference: first.orderId });
    expect(await handlePaymentNotification(d, 'pay-1')).toEqual({ orderStatus: 'conflict', changed: true });
    expect(vi.mocked(d.sendEmail).mock.calls.map((c) => c[0].to)).toEqual(['fran@example.com']);
  });

  it('pagamento sem external_reference válido é ignorado', async () => {
    expect(await handlePaymentNotification(deps({ status: 'approved', externalReference: null }), 'x')).toEqual({ orderStatus: null, changed: false });
    expect(await handlePaymentNotification(deps({ status: 'approved', externalReference: 'nao-e-uuid' }), 'x')).toEqual({ orderStatus: null, changed: false });
  });

  it('falha de e-mail não derruba o webhook', async () => {
    const o = await order();
    const d = deps({ status: 'approved', externalReference: o.orderId });
    d.sendEmail = vi.fn(async () => { throw new Error('resend down'); });
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await handlePaymentNotification(d, 'pay-1')).toEqual({ orderStatus: 'paid', changed: true });
    err.mockRestore();
  });
});

describe('handlePaymentNotification — e-mails do pedido pago não se perdem', () => {
  it('e-mails que falharam na primeira entrega saem na reentrega, e depois não repetem', async () => {
    const o = await order();
    const approved = { status: 'approved', externalReference: o.orderId };
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});

    const broken = deps(approved);
    broken.sendEmail = brokenEmail();
    expect(await handlePaymentNotification(broken, 'pay-1')).toEqual({ orderStatus: 'paid', changed: true });
    expect(broken.sendEmail).toHaveBeenCalledTimes(2);
    expect(err).toHaveBeenCalled();
    expect(await confirmationClaim(o.orderId)).toBeNull();

    const retry = deps(approved);
    expect(await handlePaymentNotification(retry, 'pay-1')).toEqual({ orderStatus: 'paid', changed: false });
    expect(retry.sendEmail).toHaveBeenCalledTimes(2);
    expect(await confirmationClaim(o.orderId)).toBeInstanceOf(Date);

    const again = deps(approved);
    await handlePaymentNotification(again, 'pay-1');
    expect(again.sendEmail).not.toHaveBeenCalled();
    err.mockRestore();
  });

  it('duas notificações ao mesmo tempo mandam os e-mails uma vez só', async () => {
    const o = await order();
    const d = deps({ status: 'approved', externalReference: o.orderId });
    await Promise.all([handlePaymentNotification(d, 'pay-1'), handlePaymentNotification(d, 'pay-1')]);
    expect(d.sendEmail).toHaveBeenCalledTimes(2);
  });

  it('pedido que já estava pago sem e-mail enviado: qualquer notificação dele (até um pagamento recusado) manda o que faltou', async () => {
    const o = await order();
    await applyPayment(t.sql, o.orderId, 'pay-1', 'approved'); // pago sem passar pelo webhook: nenhum e-mail saiu
    const rejected = deps({ status: 'rejected', externalReference: o.orderId });
    expect(await handlePaymentNotification(rejected, 'pay-0')).toEqual({ orderStatus: 'paid', changed: false });
    expect(rejected.sendEmail).toHaveBeenCalledTimes(2);
  });

  it('sem FRAN_NOTIFY_EMAIL: o pedido é pago e a compradora é avisada; só o aviso da Fran é pulado, com erro no log', async () => {
    const o = await order();
    const d = deps({ status: 'approved', externalReference: o.orderId });
    d.franEmail = () => { throw new Error('Variável de ambiente ausente: FRAN_NOTIFY_EMAIL'); };
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await handlePaymentNotification(d, 'pay-1')).toEqual({ orderStatus: 'paid', changed: true });
    expect(vi.mocked(d.sendEmail).mock.calls.map((c) => c[0].to)).toEqual([customer.email]);
    expect(err).toHaveBeenCalledWith(expect.stringContaining('Fran'), expect.objectContaining({ message: expect.stringContaining('FRAN_NOTIFY_EMAIL') }));
    expect(await confirmationClaim(o.orderId)).toBeInstanceOf(Date);
    err.mockRestore();
  });
});

describe('handlePaymentNotification — pagamento a mais', () => {
  const extraRows = () => t.sql`select payment_id from extra_payments order by payment_id`;

  it('segundo pagamento aprovado em pedido já pago: avisa só a Fran, uma vez, sem estornar nada', async () => {
    const o = await order();
    const approved = { status: 'approved', externalReference: o.orderId };
    await handlePaymentNotification(deps(approved), 'pay-1');

    const d = deps(approved);
    expect(await handlePaymentNotification(d, 'pay-2')).toEqual({ orderStatus: 'paid', changed: false });
    expect(d.sendEmail).toHaveBeenCalledTimes(1);
    const msg = vi.mocked(d.sendEmail).mock.calls[0][0];
    expect(msg.to).toBe('fran@example.com');
    expect(msg.subject).toMatch(/^Pagamento a mais no pedido DF-/);
    expect(msg.html).toContain('pay-2');
    expect(msg.html).toContain(`https://site/painel/pedidos/${o.orderId}`);
    expect(vi.mocked(d.sendEmail).mock.calls.map((c) => c[0].to)).not.toContain(customer.email);

    // o mesmo pagamento reentregue, e o pagamento original reentregue: nada de novo
    await handlePaymentNotification(d, 'pay-2');
    await handlePaymentNotification(d, 'pay-1');
    expect(d.sendEmail).toHaveBeenCalledTimes(1);
    expect(await extraRows()).toEqual([{ payment_id: 'pay-2' }]);
  });

  it('o pagamento que pagou o pedido, reentregue, não é pagamento a mais', async () => {
    const o = await order();
    const d = deps({ status: 'approved', externalReference: o.orderId });
    await handlePaymentNotification(d, 'pay-1');
    await handlePaymentNotification(d, 'pay-1');
    expect(d.sendEmail).toHaveBeenCalledTimes(2); // só os dois e-mails do pedido pago
    expect(await extraRows()).toHaveLength(0);
  });

  it('pedido ainda aguardando pagamento não é afetado: o primeiro aprovado paga o pedido', async () => {
    const o = await order();
    const d = deps({ status: 'approved', externalReference: o.orderId });
    expect(await handlePaymentNotification(d, 'pay-1')).toEqual({ orderStatus: 'paid', changed: true });
    expect(await extraRows()).toHaveLength(0);
  });

  it('e-mail do pagamento a mais que falhou volta para a fila: a próxima notificação do mesmo pagamento avisa de novo', async () => {
    const o = await order();
    const approved = { status: 'approved', externalReference: o.orderId };
    await handlePaymentNotification(deps(approved), 'pay-1');
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});

    const broken = deps(approved);
    broken.sendEmail = brokenEmail();
    expect(await handlePaymentNotification(broken, 'pay-2')).toEqual({ orderStatus: 'paid', changed: false });
    expect(await extraRows()).toHaveLength(0);

    const retry = deps(approved);
    await handlePaymentNotification(retry, 'pay-2');
    await handlePaymentNotification(retry, 'pay-2');
    expect(retry.sendEmail).toHaveBeenCalledTimes(1);
    expect(await extraRows()).toEqual([{ payment_id: 'pay-2' }]);
    err.mockRestore();
  });
});
