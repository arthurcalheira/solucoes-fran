import postgres from 'postgres';
import { requireEnv } from '@/lib/config';

export type Sql = postgres.Sql;

const globalForDb = globalThis as unknown as { __sql?: Sql };

export function db(): Sql {
  globalForDb.__sql ??= postgres(requireEnv('DATABASE_URL'), {
    prepare: false, // obrigatório no transaction pooler do Supabase
    max: 5,
    idle_timeout: 20,
    onnotice: () => {},
  });
  return globalForDb.__sql;
}

export function json(sql: Sql, value: unknown) {
  return sql.json(value as postgres.JSONValue);
}
