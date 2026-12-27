import { parseBRLToCents } from '@/lib/money';
import type { ProductCore } from '@/lib/types';
import { productInputSchema } from './schema';

/** Campos do formulário de peça (os `name` dos inputs), mais `photos` e `videos` para avisos de mídia. */
export type ProductField =
  | 'photos' | 'videos' | 'title' | 'brand' | 'category' | 'size' | 'condition' | 'price' | 'originalPrice'
  | 'description' | 'busto' | 'cintura' | 'comprimento' | 'weightG' | 'heightCm' | 'widthCm' | 'lengthCm';

export type ProductFieldErrors = Partial<Record<ProductField, string>>;

export type ParsedProductForm = { ok: true; data: ProductCore } | { ok: false; fieldErrors: ProductFieldErrors };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Caminho de foto como o painel gera: `products/<uuid>/<uuid>.webp` (a miniatura é derivada, nunca gravada). */
const PHOTO_PATH = /^products\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;
/** Caminho de vídeo como o painel gera: `products/<uuid>/<uuid>.(mp4|mov|webm)`. */
const VIDEO_PATH = /^products\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp4|mov|webm)$/;

export const VIDEO_EXTENSIONS = ['mp4', 'mov', 'webm'] as const;
export type VideoExtension = (typeof VIDEO_EXTENSIONS)[number];

export const VIDEO_MIME_BY_EXT: Record<VideoExtension, string> = {
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
};

export function videoExtensionFromMimeOrName(mime: string, name = ''): VideoExtension | null {
  const m = mime.toLowerCase().split(';')[0].trim();
  if (m === 'video/mp4' || m === 'video/x-m4v') return 'mp4';
  if (m === 'video/quicktime') return 'mov';
  if (m === 'video/webm') return 'webm';
  const ext = name.toLowerCase().split('.').pop();
  if (ext === 'mp4' || ext === 'm4v') return 'mp4';
  if (ext === 'mov') return 'mov';
  if (ext === 'webm') return 'webm';
  return null;
}

export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);
export const isPhotoPath = (v: unknown): v is string => typeof v === 'string' && PHOTO_PATH.test(v);
export const isVideoPath = (v: unknown): v is string => typeof v === 'string' && VIDEO_PATH.test(v);

export const MAX_PHOTOS = 6;
export const MAX_VIDEOS = 2;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const MAX_PRICE_CENTS = 10_000_000; // R$ 100.000: acima disso é erro de digitação

const PRICE_FORMAT = 'Confira o preço. Use só números, como 129,90.';
const MEASURE = 'Use só números, em centímetros (até 300).';
const BOX = 'Use um número inteiro, em centímetros (até 200).';

/** Aviso de cada campo quando o valor não passa nas regras da peça (`productInputSchema`). */
const INVALID: Record<string, [ProductField, string]> = {
  title: ['title', 'O título precisa ter entre 3 e 120 letras.'],
  brand: ['brand', 'Escolha a marca.'],
  category: ['category', 'Escolha a categoria.'],
  size: ['size', 'Escolha o tamanho.'],
  condition: ['condition', 'Escolha o estado da peça.'],
  priceCents: ['price', PRICE_FORMAT],
  originalPriceCents: ['originalPrice', PRICE_FORMAT],
  description: ['description', 'A descrição ficou longa demais (máximo de 2000 letras).'],
  'measurements.busto': ['busto', MEASURE],
  'measurements.cintura': ['cintura', MEASURE],
  'measurements.comprimento': ['comprimento', MEASURE],
  weightG: ['weightG', 'Use um número inteiro, em gramas (até 30000).'],
  heightCm: ['heightCm', BOX],
  widthCm: ['widthCm', BOX],
  lengthCm: ['lengthCm', BOX],
};

function text(fd: FormData, name: string): string {
  const v = fd.get(name);
  return typeof v === 'string' ? v.trim() : '';
}

/** Vazio → `null`; número com vírgula ou ponto → número; qualquer outra coisa → `NaN` (o schema recusa). */
function number(raw: string, pattern: RegExp): number | null {
  if (raw === '') return null;
  return pattern.test(raw) ? Number(raw.replace(',', '.')) : Number.NaN;
}

const DECIMAL = /^\d{1,4}([.,]\d{1,2})?$/;
const INTEGER = /^\d{1,6}$/;

/**
 * Lê o formulário de peça e valida. Roda igual no navegador (aviso na hora) e no servidor (que é quem decide).
 * Preços chegam como a Fran digita ("129,90") e saem em centavos.
 */
export function parseProductForm(fd: FormData): ParsedProductForm {
  const fieldErrors: ProductFieldErrors = {};

  const title = text(fd, 'title');
  if (title === '') fieldErrors.title = 'Escreva um título para a peça.';

  const priceText = text(fd, 'price');
  const priceCents = priceText === '' ? null : parseBRLToCents(priceText);
  if (priceText === '') fieldErrors.price = 'Informe o preço.';
  else if (priceCents === null || priceCents > MAX_PRICE_CENTS) fieldErrors.price = PRICE_FORMAT;

  const originalText = text(fd, 'originalPrice');
  const originalPriceCents = originalText === '' ? null : parseBRLToCents(originalText);
  if (originalText !== '' && (originalPriceCents === null || originalPriceCents > MAX_PRICE_CENTS)) {
    fieldErrors.originalPrice = PRICE_FORMAT;
  }

  const measurements: Record<string, number> = {};
  for (const key of ['busto', 'cintura', 'comprimento'] as const) {
    const value = number(text(fd, key), DECIMAL);
    if (value !== null) measurements[key] = value;
  }

  const result = productInputSchema.safeParse({
    title,
    brand: text(fd, 'brand'),
    category: text(fd, 'category'),
    size: text(fd, 'size'),
    condition: text(fd, 'condition'),
    priceCents: priceCents ?? 0,
    originalPriceCents,
    description: text(fd, 'description'),
    measurements,
    weightG: number(text(fd, 'weightG'), INTEGER),
    heightCm: number(text(fd, 'heightCm'), INTEGER),
    widthCm: number(text(fd, 'widthCm'), INTEGER),
    lengthCm: number(text(fd, 'lengthCm'), INTEGER),
  });

  if (!result.success) {
    for (const issue of result.error.issues) {
      const known = INVALID[issue.path.join('.')];
      if (!known) continue;
      const [field, message] = known;
      // A comparação entre os dois preços é a única regra cujo texto vem do schema.
      fieldErrors[field] ??= issue.code === 'custom' ? issue.message : message;
    }
  }

  if (!result.success || Object.keys(fieldErrors).length > 0) {
    // Erro que não é de nenhum campo conhecido não pode passar como sucesso.
    if (Object.keys(fieldErrors).length === 0) fieldErrors.title = 'Confira os dados da peça.';
    return { ok: false, fieldErrors };
  }
  return { ok: true, data: result.data };
}
