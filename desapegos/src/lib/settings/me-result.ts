/** O que a URL diz na volta da autorização (`?me=ok`, `?me=erro&motivo=state`). Só os códigos conhecidos viram texto. */
export type MeResult = { result: 'ok' } | { result: 'erro'; reason: string | null };

const REASONS: Record<string, string> = {
  state: 'A autorização expirou ou não confere (ela vale por 10 minutos). Toque em “Conectar Melhor Envio” e tente de novo.',
  negado: 'A autorização foi cancelada no Melhor Envio. Toque em “Conectar Melhor Envio” e aceite o acesso para continuar.',
  troca: 'O Melhor Envio não aceitou a conexão. Tente de novo em alguns minutos.',
  gravar: 'A conta conectou, mas não conseguimos guardar a conexão. Tente de novo.',
  config: 'O site ainda não tem as chaves do aplicativo do Melhor Envio. Peça a quem cuida do site para configurar.',
  expirado: 'A conexão com o Melhor Envio venceu e o frete ficou fora do ar. Toque em “Conectar Melhor Envio” para reconectar.',
};

export const ME_REASON_FALLBACK =
  'Não foi possível conectar o Melhor Envio. Tente de novo; se continuar, peça ajuda a quem cuida do site.';

// Valor que vem da URL: só vale chave própria (`constructor`, `__proto__` e `toString` existem em qualquer objeto).
const isKnownReason = (code: string | null | undefined): code is string => typeof code === 'string' && Object.hasOwn(REASONS, code);

export function parseMeResult(me: string | undefined, motivo: string | undefined): MeResult | null {
  if (me === 'ok') return { result: 'ok' };
  if (me === 'erro') return { result: 'erro', reason: isKnownReason(motivo) ? motivo : null };
  return null;
}

export function meErrorText(reason: string | null | undefined): string {
  return isKnownReason(reason) ? REASONS[reason] : ME_REASON_FALLBACK;
}
