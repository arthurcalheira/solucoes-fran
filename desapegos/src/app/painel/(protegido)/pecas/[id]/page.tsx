import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EditProduct } from '@/components/painel/ProductEdit';
import { isReservedNow } from '@/components/painel/ProductStatusLabel';
import { requireAdmin } from '@/lib/auth/admin';
import { getAdminProduct } from '@/lib/db/admin-products-sql';
import { db } from '@/lib/db/client';
import { getSettings } from '@/lib/db/settings-sql';
import { getStorefrontProduct } from '@/lib/db/storefront-sql';
import { isUuid } from '@/lib/products/form';

export const metadata: Metadata = { title: 'Editar peça — Painel' };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function EditarPecaPage({ params, searchParams }: Props) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const sql = db();
  const product = await getAdminProduct(sql, id);
  if (!product) notFound();

  // Uma consulta por vez: o banco local de desenvolvimento só tem uma sessão e embaralha consultas paralelas.
  const { categoryDefaults } = await getSettings(sql);
  const inStore = await getStorefrontProduct(sql, product.slug);
  const sp = await searchParams;

  return (
    <EditProduct
      product={product}
      categoryDefaults={categoryDefaults}
      reservedUntil={isReservedNow(product.status, product.reservedUntil) ? product.reservedUntil : null}
      storeHref={inStore ? `/peca/${product.slug}` : null}
      flags={{
        saved: first(sp.salvo) === '1',
        published: first(sp.publicada) === '1',
        duplicated: first(sp.duplicada) === '1',
        warning: first(sp.aviso) ?? null,
      }}
    />
  );
}
