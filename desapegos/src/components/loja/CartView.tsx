'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Button, buttonClasses } from '@/components/ui/Button';
import { BRANDS, SIZE_LABELS } from '@/lib/catalog';
import type { PendingCheckout } from '@/lib/cart/pending-checkout';
import { removedNotice, useCartItems, type CartItem } from '@/lib/cart/use-cart-items';
import { formatBRL } from '@/lib/money';
import { photoUrl } from '@/lib/photos';
import { Price } from './Price';

export function NoticeIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0 text-accent">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5.5M12 16.4v.1" />
    </svg>
  );
}

/** Aviso de peças que saíram da sacola. O contêiner fica sempre montado para o leitor de tela anunciar a chegada do texto. */
export function RemovedNotice({ count, className = '' }: { count: number; className?: string }) {
  return (
    <div role="status" className={count > 0 ? className : undefined}>
      {count > 0 && (
        <p className="flex gap-2.5 rounded-card bg-well px-4 py-3 text-[0.95rem] leading-snug">
          <NoticeIcon />
          {removedNotice(count)}
        </p>
      )}
    </div>
  );
}

const UNTIL = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

/**
 * A compradora voltou do Mercado Pago sem pagar: as peças dela estão reservadas pelo pedido que ela mesma criou.
 * O contêiner fica sempre montado para o leitor de tela anunciar a chegada do texto.
 */
