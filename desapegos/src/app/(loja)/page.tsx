import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { BrandTabs, type BrandTab } from '@/components/loja/BrandTabs';
import { FiltersSheet, SortSelect } from '@/components/loja/FiltersSheet';
import { ProductCard } from '@/components/loja/ProductCard';
import { AboutFran, HowItWorks, StoreIntro } from '@/components/loja/StoreIntro';
import { buttonClasses } from '@/components/ui/Button';
import { BRANDS, CATEGORIES, type Brand } from '@/lib/catalog';
import { db } from '@/lib/db/client';
import { getBrandCounts, listStorefront, parseFilters, type StorefrontFilters } from '@/lib/db/storefront-sql';
import { activeBrandTab, catalogHref, hasActiveFilters } from '@/lib/storefront-url';

const PAGE_SIZE = 24;
/** Com menos peças que isso (sem filtro), a grade ganha o convite para acompanhar o Instagram. */
const FEW_PIECES = 6;
const INSTAGRAM_URL = process.env.NEXT_PUBLIC_INSTAGRAM_URL;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
const DESCRIPTION =
  'Peças únicas do closet da Fran: Farm, Dress To, Renner, Riachuelo, C&A e Shein. Compre pelo site e receba pelos Correios.';

const HOME_METADATA: Metadata = {
  description: DESCRIPTION,
  openGraph: {
    title: 'Desapegos da Fran',
    description: DESCRIPTION,
    url: SITE_URL ?? '/',
    siteName: 'Desapegos da Fran',
    locale: 'pt_BR',
    type: 'website',
  },
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// Sem filtro, o título é o do site (layout raiz); filtrada, a aba mostra a categoria (ou "Todas as peças").
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const f = parseFilters(await searchParams);
  if (!hasActiveFilters(f)) return HOME_METADATA;
  return { ...HOME_METADATA, title: `${f.categoria ? CATEGORIES[f.categoria] : 'Todas as peças'} — Desapegos da Fran` };
}

// "Limpar filtros" zera tudo (inclusive a marca da aba e a busca); a ordenação fica.
const NO_FILTERS: Partial<StorefrontFilters> = {
  categoria: undefined,
  marca: [],
  tamanho: [],
  estado: [],
  min: undefined,
  max: undefined,
  q: undefined,
  pagina: 1,
};

const LINK = 'underline decoration-1 underline-offset-[0.3em]';

function InstagramInvite({ className = '' }: { className?: string }) {
  const handle = '@desapegosfrancalheira';
  return (
    <p className={className}>
      Peças novas toda semana. Acompanhe no{' '}
      {INSTAGRAM_URL ? (
        <a href={INSTAGRAM_URL} className={`font-semibold text-wine ${LINK}`}>
          {handle}
        </a>
      ) : (
        <span className="font-semibold text-wine">{handle}</span>
      )}
    </p>
  );
}

