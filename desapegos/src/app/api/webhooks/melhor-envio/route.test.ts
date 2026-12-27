import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHmac } from 'node:crypto';

const h = vi.hoisted(() => ({ handle: vi.fn(async (_deps: unknown, _payload: unknown) => {}) }));

vi.mock('@/lib/db/client', () => ({ db: () => ({}) }));
vi.mock('@/lib/email/send', () => ({ sendEmail: vi.fn(async () => {}) }));
vi.mock('@/lib/shipping/webhook', () => ({ handleMeWebhook: h.handle }));

import { POST, maxDuration } from './route';

const SECRET = 'segredo-de-teste';
const saved = { secret: process.env.ME_CLIENT_SECRET, site: process.env.NEXT_PUBLIC_SITE_URL };
const sign = (body: string) => createHmac('sha256', SECRET).update(body).digest('base64');
const call = (body: string, signature?: string) =>
  POST(new Request('https://site/api/webhooks/melhor-envio', {
    method: 'POST',
    body,
    headers: signature ? { 'content-type': 'application/json', 'x-me-signature': signature } : { 'content-type': 'application/json' },
  }));

const PAYLOAD = JSON.stringify({ event: 'order.posted', data: { id: 'me-1', tracking: 'AB123BR' } });

beforeEach(() => {
  process.env.ME_CLIENT_SECRET = SECRET;
  process.env.NEXT_PUBLIC_SITE_URL = 'https://site';
  h.handle.mockReset();
  h.handle.mockImplementation(async () => {});
});
afterAll(() => {
  process.env.ME_CLIENT_SECRET = saved.secret;
  process.env.NEXT_PUBLIC_SITE_URL = saved.site;
});

describe('POST /api/webhooks/melhor-envio', () => {
  it('declara 30 s de duração máxima para a função', () => {
    expect(maxDuration).toBe(30);
  });

  it('sem o segredo configurado responde 500 em vez de estourar, e não processa nada', async () => {
    delete process.env.ME_CLIENT_SECRET;
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await call(PAYLOAD, sign(PAYLOAD));
    expect(res.status).toBe(500);
    expect(errors).toHaveBeenCalled();
    expect(h.handle).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it('assinatura ausente, errada ou de outro corpo: 401', async () => {
    expect((await call(PAYLOAD)).status).toBe(401);
    expect((await call(PAYLOAD, sign(`${PAYLOAD} `))).status).toBe(401);
    expect((await call(JSON.stringify(JSON.parse(PAYLOAD), null, 1), sign(PAYLOAD))).status).toBe(401);
    expect(h.handle).not.toHaveBeenCalled();
  });

  it('assinada: processa o corpo e responde 200; JSON inválido assinado: 400', async () => {
    const res = await call(PAYLOAD, sign(PAYLOAD));
    expect(res.status).toBe(200);
    expect(h.handle).toHaveBeenCalledTimes(1);
    expect(h.handle.mock.calls[0][1]).toEqual(JSON.parse(PAYLOAD));
    expect((await call('{nao-json', sign('{nao-json'))).status).toBe(400);
  });

  it('falha ao processar: 500 registrado', async () => {
    h.handle.mockRejectedValueOnce(new Error('banco fora do ar'));
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await call(PAYLOAD, sign(PAYLOAD))).status).toBe(500);
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
  });
});
