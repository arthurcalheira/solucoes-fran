import { describe, expect, it } from 'vitest';
import { conflictNoticeEmail, extraPaymentEmail, orderConfirmedEmail, saleNoticeEmail, trackingEmail } from './templates';

describe('templates', () => {
  it('confirmação traz código, itens, total e link, com HTML escapado', () => {
    const e = orderConfirmedEmail({
      code: 'DF-ABC234', customerName: 'Maria <script>',
      items: [{ title: 'Vestido "midi" & cia', priceCents: 12990 }],
      shippingLabel: 'PAC', shippingCents: 2350, totalCents: 15340,
      trackUrl: 'https://site/pedido/DF-ABC234',
    });
    expect(e.subject).toBe('Pedido DF-ABC234 confirmado');
    expect(e.html).toContain('Maria &lt;script&gt;');
    expect(e.html).toContain('Vestido &quot;midi&quot; &amp; cia');
    expect(e.html).toContain('R$ 153,40');
    expect(e.html).toContain('https://site/pedido/DF-ABC234');
    expect(e.text).toContain('DF-ABC234');
  });

  it('rastreio traz o código dos Correios', () => {
    const e = trackingEmail({ code: 'DF-ABC234', customerName: 'Maria', trackingCode: 'AB123456789BR', trackUrl: 'https://site/pedido/DF-ABC234' });
    expect(e.subject).toContain('a caminho');
    expect(e.html).toContain('AB123456789BR');
  });

  it('avisos para a Fran apontam para o painel', () => {
    const s = saleNoticeEmail({ code: 'DF-1', customerName: 'Maria', items: [{ title: 'Saia', priceCents: 5000 }], totalCents: 7000, adminUrl: 'https://site/painel/pedidos/1' });
    expect(s.subject).toBe('Nova venda: DF-1 (R$ 70,00)');
    expect(s.html).toContain('https://site/painel/pedidos/1');
    const c = conflictNoticeEmail({ code: 'DF-2', customerName: 'Ana', adminUrl: 'https://site/painel/pedidos/2' });
    expect(c.subject).toContain('conflito');
    expect(c.text).toContain('https://site/painel/pedidos/2');
  });

  it('pagamento a mais: assunto com o código, id do pagamento, pedido para estornar e link do painel', () => {
    const e = extraPaymentEmail({ code: 'DF-3', customerName: 'Ana <b>', paymentId: '1234567890', adminUrl: 'https://site/painel/pedidos/3' });
    expect(e.subject).toBe('Pagamento a mais no pedido DF-3');
    expect(e.html).toContain('Ana &lt;b&gt;');
    expect(e.html).toContain('duas vezes');
    expect(e.html).toContain('1234567890');
    expect(e.html).toContain('Estorne este pagamento');
    expect(e.html).toContain('Mercado Pago');
    expect(e.html).toContain('https://site/painel/pedidos/3');
    expect(e.text).toContain('1234567890');
    expect(e.text).toContain('https://site/painel/pedidos/3');
  });
});
