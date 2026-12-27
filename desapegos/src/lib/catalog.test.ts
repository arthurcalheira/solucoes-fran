import { describe, expect, it } from 'vitest';
import { BRANDS, CATEGORIES, SIZES, SIZE_LABELS, brandsMatching, isBrand, mergeBrandTerms, isCategory, isCondition, isSize } from './catalog';

describe('catalog', () => {
  it('reconhece valores válidos e rejeita os demais', () => {
    expect(isCategory('vestidos')).toBe(true);
    expect(isCategory('conjuntos')).toBe(true);
    expect(isCategory('sapatos')).toBe(false);
    expect(isBrand('cea')).toBe(true);
    expect(isBrand('shein')).toBe(true);
    expect(isBrand('zara')).toBe(false);
    expect(isSize('GG')).toBe(true);
    expect(isSize('XG')).toBe(false);
    expect(isCondition('seminova')).toBe(true);
  });

  it('tem rótulo para todo tamanho e 9 categorias', () => {
    for (const s of SIZES) expect(SIZE_LABELS[s]).toBeTruthy();
    expect(Object.keys(CATEGORIES)).toHaveLength(9);
    expect(CATEGORIES.conjuntos).toBe('Conjuntos');
  });

  it('inclui Dress To e Shein, na ordem das abas', () => {
    expect(isBrand('dressto')).toBe(true);
    expect(isBrand('shein')).toBe(true);
    expect(Object.keys(BRANDS)).toEqual(['farm', 'dressto', 'renner', 'riachuelo', 'cea', 'shein', 'outras']);
    expect(BRANDS.dressto).toBe('Dress To');
    expect(BRANDS.shein).toBe('Shein');
  });

  it('reconhece marca pelo nome digitado, sem caixa, acento ou símbolo', () => {
    expect(brandsMatching('farm')).toEqual(['farm']);
    expect(brandsMatching('FARM')).toEqual(['farm']);
    expect(brandsMatching('c&a')).toEqual(['cea']);
    expect(brandsMatching('cea')).toEqual(['cea']);
    expect(brandsMatching('dress')).toEqual(['dressto']);
    expect(brandsMatching('ria')).toEqual(['riachuelo']);
    expect(brandsMatching('re')).toEqual(['renner']);
    expect(brandsMatching('she')).toEqual(['shein']);
    expect(brandsMatching('x')).toEqual([]);
    expect(brandsMatching('vestido')).toEqual([]);
    expect(brandsMatching('')).toEqual([]);
  });

  it('junta termos que formam nome de marca e descarta termos só de símbolo', () => {
    expect(mergeBrandTerms(['dress', 'to'])).toEqual(['dress to']);
    expect(mergeBrandTerms(['c', '&', 'a'])).toEqual(['c & a']);
    expect(mergeBrandTerms(['vestido', 'Dress', 'To'])).toEqual(['vestido', 'Dress To']);
    expect(mergeBrandTerms(['saia', '&', 'blusa'])).toEqual(['saia', 'blusa']);
    expect(mergeBrandTerms(['vestido', 'farm'])).toEqual(['vestido', 'farm']);
    expect(mergeBrandTerms(['50%'])).toEqual(['50%']);
    expect(mergeBrandTerms(['&'])).toEqual([]);
    expect(mergeBrandTerms([])).toEqual([]);
  });
});
