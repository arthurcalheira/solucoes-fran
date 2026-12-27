import { json, type Sql } from './client';
import type { CategoryDefaults, Origin } from '@/lib/types';

export type MeTokens = { accessToken: string; refreshToken: string; expiresAt: Date };

export async function getSettings(sql: Sql) {
  const [s] = await sql`select origin, category_defaults, me_access_token, me_token_expires_at from settings where id = 1`;
  const origin = s.origin as Partial<Origin>;
  const rawDefaults = (s.category_defaults ?? {}) as Partial<CategoryDefaults>;
  return {
    origin: origin?.address?.cep ? (origin as Origin) : null,
    categoryDefaults: {
      conjuntos: { weightG: 450, heightCm: 10, widthCm: 20, lengthCm: 30 },
      ...rawDefaults,
    } as CategoryDefaults,
    meConnected: Boolean(s.me_access_token),
    meTokenExpiresAt: (s.me_token_expires_at as Date | null) ?? null,
  };
}

export async function getMeTokens(sql: Sql): Promise<MeTokens | null> {
  const [s] = await sql`select me_access_token, me_refresh_token, me_token_expires_at from settings where id = 1`;
  if (!s.me_access_token || !s.me_refresh_token || !s.me_token_expires_at) return null;
  return { accessToken: s.me_access_token, refreshToken: s.me_refresh_token, expiresAt: s.me_token_expires_at };
}

export async function saveMeTokens(sql: Sql, t: MeTokens): Promise<void> {
  await sql`
    update settings set me_access_token = ${t.accessToken}, me_refresh_token = ${t.refreshToken},
      me_token_expires_at = ${t.expiresAt}, updated_at = now()
    where id = 1`;
}

export async function updateOrigin(sql: Sql, origin: Origin): Promise<void> {
  await sql`update settings set origin = ${json(sql, origin)}::jsonb, updated_at = now() where id = 1`;
}

export async function updateCategoryDefaults(sql: Sql, defaults: CategoryDefaults): Promise<void> {
  await sql`update settings set category_defaults = ${json(sql, defaults)}::jsonb, updated_at = now() where id = 1`;
}
