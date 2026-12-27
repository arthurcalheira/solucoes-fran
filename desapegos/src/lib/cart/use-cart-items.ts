'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Brand, Size } from '@/lib/catalog';
import {
  clearPendingCheckout, pendingForBag, readPendingCheckout, splitUnavailable, type PendingCheckout,
} from './pending-checkout';
import { clearCart, readCart, removeFromCart, removeManyFromCart, subscribeCart } from './storage';

/** Peça da sacola como o servidor devolve em `POST /api/sacola/validar`. */
export type CartItem = {
  id: string;
  slug: string;
  title: string;
  brand: Brand;
  size: Size;
  priceCents: number;
  originalPriceCents: number | null;
  coverPath: string | null;
};

type State = { status: 'loading' | 'error' | 'ready'; items: CartItem[] };

// O checkout volta para /sacola quando todas as peças saem; o aviso de quantas saíram vai junto
// (a navegação é no cliente, então o módulo continua carregado).
let carriedRemoved = 0;

export function carryRemovedNotice(count: number): void {
  carriedRemoved = count;
}

/**
 * Sacola conferida no servidor. Peças que saíram (vendidas, reservadas, ocultas ou apagadas)
 * são tiradas do navegador e contadas em `removedCount` para a tela avisar.
 * Exceção: peças reservadas pelo pagamento em andamento da própria compradora (ela voltou do Mercado Pago)
 * não saíram; ficam na sacola e `pending` pede para a tela oferecer "Continuar pagamento" / "Começar de novo".
 */
export function useCartItems() {
  const [state, setState] = useState<State>({ status: 'loading', items: [] });
  const [removedCount, setRemovedCount] = useState(0);
  const [pending, setPending] = useState<PendingCheckout | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Ids já enviados para conferência: um id novo (peça adicionada em outra aba) pede nova conferência.
  const known = useRef(new Set<string>());

  useEffect(() => {
    if (carriedRemoved > 0) {
      setRemovedCount(carriedRemoved);
      carriedRemoved = 0;
    }
  }, []);

  useEffect(() => {
    const ids = readCart();
    known.current = new Set(ids);
    if (ids.length === 0) {
      setPending(null);
      setState({ status: 'ready', items: [] });
      return;
    }

    const ctrl = new AbortController();
    setState((s) => ({ status: 'loading', items: s.items }));
    fetch('/api/sacola/validar', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ productIds: ids }),
      signal: ctrl.signal,
    })
      .then(async (res) => {
        if (res.status === 400) {
          // Conteúdo que o servidor nem reconhece como sacola: recomeça vazia, como no JSON corrompido.
          clearCart();
          setPending(null);
          setState({ status: 'ready', items: [] });
          return;
        }
        if (!res.ok) throw new Error(`validar ${res.status}`);
        const data = (await res.json()) as { available: CartItem[]; unavailable: string[] };
        const position = new Map(ids.map((id, i) => [id, i]));
        const items = [...data.available].sort((a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0));
        const own = pendingForBag(readPendingCheckout(), ids);
        const { gone } = splitUnavailable(data.unavailable, own);
        if (gone.length > 0) {
          removeManyFromCart(gone);
          setRemovedCount((n) => n + gone.length);
        }
        setPending(own);
        setState({ status: 'ready', items });
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setState((s) => ({ status: 'error', items: s.items }));
      });
    return () => ctrl.abort();
  }, [attempt]);

  // A lista acompanha a sacola do navegador: remoção aqui, em outra aba ou pelo checkout.
  useEffect(
    () =>
      subscribeCart((ids) => {
        const keep = new Set(ids);
        setState((s) => {
          if (s.status !== 'ready') return s;
          const items = s.items.filter((item) => keep.has(item.id));
          return items.length === s.items.length ? s : { status: 'ready', items };
        });
        if (ids.some((id) => !known.current.has(id))) setAttempt((n) => n + 1);
      }),
    [],
  );

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  /** A compradora tirou a peça. */
  const remove = useCallback((id: string) => {
    removeFromCart(id);
  }, []);

  /**
   * O servidor avisou que estas peças saíram (frete ou checkout): tira da sacola e conta no aviso.
   * As que o pagamento em andamento reservou ficam. Devolve quantas saíram de verdade.
   */
  const dropUnavailable = useCallback((ids: string[]): number => {
    const bag = readCart();
    const own = pendingForBag(readPendingCheckout(), bag);
    setPending(own);
    const inCart = new Set(bag);
    const gone = splitUnavailable(ids.filter((id) => inCart.has(id)), own).gone;
    if (gone.length === 0) return 0;
    removeManyFromCart(gone);
    setRemovedCount((n) => n + gone.length);
    return gone.length;
  }, []);

  /**
   * "Começar de novo": esquece o pagamento em andamento. As peças dele seguem reservadas até o fim dos 30 minutos,
   * então a nova conferência as tira da sacola como qualquer peça reservada.
   */
  const startOver = useCallback(() => {
    clearPendingCheckout();
    setPending(null);
    setAttempt((n) => n + 1);
  }, []);

  return { status: state.status, items: state.items, removedCount, pending, reload, remove, dropUnavailable, startOver };
}

/** "1 peça saiu…" / "N peças saíram…" — o aviso de quando o servidor tira peças da sacola. */
export function removedNotice(count: number): string {
  return count === 1
    ? '1 peça saiu da sua sacola porque foi vendida ou reservada.'
    : `${count} peças saíram da sua sacola porque foram vendidas ou reservadas.`;
}
