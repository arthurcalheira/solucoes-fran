import { describe, expect, it } from 'vitest';
import { formatBRL, parseBRLToCents } from './money';

describe('formatBRL', () => {
  it('formata centavos em reais', () => {
    expect(formatBRL(12990)).toBe('R$\u00a0129,90');
    expect(formatBRL(129990)).toBe('R$\u00a01.299,90');
  });
});

describe('parseBRLToCents', () => {
  it.each([
    ['129,90', 12990],
    ['R$ 1.299,90', 129990],
    ['129', 12900],
    ['129.90', 12990],
    ['1.299', 129900],
    [' 45,5 ', 4550],
  ])('%s → %i', (input, cents) => {
    expect(parseBRLToCents(input)).toBe(cents);
  });

  it.each(['', 'abc', '0', '-10', '12,345'])('rejeita "%s"', (input) => {
    expect(parseBRLToCents(input)).toBeNull();
  });
});
