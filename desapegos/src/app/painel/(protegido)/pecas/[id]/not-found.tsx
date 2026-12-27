import Link from 'next/link';
import { buttonClasses } from '@/components/ui/Button';

export default function PecaDoPainelNotFound() {
  return (
    <div className="max-w-[34rem] pt-6">
      <h1 className="display text-title">Não encontramos essa peça</h1>
      <p className="mt-3 text-ink-soft">Ela pode ter sido apagada, ou o endereço veio incompleto.</p>
      <p className="mt-7">
        <Link href="/painel/pecas" className={buttonClasses()}>
          Voltar para as peças
        </Link>
      </p>
    </div>
  );
}
