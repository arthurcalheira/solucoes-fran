import type { Metadata } from 'next';
import { SettingsView } from '@/components/painel/SettingsView';
import { requireAdmin } from '@/lib/auth/admin';
import { meConfig, meEnv } from '@/lib/config';
import { db } from '@/lib/db/client';
import { getSettings } from '@/lib/db/settings-sql';
import { parseMeResult } from '@/lib/settings/me-result';
import { getMeAccessToken } from '@/lib/shipping/me-tokens';
import { MeNotConnectedError } from '@/lib/shipping/melhor-envio';

export const metadata: Metadata = { title: 'Configurações — Painel' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function ConfiguracoesPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const sql = db();
  let settings = await getSettings(sql);
  let meConnected = settings.meConnected;
  let meResult = parseMeResult(first(sp.me), first(sp.motivo));

  // Se o token no banco venceu, tenta renovar já na abertura da tela; se o refresh token também venceu,
  // avisa claramente que precisa reconectar (em vez de continuar mostrando "Conectado").
  if (meConnected && settings.meTokenExpiresAt && settings.meTokenExpiresAt.getTime() <= Date.now()) {
    try {
      await getMeAccessToken(sql, meConfig());
      settings = await getSettings(sql);
    } catch (err) {
      if (err instanceof MeNotConnectedError) {
        meConnected = false;
        meResult ??= { result: 'erro', reason: 'expirado' };
      }
    }
  }

  return (
    <SettingsView
      me={{
        connected: meConnected,
        expiresAt: settings.meTokenExpiresAt,
        env: meEnv(),
        result: meResult,
      }}
      origin={settings.origin}
      defaults={settings.categoryDefaults}
    />
  );
}
