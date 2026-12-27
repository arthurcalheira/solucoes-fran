'use client';

import { usePathname } from 'next/navigation';
import { showsWhatsAppButton } from '@/lib/whatsapp';

const CUPONS_URL = 'https://cuponsdafran.com.br';

// Sem o perfil de desapegos configurado, aponta para o perfil principal com o nome dele (nada de rótulo que não bate com o destino).
const DESAPEGOS_INSTAGRAM_URL = process.env.NEXT_PUBLIC_INSTAGRAM_URL;
const instagram = DESAPEGOS_INSTAGRAM_URL
  ? { href: DESAPEGOS_INSTAGRAM_URL, label: 'Instagram dos desapegos' }
  : { href: 'https://www.instagram.com/fran.calheira', label: '@fran.calheira no Instagram' };

const LINK = 'inline-flex min-h-11 items-center underline decoration-1 underline-offset-[0.3em]';

/** Onde o botão flutuante do WhatsApp aparece, deixa espaço embaixo para ele não cobrir os links. */
export function Footer() {
  const reserveForWhatsApp = showsWhatsAppButton(usePathname());
  return (
    <footer className="mt-12 border-t border-line">
      <div className={`shell pt-6 ${reserveForWhatsApp ? 'pb-24' : 'pb-10'}`}>
        <p className="display text-heading">Desapegos da Fran</p>
        <p className="mt-0.5 text-ink-soft">Peças únicas do meu closet.</p>
        <nav aria-label="Onde mais encontrar a Fran" className="mt-2 flex flex-wrap items-center gap-x-6">
          <a href={instagram.href} className={`${LINK} font-semibold`}>
            {instagram.label}
          </a>
          <a href={CUPONS_URL} className={`${LINK} text-ink-soft`}>
            Cupons da Fran
          </a>
        </nav>
      </div>
    </footer>
  );
}
