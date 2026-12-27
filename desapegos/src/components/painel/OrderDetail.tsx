import Link from 'next/link';
import { SummaryItems, SummaryTotals } from '@/components/loja/OrderSummary';
import { buttonClasses } from '@/components/ui/Button';
import { RESERVE_MINUTES } from '@/lib/config';
import { onlyDigits } from '@/lib/cpf';
import type { AdminOrder } from '@/lib/db/admin-orders-sql';
import { formatBRL } from '@/lib/money';
import type { OrderStatus } from '@/lib/types';
import { OrderActionBar, RefundAction, type OrderActionsApi } from './OrderActions';
import { OrderStatusLabel } from './OrderStatusLabel';

const ZONE = 'America/Sao_Paulo';
const WHEN = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: ZONE });
const TIME = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: ZONE });
const NUMBER = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });

const TEXT_LINK = 'inline-flex min-h-11 items-center gap-1 font-semibold underline decoration-1 underline-offset-[0.3em]';

function formatCpf(value: string): string {
  const d = onlyDigits(value);
  return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : value;
}

function formatCep(value: string): string {
  const d = onlyDigits(value);
  return d.length === 8 ? `${d.slice(0, 5)}-${d.slice(5)}` : value;
}

function formatPhone(value: string): string {
  const d = onlyDigits(value);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return value;
}

/** Mais de um volume: o painel não gera essas etiquetas, a Fran gera no site do Melhor Envio. */
const hasManyVolumes = (order: AdminOrder) => order.packages.length !== 1;

/** O que a Fran lê primeiro: em que pé o pedido está e o que falta fazer. */
function lead(order: AdminOrder): { title: string; text: string } {
  const shipping = formatBRL(order.shippingCents);
  switch (order.status) {
    case 'paid':
      if (hasManyVolumes(order)) {
        return {
          title: 'Hora de embalar e postar.',
          text: 'O painel não gera etiqueta de pedido com mais de um volume: gere as etiquetas no site do Melhor Envio e, depois de postar, toque em “Marquei como postado”.',
        };
      }
      return {
        title: 'Hora de embalar e gerar a etiqueta.',
        text: `A etiqueta dos Correios é paga com o seu saldo no Melhor Envio. A compradora já pagou ${shipping} de frete.`,
      };
    case 'label_generated':
      return {
        title: 'Etiqueta pronta. Agora é imprimir e postar.',
        text: 'Cole a etiqueta no pacote e leve aos Correios. O pedido muda para postado sozinho; se não mudar, toque em “Marquei como postado”.',
      };
    case 'posted':
      return { title: 'A caminho da compradora.', text: 'Quando os Correios entregarem, o pedido muda sozinho para entregue.' };
    case 'delivered':
      return { title: 'Pedido entregue.', text: 'Não falta nada por aqui.' };
    case 'pending_payment':
      return {
        title: 'Esperando o pagamento.',
        text: `As peças ficam reservadas para ela até ${TIME.format(order.expiresAt)}. Se o pagamento não chegar, elas voltam para a loja sozinhas.`,
      };
    case 'conflict':
      return {
        title: 'Este pedido precisa de você.',
        text: `O pagamento chegou depois que a reserva de ${RESERVE_MINUTES} minutos venceu, e pelo menos uma peça já tinha saído para outra pessoa. Fale com a compradora para combinar uma solução ou devolva o dinheiro.`,
      };
    case 'refunded':
      return { title: 'Pagamento devolvido.', text: 'O valor volta para a compradora pelo mesmo meio de pagamento que ela usou.' };
    default:
      return { title: 'Este pedido não foi pago.', text: 'A reserva foi desfeita e as peças voltaram para a loja.' };
  }
}

type Step = { label: string; when?: Date | null; state: 'done' | 'current' | 'next'; tone?: 'problem' | 'neutral' };

const SHIPPING_STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'paid', label: 'Pagamento confirmado' },
  { status: 'label_generated', label: 'Etiqueta gerada' },
  { status: 'posted', label: 'Postado nos Correios' },
  { status: 'delivered', label: 'Entregue' },
];

function timeline(order: AdminOrder): Step[] {
  const made: Step = { label: 'Pedido feito', when: order.createdAt, state: 'done' };
  switch (order.status) {
    case 'pending_payment':
      return [made, { label: 'Aguardando pagamento', state: 'current' }];
    case 'expired':
    case 'cancelled':
      return [made, { label: 'Não foi pago', state: 'current', tone: 'neutral' }];
    case 'conflict':
      return [made, { label: 'Pagamento chegou com a reserva vencida', when: order.paidAt, state: 'current', tone: 'problem' }];
    case 'refunded':
      return [
        made,
        { label: 'Pagamento chegou com a reserva vencida', when: order.paidAt, state: 'done' },
        { label: 'Pagamento estornado', state: 'current', tone: 'neutral' },
      ];
    default: {
      const at = SHIPPING_STEPS.findIndex((s) => s.status === order.status);
      return [
        made,
        ...SHIPPING_STEPS.map((s, i): Step => ({
          label: s.label,
          when: i === 0 ? order.paidAt : null,
          // Entregue é o fim do caminho: nada fica "em andamento".
          state: i < at || order.status === 'delivered' ? 'done' : i === at ? 'current' : 'next',
        })),
      ];
    }
  }
}

