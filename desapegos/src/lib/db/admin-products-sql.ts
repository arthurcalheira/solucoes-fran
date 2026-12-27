import { randomBytes } from 'node:crypto';
import { json, type Sql } from './client';
import { slugify } from '@/lib/products/schema';
import type { ProductCore, ProductStatus } from '@/lib/types';

function suffix(): string {
  return randomBytes(3).toString('base64url').toLowerCase().replace(/[^a-z0-9]/g, 'x').slice(0, 4);
}

function columns(sql: Sql, p: ProductCore) {
  return {
    title: p.title, brand: p.brand, category: p.category, size: p.size, condition: p.condition,
    price_cents: p.priceCents, original_price_cents: p.originalPriceCents, description: p.description,
    measurements: json(sql, p.measurements), weight_g: p.weightG, height_cm: p.heightCm,
    width_cm: p.widthCm, length_cm: p.lengthCm,
  };
}

export async function createProduct(sql: Sql, p: ProductCore): Promise<{ id: string; slug: string }> {
  const slug = `${slugify(p.title) || 'peca'}-${suffix()}`;
  const [r] = await sql`insert into products ${sql({ ...columns(sql, p), slug, status: 'draft' })} returning id, slug`;
  return { id: r.id, slug: r.slug };
}

export async function updateProduct(sql: Sql, id: string, p: ProductCore): Promise<boolean> {
  const r = await sql`update products set ${sql(columns(sql, p))}, updated_at = now() where id = ${id} returning id`;
  return r.length === 1;
}

export async function setProductPhotos(sql: Sql, productId: string, paths: string[]): Promise<void> {
  const list = paths.slice(0, 6);
  await sql.begin(async (tx) => {
    await tx`delete from product_photos where product_id = ${productId}`;
    for (const [position, storage_path] of list.entries()) {
      await tx`insert into product_photos (product_id, storage_path, position) values (${productId}, ${storage_path}, ${position})`;
    }
  });
}

export async function setProductVideos(sql: Sql, productId: string, paths: string[]): Promise<void> {
  const list = paths.slice(0, 2);
  try {
    await sql.begin(async (tx) => {
      await tx`delete from product_videos where product_id = ${productId}`;
      for (const [position, storage_path] of list.entries()) {
        await tx`insert into product_videos (product_id, storage_path, position) values (${productId}, ${storage_path}, ${position})`;
      }
    });
  } catch (err: unknown) {
    if (list.length === 0 && (err as { code?: string })?.code === '42P01') return;
    throw err;
  }
}

export async function setProductStatus(
  sql: Sql, id: string, status: 'draft' | 'available' | 'hidden',
): Promise<{ ok: true } | { ok: false; reason: 'sem_foto' | 'bloqueada' }> {
  if (status === 'available') {
    const [c] = await sql`select count(*)::int as n from product_photos where product_id = ${id}`;
    if (c.n === 0) return { ok: false, reason: 'sem_foto' };
  }
  const r = await sql`
    update products
       set status = ${status}::product_status,
           published_at = case when ${status} = 'available' then coalesce(published_at, now()) else published_at end,
           updated_at = now()
     where id = ${id} and status in ('draft', 'available', 'hidden')
     returning id`;
  return r.length === 1 ? { ok: true } : { ok: false, reason: 'bloqueada' };
}

export async function duplicateProduct(sql: Sql, id: string): Promise<{ id: string } | null> {
  const original = await getAdminProduct(sql, id);
  if (!original) return null;
  const { id: newId } = await createProduct(sql, original);
  await setProductPhotos(sql, newId, original.photos);
  await setProductVideos(sql, newId, original.videos);
  return { id: newId };
}

export type AdminProductRow = {
  id: string; slug: string; title: string; brand: string; size: string; priceCents: number;
  status: ProductStatus; reservedUntil: Date | null; coverPath: string | null; updatedAt: Date;
};

export async function listAdminProducts(sql: Sql, f: { status?: ProductStatus; q?: string }): Promise<AdminProductRow[]> {
  const conds = [sql`true`];
  if (f.status) conds.push(sql`p.status = ${f.status}::product_status`);
  if (f.q) conds.push(sql`p.title ilike ${`%${f.q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`}`);
  const where = conds.reduce((acc, c) => sql`${acc} and ${c}`);
  const rows = await sql`
    select p.id, p.slug, p.title, p.brand, p.size, p.price_cents, p.status, p.reserved_until, p.updated_at,
           (select ph.storage_path from product_photos ph where ph.product_id = p.id order by ph.position limit 1) as cover_path
    from products p where ${where} order by p.updated_at desc limit 200`;
  return rows.map((r) => ({
    id: r.id, slug: r.slug, title: r.title, brand: r.brand, size: r.size, priceCents: r.price_cents,
    status: r.status, reservedUntil: r.reserved_until, coverPath: r.cover_path, updatedAt: r.updated_at,
  }));
}

export type AdminProduct = ProductCore & {
  id: string; slug: string; status: ProductStatus; reservedUntil: Date | null; photos: string[]; videos: string[];
};

export async function getAdminProduct(sql: Sql, id: string): Promise<AdminProduct | null> {
  const [r] = await sql`select * from products where id = ${id}`;
  if (!r) return null;
  const photos = await sql`select storage_path from product_photos where product_id = ${id} order by position`;
  let videos: { storage_path: string }[] = [];
  try {
    videos = await sql`select storage_path from product_videos where product_id = ${id} order by position`;
  } catch (err: unknown) {
    if ((err as { code?: string })?.code !== '42P01') throw err;
  }
  return {
    id: r.id as string, slug: r.slug as string, status: r.status as ProductStatus,
    reservedUntil: (r.reserved_until as Date | null) ?? null,
    title: r.title, brand: r.brand, category: r.category, size: r.size, condition: r.condition,
    priceCents: r.price_cents, originalPriceCents: r.original_price_cents, description: r.description,
    measurements: r.measurements, weightG: r.weight_g, heightCm: r.height_cm, widthCm: r.width_cm, lengthCm: r.length_cm,
    photos: photos.map((p) => p.storage_path as string),
    videos: videos.map((v) => v.storage_path as string),
  };
}
