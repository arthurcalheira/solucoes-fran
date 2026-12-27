import type { Brand } from '@/lib/catalog';
import type { StorefrontFilters } from '@/lib/db/storefront-sql';

/** URL do catálogo (na raiz) para um conjunto de filtros: listas separadas por vírgula, preço em reais. */
export function catalogHref(f: StorefrontFilters, patch: Partial<StorefrontFilters> = {}): string {
  const n = { ...f, ...patch };
  const sp = new URLSearchParams();
  if (n.categoria) sp.set('categoria', n.categoria);
  if (n.marca.length) sp.set('marca', n.marca.join(','));
  if (n.tamanho.length) sp.set('tamanho', n.tamanho.join(','));
  if (n.estado.length) sp.set('estado', n.estado.join(','));
  if (n.min !== undefined) sp.set('min', String(n.min / 100));
  if (n.max !== undefined) sp.set('max', String(n.max / 100));
  if (n.q) sp.set('q', n.q);
  if (n.ordem !== 'novidades') sp.set('ordem', n.ordem);
  if (n.pagina > 1) sp.set('pagina', String(n.pagina));
  const qs = sp.toString().replace(/%2C/g, ',');
  return qs ? `/?${qs}` : '/';
}

/** Aba de marca acesa: Todas sem marca, a marca quando é uma só, nenhuma quando o filtro tem várias. */
export function activeBrandTab(f: StorefrontFilters): Brand | 'todas' | null {
  if (f.marca.length === 0) return 'todas';
  return f.marca.length === 1 ? f.marca[0] : null;
}

/** Algum filtro valendo (ordem e página não contam). */
export function hasActiveFilters(f: StorefrontFilters): boolean {
  return Boolean(
    f.categoria || f.marca.length || f.tamanho.length || f.estado.length || f.min !== undefined || f.max !== undefined || f.q,
  );
}
