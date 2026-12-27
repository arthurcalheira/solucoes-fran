import { describe, expect, it, vi } from 'vitest';
import { fakeFetch, timeoutFetch } from '../../../tests/helpers/fake-fetch';
import { ExternalServiceError } from '@/lib/errors';
import { sendEmail } from './send';

const msg = { to: 'maria@example.com', subject: 'Oi', html: '<p>oi</p>', text: 'oi' };

describe('sendEmail', () => {
  it('envia pela API do Resend', async () => {
    const f = fakeFetch({ 'POST /emails': () => ({ body: { id: 'e1' } }) });
    await sendEmail({ apiKey: 'key', from: 'Loja <a@b.com>', fetch: f.fetch }, msg);
    expect(f.calls[0].url).toBe('https://api.resend.com/emails');
    expect(f.calls[0].headers.authorization).toBe('Bearer key');
    expect(f.calls[0].body).toEqual({ from: 'Loja <a@b.com>', to: ['maria@example.com'], subject: 'Oi', html: '<p>oi</p>', text: 'oi' });
  });

  it('sem chave não chama a API', async () => {
    const f = fakeFetch({});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await sendEmail({ apiKey: undefined, from: 'x', fetch: f.fetch }, msg);
    expect(f.calls).toHaveLength(0);
    warn.mockRestore();
  });

  it('em produção, sem a chave do Resend o envio falha (a reivindicação do e-mail volta para a fila) e não chama a API', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const f = fakeFetch({});
    try {
      await expect(sendEmail({ apiKey: undefined, from: 'x', fetch: f.fetch }, msg)).rejects.toThrow(/RESEND_API_KEY/);
      expect(f.calls).toHaveLength(0);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('fora de produção, sem a chave só avisa no log', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      await expect(sendEmail({ apiKey: undefined, from: 'x', fetch: fakeFetch({}).fetch }, msg)).resolves.toBeUndefined();
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
      vi.unstubAllEnvs();
    }
  });

  it('erro da API vira ExternalServiceError', async () => {
    const f = fakeFetch({ 'POST /emails': () => ({ status: 422, body: { message: 'bad' } }) });
    await expect(sendEmail({ apiKey: 'k', from: 'x', fetch: f.fetch }, msg)).rejects.toBeInstanceOf(ExternalServiceError);
  });

  it('chama o Resend com limite de 15 s e deixa o TimeoutError subir como está', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    const f = timeoutFetch();
    try {
      const error = await sendEmail({ apiKey: 'k', from: 'x', fetch: f.fetch }, msg).catch((e) => e);
      expect(error).toBe(f.error);
      expect(error).not.toBeInstanceOf(ExternalServiceError);
      expect(timeout).toHaveBeenCalledWith(15_000);
      expect(f.signals[0]).toBeInstanceOf(AbortSignal);
    } finally {
      timeout.mockRestore();
    }
  });
});
