import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin';
import { meConfig, siteUrl } from '@/lib/config';
import { db } from '@/lib/db/client';
import { saveMeTokens } from '@/lib/db/settings-sql';
import { ExternalServiceError } from '@/lib/errors';
import { exchangeCode, type MeConfig } from '@/lib/shipping/melhor-envio';
import { ME_COOKIE_PATH, ME_STATE_COOKIE, statesMatch } from '@/lib/settings/oauth-state';
import { ME_REDIRECT_PATH } from '@/lib/settings/schema';

/** O que a tela de configurações sabe explicar. O motivo é um código curto: nada do que veio na URL é repetido. */
type Reason = 'state' | 'negado' | 'config' | 'troca' | 'gravar';

/** Nunca registra a mensagem do erro do Melhor Envio: ela traz o corpo da resposta, que pode ter os tokens. */
function describe(error: unknown): string {
  if (error instanceof ExternalServiceError) return `${error.service} respondeu ${error.status}`;
  return error instanceof Error ? error.constructor.name : 'erro desconhecido';
}

/** Volta do Melhor Envio: confere o `state`, troca o código pelos tokens e guarda. Falhas voltam para as configurações. */
export async function GET(request: NextRequest) {
  await requireAdmin();

  const store = await cookies();
  const expected = store.get(ME_STATE_COOKIE)?.value;
  // O state vale uma vez só: sai agora, seja qual for o resultado.
  store.delete({ name: ME_STATE_COOKIE, path: ME_COOKIE_PATH });

  const back = (query: string) => NextResponse.redirect(new URL(`/painel/configuracoes?${query}`, request.url));
  const fail = (reason: Reason) => back(`me=erro&motivo=${reason}`);

  const params = request.nextUrl.searchParams;
  if (!statesMatch(expected, params.get('state'))) return fail('state');
  if (params.get('error')) return fail('negado');
  const code = params.get('code');
  if (!code) return fail('troca');

  let cfg: MeConfig;
  let redirectUri: string;
  try {
    cfg = meConfig();
    redirectUri = siteUrl() + ME_REDIRECT_PATH;
  } catch (error) {
    console.error('melhor-envio/callback: configuração ausente', error instanceof Error ? error.message : error);
    return fail('config');
  }

  let tokens: Awaited<ReturnType<typeof exchangeCode>>;
  try {
    tokens = await exchangeCode(cfg, code, redirectUri);
  } catch (error) {
    console.error('melhor-envio/callback: troca do código falhou:', describe(error));
    return fail('troca');
  }

  try {
    await saveMeTokens(db(), tokens);
  } catch (error) {
    console.error('melhor-envio/callback: gravação dos tokens falhou:', describe(error));
    return fail('gravar');
  }

  return back('me=ok');
}
