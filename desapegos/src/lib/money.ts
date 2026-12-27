const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatBRL(cents: number): string {
  // Intl pode usar espaço non-breaking (U+00A0) ou narrow no-break (U+202F)
  // entre "R$" e o valor, conforme o ICU. Normaliza sempre para U+00A0 (sem quebra de linha no preço).
  return brl.format(cents / 100).replace(/\s/g, '\u00a0');
}

const THOUSANDS = /^\d{1,3}(\.\d{3})*(,\d{1,2})?$/;
const PLAIN = /^\d+(,\d{1,2})?$/;
const DOT_DECIMAL = /^\d+\.\d{1,2}$/;

/** Aceita "129,90", "R$ 1.299,90", "129", "129.90". Retorna null se inválido ou <= 0. */
export function parseBRLToCents(input: string): number | null {
  const s = input.replace(/R\$|\s/g, '');
  if (!THOUSANDS.test(s) && !PLAIN.test(s) && !DOT_DECIMAL.test(s)) return null;
  let normalized: string;
  if (s.includes(',')) normalized = s.replace(/\./g, '').replace(',', '.');
  else if (DOT_DECIMAL.test(s)) normalized = s;
  else normalized = s.replace(/\./g, '');
  const cents = Math.round(Number(normalized) * 100);
  return Number.isFinite(cents) && cents > 0 ? cents : null;
}
