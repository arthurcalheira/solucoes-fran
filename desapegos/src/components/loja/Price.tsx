import { formatBRL } from '@/lib/money';

type PriceProps = {
  cents: number;
  originalCents?: number | null;
  /** `md` nos cards, `lg` na página da peça. */
  size?: 'md' | 'lg';
};

const CURRENT = { md: 'text-lg', lg: 'text-2xl' } as const;
const ORIGINAL = { md: 'text-[0.8125rem]', lg: 'text-base' } as const;

export function Price({ cents, originalCents, size = 'md' }: PriceProps) {
  const current = <span className={`font-display font-semibold ${CURRENT[size]}`}>{formatBRL(cents)}</span>;
  if (originalCents == null || originalCents <= cents) return current;

  const spoken = `de ${formatBRL(originalCents)} por ${formatBRL(cents)}`;
  return (
    // O aria-label vale dentro de links (nome do card); o texto oculto cobre leitores
    // de tela que ignoram aria-label em <span> fora de um controle. Nunca são lidos os dois.
    <span aria-label={spoken} className="inline-flex flex-wrap items-baseline gap-x-1.5 leading-tight">
      <span className="sr-only">{spoken}</span>
      <span aria-hidden="true" className="contents">
        {current}
        <s className={`text-ink-soft ${ORIGINAL[size]}`}>{formatBRL(originalCents)}</s>
      </span>
    </span>
  );
}
