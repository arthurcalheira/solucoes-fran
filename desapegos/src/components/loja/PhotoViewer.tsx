'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { photoUrl } from '@/lib/photos';

type PhotoViewerProps = {
  photos: string[];
  title: string;
  open: boolean;
  /** Foto que abre primeiro. */
  startIndex: number;
  /** Chamado ao fechar (× ou Esc) com a foto que estava na tela. */
  onClose: (index: number) => void;
};

const ICON = {
  'aria-hidden': true,
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

const ROUND_BUTTON =
  'grid size-11 shrink-0 place-items-center rounded-full border-[1.5px] border-cream text-cream transition-colors duration-150 ease-out hover:bg-cream hover:text-ink aria-disabled:pointer-events-none aria-disabled:opacity-30 focus-visible:outline-cream';

export function PhotoViewer({ photos, title, open, startIndex, onClose }: PhotoViewerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(startIndex);
  const indexRef = useRef(startIndex);
  const many = photos.length > 1;

  function updateIndex(i: number) {
    indexRef.current = i;
    setIndex(i);
  }

  useEffect(() => {
    const el = dialog.current;
    if (open && el && !el.open) {
      el.showModal();
      // Abre já na foto escolhida, sem animar (só com o diálogo visível a largura existe).
      updateIndex(startIndex);
      const sc = scroller.current;
      if (sc) sc.scrollTo({ left: startIndex * sc.clientWidth, behavior: 'instant' });
    }
    if (!open && el?.open) el.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Página de trás parada enquanto a ampliação está aberta (mesma compensação da folha de filtros).
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const { overflow, paddingRight } = root.style;
    const scrollbar = window.innerWidth - root.clientWidth;
    root.style.overflow = 'hidden';
    if (scrollbar > 0) root.style.paddingRight = `${scrollbar}px`;
    return () => {
      root.style.overflow = overflow;
      root.style.paddingRight = paddingRight;
    };
  }, [open]);

  function goTo(i: number) {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo({ left: Math.max(0, Math.min(photos.length - 1, i)) * el.clientWidth });
  }

  function onScroll() {
    const el = scroller.current;
    if (!el || el.clientWidth === 0) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== indexRef.current) updateIndex(i);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDialogElement>) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      goTo(indexRef.current + (e.key === 'ArrowRight' ? 1 : -1));
      return;
    }
    if (e.key !== 'Tab') return;
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button')).filter((b) => b.checkVisibility?.() ?? b.offsetParent !== null);
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-modal="true"
      aria-label={`Fotos de ${title}`}
      onClose={() => onClose(indexRef.current)}
      onKeyDown={onKeyDown}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none flex-col bg-ink text-cream backdrop:bg-ink open:flex"
    >
      {open && (
        <>
          <div className="flex h-16 shrink-0 items-center justify-between pr-3 pl-5">
            <p aria-live="polite" className="text-base font-medium tabular-nums">
              {index + 1} / {photos.length}
            </p>
            <button type="button" autoFocus onClick={() => dialog.current?.close()} aria-label="Fechar ampliação" className={ROUND_BUTTON}>
              <svg {...ICON}>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <div className="relative min-h-0 flex-1">
            <div
              ref={scroller}
              tabIndex={-1}
              onScroll={onScroll}
              className="flex size-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {photos.map((path, i) => (
                <div key={path} className="size-full shrink-0 snap-center px-4 sm:px-20">
                  <img
                    src={photoUrl(path)}
                    alt={`Foto ${i + 1} de ${photos.length} de ${title}`}
                    draggable={false}
                    className="size-full object-contain"
                  />
                </div>
              ))}
            </div>
            {many && (
              <>
                <button
                  type="button"
                  onClick={() => goTo(index - 1)}
                  aria-disabled={index === 0}
                  aria-label="Foto anterior"
                  className={`${ROUND_BUTTON} absolute top-1/2 left-3 hidden -translate-y-1/2 bg-ink sm:grid`}
                >
                  <svg {...ICON}>
                    <path d="M15 6l-6 6 6 6" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => goTo(index + 1)}
                  aria-disabled={index === photos.length - 1}
                  aria-label="Próxima foto"
                  className={`${ROUND_BUTTON} absolute top-1/2 right-3 hidden -translate-y-1/2 bg-ink sm:grid`}
                >
                  <svg {...ICON}>
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                </button>
              </>
            )}
          </div>

          <div className="flex h-16 shrink-0 flex-col items-center justify-center gap-2 pb-[env(safe-area-inset-bottom)]">
            {many && (
              <>
                <p className="text-[0.9375rem] text-cream sm:hidden">Deslize para ver as outras fotos</p>
                <div aria-hidden="true" className="flex gap-2">
                  {photos.map((path, i) => (
                    <i key={path} className={`size-2 rounded-full ${i === index ? 'bg-cream' : 'bg-ink-soft'}`} />
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}
