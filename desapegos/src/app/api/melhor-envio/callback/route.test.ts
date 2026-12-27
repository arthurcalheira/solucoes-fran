import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { createTestDb, type TestDb } from '../../../../../tests/helpers/db';
import { getMeTokens } from '@/lib/db/settings-sql';
import { ExternalServiceError } from '@/lib/errors';

const h = vi.hoisted(() => ({
  sql: null as unknown,
  admin: true,
  jar: new Map<string, string>(),
  deleted: [] as unknown[],
  exchange: vi.fn(),
  failSave: false,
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
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (h.jar.has(name) ? { name, value: h.jar.get(name)! } : undefined),
    delete: (arg: unknown) => {
      h.deleted.push(arg);
      h.jar.delete(typeof arg === 'string' ? arg : (arg as { name: string }).name);
    },
  }),
}));
vi.mock('@/lib/db/client', async (original) => ({ ...(await original<typeof import('@/lib/db/client')>()), db: () => h.sql }));
vi.mock('@/lib/db/settings-sql', async (original) => {
  const real = await original<typeof import('@/lib/db/settings-sql')>();
  return {
    ...real,
    saveMeTokens: async (...args: Parameters<typeof real.saveMeTokens>) => {
      if (h.failSave) throw new Error('banco fora do ar');
      return real.saveMeTokens(...args);
    },
  };
});
vi.mock('@/lib/shipping/melhor-envio', async (original) => ({
  ...(await original<typeof import('@/lib/shipping/melhor-envio')>()),
  exchangeCode: (...args: unknown[]) => h.exchange(...args),
}));

import { GET } from './route';

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
  h.sql = t.sql;
});
afterAll(async () => { await t.close(); });

const STATE = 'A'.repeat(43);
const TOKENS = { accessToken: 'ACESSO-secreto-123', refreshToken: 'RENOVA-secreto-456', expiresAt: new Date('2026-11-07T12:00:00Z') };

