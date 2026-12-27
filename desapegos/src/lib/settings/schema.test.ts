import { describe, expect, it } from 'vitest';
import { categoryDefaultsSchema, originSchema } from './schema';

const origin = {
  name: 'Fran Calheira', cpf: '529.982.247-25', phone: '(11) 99999-9999', email: 'fran@example.com',
  address: { cep: '01001-000', street: 'Praça da Sé', number: '1', complement: '', district: 'Sé', city: 'São Paulo', state: 'sp' },
};

describe('originSchema', () => {
  it('normaliza e valida', () => {
    const o = originSchema.parse(origin);
    expect(o.cpf).toBe('52998224725');
    expect(o.address.cep).toBe('01001000');
    expect(o.address.state).toBe('SP');
    expect(originSchema.safeParse({ ...origin, cpf: '123' }).success).toBe(false);
  });
});

describe('categoryDefaultsSchema', () => {
  const one = { weightG: 400, heightCm: 10, widthCm: 20, lengthCm: 30 };
  const all = Object.fromEntries(['vestidos', 'conjuntos', 'blusas', 'saias', 'calcas', 'shorts', 'macacoes', 'casacos', 'acessorios'].map((c) => [c, one]));
  it('exige as 9 categorias com valores positivos', () => {
    expect(categoryDefaultsSchema.safeParse(all).success).toBe(true);
    const { vestidos: _v, ...missing } = all;
    expect(categoryDefaultsSchema.safeParse(missing).success).toBe(false);
    expect(categoryDefaultsSchema.safeParse({ ...all, saias: { ...one, weightG: 0 } }).success).toBe(false);
  });
});
