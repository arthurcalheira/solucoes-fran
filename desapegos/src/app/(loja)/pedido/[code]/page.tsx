import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { ClearCartOnPaid } from '@/components/loja/ClearCartOnPaid';
import { OrderRefresher } from '@/components/loja/OrderRefresher';
import { SummaryItems, SummaryTotals } from '@/components/loja/OrderSummary';
import { buttonClasses } from '@/components/ui/Button';
import { RESERVE_MINUTES } from '@/lib/config';
import { db } from '@/lib/db/client';
import { getPublicOrderByCode } from '@/lib/db/orders-read';
import type { OrderStatus } from '@/lib/types';

type Props = { params: Promise<{ code: string }> };

export const metadata: Metadata = {
  title: 'Acompanhar pedido — Desapegos da Fran',
  robots: { index: false },
};

type Tone = 'waiting' | 'good' | 'problem' | 'neutral';

const STATUS: Record<OrderStatus, { title: string; lead: string; text: string; tone: Tone }> = {
  pending_payment: {
    title: 'Aguardando pagamento',
    lead: `Suas peças estão reservadas por ${RESERVE_MINUTES} minutos.`,
    text: 'Se você pagou com Pix, a confirmação costuma chegar em instantes. No cartão pode levar alguns minutos.',
    tone: 'waiting',
  },
  paid: {
    title: 'Pagamento confirmado',
    lead: 'As peças são suas!',
    text: 'A Fran vai embalar tudo e gerar a etiqueta dos Correios. O código de rastreio chega no seu e-mail.',
    tone: 'good',
  },
  label_generated: {
    title: 'Etiqueta gerada',
    lead: 'A Fran vai postar.',
    text: 'Seu pacote já tem código de rastreio. Ele começa a mostrar movimento depois que for entregue aos Correios.',
    tone: 'good',
  },
  posted: {
    title: 'Postado',
    lead: 'Seu pedido está a caminho.',
    text: 'Dá para acompanhar cada passo pelo código de rastreio.',
    tone: 'good',
  },
  delivered: {
    title: 'Entregue',
    lead: 'Seu pedido chegou.',
    text: 'Que as peças façam tão bem ao seu closet quanto fizeram ao da Fran.',
    tone: 'good',
  },
  expired: {
    title: 'Pagamento não concluído',
    lead: 'As peças voltaram para a vitrine.',
    text: 'O pagamento não foi confirmado, então a reserva foi desfeita. Se ainda quiser alguma peça, é só colocar na sacola de novo enquanto ela estiver disponível.',
    tone: 'neutral',
  },
  cancelled: {
    title: 'Pagamento não concluído',
    lead: 'As peças voltaram para a vitrine.',
    text: 'O pagamento não foi confirmado, então a reserva foi desfeita. Se ainda quiser alguma peça, é só colocar na sacola de novo enquanto ela estiver disponível.',
    tone: 'neutral',
  },
  conflict: {
    title: 'Estamos resolvendo seu pedido',
    lead: 'A Fran vai falar com você.',
    text: 'Seu pagamento chegou depois que a reserva venceu e alguma peça já tinha saído. A Fran vai entrar em contato pelo e-mail ou celular da compra para combinar a solução ou devolver o valor.',
    tone: 'problem',
  },
  refunded: {
    title: 'Pagamento estornado',
    lead: 'O valor foi devolvido.',
    text: 'O estorno volta pelo mesmo meio de pagamento. O prazo para aparecer depende do seu banco ou da fatura do cartão.',
    tone: 'neutral',
  },
};

/** Caminho do pedido pago até a entrega; o índice é a etapa em que o pedido está. */
const STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'paid', label: 'Pagamento confirmado' },
  { status: 'label_generated', label: 'Etiqueta gerada' },
  { status: 'posted', label: 'Postado nos Correios' },
  { status: 'delivered', label: 'Entregue' },
];

const TONE_CLASS: Record<Tone, string> = {
  waiting: 'bg-mark text-ink',
  good: 'bg-success text-paper',
  problem: 'bg-accent text-accent-ink',
  neutral: 'bg-well text-ink',
};

const TONE_ICON: Record<Tone, React.ReactNode> = {
  waiting: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  good: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  problem: <path d="M12 6v7.5M12 17.4v.1" />,
  neutral: <path d="M7 7l10 10M17 7L7 17" />,
};

const orderDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'America/Sao_Paulo' });

