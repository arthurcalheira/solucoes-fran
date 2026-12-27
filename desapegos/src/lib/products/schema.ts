import { z } from 'zod';
import { BRANDS, CATEGORIES, CONDITIONS, SIZES, type Brand, type Category, type Condition } from '@/lib/catalog';

const keys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as [T, ...T[]];
const cm = z.number().positive().max(300).nullable().optional();
const dim = z.number().int().positive().max(200).nullable();

export const productInputSchema = z
  .object({
    title: z.string().trim().min(3, 'Título muito curto').max(120),
    brand: z.enum(keys<Brand>(BRANDS)),
    category: z.enum(keys<Category>(CATEGORIES)),
    size: z.enum(SIZES),
    condition: z.enum(keys<Condition>(CONDITIONS)),
    priceCents: z.number().int().positive('Informe o preço'),
    originalPriceCents: z.number().int().positive().nullable(),
    description: z.string().trim().max(2000).default(''),
    measurements: z.object({ busto: cm, cintura: cm, comprimento: cm }).default({}),
    weightG: z.number().int().positive().max(30000).nullable(),
    heightCm: dim,
    widthCm: dim,
    lengthCm: dim,
  })
  .refine((v) => v.originalPriceCents === null || v.originalPriceCents > v.priceCents, {
    message: 'O preço original precisa ser maior que o preço de venda.',
    path: ['originalPriceCents'],
  });

export function slugify(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}
