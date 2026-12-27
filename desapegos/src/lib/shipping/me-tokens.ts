import type { Sql } from '@/lib/db/client';
import { getMeTokens, saveMeTokens } from '@/lib/db/settings-sql';
import { ExternalServiceError } from '@/lib/errors';
import { MeNotConnectedError, MeUnauthenticatedError, refreshTokens, type MeConfig } from './melhor-envio';

const REFRESH_MARGIN_MS = 3 * 24 * 60 * 60 * 1000;

async function refreshAndSave(sql: Sql, cfg: MeConfig, refreshToken: string): Promise<string> {
  try {
    const fresh = await refreshTokens(cfg, refreshToken);
    await saveMeTokens(sql, fresh);
    return fresh.accessToken;
  } catch (err) {
    if (err instanceof MeUnauthenticatedError) throw new MeNotConnectedError();
    if (err instanceof ExternalServiceError && (err.status === 400 || err.status === 403)) throw new MeNotConnectedError();
    throw err;
  }
}

export async function getMeAccessToken(sql: Sql, cfg: MeConfig, now = new Date()): Promise<string> {
  const t = await getMeTokens(sql);
  if (!t) throw new MeNotConnectedError();
  if (t.expiresAt.getTime() - now.getTime() > REFRESH_MARGIN_MS) return t.accessToken;
  return refreshAndSave(sql, cfg, t.refreshToken);
}

/** Roda `fn` com o token da Fran; se a API disser Unauthenticated, renova uma vez e repete. */
export async function withMeToken<T>(sql: Sql, cfg: MeConfig, fn: (token: string) => Promise<T>): Promise<T> {
  const token = await getMeAccessToken(sql, cfg);
  try {
    return await fn(token);
  } catch (err) {
    if (!(err instanceof MeUnauthenticatedError)) throw err;
    const t = await getMeTokens(sql);
    if (!t) throw new MeNotConnectedError();
    const fresh = await refreshAndSave(sql, cfg, t.refreshToken);
    try {
      return await fn(fresh);
    } catch (retryErr) {
      if (retryErr instanceof MeUnauthenticatedError) throw new MeNotConnectedError();
      throw retryErr;
    }
  }
}
