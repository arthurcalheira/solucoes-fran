'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { readCart, subscribeCart } from '@/lib/cart/storage';

// O instantâneo é a quantidade (número), não a lista: `readCart()` devolve um array novo a cada chamada
// e o useSyncExternalStore exige um valor estável entre leituras.
const getCount = () => readCart().length;
const getServerCount = () => 0;

/** Link da sacola no cabeçalho, com a quantidade de peças guardadas neste navegador. */
export function CartCount() {
  const count = useSyncExternalStore(subscribeCart, getCount, getServerCount);

  return (
    <Link
      href="/sacola"
      aria-label={`Sacola, ${count} ${count === 1 ? 'peça' : 'peças'}`}
      className="-mr-2 inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-2 text-sm font-semibold"
    >
      <svg
        aria-hidden="true"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5.2 8h13.6l-.9 12H6.1L5.2 8Z" />
        <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
      </svg>
      <span>Sacola</span>
      {count > 0 && (
        <span className="grid h-6 min-w-6 place-items-center rounded-full bg-wine px-1.5 text-[0.8125rem] leading-none font-semibold text-wine-ink tabular-nums">
          {count}
        </span>
      )}
    </Link>
  );
}
