import type { Sql } from '@/lib/db/client';
import { cancelOrder, placeOrder, setPreference } from '@/lib/db/orders-sql';
import { getCartProducts, type CartProduct } from '@/lib/db/products-sql';
import { getSettings } from '@/lib/db/settings-sql';
import { ExternalServiceError } from '@/lib/errors';
import type { PreferenceInput } from '@/lib/payments/mercado-pago';
import type { QuoteArgs, QuoteOption } from '@/lib/shipping/melhor-envio';
import { buildQuoteProducts } from './package';
import type { CheckoutInput } from './schema';

export class OriginNotConfiguredError extends Error {
  constructor() {
    super('Endereço de origem dos envios não configurado (Painel → Configurações).');
  }
}

export function isInvalidCepError(err: unknown): boolean {
  return (
    err instanceof ExternalServiceError &&
    err.service === 'melhor_envio' &&
    (err.status === 400 || err.status === 422)
  );
}

export type CheckoutDeps = {
  sql: Sql;
  quote: (args: QuoteArgs) => Promise<QuoteOption[]>;
  createPreference: (input: PreferenceInput) => Promise<{ id: string; initPoint: string }>;
  siteUrl: string;
  reserveMinutes: number;
};

export async function validateCart(sql: Sql, ids: string[]) {
  const unique = [...new Set(ids)];
  const rows = await getCartProducts(sql, unique);
  const available = rows.filter((r) => r.displayStatus === 'available');
  const availableIds = new Set(available.map((r) => r.id));
  return { available, unavailable: unique.filter((id) => !availableIds.has(id)) };
}

async function quoteProducts(deps: CheckoutDeps, products: CartProduct[], toCep: string): Promise<QuoteOption[]> {
  const settings = await getSettings(deps.sql);
  if (!settings.origin) throw new OriginNotConfiguredError();
  return deps.quote({
    fromCep: settings.origin.address.cep,
    toCep,
    products: buildQuoteProducts(products, settings.categoryDefaults),
  });
}

export async function quoteForCart(deps: CheckoutDeps, ids: string[], cep: string) {
  const { available, unavailable } = await validateCart(deps.sql, ids);
  if (available.length === 0) return { options: [], unavailable };
  return { options: await quoteProducts(deps, available, cep), unavailable };
}

export async function startCheckout(
  deps: CheckoutDeps,
  input: CheckoutInput,
): Promise<
  | { ok: true; code: string; redirectUrl: string }
  | { ok: false; reason: 'unavailable'; taken: string[] }
  | { ok: false; reason: 'shipping_unavailable' }
  | { ok: false; reason: 'too_many_pending' }
> {
  const { available, unavailable } = await validateCart(deps.sql, input.productIds);
  if (unavailable.length > 0) return { ok: false, reason: 'unavailable', taken: unavailable };

  const options = await quoteProducts(deps, available, input.address.cep);
  const chosen = options.find((o) => o.serviceId === input.serviceId);
  if (!chosen) return { ok: false, reason: 'shipping_unavailable' };

  const placed = await placeOrder(deps.sql, {
    productIds: available.map((p) => p.id),
    customer: { ...input.customer, address: input.address },
    shipping: { service: chosen.service, serviceId: chosen.serviceId, cents: chosen.priceCents, days: chosen.days, packages: chosen.packages },
    reserveMinutes: deps.reserveMinutes,
  });
  if (!placed.ok) {
    if ('reason' in placed) return { ok: false, reason: placed.reason };
    return { ok: false, reason: 'unavailable', taken: placed.taken };
  }

  const expectedSubtotal = available.reduce((sum, p) => sum + p.priceCents, 0);
  try {
    if (expectedSubtotal !== placed.subtotalCents) throw new Error('price_changed');
    const pref = await deps.createPreference({
      orderId: placed.orderId,
      code: placed.code,
      items: available.map((p) => ({ id: p.id, title: p.title, unitPriceCents: p.priceCents })),
      shippingCents: chosen.priceCents,
      shippingLabel: chosen.label,
      payer: { name: input.customer.name, email: input.customer.email, cpf: input.customer.cpf },
      expiresAt: placed.expiresAt,
      siteUrl: deps.siteUrl,
    });
    await setPreference(deps.sql, placed.orderId, pref);
    return { ok: true, code: placed.code, redirectUrl: pref.initPoint };
  } catch (err) {
    try {
      await cancelOrder(deps.sql, placed.orderId);
    } catch (cancelErr) {
      console.error('[checkout] falha ao cancelar pedido', placed.orderId, cancelErr);
    }
    throw err;
  }
}
