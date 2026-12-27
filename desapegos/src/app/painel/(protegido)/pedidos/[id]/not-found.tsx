import Link from 'next/link';
import { buttonClasses } from '@/components/ui/Button';

export default function PedidoDoPainelNotFound() {
  return (
    <div className="max-w-[34rem] pt-6">
      <h1 className="display text-title">Não encontramos esse pedido</h1>
      <p className="mt-3 text-ink-soft">O endereço pode ter vindo incompleto. Procure o pedido na lista.</p>
      <p className="mt-7">
        <Link href="/painel/pedidos" className={buttonClasses()}>
          Voltar para os pedidos
        </Link>
      </p>
    </div>
  );
}
