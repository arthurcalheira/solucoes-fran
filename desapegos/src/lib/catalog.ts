export const BRANDS = {
  farm: 'Farm',
  dressto: 'Dress To',
  renner: 'Renner',
  riachuelo: 'Riachuelo',
  cea: 'C&A',
  shein: 'Shein',
  outras: 'Outras',
} as const;

export const CATEGORIES = {
  vestidos: 'Vestidos',
  conjuntos: 'Conjuntos',
  blusas: 'Blusas',
  saias: 'Saias',
  calcas: 'Calças',
  shorts: 'Shorts',
  macacoes: 'Macacões',
  casacos: 'Casacos',
  acessorios: 'Acessórios',
} as const;

export const SIZES = ['PP', 'P', 'M', 'G', 'GG', '34', '36', '38', '40', '42', '44', '46', 'U'] as const;

export const CONDITIONS = {
  nova_com_etiqueta: 'Nova com etiqueta',
  nova_sem_etiqueta: 'Nova sem etiqueta',
  seminova: 'Seminova',
} as const;

export type Brand = keyof typeof BRANDS;
export type Category = keyof typeof CATEGORIES;
export type Size = (typeof SIZES)[number];
export type Condition = keyof typeof CONDITIONS;

export const SIZE_LABELS: Record<Size, string> = {
  PP: 'PP', P: 'P', M: 'M', G: 'G', GG: 'GG',
  '34': '34', '36': '36', '38': '38', '40': '40', '42': '42', '44': '44', '46': '46',
  U: 'Único',
};

export const isBrand = (v: unknown): v is Brand => typeof v === 'string' && v in BRANDS;
export const isCategory = (v: unknown): v is Category => typeof v === 'string' && v in CATEGORIES;
export const isSize = (v: unknown): v is Size => typeof v === 'string' && (SIZES as readonly string[]).includes(v);
export const isCondition = (v: unknown): v is Condition => typeof v === 'string' && v in CONDITIONS;

const BRAND_ALIASES: Partial<Record<Brand, string[]>> = { cea: ['ca', 'cea'], dressto: ['dressto'] };

const normalizeName = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');

/** Marcas cujo nome (ou apelido) começa com o termo: "c&a" acha C&A, "dress" acha Dress To. */
export function brandsMatching(term: string): Brand[] {
  const t = normalizeName(term);
  if (t.length < 2) return [];
  return (Object.keys(BRANDS) as Brand[]).filter((b) =>
    [BRANDS[b], ...(BRAND_ALIASES[b] ?? [])].some((name) => normalizeName(name).startsWith(t)),
  );
}

const BRAND_NAMES = new Set(
  (Object.keys(BRANDS) as Brand[]).flatMap((b) => [BRANDS[b], ...(BRAND_ALIASES[b] ?? [])].map(normalizeName)),
);

/**
 * Junta termos vizinhos que, juntos, formam o nome de uma marca ("dress to", "c & a") e
 * descarta termos só de símbolo ("&") que não entraram em nenhuma marca.
 */
export function mergeBrandTerms(terms: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < terms.length; ) {
    let end = -1;
    for (let j = terms.length - 1; j > i; j--) {
      if (BRAND_NAMES.has(normalizeName(terms.slice(i, j + 1).join('')))) { end = j; break; }
    }
    if (end >= 0) {
      out.push(terms.slice(i, end + 1).join(' '));
      i = end + 1;
    } else {
      if (normalizeName(terms[i])) out.push(terms[i]);
      i++;
    }
  }
  return out;
}
