import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { AdminOrder } from '@/lib/db/admin-orders-sql';

// As Server Actions do painel puxam sessão, banco e Melhor Envio: aqui só interessa o que a tela mostra.
vi.mock('@/app/painel/(protegido)/pedidos/actions', () => ({
  generateLabelAction: vi.fn(),
  markPostedAction: vi.fn(),
  refundAction: vi.fn(),
}));

import { OrderDetail } from './OrderDetail';

const PACKAGE = { weightKg: 0.4, heightCm: 10, widthCm: 20, lengthCm: 30 };

function order(over: Partial<AdminOrder> = {}): AdminOrder {
  return {
    id: '0b8a2f7e-3c1d-4e5f-9a6b-7c8d9e0f1a2b', code: 'DF-ABC234', status: 'paid',
    customerName: 'Maria Silva', customerEmail: 'maria@example.com', customerCpf: '52998224725', customerPhone: '11987654321',
    address: { cep: '01310100', street: 'Av. Paulista', number: '1000', complement: '', district: 'Bela Vista', city: 'São Paulo', state: 'SP' },
    shippingService: 'pac', shippingServiceId: 1, shippingCents: 2350, shippingDays: 6, packages: [PACKAGE],
    subtotalCents: 12990, totalCents: 15340, expiresAt: new Date('2026-10-01T15:30:00Z'), mpPaymentId: 'pay-1',
    meShipmentId: null, trackingCode: null, labelUrl: null,
    createdAt: new Date('2026-10-01T15:00:00Z'), paidAt: new Date('2026-10-01T15:10:00Z'),
    items: [{ productId: 'p1', title: 'Vestido midi', priceCents: 12990, coverPath: null }],
    ...over,
  };
}

const render = (o: AdminOrder) => renderToStaticMarkup(createElement(OrderDetail, { order: o }));

describe('OrderDetail — barra de ação', () => {
  it('pedido pago de um volume: gerar etiqueta, sem "Marquei como postado"', () => {
    const html = render(order());
    expect(html).toContain('Gerar etiqueta');
    expect(html).not.toContain('Marquei como postado');
    expect(html).not.toContain('mais de um volume');
  });

  it('pedido pago de vários volumes: "Marquei como postado", orientação para o site do Melhor Envio e nada de "Gerar etiqueta"', () => {
    const html = render(order({ packages: [PACKAGE, PACKAGE] }));
    expect(html).toContain('Marquei como postado');
    expect(html).not.toContain('Gerar etiqueta');
    expect(html).toContain('mais de um volume');
    expect(html).toContain('no site do Melhor Envio');
    expect(html).toContain('https://melhorenvio.com.br/');
  });

  it('etiqueta gerada e pedido ainda não pago não mudam', () => {
    const generated = render(order({ status: 'label_generated', labelUrl: 'https://me/print/1', meShipmentId: 'me-1' }));
    expect(generated).toContain('Marquei como postado');
    expect(generated).toContain('Abrir etiqueta');
    expect(generated).not.toContain('Gerar etiqueta');

    const pending = render(order({ status: 'pending_payment', packages: [PACKAGE, PACKAGE] }));
    expect(pending).not.toContain('Marquei como postado');
    expect(pending).not.toContain('Gerar etiqueta');
  });
});
