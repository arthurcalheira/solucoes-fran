import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { insertProduct } from '../../../tests/helpers/factories';
import type { Sql } from './client';
import { getBrandCounts, getStorefrontProduct, isValidSlug, listRelated, listStorefront, parseFilters, searchTerms } from './storefront-sql';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

describe('parseFilters', () => {
  it('lê listas, converte reais em centavos e descarta lixo', () => {
    const f = parseFilters({ categoria: 'vestidos', marca: 'farm,cea,zara', tamanho: ['M', 'XG'], min: '50', max: 'abc', q: '  floral ', ordem: 'menor-preco', pagina: '2' });
    expect(f).toEqual({ categoria: 'vestidos', marca: ['farm', 'cea'], tamanho: ['M'], estado: [], min: 5000, max: undefined, q: 'floral', ordem: 'menor-preco', pagina: 2 });
    expect(parseFilters({ categoria: 'sapatos', ordem: 'x', pagina: '-1' })).toMatchObject({ categoria: undefined, ordem: 'novidades', pagina: 1 });
  });

  it('tira caracteres de controle da busca', () => {
    expect(parseFilters({ q: 'a\u0000b' }).q).toBe('ab');
    expect(parseFilters({ q: '\u0000' }).q).toBeUndefined();
  });

  it('só aceita página de 1 a 9999 escrita em dígitos', () => {
    const pagina = (v: string | string[]) => parseFilters({ pagina: v }).pagina;
    expect(pagina('1e21')).toBe(1);
    expect(pagina('99999999999999999999')).toBe(1);
    expect(pagina('0')).toBe(1);
    expect(pagina('-1')).toBe(1);
    expect(pagina('2.5')).toBe(1);
    expect(pagina(['3', '4'])).toBe(3);
    expect(pagina('9999')).toBe(9999);
  });
});

describe('searchTerms', () => {
  it('divide por espaço, descarta vazios e limita a 6 termos', () => {
    expect(searchTerms('  vestido   farm ')).toEqual(['vestido', 'farm']);
    expect(searchTerms('a b c d e f g h')).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(searchTerms('')).toEqual([]);
  });
});

describe('listStorefront', () => {
  it('filtra por categoria, marca, tamanho, preço e busca, com vendidas por último', async () => {
    const hour = 3_600_000;
    const a = await insertProduct(t.sql, { title: 'Vestido floral', brand: 'farm', size: 'M', price_cents: 10000, published_at: new Date(Date.now() - 3 * hour) });
    const sold = await insertProduct(t.sql, { title: 'Vestido floral azul', brand: 'farm', size: 'M', price_cents: 9000, status: 'sold', sold_at: new Date(), published_at: new Date() });
    await insertProduct(t.sql, { title: 'Blusa lisa', category: 'blusas', brand: 'renner', size: 'P', price_cents: 4000 });
    await insertProduct(t.sql, { title: 'Vestido 50% off', brand: 'cea', size: 'G', price_cents: 30000 });

    const r = await listStorefront(t.sql, parseFilters({ categoria: 'vestidos', marca: 'farm', q: 'floral' }));
    expect(r.items.map((i) => i.id)).toEqual([a.id, sold.id]);
    expect(r.total).toBe(2);
    expect(r.items[1].displayStatus).toBe('sold');

    const cheap = await listStorefront(t.sql, parseFilters({ max: '150', ordem: 'menor-preco' }));
    expect(cheap.items.map((i) => i.priceCents)).toEqual([4000, 10000, 9000]);

    const pct = await listStorefront(t.sql, parseFilters({ q: '50%' }));
    expect(pct.items).toHaveLength(1);
  });

  it('aceita e filtra a marca Dress To, Shein e categoria Conjuntos', async () => {
    const p = await insertProduct(t.sql, { brand: 'dressto' });
    const s = await insertProduct(t.sql, { brand: 'shein', category: 'conjuntos' });
    await insertProduct(t.sql, { brand: 'farm' });
    expect((await listStorefront(t.sql, parseFilters({ marca: 'dressto' }))).items.map((i) => i.id)).toEqual([p.id]);
    expect((await listStorefront(t.sql, parseFilters({ marca: 'shein', categoria: 'conjuntos' }))).items.map((i) => i.id)).toEqual([s.id]);
  });

  it('busca entende marca e combina os termos', async () => {
    const floral = await insertProduct(t.sql, { title: 'Vestido floral', brand: 'farm', description: 'Peça leve' });
    await insertProduct(t.sql, { title: 'Vestido liso', brand: 'renner', description: 'Peça leve' });
    const blusa = await insertProduct(t.sql, { title: 'Blusa', category: 'blusas', brand: 'cea', description: 'algodão' });
    const saia = await insertProduct(t.sql, { title: 'Saia', category: 'saias', brand: 'dressto', description: 'Peça leve' });
    const ids = async (q: string) => (await listStorefront(t.sql, parseFilters({ q }))).items.map((i) => i.id);

    expect(await ids('farm')).toEqual([floral.id]);
    expect(await ids('vestido farm')).toEqual([floral.id]);
    expect(await ids('c&a')).toEqual([blusa.id]);
    expect(await ids('dress')).toEqual([saia.id]);
    expect(await ids('algodão')).toEqual([blusa.id]);
    expect(await ids('dress to')).toEqual([saia.id]);
    expect(await ids('c & a')).toEqual([blusa.id]);
    expect(await ids('vestido dress to')).toEqual([]);
  });

  it('busca com caractere nulo não derruba a consulta', async () => {
    await insertProduct(t.sql, { title: 'Vestido floral' });
    const r = await listStorefront(t.sql, parseFilters({ q: 'flor\u0000al' }));
    expect(r.items).toHaveLength(1);
  });
});

