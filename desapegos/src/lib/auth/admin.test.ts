import { describe, expect, it } from 'vitest';
import { isAdminEmail } from './admin';

describe('isAdminEmail', () => {
  const allowed = ['fran@example.com', 'arthur@example.com'];
  it('aceita e-mail da lista ignorando caixa e espaços', () => {
    expect(isAdminEmail(' Fran@Example.com ', allowed)).toBe(true);
  });
  it('recusa fora da lista, vazio ou lista vazia', () => {
    expect(isAdminEmail('outra@example.com', allowed)).toBe(false);
    expect(isAdminEmail(undefined, allowed)).toBe(false);
    expect(isAdminEmail('fran@example.com', [])).toBe(false);
  });
});
