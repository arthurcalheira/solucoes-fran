import { Footer } from '@/components/loja/Footer';
import { Header } from '@/components/loja/Header';
import { WhatsAppButton } from '@/components/loja/WhatsAppButton';

export default function LojaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-paper"
      >
        Pular para o conteúdo
      </a>
      <Header />
      <main id="conteudo" className="flex-1">
        {children}
      </main>
      {/* O botão flutuante fica sobre o rodapé quando a página chega ao fim: o rodapé reserva o espaço dele. */}
      <Footer />
      <WhatsAppButton />
    </div>
  );
}
