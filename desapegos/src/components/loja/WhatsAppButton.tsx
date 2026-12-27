'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { generalWhatsappHref, showsWhatsAppButton, whatsappNumber } from '@/lib/whatsapp';

/** Largura a partir da qual a margem lateral do conteúdo (64rem) comporta o botão sem cobrir nada. */
const WIDE = '(min-width: 1400px)';

/**
 * "Fale comigo" flutuante. Sem número configurado, ou nas páginas de compra, não aparece.
 * Some enquanto a grade, a linha de controle ou a paginação (elementos com `data-wa-avoid`) aparecem na tela,
 * para nunca cobrir peças nem filtros; em telas largas fica sempre visível.
 */
export function WhatsAppButton() {
  const pathname = usePathname();
  const number = whatsappNumber();
  const allowed = showsWhatsAppButton(pathname);
  // Começa escondido: nunca pisca sobre as peças antes da primeira medição.
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (!allowed) return;
    const wide = window.matchMedia(WIDE);
    const onScreen = new Set<Element>();
    const seen = new WeakSet<Element>();
    const update = () => setHidden(!wide.matches && onScreen.size > 0);

    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) onScreen.add(e.target);
        else onScreen.delete(e.target);
      }
      update();
    });

    // A página troca a grade e a paginação ao filtrar: reobserva o que é novo e esquece o que saiu.
    const scan = () => {
      document.querySelectorAll('[data-wa-avoid]').forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        io.observe(el);
      });
      for (const el of onScreen) if (!el.isConnected) onScreen.delete(el);
      update();
    };

    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    wide.addEventListener('change', update);
    scan();
    return () => {
      io.disconnect();
      mo.disconnect();
      wide.removeEventListener('change', update);
    };
  }, [allowed, pathname]);

  if (!allowed || number === null) return null;

  return (
    <a
      href={generalWhatsappHref(number)}
      target="_blank"
      rel="noopener noreferrer"
      aria-hidden={hidden || undefined}
      tabIndex={hidden ? -1 : undefined}
      className={`fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 inline-flex min-h-12 items-center gap-2 rounded-full bg-wine py-2 pr-5 pl-4 text-[0.9375rem] font-semibold text-wine-ink transition-[opacity,transform,visibility] duration-200 ease-out hover:opacity-90 sm:right-6 ${
        hidden ? 'pointer-events-none invisible translate-y-3 opacity-0' : 'active:scale-[0.97]'
      }`}
    >
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4.1c1.7.7 2.4.8 3.2.7a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z" />
      </svg>
      Fale comigo
    </a>
  );
}
