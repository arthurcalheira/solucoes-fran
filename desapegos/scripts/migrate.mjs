import postgres from 'postgres';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const url = process.env.DATABASE_URL_MIGRATIONS ?? process.env.DATABASE_URL;
if (!url) {
  console.error('Defina DATABASE_URL_MIGRATIONS (session pooler do Supabase) no .env.local');
  process.exit(1);
}

const dir = join(process.cwd(), 'supabase', 'migrations');
const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
await sql`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
const applied = new Set((await sql`select name from schema_migrations`).map((r) => r.name));

for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
  if (applied.has(file)) continue;
  await sql.begin(async (tx) => {
    await tx.unsafe(readFileSync(join(dir, file), 'utf8'));
    await tx`insert into schema_migrations (name) values (${file})`;
  });
  console.log('aplicada', file);
}
await sql.end();
