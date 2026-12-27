import Link from 'next/link';
import { BRANDS, CONDITIONS, SIZE_LABELS, type Brand, type Condition, type Size } from '@/lib/catalog';
import { photoUrl } from '@/lib/photos';
import type { DisplayStatus } from '@/lib/types';
import { Price } from './Price';
import { StatusBadge } from './StatusBadge';

export type ProductCardItem = {
  slug: string;
  title: string;
  brand: Brand;
  size: Size;
  condition: Condition;
  priceCents: number;
  originalPriceCents: number | null;
  displayStatus: DisplayStatus;
  coverPath: string | null;
};

type ProductCardProps = {
  item: ProductCardItem;
  /** Nível do título do card: 3 sob um título de seção, 2 quando a grade vem logo depois do h1. */
  headingLevel?: 2 | 3;
};

export function ProductCard({ item, headingLevel = 3 }: ProductCardProps) {
  const sold = item.displayStatus === 'sold';
  const Title = `h${headingLevel}` as const;

  return (
    <Link
      href={`/peca/${item.slug}`}
      prefetch={false}
      className="group block rounded-md transition-transform duration-150 ease-out active:scale-[0.99]"
    >
      <div className="relative aspect-[3/4] overflow-hidden rounded-md bg-well">
        {item.coverPath ? (
          <img
            src={photoUrl(item.coverPath, 'thumb')}
            alt={item.title}
            width={600}
            height={800}
            loading="lazy"
            decoding="async"
            className={`size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] ${
              sold ? 'opacity-55 saturate-50' : ''
            }`}
          />
        ) : (
          <span className="caps absolute inset-0 grid place-items-center text-ink-soft">Sem foto</span>
        )}
        <StatusBadge
          status={item.displayStatus}
          tagged={item.condition === 'nova_com_etiqueta'}
          className="absolute top-2 left-2"
        />
      </div>

      <div className={`pt-2 ${sold ? 'text-ink-soft' : ''}`}>
        <p className={`caps truncate font-semibold ${sold ? 'text-ink-soft' : 'text-wine'}`}>{BRANDS[item.brand]}</p>
        <Title className="mt-0.5 line-clamp-2 font-display text-base leading-[1.2] font-semibold sm:text-[1.0625rem]">
          {item.title}
        </Title>
        <p className="mt-0.5 text-[0.9375rem] text-ink-soft">
          Tam. {SIZE_LABELS[item.size]} · {CONDITIONS[item.condition]}
        </p>
        <p className="mt-1">
          <Price cents={item.priceCents} originalCents={item.originalPriceCents} />
        </p>
      </div>
    </Link>
  );
}