export function PendingPaymentNotice({
  pending, onStartOver, className = '',
}: { pending: PendingCheckout | null; onStartOver: () => void; className?: string }) {
  return (
    <div role="status" className={pending ? className : undefined}>
      {pending && (
        <div className="rounded-card bg-well px-4 py-4">
          <p className="flex gap-2.5 text-[0.95rem] leading-snug font-semibold">
            <NoticeIcon />
            Você tem um pagamento em andamento para essas peças.
          </p>
          <p className="mt-1.5 pl-[1.875rem] text-sm text-ink-soft">
            Se começar de novo, elas continuam reservadas até as {UNTIL.format(pending.until)}.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/pedido/${pending.code}`} prefetch={false} className={buttonClasses({ size: 'sm' })}>
              Continuar pagamento
            </Link>
            <Button variant="secondary" size="sm" onClick={onStartOver}>
              Começar de novo
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function CartRow({ item, onRemove }: { item: CartItem; onRemove: () => void }) {
  return (
    <li className="relative border-b border-line py-4">
      <Link href={`/peca/${item.slug}`} prefetch={false} className="flex gap-4 rounded-card">
        <div className="aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-xl bg-well sm:w-24">
          {item.coverPath && (
            <img
              src={photoUrl(item.coverPath, 'thumb')}
              alt=""
              width={192}
              height={256}
              loading="lazy"
              decoding="async"
              className="size-full object-cover"
            />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="caps flex gap-2">
            <span className="truncate font-semibold text-wine">{BRANDS[item.brand]}</span>
            <span className="shrink-0">Tam. {SIZE_LABELS[item.size]}</span>
          </p>
          <h2 className="mt-1 line-clamp-2 display text-lg leading-[1.15] sm:text-xl">{item.title}</h2>
          {/* O espaço à direita é do botão "Remover", que fica fora do link. */}
          <p className="mt-1.5 pr-24">
            <Price cents={item.priceCents} originalCents={item.originalPriceCents} />
          </p>
        </div>
      </Link>
      <button
        type="button"
        id={`remover-${item.id}`}
        onClick={onRemove}
        aria-label={`Remover ${item.title} da sacola`}
        className="absolute right-0 bottom-2 -mr-2 inline-flex min-h-11 items-center rounded-full px-2 text-sm font-semibold underline decoration-1 underline-offset-[0.3em]"
      >
        Remover
      </button>
    </li>
  );
}

function Skeleton() {
  return (
    <ul role="list" aria-hidden="true" className="mt-5 animate-pulse border-t border-line sm:mt-6">
      {[0, 1].map((i) => (
        <li key={i} className="flex gap-4 border-b border-line py-4">
          <div className="aspect-[3/4] w-20 shrink-0 rounded-xl bg-well sm:w-24" />
          <div className="flex-1 pt-1">
            <div className="h-3 w-24 rounded-full bg-well" />
            <div className="mt-3 h-5 w-4/5 rounded-full bg-well" />
            <div className="mt-4 h-5 w-24 rounded-full bg-well" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function CartView() {
  const { status, items, removedCount, pending, reload, remove, startOver } = useCartItems();
  const [announcement, setAnnouncement] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  // Quem remove pelo teclado continua na lista: o foco vai para o "Remover" vizinho (ou para o título, se era a última).
  const focusAfterRemove = useRef<string | null>(null);

  useEffect(() => {
    const target = focusAfterRemove.current;
    if (target === null) return;
    focusAfterRemove.current = null;
    (document.getElementById(target) ?? heading.current)?.focus();
  }, [items]);

  function removeItem(item: CartItem, index: number) {
    const neighbour = items[index + 1] ?? items[index - 1];
    focusAfterRemove.current = neighbour ? `remover-${neighbour.id}` : '';
    setAnnouncement(`${item.title} saiu da sacola.`);
    remove(item.id);
  }

  // O aviso some junto com o botão que estava em foco: o foco volta para o título da página.
  function startOverFromNotice() {
    startOver();
    heading.current?.focus();
  }

  const subtotal = items.reduce((sum, item) => sum + item.priceCents, 0);
  const count = items.length;

  return (
    <div className="shell pt-6 sm:pt-10">
      <h1 ref={heading} tabIndex={-1} className="display text-title outline-none">
        Sua sacola
      </h1>
      <p className="mt-0.5 min-h-8 py-1 text-sm" aria-live="polite">
        {status === 'loading' && <span className="text-ink-soft">Conferindo se as peças ainda estão disponíveis…</span>}
        {status === 'ready' && count > 0 && <span className="font-semibold">{count === 1 ? '1 peça' : `${count} peças`}</span>}
      </p>

      <PendingPaymentNotice pending={pending} onStartOver={startOverFromNotice} className="mt-3 max-w-[40rem]" />
      <RemovedNotice count={removedCount} className="mt-3 max-w-[40rem]" />
      <p role="status" className="sr-only">
        {announcement}
      </p>

      {status === 'loading' && <Skeleton />}

      {status === 'error' && (
        <div role="alert" className="mt-8 max-w-[34rem]">
          <h2 className="display text-heading">Não conseguimos abrir sua sacola</h2>
          <p className="mt-2 text-ink-soft">
            Pode ser a conexão. Suas peças continuam guardadas neste aparelho, é só tentar de novo.
          </p>
          <p className="mt-6">
            <Button onClick={reload}>Tentar de novo</Button>
          </p>
        </div>
      )}

      {status === 'ready' && count === 0 && !pending && (
        <div className="mt-8 max-w-[34rem]">
          <h2 className="display text-heading">Nada por aqui ainda</h2>
          <p className="mt-2 text-ink-soft">
            Cada peça é uma só. Gostou de alguma? Guarde aqui antes que outra pessoa leve.
          </p>
          <p className="mt-6">
            <Link href="/" className={buttonClasses()}>
              Ver peças
            </Link>
          </p>
        </div>
      )}

      {status === 'ready' && count > 0 && (
        <div className="mt-5 sm:mt-6 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-x-12">
          <ul role="list" className="border-t border-line">
            {items.map((item, index) => (
              <CartRow key={item.id} item={item} onRemove={() => removeItem(item, index)} />
            ))}
          </ul>

          {/* `contents` no celular: o bloco colado embaixo precisa ter a lista inteira como área de rolagem. */}
          <div className="contents lg:sticky lg:top-24 lg:flex lg:flex-col lg:border-t lg:border-line lg:pt-4">
            <p className="mt-4 text-sm text-ink-soft lg:order-2">
              O frete é calculado no próximo passo, com o seu CEP. Pagamento por Pix ou cartão.
            </p>
            {/* No celular o subtotal e o botão acompanham a rolagem colados embaixo, como o botão da página da peça. */}
            <div className="sticky bottom-0 -mx-4 mt-4 bg-cream px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 lg:static lg:order-1 lg:mx-0 lg:mt-0 lg:p-0">
              <p className="flex items-baseline justify-between gap-4">
                <span>Subtotal</span>
                <span className="font-display text-xl font-semibold tabular-nums">{formatBRL(subtotal)}</span>
              </p>
              <Link href="/checkout" className={buttonClasses({ fullWidth: true, className: 'mt-3' })}>
                Continuar para o pagamento
              </Link>
            </div>
            <p className="mt-1 text-center lg:order-3 lg:mt-2">
              <Link
                href="/"
                className="inline-flex min-h-11 items-center text-sm font-semibold underline decoration-1 underline-offset-[0.3em]"
              >
                Continuar olhando as peças
              </Link>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
