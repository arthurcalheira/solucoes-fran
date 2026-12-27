import { formatBRL } from '@/lib/money';
import { photoUrl } from '@/lib/photos';

export type SummaryItem = {
  key: string;
  title: string;
  /** Linha pequena sob o título (marca e tamanho), quando a tela tem esse dado. */
  detail?: string;
  priceCents: number;
  coverPath: string | null;
};

/** Lista compacta de peças: resumo do checkout e página do pedido. */
export function SummaryItems({ items }: { items: SummaryItem[] }) {
  return (
    <ul role="list" className="border-t border-line">
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-3 border-b border-line py-3">
          <div className="aspect-[3/4] w-12 shrink-0 overflow-hidden rounded-lg bg-well">
            {item.coverPath && (
              <img
                src={photoUrl(item.coverPath, 'thumb')}
                alt=""
                width={96}
                height={128}
                loading="lazy"
                decoding="async"
                className="size-full object-cover"
              />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="display line-clamp-2 text-lg leading-[1.15]">{item.title}</p>
            {item.detail && <p className="caps mt-1 text-ink-soft">{item.detail}</p>}
          </div>
          <p className="shrink-0 font-display font-semibold tabular-nums">{formatBRL(item.priceCents)}</p>
        </li>
      ))}
    </ul>
  );
}

type TotalsProps = {
  subtotalCents: number;
  pieces: number;
  /** `null` enquanto o frete não foi escolhido. */
  shipping: { label: string; cents: number } | null;
  className?: string;
};

/** Subtotal, frete e total. Sem frete escolhido, o total mostra só as peças e avisa que falta o frete. */
export function SummaryTotals({ subtotalCents, pieces, shipping, className }: TotalsProps) {
  return (
    <dl className={className}>
      <div className="flex items-baseline justify-between gap-4 py-1">
        <dt className="text-ink-soft">
          Subtotal <span className="whitespace-nowrap">({pieces === 1 ? '1 peça' : `${pieces} peças`})</span>
        </dt>
        <dd className="tabular-nums">{formatBRL(subtotalCents)}</dd>
      </div>
      <div className="flex items-baseline justify-between gap-4 py-1">
        <dt className="text-ink-soft">Frete{shipping ? ` (${shipping.label})` : ''}</dt>
        <dd className={shipping ? 'tabular-nums' : 'text-ink-soft'}>{shipping ? formatBRL(shipping.cents) : 'a calcular'}</dd>
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-line pt-3">
        <dt className="font-semibold">Total</dt>
        <dd className="text-right">
          <span className="font-display text-xl font-semibold tabular-nums">{formatBRL(subtotalCents + (shipping?.cents ?? 0))}</span>
          {!shipping && <span className="ml-1.5 text-sm text-ink-soft">+ frete</span>}
        </dd>
      </div>
    </dl>
  );
}
