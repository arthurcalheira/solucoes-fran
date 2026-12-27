'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Button, buttonClasses } from '@/components/ui/Button';
import { addToCart, readCart, subscribeCart } from '@/lib/cart/storage';

type AddToCartButtonProps = {
  productId: string;
  /** Peça reservada ou vendida: o botão fica desativado. */
  disabled?: boolean;
  /** Texto do botão desativado (diz o motivo). */
  disabledLabel?: string;
};

export function AddToCartButton({ productId, disabled = false, disabledLabel = 'Indisponível' }: AddToCartButtonProps) {
  // No servidor e na hidratação a sacola é desconhecida (false); o navegador corrige em seguida.
  const inCart = useSyncExternalStore(
    subscribeCart,
    () => readCart().includes(productId),
    () => false,
  );
  const [full, setFull] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const cartLink = useRef<HTMLAnchorElement>(null);
  const focusCartLink = useRef(false);

  // O botão some ao adicionar: o foco do teclado segue para "Ver sacola" em vez de se perder.
  useEffect(() => {
    if (!inCart || !focusCartLink.current) return;
    focusCartLink.current = false;
    cartLink.current?.focus();
  }, [inCart]);

  function add() {
    const added = addToCart(productId).includes(productId);
    focusCartLink.current = added;
    setFull(!added);
    setAnnouncement(added ? 'Peça adicionada à sacola.' : '');
  }

  if (disabled) {
    return (
      <Button fullWidth disabled>
        {disabledLabel}
      </Button>
    );
  }

  return (
    <div>
      {inCart ? (
        <div className="flex items-center gap-4">
          <p className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-success">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
            Na sacola
          </p>
          <Link ref={cartLink} href="/sacola" className={buttonClasses({ fullWidth: true })}>
            Ver sacola
          </Link>
        </div>
      ) : (
        <Button fullWidth onClick={add}>
          Adicionar à sacola
        </Button>
      )}

      {full && !inCart && (
        <p role="alert" className="mt-2 text-sm text-accent">
          Sua sacola está cheia. Finalize a compra ou tire uma peça de lá para levar esta.
        </p>
      )}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
