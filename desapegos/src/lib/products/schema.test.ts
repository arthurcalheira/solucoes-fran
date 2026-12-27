import { describe, expect, it } from 'vitest';
import { productInputSchema, slugify } from './schema';

const base = {
  title: 'Vestido midi floral', brand: 'farm', category: 'vestidos', size: 'M', condition: 'seminova',
  priceCents: 12990, originalPriceCents: 39990, description: '', measurements: {},
  weightG: null, heightCm: null, widthCm: null, lengthCm: null,
};

describe('productInputSchema', () => {
  it('aceita peça válida', () => {
    expect(productInputSchema.parse(base).title).toBe('Vestido midi floral');
  });
  it('recusa preço original menor que o de venda e marca desconhecida', () => {
    expect(productInputSchema.safeParse({ ...base, originalPriceCents: 1000 }).success).toBe(false);
    expect(productInputSchema.safeParse({ ...base, brand: 'zara' }).success).toBe(false);
    expect(productInputSchema.safeParse({ ...base, title: 'ab' }).success).toBe(false);
  });
});

describe('slugify', () => {
  it('remove acentos e símbolos', () => {
    expect(slugify('Macacão Pantalona — C&A!')).toBe('macacao-pantalona-c-a');
  });
});
