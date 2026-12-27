export type ExternalService = 'mercado_pago' | 'melhor_envio' | 'resend';

/** Quanto esperar por uma resposta de serviço externo. Passou disso, o fetch aborta com `TimeoutError` (que não é `ExternalServiceError`). */
export const EXTERNAL_TIMEOUT_MS = 15_000;

export class ExternalServiceError extends Error {
  constructor(
    public readonly service: ExternalService,
    public readonly status: number,
    public readonly body: unknown,
  ) {
    super(`${service} respondeu ${status}: ${typeof body === 'string' ? body : JSON.stringify(body)}`);
  }
}

export function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
