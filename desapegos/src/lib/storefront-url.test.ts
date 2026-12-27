import { describe, expect, it } from 'vitest';
import { parseFilters } from '@/lib/db/storefront-sql';
import { activeBrandTab, catalogHref, hasActiveFilters } from './storefront-url';

describe('catalogHref', () => {
  it('sem filtros é a raiz, sem query', () => {
    expect(catalogHref(parseFilters({}))).toBe('/');
  });

  it('serializa na ordem fixa, com vírgulas literais e preço em reais', () => {
    expect(catalogHref(parseFilters({ marca: 'farm,renner', min: '50', pagina: '2' }))).toBe('/?marca=farm,renner&min=50&pagina=2');
    expect(
      catalogHref(parseFilters({ pagina: '3', ordem: 'menor-preco', q: 'saia & blusa', max: '200', estado: 'seminova', tamanho: 'M,38', marca: 'cea', categoria: 'saias' })),
    ).toBe('/?categoria=saias&marca=cea&tamanho=M,38&estado=seminova&max=200&q=saia+%26+blusa&ordem=menor-preco&pagina=3');
  });

  it('omite ordem e página no padrão', () => {
    const f = parseFilters({ marca: 'farm', ordem: 'novidades', pagina: '4' });
    expect(catalogHref(f, { pagina: 1 })).toBe('/?marca=farm');
    expect(catalogHref(parseFilters({ ordem: 'novidades', pagina: '1' }))).toBe('/');
  });

  it('aplica o patch por cima dos filtros', () => {
    const f = parseFilters({ marca: 'farm,renner', pagina: '9' });
    expect(catalogHref(f, { marca: ['riachuelo'], pagina: 1 })).toBe('/?marca=riachuelo');
    expect(catalogHref(f, { marca: [] })).toBe('/?pagina=9');
  });
});

describe('activeBrandTab', () => {
  it('Todas sem marca, a marca quando é uma só, nenhuma aba com várias', () => {
    expect(activeBrandTab(parseFilters({}))).toBe('todas');
    expect(activeBrandTab(parseFilters({ marca: 'farm' }))).toBe('farm');
    expect(activeBrandTab(parseFilters({ marca: 'farm,renner', pagina: '9' }))).toBeNull();
  });
});

describe('hasActiveFilters', () => {
  it('ordem e página não contam como filtro', () => {
    expect(hasActiveFilters(parseFilters({ ordem: 'menor-preco' }))).toBe(false);
    expect(hasActiveFilters(parseFilters({ pagina: '3' }))).toBe(false);
  });

  it('cada filtro conta', () => {
    for (const sp of [{ q: 'x' }, { categoria: 'saias' }, { marca: 'farm' }, { tamanho: 'M' }, { estado: 'seminova' }, { min: '10' }, { max: '10' }]) {
      expect(hasActiveFilters(parseFilters(sp)), JSON.stringify(sp)).toBe(true);
    }
  });
});
