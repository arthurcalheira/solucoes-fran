import type { Brand, Category, Condition, Size } from './catalog';

export type Address = {
  cep: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
};

export type CustomerInput = { name: string; email: string; cpf: string; phone: string; address: Address };

export type MePackage = { weightKg: number; heightCm: number; widthCm: number; lengthCm: number };

export type ShippingService = 'pac' | 'sedex';

export type ShippingChoice = {
  service: ShippingService;
  serviceId: 1 | 2;
  cents: number;
  days: number;
  packages: MePackage[];
};

export type ProductStatus = 'draft' | 'available' | 'reserved' | 'sold' | 'hidden';
export type DisplayStatus = 'available' | 'reserved' | 'sold';

export type OrderStatus =
  | 'pending_payment' | 'paid' | 'conflict' | 'label_generated'
  | 'posted' | 'delivered' | 'expired' | 'cancelled' | 'refunded';

export type PackageDefaults = { weightG: number; heightCm: number; widthCm: number; lengthCm: number };
export type CategoryDefaults = Record<Category, PackageDefaults>;

export type Origin = { name: string; cpf: string; phone: string; email: string; address: Address };

export type Measurements = { busto?: number | null; cintura?: number | null; comprimento?: number | null };

export type ProductCore = {
  title: string;
  brand: Brand;
  category: Category;
  size: Size;
  condition: Condition;
  priceCents: number;
  originalPriceCents: number | null;
  description: string;
  measurements: Measurements;
  weightG: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
};
