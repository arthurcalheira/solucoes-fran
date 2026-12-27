import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb, type TestDb } from '../../../../../tests/helpers/db';
import { customer, insertProduct, shipping } from '../../../../../tests/helpers/factories';
import { getAdminOrder } from '@/lib/db/admin-orders-sql';
import { applyPayment, placeOrder } from '@/lib/db/orders-sql';
import { saveMeTokens, updateOrigin } from '@/lib/db/settings-sql';
import { ExternalServiceError } from '@/lib/errors';

const h = vi.hoisted(() => ({
  sql: null as unknown,
  admin: true,
  shipmentStatus: 'pending',
  nextShipment: 1,
  /** Quando preenchida, `addToCart` fica parado até ela resolver: segura a primeira geração no meio da compra. */
  cartHold: null as Promise<void> | null,
}));

class Redirect extends Error {
  constructor(public url: string) {
    super(`redirect:${url}`);
  }
}

vi.mock('@/lib/auth/admin', () => ({
  requireAdmin: vi.fn(async () => {
    if (!h.admin) throw new Redirect('/painel/login');
    return { email: 'fran@example.com' };
  }),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/db/client', async (original) => ({ ...(await original<typeof import('@/lib/db/client')>()), db: () => h.sql }));
vi.mock('@/lib/config', async (original) => ({
  ...(await original<typeof import('@/lib/config')>()),
  meConfig: vi.fn(() => ({ env: 'sandbox', clientId: 'id', clientSecret: 'secret', contactEmail: 'a@b.c' })),
  mpConfig: () => ({ accessToken: 'mp-token' }),
  emailConfig: () => ({ apiKey: 'k', from: 'Fran <f@x.y>' }),
  siteUrl: () => 'https://site',
}));
vi.mock('@/lib/email/send', () => ({ sendEmail: vi.fn(async () => {}) }));
vi.mock('@/lib/shipping/melhor-envio', async (original) => ({
  ...(await original<typeof import('@/lib/shipping/melhor-envio')>()),
  addToCart: vi.fn(async () => {
    const id = `me-${h.nextShipment++}`;
    if (h.cartHold) await h.cartHold;
    return id;
  }),
  getShipment: vi.fn(async (_cfg: unknown, _token: string, id: string) => ({
    id, status: h.shipmentStatus, tracking: h.shipmentStatus === 'generated' ? 'AB123BR' : null,
  })),
  checkoutShipments: vi.fn(async () => { h.shipmentStatus = 'released'; }),
  generateLabels: vi.fn(async () => { h.shipmentStatus = 'generated'; }),
  printLabels: vi.fn(async () => 'https://me/print/1'),
  removeFromCart: vi.fn(async () => {}),
}));
vi.mock('@/lib/payments/mercado-pago', () => ({
  refundPayment: vi.fn(async () => ({ id: 'r-1' })),
  getPayment: vi.fn(async () => ({ id: 'pay-1', status: 'approved', externalReference: null })),
}));

import { meConfig } from '@/lib/config';
import { sendEmail } from '@/lib/email/send';
import { getPayment, refundPayment } from '@/lib/payments/mercado-pago';
import { addToCart, checkoutShipments, generateLabels, printLabels, removeFromCart } from '@/lib/shipping/melhor-envio';
import { generateLabelAction, markPostedAction, refundAction } from './actions';

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
  h.sql = t.sql;
});
afterAll(async () => { await t.close(); });
beforeEach(async () => {
  await t.reset();
  vi.clearAllMocks();
  h.admin = true;
  h.shipmentStatus = 'pending';
  h.nextShipment = 1;
  h.cartHold = null;
  await updateOrigin(t.sql, { name: 'Fran', cpf: '52998224725', phone: '11999999999', email: 'fran@example.com', address: { ...customer.address, cep: '01001000' } });
});

async function paidOrder() {
  const p = await insertProduct(t.sql, { title: 'Vestido midi' });
  const r = await placeOrder(t.sql, { productIds: [p.id], customer, shipping, reserveMinutes: 30 });
  if (!r.ok) throw new Error('setup');
  await applyPayment(t.sql, r.orderId, 'pay-1', 'approved');
  return r.orderId;
}

const connect = () =>
  saveMeTokens(t.sql, { accessToken: 'tok', refreshToken: 'ref', expiresAt: new Date(Date.now() + 20 * 24 * 3600_000) });

const status = async (id: string) => (await getAdminOrder(t.sql, id))!.status;

describe('acesso', () => {
  it('sem sessão de admin nenhuma ação compra, marca ou estorna', async () => {
    const id = await paidOrder();
    await connect();
    await t.sql`update orders set status = 'conflict' where id = ${id}`;
    h.admin = false;
    await expect(generateLabelAction(id)).rejects.toBeInstanceOf(Redirect);
    await expect(markPostedAction(id)).rejects.toBeInstanceOf(Redirect);
    await expect(refundAction(id)).rejects.toBeInstanceOf(Redirect);
    expect(addToCart).not.toHaveBeenCalled();
    expect(refundPayment).not.toHaveBeenCalled();
    expect(await status(id)).toBe('conflict');
  });

  it('id que não é UUID é recusado antes de qualquer consulta', async () => {
    for (const bad of ['', 'abc', "1' or '1'='1", '../x']) {
      expect(await generateLabelAction(bad)).toEqual({ error: expect.stringMatching(/não existe/) });
      expect(await markPostedAction(bad)).toEqual({ error: expect.stringMatching(/não existe/) });
      expect(await refundAction(bad)).toEqual({ error: expect.stringMatching(/não existe/) });
    }
    expect(addToCart).not.toHaveBeenCalled();
    expect(refundPayment).not.toHaveBeenCalled();
  });
});

describe('generateLabelAction', () => {
  it('sem conta conectada devolve a mensagem para a Fran e não compra nada', async () => {
    const id = await paidOrder();
    expect(await generateLabelAction(id)).toEqual({
      error: 'Conta Melhor Envio não conectada. Conecte em Painel → Configurações.',
      help: 'configuracoes',
    });
    expect(addToCart).not.toHaveBeenCalled();
    expect(await status(id)).toBe('paid');
  });

  it('servidor sem as chaves do Melhor Envio mostra o mesmo aviso, sem erro técnico', async () => {
    const id = await paidOrder();
    vi.mocked(meConfig).mockImplementationOnce(() => {
      throw new Error('Variável de ambiente ausente: ME_CLIENT_ID');
    });
    expect(await generateLabelAction(id)).toEqual({
      error: 'Conta Melhor Envio não conectada. Conecte em Painel → Configurações.',
      help: 'configuracoes',
    });
    expect(addToCart).not.toHaveBeenCalled();
  });

  it('gera a etiqueta com o token guardado e devolve o link', async () => {
    const id = await paidOrder();
    await connect();
    expect(await generateLabelAction(id)).toEqual({ labelUrl: 'https://me/print/1' });
    expect(vi.mocked(addToCart).mock.calls[0][1]).toBe('tok');
    expect(checkoutShipments).toHaveBeenCalledTimes(1);
    expect(await getAdminOrder(t.sql, id)).toMatchObject({ status: 'label_generated', meShipmentId: 'me-1', trackingCode: 'AB123BR' });
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it('segundo toque depois de pronta só devolve o link, sem comprar de novo', async () => {
    const id = await paidOrder();
    await connect();
    await generateLabelAction(id);
    expect(await generateLabelAction(id)).toEqual({ labelUrl: 'https://me/print/1' });
    expect(addToCart).toHaveBeenCalledTimes(1);
    expect(checkoutShipments).toHaveBeenCalledTimes(1);
    expect(generateLabels).toHaveBeenCalledTimes(1);
    expect(printLabels).toHaveBeenCalledTimes(1);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it('dois toques ao mesmo tempo: a trava do banco deixa só um comprar; o outro recebe aviso claro', async () => {
    const id = await paidOrder();
    await connect();
    let release!: () => void;
    h.cartHold = new Promise<void>((resolve) => { release = resolve; });
    const calls = [generateLabelAction(id), generateLabelAction(id)];
    // Quem pegou a trava está parado no carrinho: o primeiro a responder é o outro.
    const loser = await Promise.race(calls);
    expect(loser).toEqual({ error: 'A etiqueta deste pedido já está sendo gerada. Aguarde alguns segundos e atualize a página.' });
    release();
    const results = await Promise.all(calls);
    expect(results.filter((r) => 'labelUrl' in r)).toEqual([{ labelUrl: 'https://me/print/1' }]);
    expect(addToCart).toHaveBeenCalledTimes(1);
    expect(checkoutShipments).toHaveBeenCalledTimes(1);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    // A trava foi devolvida: um toque depois só devolve o link.
    expect(await generateLabelAction(id)).toEqual({ labelUrl: 'https://me/print/1' });
    expect(addToCart).toHaveBeenCalledTimes(1);
  });

  it('envio perdedor de uma corrida sai do carrinho do Melhor Envio com o token da Fran', async () => {
    const id = await paidOrder();
    await connect();
    vi.mocked(addToCart).mockImplementationOnce(async () => {
      await t.sql`update orders set me_shipment_id = 'me-0' where id = ${id}`;
      return 'me-9';
    });
    expect(await generateLabelAction(id)).toEqual({ labelUrl: 'https://me/print/1' });
    expect(vi.mocked(removeFromCart).mock.calls).toEqual([[expect.anything(), 'tok', 'me-9']]);
    for (const call of vi.mocked(checkoutShipments).mock.calls) expect(call[2]).toEqual(['me-0']);
  });

  it('saldo insuficiente vira mensagem com caminho para recarregar e o toque seguinte retoma', async () => {
    const id = await paidOrder();
    await connect();
    vi.mocked(checkoutShipments).mockRejectedValueOnce(new ExternalServiceError('melhor_envio', 422, { message: 'Saldo insuficiente' }));
    expect(await generateLabelAction(id)).toEqual({
      error: 'Saldo insuficiente no Melhor Envio. Recarregue a carteira e tente de novo.',
      help: 'saldo',
    });
    expect(await generateLabelAction(id)).toEqual({ labelUrl: 'https://me/print/1' });
    expect(addToCart).toHaveBeenCalledTimes(1);
  });

  it('falha inesperada não vaza detalhe técnico', async () => {
    const id = await paidOrder();
    await connect();
    vi.mocked(printLabels).mockRejectedValueOnce(new TypeError('fetch failed: ECONNRESET 10.0.0.1'));
    const result = await generateLabelAction(id);
    expect(result).toEqual({ error: expect.stringMatching(/Tente de novo/) });
    expect(JSON.stringify(result)).not.toMatch(/ECONNRESET/);
  });

  it('estouro de tempo no Melhor Envio mostra o aviso genérico, não "O Melhor Envio recusou", e o toque seguinte retoma', async () => {
    const id = await paidOrder();
    await connect();
    vi.mocked(printLabels).mockRejectedValueOnce(new DOMException('The operation was aborted due to timeout', 'TimeoutError'));
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = await generateLabelAction(id);
    errors.mockRestore();
    expect(result).toEqual({ error: expect.stringMatching(/a compra continua de onde parou/) });
    expect(JSON.stringify(result)).not.toMatch(/recusou/);
    expect(await generateLabelAction(id)).toEqual({ labelUrl: 'https://me/print/1' });
    expect(addToCart).toHaveBeenCalledTimes(1);
  });

  it('pedido que não está pago não gera etiqueta', async () => {
    const id = await paidOrder();
    await connect();
    await t.sql`update orders set status = 'conflict' where id = ${id}`;
    expect(await generateLabelAction(id)).toEqual({ error: 'Só dá para gerar etiqueta de pedido pago.' });
    expect(addToCart).not.toHaveBeenCalled();
  });
});

describe('markPostedAction', () => {
  it('só marca depois da etiqueta; repetir não dá erro', async () => {
    const id = await paidOrder();
    expect(await markPostedAction(id)).toEqual({ error: expect.stringMatching(/etiqueta/) });
    await connect();
    await generateLabelAction(id);
    expect(await markPostedAction(id)).toEqual({ ok: true });
    expect(await status(id)).toBe('posted');
    expect(await markPostedAction(id)).toEqual({ ok: true });
  });
});

describe('refundAction', () => {
  it('estorna só pedido em conflito, pelo pagamento gravado no pedido', async () => {
    const id = await paidOrder();
    expect(await refundAction(id)).toEqual({ error: expect.stringMatching(/conflito/) });
    expect(refundPayment).not.toHaveBeenCalled();
    await t.sql`update orders set status = 'conflict' where id = ${id}`;
    expect(await refundAction(id)).toEqual({ ok: true });
    expect(refundPayment).toHaveBeenCalledTimes(1);
    expect(vi.mocked(refundPayment).mock.calls[0][1]).toBe('pay-1');
    expect(await status(id)).toBe('refunded');
  });

  it('segundo toque não estorna de novo', async () => {
    const id = await paidOrder();
    await t.sql`update orders set status = 'conflict' where id = ${id}`;
    await refundAction(id);
    expect(await refundAction(id)).toEqual({ ok: true });
    expect(refundPayment).toHaveBeenCalledTimes(1);
  });

  it('recusa do Mercado Pago mantém o conflito e explica', async () => {
    const id = await paidOrder();
    await t.sql`update orders set status = 'conflict' where id = ${id}`;
    vi.mocked(refundPayment).mockRejectedValueOnce(new ExternalServiceError('mercado_pago', 500, { message: 'internal' }));
    const result = await refundAction(id);
    expect(result).toEqual({ error: expect.stringMatching(/Mercado Pago/) });
    expect(JSON.stringify(result)).not.toMatch(/internal/);
    expect(await status(id)).toBe('conflict');
  });

  it('estorno que o Mercado Pago já tinha feito fecha o pedido em vez de travar no erro', async () => {
    const id = await paidOrder();
    await t.sql`update orders set status = 'conflict' where id = ${id}`;
    vi.mocked(refundPayment).mockRejectedValueOnce(new ExternalServiceError('mercado_pago', 400, { message: 'already refunded' }));
    vi.mocked(getPayment).mockResolvedValueOnce({ id: 'pay-1', status: 'refunded', externalReference: null });
    expect(await refundAction(id)).toEqual({ ok: true });
    expect(await status(id)).toBe('refunded');
  });
});
