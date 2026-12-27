import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { cache } from 'react';
import { AddToCartButton } from '@/components/loja/AddToCartButton';
import { Gallery } from '@/components/loja/Gallery';
import { ProductCard } from '@/components/loja/ProductCard';
import { Price } from '@/components/loja/Price';
import { StatusBadge } from '@/components/loja/StatusBadge';
import { StickyBuyBar } from '@/components/loja/StickyBuyBar';
import { buttonClasses } from '@/components/ui/Button';
import { BRANDS, CATEGORIES, CONDITIONS, SIZE_LABELS } from '@/lib/catalog';
import { RESERVE_MINUTES, siteUrl } from '@/lib/config';
import { db } from '@/lib/db/client';
import { getStorefrontProduct, isValidSlug, listRelated } from '@/lib/db/storefront-sql';
import { formatBRL } from '@/lib/money';
import { photoUrl } from '@/lib/photos';
import { productWhatsappHref, whatsappNumber } from '@/lib/whatsapp';

type Props = { params: Promise<{ slug: string }> };

// Uma consulta por requisição, mesmo com generateMetadata e a página pedindo a mesma peça.
const getProduct = cache((slug: string) => getStorefrontProduct(db(), slug));

/** Open Graph precisa de URL absoluta; em desenvolvimento a base das fotos é relativa. */
function absoluteUrl(url: string): string {
  if (/^https?:\/\//.test(url)) return url;
  return `${(process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/$/, '')}${url}`;
}

const MEASUREMENTS = [
  ['busto', 'Busto'],
  ['cintura', 'Cintura'],
  ['comprimento', 'Comprimento'],
] as const;

const UNAVAILABLE = {
  reserved: {
    button: 'Reservada no momento',
    text: `Alguém está finalizando a compra desta peça. Se a compra não for concluída, ela volta para a vitrine em até ${RESERVE_MINUTES} minutos.`,
  },
  sold: {
    button: 'Vendida',
    text: 'Essa peça já encontrou um novo closet. Tem mais peça única esperando na vitrine.',
  },
} as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidSlug(slug)) notFound();
  const p = await getProduct(slug);
  if (!p) return { title: 'Peça indisponível — Desapegos da Fran' };

  const title = `${p.title} — Desapegos da Fran`;
  const facts = [
    p.brand === 'outras' ? null : BRANDS[p.brand],
    `tamanho ${SIZE_LABELS[p.size]}`,
    CONDITIONS[p.condition].toLowerCase(),
    formatBRL(p.priceCents),
  ].filter(Boolean);
  const description = `${facts.join(' · ')}. Peça única do closet da Fran.`;

  return {
    title,
    description,
    openGraph: {
      type: 'website',
      title,
      description,
      url: absoluteUrl(`/peca/${p.slug}`),
      images: p.coverPath ? [absoluteUrl(photoUrl(p.coverPath))] : undefined,
    },
  };
}

const SECTION = 'border-t border-line py-5';
const SECTION_TITLE = 'display text-xl';

