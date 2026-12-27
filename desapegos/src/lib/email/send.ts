import { EXTERNAL_TIMEOUT_MS, ExternalServiceError, safeJson } from '@/lib/errors';
import type { EmailMessage } from './templates';

export type EmailConfig = { apiKey: string | undefined; from: string; fetch?: typeof fetch };

export async function sendEmail(cfg: EmailConfig, msg: EmailMessage): Promise<void> {
  if (!cfg.apiKey) {
    // Em produção a falta da chave é falha de verdade: quem reivindicou o envio devolve para a fila e o erro aparece no log.
    if (process.env.NODE_ENV === 'production') throw new Error(`RESEND_API_KEY ausente; e-mail não enviado: "${msg.subject}"`);
    console.warn(`[email] RESEND_API_KEY ausente; não enviado: "${msg.subject}" → ${msg.to}`);
    return;
  }
  const res = await (cfg.fetch ?? fetch)('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: cfg.from, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
    signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS), // estouro sobe como TimeoutError, sem virar ExternalServiceError
  });
  if (!res.ok) throw new ExternalServiceError('resend', res.status, safeJson(await res.text()));
}
