import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin';
import { meConfig, siteUrl } from '@/lib/config';
import { authorizeUrl } from '@/lib/shipping/melhor-envio';
import { ME_STATE_COOKIE, newOauthState, stateCookieOptions } from '@/lib/settings/oauth-state';
import { ME_REDIRECT_PATH } from '@/lib/settings/schema';

/** Começa a conexão: guarda um `state` novo no cookie e manda a Fran para a tela de autorização do Melhor Envio. */
export async function GET(request: NextRequest) {
  await requireAdmin();

  let to: string;
  const state = newOauthState();
  try {
    to = authorizeUrl(meConfig(), siteUrl() + ME_REDIRECT_PATH, state);
  } catch (error) {
    // Falta ME_CLIENT_ID, ME_CLIENT_SECRET, ME_CONTACT_EMAIL ou NEXT_PUBLIC_SITE_URL no servidor.
    console.error('melhor-envio/conectar: configuração ausente', error instanceof Error ? error.message : error);
    return NextResponse.redirect(new URL('/painel/configuracoes?me=erro&motivo=config', request.url));
  }

  (await cookies()).set(ME_STATE_COOKIE, state, stateCookieOptions());
  return NextResponse.redirect(to);
}
