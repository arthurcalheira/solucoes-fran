import { describe, expect, it, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import { fakeFetch, timeoutFetch } from '../../../tests/helpers/fake-fetch';
import { ExternalServiceError } from '@/lib/errors';
import {
  MeUnauthenticatedError, addToCart, authorizeUrl, exchangeCode, getShipment, printLabels, quote, removeFromCart, verifyMeSignature,
  type MeConfig, type MeParty,
} from './melhor-envio';

const base = (fetchImpl: typeof fetch): MeConfig => ({
  env: 'sandbox', clientId: 'cid', clientSecret: 'secret', contactEmail: 'dev@example.com', fetch: fetchImpl,
});

describe('authorizeUrl / exchangeCode', () => {
  it('monta URL de autorização do sandbox com escopos', () => {
    const url = new URL(authorizeUrl(base(fetch), 'https://site/cb', 'st'));
    expect(url.origin).toBe('https://sandbox.melhorenvio.com.br');
    expect(url.pathname).toBe('/oauth/authorize');
    expect(url.searchParams.get('scope')).toContain('shipping-calculate');
    expect(url.searchParams.get('state')).toBe('st');
    expect(url.searchParams.get('response_type')).toBe('code');
  });

  it('troca code por tokens com expiração', async () => {
    const f = fakeFetch({
      'POST /oauth/token': () => ({ body: { access_token: 'a', refresh_token: 'r', expires_in: 2592000 } }),
    });
    const before = Date.now();
    const t = await exchangeCode(base(f.fetch), 'code-1', 'https://site/cb');
    expect(t.accessToken).toBe('a');
    expect(t.refreshToken).toBe('r');
    expect(t.expiresAt.getTime()).toBeGreaterThanOrEqual(before + 2592000_000);
    expect(f.calls[0].body).toMatchObject({ grant_type: 'authorization_code', code: 'code-1', client_id: 'cid' });
    expect(f.calls[0].headers['user-agent']).toBe('Desapegos da Fran (dev@example.com)');
  });
});

describe('quote', () => {
  const args = {
    fromCep: '01001000', toCep: '20040002',
    products: [{ id: 'p1', weightG: 400, heightCm: 10, widthCm: 20, lengthCm: 30, valueCents: 12990 }],
  };

  it('pede só PAC/SEDEX, usa custom_price e ignora serviço com erro', async () => {
    const f = fakeFetch({
      'POST /api/v2/me/shipment/calculate': () => ({
        body: [
          { id: 2, name: 'SEDEX', error: 'Serviço indisponível para o trecho.' },
          {
            id: 1, name: 'PAC', price: '25.00', custom_price: '23.50', delivery_time: 7, custom_delivery_time: 6,
            packages: [{ weight: '0.40', dimensions: { height: 10, width: 20, length: 30 } }],
          },
        ],
      }),
    });
    const r = await quote(base(f.fetch), 'tok', args);
    expect(r).toEqual([{
      serviceId: 1, service: 'pac', label: 'PAC', priceCents: 2350, days: 6,
      packages: [{ weightKg: 0.4, heightCm: 10, widthCm: 20, lengthCm: 30 }],
    }]);
    const body = f.calls[0].body;
    expect(body.services).toBe('1,2');
    expect(body.products[0]).toEqual({ id: 'p1', width: 20, height: 10, length: 30, weight: 0.4, insurance_value: 129.9, quantity: 1 });
    expect(f.calls[0].headers.authorization).toBe('Bearer tok');
  });

  it('descarta opção com preço malformado', async () => {
    const f = fakeFetch({
      'POST /api/v2/me/shipment/calculate': () => ({
        body: [
          { id: 1, name: 'PAC', price: 'abc', custom_price: 'abc', delivery_time: 5, packages: [] },
          {
            id: 2, name: 'SEDEX', custom_price: '40.00', custom_delivery_time: 2,
            packages: [{ weight: '0.40', dimensions: { height: 10, width: 20, length: 30 } }],
          },
        ],
      }),
    });
    const r = await quote(base(f.fetch), 'tok', args);
    expect(r.map((o) => o.serviceId)).toEqual([2]);
  });

  it('401 vira MeUnauthenticatedError; 500 vira ExternalServiceError', async () => {
    const u = fakeFetch({ 'POST /api/v2/me/shipment/calculate': () => ({ status: 401, body: { message: 'Unauthenticated.' } }) });
    await expect(quote(base(u.fetch), 'tok', args)).rejects.toBeInstanceOf(MeUnauthenticatedError);
    const e = fakeFetch({ 'POST /api/v2/me/shipment/calculate': () => ({ status: 500, body: {} }) });
    await expect(quote(base(e.fetch), 'tok', args)).rejects.toBeInstanceOf(ExternalServiceError);
  });
});

describe('etiqueta', () => {
  const party: MeParty = {
    name: 'Fran', phone: '11999999999', email: 'fran@example.com', document: '52998224725',
    address: 'Rua A', number: '10', complement: '', district: 'Centro', city: 'São Paulo', stateAbbr: 'SP', postalCode: '01001000',
  };

  it('insere no carrinho como envio não comercial com 1 volume', async () => {
    const f = fakeFetch({ 'POST /api/v2/me/cart': () => ({ status: 201, body: { id: 'me-1' } }) });
    const id = await addToCart(base(f.fetch), 'tok', {
      serviceId: 1, from: party, to: { ...party, name: 'Maria' },
      products: [{ name: 'Vestido midi', unitaryValueCents: 12990 }],
      volume: { weightKg: 0.4, heightCm: 10, widthCm: 20, lengthCm: 30 },
      insuranceCents: 12990, orderCode: 'DF-ABC234', orderUrl: 'https://site/painel/pedidos/x',
    });
    expect(id).toBe('me-1');
    const body = f.calls[0].body;
    expect(body.service).toBe(1);
    expect(body.from).toMatchObject({ document: '52998224725', state_abbr: 'SP', postal_code: '01001000', state_register: '' });
    expect(body.to.name).toBe('Maria');
    expect(body.products).toEqual([{ name: 'Vestido midi', quantity: 1, unitary_value: 129.9 }]);
    expect(body.volumes).toEqual([{ height: 10, width: 20, length: 30, weight: 0.4 }]);
    expect(body.options).toMatchObject({ insurance_value: 129.9, non_commercial: true, receipt: false, own_hand: false });
    expect(body.options.invoice).toBeUndefined();
  });

  it('imprime com link público e lê status da etiqueta', async () => {
    const f = fakeFetch({
      'POST /api/v2/me/shipment/print': () => ({ body: { url: 'https://me/print/1' } }),
      'GET /api/v2/me/orders/me-1': () => ({ body: { id: 'me-1', status: 'released', tracking: null } }),
    });
    expect(await printLabels(base(f.fetch), 'tok', ['me-1'])).toBe('https://me/print/1');
    expect(f.calls[0].body).toEqual({ mode: 'public', orders: ['me-1'] });
    expect(await getShipment(base(f.fetch), 'tok', 'me-1')).toEqual({ id: 'me-1', status: 'released', tracking: null });
  });
});

describe('verifyMeSignature', () => {
  it('confere HMAC-SHA256 base64 do corpo cru', () => {
    const raw = '{"event":"order.posted","data":{"id":"me-1"}}';
    const sig = createHmac('sha256', 'secret').update(raw).digest('base64');
    expect(verifyMeSignature('secret', raw, sig)).toBe(true);
    expect(verifyMeSignature('secret', raw + ' ', sig)).toBe(false);
    expect(verifyMeSignature('secret', raw, null)).toBe(false);
  });
});

describe('removeFromCart', () => {
  it('apaga o item do carrinho (204 sem corpo)', async () => {
    const f = fakeFetch({ 'DELETE /api/v2/me/cart/me-1': () => ({ status: 204 }) });
    await expect(removeFromCart(base(f.fetch), 'tok', 'me-1')).resolves.toBeUndefined();
    expect(f.calls).toHaveLength(1);
    expect(f.calls[0]).toMatchObject({ method: 'DELETE', headers: { authorization: 'Bearer tok' } });
    expect(f.calls[0].url).toBe('https://sandbox.melhorenvio.com.br/api/v2/me/cart/me-1');
  });

  it('item que não está no carrinho vira ExternalServiceError; o id vai escapado na URL', async () => {
    const f = fakeFetch({
      'DELETE /api/v2/me/cart/a%2Fb': () => ({ status: 400, body: { message: 'No query results for model [App\\Order].' } }),
    });
    await expect(removeFromCart(base(f.fetch), 'tok', 'a/b')).rejects.toBeInstanceOf(ExternalServiceError);
  });
});

describe('tempo limite', () => {
  it('chama o Melhor Envio com limite de 15 s e deixa o TimeoutError subir como está (não vira recusa)', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    const f = timeoutFetch();
    try {
      const error = await getShipment(base(f.fetch), 'tok', 'me-1').catch((e) => e);
      expect(error).toBe(f.error);
      expect(error).not.toBeInstanceOf(ExternalServiceError);
      expect(timeout).toHaveBeenCalledWith(15_000);
      expect(f.signals[0]).toBeInstanceOf(AbortSignal);
    } finally {
      timeout.mockRestore();
    }
  });
});
