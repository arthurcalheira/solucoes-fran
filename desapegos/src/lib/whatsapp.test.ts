import { afterEach, describe, expect, it, vi } from 'vitest';
import { generalWhatsappHref, productWhatsappHref, showsWhatsAppButton, whatsappNumber } from './whatsapp';

const NUMBER = '5571988977320';

describe('generalWhatsappHref', () => {
  it('monta o link wa.me com a mensagem geral', () => {
    expect(generalWhatsappHref(NUMBER)).toBe(
      'https://wa.me/5571988977320?text=' + encodeURIComponent('Oi, Fran! Vim pelo seu site de desapegos e queria tirar uma dúvida.'),
    );
  });
});

describe('productWhatsappHref', () => {
  it('mantém nome com símbolos e URL inteiros', () => {
    const href = productWhatsappHref(NUMBER, 'Saia & blusa #2 — 100% linho?', 'https://desapegos.cuponsdafran.com.br/peca/saia-x');
    const url = new URL(href);
    expect(url.origin + url.pathname).toBe('https://wa.me/5571988977320');
    expect([...url.searchParams.keys()]).toEqual(['text']);
    expect(url.searchParams.get('text')).toBe(
      'Oi, Fran! Tenho uma dúvida sobre a peça Saia & blusa #2 — 100% linho?: https://desapegos.cuponsdafran.com.br/peca/saia-x',
    );
    expect(url.hash).toBe('');
  });
});

describe('whatsappNumber', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('mantém só os dígitos', () => {
    vi.stubEnv('NEXT_PUBLIC_WHATSAPP_NUMBER', '+55 (71) 98897-7320');
    expect(whatsappNumber()).toBe(NUMBER);
  });

  it('vazio ou ausente é null', () => {
    vi.stubEnv('NEXT_PUBLIC_WHATSAPP_NUMBER', '');
    expect(whatsappNumber()).toBeNull();
    vi.stubEnv('NEXT_PUBLIC_WHATSAPP_NUMBER', undefined);
    expect(whatsappNumber()).toBeNull();
  });

  it('menos de 10 dígitos é null', () => {
    vi.stubEnv('NEXT_PUBLIC_WHATSAPP_NUMBER', '988977');
    expect(whatsappNumber()).toBeNull();
  });
});

describe('showsWhatsAppButton', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('aparece na vitrine e some nas páginas de compra', () => {
    vi.stubEnv('NEXT_PUBLIC_WHATSAPP_NUMBER', NUMBER);
    expect(showsWhatsAppButton('/')).toBe(true);
    expect(showsWhatsAppButton('/pecas')).toBe(true);
    for (const p of ['/peca/saia-x', '/sacola', '/checkout', '/pedido/ABC123']) expect(showsWhatsAppButton(p)).toBe(false);
  });

  it('sem número não aparece em lugar nenhum', () => {
    vi.stubEnv('NEXT_PUBLIC_WHATSAPP_NUMBER', '');
    expect(showsWhatsAppButton('/')).toBe(false);
  });
});
