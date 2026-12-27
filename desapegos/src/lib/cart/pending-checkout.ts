import type { KV } from './storage';

/**
 * Pagamento aberto no Mercado Pago neste navegador. Quem volta pelo botão "voltar" tem as próprias peças reservadas pelo
 * pedido que acabou de criar; sem lembrar dele, a sacola trataria essas peças como "saíram" e a compradora ficaria presa.
 */
export type PendingCheckout = { code: string; productIds: string[]; until: number };

export const PENDING_KEY = 'desapegos:pagamento';

type PendingKV = KV & { removeItem?(k: string): void };

let memory: string | null = null;
const memoryKV: PendingKV = { getItem: () => memory, setItem: (_k, v) => { memory = v; } };

function defaultKV(): PendingKV {
  try {
    const ls = window.localStorage;
    ls.getItem(PENDING_KEY);
    return ls;
  } catch {
    return memoryKV;
  }
}

/** O que está guardado, vencido ou não; `null` se não há nada ou se o conteúdo não é um pagamento em andamento. */
function parse(kv: PendingKV): PendingCheckout | null {
  try {
    const value = JSON.parse(kv.getItem(PENDING_KEY) ?? 'null');
    if (!value || typeof value !== 'object') return null;
    const { code, productIds, until } = value as Record<string, unknown>;
    if (typeof code !== 'string' || typeof until !== 'number' || !Number.isFinite(until)) return null;
    if (!Array.isArray(productIds) || !productIds.every((id) => typeof id === 'string')) return null;
    return { code, productIds, until };
  } catch {
    return null;
  }
}

export function savePendingCheckout(pending: PendingCheckout, kv: PendingKV = defaultKV()): void {
  try {
    kv.setItem(PENDING_KEY, JSON.stringify(pending));
  } catch {
    memory = JSON.stringify(pending);
  }
}

/** O pagamento em andamento, ou `null` se não há, se está corrompido ou se os 30 minutos já passaram. */
export function readPendingCheckout(now: number = Date.now(), kv: PendingKV = defaultKV()): PendingCheckout | null {
  const pending = parse(kv);
  return pending && pending.until > now ? pending : null;
}

export function clearPendingCheckout(kv: PendingKV = defaultKV()): void {
  try {
    if (kv.removeItem) kv.removeItem(PENDING_KEY);
    else kv.setItem(PENDING_KEY, '');
  } catch {
    memory = null;
  }
}

/** O pedido deste código já não aguarda pagamento: esquece o pagamento em andamento dele (o de outro pedido fica). */
export function clearPendingCheckoutFor(code: string, kv: PendingKV = defaultKV()): void {
  if (parse(kv)?.code === code) clearPendingCheckout(kv);
}

/** O pagamento em andamento só vale para quem ainda tem alguma peça dele na sacola. */
export function pendingForBag(pending: PendingCheckout | null, bag: string[]): PendingCheckout | null {
  return pending && pending.productIds.some((id) => bag.includes(id)) ? pending : null;
}

/** Peças que o servidor apontou como indisponíveis: as do pagamento em andamento (reservadas por ela mesma) ficam; as outras saíram. */
export function splitUnavailable(unavailable: string[], pending: PendingCheckout | null): { held: string[]; gone: string[] } {
  const mine = new Set(pending?.productIds ?? []);
  return { held: unavailable.filter((id) => mine.has(id)), gone: unavailable.filter((id) => !mine.has(id)) };
}
