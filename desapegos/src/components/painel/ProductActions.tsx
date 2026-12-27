'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import {
  duplicateAction, markSoldOfflineAction, setStatusAction, type ActionResult,
} from '@/app/painel/(protegido)/pecas/actions';
import { Button } from '@/components/ui/Button';
import type { ProductStatus } from '@/lib/types';

export type ProductActionsApi = {
  setStatus: (id: string, status: 'draft' | 'available' | 'hidden') => Promise<ActionResult>;
  markSold: (id: string) => Promise<ActionResult>;
  duplicate: (id: string) => Promise<ActionResult>;
};

const serverActions: ProductActionsApi = {
  setStatus: setStatusAction,
  markSold: markSoldOfflineAction,
  duplicate: duplicateAction,
};

type Running = 'ocultar' | 'publicar' | 'duplicar' | 'vendida';

const OFFLINE = 'Não conseguimos falar com o painel. Confira a internet e tente de novo.';

function Row({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-col gap-3 border-b border-line py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <p className="max-w-[52ch] text-sm text-ink-soft">{text}</p>
      <div className="flex shrink-0 flex-wrap gap-2">{children}</div>
    </li>
  );
}

type Props = {
  id: string;
  status: ProductStatus;
  /** Reserva valendo agora: uma compradora está pagando. `null` quando não há. */
  reservedUntil: string | null;
  api?: ProductActionsApi;
};

/** Ações da peça que não passam pelo formulário: ocultar ou publicar de novo, duplicar, vendida fora do site. */
export function ProductActions({ id, status, reservedUntil, api = serverActions }: Props) {
  const [isPending, startTransition] = useTransition();
  const [running, setRunning] = useState<Running | null>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [confirming, setConfirming] = useState(false);
  const question = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (confirming) question.current?.focus();
  }, [confirming]);

  const locked = reservedUntil !== null;
  // Reserva vencida vale como disponível: o servidor acerta a situação antes de mudar.
  const inStore = status === 'available' || (status === 'reserved' && !locked);

  function run(which: Running, call: () => Promise<ActionResult>, success: string) {
    if (isPending) return;
    setRunning(which);
    setError('');
    setDone('');
    startTransition(async () => {
      try {
        const result = await call();
        // Duplicar não volta quando dá certo: o painel abre a cópia.
        if (result?.ok === false) setError(result.message);
        else if (result?.ok) setDone(success);
      } catch {
        setError(OFFLINE);
      }
      setConfirming(false);
    });
  }

  const busy = (which: Running) => isPending && running === which;

  return (
    <section aria-labelledby="pa-titulo" className="mt-10">
      <h2 id="pa-titulo" className="display text-heading">
        Mais ações
      </h2>

      {locked && (
        <p className="mt-3 max-w-[60ch] text-sm">
          Uma compradora está pagando por esta peça (reserva até {reservedUntil}). Enquanto isso não dá para ocultar nem
          marcar como vendida.
        </p>
      )}

      <ul role="list" className="mt-3 border-t border-line">
        {inStore && (
          <Row text="Tira a peça da loja sem apagar nada. Ela fica guardada aqui e pode voltar quando você quiser.">
            <Button variant="secondary" size="sm" aria-disabled={isPending} onClick={() => run('ocultar', () => api.setStatus(id, 'hidden'), 'Peça ocultada. Ela não aparece mais na loja.')}>
              {busy('ocultar') ? 'Ocultando…' : 'Ocultar da loja'}
            </Button>
          </Row>
        )}
        {status === 'hidden' && (
          <Row text="Esta peça está oculta: ninguém vê na loja. Publicar de novo coloca a peça de volta à venda.">
            <Button size="sm" aria-disabled={isPending} onClick={() => run('publicar', () => api.setStatus(id, 'available'), 'Peça publicada de novo.')}>
              {busy('publicar') ? 'Publicando…' : 'Publicar de novo'}
            </Button>
          </Row>
        )}
        <Row text="Cria um rascunho com os mesmos dados e as mesmas fotos, para cadastrar uma peça parecida mais rápido.">
          <Button variant="secondary" size="sm" aria-disabled={isPending} onClick={() => run('duplicar', () => api.duplicate(id), '')}>
            {busy('duplicar') ? 'Duplicando…' : 'Duplicar'}
          </Button>
        </Row>
        {status !== 'sold' && !locked && (
          <li className="border-b border-line py-4">
            {confirming ? (
              <div className="rounded-card bg-well px-4 py-4">
                <p ref={question} tabIndex={-1} className="max-w-[52ch] font-semibold outline-none">
                  Marcar como vendida?
                  <span className="mt-1 block text-sm font-normal text-ink-soft">
                    A peça sai da venda e fica com o selo “vendida”. Não dá para desfazer pelo painel.
                  </span>
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" aria-disabled={isPending} onClick={() => run('vendida', () => api.markSold(id), 'Peça marcada como vendida.')}>
                    {busy('vendida') ? 'Marcando…' : 'Sim, foi vendida'}
                  </Button>
                  <Button variant="secondary" size="sm" aria-disabled={isPending} onClick={() => !isPending && setConfirming(false)}>
                    Cancelar
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <p className="max-w-[52ch] text-sm text-ink-soft">
                  Vendeu pelo direct ou pessoalmente? Marque aqui para ninguém comprar a mesma peça pelo site.
                </p>
                <div className="shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-disabled={isPending}
                    onClick={() => {
                      if (isPending) return;
                      setError('');
                      setDone('');
                      setConfirming(true);
                    }}
                  >
                    Marcar como vendida fora do site
                  </Button>
                </div>
              </div>
            )}
          </li>
        )}
      </ul>

      <div role="alert">
        {error && (
          <p className="mt-4 flex gap-2 text-sm leading-snug font-semibold">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-accent">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7.5v5.5M12 16.4v.1" />
            </svg>
            {error}
          </p>
        )}
      </div>
      <div role="status">
        {done && (
          <p className="mt-4 flex gap-2 text-sm leading-snug font-semibold">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-success">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
            {done}
          </p>
        )}
      </div>
    </section>
  );
}
