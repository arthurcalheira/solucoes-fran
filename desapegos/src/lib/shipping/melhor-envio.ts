import { createHmac, timingSafeEqual } from 'node:crypto';
import { EXTERNAL_TIMEOUT_MS, ExternalServiceError, safeJson } from '@/lib/errors';
import type { MeTokens } from '@/lib/db/settings-sql';
import type { MePackage, ShippingService } from '@/lib/types';

export type { MeTokens };

export type MeConfig = {
  env: 'sandbox' | 'production';
  clientId: string;
  clientSecret: string;
  contactEmail: string;
  fetch?: typeof fetch;
};

export class MeUnauthenticatedError extends Error {
  constructor() {
    super('Melhor Envio: token inválido ou expirado');
  }
}

export class MeNotConnectedError extends Error {
  constructor() {
    super('Conta Melhor Envio não conectada. Conecte em Painel → Configurações.');
  }
}

export const ME_SCOPES = [
  'shipping-calculate', 'cart-read', 'cart-write', 'shipping-checkout',
  'shipping-generate', 'shipping-print', 'shipping-tracking', 'orders-read',
].join(' ');

export function meBaseUrl(env: MeConfig['env']): string {
  return env === 'production' ? 'https://melhorenvio.com.br' : 'https://sandbox.melhorenvio.com.br';
}

async function meRequest<T>(cfg: MeConfig, path: string, init: { method: string; token?: string; body?: unknown }): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': `Desapegos da Fran (${cfg.contactEmail})`,
  };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (init.token) headers.Authorization = `Bearer ${init.token}`;
  const res = await (cfg.fetch ?? fetch)(`${meBaseUrl(cfg.env)}${path}`, {
    method: init.method,
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS), // estouro sobe como TimeoutError: a etiqueta mostra "a compra continua de onde parou"
  });
  const text = await res.text();
  const data = text ? safeJson(text) : null;
  if (res.status === 401) throw new MeUnauthenticatedError();
  if (!res.ok) throw new ExternalServiceError('melhor_envio', res.status, data);
  return data as T;
}

export function authorizeUrl(cfg: MeConfig, redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: cfg.clientId, redirect_uri: redirectUri, response_type: 'code', state, scope: ME_SCOPES,
  });
  return `${meBaseUrl(cfg.env)}/oauth/authorize?${params}`;
}

type TokenResponse = { access_token: string; refresh_token: string; expires_in: number };

function toTokens(r: TokenResponse): MeTokens {
  return { accessToken: r.access_token, refreshToken: r.refresh_token, expiresAt: new Date(Date.now() + r.expires_in * 1000) };
}

export async function exchangeCode(cfg: MeConfig, code: string, redirectUri: string): Promise<MeTokens> {
  return toTokens(await meRequest<TokenResponse>(cfg, '/oauth/token', {
    method: 'POST',
    body: { grant_type: 'authorization_code', client_id: cfg.clientId, client_secret: cfg.clientSecret, redirect_uri: redirectUri, code },
  }));
}

export async function refreshTokens(cfg: MeConfig, refreshToken: string): Promise<MeTokens> {
  return toTokens(await meRequest<TokenResponse>(cfg, '/oauth/token', {
    method: 'POST',
    body: { grant_type: 'refresh_token', refresh_token: refreshToken, client_id: cfg.clientId, client_secret: cfg.clientSecret },
  }));
}

export type QuoteProduct = { id: string; weightG: number; heightCm: number; widthCm: number; lengthCm: number; valueCents: number };
export type QuoteArgs = { fromCep: string; toCep: string; products: QuoteProduct[] };
export type QuoteOption = {
  serviceId: 1 | 2;
  service: ShippingService;
  label: 'PAC' | 'SEDEX';
  priceCents: number;
  days: number;
  packages: MePackage[];
};

const SERVICES = { 1: { service: 'pac', label: 'PAC' }, 2: { service: 'sedex', label: 'SEDEX' } } as const;

type RawQuote = {
  id: number;
  error?: string;
  price?: string;
  custom_price?: string;
  delivery_time?: number;
  custom_delivery_time?: number;
  packages?: { weight: string | number; dimensions: { height: number; width: number; length: number } }[];
};

