import type { CartProduct } from '@/lib/db/products-sql';
import type { QuoteProduct } from '@/lib/shipping/melhor-envio';
import type { CategoryDefaults, PackageDefaults } from '@/lib/types';

const FALLBACK: PackageDefaults = { weightG: 400, heightCm: 10, widthCm: 20, lengthCm: 30 };

export function buildQuoteProducts(products: CartProduct[], defaults: CategoryDefaults): QuoteProduct[] {
  return products.map((p) => {
    const d = defaults[p.category] ?? FALLBACK;
    return {
      id: p.id,
      weightG: p.weightG ?? d.weightG,
      heightCm: p.heightCm ?? d.heightCm,
      widthCm: p.widthCm ?? d.widthCm,
      lengthCm: p.lengthCm ?? d.lengthCm,
      valueCents: p.priceCents,
    };
  });
}
