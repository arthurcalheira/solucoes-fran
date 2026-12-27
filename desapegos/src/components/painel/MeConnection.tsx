import { buttonClasses } from '@/components/ui/Button';
import { meErrorText, type MeResult } from '@/lib/settings/me-result';
import { Notice } from './Notice';

const DAY_MONTH = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });

type Props = {
  connected: boolean;
  /** Quando o acesso atual vence; o site renova antes, sozinho. */
  expiresAt: Date | null;
  env: 'sandbox' | 'production';
  result: MeResult | null;
  now?: Date;
};

/** Situação da conta do Melhor Envio e o botão para conectar. Não toca em token nenhum: só sabe se existe e até quando vale. */
export function MeConnection({ connected, expiresAt, env, result, now = new Date() }: Props) {
  const renewal =
    expiresAt && expiresAt.getTime() > now.getTime()
      ? `Renova sozinho até ${DAY_MONTH.format(expiresAt)}.`
      : 'Renova sozinho na próxima vez que o site precisar.';

  return (
    <div>
      <div role={result?.result === 'erro' ? 'alert' : 'status'} className={result ? 'mb-4' : undefined}>
        {result?.result === 'ok' && <Notice tone="success">Conta do Melhor Envio conectada.</Notice>}
        {result?.result === 'erro' && <Notice tone="problem">{meErrorText(result.reason)}</Notice>}
      </div>

      <div className="flex flex-col gap-4 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {connected ? (
              <>
                <span className="caps inline-flex h-6 items-center gap-1.5 whitespace-nowrap">
                  <span aria-hidden="true" className="size-2 rounded-full bg-success" />
                  Conectado
                </span>
                <span className="text-sm text-ink-soft">{renewal}</span>
              </>
            ) : (
              <span className="caps inline-flex h-6 items-center rounded-full bg-mark px-2.5 whitespace-nowrap">Não conectado</span>
            )}
          </p>
          <p className="mt-1.5 max-w-[46ch] text-sm text-ink-soft">
            {env === 'production'
              ? 'Ambiente real: as etiquetas valem nos Correios e são pagas com o seu saldo do Melhor Envio.'
              : 'Ambiente de testes (sandbox): nada é cobrado e as etiquetas não valem nos Correios.'}
          </p>
        </div>
        {/* Link comum, não <Link>: é uma rota do servidor que redireciona para fora do site, não uma página para pré-carregar. */}
        <a href="/api/melhor-envio/conectar" className={buttonClasses({ variant: connected ? 'secondary' : 'primary', size: 'sm', className: 'shrink-0' })}>
          {connected ? 'Reconectar' : 'Conectar Melhor Envio'}
        </a>
      </div>
      {connected && <p className="mt-3 text-sm text-ink-soft">Se o site avisar que a conta saiu do ar, toque em “Reconectar”.</p>}
    </div>
  );
}
