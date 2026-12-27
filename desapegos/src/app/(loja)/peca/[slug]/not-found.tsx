import Link from 'next/link';
import { buttonClasses } from '@/components/ui/Button';

export default function PecaNotFound() {
  return (
    <div className="shell pt-12 pb-8 sm:pt-20">
      <h1 className="display max-w-[22ch] text-title">Essa peça não está mais disponível</h1>
      <p className="mt-3 max-w-[40ch] text-ink-soft">
        Ela pode ter sido vendida ou saído da vitrine. Tem mais peça única esperando por você.
      </p>
      <p className="mt-7">
        <Link href="/" className={buttonClasses()}>
          Ver peças disponíveis
        </Link>
      </p>
    </div>
  );
}