function Timeline({ steps }: { steps: Step[] }) {
  return (
    <ol role="list" className="mt-4">
      {steps.map((step, i) => {
        const dot =
          step.state === 'next'
            ? 'border-ink-soft'
            : step.state === 'done'
              ? 'border-ink bg-ink text-paper'
              : step.tone === 'problem'
                ? 'border-accent bg-accent text-accent-ink'
                : step.tone === 'neutral'
                  ? 'border-ink bg-well'
                  : 'border-ink bg-mark';
        return (
          <li key={step.label} aria-current={step.state === 'current' ? 'step' : undefined} className="relative flex gap-3 pb-5 last:pb-0">
            {i < steps.length - 1 && (
              <span aria-hidden="true" className={`absolute top-6 bottom-0 left-[0.6875rem] w-0.5 ${steps[i + 1].state === 'next' ? 'bg-line' : 'bg-ink'}`} />
            )}
            <span aria-hidden="true" className={`grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] ${dot}`}>
              {step.state !== 'next' && (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  {step.tone === 'problem' ? <path d="M12 6v7.5M12 17.4v.1" /> : step.tone === 'neutral' ? <path d="M7 12h10" /> : <path d="M5 12.5l4.5 4.5L19 7.5" />}
                </svg>
              )}
            </span>
            <span className={`leading-6 ${step.state === 'current' ? 'font-semibold' : step.state === 'next' ? 'text-ink-soft' : ''}`}>
              {step.label}
              <span className="sr-only">{step.state === 'next' ? ' (ainda não)' : step.state === 'current' ? ' (etapa atual)' : ' (concluído)'}</span>
              {step.when && <span className="block text-sm font-normal text-ink-soft">{WHEN.format(step.when)}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-line py-3 sm:grid sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-x-4">
      <dt className="caps text-ink-soft sm:pt-1">{label}</dt>
      <dd className="mt-0.5 min-w-0 sm:mt-0">{children}</dd>
    </div>
  );
}

const EXTERNAL = (
  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 16L16 8M9.5 8H16v6.5" />
  </svg>
);

const NEW_TAB = <span className="sr-only"> (abre em outra aba)</span>;

/** Detalhe do pedido no painel: o que fazer agora, o que embalar, para quem e para onde. */
export function OrderDetail({ order, api }: { order: AdminOrder; api?: OrderActionsApi }) {
  const { title, text } = lead(order);
  const { address } = order;
  const phone = onlyDigits(order.customerPhone);
  const service = order.shippingService === 'sedex' ? 'SEDEX' : 'PAC';
  const labelUrl = order.labelUrl?.startsWith('https://') ? order.labelUrl : null;
  const hasBar = order.status === 'paid' || order.status === 'label_generated';
  const manyVolumes = order.status === 'paid' && hasManyVolumes(order);
  const shipped = order.status === 'posted' || order.status === 'delivered';

  return (
    <div>
      <Link href="/painel/pedidos" className="-mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold underline decoration-1 underline-offset-[0.3em]">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 6l-6 6 6 6" />
        </svg>
        Pedidos
      </Link>
      <h1 className="display text-title">Pedido {order.code}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <OrderStatusLabel status={order.status} />
        <span className="text-sm text-ink-soft">feito em {WHEN.format(order.createdAt)}</span>
      </p>

      <div className="mt-6 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12">
        <section aria-labelledby="pd-agora" className="max-w-[40rem]">
          <h2 id="pd-agora" className="font-display text-heading">
            {title}
          </h2>
          <p className="mt-2 max-w-[60ch]">{text}</p>
          {manyVolumes && (
            <p>
              <a href="https://melhorenvio.com.br/" target="_blank" rel="noopener noreferrer" className={TEXT_LINK}>
                Abrir o Melhor Envio
                {EXTERNAL}
                {NEW_TAB}
              </a>
            </p>
          )}

          {order.status === 'paid' && order.meShipmentId && (
            <p className="mt-3 flex gap-2.5 rounded-card bg-well px-4 py-3 text-[0.95rem] leading-snug">
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7.5v5.5M12 16.4v.1" />
              </svg>
              A compra desta etiqueta começou e parou no meio. Toque em “Gerar etiqueta” para continuar de onde parou.
            </p>
          )}

          {order.status === 'conflict' && (
            <>
              <p className="mt-4 flex flex-wrap gap-2">
                <a href={`https://wa.me/55${phone}`} target="_blank" rel="noopener noreferrer" className={buttonClasses({ size: 'sm' })}>
                  Chamar no WhatsApp
                  {NEW_TAB}
                </a>
                <a href={`mailto:${order.customerEmail}`} className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
                  Mandar e-mail
                </a>
              </p>
              <RefundAction orderId={order.id} total={formatBRL(order.totalCents)} customerName={order.customerName} api={api} />
            </>
          )}

          {(order.trackingCode || (shipped && labelUrl)) && (
            <div className="mt-6 border-t border-line pt-5">
              {order.trackingCode && (
                <>
                  <h3 className="caps text-ink-soft">Código de rastreio</h3>
                  <p className="mt-1 text-lg font-semibold tracking-[0.06em] break-all">{order.trackingCode}</p>
                </>
              )}
              <p className="flex flex-wrap gap-x-5">
                {order.trackingCode && (
                  <a
                    href={`https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(order.trackingCode)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={TEXT_LINK}
                  >
                    Acompanhar no Melhor Rastreio
                    {EXTERNAL}
                    {NEW_TAB}
                  </a>
                )}
                {shipped && labelUrl && (
                  <a href={labelUrl} target="_blank" rel="noopener noreferrer" className={TEXT_LINK}>
                    Abrir etiqueta
                    {EXTERNAL}
                    {NEW_TAB}
                  </a>
                )}
              </p>
            </div>
          )}
        </section>

        <section aria-labelledby="pd-pecas" className="mt-10 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0">
          <h2 id="pd-pecas" className="display text-heading">
            {order.items.length === 1 ? 'Peça' : 'Peças'}
          </h2>
          <div className="mt-3">
            <SummaryItems
              items={order.items.map((item) => ({ key: item.productId, title: item.title, priceCents: item.priceCents, coverPath: item.coverPath }))}
            />
          </div>
          <SummaryTotals
            className="mt-4"
            subtotalCents={order.subtotalCents}
            pieces={order.items.length}
            shipping={{ label: service, cents: order.shippingCents }}
          />
        </section>

        <div className="max-w-[40rem] lg:col-start-1 lg:row-start-2">
          <section aria-labelledby="pd-entrega" className="mt-10">
            <h2 id="pd-entrega" className="display text-heading">
              Entrega
            </h2>
            <dl className="mt-3 border-t border-line">
              <Fact label="Endereço">
                {address.street}, {address.number}
                {address.complement ? `, ${address.complement}` : ''}
                <br />
                {address.district} · {address.city}, {address.state}
                <br />
                CEP {formatCep(address.cep)}
              </Fact>
              <Fact label="Frete">
                {service} · {formatBRL(order.shippingCents)}
                {order.shippingDays ? ` · prazo de ${order.shippingDays === 1 ? '1 dia útil' : `${order.shippingDays} dias úteis`}` : ''}
              </Fact>
              {order.packages.length > 0 && (
                <Fact label={order.packages.length === 1 ? 'Pacote' : `${order.packages.length} pacotes`}>
                  {order.packages.map((p, i) => (
                    <span key={i} className="block">
                      {NUMBER.format(p.weightKg)} kg · {NUMBER.format(p.lengthCm)} × {NUMBER.format(p.widthCm)} × {NUMBER.format(p.heightCm)} cm
                    </span>
                  ))}
                </Fact>
              )}
            </dl>
          </section>

          <section aria-labelledby="pd-compradora" className="mt-10">
            <h2 id="pd-compradora" className="display text-heading">
              Compradora
            </h2>
            <dl className="mt-3 border-t border-line">
              <Fact label="Nome">{order.customerName}</Fact>
              <Fact label="Celular">
                <a href={`tel:+55${phone}`} className={`${TEXT_LINK} -my-2.5`}>
                  {formatPhone(order.customerPhone)}
                </a>
              </Fact>
              <Fact label="E-mail">
                <a href={`mailto:${order.customerEmail}`} className={`${TEXT_LINK} -my-2.5 break-all`}>
                  {order.customerEmail}
                </a>
              </Fact>
              <Fact label="CPF">
                <span className="tabular-nums">{formatCpf(order.customerCpf)}</span>
              </Fact>
            </dl>
          </section>

          <section aria-labelledby="pd-andamento" className="mt-10">
            <h2 id="pd-andamento" className="display text-heading">
              Andamento
            </h2>
            <Timeline steps={timeline(order)} />
          </section>
        </div>
      </div>

      {hasBar && (
        <OrderActionBar
          key={order.status}
          orderId={order.id}
          status={order.status as 'paid' | 'label_generated'}
          labelUrl={labelUrl}
          manyVolumes={manyVolumes}
          api={api}
        />
      )}
    </div>
  );
}
