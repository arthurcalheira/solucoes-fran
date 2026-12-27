import { meConfig } from '@/lib/config';
import { db } from '@/lib/db/client';
import { getMeAccessToken } from '@/lib/shipping/me-tokens';
import { MeNotConnectedError } from '@/lib/shipping/melhor-envio';

/**
 * Cron diário (vercel.json): mantém o Supabase acordado e renova o token do Melhor Envio
 * automaticamente antes de vencer (o refresh token expira se ficar 45 dias sem renovação).
 */
export async function GET() {
  const sql = db();
  try {
    await sql`select 1`;
  } catch (err) {
    console.error('[keepalive] banco indisponível', err);
    return Response.json({ ok: false, db: 'error' }, { status: 500 });
  }

  let me: 'ok' | 'disconnected' | 'unconfigured' | 'error' = 'ok';
  try {
    await getMeAccessToken(sql, meConfig());
  } catch (err) {
    if (err instanceof MeNotConnectedError) {
      me = 'disconnected';
      console.warn('[keepalive] Melhor Envio desconectado ou expirado. Reconecte em /painel/configuracoes.');
    } else if (err instanceof Error && err.message.startsWith('Variável de ambiente ausente:')) {
      me = 'unconfigured';
    } else {
      me = 'error';
      console.error('[keepalive] falha ao renovar Melhor Envio', err);
    }
  }

  return Response.json({ ok: true, db: 'ok', me });
}
