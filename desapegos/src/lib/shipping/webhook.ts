import type { Sql } from '@/lib/db/client';
import { markDeliveredByShipment, markPostedByShipment, setTrackingByShipment } from '@/lib/db/admin-orders-sql';
import type { EmailMessage } from '@/lib/email/templates';
import { sendTrackingEmailOnce } from './labels';

type Deps = { sql: Sql; sendEmail: (m: EmailMessage) => Promise<void>; siteUrl: string };

export type MeWebhookPayload = {
  event: string;
  data: { id: string; tracking?: string | null; posted_at?: string | null; delivered_at?: string | null };
};

/** Data do aviso; ausente ou ilegível vira agora (nunca uma data inválida no banco). */
function when(s: unknown): Date {
  const d = typeof s === 'string' && s ? new Date(s) : null;
  return d && !Number.isNaN(d.getTime()) ? d : new Date();
}

export async function handleMeWebhook(deps: Deps, payload: MeWebhookPayload): Promise<void> {
  // O corpo vem de fora: só segue com um envio identificado por texto.
  const data = payload?.data;
  if (!data || typeof data.id !== 'string' || data.id === '') return;
  const tracking = typeof data.tracking === 'string' && data.tracking ? data.tracking : null;

  // O rastreio vem em qualquer aviso e nunca se perde: grava (em qualquer situação do pedido) e avisa a compradora antes de mexer na situação.
  if (tracking) {
    const orderId = await setTrackingByShipment(deps.sql, data.id, tracking);
    if (orderId) await sendTrackingEmailOnce(deps, orderId);
  }

  if (payload.event === 'order.posted') {
    const posted = await markPostedByShipment(deps.sql, data.id, tracking, when(data.posted_at));
    // Aviso sem rastreio: o código já gravado pode estar com o e-mail pendente (envio anterior falhou); a postagem tenta de novo.
    if (posted && !tracking) await sendTrackingEmailOnce(deps, posted);
  } else if (payload.event === 'order.delivered') {
    await markDeliveredByShipment(deps.sql, data.id, when(data.delivered_at));
  }
}
