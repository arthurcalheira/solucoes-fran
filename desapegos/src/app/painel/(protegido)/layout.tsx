import Link from 'next/link';
import { requireAdmin } from '@/lib/auth/admin';
import { buttonClasses } from '@/components/ui/Button';
import { signOut } from '../login/actions';

const NAV_LINK = 'inline-flex min-h-11 items-center text-sm font-semibold underline-offset-[0.3em] hover:underline';

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div>
      <nav aria-label="Painel" className="border-b border-line">
        <div className="shell flex flex-wrap items-center gap-x-6 gap-y-1 py-2">
          <Link href="/painel/pedidos" className={NAV_LINK}>Pedidos</Link>
          <Link href="/painel/pecas" className={NAV_LINK}>Peças</Link>
          <Link href="/painel/configuracoes" className={NAV_LINK}>Configurações</Link>
          <form action={signOut} className="ml-auto">
            <button type="submit" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>Sair</button>
          </form>
        </div>
      </nav>
      <main className="shell py-8">{children}</main>
    </div>
  );
}
