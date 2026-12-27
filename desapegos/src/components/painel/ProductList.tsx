import Link from 'next/link';
import { buttonClasses } from '@/components/ui/Button';
import { BRANDS, SIZE_LABELS, type Brand, type Size } from '@/lib/catalog';
import type { AdminProductRow } from '@/lib/db/admin-products-sql';
import { formatBRL } from '@/lib/money';
import { photoUrl } from '@/lib/photos';
import type { ProductStatus } from '@/lib/types';
import { ProductStatusLabel } from './ProductStatusLabel';

export const STATUS_FILTERS: [ProductStatus | undefined, string][] = [
  [undefined, 'Todas'],
  ['available', 'Disponíveis'],
  ['reserved', 'Reservadas'],
  ['sold', 'Vendidas'],
  ['draft', 'Rascunhos'],
  ['hidden', 'Ocultas'],
];

const EMPTY: Record<ProductStatus, { title: string; text: string }> = {
  available: { title: 'Nenhuma peça disponível agora', text: 'Publique um rascunho ou cadastre uma peça nova para ela aparecer na loja.' },
  reserved: { title: 'Nenhuma peça reservada agora', text: 'A peça fica reservada por 30 minutos enquanto a compradora paga.' },
  sold: { title: 'Nenhuma peça vendida ainda', text: 'Aqui entram as vendas do site e as peças que você marcar como vendidas por fora.' },
  draft: { title: 'Nenhum rascunho', text: 'Peças salvas sem publicar ficam aqui até você terminar.' },
  hidden: { title: 'Nenhuma peça oculta', text: 'Quando você oculta uma peça, ela sai da loja e fica guardada aqui.' },
};

function listHref(status?: ProductStatus, q?: string): string {
  const sp = new URLSearchParams();
  if (status) sp.set('status', status);
  if (q) sp.set('q', q);
  const qs = sp.toString();
  return qs ? `/painel/pecas?${qs}` : '/painel/pecas';
}

