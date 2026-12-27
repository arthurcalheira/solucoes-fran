import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer } from '../../../tests/helpers/factories';
import { getMeTokens, getSettings, saveMeTokens, updateCategoryDefaults, updateOrigin } from './settings-sql';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

describe('settings', () => {
  it('começa sem origem, com pesos padrão e sem Melhor Envio', async () => {
    const s = await getSettings(t.sql);
    expect(s.origin).toBeNull();
    expect(s.categoryDefaults.vestidos).toEqual({ weightG: 400, heightCm: 10, widthCm: 20, lengthCm: 30 });
    expect(s.meConnected).toBe(false);
    expect(await getMeTokens(t.sql)).toBeNull();
  });

  it('salva origem, pesos e tokens', async () => {
    const origin = { name: 'Fran', cpf: '52998224725', phone: '11999999999', email: 'fran@example.com', address: customer.address };
    await updateOrigin(t.sql, origin);
    const s0 = await getSettings(t.sql);
    await updateCategoryDefaults(t.sql, { ...s0.categoryDefaults, blusas: { weightG: 150, heightCm: 5, widthCm: 20, lengthCm: 25 } });
    const expiresAt = new Date('2026-12-01T00:00:00Z');
    await saveMeTokens(t.sql, { accessToken: 'a', refreshToken: 'r', expiresAt });

    const s = await getSettings(t.sql);
    expect(s.origin).toEqual(origin);
    expect(s.categoryDefaults.blusas.weightG).toBe(150);
    expect(s.meConnected).toBe(true);
    expect(await getMeTokens(t.sql)).toEqual({ accessToken: 'a', refreshToken: 'r', expiresAt });
  });
});
