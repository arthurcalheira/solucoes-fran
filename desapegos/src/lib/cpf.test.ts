import { describe, expect, it } from 'vitest';
import { isValidCpf, onlyDigits } from './cpf';

describe('cpf', () => {
  it('valida dígitos verificadores', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true);
    expect(isValidCpf('52998224724')).toBe(false);
    expect(isValidCpf('11111111111')).toBe(false);
    expect(isValidCpf('123')).toBe(false);
  });
  it('onlyDigits limpa máscara', () => {
    expect(onlyDigits('(11) 98765-4321')).toBe('11987654321');
  });
});
