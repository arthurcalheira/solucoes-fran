import { describe, expect, it, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import { fakeFetch, timeoutFetch } from '../../../tests/helpers/fake-fetch';
import { ExternalServiceError } from '@/lib/errors';
import { createPreference, getPayment, mpDate, refundPayment, verifyMpSignature } from './mercado-pago';

const input = {
  orderId: '0b8a2f7e-3c1d-4e5f-9a6b-7c8d9e0f1a2b',
  code: 'DF-ABC234',
  items: [{ id: 'p1', title: 'Vestido midi', unitPriceCents: 12990 }],
  shippingCents: 2350,
  shippingLabel: 'PAC',
  payer: { name: 'Maria Silva', email: 'maria@example.com', cpf: '52998224725' },
  expiresAt: new Date('2026-09-26T15:30:00.000Z'),
  siteUrl: 'https://desapegos.cuponsdafran.com.br',
};

describe('mpDate', () => {
  it('formata em horário de Brasília', () => {
    expect(mpDate(new Date('2026-09-26T15:30:00.000Z'))).toBe('2026-09-26T12:30:00.000-03:00');
  });
});

describe('createPreference', () => {
  it('monta itens + frete, exclui boleto e expira junto com a reserva', async () => {
    const f = fakeFetch({
      'POST /checkout/preferences': () => ({ status: 201, body: { id: 'pref-1', init_point: 'https://mp/checkout/pref-1' } }),
    });
    const r = await createPreference({ accessToken: 'TOKEN', fetch: f.fetch }, input);
    expect(r).toEqual({ id: 'pref-1', initPoint: 'https://mp/checkout/pref-1' });

    const { body, headers } = f.calls[0];
    expect(headers.authorization).toBe('Bearer TOKEN');
    expect(headers['x-idempotency-key']).toBe(input.orderId);
    expect(body.items).toEqual([
      { id: 'p1', title: 'Vestido midi', quantity: 1, unit_price: 129.9, currency_id: 'BRL' },
      { id: 'frete', title: 'Frete Correios PAC', quantity: 1, unit_price: 23.5, currency_id: 'BRL' },
    ]);
    expect(body.external_reference).toBe(input.orderId);
    expect(body.payer).toEqual({ name: 'Maria Silva', email: 'maria@example.com', identification: { type: 'CPF', number: '52998224725' } });
    expect(body.payment_methods.excluded_payment_types).toEqual([{ id: 'ticket' }, { id: 'atm' }]);
    expect(body.back_urls.success).toBe('https://desapegos.cuponsdafran.com.br/pedido/DF-ABC234');
    expect(body.auto_return).toBe('approved');
    expect(body.expires).toBe(true);
    expect(body.expiration_date_to).toBe('2026-09-26T12:30:00.000-03:00');
    expect(body.date_of_expiration).toBe('2026-09-26T12:30:00.000-03:00');
    expect(body.notification_url).toBeUndefined();
  });

  it('erro do MP vira ExternalServiceError', async () => {
    const f = fakeFetch({ 'POST /checkout/preferences': () => ({ status: 400, body: { message: 'bad' } }) });
    await expect(createPreference({ accessToken: 'T', fetch: f.fetch }, input)).rejects.toBeInstanceOf(ExternalServiceError);
  });

  it('resposta 2xx sem id ou sem init_point (texto) vira ExternalServiceError, para o checkout soltar a reserva', async () => {
    for (const body of [{ id: 'x' }, { init_point: 'https://mp/x' }, { id: 7, init_point: 'https://mp/x' }, { id: 'x', init_point: '' }, {}, null]) {
      const f = fakeFetch({ 'POST /checkout/preferences': () => ({ status: 201, body }) });
      const err = await createPreference({ accessToken: 'T', fetch: f.fetch }, input).catch((e) => e);
      expect(err).toBeInstanceOf(ExternalServiceError);
      expect(err).toMatchObject({ service: 'mercado_pago', status: 201, body });
    }
  });
});

describe('tempo limite', () => {
  it('chama o Mercado Pago com limite de 15 s e deixa o TimeoutError subir como está', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    const f = timeoutFetch();
    try {
      await expect(getPayment({ accessToken: 'T', fetch: f.fetch }, '123')).rejects.toBe(f.error);
      await expect(createPreference({ accessToken: 'T', fetch: f.fetch }, input)).rejects.toBe(f.error);
      expect(timeout).toHaveBeenCalledWith(15_000);
      expect(f.signals).toHaveLength(2);
      for (const signal of f.signals) expect(signal).toBeInstanceOf(AbortSignal);
    } finally {
      timeout.mockRestore();
    }
  });
});

describe('getPayment / refundPayment', () => {
  it('lê status e external_reference', async () => {
    const f = fakeFetch({
      'GET /v1/payments/123': () => ({ body: { id: 123, status: 'approved', external_reference: 'order-1' } }),
    });
    expect(await getPayment({ accessToken: 'T', fetch: f.fetch }, '123')).toEqual({
      id: '123', status: 'approved', externalReference: 'order-1',
    });
  });

  it('estorna com chave de idempotência', async () => {
    const f = fakeFetch({ 'POST /v1/payments/123/refunds': () => ({ status: 201, body: { id: 999 } }) });
    expect(await refundPayment({ accessToken: 'T', fetch: f.fetch }, '123')).toEqual({ id: '999' });
    expect(f.calls[0].headers['x-idempotency-key']).toBe('refund-123');
  });
});

describe('verifyMpSignature', () => {
  const secret = 'segredo';
  const sign = (manifest: string) => createHmac('sha256', secret).update(manifest).digest('hex');

  it('aceita assinatura válida no formato id;request-id;ts', () => {
    const v1 = sign('id:123456;request-id:req-1;ts:1742505638683;');
    expect(verifyMpSignature({ secret, xSignature: `ts=1742505638683,v1=${v1}`, xRequestId: 'req-1', dataId: '123456' })).toBe(true);
  });

  it('usa data.id em minúsculas quando alfanumérico', () => {
    const v1 = sign('id:abc123;request-id:req-1;ts:1;');
    expect(verifyMpSignature({ secret, xSignature: `ts=1,v1=${v1}`, xRequestId: 'req-1', dataId: 'ABC123' })).toBe(true);
  });

  it('rejeita segredo errado, header ausente ou malformado', () => {
    const v1 = createHmac('sha256', 'outro').update('id:1;request-id:r;ts:1;').digest('hex');
    expect(verifyMpSignature({ secret, xSignature: `ts=1,v1=${v1}`, xRequestId: 'r', dataId: '1' })).toBe(false);
    expect(verifyMpSignature({ secret, xSignature: null, xRequestId: 'r', dataId: '1' })).toBe(false);
    expect(verifyMpSignature({ secret, xSignature: 'lixo', xRequestId: 'r', dataId: '1' })).toBe(false);
  });
});
