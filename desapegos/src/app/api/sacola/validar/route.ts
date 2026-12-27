import { cartSchema } from '@/lib/checkout/schema';
import { validateCart } from '@/lib/checkout/service';
import { db } from '@/lib/db/client';
import { toPublicCartItem } from '@/lib/db/products-sql';

export async function POST(req: Request) {
  const parsed = cartSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Sacola inválida.' }, { status: 400 });
  try {
    const { available, unavailable } = await validateCart(db(), parsed.data.productIds);
    return Response.json({ available: available.map(toPublicCartItem), unavailable });
  } catch (err) {
    console.error('[sacola]', err);
    return Response.json({ error: 'Não foi possível conferir sua sacola agora. Tente de novo em instantes.' }, { status: 502 });
  }
}
