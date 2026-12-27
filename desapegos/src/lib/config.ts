import type { MeConfig } from '@/lib/shipping/melhor-envio';
import type { EmailConfig } from '@/lib/email/send';
import type { MpConfig } from '@/lib/payments/mercado-pago';

export { RESERVE_MINUTES } from '@/lib/constants';

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variável de ambiente ausente: ${name}`);
  return value;
}

export function siteUrl(): string {
  return requireEnv('NEXT_PUBLIC_SITE_URL').replace(/\/$/, '');
}

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function meEnv(): MeConfig['env'] {
  return process.env.ME_ENV === 'production' ? 'production' : 'sandbox';
}

export function meConfig(): MeConfig {
  return {
    env: meEnv(),
    clientId: requireEnv('ME_CLIENT_ID'),
    clientSecret: requireEnv('ME_CLIENT_SECRET'),
    contactEmail: requireEnv('ME_CONTACT_EMAIL'),
  };
}

export function mpConfig(): MpConfig {
  return { accessToken: requireEnv('MP_ACCESS_TOKEN') };
}

export function emailConfig(): EmailConfig {
  return {
    apiKey: process.env.RESEND_API_KEY,
    from: process.env.EMAIL_FROM ?? 'Desapegos da Fran <pedidos@cuponsdafran.com.br>',
  };
}

export function franEmail(): string {
  return requireEnv('FRAN_NOTIFY_EMAIL');
}
