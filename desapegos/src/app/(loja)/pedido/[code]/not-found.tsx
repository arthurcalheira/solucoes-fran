import Link from 'next/link';
import { buttonClasses } from '@/components/ui/Button';

export default function PedidoNotFound() {
  return (
    <div className="shell pt-12 pb-8 sm:pt-20">
      <h1 className="display max-w-[22ch] text-title">Não encontramos esse pedido</h1>
      <p className="mt-3 max-w-[40ch] text-ink-soft">
        Confira o endereço no e-mail de confirmação. O código do pedido começa com DF- e tem seis letras ou números.
      </p>
      <p className="mt-7">
        <Link href="/" className={buttonClasses()}>
          Ver peças disponíveis
        </Link>
      </p>
    </div>
  );
}
