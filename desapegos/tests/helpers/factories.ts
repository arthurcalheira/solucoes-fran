import type postgres from 'postgres';
import { randomUUID } from 'node:crypto';
import type { CustomerInput, ShippingChoice } from '@/lib/types';

export async function insertProduct(sql: postgres.Sql, overrides: Record<string, unknown> = {}) {
  const row = {
    slug: `peca-${randomUUID().slice(0, 8)}`,
    title: 'Vestido midi floral',
    brand: 'farm',
    category: 'vestidos',
    size: 'M',
    condition: 'seminova',
    price_cents: 12990,
    status: 'available',
    published_at: new Date(),
    ...overrides,
  };
  const [p] = await sql`insert into products ${sql(row)} returning *`;
  return p as { id: string; slug: string; price_cents: number } & Record<string, unknown>;
}

export const customer: CustomerInput = {
  name: 'Maria Silva',
  email: 'maria@example.com',
  cpf: '52998224725',
  phone: '11987654321',
  address: {
    cep: '01310100', street: 'Av. Paulista', number: '1000', complement: 'ap 12',
    district: 'Bela Vista', city: 'São Paulo', state: 'SP',
  },
};

export const shipping: ShippingChoice = {
  service: 'pac',
  serviceId: 1,
  cents: 2350,
  days: 6,
  packages: [{ weightKg: 0.4, heightCm: 10, widthCm: 20, lengthCm: 30 }],
};
