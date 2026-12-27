const GENERAL_MESSAGE = 'Oi, Fran! Vim pelo seu site de desapegos e queria tirar uma dúvida.';

/** Número do WhatsApp só com dígitos, ou null se não configurado/inválido. */
export function whatsappNumber(): string | null {
  // Acesso literal: o Next só embute NEXT_PUBLIC_* escritos assim.
  const digits = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '').replace(/\D/g, '');
  return digits.length >= 10 ? digits : null;
}

/** Páginas de compra, onde o botão flutuante atrapalharia (botão de comprar, formulário de pagamento). */
const HIDDEN_ON = ['/peca', '/sacola', '/checkout', '/pedido'];

/** Se o botão flutuante "Fale comigo" pode aparecer nesta página (número configurado e fora das páginas de compra). */
export function showsWhatsAppButton(pathname: string): boolean {
  return whatsappNumber() !== null && !HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function whatsappHref(number: string, message: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export function generalWhatsappHref(number: string): string {
  return whatsappHref(number, GENERAL_MESSAGE);
}

export function productWhatsappHref(number: string, title: string, url: string): string {
  return whatsappHref(number, `Oi, Fran! Tenho uma dúvida sobre a peça ${title}: ${url}`);
}