export async function quote(cfg: MeConfig, token: string, args: QuoteArgs): Promise<QuoteOption[]> {
  const raw = await meRequest<RawQuote[] | unknown>(cfg, '/api/v2/me/shipment/calculate', {
    method: 'POST',
    token,
    body: {
      from: { postal_code: args.fromCep },
      to: { postal_code: args.toCep },
      products: args.products.map((p) => ({
        id: p.id, width: p.widthCm, height: p.heightCm, length: p.lengthCm,
        weight: p.weightG / 1000, insurance_value: p.valueCents / 100, quantity: 1,
      })),
      options: { receipt: false, own_hand: false },
      services: '1,2',
    },
  });
  if (!Array.isArray(raw)) return [];
  return (raw as RawQuote[])
    .filter((q) => !q.error && (q.id === 1 || q.id === 2) && (q.custom_price ?? q.price))
    .map((q) => ({
      serviceId: q.id as 1 | 2,
      ...SERVICES[q.id as 1 | 2],
      priceCents: Math.round(Number(q.custom_price ?? q.price) * 100),
      days: q.custom_delivery_time ?? q.delivery_time ?? 0,
      packages: (q.packages ?? []).map((p) => ({
        weightKg: Number(p.weight),
        heightCm: Number(p.dimensions.height),
        widthCm: Number(p.dimensions.width),
        lengthCm: Number(p.dimensions.length),
      })),
    }))
    .filter((o) => Number.isFinite(o.priceCents))
    .sort((a, b) => a.serviceId - b.serviceId);
}

export type MeParty = {
  name: string; phone: string; email: string; document: string; address: string; number: string;
  complement: string; district: string; city: string; stateAbbr: string; postalCode: string;
};

export type CartInput = {
  serviceId: number;
  from: MeParty;
  to: MeParty;
  products: { name: string; unitaryValueCents: number }[];
  volume: MePackage;
  insuranceCents: number;
  orderCode: string;
  orderUrl: string;
};

function party(p: MeParty) {
  return {
    name: p.name, phone: p.phone, email: p.email, document: p.document, address: p.address, number: p.number,
    complement: p.complement, district: p.district, city: p.city, state_abbr: p.stateAbbr, postal_code: p.postalCode,
    country_id: 'BR',
  };
}

export async function addToCart(cfg: MeConfig, token: string, input: CartInput): Promise<string> {
  const r = await meRequest<{ id: string }>(cfg, '/api/v2/me/cart', {
    method: 'POST',
    token,
    body: {
      service: input.serviceId,
      from: { ...party(input.from), state_register: '' },
      to: party(input.to),
      products: input.products.map((p) => ({ name: p.name, quantity: 1, unitary_value: p.unitaryValueCents / 100 })),
      volumes: [{ height: input.volume.heightCm, width: input.volume.widthCm, length: input.volume.lengthCm, weight: input.volume.weightKg }],
      options: {
        insurance_value: input.insuranceCents / 100,
        receipt: false,
        own_hand: false,
        reverse: false,
        non_commercial: true,
        platform: 'Desapegos da Fran',
        tags: [{ tag: input.orderCode, url: input.orderUrl }],
      },
    },
  });
  return r.id;
}

/** Tira um envio ainda não pago do carrinho (`DELETE /api/v2/me/cart/{id}`, responde 204). */
export async function removeFromCart(cfg: MeConfig, token: string, id: string): Promise<void> {
  await meRequest(cfg, `/api/v2/me/cart/${encodeURIComponent(id)}`, { method: 'DELETE', token });
}

export async function checkoutShipments(cfg: MeConfig, token: string, ids: string[]): Promise<void> {
  await meRequest(cfg, '/api/v2/me/shipment/checkout', { method: 'POST', token, body: { orders: ids } });
}

export async function generateLabels(cfg: MeConfig, token: string, ids: string[]): Promise<void> {
  await meRequest(cfg, '/api/v2/me/shipment/generate', { method: 'POST', token, body: { orders: ids } });
}

export async function printLabels(cfg: MeConfig, token: string, ids: string[]): Promise<string> {
  const r = await meRequest<{ url: string }>(cfg, '/api/v2/me/shipment/print', {
    method: 'POST', token, body: { mode: 'public', orders: ids },
  });
  return r.url;
}

export async function getShipment(cfg: MeConfig, token: string, id: string) {
  const r = await meRequest<{ id: string; status: string; tracking?: string | null }>(
    cfg, `/api/v2/me/orders/${encodeURIComponent(id)}`, { method: 'GET', token },
  );
  return { id: r.id, status: r.status, tracking: r.tracking ?? null };
}

export function verifyMeSignature(secret: string, rawBody: string, signature: string | null): boolean {
  if (!signature) return false;
  const expected = Buffer.from(createHmac('sha256', secret).update(rawBody).digest('base64'));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
