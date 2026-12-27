import Link from 'next/link';
import type { AdminProduct } from '@/lib/db/admin-products-sql';
import type { CategoryDefaults } from '@/lib/types';
import type { SaveState } from '@/app/painel/(protegido)/pecas/actions';
import type { PhotoTransport } from './PhotoPicker';
import { ProductActions, type ProductActionsApi } from './ProductActions';
import { ProductForm } from './ProductForm';
import { formatReservedUntil, ProductStatusLabel } from './ProductStatusLabel';

/** O que a URL diz depois de salvar ou duplicar (`?salvo=1&publicada=1`, `?aviso=sem_foto`, `?duplicada=1`). */
export type EditFlags = { saved: boolean; published: boolean; duplicated: boolean; warning: string | null };

const WARNINGS: Record<string, string> = {
  sem_foto: 'A peça foi salva como rascunho, mas não foi publicada: falta pelo menos uma foto.',
  bloqueada: 'As alterações foram salvas, mas a peça não foi publicada porque está reservada ou já foi vendida.',
  erro: 'Os dados da peça foram salvos, mas as fotos não. Confira as fotos abaixo e salve de novo.',
};

function BackLink() {
  return (
    <Link href="/painel/pecas" className="-mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold underline decoration-1 underline-offset-[0.3em]">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 6l-6 6 6 6" />
      </svg>
      Peças
    </Link>
  );
}

type Injected = {
  action?: (prev: SaveState, formData: FormData) => Promise<SaveState>;
  transport?: PhotoTransport;
};

export function NewProduct({ categoryDefaults, ...injected }: { categoryDefaults: CategoryDefaults } & Injected) {
  return (
    <>
      <BackLink />
      <h1 className="display text-title">Nova peça</h1>
      <div className="mt-6 sm:mt-8">
        <ProductForm categoryDefaults={categoryDefaults} {...injected} />
      </div>
    </>
  );
}

type EditProps = {
  product: AdminProduct;
  categoryDefaults: CategoryDefaults;
  /** Fim da reserva, só quando ela ainda vale. */
  reservedUntil: Date | null;
  /** Endereço da peça na loja, quando ela aparece lá. */
  storeHref: string | null;
  flags: EditFlags;
  api?: ProductActionsApi;
} & Injected;

export function EditProduct({ product, categoryDefaults, reservedUntil, storeHref, flags, api, ...injected }: EditProps) {
  const warning = flags.warning ? (WARNINGS[flags.warning] ?? null) : null;
  const note = warning ?? (flags.duplicated ? 'Esta é a cópia, salva como rascunho. Ajuste o que for diferente e publique.' : null);
  const saved =
    flags.saved && !warning
      ? {
          text: flags.published ? 'Peça publicada.' : product.status === 'draft' ? 'Rascunho salvo.' : 'Alterações salvas.',
          storeHref: storeHref ?? undefined,
        }
      : null;

  return (
    <>
      <BackLink />
      <h1 className="display text-title">Editar peça</h1>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        <ProductStatusLabel status={product.status} reservedUntil={reservedUntil} />
        {storeHref && (
          <Link href={storeHref} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold underline decoration-1 underline-offset-[0.3em]">
            Ver na loja
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 16L16 8M9.5 8H16v6.5" />
            </svg>
          </Link>
        )}
      </p>

      <div role="status" className={note ? 'mt-3 max-w-[40rem]' : undefined}>
        {note && (
          <p className="flex gap-2.5 rounded-card bg-well px-4 py-3 text-[0.95rem] leading-snug">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={`mt-0.5 shrink-0 ${warning ? 'text-accent' : ''}`}>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7.5v5.5M12 16.4v.1" />
            </svg>
            {note}
          </p>
        )}
      </div>

      <div className="mt-6 sm:mt-8">
        <ProductForm key={product.id} product={product} categoryDefaults={categoryDefaults} saved={saved} {...injected} />
      </div>

      <ProductActions
        id={product.id}
        status={product.status}
        reservedUntil={reservedUntil ? formatReservedUntil(reservedUntil) : null}
        api={api}
      />
    </>
  );
}
