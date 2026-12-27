import { checkoutDeps } from '@/lib/checkout/deps';
import { freteSchema } from '@/lib/checkout/schema';
import { isInvalidCepError, quoteForCart } from '@/lib/checkout/service';

const INVALID_CEP = 'Não encontramos esse CEP. Confira o número e tente de novo.';

export async function POST(req: Request) {
  const parsed = freteSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'CEP inválido.' }, { status: 400 });
  try {
    const { options, unavailable } = await quoteForCart(checkoutDeps(), parsed.data.productIds, parsed.data.cep);
    return Response.json({
      options: options.map(({ serviceId, label, priceCents, days }) => ({ serviceId, label, priceCents, days })),
      unavailable,
    });
  } catch (err) {
    if (isInvalidCepError(err)) return Response.json({ error: INVALID_CEP }, { status: 422 });
    console.error('[frete]', err);
    return Response.json({ error: 'Não foi possível calcular o frete agora. Tente de novo em instantes.' }, { status: 502 });
  }
}
