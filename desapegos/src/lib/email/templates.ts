import { formatBRL } from '@/lib/money';

export type EmailContent = { subject: string; html: string; text: string };
export type EmailMessage = EmailContent & { to: string };

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ENTITIES[c]);

function layout(title: string, body: string): string {
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f7f2ea;color:#1d1d1d;font-family:Montserrat,Arial,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:32px 24px">
<h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;margin:0 0 16px">${title}</h1>
${body}
<p style="margin-top:32px;font-size:12px;color:#555">Desapegos da Fran</p>
</div></body></html>`;
}

function button(url: string, label: string): string {
  return `<p style="margin:24px 0"><a href="${esc(url)}" style="background:#1d1d1d;color:#fff;padding:12px 20px;text-decoration:none;border-radius:4px">${label}</a></p>`;
}

function itemsTable(items: { title: string; priceCents: number }[]): string {
  const rows = items
    .map((i) => `<tr><td style="padding:4px 0">${esc(i.title)}</td><td style="padding:4px 0;text-align:right">${formatBRL(i.priceCents)}</td></tr>`)
    .join('');
  return `<table style="width:100%;border-collapse:collapse">${rows}</table>`;
}

export function orderConfirmedEmail(d: {
  code: string; customerName: string; items: { title: string; priceCents: number }[];
  shippingLabel: string; shippingCents: number; totalCents: number; trackUrl: string;
}): EmailContent {
  const html = layout(
    'Pedido confirmado',
    `<p>Oi, ${esc(d.customerName)}! Recebemos o pagamento do pedido <strong>${esc(d.code)}</strong>.</p>
${itemsTable(d.items)}
<p>Frete Correios ${esc(d.shippingLabel)}: ${formatBRL(d.shippingCents)}<br><strong>Total: ${formatBRL(d.totalCents)}</strong></p>
<p>Assim que a peça for postada, você recebe o código de rastreio.</p>
${button(d.trackUrl, 'Acompanhar pedido')}`,
  );
  const text = `Pedido ${d.code} confirmado. Total ${formatBRL(d.totalCents)}. Acompanhe: ${d.trackUrl}`;
  return { subject: `Pedido ${d.code} confirmado`, html, text };
}

export function trackingEmail(d: { code: string; customerName: string; trackingCode: string; trackUrl: string }): EmailContent {
  const html = layout(
    'Seu pedido está a caminho',
    `<p>Oi, ${esc(d.customerName)}! O pedido <strong>${esc(d.code)}</strong> já tem código de rastreio dos Correios:</p>
<p style="font-size:20px;letter-spacing:1px"><strong>${esc(d.trackingCode)}</strong></p>
${button(d.trackUrl, 'Acompanhar pedido')}`,
  );
  return {
    subject: `Pedido ${d.code} a caminho`,
    html,
    text: `Pedido ${d.code}: rastreio ${d.trackingCode}. ${d.trackUrl}`,
  };
}

export function saleNoticeEmail(d: {
  code: string; customerName: string; items: { title: string; priceCents: number }[]; totalCents: number; adminUrl: string;
}): EmailContent {
  const html = layout(
    'Nova venda!',
    `<p>${esc(d.customerName)} pagou o pedido <strong>${esc(d.code)}</strong>.</p>${itemsTable(d.items)}
${button(d.adminUrl, 'Abrir no painel')}`,
  );
  return {
    subject: `Nova venda: ${d.code} (${formatBRL(d.totalCents)})`,
    html,
    text: `Nova venda ${d.code} de ${d.customerName}. ${d.adminUrl}`,
  };
}

export function conflictNoticeEmail(d: { code: string; customerName: string; adminUrl: string }): EmailContent {
  const html = layout(
    'Pedido em conflito',
    `<p>O pagamento do pedido <strong>${esc(d.code)}</strong> (${esc(d.customerName)}) caiu depois que uma das peças já tinha sido vendida para outra pessoa.</p>
<p>Abra o pedido para estornar ou combinar com a compradora.</p>
${button(d.adminUrl, 'Resolver no painel')}`,
  );
  return {
    subject: `Pedido ${d.code} em conflito`,
    html,
    text: `Pedido ${d.code} em conflito: pagamento após a peça ser vendida. Resolva em ${d.adminUrl}`,
  };
}

export function extraPaymentEmail(d: { code: string; customerName: string; paymentId: string; adminUrl: string }): EmailContent {
  const html = layout(
    'Pagamento a mais',
    `<p>${esc(d.customerName)} pagou o pedido <strong>${esc(d.code)}</strong> duas vezes (por exemplo, no Pix e no cartão). O pedido já tinha um pagamento aprovado, então este outro é a mais.</p>
<p>Estorne este pagamento no painel do Mercado Pago:</p>
<p style="font-size:20px;letter-spacing:1px"><strong>${esc(d.paymentId)}</strong></p>
${button(d.adminUrl, 'Abrir o pedido')}`,
  );
  return {
    subject: `Pagamento a mais no pedido ${d.code}`,
    html,
    text: `${d.customerName} pagou o pedido ${d.code} duas vezes. Estorne o pagamento ${d.paymentId} no painel do Mercado Pago. Pedido: ${d.adminUrl}`,
  };
}
