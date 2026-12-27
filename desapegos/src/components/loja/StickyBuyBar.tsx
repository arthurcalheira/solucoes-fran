'use client';

import { useEffect, useRef, useState } from 'react';
import { AddToCartButton } from './AddToCartButton';

/**
 * Botão de compra no lugar de sempre; no celular, quando ele sai da tela por cima, uma barra fixa embaixo
 * repete o botão. Some de novo quando o fim do conteúdo da peça (`#buy-bar-end`, antes do rodapé) aparece, para não cobrir o rodapé.
 */
export function StickyBuyBar({ productId }: { productId: string }) {
  const inline = useRef<HTMLDivElement>(null);
  const [passed, setPassed] = useState(false);
  const [atEnd, setAtEnd] = useState(false);

  useEffect(() => {
    const el = inline.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setPassed(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    const end = document.getElementById('buy-bar-end');
    const endIo = new IntersectionObserver(([e]) => setAtEnd(e.isIntersecting || e.boundingClientRect.top < 0));
    if (end) endIo.observe(end);
    return () => {
      io.disconnect();
      endIo.disconnect();
    };
  }, []);

  const show = passed && !atEnd;

  return (
    <>
      <div ref={inline}>
        <AddToCartButton productId={productId} />
      </div>
      <div
        aria-hidden={!show}
        inert={!show}
        className={`fixed inset-x-0 bottom-0 z-10 border-t border-line bg-cream px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[transform,visibility] duration-200 ease-out sm:px-6 lg:hidden ${
          show ? 'visible translate-y-0' : 'invisible translate-y-full'
        }`}
      >
        <div className="mx-auto max-w-[64rem]">
          <AddToCartButton productId={productId} />
        </div>
      </div>
    </>
  );
}
