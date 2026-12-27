import { describe, expect, it } from 'vitest';
import {
  clearPendingCheckout, clearPendingCheckoutFor, pendingForBag, readPendingCheckout, savePendingCheckout, splitUnavailable,
  type PendingCheckout,
} from './pending-checkout';
import type { KV } from './storage';

function memoryKV(initial: Record<string, string> = {}): KV & { data: Record<string, string> } {
  const data = { ...initial };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
}

const pending: PendingCheckout = { code: 'DF-ABC234', productIds: ['a', 'b'], until: 2_000_000 };

describe('pagamento em andamento', () => {
  it('guarda e lê enquanto o prazo não passou', () => {
    const kv = memoryKV();
    expect(readPendingCheckout(1_000_000, kv)).toBeNull();
    savePendingCheckout(pending, kv);
    expect(readPendingCheckout(1_000_000, kv)).toEqual(pending);
    expect(readPendingCheckout(1_999_999, kv)).toEqual(pending);
    expect(Object.keys(kv.data)).toEqual(['desapegos:pagamento']);
  });

  it('vencido vale como inexistente', () => {
    const kv = memoryKV();
    savePendingCheckout(pending, kv);
    expect(readPendingCheckout(2_000_000, kv)).toBeNull();
    expect(readPendingCheckout(3_000_000, kv)).toBeNull();
  });

  it('o prazo padrão é agora: o que vence daqui a pouco ainda vale', () => {
    const kv = memoryKV();
    savePendingCheckout({ ...pending, until: Date.now() + 60_000 }, kv);
    expect(readPendingCheckout(undefined, kv)).not.toBeNull();
    savePendingCheckout({ ...pending, until: Date.now() - 1 }, kv);
    expect(readPendingCheckout(undefined, kv)).toBeNull();
  });

  it('conteúdo corrompido ou de outro formato vira "nada em andamento"', () => {
    const key = 'desapegos:pagamento';
    for (const raw of [
      '{oops',
      '',
      'null',
      '[]',
      '"DF-ABC234"',
      '{"code":1,"productIds":["a"],"until":9999999}',
      '{"code":"DF-ABC234","productIds":"a","until":9999999}',
      '{"code":"DF-ABC234","productIds":["a",2],"until":9999999}',
      '{"code":"DF-ABC234","productIds":["a"],"until":"9999999"}',
      '{"code":"DF-ABC234","productIds":["a"]}',
    ]) {
      expect(readPendingCheckout(1, memoryKV({ [key]: raw })), raw).toBeNull();
    }
  });

  it('limpar esquece o pagamento, com ou sem removeItem no armazenamento', () => {
    const plain = memoryKV();
    savePendingCheckout(pending, plain);
    clearPendingCheckout(plain);
    expect(readPendingCheckout(1, plain)).toBeNull();

    const removed: string[] = [];
    const withRemove = { ...memoryKV(), removeItem: (k: string) => { removed.push(k); } };
    savePendingCheckout(pending, withRemove);
    clearPendingCheckout(withRemove);
    expect(removed).toEqual(['desapegos:pagamento']);
  });

  it('armazenamento que lança erro não derruba nada', () => {
    const broken: KV = { getItem: () => { throw new Error('bloqueado'); }, setItem: () => { throw new Error('cheio'); } };
    expect(() => savePendingCheckout(pending, broken)).not.toThrow();
    expect(() => clearPendingCheckout(broken)).not.toThrow();
    expect(readPendingCheckout(1, broken)).toBeNull();
  });

  it('o pedido que acabou limpa o pagamento dele (mesmo vencido) e deixa o de outro pedido', () => {
    const kv = memoryKV();
    savePendingCheckout(pending, kv);
    clearPendingCheckoutFor('DF-OUTRO', kv);
    expect(readPendingCheckout(1, kv)).toEqual(pending);
    clearPendingCheckoutFor('DF-ABC234', kv);
    expect(readPendingCheckout(1, kv)).toBeNull();

    // `pending` venceu há muito tempo (until em 1970): ainda assim o fim do pedido apaga o registro.
    savePendingCheckout(pending, kv);
    expect(readPendingCheckout(undefined, kv)).toBeNull();
    clearPendingCheckoutFor('DF-ABC234', kv);
    expect(readPendingCheckout(1, kv)).toBeNull();
  });
});

describe('pagamento em andamento e sacola', () => {
  it('só vale enquanto a sacola ainda tem alguma peça dele', () => {
    expect(pendingForBag(pending, ['x', 'b'])).toBe(pending);
    expect(pendingForBag(pending, ['x', 'y'])).toBeNull();
    expect(pendingForBag(pending, [])).toBeNull();
    expect(pendingForBag(null, ['a'])).toBeNull();
  });

  it('peça indisponível que é do pagamento em andamento não "saiu": fica na sacola', () => {
    expect(splitUnavailable(['a', 'x', 'b', 'y'], pending)).toEqual({ held: ['a', 'b'], gone: ['x', 'y'] });
    expect(splitUnavailable(['a', 'x'], null)).toEqual({ held: [], gone: ['a', 'x'] });
    expect(splitUnavailable([], pending)).toEqual({ held: [], gone: [] });
  });
});