export default async function HomePage({ searchParams }: Props) {
  await connection(); // estoque muda a cada minuto: nada de página gerada no build

  const f = parseFilters(await searchParams);
  const sql = db();
  // Em série: o Postgres local do dev-db multiplexa as conexões numa sessão só e não aguenta consultas simultâneas.
  const { items, total } = await listStorefront(sql, f, PAGE_SIZE);
  const counts = await getBrandCounts(sql);

  // Página além do fim (link antigo, peça que saiu): volta para a primeira em vez de mostrar "nada encontrado".
  if (items.length === 0 && f.pagina > 1) redirect(catalogHref(f, { pagina: 1 }));

  const filtered = hasActiveFilters(f);
  const pages = Math.ceil(total / PAGE_SIZE);
  const activeTab = activeBrandTab(f);
  const emptyStore = !filtered && total === 0; // nada à venda: sem abas nem controles, só o convite

  const tabs: BrandTab[] = [
    {
      key: 'todas',
      label: 'Todas',
      href: catalogHref(f, { marca: [], pagina: 1 }),
      active: activeTab === 'todas',
    },
    ...(Object.keys(BRANDS) as Brand[])
      .filter((b) => (counts[b] ?? 0) > 0)
      .map((b) => ({
        key: b,
        label: BRANDS[b],
        href: catalogHref(f, { marca: [b], pagina: 1 }),
        active: activeTab === b,
      })),
  ];

  return (
    <div className="shell">
      {f.categoria ? (
        <h1 className="display pt-5 text-title sm:pt-7">{CATEGORIES[f.categoria]}</h1>
      ) : filtered ? (
        <h1 className="sr-only">Peças do desapego</h1>
      ) : (
        <StoreIntro />
      )}

      {!emptyStore && (
        <div className={f.categoria ? 'pt-4' : filtered ? 'pt-5 sm:pt-7' : ''}>
          <BrandTabs tabs={tabs} />
        </div>
      )}

      {!emptyStore && (
        <div data-wa-avoid className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <div className="flex flex-wrap items-center gap-x-4">
            <p className="py-1 text-ink-soft" aria-live="polite">
              <span className="font-semibold text-ink">{total === 1 ? '1 peça' : `${total} peças`}</span>
            </p>
            {filtered && (
              <Link
                href={catalogHref(f, NO_FILTERS)}
                className="inline-flex min-h-11 items-center font-semibold underline decoration-1 underline-offset-[0.3em]"
              >
                Limpar filtros
              </Link>
            )}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <FiltersSheet
              applied={{
                categoria: f.categoria ?? '',
                tamanho: f.tamanho,
                estado: f.estado,
                min: f.min !== undefined ? String(f.min / 100) : '',
                max: f.max !== undefined ? String(f.max / 100) : '',
              }}
            />
            <SortSelect value={f.ordem} />
          </div>
        </div>
      )}

      {items.length > 0 ? (
        <ul role="list" data-wa-avoid className="mt-4 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">
          {items.map((item) => (
            <li key={item.id}>
              <ProductCard item={item} headingLevel={2} />
            </li>
          ))}
        </ul>
      ) : filtered ? (
        <div className="mt-10 max-w-[34rem] sm:mt-14">
          <h2 className="display text-heading">Nenhuma peça com esses filtros</h2>
          <p className="mt-2 text-ink-soft">
            Tire algum filtro para ver mais peças. Como cada peça é uma só, a vitrine muda o tempo todo.
          </p>
          <p className="mt-6">
            <Link href={catalogHref(f, NO_FILTERS)} className={buttonClasses()}>
              Limpar filtros
            </Link>
          </p>
        </div>
      ) : (
        <InstagramInvite className="display mt-10 max-w-[28rem] text-heading sm:mt-14" />
      )}

      {pages > 1 && (
        <nav aria-label="Páginas" data-wa-avoid className="mt-12 flex items-center justify-between gap-3 sm:justify-center sm:gap-8">
          {f.pagina > 1 ? (
            <Link
              href={catalogHref(f, { pagina: f.pagina - 1 })}
              rel="prev"
              className={buttonClasses({ variant: 'secondary', size: 'sm' })}
            >
              Anterior
            </Link>
          ) : (
            <span aria-disabled="true" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
              Anterior
            </span>
          )}
          <p className="text-[0.9375rem] text-ink-soft">
            Página <span className="font-semibold text-ink">{f.pagina}</span> de {pages}
          </p>
          {f.pagina < pages ? (
            <Link
              href={catalogHref(f, { pagina: f.pagina + 1 })}
              rel="next"
              className={buttonClasses({ variant: 'secondary', size: 'sm' })}
            >
              Próxima
            </Link>
          ) : (
            <span aria-disabled="true" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
              Próxima
            </span>
          )}
        </nav>
      )}

      {!filtered && items.length > 0 && total < FEW_PIECES && (
        <InstagramInvite className="display mt-10 max-w-[28rem] text-heading" />
      )}

      {!filtered && (
        <div className="mt-14 grid gap-10 sm:mt-20">
          <AboutFran />
          <HowItWorks />
        </div>
      )}
    </div>
  );
}
