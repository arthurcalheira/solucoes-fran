import type { Sql } from './client';
import {
  brandsMatching, isBrand, isCategory, isCondition, isSize, mergeBrandTerms,
  type Brand, type Category, type Condition, type Size,
} from '@/lib/catalog';
import type { DisplayStatus, Measurements } from '@/lib/types';

export type Ordem = 'novidades' | 'menor-preco' | 'maior-preco';

export type StorefrontFilters = {
  categoria?: Category;
  marca: Brand[];
  tamanho: Size[];
  estado: Condition[];
  min?: number;
  max?: number;
  q?: string;
  ordem: Ordem;
  pagina: number;
};

export type StorefrontItem = {
  id: string;
  slug: string;
  title: string;
  brand: Brand;
  category: Category;
  size: Size;
  condition: Condition;
  priceCents: number;
  originalPriceCents: number | null;
  displayStatus: DisplayStatus;
  coverPath: string | null;
};

type Params = Record<string, string | string[] | undefined>;

function list(v: string | string[] | undefined): string[] {
  if (v === undefined) return [];
  return (Array.isArray(v) ? v : [v]).flatMap((s) => s.split(',')).map((s) => s.trim()).filter(Boolean);
}

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function reais(v: string | string[] | undefined): number | undefined {
  const s = first(v);
  if (!s || !/^\d{1,6}$/.test(s)) return undefined;
  return Number(s) * 100;
}

export function parseFilters(sp: Params): StorefrontFilters {
  const categoria = first(sp.categoria);
  const ordem = first(sp.ordem);
  const paginaText = first(sp.pagina) ?? '';
  const pagina = /^\d{1,4}$/.test(paginaText) ? Number(paginaText) : 1;
  // Caracteres de controle saem antes de tudo: o Postgres recusa NUL em texto e a página responderia 500.
  const q = first(sp.q)?.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 60);
  return {
    categoria: isCategory(categoria) ? categoria : undefined,
    marca: list(sp.marca).filter(isBrand),
    tamanho: list(sp.tamanho).filter(isSize),
    estado: list(sp.estado).filter(isCondition),
    min: reais(sp.min),
    max: reais(sp.max),
    q: q || undefined,
    ordem: ordem === 'menor-preco' || ordem === 'maior-preco' ? ordem : 'novidades',
    pagina: pagina >= 1 ? pagina : 1,
  };
}

export function searchTerms(q: string): string[] {
  return q.split(/\s+/).filter(Boolean).slice(0, 6);
}

const COLUMNS = (sql: Sql) => sql`
  id, slug, title, brand, category, size, condition, price_cents, original_price_cents, display_status, cover_path`;

function toItem(r: Record<string, any>): StorefrontItem {
  return {
    id: r.id, slug: r.slug, title: r.title, brand: r.brand, category: r.category, size: r.size,
    condition: r.condition, priceCents: r.price_cents, originalPriceCents: r.original_price_cents,
    displayStatus: r.display_status, coverPath: r.cover_path,
  };
}

export async function listStorefront(sql: Sql, f: StorefrontFilters, pageSize = 24) {
  const conds = [sql`true`];
  if (f.categoria) conds.push(sql`category = ${f.categoria}`);
  if (f.marca.length) conds.push(sql`brand = any(${f.marca}::text[])`);
  if (f.tamanho.length) conds.push(sql`size = any(${f.tamanho}::text[])`);
  if (f.estado.length) conds.push(sql`condition = any(${f.estado}::text[])`);
  if (f.min !== undefined) conds.push(sql`price_cents >= ${f.min}`);
  if (f.max !== undefined) conds.push(sql`price_cents <= ${f.max}`);
  // Cada termo precisa aparecer no título, na descrição ou no nome da marca ("vestido farm", "dress to").
  for (const term of mergeBrandTerms(searchTerms(f.q ?? ''))) {
    const like = `%${term.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
    conds.push(sql`(title ilike ${like} or description ilike ${like} or brand = any(${brandsMatching(term)}::text[]))`);
  }
  const where = conds.reduce((acc, c) => sql`${acc} and ${c}`);
  const order =
    f.ordem === 'menor-preco' ? sql`price_cents asc` :
    f.ordem === 'maior-preco' ? sql`price_cents desc` :
    sql`published_at desc`;
  const rows = await sql`
    select ${COLUMNS(sql)}, count(*) over ()::int as total
    from storefront_products
    where ${where}
    order by (display_status = 'sold') asc, ${order}, id
    limit ${pageSize} offset ${(f.pagina - 1) * pageSize}`;
  return { items: rows.map(toItem), total: rows[0]?.total ?? 0 };
}

/** Slugs nascem de `slugify` (minúsculas, dígitos e hífen). O resto é URL hostil: o Postgres recusa NUL em texto e a página daria 500. */
const SLUG_RE = /^[a-z0-9-]{1,140}$/;

export function isValidSlug(slug: string): boolean {
  return SLUG_RE.test(slug);
}

export async function getStorefrontProduct(sql: Sql, slug: string) {
  if (!isValidSlug(slug)) return null;
  const [r] = await sql`select ${COLUMNS(sql)}, description, measurements from storefront_products where slug = ${slug}`;
  if (!r) return null;
  const photos = await sql`select storage_path from product_photos where product_id = ${r.id} order by position`;
  let videos: { storage_path: string }[] = [];
  try {
    videos = await sql`select storage_path from product_videos where product_id = ${r.id} order by position`;
  } catch (err: unknown) {
    if ((err as { code?: string })?.code !== '42P01') throw err;
  }
  return {
    ...toItem(r),
    description: r.description as string,
    measurements: r.measurements as Measurements,
    photos: photos.map((p) => p.storage_path as string),
    videos: videos.map((v) => v.storage_path as string),
  };
}

/** Sugestões para a página da peça: só disponíveis, sem a própria; mesma categoria, depois mesma marca, depois as mais novas. */
export async function listRelated(
  sql: Sql,
  p: { id: string; category: Category; brand: Brand },
  limit = 4,
): Promise<StorefrontItem[]> {
  const rows = await sql`
    select ${COLUMNS(sql)}
    from storefront_products
    where display_status = 'available' and id <> ${p.id}
    order by (category = ${p.category}) desc, (brand = ${p.brand}) desc, published_at desc, id
    limit ${limit}`;
  return rows.map(toItem);
}

/** Peças disponíveis por marca (reservada com prazo vencido conta como disponível). */
export async function getBrandCounts(sql: Sql): Promise<Partial<Record<Brand, number>>> {
  const brands = await sql`select brand, count(*)::int as n from storefront_products where display_status = 'available' group by brand`;
  return Object.fromEntries(brands.map((b) => [b.brand, b.n])) as Partial<Record<Brand, number>>;
}
