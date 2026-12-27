import { checkoutDeps } from '@/lib/checkout/deps';
import { checkoutSchema, fieldErrorsByPath } from '@/lib/checkout/schema';
import { isInvalidCepError, startCheckout } from '@/lib/checkout/service';

const INVALID_CEP = 'Não encontramos esse CEP. Confira o número e tente de novo.';
const TOO_MANY_PENDING = 'Você já tem pedidos aguardando pagamento. Finalize um deles ou aguarde até 30 minutos.';

// Cotação no Melhor Envio + reserva + preferência no Mercado Pago, cada chamada externa com teto de 15 s.
export const maxDuration = 60;

export async function POST(req: Request) {
  const parsed = checkoutSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: 'Confira os dados destacados.', fieldErrors: fieldErrorsByPath(parsed.error) },
      { status: 400 },
    );
  }
  try {
    const r = await startCheckout(checkoutDeps(), parsed.data);
    if (r.ok) return Response.json({ code: r.code, redirectUrl: r.redirectUrl });
    if (r.reason === 'unavailable') {
      return Response.json({ error: 'Alguma peça acabou de sair. Atualizamos sua sacola.', taken: r.taken }, { status: 409 });
    }
    if (r.reason === 'too_many_pending') return Response.json({ error: TOO_MANY_PENDING }, { status: 429 });
    return Response.json({ error: 'Esse tipo de frete ficou indisponível. Escolha outro.' }, { status: 422 });
  } catch (err) {
    if (isInvalidCepError(err)) return Response.json({ error: INVALID_CEP }, { status: 422 });
    console.error('[checkout]', err);
    return Response.json({ error: 'Não conseguimos iniciar o pagamento. Tente de novo em instantes.' }, { status: 502 });
  }
}