const PLUS = (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

function Row({ row }: { row: AdminProductRow }) {
  const status = <ProductStatusLabel status={row.status} reservedUntil={row.reservedUntil} />;
  return (
    <li className="border-b border-line">
      <Link
        href={`/painel/pecas/${row.id}`}
        prefetch={false}
        className="-mx-2 grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl px-2 py-3 transition-colors duration-150 ease-out hover:bg-well sm:grid-cols-[3rem_minmax(0,1fr)_13rem_7rem]"
      >
        <div className="aspect-[3/4] overflow-hidden rounded-lg bg-well">
          {row.coverPath && (
            <img
              src={photoUrl(row.coverPath, 'thumb')}
              alt=""
              width={96}
              height={128}
              loading="lazy"
              decoding="async"
              className={`size-full object-cover ${row.status === 'sold' ? 'opacity-55 saturate-50' : ''}`}
            />
          )}
        </div>
        <div className="min-w-0">
          <p className="line-clamp-2 font-display text-lg leading-[1.15]">{row.title}</p>
          <p className="caps mt-1 truncate text-ink-soft">
            {BRANDS[row.brand as Brand] ?? row.brand} · Tam. {SIZE_LABELS[row.size as Size] ?? row.size}
          </p>
          <p className="mt-1.5 sm:hidden">{status}</p>
        </div>
        <p className="hidden sm:block">{status}</p>
        <p className="text-right font-semibold tabular-nums">{formatBRL(row.priceCents)}</p>
      </Link>
    </li>
  );
}

type Props = {
  rows: AdminProductRow[];
  status?: ProductStatus;
  q?: string;
};

/** Lista de peças do painel: busca, filtro por situação e uma linha por peça. */
export function ProductList({ rows, status, q }: Props) {
  const filtered = Boolean(status || q);
  const firstTime = rows.length === 0 && !filtered;

  return (
    <div className={firstTime ? undefined : 'pb-24 sm:pb-0'}>
      <div className="flex items-end justify-between gap-4">
        <h1 className="display text-title">Peças</h1>
        {!firstTime && (
          <p className="hidden sm:block">
            <Link href="/painel/pecas/nova" className={buttonClasses({ size: 'sm' })}>
              {PLUS}
              Nova peça
            </Link>
          </p>
        )}
      </div>

      {!firstTime && (
        <>
          <form action="/painel/pecas" role="search" className="relative mt-4 sm:max-w-sm">
            {status && <input type="hidden" name="status" value={status} />}
            <label htmlFor="busca-pecas" className="sr-only">
              Buscar peça pelo título
            </label>
            <input
              id="busca-pecas"
              key={q ?? ''}
              name="q"
              type="search"
              defaultValue={q ?? ''}
              maxLength={60}
              enterKeyHint="search"
              autoComplete="off"
              placeholder="Buscar pelo título"
              className="field min-h-11 py-0 pr-12 [&::-webkit-search-cancel-button]:hidden"
            />
            <button type="submit" aria-label="Buscar" className="absolute top-0 right-0 grid size-11 place-items-center rounded-full">
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="6.5" />
                <path d="M16 16l4 4" />
              </svg>
            </button>
          </form>

          <nav aria-label="Filtrar por situação" className="mt-3">
            <ul role="list" className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
              {STATUS_FILTERS.map(([value, label]) => (
                <li key={label} className="flex">
                  <Link
                    href={listHref(value, q)}
                    aria-current={value === status ? 'page' : undefined}
                    className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border-[1.5px] border-ink px-3 text-sm font-semibold whitespace-nowrap transition-colors duration-150 ease-out hover:bg-well aria-[current]:bg-ink aria-[current]:text-paper sm:px-4"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 text-sm text-ink-soft">
            <p className="py-1">
              <span className="font-semibold text-ink">{rows.length === 1 ? '1 peça' : `${rows.length} peças`}</span>
              {q && <span> · busca por “{q}”</span>}
            </p>
            {q && rows.length > 0 && (
              <Link href={listHref(status)} className="inline-flex min-h-11 items-center font-semibold text-ink underline decoration-1 underline-offset-[0.3em]">
                Limpar busca
              </Link>
            )}
          </div>
        </>
      )}

      {rows.length > 0 ? (
        <>
          <ul role="list" className="mt-1 border-t border-line">
            {rows.map((row) => (
              <Row key={row.id} row={row} />
            ))}
          </ul>
          {rows.length >= 200 && (
            <p className="mt-4 text-sm text-ink-soft">Aqui aparecem as 200 peças mexidas por último. Use a busca para achar as outras.</p>
          )}
        </>
      ) : (
        <div className="mt-10 max-w-[34rem] sm:mt-14">
          <h2 className="display text-heading">
            {firstTime ? 'Nenhuma peça cadastrada ainda' : q ? `Nenhuma peça com “${q}”` : EMPTY[status!].title}
          </h2>
          <p className="mt-2 text-ink-soft">
            {firstTime
              ? 'Fotografe a primeira peça e cadastre daqui mesmo, pelo celular. Ela só aparece na loja quando você publicar.'
              : q
                ? status
                  ? `A busca olhou só em “${STATUS_FILTERS.find(([value]) => value === status)![1]}”. Pode ser que a peça esteja em outra situação.`
                  : 'Confira a palavra ou busque por outro pedaço do título.'
                : EMPTY[status!].text}
          </p>
          <p className="mt-6 flex flex-wrap gap-2">
            {firstTime ? (
              <Link href="/painel/pecas/nova" className={buttonClasses()}>
                {PLUS}
                Cadastrar a primeira peça
              </Link>
            ) : (
              <>
                {q && status && (
                  <Link href={listHref(undefined, q)} className={buttonClasses({ size: 'sm' })}>
                    Buscar em todas
                  </Link>
                )}
                <Link href={q ? listHref(status) : '/painel/pecas'} className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
                  {q ? 'Limpar busca' : 'Ver todas as peças'}
                </Link>
              </>
            )}
          </p>
        </div>
      )}

      {!firstTime && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-cream px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden">
          <Link href="/painel/pecas/nova" className={buttonClasses({ fullWidth: true })}>
            {PLUS}
            Nova peça
          </Link>
        </div>
      )}
    </div>
  );
}
