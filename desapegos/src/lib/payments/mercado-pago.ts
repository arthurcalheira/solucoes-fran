import { createHmac, timingSafeEqual } from 'node:crypto';
import { EXTERNAL_TIMEOUT_MS, ExternalServiceError, safeJson } from '@/lib/errors';

const MP_API = 'https://api.mercadopago.com';

export type MpConfig = { accessToken: string; fetch?: typeof fetch };

export type PreferenceInput = {
  orderId: string;
  code: string;
  items: { id: string; title: string; unitPriceCents: number }[];
  shippingCents: number;
  shippingLabel: string;
  payer: { name: string; email: string; cpf: string };
  expiresAt: Date;
  siteUrl: string;
};

async function mpFetch(
  cfg: MpConfig,
  path: string,
  init: { method: string; body?: unknown; idempotencyKey?: string },
): Promise<{ status: number; data: unknown }> {
  const headers: Record<string, string> = { Authorization: `Bearer ${cfg.accessToken}`, Accept: 'application/json' };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (init.idempotencyKey) headers['X-Idempotency-Key'] = init.idempotencyKey;
  const res = await (cfg.fetch ?? fetch)(`${MP_API}${path}`, {
    method: init.method,
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS), // estouro sobe como TimeoutError, sem virar ExternalServiceError
  });
  const text = await res.text();
  const data = text ? safeJson(text) : null;
  if (!res.ok) throw new ExternalServiceError('mercado_pago', res.status, data);
  return { status: res.status, data };
}

async function mpRequest<T>(cfg: MpConfig, path: string, init: Parameters<typeof mpFetch>[2]): Promise<T> {
  return (await mpFetch(cfg, path, init)).data as T;
}

/** Brasília não tem horário de verão desde 2019: UTC-3 fixo. */
export function mpDate(d: Date): string {
  return new Date(d.getTime() - 3 * 3600_000).toISOString().replace('Z', '-03:00');
}

export async function createPreference(cfg: MpConfig, input: PreferenceInput): Promise<{ id: string; initPoint: string }> {
  const back = `${input.siteUrl}/pedido/${input.code}`;
  const expires = mpDate(input.expiresAt);
  const body = {
    items: [
      ...input.items.map((i) => ({ id: i.id, title: i.title, quantity: 1, unit_price: i.unitPriceCents / 100, currency_id: 'BRL' })),
      { id: 'frete', title: `Frete Correios ${input.shippingLabel}`, quantity: 1, unit_price: input.shippingCents / 100, currency_id: 'BRL' },
    ],
    payer: { name: input.payer.name, email: input.payer.email, identification: { type: 'CPF', number: input.payer.cpf } },
    external_reference: input.orderId,
    back_urls: { success: back, pending: back, failure: back },
    auto_return: 'approved',
    payment_methods: { excluded_payment_types: [{ id: 'ticket' }, { id: 'atm' }] },
    expires: true,
    expiration_date_from: mpDate(new Date()),
    expiration_date_to: expires,
    date_of_expiration: expires,
    statement_descriptor: 'DESAPEGOSFRAN',
  };
  const { status, data } = await mpFetch(cfg, '/checkout/preferences', {
    method: 'POST', body, idempotencyKey: input.orderId,
  });
  // Sem id ou sem link não há para onde mandar a compradora: falha aqui para o checkout soltar a reserva.
  const r = data as { id?: unknown; init_point?: unknown } | null;
  if (typeof r?.id !== 'string' || r.id === '' || typeof r.init_point !== 'string' || r.init_point === '') {
    throw new ExternalServiceError('mercado_pago', status, data);
  }
  return { id: r.id, initPoint: r.init_point };
}

export async function getPayment(cfg: MpConfig, id: string) {
  const r = await mpRequest<{ id: number | string; status: string; external_reference?: string | null }>(
    cfg, `/v1/payments/${encodeURIComponent(id)}`, { method: 'GET' },
  );
  return { id: String(r.id), status: r.status, externalReference: r.external_reference ?? null };
}

export async function refundPayment(cfg: MpConfig, paymentId: string): Promise<{ id: string }> {
  const r = await mpRequest<{ id: number | string }>(cfg, `/v1/payments/${encodeURIComponent(paymentId)}/refunds`, {
    method: 'POST', body: {}, idempotencyKey: `refund-${paymentId}`,
  });
  return { id: String(r.id) };
}

export function verifyMpSignature(args: {
  secret: string;
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string | null;
}): boolean {
  if (!args.xSignature) return false;
  const parts: Record<string, string> = {};
  for (const piece of args.xSignature.split(',')) {
    const [k, v] = piece.trim().split('=', 2);
    if (k && v) parts[k] = v;
  }
  if (!parts.ts || !parts.v1) return false;

  let manifest = '';
  if (args.dataId) manifest += `id:${/^[a-z0-9]+$/i.test(args.dataId) ? args.dataId.toLowerCase() : args.dataId};`;
  if (args.xRequestId) manifest += `request-id:${args.xRequestId};`;
  manifest += `ts:${parts.ts};`;

  const expected = Buffer.from(createHmac('sha256', args.secret).update(manifest).digest('hex'));
  const given = Buffer.from(parts.v1);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
