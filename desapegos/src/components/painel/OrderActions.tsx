'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import {
  generateLabelAction, markPostedAction, refundAction, type LabelHelp, type LabelResult, type OrderActionResult,
} from '@/app/painel/(protegido)/pedidos/actions';
import { Button, buttonClasses } from '@/components/ui/Button';

export type OrderActionsApi = {
  generateLabel: (orderId: string) => Promise<LabelResult>;
  markPosted: (orderId: string) => Promise<OrderActionResult>;
  refund: (orderId: string) => Promise<OrderActionResult>;
};

const serverActions: OrderActionsApi = {
  generateLabel: generateLabelAction,
  markPosted: markPostedAction,
  refund: refundAction,
};

const OFFLINE = 'Não conseguimos falar com o painel. Confira a internet e tente de novo.';
const TEXT_LINK = 'inline-flex min-h-11 items-center gap-1 font-semibold underline decoration-1 underline-offset-[0.3em]';

/** Só link https vira botão: o endereço da etiqueta vem de fora. */
const safeUrl = (url: string | null) => (url?.startsWith('https://') ? url : null);

const ALERT_ICON = (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0 text-accent">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5v5.5M12 16.4v.1" />
  </svg>
);

const CHECK_ICON = (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-success">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

/** Giro discreto enquanto a compra corre; com movimento reduzido fica parado e o texto do botão diz o que acontece. */
const SPINNER = <span aria-hidden="true" className="size-4 shrink-0 animate-spin rounded-full border-2 border-ink-soft border-t-transparent" />;

const NEW_TAB = <span className="sr-only"> (abre em outra aba)</span>;

function HelpLink({ help }: { help: LabelHelp }) {
  if (help === 'configuracoes') {
    return (
      <Link href="/painel/configuracoes" className={TEXT_LINK}>
        Abrir Configurações
      </Link>
    );
  }
  return (
    <a href="https://melhorenvio.com.br/" target="_blank" rel="noopener noreferrer" className={TEXT_LINK}>
      {help === 'saldo' ? 'Recarregar no Melhor Envio' : 'Abrir o Melhor Envio'}
      {NEW_TAB}
    </a>
  );
}

type BarProps = {
  orderId: string;
  status: 'paid' | 'label_generated';
  labelUrl: string | null;
  /** Pedido pago de vários volumes: a etiqueta sai no site do Melhor Envio, então não há "Gerar etiqueta", só "Marquei como postado". */
  manyVolumes?: boolean;
  api?: OrderActionsApi;
};

/**
 * Barra de ação do pedido, sempre ao alcance do polegar: gerar a etiqueta (pedido pago) ou
 * abrir a etiqueta e marcar como postado (etiqueta gerada).
 * Gerar etiqueta compra de verdade: enquanto a compra corre o botão não aceita outro toque.
 */
export function OrderActionBar({ orderId, status, labelUrl, manyVolumes = false, api = serverActions }: BarProps) {
  const [isPending, startTransition] = useTransition();
  const [running, setRunning] = useState<'etiqueta' | 'postado' | null>(null);
  const [error, setError] = useState<{ text: string; help?: LabelHelp } | null>(null);
  const [freshLabel, setFreshLabel] = useState<string | null>(null);
  const [posted, setPosted] = useState(false);
  // `isPending` só vira verdadeiro no próximo desenho: a trava contra o segundo toque precisa valer na hora.
  const locked = useRef(false);

  const label = safeUrl(freshLabel ?? labelUrl);
  const mode = freshLabel ? 'label_generated' : status;

  function run(which: 'etiqueta' | 'postado', call: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setRunning(which);
    setError(null);
    startTransition(async () => {
      try {
        await call();
      } catch {
        setError({ text: OFFLINE });
      } finally {
        locked.current = false;
      }
    });
  }

  const generate = () =>
    run('etiqueta', async () => {
      const result = await api.generateLabel(orderId);
      if ('error' in result) setError({ text: result.error, help: result.help });
      else setFreshLabel(result.labelUrl);
    });

  const markPosted = () =>
    run('postado', async () => {
      const result = await api.markPosted(orderId);
      if ('error' in result) setError({ text: result.error });
      else setPosted(true);
    });

  const buying = isPending && running === 'etiqueta';

  return (
    <div className="sticky bottom-0 z-20 -mx-4 mt-10 border-t border-line bg-cream px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6">
      <div className="sm:flex sm:items-center sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <div role="alert">
            {error && (
              <div className="mb-3 flex max-w-[40rem] gap-2.5 rounded-card bg-well px-4 py-3 text-[0.95rem] leading-snug sm:mb-0">
                {ALERT_ICON}
                <div className="min-w-0">
                  <p className="font-semibold">{error.text}</p>
                  {error.help && (
                    <p className="-mb-2">
                      <HelpLink help={error.help} />
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
          <div role="status">
            {buying && <p className="mb-3 text-sm leading-snug text-ink-soft sm:mb-0">Leva alguns segundos. Fique nesta tela até terminar.</p>}
            {posted && (
              <p className="flex gap-2 text-sm leading-snug font-semibold">
                {CHECK_ICON}
                Pedido marcado como postado.
              </p>
            )}
            {mode === 'label_generated' && freshLabel && !posted && !error && !isPending && (
              <p className="mb-3 flex gap-2 text-sm leading-snug font-semibold sm:mb-0">
                {CHECK_ICON}
                Etiqueta pronta.
              </p>
            )}
          </div>
        </div>

        {!posted && (
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row-reverse sm:gap-3">
            {mode === 'paid' && !manyVolumes ? (
              <Button aria-disabled={isPending} aria-busy={buying} onClick={generate} className="sm:px-9!">
                {buying && SPINNER}
                {buying ? 'Comprando etiqueta…' : 'Gerar etiqueta'}
              </Button>
            ) : (
              <>
                {label && (
                  <a href={label} target="_blank" rel="noopener noreferrer" className={buttonClasses({ className: 'sm:px-9!' })}>
                    Abrir etiqueta
                    {NEW_TAB}
                  </a>
                )}
                <Button variant={label ? 'secondary' : 'primary'} aria-disabled={isPending} aria-busy={isPending && running === 'postado'} onClick={markPosted}>
                  {isPending && running === 'postado' ? 'Marcando…' : 'Marquei como postado'}
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

type RefundProps = {
  orderId: string;
  /** Total do pedido já formatado; é o valor que volta para a compradora. */
  total: string;
  customerName: string;
  api?: OrderActionsApi;
};

/** Estorno do pedido em conflito. Devolve dinheiro de verdade: só acontece depois de uma confirmação explícita. */
export function RefundAction({ orderId, total, customerName, api = serverActions }: RefundProps) {
  const [isPending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const question = useRef<HTMLParagraphElement>(null);
  const locked = useRef(false);

  useEffect(() => {
    if (confirming) question.current?.focus();
  }, [confirming]);

  function refund() {
    if (locked.current) return;
    locked.current = true;
    setError('');
    startTransition(async () => {
      try {
        const result = await api.refund(orderId);
        if ('error' in result) setError(result.error);
        else setDone(true);
      } catch {
        setError(OFFLINE);
      } finally {
        locked.current = false;
      }
      setConfirming(false);
    });
  }

  if (done) {
    return (
      <p role="status" className="mt-4 flex gap-2 text-sm leading-snug font-semibold">
        {CHECK_ICON}
        Pagamento estornado. {total} voltam para {customerName}.
      </p>
    );
  }

  return (
    <div className="mt-4 border-t border-line pt-4">
      {confirming ? (
        <div className="rounded-card bg-well px-4 py-4">
          <p ref={question} tabIndex={-1} className="max-w-[52ch] font-semibold outline-none">
            Devolver {total} para {customerName}?
            <span className="mt-1 block text-sm font-normal text-ink-soft">
              O valor inteiro volta pelo mesmo meio de pagamento. Não dá para desfazer.
            </span>
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" aria-disabled={isPending} aria-busy={isPending} onClick={refund}>
              {isPending ? 'Estornando…' : 'Sim, estornar'}
            </Button>
            <Button variant="secondary" size="sm" aria-disabled={isPending} onClick={() => !isPending && setConfirming(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <p className="max-w-[52ch] text-sm text-ink-soft">
            Não deu para combinar outra solução? Devolva o pagamento inteiro pelo Mercado Pago.
          </p>
          <div className="shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setError('');
                setConfirming(true);
              }}
            >
              Estornar pagamento
            </Button>
          </div>
        </div>
      )}

      <div role="alert">
        {error && (
          <p className="mt-4 flex gap-2 text-sm leading-snug font-semibold">
            {ALERT_ICON}
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