beforeEach(async () => {
  await t.reset();
  h.admin = true;
  h.jar.clear();
  h.deleted = [];
  h.failSave = false;
  h.exchange.mockReset();
  h.exchange.mockResolvedValue(TOKENS);
  h.jar.set('me_oauth_state', STATE);
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://desapegos.example.com');
  vi.stubEnv('ME_ENV', 'sandbox');
  vi.stubEnv('ME_CLIENT_ID', '1234');
  vi.stubEnv('ME_CLIENT_SECRET', 'segredo-do-app');
  vi.stubEnv('ME_CONTACT_EMAIL', 'fran@example.com');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const call = (query: Record<string, string>) =>
  GET(new NextRequest(`http://localhost:3000/api/melhor-envio/callback?${new URLSearchParams(query)}`));

/** Para onde a resposta manda o navegador: sempre dentro do painel, nunca uma página de erro. */
function where(res: Response) {
  expect(res.status).toBe(307);
  const url = new URL(res.headers.get('location')!);
  expect(url.pathname).toBe('/painel/configuracoes');
  return url.search;
}

describe('GET /api/melhor-envio/callback', () => {
  it('sem sessão de admin não troca o código nem grava nada', async () => {
    h.admin = false;
    await expect(call({ code: 'abc', state: STATE })).rejects.toThrow('redirect:/painel/login');
    expect(h.exchange).not.toHaveBeenCalled();
    expect(await getMeTokens(t.sql)).toBeNull();
  });

  it('state certo: troca o código, grava os tokens, apaga o cookie e volta com ?me=ok', async () => {
    const res = await call({ code: 'codigo-1', state: STATE });
    expect(where(res)).toBe('?me=ok');
    expect(h.exchange).toHaveBeenCalledTimes(1);
    const [cfg, code, redirectUri] = h.exchange.mock.calls[0];
    expect(cfg).toMatchObject({ env: 'sandbox', clientId: '1234' });
    expect(code).toBe('codigo-1');
    expect(redirectUri).toBe('https://desapegos.example.com/api/melhor-envio/callback');

    expect(await getMeTokens(t.sql)).toEqual(TOKENS);
    expect(h.deleted).toEqual([{ name: 'me_oauth_state', path: '/api/melhor-envio' }]);
    expect(h.jar.has('me_oauth_state')).toBe(false);
    expect(res.headers.get('location')).not.toContain('ACESSO');
    expect(res.headers.get('location')).not.toContain('RENOVA');
  });

  it('state ausente, errado ou de outro tamanho: recusa sem tocar no Melhor Envio', async () => {
    for (const received of [undefined, '', 'B'.repeat(43), STATE.slice(1), `${STATE}A`]) {
      h.jar.set('me_oauth_state', STATE);
      const res = await call(received === undefined ? { code: 'x' } : { code: 'x', state: received });
      expect(where(res)).toBe('?me=erro&motivo=state');
    }
    expect(h.exchange).not.toHaveBeenCalled();
    expect(await getMeTokens(t.sql)).toBeNull();
  });

  it('sem cookie (expirou ou outro navegador): recusa, mesmo com state na URL', async () => {
    h.jar.clear();
    const res = await call({ code: 'x', state: STATE });
    expect(where(res)).toBe('?me=erro&motivo=state');
    expect(h.exchange).not.toHaveBeenCalled();
  });

  it('o state vale uma vez só: o cookie sai mesmo quando a conexão é recusada', async () => {
    await call({ code: 'x', state: 'B'.repeat(43) });
    expect(h.jar.has('me_oauth_state')).toBe(false);
  });

  it('Fran cancelou no Melhor Envio: volta com o motivo "negado"', async () => {
    const res = await call({ error: 'access_denied', state: STATE });
    expect(where(res)).toBe('?me=erro&motivo=negado');
    expect(h.exchange).not.toHaveBeenCalled();
    expect(h.jar.has('me_oauth_state')).toBe(false);
  });

  it('volta sem código: motivo "troca", nada gravado', async () => {
    const res = await call({ state: STATE });
    expect(where(res)).toBe('?me=erro&motivo=troca');
    expect(h.exchange).not.toHaveBeenCalled();
  });

  it('Melhor Envio recusa o código: motivo "troca", nada gravado, e o erro não vaza os dados da conexão', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    h.exchange.mockRejectedValue(new ExternalServiceError('melhor_envio', 400, { message: 'invalid code', access_token: 'VAZOU-no-corpo' }));
    const res = await call({ code: 'velho', state: STATE });
    expect(where(res)).toBe('?me=erro&motivo=troca');
    expect(await getMeTokens(t.sql)).toBeNull();
    expect(h.jar.has('me_oauth_state')).toBe(false);
    expect(JSON.stringify(log.mock.calls)).not.toContain('VAZOU');
    expect(JSON.stringify(log.mock.calls)).not.toContain('segredo-do-app');
  });

  it('falha de rede na troca também volta para as configurações', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    h.exchange.mockRejectedValue(new TypeError('fetch failed'));
    expect(where(await call({ code: 'x', state: STATE }))).toBe('?me=erro&motivo=troca');
  });

  it('banco fora do ar ao gravar: motivo "gravar", sem mostrar nem registrar os tokens', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    h.failSave = true;
    const res = await call({ code: 'x', state: STATE });
    expect(where(res)).toBe('?me=erro&motivo=gravar');
    expect(JSON.stringify(log.mock.calls)).not.toContain('ACESSO');
    expect(JSON.stringify(log.mock.calls)).not.toContain('RENOVA');
  });

  it('sem as chaves do aplicativo no servidor: motivo "config", sem erro 500', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('ME_CLIENT_SECRET', '');
    expect(where(await call({ code: 'x', state: STATE }))).toBe('?me=erro&motivo=config');
    expect(h.exchange).not.toHaveBeenCalled();
  });

  it('não repete o que veio na URL (nem o código) na resposta', async () => {
    const res = await call({ code: '<script>alert(1)</script>', state: 'B'.repeat(43), extra: 'x' });
    expect(res.headers.get('location')).not.toContain('script');
    expect(res.headers.get('location')).not.toContain('extra');
  });
});
