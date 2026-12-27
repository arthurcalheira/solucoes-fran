import type { Metadata } from 'next';
import { SettingsView } from '@/components/painel/SettingsView';
import { requireAdmin } from '@/lib/auth/admin';
import { meEnv } from '@/lib/config';
import { db } from '@/lib/db/client';
import { getSettings } from '@/lib/db/settings-sql';
import { parseMeResult } from '@/lib/settings/me-result';

export const metadata: Metadata = { title: 'Configurações — Painel' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function ConfiguracoesPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const settings = await getSettings(db());

  return (
    <SettingsView
      me={{
        connected: settings.meConnected,
        expiresAt: settings.meTokenExpiresAt,
        env: meEnv(),
        result: parseMeResult(first(sp.me), first(sp.motivo)),
      }}
      origin={settings.origin}
      defaults={settings.categoryDefaults}
    />
  );
}
