import type { Sql } from './client';
import type { Brand, Category, Size } from '@/lib/catalog';
import type { DisplayStatus } from '@/lib/types';

export type CartProduct = {
  id: string;
  slug: string;
  title: string;
  brand: Brand;
  category: Category;
  size: Size;
  priceCents: number;
  originalPriceCents: number | null;
  displayStatus: DisplayStatus;
  coverPath: string | null;
  weightG: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
};

export async function getCartProducts(sql: Sql, ids: string[]): Promise<CartProduct[]> {
  if (ids.length === 0) return [];
  const rows = await sql`
    select id, slug, title, brand, category, size, price_cents, original_price_cents, display_status,
           cover_path, weight_g, height_cm, width_cm, length_cm
    from storefront_products where id = any(${ids}::uuid[])`;
  return rows.map((r) => ({
    id: r.id, slug: r.slug, title: r.title, brand: r.brand, category: r.category, size: r.size,
    priceCents: r.price_cents, originalPriceCents: r.original_price_cents, displayStatus: r.display_status,
    coverPath: r.cover_path, weightG: r.weight_g, heightCm: r.height_cm, widthCm: r.width_cm, lengthCm: r.length_cm,
  }));
}

export function toPublicCartItem(p: CartProduct) {
  return {
    id: p.id, slug: p.slug, title: p.title, brand: p.brand, size: p.size,
    priceCents: p.priceCents, originalPriceCents: p.originalPriceCents, coverPath: p.coverPath,
  };
}
