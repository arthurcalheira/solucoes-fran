import type { Sql } from '@/lib/db/client';
import {
  claimLabelLock, claimTrackingEmail, getAdminOrder, markRefunded, releaseLabelLock, releaseTrackingEmailClaim,
  setLabelInfo, setShipmentId, type AdminOrder,
} from '@/lib/db/admin-orders-sql';
import { getSettings } from '@/lib/db/settings-sql';
import { trackingEmail, type EmailMessage } from '@/lib/email/templates';
import { ExternalServiceError } from '@/lib/errors';
import type { Origin } from '@/lib/types';
import { MeNotConnectedError, type CartInput } from './melhor-envio';

export class LabelError extends Error {}

export type LabelDeps = {
  sql: Sql;
  me: {
    addToCart(input: CartInput): Promise<string>;
    getShipment(id: string): Promise<{ id: string; status: string; tracking: string | null }>;
    checkout(ids: string[]): Promise<void>;
    generate(ids: string[]): Promise<void>;
    print(ids: string[]): Promise<string>;
    removeFromCart(id: string): Promise<void>;
  };
  sendEmail: (m: EmailMessage) => Promise<void>;
  siteUrl: string;
};

function meMessage(err: ExternalServiceError): string {
  const body = err.body as { message?: string; error?: string } | string | null;
  if (typeof body === 'string') return body;
  return body?.message ?? body?.error ?? `erro ${err.status}`;
}

async function translate<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof LabelError) throw err;
    if (err instanceof MeNotConnectedError) throw new LabelError(err.message);
    if (err instanceof ExternalServiceError) {
      const msg = meMessage(err);
      if (/saldo/i.test(msg)) throw new LabelError('Saldo insuficiente no Melhor Envio. Recarregue a carteira e tente de novo.');
      throw new LabelError(`O Melhor Envio recusou: ${msg}`);
    }
    throw err;
  }
}

export async function sendTrackingEmailOnce(
  deps: { sql: Sql; sendEmail: (m: EmailMessage) => Promise<void>; siteUrl: string },
  orderId: string,
): Promise<boolean> {
  const claim = await claimTrackingEmail(deps.sql, orderId);
  if (!claim) return false;
  try {
    await deps.sendEmail({
      to: claim.customerEmail,
      ...trackingEmail({ code: claim.code, customerName: claim.customerName, trackingCode: claim.trackingCode, trackUrl: `${deps.siteUrl}/pedido/${claim.code}` }),
    });
  } catch (err) {
    console.error('[email rastreio]', err);
    // Devolve para a fila: o próximo aviso do Melhor Envio (ou a próxima etiqueta) tenta de novo.
    await releaseTrackingEmailClaim(deps.sql, orderId).catch((e) => console.error('[email rastreio] não voltou para a fila', e));
    return false;
  }
  return true;
}

const BUSY = 'A etiqueta deste pedido já está sendo gerada. Aguarde alguns segundos e atualize a página.';

export async function generateLabelForOrder(deps: LabelDeps, orderId: string) {
  const order = await getAdminOrder(deps.sql, orderId);
  if (!order) throw new LabelError('Pedido não encontrado.');
  if (order.status === 'label_generated' && order.labelUrl) return { labelUrl: order.labelUrl, trackingCode: order.trackingCode };
  if (order.status !== 'paid') throw new LabelError('Só dá para gerar etiqueta de pedido pago.');
  if (order.packages.length !== 1) {
    throw new LabelError('Este pedido tem mais de um volume. Gere as etiquetas direto no site do Melhor Envio.');
  }
  const { origin } = await getSettings(deps.sql);
  if (!origin) throw new LabelError('Configure o endereço de origem em Configurações.');

  // Uma compra por vez: sem a trava, dois toques (duas abas, Fran e Arthur) pagariam o mesmo envio duas vezes.
  if (!(await claimLabelLock(deps.sql, order.id))) throw new LabelError(BUSY);
  try {
    // Outra chamada pode ter terminado entre a primeira leitura e a trava: decide com o pedido de agora.
    const current = await getAdminOrder(deps.sql, order.id);
    if (current?.status === 'label_generated' && current.labelUrl) return { labelUrl: current.labelUrl, trackingCode: current.trackingCode };
    if (!current || current.status !== 'paid') throw new LabelError('Só dá para gerar etiqueta de pedido pago.');
    return await translate(() => buyLabel(deps, current, origin));
  } finally {
    await releaseLabelLock(deps.sql, order.id).catch((err) => console.error('[etiqueta] trava não liberada', err));
  }
}

async function buyLabel(deps: LabelDeps, order: AdminOrder, origin: Origin) {
  let shipmentId = order.meShipmentId;
  if (!shipmentId) {
    const created = await deps.me.addToCart({
      serviceId: order.shippingServiceId,
      from: {
        name: origin.name, phone: origin.phone, email: origin.email, document: origin.cpf,
        address: origin.address.street, number: origin.address.number, complement: origin.address.complement,
        district: origin.address.district, city: origin.address.city, stateAbbr: origin.address.state, postalCode: origin.address.cep,
      },
      to: {
        name: order.customerName, phone: order.customerPhone, email: order.customerEmail, document: order.customerCpf,
        address: order.address.street, number: order.address.number, complement: order.address.complement,
        district: order.address.district, city: order.address.city, stateAbbr: order.address.state, postalCode: order.address.cep,
      },
      products: order.items.map((i) => ({ name: i.title, unitaryValueCents: i.priceCents })),
      volume: order.packages[0],
      insuranceCents: order.subtotalCents,
      orderCode: order.code,
      orderUrl: `${deps.siteUrl}/painel/pedidos/${order.id}`,
    });
    // O primeiro envio gravado vale. Se outro chegou antes, o nosso sai do carrinho para ninguém pagar por ele depois.
    shipmentId = await setShipmentId(deps.sql, order.id, created);
    if (shipmentId !== created) {
      try {
        await deps.me.removeFromCart(created);
      } catch (err) {
        console.error('[etiqueta] envio que sobrou não saiu do carrinho do Melhor Envio', created, err);
      }
    }
  }

  const shipment = await deps.me.getShipment(shipmentId);
  if (shipment.status === 'pending') await deps.me.checkout([shipmentId]);
  if (shipment.status === 'pending' || shipment.status === 'released') await deps.me.generate([shipmentId]);

  const labelUrl = await deps.me.print([shipmentId]);
  const after = await deps.me.getShipment(shipmentId);
  if (!(await setLabelInfo(deps.sql, order.id, { trackingCode: after.tracking, labelUrl }))) {
    throw new LabelError('Pedido não encontrado ou em estado inesperado.');
  }
  await sendTrackingEmailOnce(deps, order.id);
  return { labelUrl, trackingCode: after.tracking };
}

export async function refundConflictOrder(
  deps: { sql: Sql; refund: (paymentId: string) => Promise<unknown> },
  orderId: string,
): Promise<void> {
  const order = await getAdminOrder(deps.sql, orderId);
  if (!order || order.status !== 'conflict' || !order.mpPaymentId) {
    throw new LabelError('Só dá para estornar pedido em conflito com pagamento registrado.');
  }
  await deps.refund(order.mpPaymentId);
  await markRefunded(deps.sql, orderId);
}
