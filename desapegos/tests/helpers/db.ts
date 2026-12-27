import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import postgres from 'postgres';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MIGRATIONS_DIR = join(process.cwd(), 'supabase', 'migrations');

export type TestDb = { sql: postgres.Sql; reset: () => Promise<void>; close: () => Promise<void> };

export async function createTestDb(): Promise<TestDb> {
  const pg = await PGlite.create();
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql') && !f.endsWith('.supabase.sql'))
    .sort();
  for (const f of files) await pg.exec(readFileSync(join(MIGRATIONS_DIR, f), 'utf8'));

  let server: PGLiteSocketServer | undefined;
  let port = 0;
  for (let attempt = 0; attempt < 5 && !server; attempt++) {
    port = 40000 + Math.floor(Math.random() * 20000);
    const candidate = new PGLiteSocketServer({ db: pg, port, host: '127.0.0.1' });
    try {
      await candidate.start();
      server = candidate;
    } catch {
      // porta ocupada: tenta outra
    }
  }
  if (!server) throw new Error('não consegui abrir porta para o PGlite');

  const sql = postgres({
    host: '127.0.0.1', port, database: 'postgres', username: 'postgres', password: 'x',
    max: 1, prepare: false, onnotice: () => {},
  });

  return {
    sql,
    reset: async () => {
      await sql`truncate order_items, orders, product_videos, product_photos, products cascade`;
      await sql`update settings set origin = '{}'::jsonb, me_access_token = null, me_refresh_token = null, me_token_expires_at = null`;
    },
    close: async () => {
      await sql.end();
      await server!.stop();
      await pg.close();
    },
  };
}
