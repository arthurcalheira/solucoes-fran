export type KV = { getItem(k: string): string | null; setItem(k: string, v: string): void };

export const CART_KEY = 'desapegos:sacola';
export const CART_EVENT = 'desapegos:sacola';
const MAX_ITEMS = 20;

let memory: string | null = null;
const memoryKV: KV = { getItem: () => memory, setItem: (_k, v) => { memory = v; } };

function defaultKV(): KV {
  try {
    const ls = window.localStorage;
    ls.getItem(CART_KEY);
    return ls;
  } catch {
    return memoryKV;
  }
}

export function readCart(kv: KV = defaultKV()): string[] {
  try {
    const parsed = JSON.parse(kv.getItem(CART_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, MAX_ITEMS) : [];
  } catch {
    return [];
  }
}

function write(ids: string[], kv: KV): string[] {
  try {
    kv.setItem(CART_KEY, JSON.stringify(ids));
  } catch {
    memory = JSON.stringify(ids);
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(CART_EVENT, { detail: ids }));
  return ids;
}

export function addToCart(id: string, kv: KV = defaultKV()): string[] {
  const ids = readCart(kv);
  if (ids.includes(id) || ids.length >= MAX_ITEMS) return ids;
  return write([...ids, id], kv);
}

export function removeFromCart(id: string, kv: KV = defaultKV()): string[] {
  return write(readCart(kv).filter((x) => x !== id), kv);
}

export function removeManyFromCart(remove: string[], kv: KV = defaultKV()): string[] {
  const drop = new Set(remove);
  return write(readCart(kv).filter((x) => !drop.has(x)), kv);
}

export function clearCart(kv: KV = defaultKV()): void {
  write([], kv);
}

export function subscribeCart(cb: (ids: string[]) => void): () => void {
  const onChange = () => cb(readCart());
  window.addEventListener(CART_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CART_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}
