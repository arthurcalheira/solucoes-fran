import { emailConfig, requireEnv, siteUrl } from '@/lib/config';
import { db } from '@/lib/db/client';
import { sendEmail } from '@/lib/email/send';
import { verifyMeSignature } from '@/lib/shipping/melhor-envio';
import { handleMeWebhook, type MeWebhookPayload } from '@/lib/shipping/webhook';

export const maxDuration = 30;

export async function POST(req: Request) {
  // A assinatura é do corpo cru: lê antes de qualquer parse.
  const raw = await req.text();
  try {
    if (!verifyMeSignature(requireEnv('ME_CLIENT_SECRET'), raw, req.headers.get('x-me-signature'))) {
      return Response.json({ error: 'assinatura inválida' }, { status: 401 });
    }
    let payload: MeWebhookPayload;
    try {
      payload = JSON.parse(raw);
    } catch {
      return Response.json({ error: 'json inválido' }, { status: 400 });
    }
    const email = emailConfig();
    await handleMeWebhook({ sql: db(), sendEmail: (m) => sendEmail(email, m), siteUrl: siteUrl() }, payload);
    return Response.json({ ok: true });
  } catch (err) {
    console.error('[webhook me]', err);
    return Response.json({ error: 'falha ao processar' }, { status: 500 });
  }
}
