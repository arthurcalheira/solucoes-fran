'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

export type BrandTab = { key: string; label: string; href: string; active: boolean };

const BASE =
  'inline-flex min-h-11 shrink-0 items-center rounded-full border-[1.5px] px-4 text-[0.9375rem] whitespace-nowrap transition-colors duration-150 ease-out';

/** Abas de marca: navegação por links, escolha única. No celular rolam na horizontal e a ativa sempre aparece. */
export function BrandTabs({ tabs }: { tabs: BrandTab[] }) {
  const nav = useRef<HTMLElement>(null);
  const activeKey = tabs.find((t) => t.active)?.key;

  // Só rola se a aba ativa estiver (em parte) fora da área visível; a página não se mexe na vertical.
  useEffect(() => {
    const box = nav.current;
    const el = box?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!box || !el) return;
    const left = el.offsetLeft; // a nav é o offsetParent (position: relative)
    if (left < box.scrollLeft || left + el.offsetWidth > box.scrollLeft + box.clientWidth) {
      box.scrollTo({ left: left - (box.clientWidth - el.offsetWidth) / 2 });
    }
  }, [activeKey]);

  return (
    <nav
      ref={nav}
      aria-label="Marcas"
      className="relative -mx-4 flex gap-2 overflow-x-auto px-4 py-1.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.active ? 'page' : undefined}
          className={`${BASE} ${
            t.active ? 'border-wine bg-wine font-semibold text-wine-ink' : 'border-line text-ink hover:border-ink'
          }`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
