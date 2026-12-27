'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth/admin';
import { emailConfig, meConfig, mpConfig, siteUrl } from '@/lib/config';
import { getAdminOrder, markPosted } from '@/lib/db/admin-orders-sql';
import { db } from '@/lib/db/client';
import { sendEmail } from '@/lib/email/send';
import { ExternalServiceError } from '@/lib/errors';
import { getPayment, refundPayment } from '@/lib/payments/mercado-pago';
import { isUuid } from '@/lib/products/form';
import { LabelError, generateLabelForOrder, refundConflictOrder, type LabelDeps } from '@/lib/shipping/labels';
import { withMeToken } from '@/lib/shipping/me-tokens';
import {
  MeNotConnectedError, addToCart, checkoutShipments, generateLabels, getShipment, printLabels, removeFromCart, type MeConfig,
} from '@/lib/shipping/melhor-envio';

/** Para onde a tela aponta quando o erro tem conserto fora dela. */
export type LabelHelp = 'saldo' | 'configuracoes' | 'melhor_envio';
export type LabelResult = { labelUrl: string } | { error: string; help?: LabelHelp };
export type OrderActionResult = { ok: true } | { error: string };

const GONE = 'Este pedido não existe mais. Volte para a lista de pedidos.';
const LABEL_FAILED = 'Não conseguimos gerar a etiqueta agora. Tente de novo: a compra continua de onde parou.';
const FAILED = 'Não conseguimos salvar agora. Confira a internet e tente de novo.';
const REFUND_REFUSED =
  'O Mercado Pago não aceitou o estorno agora. Tente de novo em alguns minutos ou faça o estorno direto na sua conta do Mercado Pago.';

function helpFor(message: string): LabelHelp | undefined {
  if (/saldo/i.test(message)) return 'saldo';
  if (/Configurações/.test(message)) return 'configuracoes';
  if (/Melhor Envio/.test(message)) return 'melhor_envio';
  return undefined;
}

function refreshPages(orderId: string) {
  revalidatePath('/painel/pedidos');
  revalidatePath(`/painel/pedidos/${orderId}`);
}

/**
 * Compra, gera e devolve o link da etiqueta. Gasta saldo de verdade no Melhor Envio.
 * Pode ser chamada de novo a qualquer momento: `generateLabelForOrder` retoma do ponto em que parou.
 */
export async function generateLabelAction(orderId: string): Promise<LabelResult> {
  await requireAdmin();
  if (!isUuid(orderId)) return { error: GONE };
  let cfg: MeConfig;
  try {
    cfg = meConfig();
  } catch (err) {
    // Sem as chaves do aplicativo no servidor não existe conexão possível: para a Fran é o mesmo aviso de conta desconectada.
    console.error('generateLabelAction: configuração do Melhor Envio ausente', err);
    return { error: new MeNotConnectedError().message, help: 'configuracoes' };
  }
  try {
    const sql = db();
    const email = emailConfig();
    const me: LabelDeps['me'] = {
      // Duas gerações ao mesmo tempo são barradas pela trava do pedido em `generateLabelForOrder`.
      addToCart: (input) => withMeToken(sql, cfg, (token) => addToCart(cfg, token, input)),
      getShipment: (id) => withMeToken(sql, cfg, (token) => getShipment(cfg, token, id)),
      checkout: (ids) => withMeToken(sql, cfg, (token) => checkoutShipments(cfg, token, ids)),
      generate: (ids) => withMeToken(sql, cfg, (token) => generateLabels(cfg, token, ids)),
      print: (ids) => withMeToken(sql, cfg, (token) => printLabels(cfg, token, ids)),
      removeFromCart: (id) => withMeToken(sql, cfg, (token) => removeFromCart(cfg, token, id)),
    };
    const { labelUrl } = await generateLabelForOrder({ sql, me, sendEmail: (m) => sendEmail(email, m), siteUrl: siteUrl() }, orderId);
    refreshPages(orderId);
    return { labelUrl };
  } catch (err) {
    // A compra pode ter parado no meio: a tela precisa mostrar o estado gravado até aqui.
    refreshPages(orderId);
    if (err instanceof LabelError) {
      const help = helpFor(err.message);
      return help ? { error: err.message, help } : { error: err.message };
    }
    console.error('generateLabelAction', err);
    return { error: LABEL_FAILED };
  }
}

/** Reserva para quando o aviso automático dos Correios não chega. */
export async function markPostedAction(orderId: string): Promise<OrderActionResult> {
  await requireAdmin();
  if (!isUuid(orderId)) return { error: GONE };
  try {
    const sql = db();
    if (!(await markPosted(sql, orderId))) {
      const order = await getAdminOrder(sql, orderId);
      if (!order) return { error: GONE };
      // O aviso dos Correios pode ter chegado antes do toque.
      if (order.status !== 'posted' && order.status !== 'delivered') {
        return { error: 'Gere a etiqueta antes de marcar o pedido como postado.' };
      }
    }
    refreshPages(orderId);
    return { ok: true };
  } catch (err) {
    console.error('markPostedAction', err);
    return { error: FAILED };
  }
}

/** Devolve o pagamento inteiro de um pedido em conflito. O valor e o pagamento vêm do pedido gravado, nunca da tela. */
export async function refundAction(orderId: string): Promise<OrderActionResult> {
  await requireAdmin();
  if (!isUuid(orderId)) return { error: GONE };
  const sql = db();
  try {
    const mp = mpConfig();
    await refundConflictOrder(
      {
        sql,
        refund: async (paymentId) => {
          try {
            return await refundPayment(mp, paymentId);
          } catch (err) {
            // Estorno que já tinha saído (resposta perdida, pedido estornado direto no Mercado Pago):
            // o Mercado Pago recusa o segundo. Confere o pagamento antes de acusar erro, para o pedido não travar em conflito.
            if (!(err instanceof ExternalServiceError)) throw err;
            const payment = await getPayment(mp, paymentId).catch(() => null);
            if (payment?.status !== 'refunded') throw err;
            return null;
          }
        },
      },
      orderId,
    );
    refreshPages(orderId);
    return { ok: true };
  } catch (err) {
    if (err instanceof LabelError) {
      const order = await getAdminOrder(sql, orderId).catch(() => null);
      if (!order) return { error: GONE };
      if (order.status === 'refunded') {
        refreshPages(orderId);
        return { ok: true };
      }
      return { error: err.message };
    }
    console.error('refundAction', err);
    return { error: err instanceof ExternalServiceError ? REFUND_REFUSED : FAILED };
  }
}