describe('getStorefrontProduct / getBrandCounts', () => {
  it('peça publicada vem com fotos e vídeos em ordem; rascunho não aparece', async () => {
    const p = await insertProduct(t.sql, { description: 'Linda', measurements: { busto: 90 } });
    await t.sql`insert into product_photos (product_id, storage_path, position) values (${p.id}, 'b.webp', 1), (${p.id}, 'a.webp', 0)`;
    await t.sql`insert into product_videos (product_id, storage_path, position) values (${p.id}, 'v2.mp4', 1), (${p.id}, 'v1.mov', 0)`;
    const d = await insertProduct(t.sql, { status: 'draft', published_at: null });
    const got = await getStorefrontProduct(t.sql, p.slug);
    expect(got).toMatchObject({
      id: p.id, description: 'Linda', measurements: { busto: 90 },
      photos: ['a.webp', 'b.webp'], videos: ['v1.mov', 'v2.mp4'], coverPath: 'a.webp',
    });
    expect(await getStorefrontProduct(t.sql, d.slug)).toBeNull();
  });

  it('slug fora do formato volta nulo sem consultar o banco (NUL derrubaria a consulta)', async () => {
    const never = (() => { throw new Error('consultou o banco'); }) as unknown as Sql;
    for (const bad of ['\u0000', 'a\u0000b', '', 'Vestido', 'a b', '../x', 'peça', 'x'.repeat(141)]) {
      expect(isValidSlug(bad), JSON.stringify(bad)).toBe(false);
      expect(await getStorefrontProduct(never, bad)).toBeNull();
    }
    expect(isValidSlug('vestido-midi-a1b2')).toBe(true);
    expect(isValidSlug('x'.repeat(140))).toBe(true);
    expect(await getStorefrontProduct(t.sql, '\u0000')).toBeNull();
  });

  it('conta por marca só peças disponíveis (reservada vencida conta; vendida e rascunho não)', async () => {
    await insertProduct(t.sql, { brand: 'riachuelo' });
    await insertProduct(t.sql, { brand: 'riachuelo', status: 'reserved', reserved_until: new Date(Date.now() - 60_000) });
    await insertProduct(t.sql, { brand: 'riachuelo', status: 'sold', sold_at: new Date() });
    await insertProduct(t.sql, { brand: 'farm', status: 'reserved', reserved_until: new Date(Date.now() + 600_000) });
    await insertProduct(t.sql, { brand: 'renner', status: 'draft', published_at: null });
    await insertProduct(t.sql, { brand: 'cea', status: 'sold', sold_at: new Date() });
    expect(await getBrandCounts(t.sql)).toEqual({ riachuelo: 2 });
  });
});

describe('listRelated', () => {
  it('só disponíveis, sem a própria; mesma categoria, depois mesma marca, depois as mais novas', async () => {
    const day = 24 * 3600_000;
    const self = await insertProduct(t.sql, { title: 'Alvo', category: 'vestidos', brand: 'farm' });
    const vestidoRenner = await insertProduct(t.sql, { title: 'Vestido renner', category: 'vestidos', brand: 'renner', published_at: new Date(Date.now() - 9 * day) });
    const blusaFarm = await insertProduct(t.sql, { title: 'Blusa farm', category: 'blusas', brand: 'farm', published_at: new Date(Date.now() - 8 * day) });
    const blusaCea = await insertProduct(t.sql, { title: 'Blusa cea', category: 'blusas', brand: 'cea', published_at: new Date(Date.now() - 1 * day) });
    await insertProduct(t.sql, { title: 'Vestido vendido', category: 'vestidos', brand: 'farm', status: 'sold', sold_at: new Date() });
    await insertProduct(t.sql, { title: 'Rascunho', category: 'vestidos', brand: 'farm', status: 'draft', published_at: null });

    const target = { id: self.id, category: 'vestidos', brand: 'farm' } as const;
    const got = await listRelated(t.sql, target);
    expect(got.map((i) => i.id)).toEqual([vestidoRenner.id, blusaFarm.id, blusaCea.id]);
    expect(got.every((i) => i.displayStatus === 'available')).toBe(true);
    expect((await listRelated(t.sql, target, 2)).map((i) => i.id)).toEqual([vestidoRenner.id, blusaFarm.id]);
  });
});
