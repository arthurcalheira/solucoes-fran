import { describe, expect, it } from 'vitest';
import { addToCart, clearCart, readCart, removeFromCart, removeManyFromCart, type KV } from './storage';

function memoryKV(initial: Record<string, string> = {}): KV {
  const data = { ...initial };
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
}

describe('sacola', () => {
  it('adiciona sem repetir, remove e limpa', () => {
    const kv = memoryKV();
    addToCart('a', kv);
    addToCart('b', kv);
    expect(addToCart('a', kv)).toEqual(['a', 'b']);
    expect(removeFromCart('a', kv)).toEqual(['b']);
    addToCart('c', kv);
    expect(removeManyFromCart(['b', 'x'], kv)).toEqual(['c']);
    clearCart(kv);
    expect(readCart(kv)).toEqual([]);
  });

  it('limite de 20 peças', () => {
    const kv = memoryKV();
    for (let i = 0; i < 25; i++) addToCart(`p${i}`, kv);
    expect(readCart(kv)).toHaveLength(20);
  });

  it('conteúdo corrompido vira sacola vazia', () => {
    expect(readCart(memoryKV({ 'desapegos:sacola': '{oops' }))).toEqual([]);
    expect(readCart(memoryKV({ 'desapegos:sacola': '{"a":1}' }))).toEqual([]);
  });
});
