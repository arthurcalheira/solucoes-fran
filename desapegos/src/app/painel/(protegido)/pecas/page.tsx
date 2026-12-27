import type { Metadata } from 'next';
import { ProductList, STATUS_FILTERS } from '@/components/painel/ProductList';
import { isReservedNow } from '@/components/painel/ProductStatusLabel';
import { requireAdmin } from '@/lib/auth/admin';
import { listAdminProducts, type AdminProductRow } from '@/lib/db/admin-products-sql';
import { db } from '@/lib/db/client';
import type { ProductStatus } from '@/lib/types';

export const metadata: Metadata = { title: 'Peças — Painel' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function PecasPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const status = STATUS_FILTERS.map(([value]) => value).find((value) => value !== undefined && value === first(sp.status));
  const q = first(sp.q)?.trim().slice(0, 60) || undefined;

  const rows = await listForPanel(status, q);
  return <ProductList rows={rows} status={status} q={q} />;
}

/**
 * A reserva vencida continua gravada como "reserved" até alguém tocar na peça, mas para a Fran (e para a loja)
 * ela já está disponível: entra em "Disponíveis" e sai de "Reservadas".
 */
async function listForPanel(status: ProductStatus | undefined, q: string | undefined): Promise<AdminProductRow[]> {
  const sql = db();
  if (status === 'reserved') {
    return (await listAdminProducts(sql, { status, q })).filter((r) => isReservedNow(r.status, r.reservedUntil));
  }
  if (status === 'available') {
    const available = await listAdminProducts(sql, { status, q });
    const lapsed = (await listAdminProducts(sql, { status: 'reserved', q })).filter((r) => !isReservedNow(r.status, r.reservedUntil));
    return [...available, ...lapsed].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }
  return listAdminProducts(sql, { status, q });
}
