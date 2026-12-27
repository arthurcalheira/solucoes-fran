import type { Sql } from '@/lib/db/client';
import { getOrderSummary, type OrderSummary } from '@/lib/db/orders-read';
import { applyPayment, claimConfirmationEmail, releaseConfirmationEmailClaim, releaseExtraPayment } from '@/lib/db/orders-sql';
import {
  conflictNoticeEmail, extraPaymentEmail, orderConfirmedEmail, saleNoticeEmail, type EmailMessage,
} from '@/lib/email/templates';
import type { OrderStatus } from '@/lib/types';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type PaymentWebhookDeps = {
  sql: Sql;
  getPayment: (id: string) => Promise<{ id: string; status: string; externalReference: string | null }>;
  sendEmail: (m: EmailMessage) => Promise<void>;
  siteUrl: string;
  /** Lido só na hora de avisar a Fran: se faltar a configuração, só o aviso a ela é pulado, nunca o pagamento. */
  franEmail: () => string;
};

function franAddress(deps: PaymentWebhookDeps): string | null {
  try {
    return deps.franEmail();
  } catch (err) {
    console.error('[email] e-mail da Fran não configurado; aviso para ela não enviado', err);
    return null;
  }
}

/** Manda todas as mensagens; devolve false se alguma falhou (cada falha fica no log). */
async function sendAll(deps: PaymentWebhookDeps, messages: EmailMessage[]): Promise<boolean> {
  const sent = await Promise.all(
    messages.map((m) => deps.sendEmail(m).then(() => true, (err) => {
      console.error('[email]', m.subject, err);
      return false;
    })),
  );
  return sent.every(Boolean);
}

function paidMessages(deps: PaymentWebhookDeps, order: OrderSummary): EmailMessage[] {
  const messages: EmailMessage[] = [{
    to: order.customerEmail,
    ...orderConfirmedEmail({
      code: order.code, customerName: order.customerName, items: order.items,
      shippingLabel: order.shippingService === 'sedex' ? 'SEDEX' : 'PAC',
      shippingCents: order.shippingCents, totalCents: order.totalCents, trackUrl: `${deps.siteUrl}/pedido/${order.code}`,
    }),
  }];
  const fran = franAddress(deps);
  if (fran) {
    messages.push({
      to: fran,
      ...saleNoticeEmail({
        code: order.code, customerName: order.customerName, items: order.items, totalCents: order.totalCents,
        adminUrl: `${deps.siteUrl}/painel/pedidos/${order.id}`,
      }),
    });
  }
  return messages;
}

/**
 * E-mails do pedido pago (compradora e Fran), uma vez só: quem reivindica envia, e quem falha devolve a reivindicação
 * para a próxima notificação do pagamento tentar de novo.
 */
async function sendPaidEmails(deps: PaymentWebhookDeps, orderId: string): Promise<void> {
  if (!(await claimConfirmationEmail(deps.sql, orderId))) return;
  let sent = false;
  try {
    const order = await getOrderSummary(deps.sql, orderId);
    if (order) sent = await sendAll(deps, paidMessages(deps, order));
    else console.error('[email] pedido pago não encontrado para avisar', orderId);
  } catch (err) {
    console.error('[email] pedido pago', orderId, err);
  }
  if (!sent) {
    await releaseConfirmationEmailClaim(deps.sql, orderId).catch((err) => console.error('[email] reivindicação do pedido pago não voltou para a fila', orderId, err));
  }
}

async function sendConflictEmail(deps: PaymentWebhookDeps, orderId: string): Promise<void> {
  const order = await getOrderSummary(deps.sql, orderId);
  const fran = franAddress(deps);
  if (!order || !fran) return;
  await sendAll(deps, [{
    to: fran,
    ...conflictNoticeEmail({ code: order.code, customerName: order.customerName, adminUrl: `${deps.siteUrl}/painel/pedidos/${order.id}` }),
  }]);
}

/** A compradora pagou duas vezes: a Fran estorna o pagamento a mais no Mercado Pago (nada é estornado sozinho). */
async function sendExtraPaymentEmail(deps: PaymentWebhookDeps, orderId: string, paymentId: string): Promise<void> {
  let sent = false;
  try {
    const order = await getOrderSummary(deps.sql, orderId);
    const fran = franAddress(deps);
    if (order && fran) {
      sent = await sendAll(deps, [{
        to: fran,
        ...extraPaymentEmail({
          code: order.code, customerName: order.customerName, paymentId,
          adminUrl: `${deps.siteUrl}/painel/pedidos/${order.id}`,
        }),
      }]);
    }
  } catch (err) {
    console.error('[email] pagamento a mais', paymentId, err);
  }
  if (!sent) {
    await releaseExtraPayment(deps.sql, paymentId).catch((err) => console.error('[email] pagamento a mais não voltou para a fila', paymentId, err));
  }
}

export async function handlePaymentNotification(
  deps: PaymentWebhookDeps,
  paymentId: string,
): Promise<{ orderStatus: OrderStatus | null; changed: boolean }> {
  const payment = await deps.getPayment(paymentId);
  const orderId = payment.externalReference;
  if (!orderId || !UUID_RE.test(orderId)) return { orderStatus: null, changed: false };

  const result = await applyPayment(deps.sql, orderId, payment.id, payment.status);
  if (result.extra) {
    await sendExtraPaymentEmail(deps, orderId, payment.id);
  } else if (result.status === 'paid') {
    // Mesmo sem mudança nesta notificação: se os e-mails da primeira vez falharam, esta é a nova chance.
    await sendPaidEmails(deps, orderId);
  } else if (result.changed && result.status === 'conflict') {
    await sendConflictEmail(deps, orderId);
  }
  return { orderStatus: result.status, changed: result.changed };
}
