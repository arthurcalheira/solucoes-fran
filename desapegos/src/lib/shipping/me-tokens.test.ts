import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { fakeFetch } from '../../../tests/helpers/fake-fetch';
import { ExternalServiceError } from '@/lib/errors';
import { getMeTokens, saveMeTokens } from '@/lib/db/settings-sql';
import { MeNotConnectedError, MeUnauthenticatedError, type MeConfig } from './melhor-envio';
import { getMeAccessToken, withMeToken } from './me-tokens';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

const DAY = 86_400_000;
const cfg = (f: typeof fetch): MeConfig => ({ env: 'sandbox', clientId: 'c', clientSecret: 's', contactEmail: 'd@e.com', fetch: f });
const refreshOk = () => fakeFetch({
  'POST /oauth/token': () => ({ body: { access_token: 'novo', refresh_token: 'novo-r', expires_in: 30 * 86400 } }),
});

describe('getMeAccessToken', () => {
  it('sem conexão lança MeNotConnectedError', async () => {
    await expect(getMeAccessToken(t.sql, cfg(fetch))).rejects.toBeInstanceOf(MeNotConnectedError);
  });

  it('usa token válido sem chamar a API', async () => {
    await saveMeTokens(t.sql, { accessToken: 'a', refreshToken: 'r', expiresAt: new Date(Date.now() + 20 * DAY) });
    const f = refreshOk();
    expect(await getMeAccessToken(t.sql, cfg(f.fetch))).toBe('a');
    expect(f.calls).toHaveLength(0);
  });

  it('renova quando faltam menos de 3 dias e salva', async () => {
    await saveMeTokens(t.sql, { accessToken: 'a', refreshToken: 'r', expiresAt: new Date(Date.now() + 1 * DAY) });
    const f = refreshOk();
    expect(await getMeAccessToken(t.sql, cfg(f.fetch))).toBe('novo');
    expect(f.calls[0].body).toMatchObject({ grant_type: 'refresh_token', refresh_token: 'r' });
    expect((await getMeTokens(t.sql))?.refreshToken).toBe('novo-r');
  });
});

describe('withMeToken', () => {
  it('em Unauthenticated renova uma vez e repete', async () => {
    await saveMeTokens(t.sql, { accessToken: 'a', refreshToken: 'r', expiresAt: new Date(Date.now() + 20 * DAY) });
    const f = refreshOk();
    const seen: string[] = [];
    const r = await withMeToken(t.sql, cfg(f.fetch), async (token) => {
      seen.push(token);
      if (token === 'a') throw new MeUnauthenticatedError();
      return 'ok';
    });
    expect(r).toBe('ok');
    expect(seen).toEqual(['a', 'novo']);
  });

  it('se a renovação falhar, pede reconexão', async () => {
    await saveMeTokens(t.sql, { accessToken: 'a', refreshToken: 'r', expiresAt: new Date(Date.now() + 20 * DAY) });
    const f = fakeFetch({ 'POST /oauth/token': () => ({ status: 401, body: { message: 'revogado' } }) });
    await expect(
      withMeToken(t.sql, cfg(f.fetch), async () => { throw new MeUnauthenticatedError(); }),
    ).rejects.toBeInstanceOf(MeNotConnectedError);
  });

  it('segunda falha de autenticação após renovar pede reconexão', async () => {
    await saveMeTokens(t.sql, { accessToken: 'a', refreshToken: 'r', expiresAt: new Date(Date.now() + 20 * DAY) });
    const f = refreshOk();
    let calls = 0;
    await expect(
      withMeToken(t.sql, cfg(f.fetch), async () => { calls++; throw new MeUnauthenticatedError(); }),
    ).rejects.toBeInstanceOf(MeNotConnectedError);
    expect(calls).toBe(2);
  });

  it('indisponibilidade temporária na renovação não pede reconexão', async () => {
    await saveMeTokens(t.sql, { accessToken: 'a', refreshToken: 'r', expiresAt: new Date(Date.now() + 20 * DAY) });
    const f = fakeFetch({ 'POST /oauth/token': () => ({ status: 503, body: {} }) });
    await expect(
      withMeToken(t.sql, cfg(f.fetch), async () => { throw new MeUnauthenticatedError(); }),
    ).rejects.toBeInstanceOf(ExternalServiceError);
  });
});
