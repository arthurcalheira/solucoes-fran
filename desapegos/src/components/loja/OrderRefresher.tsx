'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';

const EVERY_MS = 3_000;
const FOR_MS = 60_000;

/**
 * Pedido aguardando pagamento: o aviso do Mercado Pago pode chegar depois de a compradora voltar para cá,
 * então a página se atualiza a cada 3 s por até 60 s. Quem sai para pagar o Pix no app do banco e volta
 * ganha uma atualização na hora e mais 60 s de espera. Quando o status muda, o servidor deixa de renderizar isto.
 */
export function OrderRefresher() {
  const router = useRouter();
  const [waiting, setWaiting] = useState(true);
  const [round, setRound] = useState(0);

  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      if (Date.now() - startedAt >= FOR_MS) {
        window.clearInterval(timer);
        setWaiting(false);
      }
      if (!document.hidden) router.refresh();
    }, EVERY_MS);

    const onVisible = () => {
      if (document.hidden) return;
      router.refresh();
      setWaiting(true);
      setRound((n) => n + 1); // recomeça os 60 s
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [router, round]);

  return (
    <div className="mt-5 max-w-[34rem] rounded-card bg-well px-4 py-3.5">
      {waiting ? (
        <p role="status" className="flex items-center gap-2.5 text-[0.95rem] leading-snug">
          <span aria-hidden="true" className="size-4 shrink-0 animate-spin rounded-full border-2 border-ink border-t-transparent" />
          Esta página atualiza sozinha assim que o pagamento cair.
        </p>
      ) : (
        <div role="status">
          <p className="text-[0.95rem] leading-snug">
            Ainda não recebemos a confirmação. Se você já pagou, ela costuma chegar em poucos minutos.
          </p>
          <p className="mt-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                router.refresh();
                setWaiting(true);
                setRound((n) => n + 1);
              }}
            >
              Conferir de novo
            </Button>
          </p>
        </div>
      )}
    </div>
  );
}
