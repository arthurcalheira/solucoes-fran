import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const DIR = '.devdb';
const PORT = 54329;

const fresh = !existsSync(DIR);
const db = await PGlite.create(`./${DIR}`);
if (fresh) {
  try {
    const dir = join('supabase', 'migrations');
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql') && !f.endsWith('.supabase.sql')).sort()) {
      await db.exec(readFileSync(join(dir, f), 'utf8'));
    }
    await db.exec(readFileSync(join('scripts', 'dev-seed.sql'), 'utf8'));
    console.log('banco local criado com dados de exemplo');
  } catch (err) {
    // Banco pela metade não se conserta sozinho na próxima subida: apaga para recriar do zero.
    await db.close();
    rmSync(DIR, { recursive: true, force: true });
    throw err;
  }
}

// Os exemplos de "reservada" e "vendida" do seed (sem pedido associado) vencem com o tempo:
// a reserva em 20 min e a vendida some da vitrine em 7 dias. Rearma a cada subida.
await db.exec(`
  update products set reserved_until = now() + interval '20 minutes'
   where status = 'reserved' and reserved_order_id is null and slug = 'saia-midi-plissada-verde-musgo';
  update products set sold_at = now() - interval '1 day'
   where status = 'sold' and sold_order_id is null and slug = 'vestido-curto-bordado';
`);

// O app abre até 5 conexões (src/lib/db/client.ts); o padrão do servidor é 1.
// As conexões são multiplexadas sobre uma sessão só: serve para ver páginas, não para testar concorrência.
const server = new PGLiteSocketServer({ db, port: PORT, host: '127.0.0.1', maxConnections: 10 });
await server.start();
console.log(`Postgres local em postgres://postgres:x@127.0.0.1:${PORT}/postgres (Ctrl+C para sair)`);

async function shutdown() {
  await server.stop();
  await db.close();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