export default async function PedidoPage({ params }: Props) {
  await connection(); // o status muda com o webhook: sempre renderizada na hora

  const { code } = await params;
  const order = await getPublicOrderByCode(db(), code.toUpperCase());
  if (!order) notFound();

  const status = STATUS[order.status];
  const step = STEPS.findIndex((s) => s.status === order.status);
  const gone = order.status === 'expired' || order.status === 'cancelled';
  // Só existe enquanto o pedido aguarda pagamento dentro do prazo; qualquer coisa que não seja https fica de fora.
  const paymentUrl = order.paymentUrl?.startsWith('https://') ? order.paymentUrl : null;

  return (
    <div className="shell pt-6 sm:pt-10 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-x-12">
      <div>
        <span aria-hidden="true" className={`grid size-11 place-items-center rounded-full ${TONE_CLASS[status.tone]}`}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {TONE_ICON[status.tone]}
          </svg>
        </span>
        <h1 className="display mt-4 text-title">{status.title}</h1>
        <p className="display mt-2 text-heading">{status.lead}</p>
        <p className="mt-3 max-w-[34rem]">{status.text}</p>
        <p className="mt-3 text-sm text-ink-soft">
          Pedido <span className="font-semibold text-ink">{order.code}</span> · feito em {orderDate.format(order.createdAt)}
        </p>

        {order.status === 'pending_payment' && <OrderRefresher />}
        {paymentUrl && (
          <div className="mt-6 max-w-[34rem]">
            <p>
              Ainda não pagou? As peças continuam reservadas para você até os {RESERVE_MINUTES} minutos acabarem.
            </p>
            <p className="mt-4">
              <a href={paymentUrl} className={buttonClasses()}>
                Continuar pagamento
              </a>
            </p>
          </div>
        )}
        <ClearCartOnPaid code={order.code} status={order.status} />

        {step >= 0 && (
          <ol role="list" className="mt-8 max-w-[34rem]">
            {STEPS.map((s, i) => {
              const state = i < step ? 'done' : i === step ? 'current' : 'next';
              return (
                <li
                  key={s.status}
                  aria-current={state === 'current' ? 'step' : undefined}
                  className="relative flex gap-3 pb-5 last:pb-0"
                >
                  {/* fio que liga as etapas; escuro só no trecho já percorrido */}
                  {i < STEPS.length - 1 && (
                    <span aria-hidden="true" className={`absolute top-6 bottom-0 left-[0.6875rem] w-0.5 ${i < step ? 'bg-wine' : 'bg-line'}`} />
                  )}
                  <span
                    aria-hidden="true"
                    className={`grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] ${
                      state === 'next' ? 'border-ink-soft' : state === 'current' ? 'border-wine bg-mark' : 'border-wine bg-wine text-wine-ink'
                    }`}
                  >
                    {state !== 'next' && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    )}
                  </span>
                  <span className={`leading-6 ${state === 'current' ? 'font-semibold' : state === 'next' ? 'text-ink-soft' : ''}`}>
                    {s.label}
                    <span className="sr-only">{state === 'next' ? ' (ainda não)' : state === 'current' ? ' (etapa atual)' : ' (concluído)'}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        {order.trackingCode && (
          <section aria-labelledby="rastreio" className="mt-8 max-w-[34rem] border-t border-line pt-6">
            <h2 id="rastreio" className="display text-heading">
              Rastreio
            </h2>
            <p className="mt-2 text-lg font-semibold tracking-[0.06em] break-all">{order.trackingCode}</p>
            <p className="mt-4">
              <a
                href={`https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(order.trackingCode)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses({ variant: order.status === 'delivered' ? 'secondary' : 'primary' })}
              >
                Acompanhar a entrega
                <span className="sr-only"> (abre em outra aba)</span>
              </a>
            </p>
          </section>
        )}

        <p className={paymentUrl ? 'mt-3' : 'mt-8'}>
          <Link href="/" className={buttonClasses({ variant: gone ? 'primary' : 'secondary', size: gone ? 'md' : 'sm' })}>
            {gone ? 'Ver peças disponíveis' : 'Continuar olhando as peças'}
          </Link>
        </p>
      </div>

      <section aria-labelledby="resumo" className="mt-10 lg:mt-0">
        <h2 id="resumo" className="display text-heading">
          Resumo do pedido
        </h2>
        <div className="mt-3">
          <SummaryItems
            items={order.items.map((item, i) => ({
              key: `${i}-${item.title}`,
              title: item.title,
              priceCents: item.priceCents,
              coverPath: item.coverPath,
            }))}
          />
        </div>
        <SummaryTotals
          className="mt-4"
          subtotalCents={order.subtotalCents}
          pieces={order.items.length}
          shipping={{ label: order.shippingLabel, cents: order.shippingCents }}
        />
      </section>
    </div>
  );
}
