import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer, insertProduct, shipping } from '../../../tests/helpers/factories';
import { placeOrder } from './orders-sql';
import {
  createProduct, duplicateProduct, getAdminProduct, listAdminProducts, setProductPhotos, setProductStatus, updateProduct,
} from './admin-products-sql';
import type { ProductCore } from '@/lib/types';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

const input: ProductCore = {
  title: 'Blusa de linho', brand: 'renner', category: 'blusas', size: 'P', condition: 'nova_com_etiqueta',
  priceCents: 5990, originalPriceCents: 12990, description: 'Nunca usada', measurements: { busto: 88 },
  weightG: null, heightCm: null, widthCm: null, lengthCm: null,
};

describe('admin products', () => {
  it('cria rascunho, edita sem mudar slug e publica só com foto', async () => {
    const { id, slug } = await createProduct(t.sql, input);
    expect(slug).toMatch(/^blusa-de-linho-[a-z0-9]{4}$/);
    expect(await updateProduct(t.sql, id, { ...input, title: 'Blusa de linho off-white' })).toBe(true);
    expect((await getAdminProduct(t.sql, id))).toMatchObject({ slug, title: 'Blusa de linho off-white', status: 'draft' });

    expect(await setProductStatus(t.sql, id, 'available')).toEqual({ ok: false, reason: 'sem_foto' });
    await setProductPhotos(t.sql, id, ['p/2.webp', 'p/1.webp']);
    expect(await setProductStatus(t.sql, id, 'available')).toEqual({ ok: true });
    const [row] = await t.sql`select published_at from products where id = ${id}`;
    expect(row.published_at).toBeInstanceOf(Date);
    expect((await getAdminProduct(t.sql, id))!.photos).toEqual(['p/2.webp', 'p/1.webp']);
  });

  it('não muda status de peça reservada ou vendida', async () => {
    const p = await insertProduct(t.sql);
    await placeOrder(t.sql, { productIds: [p.id], customer, shipping, reserveMinutes: 30 });
    expect(await setProductStatus(t.sql, p.id, 'hidden')).toEqual({ ok: false, reason: 'bloqueada' });
  });

  it('duplica como rascunho com as mesmas fotos', async () => {
    const { id } = await createProduct(t.sql, input);
    await setProductPhotos(t.sql, id, ['p/a.webp']);
    const copy = await duplicateProduct(t.sql, id);
    const got = await getAdminProduct(t.sql, copy!.id);
    expect(got).toMatchObject({ title: 'Blusa de linho', status: 'draft', photos: ['p/a.webp'] });
  });

  it('lista filtrando por status e busca', async () => {
    await createProduct(t.sql, input);
    await insertProduct(t.sql, { title: 'Saia jeans' });
    expect((await listAdminProducts(t.sql, { status: 'draft' })).map((r) => r.title)).toEqual(['Blusa de linho']);
    expect((await listAdminProducts(t.sql, { q: 'jeans' })).map((r) => r.title)).toEqual(['Saia jeans']);
  });

  it('busca trata % e _ como texto, não como curinga', async () => {
    await insertProduct(t.sql, { title: 'Vestido 50% algodão' });
    await insertProduct(t.sql, { title: 'saia_midi' });
    await insertProduct(t.sql, { title: 'Blusa listrada' });
    const titles = async (q: string) => (await listAdminProducts(t.sql, { q })).map((r) => r.title);
    expect(await titles('50%')).toEqual(['Vestido 50% algodão']);
    expect(await titles('saia_midi')).toEqual(['saia_midi']);
    expect(await titles('%')).toEqual(['Vestido 50% algodão']);
    expect(await titles('_')).toEqual(['saia_midi']);
  });

  it('traz o fim da reserva da peça', async () => {
    const reserved = await insertProduct(t.sql);
    const available = await insertProduct(t.sql);
    await placeOrder(t.sql, { productIds: [reserved.id], customer, shipping, reserveMinutes: 30 });

    const got = await getAdminProduct(t.sql, reserved.id);
    expect(got).toMatchObject({ status: 'reserved' });
    expect(got!.reservedUntil).toBeInstanceOf(Date);
    expect(got!.reservedUntil!.getTime()).toBeGreaterThan(Date.now());
    expect((await getAdminProduct(t.sql, available.id))!.reservedUntil).toBeNull();
  });
});
