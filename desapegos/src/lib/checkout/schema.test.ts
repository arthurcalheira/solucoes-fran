import { describe, expect, it } from 'vitest';
import { checkoutSchema, fieldErrorsByPath } from './schema';

const valid = {
  productIds: ['0b8a2f7e-3c1d-4e5f-9a6b-7c8d9e0f1a2b'],
  customer: { name: 'Maria Silva', email: 'maria@example.com', cpf: '529.982.247-25', phone: '(11) 98765-4321' },
  address: { cep: '01310-100', street: 'Av. Paulista', number: '1000', district: 'Bela Vista', city: 'São Paulo', state: 'sp' },
  serviceId: 1,
};

describe('checkoutSchema', () => {
  it('normaliza CPF, telefone, CEP e UF', () => {
    const r = checkoutSchema.parse(valid);
    expect(r.customer.cpf).toBe('52998224725');
    expect(r.customer.phone).toBe('11987654321');
    expect(r.address.cep).toBe('01310100');
    expect(r.address.state).toBe('SP');
    expect(r.address.complement).toBe('');
  });

  it('rejeita CPF inválido, CEP curto e serviço desconhecido', () => {
    expect(checkoutSchema.safeParse({ ...valid, customer: { ...valid.customer, cpf: '111.111.111-11' } }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, address: { ...valid.address, cep: '0131' } }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, serviceId: 3 }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, productIds: [] }).success).toBe(false);
  });

  it('fieldErrorsByPath agrupa mensagens por caminho completo', () => {
    const r = checkoutSchema.safeParse({
      ...valid,
      customer: { ...valid.customer, cpf: '111.111.111-11', phone: '123' },
      address: { ...valid.address, cep: '0131' },
    });
    if (r.success) throw new Error('deveria falhar');
    expect(fieldErrorsByPath(r.error)).toEqual({
      'customer.cpf': ['CPF inválido'],
      'customer.phone': ['Telefone inválido'],
      'address.cep': ['CEP inválido'],
    });
  });
});