export default async function PecaPage({ params }: Props) {
  await connection(); // disponibilidade muda a cada minuto: sempre renderizada na hora

  const { slug } = await params;
  if (!isValidSlug(slug)) notFound();
  const p = await getProduct(slug);
  if (!p) notFound();
  const related = await listRelated(db(), p);

  const unavailable = p.displayStatus === 'available' ? null : UNAVAILABLE[p.displayStatus];
  const measurements = MEASUREMENTS.flatMap(([key, label]) => {
    const value = p.measurements?.[key];
    return typeof value === 'number' && value > 0 ? [{ label, value }] : [];
  });
  const number = whatsappNumber();
  const questionHref = number ? productWhatsappHref(number, p.title, `${siteUrl()}/peca/${p.slug}`) : null;
  const description = p.description.trim();

  return (
    <div className="shell pt-2 pb-12 sm:pt-4">
      <Link href="/" className="-ml-2 inline-flex min-h-11 items-center px-2 text-[0.9375rem] text-ink-soft hover:text-ink">
        <span aria-hidden="true" className="mr-1.5">←</span>
        Voltar para as peças
      </Link>

      <article className="mt-1 flex flex-col lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:grid-rows-[auto_auto_1fr] lg:items-start lg:gap-x-12">
        <div className="lg:sticky lg:top-24 lg:row-span-3">
          <Gallery photos={p.photos} videos={p.videos} title={p.title} badge={<StatusBadge status={p.displayStatus} />} />
        </div>

        <header className="mt-4 lg:mt-1">
          <p className="caps font-semibold text-wine">{BRANDS[p.brand]}</p>
          <h1 className="display mt-1.5 text-title">{p.title}</h1>
          <p className="mt-3">
            <Price cents={p.priceCents} originalCents={p.originalPriceCents} size="lg" />
          </p>
          <ul role="list" className="mt-3 flex flex-wrap gap-2">
            {[`Tam. ${SIZE_LABELS[p.size]}`, CONDITIONS[p.condition]].map((chip) => (
              <li key={chip} className="flex min-h-9 items-center rounded-full border border-line bg-paper px-3.5 text-[0.9375rem]">
                {chip}
              </li>
            ))}
          </ul>
        </header>

        <div className="mt-4 lg:mt-6">
          {unavailable ? (
            <>
              <AddToCartButton productId={p.id} disabled disabledLabel={unavailable.button} />
              <p className="mt-3 text-[0.9375rem]">{unavailable.text}</p>
            </>
          ) : (
            <StickyBuyBar productId={p.id} />
          )}
        </div>

        <div className="mt-2.5 lg:mt-3">
          {questionHref && (
            <a
              href={questionHref}
              target="_blank"
              rel="noopener"
              className={buttonClasses({ variant: 'secondary', fullWidth: true })}
            >
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4.1c1.7.7 2.4.8 3.2.7a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z" />
              </svg>
              Tirar dúvida sobre esta peça
              <span className="sr-only"> (abre o WhatsApp em outra aba)</span>
            </a>
          )}
          {!unavailable && (
            <p className="mt-3 text-center text-[0.9375rem] text-ink-soft">
              Peça única · reservada por {RESERVE_MINUTES} min enquanto você paga
            </p>
          )}

          <div className="mt-6">
            {description && (
              <section className={SECTION}>
                <h2 className={SECTION_TITLE}>Sobre a peça</h2>
                <p className="mt-2 max-w-[65ch] whitespace-pre-line">{description}</p>
              </section>
            )}

            {measurements.length > 0 && (
              <section className={SECTION}>
                <h2 className={SECTION_TITLE}>Medidas</h2>
                <dl className="mt-2">
                  {measurements.map((m) => (
                    <div key={m.label} className="flex justify-between gap-4 border-b border-line py-1.5 last:border-b-0">
                      <dt className="text-ink-soft">{m.label}</dt>
                      <dd className="font-semibold">{m.value.toLocaleString('pt-BR')} cm</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            <section className={SECTION}>
              <h2 className={SECTION_TITLE}>Envio e pagamento</h2>
              <p className="mt-2">
                Envio pelos Correios, PAC ou SEDEX, com frete calculado pelo CEP. Pagamento pelo Mercado Pago.
              </p>
            </section>

            <section className={SECTION}>
              <h2 className={SECTION_TITLE}>Trocas</h2>
              <p className="mt-2">
                Por serem peças únicas de desapego, não fazemos trocas nem devoluções. Tire suas dúvidas antes de comprar.
              </p>
            </section>

            <nav aria-label="Continue olhando" className="flex flex-wrap gap-2 border-t border-line pt-5">
              <Link href={`/?categoria=${p.category}`} className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
                Mais {CATEGORIES[p.category].toLowerCase()}
              </Link>
              {p.brand !== 'outras' && (
                <Link href={`/?marca=${p.brand}`} className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
                  Mais {BRANDS[p.brand]}
                </Link>
              )}
            </nav>
          </div>
        </div>
      </article>

      {related.length >= 2 && (
        <section aria-labelledby="related-title" className="mt-10 border-t border-line pt-8">
          <h2 id="related-title" className="display text-heading">
            Você também pode gostar
          </h2>
          <ul role="list" className="mt-5 grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 lg:grid-cols-4">
            {related.map((item) => (
              <li key={item.id}>
                <ProductCard item={item} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <div id="buy-bar-end" aria-hidden="true" />
    </div>
  );
}
