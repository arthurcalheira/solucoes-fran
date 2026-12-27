import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb, type TestDb } from '../../../../../tests/helpers/db';
import { getMeTokens, saveMeTokens } from '@/lib/db/settings-sql';

const h = vi.hoisted(() => ({
  sql: null as unknown,
  fetchImpl: null as null | typeof fetch,
}));

vi.mock('@/lib/db/client', async (original) => ({ ...(await original<typeof import('@/lib/db/client')>()), db: () => h.sql }));
vi.mock('@/lib/config', () => ({
  meConfig: () => ({
    env: 'sandbox' as const,
    clientId: 'c',
    clientSecret: 's',
    contactEmail: 'd@e.com',
    fetch: (input: RequestInfo | URL, init?: RequestInit) => h.fetchImpl!(input, init),
  }),
}));

import { GET } from './route';

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
  h.sql = t.sql;
});
afterAll(async () => { await t.close(); });
beforeEach(async () => {
  await t.reset();
  h.fetchImpl = null;
});

describe('GET /api/cron/keepalive', () => {
  it('devolve disconnected quando não há token do Melhor Envio', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, db: 'ok', me: 'disconnected' });
    warn.mockRestore();
  });

  it('renova o token do Melhor Envio quando está perto de vencer e salva o novo par', async () => {
    await saveMeTokens(t.sql, {
      accessToken: 'velho',
      refreshToken: 'ref-velho',
      expiresAt: new Date(Date.now() + 60_000),
    });
    h.fetchImpl = async () =>
      new Response(JSON.stringify({ access_token: 'novo', refresh_token: 'ref-novo', expires_in: 30 * 86400 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });

    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, db: 'ok', me: 'ok' });
    expect((await getMeTokens(t.sql))?.accessToken).toBe('novo');
  });
});
