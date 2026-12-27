import type { Metadata } from 'next';
import { NewProduct } from '@/components/painel/ProductEdit';
import { requireAdmin } from '@/lib/auth/admin';
import { db } from '@/lib/db/client';
import { getSettings } from '@/lib/db/settings-sql';

export const metadata: Metadata = { title: 'Nova peça — Painel' };

export default async function NovaPecaPage() {
  await requireAdmin();
  const { categoryDefaults } = await getSettings(db());
  return <NewProduct categoryDefaults={categoryDefaults} />;
}
