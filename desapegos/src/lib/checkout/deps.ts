import { RESERVE_MINUTES, meConfig, mpConfig, siteUrl } from '@/lib/config';
import { db } from '@/lib/db/client';
import { createPreference } from '@/lib/payments/mercado-pago';
import { quote } from '@/lib/shipping/melhor-envio';
import { withMeToken } from '@/lib/shipping/me-tokens';
import type { CheckoutDeps } from './service';

export function checkoutDeps(): CheckoutDeps {
  const sql = db();
  const me = meConfig();
  return {
    sql,
    quote: (args) => withMeToken(sql, me, (token) => quote(me, token, args)),
    createPreference: (input) => createPreference(mpConfig(), input),
    siteUrl: siteUrl(),
    reserveMinutes: RESERVE_MINUTES,
  };
}
