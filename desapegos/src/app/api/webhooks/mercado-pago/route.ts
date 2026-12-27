import { emailConfig, franEmail, mpConfig, requireEnv, siteUrl } from '@/lib/config';
import { db } from '@/lib/db/client';
import { sendEmail } from '@/lib/email/send';
import { getPayment, verifyMpSignature } from '@/lib/payments/mercado-pago';
import { handlePaymentNotification } from '@/lib/payments/webhook';

export const maxDuration = 30;

export async function POST(req: Request) {
  const url = new URL(req.url);
  const body = (await req.json().catch(() => ({}))) as { type?: string; data?: { id?: string | number } };
  const type = url.searchParams.get('type') ?? body.type;
  const queryId = url.searchParams.get('data.id');
  const dataId = queryId ?? (body.data?.id != null ? String(body.data.id) : null);
  if (type !== 'payment' || !dataId) return Response.json({ ignored: true });

  const valid = verifyMpSignature({
    secret: requireEnv('MP_WEBHOOK_SECRET'),
    xSignature: req.headers.get('x-signature'),
    xRequestId: req.headers.get('x-request-id'),
    dataId,
  });
  if (!valid) return Response.json({ error: 'assinatura inválida' }, { status: 401 });

  try {
    const mp = mpConfig();
    const email = emailConfig();
    const result = await handlePaymentNotification(
      {
        sql: db(),
        getPayment: (id) => getPayment(mp, id),
        sendEmail: (m) => sendEmail(email, m),
        siteUrl: siteUrl(),
        franEmail, // lido só na hora de avisar a Fran: faltar a configuração não pode travar o pagamento
      },
      dataId,
    );
    return Response.json(result);
  } catch (err) {
    console.error('[webhook mp]', err);
    return Response.json({ error: 'falha ao processar' }, { status: 500 });
  }
}
