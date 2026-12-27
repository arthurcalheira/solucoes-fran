import { randomBytes, timingSafeEqual } from 'node:crypto';

/** O `state` da autorização fica neste cookie, só nas rotas do Melhor Envio, por 10 minutos. */
export const ME_STATE_COOKIE = 'me_oauth_state';
export const ME_COOKIE_PATH = '/api/melhor-envio';
const STATE_MAX_AGE_SECONDS = 10 * 60;

export function newOauthState(): string {
  return randomBytes(32).toString('base64url');
}

export function stateCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    maxAge: STATE_MAX_AGE_SECONDS,
    path: ME_COOKIE_PATH,
  };
}

/** Compara em tempo constante; tamanhos diferentes já são "não" (`timingSafeEqual` lança nesse caso). */
export function statesMatch(expected: string | null | undefined, received: string | null | undefined): boolean {
  if (!expected || !received) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}
