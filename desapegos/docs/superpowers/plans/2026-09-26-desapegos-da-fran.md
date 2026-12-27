# Desapegos da Fran — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Loja online de peças únicas da Fran (vitrine + painel) com checkout Mercado Pago, frete Correios via Melhor Envio e etiqueta gerada no painel.

**Architecture:** Um app Next.js 16 (App Router). Toda regra crítica de estoque (reserva, pagamento, expiração) vive em funções plpgsql no Postgres do Supabase e é chamada do servidor pelo driver `postgres` (sem PostgREST). Integrações externas (Mercado Pago, Melhor Envio, Resend) são módulos finos baseados em `fetch` com `fetch` injetável para teste. Supabase fornece também Auth (login do painel) e Storage (fotos).

**Tech Stack:** Node 24, Next.js 16, React 19, TypeScript strict, Tailwind CSS 4, `postgres` 3.4, Zod 4, Vitest 5, PGlite + pglite-socket (Postgres em memória para testes), `@supabase/ssr`, `@supabase/supabase-js`, `browser-image-compression`.

**Spec:** `docs/superpowers/specs/2026-09-26-desapegos-da-fran-design.md`

## Global Constraints

- Next.js 16: `middleware.ts` virou `proxy.ts` (função `proxy`); `params`, `searchParams`, `cookies()` e `headers()` são assíncronos. Em dúvida sobre API do Next, ler `node_modules/next/dist/docs/` antes de escrever código.
- Dinheiro sempre em centavos inteiros (`*_cents` / `*Cents`); exibição só via `formatBRL`.
- Preço, frete e total são calculados só no servidor; nunca aceitar valores vindos do navegador.
- Reserva de 30 minutos (`RESERVE_MINUTES = 30`); boleto excluído do checkout.
- Peças vendidas ficam visíveis 7 dias com selo "vendida".
- Frete: só Correios PAC (service id `1`) e SEDEX (service id `2`) via Melhor Envio.
- Fotos: máx. 6 por peça; WebP lado maior 1600 px + miniatura 600 px (`<nome>_thumb.webp`).
- Acesso ao painel: e-mails em `ADMIN_EMAILS`; toda Server Action e rota do painel chama `requireAdmin()`.
- Todo texto de interface em pt-BR.
- Segredos só em `.env.local` / variáveis da Vercel; `.env*` fora do git (exceto `.env.example`).
- Variáveis `NEXT_PUBLIC_*` usadas no navegador precisam ser lidas literalmente (`process.env.NEXT_PUBLIC_X`), nunca via `process.env[nome]`.
- Visual: identidade do Cupons da Fran (Montserrat + Instrument Serif, fundos creme). Tarefas de interface usam a skill `impeccable`.
- Hospedagem: Vercel Hobby (sem cron sub-diário; nada pode depender de cron).
- Commit ao fim de cada tarefa, mensagem em inglês no formato `feat: ...`/`test: ...`, terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Duas compradoras disputando a mesma peça (ou Pix pago após a reserva vencer e a peça ir para outra) → só uma leva; a outra vê "peça indisponível" ou o pedido vira `conflict`. Testes na Task 2.
2. Webhook do Mercado Pago repetido ou fora de ordem (pending → approved → approved) → pedido pago uma vez, e-mails enviados uma vez. Teste na Task 7.
3. Sacola no navegador com peça que já saiu (vendida, reservada, oculta ou apagada) → sacola remove e avisa; checkout recusa com 409. Testes nas Tasks 6 e 11.
4. CEP inválido ou Melhor Envio fora do ar / sem PAC e SEDEX → mensagem clara, checkout não segue, nenhuma reserva fica presa. Teste na Task 6.
5. Token do Melhor Envio vencido ou revogado → renova uma vez e repete; se falhar, erro "conecte o Melhor Envio" em vez de 500 mudo. Teste na Task 4.

## File Map

```
supabase/migrations/0001_schema.sql            tabelas, view da vitrine, funções plpgsql
supabase/migrations/0002_rls.sql               RLS ligado em tudo (sem policies = nega PostgREST)
supabase/migrations/0003_supabase.supabase.sql grants/bucket — só roda no Supabase, não nos testes
scripts/migrate.mjs                            aplica migrations no Supabase
scripts/dev-db.mjs                             Postgres local (PGlite) + seed para `next dev`
scripts/create-admin.mjs                       cria usuária do painel no Supabase Auth
tests/helpers/db.ts                            PGlite + socket + cliente `postgres` para testes
tests/helpers/factories.ts                     insertProduct, customer, shipping
tests/helpers/fake-fetch.ts                    fetch falso com registro de chamadas
src/lib/catalog.ts        marcas, categorias, tamanhos, estados + rótulos
src/lib/money.ts          formatBRL, parseBRLToCents
src/lib/cpf.ts            onlyDigits, isValidCpf
src/lib/types.ts          tipos compartilhados
src/lib/errors.ts         ExternalServiceError, safeJson
src/lib/config.ts         leitura de env + builders de config
src/lib/photos.ts         photoUrl
src/lib/db/client.ts      db() — conexão única
src/lib/db/orders-sql.ts  placeOrder, applyPayment, cancelOrder, expireStaleOrders, markSoldOffline, setPreferenceId
src/lib/db/settings-sql.ts getSettings, getMeTokens, saveMeTokens, updateOrigin, updateCategoryDefaults
src/lib/db/products-sql.ts getCartProducts
src/lib/db/orders-read.ts getOrderSummary, getPublicOrderByCode
src/lib/db/storefront-sql.ts parseFilters, listStorefront, getStorefrontProduct, getHome
src/lib/db/admin-products-sql.ts CRUD de peças + fotos
src/lib/db/admin-orders-sql.ts   listagem/detalhe/transições de pedido
src/lib/payments/mercado-pago.ts createPreference, getPayment, refundPayment, verifyMpSignature, mpDate
src/lib/payments/webhook.ts      handlePaymentNotification
src/lib/shipping/melhor-envio.ts OAuth, quote, cart, checkout, generate, print, getShipment, verifyMeSignature
src/lib/shipping/me-tokens.ts    getMeAccessToken, withMeToken
src/lib/shipping/webhook.ts      handleMeWebhook
src/lib/shipping/labels.ts       generateLabelForOrder, refundConflictOrder
src/lib/email/templates.ts       e-mails
src/lib/email/send.ts            sendEmail (Resend)
src/lib/checkout/schema.ts       checkoutSchema, freteSchema, cartSchema
src/lib/checkout/package.ts      buildQuoteProducts
src/lib/checkout/service.ts      validateCart, quoteForCart, startCheckout
src/lib/checkout/deps.ts         checkoutDeps() de produção
src/lib/products/schema.ts       productInputSchema, slugify
src/lib/cart/storage.ts          sacola no localStorage
src/lib/supabase/{server,browser,admin}.ts
src/lib/auth/admin.ts            isAdminEmail, requireAdmin
src/proxy.ts                     renova sessão / protege /painel
src/app/...                      páginas e rotas (ver tarefas)
```

---

### Task 1: Scaffold, ferramentas e utilitários base

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `.gitignore`, `.env.example`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`, `src/lib/catalog.ts`, `src/lib/money.ts`, `src/lib/errors.ts`, `src/lib/types.ts`
- Test: `src/lib/money.test.ts`, `src/lib/catalog.test.ts`

**Interfaces:**
- Produces: `formatBRL(cents: number): string`, `parseBRLToCents(input: string): number | null`, `BRANDS`, `CATEGORIES`, `SIZES`, `SIZE_LABELS`, `CONDITIONS`, tipos `Brand | Category | Size | Condition`, guards `isBrand/isCategory/isSize/isCondition`, `ExternalServiceError`, `safeJson`, todos os tipos de `src/lib/types.ts`.

- [ ] **Step 1: git init e dependências**

A pasta já tem `docs/`, `AGENTS.md`, `CLAUDE.md`, `STATE.md` — não sobrescrever. Não usar `create-next-app` (recusa pasta não vazia).

```bash
git init
npm init -y
npm i next@^16 react@^19 react-dom@^19 postgres@^3 zod@^4
npm i -D typescript @types/node @types/react @types/react-dom tailwindcss@^4 @tailwindcss/postcss vitest @electric-sql/pglite @electric-sql/pglite-socket
```

Editar `package.json`: `"name": "desapegos-da-fran"`, `"private": true`, remover `"main"`, e:

```json
"scripts": {
  "dev": "next dev",
  "build": "next build",
  "start": "next start",
  "test": "vitest run",
  "typecheck": "tsc --noEmit",
  "db:migrate": "node scripts/migrate.mjs",
  "db:dev": "node scripts/dev-db.mjs"
}
```

- [ ] **Step 2: arquivos de configuração**

`tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

`next.config.ts`:
```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = { poweredByHeader: false };

export default nextConfig;
```

`postcss.config.mjs`:
```js
export default { plugins: { '@tailwindcss/postcss': {} } };
```

`vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
```

`.gitignore`:
```
node_modules/
.next/
.vercel/
.devdb/
coverage/
*.tsbuildinfo
next-env.d.ts
.env*
!.env.example
```

`.env.example`:
```
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_PHOTOS_BASE_URL=/dev-fotos
# Supabase: transaction pooler (porta 6543) para o app, session pooler (5432) para migrations
DATABASE_URL=postgres://postgres:x@127.0.0.1:54329/postgres
DATABASE_URL_MIGRATIONS=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
ADMIN_EMAILS=
MP_ACCESS_TOKEN=
MP_WEBHOOK_SECRET=
ME_ENV=sandbox
ME_CLIENT_ID=
ME_CLIENT_SECRET=
ME_CONTACT_EMAIL=
RESEND_API_KEY=
EMAIL_FROM=Desapegos da Fran <pedidos@cuponsdafran.com.br>
FRAN_NOTIFY_EMAIL=
```

Copiar `.env.example` para `.env.local` (fica fora do git).

`src/app/globals.css`:
```css
@import "tailwindcss";
```

`src/app/layout.tsx`:
```tsx
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'Desapegos da Fran' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
```

`src/app/page.tsx` (provisório, substituído na Task 10):
```tsx
export default function Home() {
  return <main>Desapegos da Fran — em breve</main>;
}
```

- [ ] **Step 3: testes que falham**

`src/lib/money.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { formatBRL, parseBRLToCents } from './money';

describe('formatBRL', () => {
  it('formata centavos em reais', () => {
    expect(formatBRL(12990)).toBe('R$\u00a0129,90');
    expect(formatBRL(129990)).toBe('R$\u00a01.299,90');
  });
});

describe('parseBRLToCents', () => {
  it.each([
    ['129,90', 12990],
    ['R$ 1.299,90', 129990],
    ['129', 12900],
    ['129.90', 12990],
    ['1.299', 129900],
    [' 45,5 ', 4550],
  ])('%s → %i', (input, cents) => {
    expect(parseBRLToCents(input)).toBe(cents);
  });

  it.each(['', 'abc', '0', '-10', '12,345'])('rejeita "%s"', (input) => {
    expect(parseBRLToCents(input)).toBeNull();
  });
});
```

`src/lib/catalog.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { CATEGORIES, SIZES, SIZE_LABELS, isBrand, isCategory, isCondition, isSize } from './catalog';

describe('catalog', () => {
  it('reconhece valores válidos e rejeita os demais', () => {
    expect(isCategory('vestidos')).toBe(true);
    expect(isCategory('sapatos')).toBe(false);
    expect(isBrand('cea')).toBe(true);
    expect(isBrand('zara')).toBe(false);
    expect(isSize('GG')).toBe(true);
    expect(isSize('XG')).toBe(false);
    expect(isCondition('seminova')).toBe(true);
  });

  it('tem rótulo para todo tamanho e 8 categorias', () => {
    for (const s of SIZES) expect(SIZE_LABELS[s]).toBeTruthy();
    expect(Object.keys(CATEGORIES)).toHaveLength(8);
  });
});
```

- [ ] **Step 4: rodar e ver falhar**

Run: `npx vitest run src/lib`
Expected: FAIL — módulos `./money` e `./catalog` não existem.

- [ ] **Step 5: implementação**

`src/lib/money.ts`:
```ts
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatBRL(cents: number): string {
  return brl.format(cents / 100);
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
```

`src/lib/catalog.ts`:
```ts
export const BRANDS = {
  farm: 'Farm',
  renner: 'Renner',
  riachuelo: 'Riachuelo',
  cea: 'C&A',
  outras: 'Outras',
} as const;

export const CATEGORIES = {
  vestidos: 'Vestidos',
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
```

`src/lib/errors.ts`:
```ts
export type ExternalService = 'mercado_pago' | 'melhor_envio' | 'resend';

export class ExternalServiceError extends Error {
  constructor(
    public readonly service: ExternalService,
    public readonly status: number,
    public readonly body: unknown,
  ) {
    super(`${service} respondeu ${status}: ${typeof body === 'string' ? body : JSON.stringify(body)}`);
  }
}

export function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
```

`src/lib/types.ts`:
```ts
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
```

- [ ] **Step 6: rodar testes e typecheck**

Run: `npx vitest run src/lib && npx tsc --noEmit`
Expected: PASS, sem erros de tipo.

- [ ] **Step 7: build de fumaça**

Run: `npx next build`
Expected: build conclui; rota `/` estática.

- [ ] **Step 8: commit**

```bash
git add -A
git commit -m "feat: scaffold Next.js 16 app with money and catalog utils"
```
(Confirmar antes que `git status` não lista `.env.local`.)

---

### Task 2: Banco — schema, funções de estoque, harness de teste, migrations

**Files:**
- Create: `supabase/migrations/0001_schema.sql`, `supabase/migrations/0002_rls.sql`, `supabase/migrations/0003_supabase.supabase.sql`, `scripts/migrate.mjs`, `tests/helpers/db.ts`, `tests/helpers/factories.ts`, `src/lib/db/client.ts`, `src/lib/db/orders-sql.ts`, `src/lib/db/settings-sql.ts`, `src/lib/config.ts`
- Test: `src/lib/db/orders-sql.test.ts`, `src/lib/db/settings-sql.test.ts`

**Interfaces:**
- Consumes: tipos de `src/lib/types.ts` (Task 1).
- Produces:
  - `type Sql = postgres.Sql`; `db(): Sql`; `json(sql, value)`
  - `placeOrder(sql, { productIds: string[]; customer: CustomerInput; shipping: ShippingChoice; reserveMinutes: number }): Promise<PlaceOrderResult>`, `PlaceOrderResult = { ok: true; orderId: string; code: string; subtotalCents: number; totalCents: number; expiresAt: Date } | { ok: false; taken: string[] }`
  - `applyPayment(sql, orderId, paymentId, mpStatus): Promise<{ status: OrderStatus | null; changed: boolean }>`
  - `cancelOrder(sql, orderId): Promise<void>`; `expireStaleOrders(sql): Promise<number>`; `markSoldOffline(sql, productId): Promise<boolean>`; `setPreferenceId(sql, orderId, preferenceId): Promise<void>`
  - `getSettings(sql): Promise<{ origin: Origin | null; categoryDefaults: CategoryDefaults; meConnected: boolean; meTokenExpiresAt: Date | null }>`
  - `type MeTokens = { accessToken: string; refreshToken: string; expiresAt: Date }` (definido em `settings-sql.ts`); `getMeTokens(sql): Promise<MeTokens | null>`; `saveMeTokens(sql, t): Promise<void>`
  - `updateOrigin(sql, origin: Origin)`, `updateCategoryDefaults(sql, d: CategoryDefaults)`
  - `requireEnv(name)`, `siteUrl()`, `adminEmails()`, `RESERVE_MINUTES`
  - Harness: `createTestDb(): Promise<{ sql; reset(); close() }>`, `insertProduct(sql, overrides?)`, `customer`, `shipping`

- [ ] **Step 1: schema**

`supabase/migrations/0001_schema.sql`:
```sql
create type product_status as enum ('draft', 'available', 'reserved', 'sold', 'hidden');
create type order_status as enum (
  'pending_payment', 'paid', 'conflict', 'label_generated',
  'posted', 'delivered', 'expired', 'cancelled', 'refunded'
);

create table products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(title) between 3 and 120),
  brand text not null check (brand in ('farm', 'renner', 'riachuelo', 'cea', 'outras')),
  category text not null check (category in ('vestidos', 'blusas', 'saias', 'calcas', 'shorts', 'macacoes', 'casacos', 'acessorios')),
  size text not null check (size in ('PP', 'P', 'M', 'G', 'GG', '34', '36', '38', '40', '42', '44', '46', 'U')),
  condition text not null check (condition in ('nova_com_etiqueta', 'nova_sem_etiqueta', 'seminova')),
  price_cents integer not null check (price_cents > 0),
  original_price_cents integer check (original_price_cents is null or original_price_cents > price_cents),
  description text not null default '',
  measurements jsonb not null default '{}'::jsonb,
  weight_g integer check (weight_g is null or weight_g > 0),
  height_cm integer check (height_cm is null or height_cm > 0),
  width_cm integer check (width_cm is null or width_cm > 0),
  length_cm integer check (length_cm is null or length_cm > 0),
  status product_status not null default 'draft',
  reserved_until timestamptz,
  reserved_order_id uuid,
  sold_at timestamptz,
  sold_order_id uuid,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_status_idx on products (status, published_at desc);

create table product_photos (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products (id) on delete cascade,
  storage_path text not null,
  position smallint not null check (position between 0 and 5),
  unique (product_id, position)
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  status order_status not null default 'pending_payment',
  customer_name text not null,
  customer_email text not null,
  customer_cpf text not null,
  customer_phone text not null,
  address jsonb not null,
  shipping_service text not null check (shipping_service in ('pac', 'sedex')),
  shipping_service_id integer not null,
  shipping_cents integer not null check (shipping_cents >= 0),
  shipping_days integer,
  packages jsonb not null default '[]'::jsonb,
  subtotal_cents integer not null,
  total_cents integer not null,
  expires_at timestamptz not null,
  mp_preference_id text,
  mp_payment_id text,
  me_shipment_id text,
  tracking_code text,
  label_url text,
  tracking_emailed_at timestamptz,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  posted_at timestamptz,
  delivered_at timestamptz,
  refunded_at timestamptz
);
create index orders_status_idx on orders (status, created_at desc);
create unique index orders_me_shipment_idx on orders (me_shipment_id) where me_shipment_id is not null;

create table order_items (
  order_id uuid not null references orders (id) on delete cascade,
  product_id uuid not null references products (id),
  price_cents integer not null,
  title text not null,
  primary key (order_id, product_id)
);

create table settings (
  id smallint primary key default 1 check (id = 1),
  origin jsonb not null default '{}'::jsonb,
  category_defaults jsonb not null default '{
    "vestidos":   {"weightG": 400, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
    "blusas":     {"weightG": 200, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
    "saias":      {"weightG": 250, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
    "calcas":     {"weightG": 500, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
    "shorts":     {"weightG": 200, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
    "macacoes":   {"weightG": 450, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
    "casacos":    {"weightG": 700, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
    "acessorios": {"weightG": 150, "heightCm": 10, "widthCm": 20, "lengthCm": 30}
  }'::jsonb,
  me_access_token text,
  me_refresh_token text,
  me_token_expires_at timestamptz,
  updated_at timestamptz not null default now()
);
insert into settings (id) values (1);

-- Peça pode ser pega por um pedido: disponível, reserva vencida, ou reservada pelo próprio pedido.
create function product_is_claimable(p products, p_order_id uuid) returns boolean
language sql stable as $$
  select p.status = 'available'
      or (p.status = 'reserved' and (p.reserved_until < now() or coalesce(p.reserved_order_id = p_order_id, false)))
$$;

create function new_order_code() returns text
language plpgsql as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  c text;
begin
  loop
    c := 'DF-';
    for i in 1..6 loop
      c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from orders where code = c);
  end loop;
  return c;
end $$;

-- Reserva atômica + criação do pedido. Subtotal vem dos preços do banco.
create function place_order(p_product_ids uuid[], p_customer jsonb, p_shipping jsonb, p_reserve_minutes integer)
returns jsonb language plpgsql as $$
declare
  v_ids uuid[] := array(select distinct unnest(p_product_ids));
  v_order_id uuid := gen_random_uuid();
  v_taken uuid[];
  v_subtotal integer;
  v_shipping integer := (p_shipping ->> 'cents')::integer;
  v_code text;
  v_expires timestamptz := now() + make_interval(mins => p_reserve_minutes);
begin
  if coalesce(array_length(v_ids, 1), 0) = 0 then
    raise exception 'empty_cart';
  end if;

  perform 1 from products where id = any(v_ids) order by id for update;

  select coalesce(array_agg(x), '{}') into v_taken
  from unnest(v_ids) as x
  where not exists (
    select 1 from products p where p.id = x and product_is_claimable(p, null::uuid)
  );
  if coalesce(array_length(v_taken, 1), 0) > 0 then
    return jsonb_build_object('ok', false, 'taken', to_jsonb(v_taken));
  end if;

  select sum(price_cents)::integer into v_subtotal from products where id = any(v_ids);
  v_code := new_order_code();

  insert into orders (
    id, code, customer_name, customer_email, customer_cpf, customer_phone, address,
    shipping_service, shipping_service_id, shipping_cents, shipping_days, packages,
    subtotal_cents, total_cents, expires_at
  ) values (
    v_order_id, v_code, p_customer ->> 'name', p_customer ->> 'email', p_customer ->> 'cpf',
    p_customer ->> 'phone', p_customer -> 'address',
    p_shipping ->> 'service', (p_shipping ->> 'service_id')::integer, v_shipping,
    (p_shipping ->> 'days')::integer, coalesce(p_shipping -> 'packages', '[]'::jsonb),
    v_subtotal, v_subtotal + v_shipping, v_expires
  );

  insert into order_items (order_id, product_id, price_cents, title)
  select v_order_id, id, price_cents, title from products where id = any(v_ids);

  update products
     set status = 'reserved', reserved_until = v_expires, reserved_order_id = v_order_id, updated_at = now()
   where id = any(v_ids);

  return jsonb_build_object(
    'ok', true, 'order_id', v_order_id, 'code', v_code,
    'subtotal_cents', v_subtotal, 'total_cents', v_subtotal + v_shipping, 'expires_at', v_expires
  );
end $$;

-- Aplica pagamento confirmado pela API do Mercado Pago. Idempotente.
-- Status diferente de 'approved' não muda nada: no Checkout Pro a compradora pode tentar outro cartão,
-- e a reserva vence sozinha em 30 min.
create function apply_payment(p_order_id uuid, p_payment_id text, p_status text)
returns jsonb language plpgsql as $$
declare
  v_order orders;
  v_blocked integer;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then
    return jsonb_build_object('status', null, 'changed', false);
  end if;
  if p_status <> 'approved' or v_order.status not in ('pending_payment', 'expired') then
    return jsonb_build_object('status', v_order.status, 'changed', false);
  end if;

  perform 1 from products
   where id in (select product_id from order_items where order_id = p_order_id)
   order by id for update;

  select count(*) into v_blocked
    from order_items oi join products p on p.id = oi.product_id
   where oi.order_id = p_order_id and not product_is_claimable(p, p_order_id);

  if v_blocked > 0 then
    update products
       set status = 'available', reserved_until = null, reserved_order_id = null, updated_at = now()
     where reserved_order_id = p_order_id and status = 'reserved';
    update orders set status = 'conflict', mp_payment_id = p_payment_id, paid_at = now() where id = p_order_id;
    return jsonb_build_object('status', 'conflict', 'changed', true);
  end if;

  update products
     set status = 'sold', sold_at = now(), sold_order_id = p_order_id,
         reserved_until = null, reserved_order_id = null, updated_at = now()
   where id in (select product_id from order_items where order_id = p_order_id);
  update orders set status = 'paid', mp_payment_id = p_payment_id, paid_at = now() where id = p_order_id;
  return jsonb_build_object('status', 'paid', 'changed', true);
end $$;

create function cancel_order(p_order_id uuid) returns void
language plpgsql as $$
begin
  update products
     set status = 'available', reserved_until = null, reserved_order_id = null, updated_at = now()
   where reserved_order_id = p_order_id and status = 'reserved';
  update orders set status = 'cancelled' where id = p_order_id and status = 'pending_payment';
end $$;

create function expire_stale_orders() returns integer
language plpgsql as $$
declare
  n integer;
begin
  update products
     set status = 'available', reserved_until = null, reserved_order_id = null, updated_at = now()
   where status = 'reserved' and reserved_until < now();
  update orders set status = 'expired' where status = 'pending_payment' and expires_at < now();
  get diagnostics n = row_count;
  return n;
end $$;

create function mark_sold_offline(p_product_id uuid) returns boolean
language plpgsql as $$
begin
  update products
     set status = 'sold', sold_at = now(), sold_order_id = null,
         reserved_until = null, reserved_order_id = null, updated_at = now()
   where id = p_product_id
     and (status in ('available', 'draft', 'hidden') or (status = 'reserved' and reserved_until < now()));
  return found;
end $$;

-- O que a vitrine enxerga: publicadas, disponíveis/reservadas, e vendidas nos últimos 7 dias.
create view storefront_products as
select
  p.*,
  case when p.status = 'reserved' and p.reserved_until < now() then 'available' else p.status::text end as display_status,
  (select ph.storage_path from product_photos ph where ph.product_id = p.id order by ph.position limit 1) as cover_path
from products p
where p.published_at is not null
  and (p.status in ('available', 'reserved') or (p.status = 'sold' and p.sold_at > now() - interval '7 days'));
```

`supabase/migrations/0002_rls.sql`:
```sql
-- RLS ligado sem policies: PostgREST (anon/authenticated) não lê nem escreve nada.
-- O app acessa o banco pelo servidor com o papel postgres, que ignora RLS.
alter table products enable row level security;
alter table product_photos enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table settings enable row level security;
```

`supabase/migrations/0003_supabase.supabase.sql` (só Supabase; os testes pulam `*.supabase.sql`):
```sql
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

insert into storage.buckets (id, name, public) values ('fotos', 'fotos', true)
on conflict (id) do nothing;
```

- [ ] **Step 2: harness de teste**

`tests/helpers/db.ts`:
```ts
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import postgres from 'postgres';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MIGRATIONS_DIR = join(process.cwd(), 'supabase', 'migrations');

export type TestDb = { sql: postgres.Sql; reset: () => Promise<void>; close: () => Promise<void> };

export async function createTestDb(): Promise<TestDb> {
  const pg = await PGlite.create();
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql') && !f.endsWith('.supabase.sql'))
    .sort();
  for (const f of files) await pg.exec(readFileSync(join(MIGRATIONS_DIR, f), 'utf8'));

  let server: PGLiteSocketServer | undefined;
  let port = 0;
  for (let attempt = 0; attempt < 5 && !server; attempt++) {
    port = 40000 + Math.floor(Math.random() * 20000);
    const candidate = new PGLiteSocketServer({ db: pg, port, host: '127.0.0.1' });
    try {
      await candidate.start();
      server = candidate;
    } catch {
      // porta ocupada: tenta outra
    }
  }
  if (!server) throw new Error('não consegui abrir porta para o PGlite');

  const sql = postgres({
    host: '127.0.0.1', port, database: 'postgres', username: 'postgres', password: 'x',
    max: 1, prepare: false, onnotice: () => {},
  });

  return {
    sql,
    reset: async () => {
      await sql`truncate order_items, orders, product_photos, products cascade`;
      await sql`update settings set origin = '{}'::jsonb, me_access_token = null, me_refresh_token = null, me_token_expires_at = null`;
    },
    close: async () => {
      await sql.end();
      await server!.stop();
      await pg.close();
    },
  };
}
```

`tests/helpers/factories.ts`:
```ts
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
```

- [ ] **Step 3: testes que falham**

`src/lib/db/orders-sql.test.ts`:
```ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer, insertProduct, shipping } from '../../../tests/helpers/factories';
import { applyPayment, cancelOrder, expireStaleOrders, markSoldOffline, placeOrder } from './orders-sql';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

const place = (ids: string[]) =>
  placeOrder(t.sql, { productIds: ids, customer, shipping, reserveMinutes: 30 });

async function productStatus(id: string) {
  const [p] = await t.sql`select status, reserved_order_id from products where id = ${id}`;
  return p;
}

async function expireReservations() {
  await t.sql`update products set reserved_until = now() - interval '1 minute' where status = 'reserved'`;
  await t.sql`update orders set expires_at = now() - interval '1 minute' where status = 'pending_payment'`;
}

describe('placeOrder', () => {
  it('reserva as peças e calcula totais com preço do banco', async () => {
    const a = await insertProduct(t.sql, { price_cents: 10000 });
    const b = await insertProduct(t.sql, { price_cents: 5000 });
    const r = await place([a.id, b.id]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.subtotalCents).toBe(15000);
    expect(r.totalCents).toBe(15000 + shipping.cents);
    expect(r.code).toMatch(/^DF-[2-9A-HJ-NP-Z]{6}$/);
    expect(await productStatus(a.id)).toMatchObject({ status: 'reserved', reserved_order_id: r.orderId });
  });

  it('recusa peça já reservada por outro pedido', async () => {
    const a = await insertProduct(t.sql);
    const b = await insertProduct(t.sql);
    await place([a.id]);
    const r = await place([a.id, b.id]);
    expect(r).toEqual({ ok: false, taken: [a.id] });
    expect((await productStatus(b.id)).status).toBe('available');
  });

  it('libera peça com reserva vencida para outra compradora', async () => {
    const a = await insertProduct(t.sql);
    await place([a.id]);
    await expireReservations();
    expect((await place([a.id])).ok).toBe(true);
  });

  it('trata id repetido como uma peça e id inexistente como indisponível', async () => {
    const a = await insertProduct(t.sql, { price_cents: 10000 });
    const r1 = await place([a.id, a.id]);
    expect(r1.ok && r1.subtotalCents).toBe(10000);
    const ghost = randomUUID();
    const b = await insertProduct(t.sql);
    expect(await place([b.id, ghost])).toEqual({ ok: false, taken: [ghost] });
  });

  it('recusa rascunho, oculta e vendida', async () => {
    const d = await insertProduct(t.sql, { status: 'draft' });
    const h = await insertProduct(t.sql, { status: 'hidden' });
    const s = await insertProduct(t.sql, { status: 'sold', sold_at: new Date() });
    const r = await place([d.id, h.id, s.id]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(new Set(r.taken)).toEqual(new Set([d.id, h.id, s.id]));
  });
});

describe('applyPayment', () => {
  it('aprovado marca pedido pago e peças vendidas, uma única vez', async () => {
    const a = await insertProduct(t.sql);
    const r = await place([a.id]);
    if (!r.ok) throw new Error('setup');
    expect(await applyPayment(t.sql, r.orderId, 'pay-1', 'approved')).toEqual({ status: 'paid', changed: true });
    expect(await applyPayment(t.sql, r.orderId, 'pay-1', 'approved')).toEqual({ status: 'paid', changed: false });
    expect((await productStatus(a.id)).status).toBe('sold');
  });

  it('status diferente de approved não muda nada', async () => {
    const a = await insertProduct(t.sql);
    const r = await place([a.id]);
    if (!r.ok) throw new Error('setup');
    expect(await applyPayment(t.sql, r.orderId, 'pay-1', 'rejected')).toEqual({ status: 'pending_payment', changed: false });
    expect((await productStatus(a.id)).status).toBe('reserved');
  });

  it('pago depois de vencer, com peça ainda livre, vira pago', async () => {
    const a = await insertProduct(t.sql);
    const r = await place([a.id]);
    if (!r.ok) throw new Error('setup');
    await expireReservations();
    await expireStaleOrders(t.sql);
    expect(await applyPayment(t.sql, r.orderId, 'pay-1', 'approved')).toEqual({ status: 'paid', changed: true });
  });

  it('pago depois de a peça ir para outra pessoa vira conflito e solta as demais', async () => {
    const a = await insertProduct(t.sql);
    const b = await insertProduct(t.sql);
    const first = await place([a.id, b.id]);
    if (!first.ok) throw new Error('setup');
    await expireReservations();
    const second = await place([a.id]);
    if (!second.ok) throw new Error('setup');
    await applyPayment(t.sql, second.orderId, 'pay-2', 'approved');

    expect(await applyPayment(t.sql, first.orderId, 'pay-1', 'approved')).toEqual({ status: 'conflict', changed: true });
    expect((await productStatus(a.id)).status).toBe('sold');
    expect((await productStatus(b.id)).status).toBe('available');
    expect(await applyPayment(t.sql, first.orderId, 'pay-1', 'approved')).toEqual({ status: 'conflict', changed: false });
  });

  it('pedido inexistente não quebra', async () => {
    expect(await applyPayment(t.sql, randomUUID(), 'pay-x', 'approved')).toEqual({ status: null, changed: false });
  });
});

describe('cancelOrder / expireStaleOrders / markSoldOffline', () => {
  it('cancelOrder solta a reserva', async () => {
    const a = await insertProduct(t.sql);
    const r = await place([a.id]);
    if (!r.ok) throw new Error('setup');
    await cancelOrder(t.sql, r.orderId);
    expect((await productStatus(a.id)).status).toBe('available');
    const [o] = await t.sql`select status from orders where id = ${r.orderId}`;
    expect(o.status).toBe('cancelled');
  });

  it('expireStaleOrders expira pedidos vencidos e solta peças', async () => {
    const a = await insertProduct(t.sql);
    await place([a.id]);
    expect(await expireStaleOrders(t.sql)).toBe(0);
    await expireReservations();
    expect(await expireStaleOrders(t.sql)).toBe(1);
    expect((await productStatus(a.id)).status).toBe('available');
  });

  it('markSoldOffline vende disponível mas não mexe em reserva ativa', async () => {
    const a = await insertProduct(t.sql);
    const b = await insertProduct(t.sql);
    await place([b.id]);
    expect(await markSoldOffline(t.sql, a.id)).toBe(true);
    expect(await markSoldOffline(t.sql, b.id)).toBe(false);
  });
});

describe('storefront_products', () => {
  it('mostra disponíveis, reservadas e vendidas há até 7 dias; esconde rascunho e vendida antiga', async () => {
    const avail = await insertProduct(t.sql);
    const reservedExpired = await insertProduct(t.sql, {
      status: 'reserved', reserved_until: new Date(Date.now() - 60_000),
    });
    const soldRecent = await insertProduct(t.sql, { status: 'sold', sold_at: new Date() });
    await insertProduct(t.sql, { status: 'sold', sold_at: new Date(Date.now() - 8 * 86_400_000) });
    await insertProduct(t.sql, { status: 'draft', published_at: null });
    const rows = await t.sql`select id, display_status from storefront_products`;
    const byId = Object.fromEntries(rows.map((r) => [r.id, r.display_status]));
    expect(byId).toEqual({
      [avail.id]: 'available',
      [reservedExpired.id]: 'available',
      [soldRecent.id]: 'sold',
    });
  });
});
```

`src/lib/db/settings-sql.test.ts`:
```ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer } from '../../../tests/helpers/factories';
import { getMeTokens, getSettings, saveMeTokens, updateCategoryDefaults, updateOrigin } from './settings-sql';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

describe('settings', () => {
  it('começa sem origem, com pesos padrão e sem Melhor Envio', async () => {
    const s = await getSettings(t.sql);
    expect(s.origin).toBeNull();
    expect(s.categoryDefaults.vestidos).toEqual({ weightG: 400, heightCm: 10, widthCm: 20, lengthCm: 30 });
    expect(s.meConnected).toBe(false);
    expect(await getMeTokens(t.sql)).toBeNull();
  });

  it('salva origem, pesos e tokens', async () => {
    const origin = { name: 'Fran', cpf: '52998224725', phone: '11999999999', email: 'fran@example.com', address: customer.address };
    await updateOrigin(t.sql, origin);
    const s0 = await getSettings(t.sql);
    await updateCategoryDefaults(t.sql, { ...s0.categoryDefaults, blusas: { weightG: 150, heightCm: 5, widthCm: 20, lengthCm: 25 } });
    const expiresAt = new Date('2026-12-01T00:00:00Z');
    await saveMeTokens(t.sql, { accessToken: 'a', refreshToken: 'r', expiresAt });

    const s = await getSettings(t.sql);
    expect(s.origin).toEqual(origin);
    expect(s.categoryDefaults.blusas.weightG).toBe(150);
    expect(s.meConnected).toBe(true);
    expect(await getMeTokens(t.sql)).toEqual({ accessToken: 'a', refreshToken: 'r', expiresAt });
  });
});
```

- [ ] **Step 4: rodar e ver falhar**

Run: `npx vitest run src/lib/db`
Expected: FAIL — `./orders-sql` e `./settings-sql` não existem.

- [ ] **Step 5: implementação**

`src/lib/config.ts`:
```ts
export const RESERVE_MINUTES = 30;

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variável de ambiente ausente: ${name}`);
  return value;
}

export function siteUrl(): string {
  return requireEnv('NEXT_PUBLIC_SITE_URL').replace(/\/$/, '');
}

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}
```

`src/lib/db/client.ts`:
```ts
import postgres from 'postgres';
import { requireEnv } from '@/lib/config';

export type Sql = postgres.Sql;

const globalForDb = globalThis as unknown as { __sql?: Sql };

export function db(): Sql {
  globalForDb.__sql ??= postgres(requireEnv('DATABASE_URL'), {
    prepare: false, // obrigatório no transaction pooler do Supabase
    max: 5,
    idle_timeout: 20,
    onnotice: () => {},
  });
  return globalForDb.__sql;
}

export function json(sql: Sql, value: unknown) {
  return sql.json(value as postgres.JSONValue);
}
```

`src/lib/db/orders-sql.ts`:
```ts
import { json, type Sql } from './client';
import type { CustomerInput, OrderStatus, ShippingChoice } from '@/lib/types';

export type PlaceOrderResult =
  | { ok: true; orderId: string; code: string; subtotalCents: number; totalCents: number; expiresAt: Date }
  | { ok: false; taken: string[] };

export async function placeOrder(
  sql: Sql,
  input: { productIds: string[]; customer: CustomerInput; shipping: ShippingChoice; reserveMinutes: number },
): Promise<PlaceOrderResult> {
  const shipping = {
    service: input.shipping.service,
    service_id: input.shipping.serviceId,
    cents: input.shipping.cents,
    days: input.shipping.days,
    packages: input.shipping.packages,
  };
  const [row] = await sql`
    select place_order(
      ${input.productIds}::uuid[], ${json(sql, input.customer)}::jsonb,
      ${json(sql, shipping)}::jsonb, ${input.reserveMinutes}::integer
    ) as r`;
  const r = row.r;
  if (!r.ok) return { ok: false, taken: r.taken };
  return {
    ok: true,
    orderId: r.order_id,
    code: r.code,
    subtotalCents: r.subtotal_cents,
    totalCents: r.total_cents,
    expiresAt: new Date(r.expires_at),
  };
}

export async function applyPayment(
  sql: Sql, orderId: string, paymentId: string, mpStatus: string,
): Promise<{ status: OrderStatus | null; changed: boolean }> {
  const [row] = await sql`select apply_payment(${orderId}::uuid, ${paymentId}, ${mpStatus}) as r`;
  return { status: row.r.status, changed: row.r.changed };
}

export async function cancelOrder(sql: Sql, orderId: string): Promise<void> {
  await sql`select cancel_order(${orderId}::uuid)`;
}

export async function expireStaleOrders(sql: Sql): Promise<number> {
  const [row] = await sql`select expire_stale_orders() as n`;
  return row.n;
}

export async function markSoldOffline(sql: Sql, productId: string): Promise<boolean> {
  const [row] = await sql`select mark_sold_offline(${productId}::uuid) as ok`;
  return row.ok;
}

export async function setPreferenceId(sql: Sql, orderId: string, preferenceId: string): Promise<void> {
  await sql`update orders set mp_preference_id = ${preferenceId} where id = ${orderId}`;
}
```

`src/lib/db/settings-sql.ts`:
```ts
import { json, type Sql } from './client';
import type { CategoryDefaults, Origin } from '@/lib/types';

export type MeTokens = { accessToken: string; refreshToken: string; expiresAt: Date };

export async function getSettings(sql: Sql) {
  const [s] = await sql`select origin, category_defaults, me_access_token, me_token_expires_at from settings where id = 1`;
  const origin = s.origin as Partial<Origin>;
  return {
    origin: origin?.address?.cep ? (origin as Origin) : null,
    categoryDefaults: s.category_defaults as CategoryDefaults,
    meConnected: Boolean(s.me_access_token),
    meTokenExpiresAt: (s.me_token_expires_at as Date | null) ?? null,
  };
}

export async function getMeTokens(sql: Sql): Promise<MeTokens | null> {
  const [s] = await sql`select me_access_token, me_refresh_token, me_token_expires_at from settings where id = 1`;
  if (!s.me_access_token || !s.me_refresh_token || !s.me_token_expires_at) return null;
  return { accessToken: s.me_access_token, refreshToken: s.me_refresh_token, expiresAt: s.me_token_expires_at };
}

export async function saveMeTokens(sql: Sql, t: MeTokens): Promise<void> {
  await sql`
    update settings set me_access_token = ${t.accessToken}, me_refresh_token = ${t.refreshToken},
      me_token_expires_at = ${t.expiresAt}, updated_at = now()
    where id = 1`;
}

export async function updateOrigin(sql: Sql, origin: Origin): Promise<void> {
  await sql`update settings set origin = ${json(sql, origin)}::jsonb, updated_at = now() where id = 1`;
}

export async function updateCategoryDefaults(sql: Sql, defaults: CategoryDefaults): Promise<void> {
  await sql`update settings set category_defaults = ${json(sql, defaults)}::jsonb, updated_at = now() where id = 1`;
}
```

`scripts/migrate.mjs`:
```js
import postgres from 'postgres';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const url = process.env.DATABASE_URL_MIGRATIONS ?? process.env.DATABASE_URL;
if (!url) {
  console.error('Defina DATABASE_URL_MIGRATIONS (session pooler do Supabase) no .env.local');
  process.exit(1);
}

const dir = join(process.cwd(), 'supabase', 'migrations');
const sql = postgres(url, { max: 1, onnotice: () => {} });
await sql`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
const applied = new Set((await sql`select name from schema_migrations`).map((r) => r.name));

for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
  if (applied.has(file)) continue;
  await sql.begin(async (tx) => {
    await tx.unsafe(readFileSync(join(dir, file), 'utf8'));
    await tx`insert into schema_migrations (name) values (${file})`;
  });
  console.log('aplicada', file);
}
await sql.end();
```

- [ ] **Step 6: rodar testes**

Run: `npx vitest run src/lib/db && npx tsc --noEmit`
Expected: PASS. Se o PGlite recusar algo do SQL, corrigir o SQL — não afrouxar o teste.

- [ ] **Step 7: commit**

```bash
git add -A
git commit -m "feat: add database schema with atomic reservation and payment functions"
```

---

### Task 3: Módulo Mercado Pago

**Files:**
- Create: `src/lib/payments/mercado-pago.ts`, `tests/helpers/fake-fetch.ts`
- Test: `src/lib/payments/mercado-pago.test.ts`

**Interfaces:**
- Consumes: `ExternalServiceError`, `safeJson` (Task 1).
- Produces:
  - `type MpConfig = { accessToken: string; fetch?: typeof fetch }`
  - `type PreferenceInput = { orderId: string; code: string; items: { id: string; title: string; unitPriceCents: number }[]; shippingCents: number; shippingLabel: string; payer: { name: string; email: string; cpf: string }; expiresAt: Date; siteUrl: string }`
  - `createPreference(cfg, input): Promise<{ id: string; initPoint: string }>`
  - `getPayment(cfg, id: string): Promise<{ id: string; status: string; externalReference: string | null }>`
  - `refundPayment(cfg, paymentId: string): Promise<{ id: string }>`
  - `verifyMpSignature(args: { secret: string; xSignature: string | null; xRequestId: string | null; dataId: string | null }): boolean`
  - `mpDate(d: Date): string` — ISO com fuso `-03:00`
  - `fakeFetch(routes)` em `tests/helpers/fake-fetch.ts`: `routes: Record<'METHOD /path', (call: Call) => { status?: number; body?: unknown }>`, retorna `{ fetch: typeof fetch; calls: Call[] }`, `Call = { url: string; method: string; headers: Record<string, string>; body: any }`

Webhook do MP é configurado no painel do Mercado Pago (assinado com segredo). A preferência **não** envia `notification_url`, para não receber notificações duplicadas sem assinatura.

- [ ] **Step 1: helper de fetch falso**

`tests/helpers/fake-fetch.ts`:
```ts
export type Call = { url: string; method: string; headers: Record<string, string>; body: any };
type Handler = (call: Call) => { status?: number; body?: unknown };

export function fakeFetch(routes: Record<string, Handler>) {
  const calls: Call[] = [];
  const fn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const headers = Object.fromEntries(
      Object.entries((init?.headers ?? {}) as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v]),
    );
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    const call: Call = { url, method, headers, body };
    calls.push(call);
    const path = new URL(url).pathname;
    const handler = routes[`${method} ${path}`];
    if (!handler) return new Response(JSON.stringify({ message: 'rota não mapeada no teste' }), { status: 404 });
    const r = handler(call);
    return new Response(r.body === undefined ? '' : JSON.stringify(r.body), {
      status: r.status ?? 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  return { fetch: fn, calls };
}
```

- [ ] **Step 2: testes que falham**

`src/lib/payments/mercado-pago.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { fakeFetch } from '../../../tests/helpers/fake-fetch';
import { ExternalServiceError } from '@/lib/errors';
import { createPreference, getPayment, mpDate, refundPayment, verifyMpSignature } from './mercado-pago';

const input = {
  orderId: '0b8a2f7e-3c1d-4e5f-9a6b-7c8d9e0f1a2b',
  code: 'DF-ABC234',
  items: [{ id: 'p1', title: 'Vestido midi', unitPriceCents: 12990 }],
  shippingCents: 2350,
  shippingLabel: 'PAC',
  payer: { name: 'Maria Silva', email: 'maria@example.com', cpf: '52998224725' },
  expiresAt: new Date('2026-09-26T15:30:00.000Z'),
  siteUrl: 'https://desapegos.cuponsdafran.com.br',
};

describe('mpDate', () => {
  it('formata em horário de Brasília', () => {
    expect(mpDate(new Date('2026-09-26T15:30:00.000Z'))).toBe('2026-09-26T12:30:00.000-03:00');
  });
});

describe('createPreference', () => {
  it('monta itens + frete, exclui boleto e expira junto com a reserva', async () => {
    const f = fakeFetch({
      'POST /checkout/preferences': () => ({ status: 201, body: { id: 'pref-1', init_point: 'https://mp/checkout/pref-1' } }),
    });
    const r = await createPreference({ accessToken: 'TOKEN', fetch: f.fetch }, input);
    expect(r).toEqual({ id: 'pref-1', initPoint: 'https://mp/checkout/pref-1' });

    const { body, headers } = f.calls[0];
    expect(headers.authorization).toBe('Bearer TOKEN');
    expect(headers['x-idempotency-key']).toBe(input.orderId);
    expect(body.items).toEqual([
      { id: 'p1', title: 'Vestido midi', quantity: 1, unit_price: 129.9, currency_id: 'BRL' },
      { id: 'frete', title: 'Frete Correios PAC', quantity: 1, unit_price: 23.5, currency_id: 'BRL' },
    ]);
    expect(body.external_reference).toBe(input.orderId);
    expect(body.payer).toEqual({ name: 'Maria Silva', email: 'maria@example.com', identification: { type: 'CPF', number: '52998224725' } });
    expect(body.payment_methods.excluded_payment_types).toEqual([{ id: 'ticket' }, { id: 'atm' }]);
    expect(body.back_urls.success).toBe('https://desapegos.cuponsdafran.com.br/pedido/DF-ABC234');
    expect(body.auto_return).toBe('approved');
    expect(body.expires).toBe(true);
    expect(body.expiration_date_to).toBe('2026-09-26T12:30:00.000-03:00');
    expect(body.date_of_expiration).toBe('2026-09-26T12:30:00.000-03:00');
    expect(body.notification_url).toBeUndefined();
  });

  it('erro do MP vira ExternalServiceError', async () => {
    const f = fakeFetch({ 'POST /checkout/preferences': () => ({ status: 400, body: { message: 'bad' } }) });
    await expect(createPreference({ accessToken: 'T', fetch: f.fetch }, input)).rejects.toBeInstanceOf(ExternalServiceError);
  });
});

describe('getPayment / refundPayment', () => {
  it('lê status e external_reference', async () => {
    const f = fakeFetch({
      'GET /v1/payments/123': () => ({ body: { id: 123, status: 'approved', external_reference: 'order-1' } }),
    });
    expect(await getPayment({ accessToken: 'T', fetch: f.fetch }, '123')).toEqual({
      id: '123', status: 'approved', externalReference: 'order-1',
    });
  });

  it('estorna com chave de idempotência', async () => {
    const f = fakeFetch({ 'POST /v1/payments/123/refunds': () => ({ status: 201, body: { id: 999 } }) });
    expect(await refundPayment({ accessToken: 'T', fetch: f.fetch }, '123')).toEqual({ id: '999' });
    expect(f.calls[0].headers['x-idempotency-key']).toBe('refund-123');
  });
});

describe('verifyMpSignature', () => {
  const secret = 'segredo';
  const sign = (manifest: string) => createHmac('sha256', secret).update(manifest).digest('hex');

  it('aceita assinatura válida no formato id;request-id;ts', () => {
    const v1 = sign('id:123456;request-id:req-1;ts:1742505638683;');
    expect(verifyMpSignature({ secret, xSignature: `ts=1742505638683,v1=${v1}`, xRequestId: 'req-1', dataId: '123456' })).toBe(true);
  });

  it('usa data.id em minúsculas quando alfanumérico', () => {
    const v1 = sign('id:abc123;request-id:req-1;ts:1;');
    expect(verifyMpSignature({ secret, xSignature: `ts=1,v1=${v1}`, xRequestId: 'req-1', dataId: 'ABC123' })).toBe(true);
  });

  it('rejeita segredo errado, header ausente ou malformado', () => {
    const v1 = createHmac('sha256', 'outro').update('id:1;request-id:r;ts:1;').digest('hex');
    expect(verifyMpSignature({ secret, xSignature: `ts=1,v1=${v1}`, xRequestId: 'r', dataId: '1' })).toBe(false);
    expect(verifyMpSignature({ secret, xSignature: null, xRequestId: 'r', dataId: '1' })).toBe(false);
    expect(verifyMpSignature({ secret, xSignature: 'lixo', xRequestId: 'r', dataId: '1' })).toBe(false);
  });
});
```

- [ ] **Step 3: rodar e ver falhar**

Run: `npx vitest run src/lib/payments`
Expected: FAIL — módulo não existe.

- [ ] **Step 4: implementação**

`src/lib/payments/mercado-pago.ts`:
```ts
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ExternalServiceError, safeJson } from '@/lib/errors';

const MP_API = 'https://api.mercadopago.com';

export type MpConfig = { accessToken: string; fetch?: typeof fetch };

export type PreferenceInput = {
  orderId: string;
  code: string;
  items: { id: string; title: string; unitPriceCents: number }[];
  shippingCents: number;
  shippingLabel: string;
  payer: { name: string; email: string; cpf: string };
  expiresAt: Date;
  siteUrl: string;
};

async function mpRequest<T>(
  cfg: MpConfig,
  path: string,
  init: { method: string; body?: unknown; idempotencyKey?: string },
): Promise<T> {
  const headers: Record<string, string> = { Authorization: `Bearer ${cfg.accessToken}`, Accept: 'application/json' };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (init.idempotencyKey) headers['X-Idempotency-Key'] = init.idempotencyKey;
  const res = await (cfg.fetch ?? fetch)(`${MP_API}${path}`, {
    method: init.method,
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const text = await res.text();
  const data = text ? safeJson(text) : null;
  if (!res.ok) throw new ExternalServiceError('mercado_pago', res.status, data);
  return data as T;
}

/** Brasília não tem horário de verão desde 2019: UTC-3 fixo. */
export function mpDate(d: Date): string {
  return new Date(d.getTime() - 3 * 3600_000).toISOString().replace('Z', '-03:00');
}

export async function createPreference(cfg: MpConfig, input: PreferenceInput): Promise<{ id: string; initPoint: string }> {
  const back = `${input.siteUrl}/pedido/${input.code}`;
  const expires = mpDate(input.expiresAt);
  const body = {
    items: [
      ...input.items.map((i) => ({ id: i.id, title: i.title, quantity: 1, unit_price: i.unitPriceCents / 100, currency_id: 'BRL' })),
      { id: 'frete', title: `Frete Correios ${input.shippingLabel}`, quantity: 1, unit_price: input.shippingCents / 100, currency_id: 'BRL' },
    ],
    payer: { name: input.payer.name, email: input.payer.email, identification: { type: 'CPF', number: input.payer.cpf } },
    external_reference: input.orderId,
    back_urls: { success: back, pending: back, failure: back },
    auto_return: 'approved',
    payment_methods: { excluded_payment_types: [{ id: 'ticket' }, { id: 'atm' }] },
    expires: true,
    expiration_date_from: mpDate(new Date()),
    expiration_date_to: expires,
    date_of_expiration: expires,
    statement_descriptor: 'DESAPEGOSFRAN',
  };
  const r = await mpRequest<{ id: string; init_point: string }>(cfg, '/checkout/preferences', {
    method: 'POST', body, idempotencyKey: input.orderId,
  });
  return { id: r.id, initPoint: r.init_point };
}

export async function getPayment(cfg: MpConfig, id: string) {
  const r = await mpRequest<{ id: number | string; status: string; external_reference?: string | null }>(
    cfg, `/v1/payments/${encodeURIComponent(id)}`, { method: 'GET' },
  );
  return { id: String(r.id), status: r.status, externalReference: r.external_reference ?? null };
}

export async function refundPayment(cfg: MpConfig, paymentId: string): Promise<{ id: string }> {
  const r = await mpRequest<{ id: number | string }>(cfg, `/v1/payments/${encodeURIComponent(paymentId)}/refunds`, {
    method: 'POST', body: {}, idempotencyKey: `refund-${paymentId}`,
  });
  return { id: String(r.id) };
}

export function verifyMpSignature(args: {
  secret: string;
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string | null;
}): boolean {
  if (!args.xSignature) return false;
  const parts: Record<string, string> = {};
  for (const piece of args.xSignature.split(',')) {
    const [k, v] = piece.trim().split('=', 2);
    if (k && v) parts[k] = v;
  }
  if (!parts.ts || !parts.v1) return false;

  let manifest = '';
  if (args.dataId) manifest += `id:${/^[a-z0-9]+$/i.test(args.dataId) ? args.dataId.toLowerCase() : args.dataId};`;
  if (args.xRequestId) manifest += `request-id:${args.xRequestId};`;
  manifest += `ts:${parts.ts};`;

  const expected = Buffer.from(createHmac('sha256', args.secret).update(manifest).digest('hex'));
  const given = Buffer.from(parts.v1);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
```

- [ ] **Step 5: rodar testes**

Run: `npx vitest run src/lib/payments && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 6: commit**

```bash
git add -A
git commit -m "feat: add Mercado Pago client and webhook signature check"
```

---

### Task 4: Módulo Melhor Envio + tokens

**Files:**
- Create: `src/lib/shipping/melhor-envio.ts`, `src/lib/shipping/me-tokens.ts`
- Modify: `src/lib/config.ts` (adicionar `meConfig()`)
- Test: `src/lib/shipping/melhor-envio.test.ts`, `src/lib/shipping/me-tokens.test.ts`

**Interfaces:**
- Consumes: `ExternalServiceError`, `safeJson`, `MePackage`, `ShippingService` (Task 1); `getMeTokens`, `saveMeTokens`, `MeTokens`, `Sql` (Task 2); `fakeFetch` (Task 3).
- Produces:
  - `type MeConfig = { env: 'sandbox' | 'production'; clientId: string; clientSecret: string; contactEmail: string; fetch?: typeof fetch }`
  - `class MeUnauthenticatedError`, `class MeNotConnectedError`
  - `ME_SCOPES`, `meBaseUrl(env)`, `authorizeUrl(cfg, redirectUri, state): string`
  - `exchangeCode(cfg, code, redirectUri): Promise<MeTokens>`, `refreshTokens(cfg, refreshToken): Promise<MeTokens>`
  - `type QuoteProduct = { id: string; weightG: number; heightCm: number; widthCm: number; lengthCm: number; valueCents: number }`
  - `type QuoteArgs = { fromCep: string; toCep: string; products: QuoteProduct[] }`
  - `type QuoteOption = { serviceId: 1 | 2; service: ShippingService; label: 'PAC' | 'SEDEX'; priceCents: number; days: number; packages: MePackage[] }`
  - `quote(cfg, token, args): Promise<QuoteOption[]>`
  - `type MeParty = { name; phone; email; document; address; number; complement; district; city; stateAbbr; postalCode }` (todos `string`)
  - `type CartInput = { serviceId: number; from: MeParty; to: MeParty; products: { name: string; unitaryValueCents: number }[]; volume: MePackage; insuranceCents: number; orderCode: string; orderUrl: string }`
  - `addToCart(cfg, token, input): Promise<string>`, `checkoutShipments(cfg, token, ids)`, `generateLabels(cfg, token, ids)`, `printLabels(cfg, token, ids): Promise<string>`, `getShipment(cfg, token, id): Promise<{ id: string; status: string; tracking: string | null }>`
  - `verifyMeSignature(secret, rawBody, signature: string | null): boolean` (HMAC-SHA256 base64 do corpo cru)
  - `getMeAccessToken(sql, cfg, now?): Promise<string>`, `withMeToken<T>(sql, cfg, fn: (token: string) => Promise<T>): Promise<T>`
  - `meConfig(): MeConfig` em `config.ts`

Referência: https://docs.melhorenvio.com.br/llms.txt (acrescentar `.md` às URLs). Correios não aceita vários volumes numa etiqueta; a v1 só gera etiqueta de pedido com 1 volume (a Task 13 trata o caso raro).

- [ ] **Step 1: testes que falham**

`src/lib/shipping/melhor-envio.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { fakeFetch } from '../../../tests/helpers/fake-fetch';
import { ExternalServiceError } from '@/lib/errors';
import {
  MeUnauthenticatedError, addToCart, authorizeUrl, exchangeCode, getShipment, printLabels, quote, verifyMeSignature,
  type MeConfig, type MeParty,
} from './melhor-envio';

const base = (fetchImpl: typeof fetch): MeConfig => ({
  env: 'sandbox', clientId: 'cid', clientSecret: 'secret', contactEmail: 'dev@example.com', fetch: fetchImpl,
});

describe('authorizeUrl / exchangeCode', () => {
  it('monta URL de autorização do sandbox com escopos', () => {
    const url = new URL(authorizeUrl(base(fetch), 'https://site/cb', 'st'));
    expect(url.origin).toBe('https://sandbox.melhorenvio.com.br');
    expect(url.pathname).toBe('/oauth/authorize');
    expect(url.searchParams.get('scope')).toContain('shipping-calculate');
    expect(url.searchParams.get('state')).toBe('st');
    expect(url.searchParams.get('response_type')).toBe('code');
  });

  it('troca code por tokens com expiração', async () => {
    const f = fakeFetch({
      'POST /oauth/token': () => ({ body: { access_token: 'a', refresh_token: 'r', expires_in: 2592000 } }),
    });
    const before = Date.now();
    const t = await exchangeCode(base(f.fetch), 'code-1', 'https://site/cb');
    expect(t.accessToken).toBe('a');
    expect(t.refreshToken).toBe('r');
    expect(t.expiresAt.getTime()).toBeGreaterThanOrEqual(before + 2592000_000);
    expect(f.calls[0].body).toMatchObject({ grant_type: 'authorization_code', code: 'code-1', client_id: 'cid' });
    expect(f.calls[0].headers['user-agent']).toBe('Desapegos da Fran (dev@example.com)');
  });
});

describe('quote', () => {
  const args = {
    fromCep: '01001000', toCep: '20040002',
    products: [{ id: 'p1', weightG: 400, heightCm: 10, widthCm: 20, lengthCm: 30, valueCents: 12990 }],
  };

  it('pede só PAC/SEDEX, usa custom_price e ignora serviço com erro', async () => {
    const f = fakeFetch({
      'POST /api/v2/me/shipment/calculate': () => ({
        body: [
          { id: 2, name: 'SEDEX', error: 'Serviço indisponível para o trecho.' },
          {
            id: 1, name: 'PAC', price: '25.00', custom_price: '23.50', delivery_time: 7, custom_delivery_time: 6,
            packages: [{ weight: '0.40', dimensions: { height: 10, width: 20, length: 30 } }],
          },
        ],
      }),
    });
    const r = await quote(base(f.fetch), 'tok', args);
    expect(r).toEqual([{
      serviceId: 1, service: 'pac', label: 'PAC', priceCents: 2350, days: 6,
      packages: [{ weightKg: 0.4, heightCm: 10, widthCm: 20, lengthCm: 30 }],
    }]);
    const body = f.calls[0].body;
    expect(body.services).toBe('1,2');
    expect(body.products[0]).toEqual({ id: 'p1', width: 20, height: 10, length: 30, weight: 0.4, insurance_value: 129.9, quantity: 1 });
    expect(f.calls[0].headers.authorization).toBe('Bearer tok');
  });

  it('401 vira MeUnauthenticatedError; 500 vira ExternalServiceError', async () => {
    const u = fakeFetch({ 'POST /api/v2/me/shipment/calculate': () => ({ status: 401, body: { message: 'Unauthenticated.' } }) });
    await expect(quote(base(u.fetch), 'tok', args)).rejects.toBeInstanceOf(MeUnauthenticatedError);
    const e = fakeFetch({ 'POST /api/v2/me/shipment/calculate': () => ({ status: 500, body: {} }) });
    await expect(quote(base(e.fetch), 'tok', args)).rejects.toBeInstanceOf(ExternalServiceError);
  });
});

describe('etiqueta', () => {
  const party: MeParty = {
    name: 'Fran', phone: '11999999999', email: 'fran@example.com', document: '52998224725',
    address: 'Rua A', number: '10', complement: '', district: 'Centro', city: 'São Paulo', stateAbbr: 'SP', postalCode: '01001000',
  };

  it('insere no carrinho como envio não comercial com 1 volume', async () => {
    const f = fakeFetch({ 'POST /api/v2/me/cart': () => ({ status: 201, body: { id: 'me-1' } }) });
    const id = await addToCart(base(f.fetch), 'tok', {
      serviceId: 1, from: party, to: { ...party, name: 'Maria' },
      products: [{ name: 'Vestido midi', unitaryValueCents: 12990 }],
      volume: { weightKg: 0.4, heightCm: 10, widthCm: 20, lengthCm: 30 },
      insuranceCents: 12990, orderCode: 'DF-ABC234', orderUrl: 'https://site/painel/pedidos/x',
    });
    expect(id).toBe('me-1');
    const body = f.calls[0].body;
    expect(body.service).toBe(1);
    expect(body.from).toMatchObject({ document: '52998224725', state_abbr: 'SP', postal_code: '01001000', state_register: '' });
    expect(body.to.name).toBe('Maria');
    expect(body.products).toEqual([{ name: 'Vestido midi', quantity: 1, unitary_value: 129.9 }]);
    expect(body.volumes).toEqual([{ height: 10, width: 20, length: 30, weight: 0.4 }]);
    expect(body.options).toMatchObject({ insurance_value: 129.9, non_commercial: true, receipt: false, own_hand: false });
    expect(body.options.invoice).toBeUndefined();
  });

  it('imprime com link público e lê status da etiqueta', async () => {
    const f = fakeFetch({
      'POST /api/v2/me/shipment/print': () => ({ body: { url: 'https://me/print/1' } }),
      'GET /api/v2/me/orders/me-1': () => ({ body: { id: 'me-1', status: 'released', tracking: null } }),
    });
    expect(await printLabels(base(f.fetch), 'tok', ['me-1'])).toBe('https://me/print/1');
    expect(f.calls[0].body).toEqual({ mode: 'public', orders: ['me-1'] });
    expect(await getShipment(base(f.fetch), 'tok', 'me-1')).toEqual({ id: 'me-1', status: 'released', tracking: null });
  });
});

describe('verifyMeSignature', () => {
  it('confere HMAC-SHA256 base64 do corpo cru', () => {
    const raw = '{"event":"order.posted","data":{"id":"me-1"}}';
    const sig = createHmac('sha256', 'secret').update(raw).digest('base64');
    expect(verifyMeSignature('secret', raw, sig)).toBe(true);
    expect(verifyMeSignature('secret', raw + ' ', sig)).toBe(false);
    expect(verifyMeSignature('secret', raw, null)).toBe(false);
  });
});
```

`src/lib/shipping/me-tokens.test.ts`:
```ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { fakeFetch } from '../../../tests/helpers/fake-fetch';
import { getMeTokens, saveMeTokens } from '@/lib/db/settings-sql';
import { MeNotConnectedError, MeUnauthenticatedError, type MeConfig } from './melhor-envio';
import { getMeAccessToken, withMeToken } from './me-tokens';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

const DAY = 86_400_000;
const cfg = (f: typeof fetch): MeConfig => ({ env: 'sandbox', clientId: 'c', clientSecret: 's', contactEmail: 'd@e.com', fetch: f });
const refreshOk = () => fakeFetch({
  'POST /oauth/token': () => ({ body: { access_token: 'novo', refresh_token: 'novo-r', expires_in: 30 * 86400 } }),
});

describe('getMeAccessToken', () => {
  it('sem conexão lança MeNotConnectedError', async () => {
    await expect(getMeAccessToken(t.sql, cfg(fetch))).rejects.toBeInstanceOf(MeNotConnectedError);
  });

  it('usa token válido sem chamar a API', async () => {
    await saveMeTokens(t.sql, { accessToken: 'a', refreshToken: 'r', expiresAt: new Date(Date.now() + 20 * DAY) });
    const f = refreshOk();
    expect(await getMeAccessToken(t.sql, cfg(f.fetch))).toBe('a');
    expect(f.calls).toHaveLength(0);
  });

  it('renova quando faltam menos de 3 dias e salva', async () => {
    await saveMeTokens(t.sql, { accessToken: 'a', refreshToken: 'r', expiresAt: new Date(Date.now() + 1 * DAY) });
    const f = refreshOk();
    expect(await getMeAccessToken(t.sql, cfg(f.fetch))).toBe('novo');
    expect(f.calls[0].body).toMatchObject({ grant_type: 'refresh_token', refresh_token: 'r' });
    expect((await getMeTokens(t.sql))?.refreshToken).toBe('novo-r');
  });
});

describe('withMeToken', () => {
  it('em Unauthenticated renova uma vez e repete', async () => {
    await saveMeTokens(t.sql, { accessToken: 'a', refreshToken: 'r', expiresAt: new Date(Date.now() + 20 * DAY) });
    const f = refreshOk();
    const seen: string[] = [];
    const r = await withMeToken(t.sql, cfg(f.fetch), async (token) => {
      seen.push(token);
      if (token === 'a') throw new MeUnauthenticatedError();
      return 'ok';
    });
    expect(r).toBe('ok');
    expect(seen).toEqual(['a', 'novo']);
  });

  it('se a renovação falhar, pede reconexão', async () => {
    await saveMeTokens(t.sql, { accessToken: 'a', refreshToken: 'r', expiresAt: new Date(Date.now() + 20 * DAY) });
    const f = fakeFetch({ 'POST /oauth/token': () => ({ status: 401, body: { message: 'revogado' } }) });
    await expect(
      withMeToken(t.sql, cfg(f.fetch), async () => { throw new MeUnauthenticatedError(); }),
    ).rejects.toBeInstanceOf(MeNotConnectedError);
  });
});
```

- [ ] **Step 2: rodar e ver falhar**

Run: `npx vitest run src/lib/shipping`
Expected: FAIL — módulos não existem.

- [ ] **Step 3: implementação**

`src/lib/shipping/melhor-envio.ts`:
```ts
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ExternalServiceError, safeJson } from '@/lib/errors';
import type { MeTokens } from '@/lib/db/settings-sql';
import type { MePackage, ShippingService } from '@/lib/types';

export type { MeTokens };

export type MeConfig = {
  env: 'sandbox' | 'production';
  clientId: string;
  clientSecret: string;
  contactEmail: string;
  fetch?: typeof fetch;
};

export class MeUnauthenticatedError extends Error {
  constructor() {
    super('Melhor Envio: token inválido ou expirado');
  }
}

export class MeNotConnectedError extends Error {
  constructor() {
    super('Conta Melhor Envio não conectada. Conecte em Painel → Configurações.');
  }
}

export const ME_SCOPES = [
  'shipping-calculate', 'cart-read', 'cart-write', 'shipping-checkout',
  'shipping-generate', 'shipping-print', 'shipping-tracking', 'orders-read',
].join(' ');

export function meBaseUrl(env: MeConfig['env']): string {
  return env === 'production' ? 'https://melhorenvio.com.br' : 'https://sandbox.melhorenvio.com.br';
}

async function meRequest<T>(cfg: MeConfig, path: string, init: { method: string; token?: string; body?: unknown }): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': `Desapegos da Fran (${cfg.contactEmail})`,
  };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (init.token) headers.Authorization = `Bearer ${init.token}`;
  const res = await (cfg.fetch ?? fetch)(`${meBaseUrl(cfg.env)}${path}`, {
    method: init.method,
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const text = await res.text();
  const data = text ? safeJson(text) : null;
  if (res.status === 401) throw new MeUnauthenticatedError();
  if (!res.ok) throw new ExternalServiceError('melhor_envio', res.status, data);
  return data as T;
}

export function authorizeUrl(cfg: MeConfig, redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: cfg.clientId, redirect_uri: redirectUri, response_type: 'code', state, scope: ME_SCOPES,
  });
  return `${meBaseUrl(cfg.env)}/oauth/authorize?${params}`;
}

type TokenResponse = { access_token: string; refresh_token: string; expires_in: number };

function toTokens(r: TokenResponse): MeTokens {
  return { accessToken: r.access_token, refreshToken: r.refresh_token, expiresAt: new Date(Date.now() + r.expires_in * 1000) };
}

export async function exchangeCode(cfg: MeConfig, code: string, redirectUri: string): Promise<MeTokens> {
  return toTokens(await meRequest<TokenResponse>(cfg, '/oauth/token', {
    method: 'POST',
    body: { grant_type: 'authorization_code', client_id: cfg.clientId, client_secret: cfg.clientSecret, redirect_uri: redirectUri, code },
  }));
}

export async function refreshTokens(cfg: MeConfig, refreshToken: string): Promise<MeTokens> {
  return toTokens(await meRequest<TokenResponse>(cfg, '/oauth/token', {
    method: 'POST',
    body: { grant_type: 'refresh_token', refresh_token: refreshToken, client_id: cfg.clientId, client_secret: cfg.clientSecret },
  }));
}

export type QuoteProduct = { id: string; weightG: number; heightCm: number; widthCm: number; lengthCm: number; valueCents: number };
export type QuoteArgs = { fromCep: string; toCep: string; products: QuoteProduct[] };
export type QuoteOption = {
  serviceId: 1 | 2;
  service: ShippingService;
  label: 'PAC' | 'SEDEX';
  priceCents: number;
  days: number;
  packages: MePackage[];
};

const SERVICES = { 1: { service: 'pac', label: 'PAC' }, 2: { service: 'sedex', label: 'SEDEX' } } as const;

type RawQuote = {
  id: number;
  error?: string;
  price?: string;
  custom_price?: string;
  delivery_time?: number;
  custom_delivery_time?: number;
  packages?: { weight: string | number; dimensions: { height: number; width: number; length: number } }[];
};

export async function quote(cfg: MeConfig, token: string, args: QuoteArgs): Promise<QuoteOption[]> {
  const raw = await meRequest<RawQuote[] | unknown>(cfg, '/api/v2/me/shipment/calculate', {
    method: 'POST',
    token,
    body: {
      from: { postal_code: args.fromCep },
      to: { postal_code: args.toCep },
      products: args.products.map((p) => ({
        id: p.id, width: p.widthCm, height: p.heightCm, length: p.lengthCm,
        weight: p.weightG / 1000, insurance_value: p.valueCents / 100, quantity: 1,
      })),
      options: { receipt: false, own_hand: false },
      services: '1,2',
    },
  });
  if (!Array.isArray(raw)) return [];
  return (raw as RawQuote[])
    .filter((q) => !q.error && (q.id === 1 || q.id === 2) && (q.custom_price ?? q.price))
    .map((q) => ({
      serviceId: q.id as 1 | 2,
      ...SERVICES[q.id as 1 | 2],
      priceCents: Math.round(Number(q.custom_price ?? q.price) * 100),
      days: q.custom_delivery_time ?? q.delivery_time ?? 0,
      packages: (q.packages ?? []).map((p) => ({
        weightKg: Number(p.weight),
        heightCm: Number(p.dimensions.height),
        widthCm: Number(p.dimensions.width),
        lengthCm: Number(p.dimensions.length),
      })),
    }))
    .sort((a, b) => a.serviceId - b.serviceId);
}

export type MeParty = {
  name: string; phone: string; email: string; document: string; address: string; number: string;
  complement: string; district: string; city: string; stateAbbr: string; postalCode: string;
};

export type CartInput = {
  serviceId: number;
  from: MeParty;
  to: MeParty;
  products: { name: string; unitaryValueCents: number }[];
  volume: MePackage;
  insuranceCents: number;
  orderCode: string;
  orderUrl: string;
};

function party(p: MeParty) {
  return {
    name: p.name, phone: p.phone, email: p.email, document: p.document, address: p.address, number: p.number,
    complement: p.complement, district: p.district, city: p.city, state_abbr: p.stateAbbr, postal_code: p.postalCode,
    country_id: 'BR',
  };
}

export async function addToCart(cfg: MeConfig, token: string, input: CartInput): Promise<string> {
  const r = await meRequest<{ id: string }>(cfg, '/api/v2/me/cart', {
    method: 'POST',
    token,
    body: {
      service: input.serviceId,
      from: { ...party(input.from), state_register: '' },
      to: party(input.to),
      products: input.products.map((p) => ({ name: p.name, quantity: 1, unitary_value: p.unitaryValueCents / 100 })),
      volumes: [{ height: input.volume.heightCm, width: input.volume.widthCm, length: input.volume.lengthCm, weight: input.volume.weightKg }],
      options: {
        insurance_value: input.insuranceCents / 100,
        receipt: false,
        own_hand: false,
        reverse: false,
        non_commercial: true,
        platform: 'Desapegos da Fran',
        tags: [{ tag: input.orderCode, url: input.orderUrl }],
      },
    },
  });
  return r.id;
}

export async function checkoutShipments(cfg: MeConfig, token: string, ids: string[]): Promise<void> {
  await meRequest(cfg, '/api/v2/me/shipment/checkout', { method: 'POST', token, body: { orders: ids } });
}

export async function generateLabels(cfg: MeConfig, token: string, ids: string[]): Promise<void> {
  await meRequest(cfg, '/api/v2/me/shipment/generate', { method: 'POST', token, body: { orders: ids } });
}

export async function printLabels(cfg: MeConfig, token: string, ids: string[]): Promise<string> {
  const r = await meRequest<{ url: string }>(cfg, '/api/v2/me/shipment/print', {
    method: 'POST', token, body: { mode: 'public', orders: ids },
  });
  return r.url;
}

export async function getShipment(cfg: MeConfig, token: string, id: string) {
  const r = await meRequest<{ id: string; status: string; tracking?: string | null }>(
    cfg, `/api/v2/me/orders/${encodeURIComponent(id)}`, { method: 'GET', token },
  );
  return { id: r.id, status: r.status, tracking: r.tracking ?? null };
}

export function verifyMeSignature(secret: string, rawBody: string, signature: string | null): boolean {
  if (!signature) return false;
  const expected = Buffer.from(createHmac('sha256', secret).update(rawBody).digest('base64'));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
```

`src/lib/shipping/me-tokens.ts`:
```ts
import type { Sql } from '@/lib/db/client';
import { getMeTokens, saveMeTokens } from '@/lib/db/settings-sql';
import { ExternalServiceError } from '@/lib/errors';
import { MeNotConnectedError, MeUnauthenticatedError, refreshTokens, type MeConfig } from './melhor-envio';

const REFRESH_MARGIN_MS = 3 * 24 * 60 * 60 * 1000;

async function refreshAndSave(sql: Sql, cfg: MeConfig, refreshToken: string): Promise<string> {
  try {
    const fresh = await refreshTokens(cfg, refreshToken);
    await saveMeTokens(sql, fresh);
    return fresh.accessToken;
  } catch (err) {
    if (err instanceof MeUnauthenticatedError || err instanceof ExternalServiceError) throw new MeNotConnectedError();
    throw err;
  }
}

export async function getMeAccessToken(sql: Sql, cfg: MeConfig, now = new Date()): Promise<string> {
  const t = await getMeTokens(sql);
  if (!t) throw new MeNotConnectedError();
  if (t.expiresAt.getTime() - now.getTime() > REFRESH_MARGIN_MS) return t.accessToken;
  return refreshAndSave(sql, cfg, t.refreshToken);
}

/** Roda `fn` com o token da Fran; se a API disser Unauthenticated, renova uma vez e repete. */
export async function withMeToken<T>(sql: Sql, cfg: MeConfig, fn: (token: string) => Promise<T>): Promise<T> {
  const token = await getMeAccessToken(sql, cfg);
  try {
    return await fn(token);
  } catch (err) {
    if (!(err instanceof MeUnauthenticatedError)) throw err;
    const t = await getMeTokens(sql);
    if (!t) throw new MeNotConnectedError();
    return fn(await refreshAndSave(sql, cfg, t.refreshToken));
  }
}
```

Em `src/lib/config.ts`, acrescentar:
```ts
import type { MeConfig } from '@/lib/shipping/melhor-envio';

export function meConfig(): MeConfig {
  return {
    env: process.env.ME_ENV === 'production' ? 'production' : 'sandbox',
    clientId: requireEnv('ME_CLIENT_ID'),
    clientSecret: requireEnv('ME_CLIENT_SECRET'),
    contactEmail: requireEnv('ME_CONTACT_EMAIL'),
  };
}
```

- [ ] **Step 4: rodar testes**

Run: `npx vitest run src/lib/shipping && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add -A
git commit -m "feat: add Melhor Envio client with OAuth token refresh"
```

---

### Task 5: E-mails (templates + envio via Resend)

**Files:**
- Create: `src/lib/email/templates.ts`, `src/lib/email/send.ts`
- Modify: `src/lib/config.ts` (adicionar `emailConfig()`, `franEmail()`)
- Test: `src/lib/email/templates.test.ts`, `src/lib/email/send.test.ts`

**Interfaces:**
- Consumes: `formatBRL` (Task 1), `ExternalServiceError`, `safeJson`, `fakeFetch`.
- Produces:
  - `type EmailContent = { subject: string; html: string; text: string }`; `type EmailMessage = EmailContent & { to: string }`
  - `orderConfirmedEmail(d: { code; customerName; items: { title: string; priceCents: number }[]; shippingLabel: string; shippingCents: number; totalCents: number; trackUrl: string }): EmailContent`
  - `trackingEmail(d: { code; customerName; trackingCode: string; trackUrl: string }): EmailContent`
  - `saleNoticeEmail(d: { code; customerName; items: { title: string; priceCents: number }[]; totalCents: number; adminUrl: string }): EmailContent`
  - `conflictNoticeEmail(d: { code; customerName; adminUrl: string }): EmailContent`
  - `type EmailConfig = { apiKey: string | undefined; from: string; fetch?: typeof fetch }`; `sendEmail(cfg, msg: EmailMessage): Promise<void>` (sem `apiKey` só registra aviso e retorna)
  - `emailConfig(): EmailConfig`, `franEmail(): string` em `config.ts`

- [ ] **Step 1: testes que falham**

`src/lib/email/templates.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { conflictNoticeEmail, orderConfirmedEmail, saleNoticeEmail, trackingEmail } from './templates';

describe('templates', () => {
  it('confirmação traz código, itens, total e link, com HTML escapado', () => {
    const e = orderConfirmedEmail({
      code: 'DF-ABC234', customerName: 'Maria <script>',
      items: [{ title: 'Vestido "midi" & cia', priceCents: 12990 }],
      shippingLabel: 'PAC', shippingCents: 2350, totalCents: 15340,
      trackUrl: 'https://site/pedido/DF-ABC234',
    });
    expect(e.subject).toBe('Pedido DF-ABC234 confirmado');
    expect(e.html).toContain('Maria &lt;script&gt;');
    expect(e.html).toContain('Vestido &quot;midi&quot; &amp; cia');
    expect(e.html).toContain('R$\u00a0153,40');
    expect(e.html).toContain('https://site/pedido/DF-ABC234');
    expect(e.text).toContain('DF-ABC234');
  });

  it('rastreio traz o código dos Correios', () => {
    const e = trackingEmail({ code: 'DF-ABC234', customerName: 'Maria', trackingCode: 'AB123456789BR', trackUrl: 'https://site/pedido/DF-ABC234' });
    expect(e.subject).toContain('a caminho');
    expect(e.html).toContain('AB123456789BR');
  });

  it('avisos para a Fran apontam para o painel', () => {
    const s = saleNoticeEmail({ code: 'DF-1', customerName: 'Maria', items: [{ title: 'Saia', priceCents: 5000 }], totalCents: 7000, adminUrl: 'https://site/painel/pedidos/1' });
    expect(s.subject).toBe('Nova venda: DF-1 (R$\u00a070,00)');
    expect(s.html).toContain('https://site/painel/pedidos/1');
    const c = conflictNoticeEmail({ code: 'DF-2', customerName: 'Ana', adminUrl: 'https://site/painel/pedidos/2' });
    expect(c.subject).toContain('conflito');
    expect(c.text).toContain('https://site/painel/pedidos/2');
  });
});
```

`src/lib/email/send.test.ts`:
```ts
import { describe, expect, it, vi } from 'vitest';
import { fakeFetch } from '../../../tests/helpers/fake-fetch';
import { ExternalServiceError } from '@/lib/errors';
import { sendEmail } from './send';

const msg = { to: 'maria@example.com', subject: 'Oi', html: '<p>oi</p>', text: 'oi' };

describe('sendEmail', () => {
  it('envia pela API do Resend', async () => {
    const f = fakeFetch({ 'POST /emails': () => ({ body: { id: 'e1' } }) });
    await sendEmail({ apiKey: 'key', from: 'Loja <a@b.com>', fetch: f.fetch }, msg);
    expect(f.calls[0].url).toBe('https://api.resend.com/emails');
    expect(f.calls[0].headers.authorization).toBe('Bearer key');
    expect(f.calls[0].body).toEqual({ from: 'Loja <a@b.com>', to: ['maria@example.com'], subject: 'Oi', html: '<p>oi</p>', text: 'oi' });
  });

  it('sem chave não chama a API', async () => {
    const f = fakeFetch({});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await sendEmail({ apiKey: undefined, from: 'x', fetch: f.fetch }, msg);
    expect(f.calls).toHaveLength(0);
    warn.mockRestore();
  });

  it('erro da API vira ExternalServiceError', async () => {
    const f = fakeFetch({ 'POST /emails': () => ({ status: 422, body: { message: 'bad' } }) });
    await expect(sendEmail({ apiKey: 'k', from: 'x', fetch: f.fetch }, msg)).rejects.toBeInstanceOf(ExternalServiceError);
  });
});
```

- [ ] **Step 2: rodar e ver falhar**

Run: `npx vitest run src/lib/email`
Expected: FAIL — módulos não existem.

- [ ] **Step 3: implementação**

`src/lib/email/templates.ts`:
```ts
import { formatBRL } from '@/lib/money';

export type EmailContent = { subject: string; html: string; text: string };
export type EmailMessage = EmailContent & { to: string };

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ENTITIES[c]);

function layout(title: string, body: string): string {
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f7f2ea;color:#1d1d1d;font-family:Montserrat,Arial,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:32px 24px">
<h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;margin:0 0 16px">${title}</h1>
${body}
<p style="margin-top:32px;font-size:12px;color:#555">Desapegos da Fran</p>
</div></body></html>`;
}

function button(url: string, label: string): string {
  return `<p style="margin:24px 0"><a href="${esc(url)}" style="background:#1d1d1d;color:#fff;padding:12px 20px;text-decoration:none;border-radius:4px">${label}</a></p>`;
}

function itemsTable(items: { title: string; priceCents: number }[]): string {
  const rows = items
    .map((i) => `<tr><td style="padding:4px 0">${esc(i.title)}</td><td style="padding:4px 0;text-align:right">${formatBRL(i.priceCents)}</td></tr>`)
    .join('');
  return `<table style="width:100%;border-collapse:collapse">${rows}</table>`;
}

export function orderConfirmedEmail(d: {
  code: string; customerName: string; items: { title: string; priceCents: number }[];
  shippingLabel: string; shippingCents: number; totalCents: number; trackUrl: string;
}): EmailContent {
  const html = layout(
    'Pedido confirmado',
    `<p>Oi, ${esc(d.customerName)}! Recebemos o pagamento do pedido <strong>${esc(d.code)}</strong>.</p>
${itemsTable(d.items)}
<p>Frete Correios ${esc(d.shippingLabel)}: ${formatBRL(d.shippingCents)}<br><strong>Total: ${formatBRL(d.totalCents)}</strong></p>
<p>Assim que a peça for postada, você recebe o código de rastreio.</p>
${button(d.trackUrl, 'Acompanhar pedido')}`,
  );
  const text = `Pedido ${d.code} confirmado. Total ${formatBRL(d.totalCents)}. Acompanhe: ${d.trackUrl}`;
  return { subject: `Pedido ${d.code} confirmado`, html, text };
}

export function trackingEmail(d: { code: string; customerName: string; trackingCode: string; trackUrl: string }): EmailContent {
  const html = layout(
    'Seu pedido está a caminho',
    `<p>Oi, ${esc(d.customerName)}! O pedido <strong>${esc(d.code)}</strong> já tem código de rastreio dos Correios:</p>
<p style="font-size:20px;letter-spacing:1px"><strong>${esc(d.trackingCode)}</strong></p>
${button(d.trackUrl, 'Acompanhar pedido')}`,
  );
  return {
    subject: `Pedido ${d.code} a caminho`,
    html,
    text: `Pedido ${d.code}: rastreio ${d.trackingCode}. ${d.trackUrl}`,
  };
}

export function saleNoticeEmail(d: {
  code: string; customerName: string; items: { title: string; priceCents: number }[]; totalCents: number; adminUrl: string;
}): EmailContent {
  const html = layout(
    'Nova venda!',
    `<p>${esc(d.customerName)} pagou o pedido <strong>${esc(d.code)}</strong>.</p>${itemsTable(d.items)}
${button(d.adminUrl, 'Abrir no painel')}`,
  );
  return {
    subject: `Nova venda: ${d.code} (${formatBRL(d.totalCents)})`,
    html,
    text: `Nova venda ${d.code} de ${d.customerName}. ${d.adminUrl}`,
  };
}

export function conflictNoticeEmail(d: { code: string; customerName: string; adminUrl: string }): EmailContent {
  const html = layout(
    'Pedido em conflito',
    `<p>O pagamento do pedido <strong>${esc(d.code)}</strong> (${esc(d.customerName)}) caiu depois que uma das peças já tinha sido vendida para outra pessoa.</p>
<p>Abra o pedido para estornar ou combinar com a compradora.</p>
${button(d.adminUrl, 'Resolver no painel')}`,
  );
  return {
    subject: `Pedido ${d.code} em conflito`,
    html,
    text: `Pedido ${d.code} em conflito: pagamento após a peça ser vendida. Resolva em ${d.adminUrl}`,
  };
}
```

`src/lib/email/send.ts`:
```ts
import { ExternalServiceError, safeJson } from '@/lib/errors';
import type { EmailMessage } from './templates';

export type EmailConfig = { apiKey: string | undefined; from: string; fetch?: typeof fetch };

export async function sendEmail(cfg: EmailConfig, msg: EmailMessage): Promise<void> {
  if (!cfg.apiKey) {
    console.warn(`[email] RESEND_API_KEY ausente; não enviado: "${msg.subject}" → ${msg.to}`);
    return;
  }
  const res = await (cfg.fetch ?? fetch)('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: cfg.from, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
  });
  if (!res.ok) throw new ExternalServiceError('resend', res.status, safeJson(await res.text()));
}
```

Em `src/lib/config.ts`, acrescentar:
```ts
import type { EmailConfig } from '@/lib/email/send';

export function emailConfig(): EmailConfig {
  return {
    apiKey: process.env.RESEND_API_KEY,
    from: process.env.EMAIL_FROM ?? 'Desapegos da Fran <pedidos@cuponsdafran.com.br>',
  };
}

export function franEmail(): string {
  return requireEnv('FRAN_NOTIFY_EMAIL');
}
```

- [ ] **Step 4: rodar testes**

Run: `npx vitest run src/lib/email && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add -A
git commit -m "feat: add transactional email templates and Resend sender"
```

---

### Task 6: Checkout no servidor (sacola, frete, pedido + preferência) e rotas da API

**Files:**
- Create: `src/lib/cpf.ts`, `src/lib/checkout/schema.ts`, `src/lib/checkout/package.ts`, `src/lib/checkout/service.ts`, `src/lib/checkout/deps.ts`, `src/lib/db/products-sql.ts`, `src/app/api/sacola/validar/route.ts`, `src/app/api/frete/route.ts`, `src/app/api/checkout/route.ts`
- Modify: `src/lib/config.ts` (adicionar `mpConfig()`)
- Test: `src/lib/cpf.test.ts`, `src/lib/checkout/schema.test.ts`, `src/lib/checkout/service.test.ts`

**Interfaces:**
- Consumes: `placeOrder`, `cancelOrder`, `setPreferenceId`, `getSettings`, `db`, `Sql` (Task 2); `createPreference`, `PreferenceInput`, `MpConfig` (Task 3); `quote`, `QuoteArgs`, `QuoteOption`, `QuoteProduct`, `withMeToken`, `meConfig` (Task 4).
- Produces:
  - `onlyDigits(s): string`, `isValidCpf(s): boolean`
  - `checkoutSchema`, `freteSchema` (`{ productIds: uuid[1..20]; cep: 8 dígitos }`), `cartSchema` (`{ productIds: uuid[0..20] }`), `type CheckoutInput = z.output<typeof checkoutSchema>`
  - `type CartProduct = { id; slug; title; brand: Brand; category: Category; size: Size; priceCents; originalPriceCents: number | null; displayStatus: DisplayStatus; coverPath: string | null; weightG; heightCm; widthCm; lengthCm (number | null) }`
  - `getCartProducts(sql, ids: string[]): Promise<CartProduct[]>`
  - `toPublicCartItem(p: CartProduct)` → `{ id, slug, title, brand, size, priceCents, originalPriceCents, coverPath }`
  - `buildQuoteProducts(products: CartProduct[], defaults: CategoryDefaults): QuoteProduct[]`
  - `type CheckoutDeps = { sql: Sql; quote: (a: QuoteArgs) => Promise<QuoteOption[]>; createPreference: (i: PreferenceInput) => Promise<{ id: string; initPoint: string }>; siteUrl: string; reserveMinutes: number }`
  - `validateCart(sql, ids): Promise<{ available: CartProduct[]; unavailable: string[] }>`
  - `quoteForCart(deps, ids, cep): Promise<{ options: QuoteOption[]; unavailable: string[] }>`
  - `startCheckout(deps, input: CheckoutInput): Promise<{ ok: true; code: string; redirectUrl: string } | { ok: false; reason: 'unavailable'; taken: string[] } | { ok: false; reason: 'shipping_unavailable' }>`
  - `class OriginNotConfiguredError`
  - `checkoutDeps(): CheckoutDeps` (produção)
  - Rotas: `POST /api/sacola/validar` `{ productIds }` → `{ available: PublicCartItem[]; unavailable: string[] }`; `POST /api/frete` `{ productIds, cep }` → `{ options: { serviceId; label; priceCents; days }[]; unavailable }`; `POST /api/checkout` (corpo = `checkoutSchema`) → 200 `{ code, redirectUrl }` | 400 `{ error, fieldErrors }` | 409 `{ error, taken }` | 422 `{ error }` | 502 `{ error }`

- [ ] **Step 1: testes que falham**

`src/lib/cpf.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { isValidCpf, onlyDigits } from './cpf';

describe('cpf', () => {
  it('valida dígitos verificadores', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true);
    expect(isValidCpf('52998224724')).toBe(false);
    expect(isValidCpf('11111111111')).toBe(false);
    expect(isValidCpf('123')).toBe(false);
  });
  it('onlyDigits limpa máscara', () => {
    expect(onlyDigits('(11) 98765-4321')).toBe('11987654321');
  });
});
```

`src/lib/checkout/schema.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { checkoutSchema } from './schema';

const valid = {
  productIds: ['0b8a2f7e-3c1d-4e5f-9a6b-7c8d9e0f1a2b'],
  customer: { name: 'Maria Silva', email: 'maria@example.com', cpf: '529.982.247-25', phone: '(11) 98765-4321' },
  address: { cep: '01310-100', street: 'Av. Paulista', number: '1000', district: 'Bela Vista', city: 'São Paulo', state: 'sp' },
  serviceId: 1,
};

describe('checkoutSchema', () => {
  it('normaliza CPF, telefone, CEP e UF', () => {
    const r = checkoutSchema.parse(valid);
    expect(r.customer.cpf).toBe('52998224725');
    expect(r.customer.phone).toBe('11987654321');
    expect(r.address.cep).toBe('01310100');
    expect(r.address.state).toBe('SP');
    expect(r.address.complement).toBe('');
  });

  it('rejeita CPF inválido, CEP curto e serviço desconhecido', () => {
    expect(checkoutSchema.safeParse({ ...valid, customer: { ...valid.customer, cpf: '111.111.111-11' } }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, address: { ...valid.address, cep: '0131' } }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, serviceId: 3 }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, productIds: [] }).success).toBe(false);
  });
});
```

`src/lib/checkout/service.test.ts`:
```ts
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer, insertProduct } from '../../../tests/helpers/factories';
import { updateOrigin } from '@/lib/db/settings-sql';
import type { QuoteOption } from '@/lib/shipping/melhor-envio';
import { OriginNotConfiguredError, quoteForCart, startCheckout, validateCart, type CheckoutDeps } from './service';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => {
  await t.reset();
  await updateOrigin(t.sql, { name: 'Fran', cpf: '52998224725', phone: '11999999999', email: 'fran@example.com', address: { ...customer.address, cep: '01001000' } });
});

const PAC: QuoteOption = {
  serviceId: 1, service: 'pac', label: 'PAC', priceCents: 2350, days: 6,
  packages: [{ weightKg: 0.4, heightCm: 10, widthCm: 20, lengthCm: 30 }],
};

function deps(overrides: Partial<CheckoutDeps> = {}): CheckoutDeps {
  return {
    sql: t.sql,
    quote: vi.fn(async () => [PAC]),
    createPreference: vi.fn(async () => ({ id: 'pref-1', initPoint: 'https://mp/pay/pref-1' })),
    siteUrl: 'https://site',
    reserveMinutes: 30,
    ...overrides,
  };
}

const input = (productIds: string[], serviceId: 1 | 2 = 1) => ({
  productIds,
  customer: { name: customer.name, email: customer.email, cpf: customer.cpf, phone: customer.phone },
  address: customer.address,
  serviceId,
});

async function statusOf(id: string) {
  const [p] = await t.sql`select status from products where id = ${id}`;
  return p.status;
}

describe('validateCart', () => {
  it('separa disponíveis de vendidas, reservadas, ocultas e inexistentes', async () => {
    const ok = await insertProduct(t.sql);
    const sold = await insertProduct(t.sql, { status: 'sold', sold_at: new Date() });
    const hidden = await insertProduct(t.sql, { status: 'hidden' });
    const reserved = await insertProduct(t.sql, { status: 'reserved', reserved_until: new Date(Date.now() + 600_000) });
    const ghost = randomUUID();
    const r = await validateCart(t.sql, [ok.id, sold.id, hidden.id, reserved.id, ghost, ok.id]);
    expect(r.available.map((p) => p.id)).toEqual([ok.id]);
    expect(new Set(r.unavailable)).toEqual(new Set([sold.id, hidden.id, reserved.id, ghost]));
  });
});

describe('quoteForCart', () => {
  it('cota com CEP de origem e peso padrão da categoria', async () => {
    const p = await insertProduct(t.sql, { category: 'casacos', price_cents: 20000 });
    const d = deps();
    const r = await quoteForCart(d, [p.id], '20040002');
    expect(r.options).toEqual([PAC]);
    expect(d.quote).toHaveBeenCalledWith({
      fromCep: '01001000', toCep: '20040002',
      products: [{ id: p.id, weightG: 700, heightCm: 10, widthCm: 20, lengthCm: 30, valueCents: 20000 }],
    });
  });

  it('peso próprio da peça vence o padrão', async () => {
    const p = await insertProduct(t.sql, { weight_g: 900 });
    const d = deps();
    await quoteForCart(d, [p.id], '20040002');
    expect(vi.mocked(d.quote).mock.calls[0][0].products[0].weightG).toBe(900);
  });

  it('sem origem configurada lança OriginNotConfiguredError', async () => {
    await t.sql`update settings set origin = '{}'::jsonb`;
    const p = await insertProduct(t.sql);
    await expect(quoteForCart(deps(), [p.id], '20040002')).rejects.toBeInstanceOf(OriginNotConfiguredError);
  });
});

describe('startCheckout', () => {
  it('reserva, cria preferência com preço do banco e devolve link', async () => {
    const p = await insertProduct(t.sql, { price_cents: 12990, title: 'Vestido midi' });
    const d = deps();
    const r = await startCheckout(d, input([p.id]));
    expect(r).toMatchObject({ ok: true, redirectUrl: 'https://mp/pay/pref-1' });
    expect(await statusOf(p.id)).toBe('reserved');
    const pref = vi.mocked(d.createPreference).mock.calls[0][0];
    expect(pref.items).toEqual([{ id: p.id, title: 'Vestido midi', unitPriceCents: 12990 }]);
    expect(pref.shippingCents).toBe(2350);
    expect(pref.payer.cpf).toBe(customer.cpf);
    const [o] = await t.sql`select mp_preference_id, total_cents from orders`;
    expect(o).toEqual({ mp_preference_id: 'pref-1', total_cents: 12990 + 2350 });
  });

  it('peça indisponível: não cria pedido nem preferência', async () => {
    const p = await insertProduct(t.sql, { status: 'sold', sold_at: new Date() });
    const d = deps();
    expect(await startCheckout(d, input([p.id]))).toEqual({ ok: false, reason: 'unavailable', taken: [p.id] });
    expect(d.createPreference).not.toHaveBeenCalled();
    expect(await t.sql`select 1 from orders`).toHaveLength(0);
  });

  it('serviço escolhido sumiu da cotação: shipping_unavailable sem reservar', async () => {
    const p = await insertProduct(t.sql);
    const r = await startCheckout(deps({ quote: vi.fn(async () => [PAC]) }), input([p.id], 2));
    expect(r).toEqual({ ok: false, reason: 'shipping_unavailable' });
    expect(await statusOf(p.id)).toBe('available');
  });

  it('Melhor Envio fora do ar: erro sobe e nada fica reservado', async () => {
    const p = await insertProduct(t.sql);
    await expect(startCheckout(deps({ quote: vi.fn(async () => { throw new Error('down'); }) }), input([p.id]))).rejects.toThrow('down');
    expect(await statusOf(p.id)).toBe('available');
  });

  it('falha ao criar preferência solta a reserva e cancela o pedido', async () => {
    const p = await insertProduct(t.sql);
    const d = deps({ createPreference: vi.fn(async () => { throw new Error('mp down'); }) });
    await expect(startCheckout(d, input([p.id]))).rejects.toThrow('mp down');
    expect(await statusOf(p.id)).toBe('available');
    const [o] = await t.sql`select status from orders`;
    expect(o.status).toBe('cancelled');
  });
});
```

- [ ] **Step 2: rodar e ver falhar**

Run: `npx vitest run src/lib/cpf.test.ts src/lib/checkout`
Expected: FAIL — módulos não existem.

- [ ] **Step 3: implementação**

`src/lib/cpf.ts`:
```ts
export function onlyDigits(s: string): string {
  return s.replace(/\D/g, '');
}

export function isValidCpf(input: string): boolean {
  const cpf = onlyDigits(input);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const digit = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10]);
}
```

`src/lib/checkout/schema.ts`:
```ts
import { z } from 'zod';
import { isValidCpf, onlyDigits } from '@/lib/cpf';

const cep = z.string().transform(onlyDigits).refine((v) => v.length === 8, 'CEP inválido');

export const cartSchema = z.object({ productIds: z.array(z.uuid()).max(20) });

export const freteSchema = z.object({ productIds: z.array(z.uuid()).min(1).max(20), cep });

export const checkoutSchema = z.object({
  productIds: z.array(z.uuid()).min(1).max(20),
  customer: z.object({
    name: z.string().trim().min(3, 'Informe seu nome completo').max(120),
    email: z.email('E-mail inválido').max(200),
    cpf: z.string().transform(onlyDigits).refine(isValidCpf, 'CPF inválido'),
    phone: z.string().transform(onlyDigits).refine((v) => v.length === 10 || v.length === 11, 'Telefone inválido'),
  }),
  address: z.object({
    cep,
    street: z.string().trim().min(2, 'Informe a rua').max(200),
    number: z.string().trim().min(1, 'Informe o número').max(20),
    complement: z.string().trim().max(100).default(''),
    district: z.string().trim().min(2, 'Informe o bairro').max(100),
    city: z.string().trim().min(2, 'Informe a cidade').max(100),
    state: z.string().trim().toUpperCase().length(2, 'UF inválida'),
  }),
  serviceId: z.union([z.literal(1), z.literal(2)]),
});

export type CheckoutInput = z.output<typeof checkoutSchema>;
```

`src/lib/db/products-sql.ts`:
```ts
import type { Sql } from './client';
import type { Brand, Category, Size } from '@/lib/catalog';
import type { DisplayStatus } from '@/lib/types';

export type CartProduct = {
  id: string;
  slug: string;
  title: string;
  brand: Brand;
  category: Category;
  size: Size;
  priceCents: number;
  originalPriceCents: number | null;
  displayStatus: DisplayStatus;
  coverPath: string | null;
  weightG: number | null;
  heightCm: number | null;
  widthCm: number | null;
  lengthCm: number | null;
};

export async function getCartProducts(sql: Sql, ids: string[]): Promise<CartProduct[]> {
  if (ids.length === 0) return [];
  const rows = await sql`
    select id, slug, title, brand, category, size, price_cents, original_price_cents, display_status,
           cover_path, weight_g, height_cm, width_cm, length_cm
    from storefront_products where id = any(${ids}::uuid[])`;
  return rows.map((r) => ({
    id: r.id, slug: r.slug, title: r.title, brand: r.brand, category: r.category, size: r.size,
    priceCents: r.price_cents, originalPriceCents: r.original_price_cents, displayStatus: r.display_status,
    coverPath: r.cover_path, weightG: r.weight_g, heightCm: r.height_cm, widthCm: r.width_cm, lengthCm: r.length_cm,
  }));
}

export function toPublicCartItem(p: CartProduct) {
  return {
    id: p.id, slug: p.slug, title: p.title, brand: p.brand, size: p.size,
    priceCents: p.priceCents, originalPriceCents: p.originalPriceCents, coverPath: p.coverPath,
  };
}
```

`src/lib/checkout/package.ts`:
```ts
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
```

`src/lib/checkout/service.ts`:
```ts
import type { Sql } from '@/lib/db/client';
import { cancelOrder, placeOrder, setPreferenceId } from '@/lib/db/orders-sql';
import { getCartProducts, type CartProduct } from '@/lib/db/products-sql';
import { getSettings } from '@/lib/db/settings-sql';
import type { PreferenceInput } from '@/lib/payments/mercado-pago';
import type { QuoteArgs, QuoteOption } from '@/lib/shipping/melhor-envio';
import { buildQuoteProducts } from './package';
import type { CheckoutInput } from './schema';

export class OriginNotConfiguredError extends Error {
  constructor() {
    super('Endereço de origem dos envios não configurado (Painel → Configurações).');
  }
}

export type CheckoutDeps = {
  sql: Sql;
  quote: (args: QuoteArgs) => Promise<QuoteOption[]>;
  createPreference: (input: PreferenceInput) => Promise<{ id: string; initPoint: string }>;
  siteUrl: string;
  reserveMinutes: number;
};

export async function validateCart(sql: Sql, ids: string[]) {
  const unique = [...new Set(ids)];
  const rows = await getCartProducts(sql, unique);
  const available = rows.filter((r) => r.displayStatus === 'available');
  const availableIds = new Set(available.map((r) => r.id));
  return { available, unavailable: unique.filter((id) => !availableIds.has(id)) };
}

async function quoteProducts(deps: CheckoutDeps, products: CartProduct[], toCep: string): Promise<QuoteOption[]> {
  const settings = await getSettings(deps.sql);
  if (!settings.origin) throw new OriginNotConfiguredError();
  return deps.quote({
    fromCep: settings.origin.address.cep,
    toCep,
    products: buildQuoteProducts(products, settings.categoryDefaults),
  });
}

export async function quoteForCart(deps: CheckoutDeps, ids: string[], cep: string) {
  const { available, unavailable } = await validateCart(deps.sql, ids);
  if (available.length === 0) return { options: [], unavailable };
  return { options: await quoteProducts(deps, available, cep), unavailable };
}

export async function startCheckout(
  deps: CheckoutDeps,
  input: CheckoutInput,
): Promise<
  | { ok: true; code: string; redirectUrl: string }
  | { ok: false; reason: 'unavailable'; taken: string[] }
  | { ok: false; reason: 'shipping_unavailable' }
> {
  const { available, unavailable } = await validateCart(deps.sql, input.productIds);
  if (unavailable.length > 0) return { ok: false, reason: 'unavailable', taken: unavailable };

  const options = await quoteProducts(deps, available, input.address.cep);
  const chosen = options.find((o) => o.serviceId === input.serviceId);
  if (!chosen) return { ok: false, reason: 'shipping_unavailable' };

  const placed = await placeOrder(deps.sql, {
    productIds: available.map((p) => p.id),
    customer: { ...input.customer, address: input.address },
    shipping: { service: chosen.service, serviceId: chosen.serviceId, cents: chosen.priceCents, days: chosen.days, packages: chosen.packages },
    reserveMinutes: deps.reserveMinutes,
  });
  if (!placed.ok) return { ok: false, reason: 'unavailable', taken: placed.taken };

  try {
    const pref = await deps.createPreference({
      orderId: placed.orderId,
      code: placed.code,
      items: available.map((p) => ({ id: p.id, title: p.title, unitPriceCents: p.priceCents })),
      shippingCents: chosen.priceCents,
      shippingLabel: chosen.label,
      payer: { name: input.customer.name, email: input.customer.email, cpf: input.customer.cpf },
      expiresAt: placed.expiresAt,
      siteUrl: deps.siteUrl,
    });
    await setPreferenceId(deps.sql, placed.orderId, pref.id);
    return { ok: true, code: placed.code, redirectUrl: pref.initPoint };
  } catch (err) {
    await cancelOrder(deps.sql, placed.orderId);
    throw err;
  }
}
```

Em `src/lib/config.ts`, acrescentar:
```ts
import type { MpConfig } from '@/lib/payments/mercado-pago';

export function mpConfig(): MpConfig {
  return { accessToken: requireEnv('MP_ACCESS_TOKEN') };
}
```

`src/lib/checkout/deps.ts`:
```ts
import { RESERVE_MINUTES, meConfig, mpConfig, siteUrl } from '@/lib/config';
import { db } from '@/lib/db/client';
import { createPreference } from '@/lib/payments/mercado-pago';
import { quote } from '@/lib/shipping/melhor-envio';
import { withMeToken } from '@/lib/shipping/me-tokens';
import type { CheckoutDeps } from './service';

export function checkoutDeps(): CheckoutDeps {
  const sql = db();
  const me = meConfig();
  const mp = mpConfig();
  return {
    sql,
    quote: (args) => withMeToken(sql, me, (token) => quote(me, token, args)),
    createPreference: (input) => createPreference(mp, input),
    siteUrl: siteUrl(),
    reserveMinutes: RESERVE_MINUTES,
  };
}
```

`src/app/api/sacola/validar/route.ts`:
```ts
import { cartSchema } from '@/lib/checkout/schema';
import { validateCart } from '@/lib/checkout/service';
import { db } from '@/lib/db/client';
import { toPublicCartItem } from '@/lib/db/products-sql';

export async function POST(req: Request) {
  const parsed = cartSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Sacola inválida.' }, { status: 400 });
  const { available, unavailable } = await validateCart(db(), parsed.data.productIds);
  return Response.json({ available: available.map(toPublicCartItem), unavailable });
}
```

`src/app/api/frete/route.ts`:
```ts
import { checkoutDeps } from '@/lib/checkout/deps';
import { freteSchema } from '@/lib/checkout/schema';
import { quoteForCart } from '@/lib/checkout/service';

export async function POST(req: Request) {
  const parsed = freteSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'CEP inválido.' }, { status: 400 });
  try {
    const { options, unavailable } = await quoteForCart(checkoutDeps(), parsed.data.productIds, parsed.data.cep);
    return Response.json({
      options: options.map(({ serviceId, label, priceCents, days }) => ({ serviceId, label, priceCents, days })),
      unavailable,
    });
  } catch (err) {
    console.error('[frete]', err);
    return Response.json({ error: 'Não foi possível calcular o frete agora. Tente de novo em instantes.' }, { status: 502 });
  }
}
```

`src/app/api/checkout/route.ts`:
```ts
import { z } from 'zod';
import { checkoutDeps } from '@/lib/checkout/deps';
import { checkoutSchema } from '@/lib/checkout/schema';
import { startCheckout } from '@/lib/checkout/service';

export async function POST(req: Request) {
  const parsed = checkoutSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: 'Confira os dados destacados.', fieldErrors: z.flattenError(parsed.error).fieldErrors },
      { status: 400 },
    );
  }
  try {
    const r = await startCheckout(checkoutDeps(), parsed.data);
    if (r.ok) return Response.json({ code: r.code, redirectUrl: r.redirectUrl });
    if (r.reason === 'unavailable') {
      return Response.json({ error: 'Alguma peça acabou de sair. Atualizamos sua sacola.', taken: r.taken }, { status: 409 });
    }
    return Response.json({ error: 'Esse tipo de frete ficou indisponível. Escolha outro.' }, { status: 422 });
  } catch (err) {
    console.error('[checkout]', err);
    return Response.json({ error: 'Não conseguimos iniciar o pagamento. Tente de novo em instantes.' }, { status: 502 });
  }
}
```

- [ ] **Step 4: rodar testes**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS (suíte inteira).

- [ ] **Step 5: commit**

```bash
git add -A
git commit -m "feat: add server-side checkout with reservation and Mercado Pago preference"
```

---

### Task 7: Webhook de pagamento e leitura de pedido

**Files:**
- Create: `src/lib/db/orders-read.ts`, `src/lib/payments/webhook.ts`, `src/app/api/webhooks/mercado-pago/route.ts`
- Test: `src/lib/db/orders-read.test.ts`, `src/lib/payments/webhook.test.ts`

**Interfaces:**
- Consumes: `applyPayment`, `placeOrder` (Task 2); `getPayment`, `verifyMpSignature` (Task 3); templates, `sendEmail`, `emailConfig`, `franEmail` (Task 5); `mpConfig` (Task 6).
- Produces:
  - `type OrderSummary = { id; code; status: OrderStatus; customerName; customerEmail; items: { title: string; priceCents: number }[]; shippingService: ShippingService; shippingCents; subtotalCents; totalCents; trackingCode: string | null }`
  - `getOrderSummary(sql, orderId): Promise<OrderSummary | null>`
  - `type PublicOrder = { code; status: OrderStatus; createdAt: Date; items: { title: string; priceCents: number; coverPath: string | null }[]; shippingLabel: 'PAC' | 'SEDEX'; shippingCents; subtotalCents; totalCents; trackingCode: string | null }` — `status` já vem `expired` se `pending_payment` vencido; nunca inclui CPF/endereço
  - `ORDER_CODE_RE = /^DF-[2-9A-HJ-NP-Z]{6}$/`; `getPublicOrderByCode(sql, code): Promise<PublicOrder | null>`
  - `type PaymentWebhookDeps = { sql: Sql; getPayment: (id: string) => Promise<{ id: string; status: string; externalReference: string | null }>; sendEmail: (m: EmailMessage) => Promise<void>; siteUrl: string; franEmail: string }`
  - `handlePaymentNotification(deps, paymentId): Promise<{ orderStatus: OrderStatus | null; changed: boolean }>`
  - Rota `POST /api/webhooks/mercado-pago`: 401 assinatura inválida; 200 ignorado se `type !== 'payment'`; 200 ok; 500 em erro (MP reenvia).

- [ ] **Step 1: testes que falham**

`src/lib/db/orders-read.test.ts`:
```ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer, insertProduct, shipping } from '../../../tests/helpers/factories';
import { placeOrder } from './orders-sql';
import { getOrderSummary, getPublicOrderByCode } from './orders-read';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

async function newOrder() {
  const p = await insertProduct(t.sql, { title: 'Saia plissada', price_cents: 8000 });
  await t.sql`insert into product_photos (product_id, storage_path, position) values (${p.id}, 'products/x/a.webp', 0)`;
  const r = await placeOrder(t.sql, { productIds: [p.id], customer, shipping, reserveMinutes: 30 });
  if (!r.ok) throw new Error('setup');
  return r;
}

describe('orders-read', () => {
  it('resumo traz itens e dados de contato', async () => {
    const r = await newOrder();
    const s = await getOrderSummary(t.sql, r.orderId);
    expect(s).toMatchObject({
      code: r.code, status: 'pending_payment', customerEmail: customer.email,
      items: [{ title: 'Saia plissada', priceCents: 8000 }], shippingService: 'pac', totalCents: 8000 + shipping.cents,
    });
  });

  it('pedido público não expõe CPF nem endereço e mostra expirado quando venceu', async () => {
    const r = await newOrder();
    const pub = await getPublicOrderByCode(t.sql, r.code);
    expect(pub).toMatchObject({ code: r.code, status: 'pending_payment', shippingLabel: 'PAC' });
    expect(pub!.items[0]).toEqual({ title: 'Saia plissada', priceCents: 8000, coverPath: 'products/x/a.webp' });
    expect(JSON.stringify(pub)).not.toContain(customer.cpf);
    expect(JSON.stringify(pub)).not.toContain('Paulista');

    await t.sql`update orders set expires_at = now() - interval '1 minute'`;
    expect((await getPublicOrderByCode(t.sql, r.code))!.status).toBe('expired');
  });

  it('código malformado ou inexistente retorna null', async () => {
    expect(await getPublicOrderByCode(t.sql, "DF-'; drop")).toBeNull();
    expect(await getPublicOrderByCode(t.sql, 'DF-ZZZZZZ')).toBeNull();
  });
});
```

`src/lib/payments/webhook.test.ts`:
```ts
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer, insertProduct, shipping } from '../../../tests/helpers/factories';
import { applyPayment, placeOrder } from '@/lib/db/orders-sql';
import { handlePaymentNotification, type PaymentWebhookDeps } from './webhook';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

async function order(productIds?: string[]) {
  const ids = productIds ?? [(await insertProduct(t.sql)).id];
  const r = await placeOrder(t.sql, { productIds: ids, customer, shipping, reserveMinutes: 30 });
  if (!r.ok) throw new Error('setup');
  return r;
}

function deps(payment: { status: string; externalReference: string | null }): PaymentWebhookDeps {
  return {
    sql: t.sql,
    getPayment: vi.fn(async (id: string) => ({ id, ...payment })),
    sendEmail: vi.fn(async () => {}),
    siteUrl: 'https://site',
    franEmail: 'fran@example.com',
  };
}

describe('handlePaymentNotification', () => {
  it('aprovado: pedido pago + e-mail para compradora e para a Fran, uma vez só', async () => {
    const o = await order();
    const d = deps({ status: 'approved', externalReference: o.orderId });
    expect(await handlePaymentNotification(d, 'pay-1')).toEqual({ orderStatus: 'paid', changed: true });
    expect(d.sendEmail).toHaveBeenCalledTimes(2);
    const to = vi.mocked(d.sendEmail).mock.calls.map((c) => c[0].to).sort();
    expect(to).toEqual(['fran@example.com', customer.email]);

    expect(await handlePaymentNotification(d, 'pay-1')).toEqual({ orderStatus: 'paid', changed: false });
    expect(d.sendEmail).toHaveBeenCalledTimes(2);
  });

  it('pendente e depois aprovado (fora de ordem ou repetido) não duplica nada', async () => {
    const o = await order();
    const pending = deps({ status: 'pending', externalReference: o.orderId });
    expect(await handlePaymentNotification(pending, 'pay-1')).toEqual({ orderStatus: 'pending_payment', changed: false });
    expect(pending.sendEmail).not.toHaveBeenCalled();
    const approved = deps({ status: 'approved', externalReference: o.orderId });
    await handlePaymentNotification(approved, 'pay-1');
    await handlePaymentNotification(approved, 'pay-1');
    expect(approved.sendEmail).toHaveBeenCalledTimes(2);
  });

  it('conflito avisa só a Fran', async () => {
    const p = await insertProduct(t.sql);
    const first = await order([p.id]);
    await t.sql`update products set reserved_until = now() - interval '1 minute'`;
    const second = await order([p.id]);
    await applyPayment(t.sql, second.orderId, 'pay-2', 'approved');
    const d = deps({ status: 'approved', externalReference: first.orderId });
    expect(await handlePaymentNotification(d, 'pay-1')).toEqual({ orderStatus: 'conflict', changed: true });
    expect(vi.mocked(d.sendEmail).mock.calls.map((c) => c[0].to)).toEqual(['fran@example.com']);
  });

  it('pagamento sem external_reference válido é ignorado', async () => {
    expect(await handlePaymentNotification(deps({ status: 'approved', externalReference: null }), 'x')).toEqual({ orderStatus: null, changed: false });
    expect(await handlePaymentNotification(deps({ status: 'approved', externalReference: 'nao-e-uuid' }), 'x')).toEqual({ orderStatus: null, changed: false });
  });

  it('falha de e-mail não derruba o webhook', async () => {
    const o = await order();
    const d = deps({ status: 'approved', externalReference: o.orderId });
    d.sendEmail = vi.fn(async () => { throw new Error('resend down'); });
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await handlePaymentNotification(d, 'pay-1')).toEqual({ orderStatus: 'paid', changed: true });
    err.mockRestore();
  });
});
```

- [ ] **Step 2: rodar e ver falhar**

Run: `npx vitest run src/lib/db/orders-read.test.ts src/lib/payments/webhook.test.ts`
Expected: FAIL — módulos não existem.

- [ ] **Step 3: implementação**

`src/lib/db/orders-read.ts`:
```ts
import type { Sql } from './client';
import type { OrderStatus, ShippingService } from '@/lib/types';

export type OrderSummary = {
  id: string;
  code: string;
  status: OrderStatus;
  customerName: string;
  customerEmail: string;
  items: { title: string; priceCents: number }[];
  shippingService: ShippingService;
  shippingCents: number;
  subtotalCents: number;
  totalCents: number;
  trackingCode: string | null;
};

export async function getOrderSummary(sql: Sql, orderId: string): Promise<OrderSummary | null> {
  const [o] = await sql`
    select id, code, status, customer_name, customer_email, shipping_service, shipping_cents,
           subtotal_cents, total_cents, tracking_code
    from orders where id = ${orderId}`;
  if (!o) return null;
  const items = await sql`select title, price_cents from order_items where order_id = ${orderId} order by title`;
  return {
    id: o.id, code: o.code, status: o.status, customerName: o.customer_name, customerEmail: o.customer_email,
    items: items.map((i) => ({ title: i.title, priceCents: i.price_cents })),
    shippingService: o.shipping_service, shippingCents: o.shipping_cents,
    subtotalCents: o.subtotal_cents, totalCents: o.total_cents, trackingCode: o.tracking_code,
  };
}

export const ORDER_CODE_RE = /^DF-[2-9A-HJ-NP-Z]{6}$/;

export type PublicOrder = {
  code: string;
  status: OrderStatus;
  createdAt: Date;
  items: { title: string; priceCents: number; coverPath: string | null }[];
  shippingLabel: 'PAC' | 'SEDEX';
  shippingCents: number;
  subtotalCents: number;
  totalCents: number;
  trackingCode: string | null;
};

export async function getPublicOrderByCode(sql: Sql, code: string): Promise<PublicOrder | null> {
  if (!ORDER_CODE_RE.test(code)) return null;
  const [o] = await sql`
    select id, code, created_at, shipping_service, shipping_cents, subtotal_cents, total_cents, tracking_code,
           case when status = 'pending_payment' and expires_at < now() then 'expired' else status::text end as status
    from orders where code = ${code}`;
  if (!o) return null;
  const items = await sql`
    select oi.title, oi.price_cents,
           (select ph.storage_path from product_photos ph where ph.product_id = oi.product_id order by ph.position limit 1) as cover_path
    from order_items oi where oi.order_id = ${o.id} order by oi.title`;
  return {
    code: o.code,
    status: o.status,
    createdAt: o.created_at,
    items: items.map((i) => ({ title: i.title, priceCents: i.price_cents, coverPath: i.cover_path })),
    shippingLabel: o.shipping_service === 'sedex' ? 'SEDEX' : 'PAC',
    shippingCents: o.shipping_cents,
    subtotalCents: o.subtotal_cents,
    totalCents: o.total_cents,
    trackingCode: o.tracking_code,
  };
}
```

`src/lib/payments/webhook.ts`:
```ts
import type { Sql } from '@/lib/db/client';
import { getOrderSummary } from '@/lib/db/orders-read';
import { applyPayment } from '@/lib/db/orders-sql';
import {
  conflictNoticeEmail, orderConfirmedEmail, saleNoticeEmail, type EmailMessage,
} from '@/lib/email/templates';
import type { OrderStatus } from '@/lib/types';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type PaymentWebhookDeps = {
  sql: Sql;
  getPayment: (id: string) => Promise<{ id: string; status: string; externalReference: string | null }>;
  sendEmail: (m: EmailMessage) => Promise<void>;
  siteUrl: string;
  franEmail: string;
};

export async function handlePaymentNotification(
  deps: PaymentWebhookDeps,
  paymentId: string,
): Promise<{ orderStatus: OrderStatus | null; changed: boolean }> {
  const payment = await deps.getPayment(paymentId);
  const orderId = payment.externalReference;
  if (!orderId || !UUID_RE.test(orderId)) return { orderStatus: null, changed: false };

  const result = await applyPayment(deps.sql, orderId, payment.id, payment.status);
  if (!result.changed) return { orderStatus: result.status, changed: false };

  const order = await getOrderSummary(deps.sql, orderId);
  if (!order) return { orderStatus: result.status, changed: true };

  const trackUrl = `${deps.siteUrl}/pedido/${order.code}`;
  const adminUrl = `${deps.siteUrl}/painel/pedidos/${order.id}`;
  const messages: EmailMessage[] = [];
  if (result.status === 'paid') {
    messages.push({
      to: order.customerEmail,
      ...orderConfirmedEmail({
        code: order.code, customerName: order.customerName, items: order.items,
        shippingLabel: order.shippingService === 'sedex' ? 'SEDEX' : 'PAC',
        shippingCents: order.shippingCents, totalCents: order.totalCents, trackUrl,
      }),
    });
    messages.push({
      to: deps.franEmail,
      ...saleNoticeEmail({ code: order.code, customerName: order.customerName, items: order.items, totalCents: order.totalCents, adminUrl }),
    });
  } else if (result.status === 'conflict') {
    messages.push({ to: deps.franEmail, ...conflictNoticeEmail({ code: order.code, customerName: order.customerName, adminUrl }) });
  }

  await Promise.all(
    messages.map((m) => deps.sendEmail(m).catch((err) => console.error('[email]', m.subject, err))),
  );
  return { orderStatus: result.status, changed: true };
}
```

`src/app/api/webhooks/mercado-pago/route.ts`:
```ts
import { emailConfig, franEmail, mpConfig, requireEnv, siteUrl } from '@/lib/config';
import { db } from '@/lib/db/client';
import { sendEmail } from '@/lib/email/send';
import { getPayment, verifyMpSignature } from '@/lib/payments/mercado-pago';
import { handlePaymentNotification } from '@/lib/payments/webhook';

export async function POST(req: Request) {
  const url = new URL(req.url);
  const body = (await req.json().catch(() => ({}))) as { type?: string; data?: { id?: string | number } };
  const type = url.searchParams.get('type') ?? body.type;
  const queryId = url.searchParams.get('data.id');
  const dataId = queryId ?? (body.data?.id != null ? String(body.data.id) : null);
  if (type !== 'payment' || !dataId) return Response.json({ ignored: true });

  const valid = verifyMpSignature({
    secret: requireEnv('MP_WEBHOOK_SECRET'),
    xSignature: req.headers.get('x-signature'),
    xRequestId: req.headers.get('x-request-id'),
    dataId,
  });
  if (!valid) return Response.json({ error: 'assinatura inválida' }, { status: 401 });

  try {
    const mp = mpConfig();
    const email = emailConfig();
    const result = await handlePaymentNotification(
      {
        sql: db(),
        getPayment: (id) => getPayment(mp, id),
        sendEmail: (m) => sendEmail(email, m),
        siteUrl: siteUrl(),
        franEmail: franEmail(),
      },
      dataId,
    );
    return Response.json(result);
  } catch (err) {
    console.error('[webhook mp]', err);
    return Response.json({ error: 'falha ao processar' }, { status: 500 });
  }
}
```

- [ ] **Step 4: rodar testes**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: commit**

```bash
git add -A
git commit -m "feat: process Mercado Pago payment webhooks idempotently"
```

---

### Task 8: Login do painel (Supabase Auth) e proteção de rotas

**Files:**
- Create: `src/lib/supabase/server.ts`, `src/lib/supabase/browser.ts`, `src/lib/supabase/admin.ts`, `src/lib/auth/admin.ts`, `src/proxy.ts`, `src/app/painel/login/page.tsx`, `src/app/painel/login/actions.ts`, `src/app/painel/(protegido)/layout.tsx`, `src/app/painel/(protegido)/page.tsx`, `scripts/create-admin.mjs`
- Test: `src/lib/auth/admin.test.ts`

**Interfaces:**
- Consumes: `adminEmails`, `requireEnv` (Task 2).
- Produces:
  - `createSupabaseServerClient(): Promise<SupabaseClient>`; `createSupabaseBrowserClient(): SupabaseClient`; `createSupabaseAdminClient(): SupabaseClient` (chave secreta, só servidor)
  - `isAdminEmail(email: string | null | undefined, allowed: string[]): boolean`
  - `requireAdmin(): Promise<{ email: string }>` — redireciona para `/painel/login` se não for admin. **Toda Server Action e Route Handler do painel começa com `await requireAdmin()`.**
  - Layout protegido com navegação: Pedidos (`/painel/pedidos`), Peças (`/painel/pecas`), Configurações (`/painel/configuracoes`), Sair.

- [ ] **Step 1: instalar**

```bash
npm i @supabase/supabase-js @supabase/ssr
```

- [ ] **Step 2: teste que falha**

`src/lib/auth/admin.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { isAdminEmail } from './admin';

describe('isAdminEmail', () => {
  const allowed = ['fran@example.com', 'arthur@example.com'];
  it('aceita e-mail da lista ignorando caixa e espaços', () => {
    expect(isAdminEmail(' Fran@Example.com ', allowed)).toBe(true);
  });
  it('recusa fora da lista, vazio ou lista vazia', () => {
    expect(isAdminEmail('outra@example.com', allowed)).toBe(false);
    expect(isAdminEmail(undefined, allowed)).toBe(false);
    expect(isAdminEmail('fran@example.com', [])).toBe(false);
  });
});
```

Run: `npx vitest run src/lib/auth` → FAIL (módulo não existe).

- [ ] **Step 3: implementação**

`src/lib/supabase/server.ts`:
```ts
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Chamado de Server Component: o proxy já renova a sessão.
          }
        },
      },
    },
  );
}
```

`src/lib/supabase/browser.ts`:
```ts
import { createBrowserClient } from '@supabase/ssr';

export function createSupabaseBrowserClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
```

`src/lib/supabase/admin.ts`:
```ts
import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { requireEnv } from '@/lib/config';

export function createSupabaseAdminClient() {
  return createClient(requireEnv('NEXT_PUBLIC_SUPABASE_URL'), requireEnv('SUPABASE_SECRET_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
```
(Se `server-only` não estiver instalado: `npm i server-only`.)

`src/lib/auth/admin.ts`:
```ts
import { redirect } from 'next/navigation';
import { adminEmails } from '@/lib/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export function isAdminEmail(email: string | null | undefined, allowed: string[]): boolean {
  if (!email) return false;
  return allowed.includes(email.trim().toLowerCase());
}

export async function requireAdmin(): Promise<{ email: string }> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email as string | undefined;
  if (!isAdminEmail(email, adminEmails())) redirect('/painel/login');
  return { email: email! };
}
```

`src/proxy.ts`:
```ts
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims && request.nextUrl.pathname !== '/painel/login') {
    const url = request.nextUrl.clone();
    url.pathname = '/painel/login';
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = { matcher: ['/painel/:path*'] };
```

`src/app/painel/login/actions.ts`:
```ts
'use server';

import { redirect } from 'next/navigation';
import { isAdminEmail } from '@/lib/auth/admin';
import { adminEmails } from '@/lib/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function signIn(_prev: { error?: string } | undefined, formData: FormData) {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  if (!isAdminEmail(email, adminEmails())) return { error: 'E-mail ou senha incorretos.' };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: 'E-mail ou senha incorretos.' };
  redirect('/painel/pedidos');
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect('/painel/login');
}
```

`src/app/painel/login/page.tsx`: Client Component com `useActionState(signIn, undefined)`; campos `email` (type email, autocomplete username) e `password` (autocomplete current-password), botão "Entrar", mensagem `state.error` com `role="alert"`. Visual simples; o acabamento vem na Task 9.

`src/app/painel/(protegido)/layout.tsx`:
```tsx
import Link from 'next/link';
import { requireAdmin } from '@/lib/auth/admin';
import { signOut } from '../login/actions';

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div>
      <nav aria-label="Painel">
        <Link href="/painel/pedidos">Pedidos</Link>
        <Link href="/painel/pecas">Peças</Link>
        <Link href="/painel/configuracoes">Configurações</Link>
        <form action={signOut}><button type="submit">Sair</button></form>
      </nav>
      <main>{children}</main>
    </div>
  );
}
```

`src/app/painel/(protegido)/page.tsx`:
```tsx
import { redirect } from 'next/navigation';

export default function PainelHome() {
  redirect('/painel/pedidos');
}
```

`scripts/create-admin.mjs`:
```js
import { createClient } from '@supabase/supabase-js';
import { existsSync } from 'node:fs';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const [email, password] = process.argv.slice(2);
if (!email || !password) {
  console.error('uso: node scripts/create-admin.mjs <email> <senha>');
  process.exit(1);
}
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});
const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
if (error) {
  console.error(error.message);
  process.exit(1);
}
console.log('usuária criada:', data.user.id, '— lembre de incluir o e-mail em ADMIN_EMAILS');
```

- [ ] **Step 4: verificar**

Run: `npx vitest run src/lib/auth && npx tsc --noEmit && npx next build`
Expected: PASS e build ok (a build não precisa de Supabase configurado; se reclamar de env em tempo de build, garantir que nada lê env no escopo de módulo).

Se `.env.local` já tiver credenciais do Supabase: criar uma admin de teste com `node scripts/create-admin.mjs`, rodar `npm run dev`, abrir `/painel` → redireciona para login; login certo → `/painel/pedidos` (404 por enquanto é esperado); e-mail fora de `ADMIN_EMAILS` → erro. Sem credenciais: registrar no relatório que a verificação no navegador fica para a Task 15.

- [ ] **Step 5: commit**

```bash
git add -A
git commit -m "feat: add Supabase auth for admin panel with email allowlist"
```

---

### Task 9: Fundação visual, banco local de desenvolvimento e componentes base

**Use a skill `impeccable`** para as decisões visuais desta tarefa. Referência de identidade: https://cuponsdafran.com.br (Astro). Fontes: Montserrat (texto, 300–600) e Instrument Serif (títulos, normal e itálico). Extrair os tokens do tema base (`:root`) do CSS publicado — o site tem temas por loja; usar só o tema padrão creme/neutro, não os temas de marca.

**Files:**
- Create: `scripts/dev-db.mjs`, `public/dev-fotos/*` (gerados), `src/lib/photos.ts`, `src/components/loja/Header.tsx`, `src/components/loja/Footer.tsx`, `src/components/loja/ProductCard.tsx`, `src/components/loja/Price.tsx`, `src/components/loja/StatusBadge.tsx`, `src/components/ui/Button.tsx`, `src/app/(loja)/layout.tsx`
- Modify: `src/app/layout.tsx` (fontes via `next/font/google`), `src/app/globals.css` (tokens em `@theme`), `.env.example`
- Test: `src/lib/photos.test.ts`

**Interfaces:**
- Consumes: catálogo, `formatBRL`.
- Produces:
  - `photoUrl(path: string, variant?: 'full' | 'thumb'): string` — base em `NEXT_PUBLIC_PHOTOS_BASE_URL`; `thumb` troca `.webp` por `_thumb.webp`
  - `<ProductCard item={{ slug; title; brand: Brand; size: Size; priceCents; originalPriceCents: number | null; displayStatus: DisplayStatus; coverPath: string | null }} />`
  - `<Price cents originalCents? />`, `<StatusBadge status: DisplayStatus />` ("Vendida", "Reservada"; nada para disponível)
  - `<Button variant="primary" | "secondary" ...>`
  - Layout da loja em `src/app/(loja)/layout.tsx` com Header (nome "Desapegos da Fran", link Sacola com contador que lê `localStorage` — o contador real entra na Task 11, aqui um placeholder visual zerado) e Footer (link Instagram de desapegos e cuponsdafran.com.br)
  - `npm run db:dev` sobe Postgres local em `127.0.0.1:54329` (PGlite persistido em `.devdb/`), aplica migrations na primeira vez e insere ~12 peças de exemplo com fotos em `public/dev-fotos/`

- [ ] **Step 1: teste de `photoUrl`**

`src/lib/photos.test.ts`:
```ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { photoUrl } from './photos';

afterEach(() => vi.unstubAllEnvs());

describe('photoUrl', () => {
  it('monta URL completa e da miniatura', () => {
    vi.stubEnv('NEXT_PUBLIC_PHOTOS_BASE_URL', 'https://x.supabase.co/storage/v1/object/public/fotos/');
    expect(photoUrl('products/1/a.webp')).toBe('https://x.supabase.co/storage/v1/object/public/fotos/products/1/a.webp');
    expect(photoUrl('products/1/a.webp', 'thumb')).toBe('https://x.supabase.co/storage/v1/object/public/fotos/products/1/a_thumb.webp');
  });
});
```

`src/lib/photos.ts`:
```ts
export function photoUrl(path: string, variant: 'full' | 'thumb' = 'full'): string {
  const base = (process.env.NEXT_PUBLIC_PHOTOS_BASE_URL ?? '').replace(/\/$/, '');
  const file = variant === 'thumb' ? path.replace(/\.webp$/, '_thumb.webp') : path;
  return `${base}/${file}`;
}
```

Run: `npx vitest run src/lib/photos.test.ts` → PASS.

- [ ] **Step 2: banco local de desenvolvimento**

`scripts/dev-db.mjs`:
```js
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const fresh = !existsSync('.devdb');
const db = await PGlite.create('./.devdb');
if (fresh) {
  const dir = join('supabase', 'migrations');
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql') && !f.endsWith('.supabase.sql')).sort()) {
    await db.exec(readFileSync(join(dir, f), 'utf8'));
  }
  await db.exec(readFileSync(join('scripts', 'dev-seed.sql'), 'utf8'));
  console.log('banco local criado com dados de exemplo');
}
const server = new PGLiteSocketServer({ db, port: 54329, host: '127.0.0.1' });
await server.start();
console.log('Postgres local em postgres://postgres:x@127.0.0.1:54329/postgres (Ctrl+C para sair)');
process.on('SIGINT', async () => { await server.stop(); await db.close(); process.exit(0); });
```

Criar `scripts/dev-seed.sql` com ~12 `insert into products (...)` publicados (`status 'available'`, `published_at now() - interval 'N hours'`) cobrindo as 5 marcas, 6+ categorias, 3 estados, 1 reservada (`reserved_until now() + interval '20 minutes'`), 1 vendida ontem; `insert into product_photos` apontando para `seed/<n>.webp`; `update settings set origin = '{...}'` com um CEP de São Paulo. Gerar `public/dev-fotos/seed/<n>.webp` e `<n>_thumb.webp` (1200×1600 e 600×800, cores lisas diferentes com o número desenhado) usando `sharp` (vem com o Next; se não estiver resolvível, `npm i -D sharp`) num script de uso único — não commitar o script, só as imagens. No `.env.local` de desenvolvimento: `DATABASE_URL=postgres://postgres:x@127.0.0.1:54329/postgres` e `NEXT_PUBLIC_PHOTOS_BASE_URL=/dev-fotos`.

- [ ] **Step 3: tokens, fontes e componentes (com `impeccable`)**

- `globals.css`: `@import "tailwindcss";` + `@theme` com cores do Cupons da Fran (fundo creme, tinta, acento, bordas), `--font-sans` Montserrat, `--font-display` Instrument Serif, raio de card. Sem modo escuro (o Cupons da Fran não tem).
- `layout.tsx`: `next/font/google` para as duas fontes, variáveis CSS aplicadas no `<html>`.
- `ProductCard`: imagem 3:4 (`<img loading="lazy">` com `photoUrl(cover, 'thumb')`, `alt` = título), marca em caixa alta pequena, título (2 linhas no máximo), tamanho, `<Price>`; vendida = imagem esmaecida + badge "Vendida"; reservada = badge "Reservada". Card inteiro é um `<Link href={`/peca/${slug}`}>`.
- `Price`: preço atual em destaque + original riscado com `aria-label` "de R$ X por R$ Y".
- Critérios: contraste AA calculado pela fórmula WCAG para texto normal (≥ 4.5:1) e para os badges; alvos de toque ≥ 44 px; nada de rolagem horizontal em 360 px.

- [ ] **Step 4: verificar no navegador**

Rodar `npm run db:dev` (background) e `npm run dev`. Criar uma página temporária só em desenvolvimento, **não commitada**, que renderiza 4 `ProductCard` (disponível, com preço original, reservada, vendida) dentro do layout da loja. Screenshot em 390×844 e 1280×800 (Playwright MCP, ou skill `automacao-navegador-cdp` se o MCP não conectar). Conferir contraste com cálculo. Apagar a página temporária.

- [ ] **Step 5: commit**

```bash
git add -A
git commit -m "feat: add visual foundation, local dev database and product card"
```

---

### Task 10: Páginas da vitrine (home, listagem com filtros, peça)

**Use a skill `impeccable`** para layout e acabamento. Celular primeiro.

**Files:**
- Create: `src/lib/db/storefront-sql.ts`, `src/app/(loja)/page.tsx`, `src/app/(loja)/pecas/page.tsx`, `src/app/(loja)/peca/[slug]/page.tsx`, `src/app/(loja)/peca/[slug]/not-found.tsx`, `src/components/loja/FiltersSheet.tsx`, `src/components/loja/Gallery.tsx`, `src/components/loja/AddToCartButton.tsx`
- Delete: `src/app/page.tsx` (a home passa a ser `src/app/(loja)/page.tsx`)
- Test: `src/lib/db/storefront-sql.test.ts`

**Interfaces:**
- Consumes: `storefront_products` (Task 2), componentes da Task 9, catálogo.
- Produces:
  - `type StorefrontFilters = { categoria?: Category; marca: Brand[]; tamanho: Size[]; estado: Condition[]; min?: number; max?: number; q?: string; ordem: 'novidades' | 'menor-preco' | 'maior-preco'; pagina: number }` (`min`/`max` em centavos)
  - `parseFilters(sp: Record<string, string | string[] | undefined>): StorefrontFilters` — valores inválidos são descartados; `min`/`max` chegam em reais inteiros na URL
  - `type StorefrontItem = { id; slug; title; brand: Brand; category: Category; size: Size; condition: Condition; priceCents; originalPriceCents: number | null; displayStatus: DisplayStatus; coverPath: string | null }`
  - `listStorefront(sql, f, pageSize = 24): Promise<{ items: StorefrontItem[]; total: number }>` — vendidas sempre depois das disponíveis/reservadas
  - `getStorefrontProduct(sql, slug): Promise<(StorefrontItem & { description: string; measurements: Measurements; photos: string[] }) | null>`
  - `getHome(sql): Promise<{ latest: StorefrontItem[]; categoryCounts: Partial<Record<Category, number>>; brandCounts: Partial<Record<Brand, number>> }>` (contagens só de disponíveis)
  - `<AddToCartButton productId disabled />` — Client Component; nesta tarefa grava via `addToCart` da Task 11 se já existir; senão cria `src/lib/cart/storage.ts` com a interface da Task 11 (ver lá) e a Task 11 completa os testes.

- [ ] **Step 1: testes que falham**

`src/lib/db/storefront-sql.test.ts`:
```ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { insertProduct } from '../../../tests/helpers/factories';
import { getHome, getStorefrontProduct, listStorefront, parseFilters } from './storefront-sql';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

describe('parseFilters', () => {
  it('lê listas, converte reais em centavos e descarta lixo', () => {
    const f = parseFilters({ categoria: 'vestidos', marca: 'farm,cea,zara', tamanho: ['M', 'XG'], min: '50', max: 'abc', q: '  floral ', ordem: 'menor-preco', pagina: '2' });
    expect(f).toEqual({ categoria: 'vestidos', marca: ['farm', 'cea'], tamanho: ['M'], estado: [], min: 5000, max: undefined, q: 'floral', ordem: 'menor-preco', pagina: 2 });
    expect(parseFilters({ categoria: 'sapatos', ordem: 'x', pagina: '-1' })).toMatchObject({ categoria: undefined, ordem: 'novidades', pagina: 1 });
  });
});

describe('listStorefront', () => {
  it('filtra por categoria, marca, tamanho, preço e busca, com vendidas por último', async () => {
    const hour = 3_600_000;
    const a = await insertProduct(t.sql, { title: 'Vestido floral', brand: 'farm', size: 'M', price_cents: 10000, published_at: new Date(Date.now() - 3 * hour) });
    const sold = await insertProduct(t.sql, { title: 'Vestido floral azul', brand: 'farm', size: 'M', price_cents: 9000, status: 'sold', sold_at: new Date(), published_at: new Date() });
    await insertProduct(t.sql, { title: 'Blusa lisa', category: 'blusas', brand: 'renner', size: 'P', price_cents: 4000 });
    await insertProduct(t.sql, { title: 'Vestido 50% off', brand: 'cea', size: 'G', price_cents: 30000 });

    const r = await listStorefront(t.sql, parseFilters({ categoria: 'vestidos', marca: 'farm', q: 'floral' }));
    expect(r.items.map((i) => i.id)).toEqual([a.id, sold.id]);
    expect(r.total).toBe(2);
    expect(r.items[1].displayStatus).toBe('sold');

    const cheap = await listStorefront(t.sql, parseFilters({ max: '150', ordem: 'menor-preco' }));
    expect(cheap.items.map((i) => i.priceCents)).toEqual([4000, 10000, 9000]);

    const pct = await listStorefront(t.sql, parseFilters({ q: '50%' }));
    expect(pct.items).toHaveLength(1);
  });
});

describe('getStorefrontProduct / getHome', () => {
  it('peça publicada vem com fotos em ordem; rascunho não aparece', async () => {
    const p = await insertProduct(t.sql, { description: 'Linda', measurements: { busto: 90 } });
    await t.sql`insert into product_photos (product_id, storage_path, position) values (${p.id}, 'b.webp', 1), (${p.id}, 'a.webp', 0)`;
    const d = await insertProduct(t.sql, { status: 'draft', published_at: null });
    const got = await getStorefrontProduct(t.sql, p.slug);
    expect(got).toMatchObject({ id: p.id, description: 'Linda', measurements: { busto: 90 }, photos: ['a.webp', 'b.webp'], coverPath: 'a.webp' });
    expect(await getStorefrontProduct(t.sql, d.slug)).toBeNull();
  });

  it('home conta só disponíveis por categoria e marca', async () => {
    await insertProduct(t.sql, { category: 'saias', brand: 'riachuelo' });
    await insertProduct(t.sql, { category: 'saias', brand: 'riachuelo', status: 'sold', sold_at: new Date() });
    const h = await getHome(t.sql);
    expect(h.categoryCounts).toEqual({ saias: 1 });
    expect(h.brandCounts).toEqual({ riachuelo: 1 });
    expect(h.latest).toHaveLength(2);
  });
});
```

Run: `npx vitest run src/lib/db/storefront-sql.test.ts` → FAIL.

- [ ] **Step 2: implementação dos dados**

`src/lib/db/storefront-sql.ts`:
```ts
import type { Sql } from './client';
import {
  isBrand, isCategory, isCondition, isSize,
  type Brand, type Category, type Condition, type Size,
} from '@/lib/catalog';
import type { DisplayStatus, Measurements } from '@/lib/types';

export type Ordem = 'novidades' | 'menor-preco' | 'maior-preco';

export type StorefrontFilters = {
  categoria?: Category;
  marca: Brand[];
  tamanho: Size[];
  estado: Condition[];
  min?: number;
  max?: number;
  q?: string;
  ordem: Ordem;
  pagina: number;
};

export type StorefrontItem = {
  id: string;
  slug: string;
  title: string;
  brand: Brand;
  category: Category;
  size: Size;
  condition: Condition;
  priceCents: number;
  originalPriceCents: number | null;
  displayStatus: DisplayStatus;
  coverPath: string | null;
};

type Params = Record<string, string | string[] | undefined>;

function list(v: string | string[] | undefined): string[] {
  if (v === undefined) return [];
  return (Array.isArray(v) ? v : [v]).flatMap((s) => s.split(',')).map((s) => s.trim()).filter(Boolean);
}

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function reais(v: string | string[] | undefined): number | undefined {
  const s = first(v);
  if (!s || !/^\d{1,6}$/.test(s)) return undefined;
  return Number(s) * 100;
}

export function parseFilters(sp: Params): StorefrontFilters {
  const categoria = first(sp.categoria);
  const ordem = first(sp.ordem);
  const pagina = Number(first(sp.pagina));
  const q = first(sp.q)?.trim().slice(0, 60);
  return {
    categoria: isCategory(categoria) ? categoria : undefined,
    marca: list(sp.marca).filter(isBrand),
    tamanho: list(sp.tamanho).filter(isSize),
    estado: list(sp.estado).filter(isCondition),
    min: reais(sp.min),
    max: reais(sp.max),
    q: q || undefined,
    ordem: ordem === 'menor-preco' || ordem === 'maior-preco' ? ordem : 'novidades',
    pagina: Number.isInteger(pagina) && pagina > 0 ? pagina : 1,
  };
}

const COLUMNS = (sql: Sql) => sql`
  id, slug, title, brand, category, size, condition, price_cents, original_price_cents, display_status, cover_path`;

function toItem(r: Record<string, any>): StorefrontItem {
  return {
    id: r.id, slug: r.slug, title: r.title, brand: r.brand, category: r.category, size: r.size,
    condition: r.condition, priceCents: r.price_cents, originalPriceCents: r.original_price_cents,
    displayStatus: r.display_status, coverPath: r.cover_path,
  };
}

export async function listStorefront(sql: Sql, f: StorefrontFilters, pageSize = 24) {
  const conds = [sql`true`];
  if (f.categoria) conds.push(sql`category = ${f.categoria}`);
  if (f.marca.length) conds.push(sql`brand = any(${f.marca}::text[])`);
  if (f.tamanho.length) conds.push(sql`size = any(${f.tamanho}::text[])`);
  if (f.estado.length) conds.push(sql`condition = any(${f.estado}::text[])`);
  if (f.min !== undefined) conds.push(sql`price_cents >= ${f.min}`);
  if (f.max !== undefined) conds.push(sql`price_cents <= ${f.max}`);
  if (f.q) {
    const like = `%${f.q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
    conds.push(sql`(title ilike ${like} or description ilike ${like})`);
  }
  const where = conds.reduce((acc, c) => sql`${acc} and ${c}`);
  const order =
    f.ordem === 'menor-preco' ? sql`price_cents asc` :
    f.ordem === 'maior-preco' ? sql`price_cents desc` :
    sql`published_at desc`;
  const rows = await sql`
    select ${COLUMNS(sql)}, count(*) over ()::int as total
    from storefront_products
    where ${where}
    order by (display_status = 'sold') asc, ${order}, id
    limit ${pageSize} offset ${(f.pagina - 1) * pageSize}`;
  return { items: rows.map(toItem), total: rows[0]?.total ?? 0 };
}

export async function getStorefrontProduct(sql: Sql, slug: string) {
  const [r] = await sql`select ${COLUMNS(sql)}, description, measurements from storefront_products where slug = ${slug}`;
  if (!r) return null;
  const photos = await sql`select storage_path from product_photos where product_id = ${r.id} order by position`;
  return {
    ...toItem(r),
    description: r.description as string,
    measurements: r.measurements as Measurements,
    photos: photos.map((p) => p.storage_path as string),
  };
}

export async function getHome(sql: Sql) {
  const latest = await sql`
    select ${COLUMNS(sql)} from storefront_products
    order by (display_status = 'sold') asc, published_at desc limit 12`;
  const cats = await sql`select category, count(*)::int as n from storefront_products where display_status = 'available' group by category`;
  const brands = await sql`select brand, count(*)::int as n from storefront_products where display_status = 'available' group by brand`;
  return {
    latest: latest.map(toItem),
    categoryCounts: Object.fromEntries(cats.map((c) => [c.category, c.n])) as Partial<Record<Category, number>>,
    brandCounts: Object.fromEntries(brands.map((b) => [b.brand, b.n])) as Partial<Record<Brand, number>>,
  };
}
```

Run: `npx vitest run src/lib/db/storefront-sql.test.ts` → PASS.

- [ ] **Step 3: páginas (com `impeccable`)**

Todas são Server Components que chamam `db()`; `params`/`searchParams` são `Promise` no Next 16.

- `src/app/(loja)/page.tsx` (home): faixa de abertura curta com o nome da loja e uma frase ("Peças únicas da Fran — Farm, Renner, Riachuelo e C&A"), atalhos de categoria com contagem (só categorias com peças), atalhos de marca, grade "Novidades" com `latest` usando `ProductCard`, link "Ver todas" → `/pecas`.
- `src/app/(loja)/pecas/page.tsx`: lê `searchParams` → `parseFilters` → `listStorefront`. Cabeçalho com título (categoria ou "Todas as peças") e total; botão "Filtrar" abre `FiltersSheet`; ordenação por `<select>`; grade 2 colunas no celular (4 no desktop); paginação por links `?pagina=N` preservando os filtros; estado vazio com link para limpar filtros.
- `FiltersSheet` (Client Component): folha que sobe de baixo no celular e painel lateral no desktop; grupos marca, tamanho, estado (checkbox), preço mín./máx. em reais; "Aplicar" navega com `router.push` montando a query (listas separadas por vírgula); "Limpar"; foco preso enquanto aberta, `Esc` fecha, `aria-modal`.
- `src/app/(loja)/peca/[slug]/page.tsx`: `getStorefrontProduct` → `notFound()` se nulo. Galeria (`Gallery`, carrossel com scroll-snap e miniaturas, `alt` = "Foto N de título"), marca, título (Instrument Serif), `Price`, tamanho, estado, medidas (só as preenchidas, em cm), descrição, `AddToCartButton` (desativado se reservada ou vendida; reservada mostra "Alguém está finalizando a compra desta peça"). `generateMetadata`: título "<título> — Desapegos da Fran", descrição com marca/tamanho/preço, `openGraph.images` = `photoUrl(cover)` absoluto (prefixar `NEXT_PUBLIC_SITE_URL` quando o base for relativo).
- `not-found.tsx`: "Essa peça não está mais disponível" + link para `/pecas`.

- [ ] **Step 4: verificar no navegador**

Com `npm run db:dev` e `npm run dev`: home, `/pecas`, `/pecas?categoria=vestidos&marca=farm`, `/pecas?ordem=menor-preco`, página de uma peça disponível, de uma reservada e de uma vendida, e um slug inexistente (404 amigável). Screenshots em 390×844 e 1280×800. Conferir que filtros aplicados sobrevivem ao recarregar e que a folha de filtros funciona só com teclado.

- [ ] **Step 5: commit**

```bash
git add -A
git commit -m "feat: add storefront home, listing with filters and product page"
```

---

### Task 11: Sacola, checkout e acompanhamento do pedido

**Use a skill `impeccable`** para as telas.

**Files:**
- Create: `src/lib/cart/storage.ts` (ou completar o criado na Task 10), `src/components/loja/CartCount.tsx`, `src/app/(loja)/sacola/page.tsx`, `src/app/(loja)/checkout/page.tsx`, `src/components/loja/CheckoutForm.tsx`, `src/app/(loja)/pedido/[code]/page.tsx`, `src/components/loja/OrderRefresher.tsx`, `src/components/loja/ClearCartOnPaid.tsx`
- Modify: `src/components/loja/Header.tsx` (usar `CartCount`)
- Test: `src/lib/cart/storage.test.ts`

**Interfaces:**
- Consumes: rotas `/api/sacola/validar`, `/api/frete`, `/api/checkout` (Task 6); `getPublicOrderByCode` (Task 7); componentes da Task 9.
- Produces (`src/lib/cart/storage.ts`, só navegador):
  - `type KV = { getItem(k: string): string | null; setItem(k: string, v: string): void }`
  - `CART_KEY = 'desapegos:sacola'`, `CART_EVENT = 'desapegos:sacola'`
  - `readCart(kv?): string[]`, `addToCart(id, kv?): string[]`, `removeFromCart(id, kv?): string[]`, `removeManyFromCart(ids: string[], kv?): string[]`, `clearCart(kv?): void`, `subscribeCart(cb: (ids: string[]) => void): () => void`
  - Máx. 20 peças; ids repetidos ignorados; JSON inválido no storage → sacola vazia; `kv` padrão = `window.localStorage` protegido por try/catch (modo privado/bloqueado → sacola só em memória); cada escrita dispara `CART_EVENT` no `window`.

- [ ] **Step 1: testes que falham**

`src/lib/cart/storage.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { addToCart, clearCart, readCart, removeFromCart, removeManyFromCart, type KV } from './storage';

function memoryKV(initial: Record<string, string> = {}): KV {
  const data = { ...initial };
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
}

describe('sacola', () => {
  it('adiciona sem repetir, remove e limpa', () => {
    const kv = memoryKV();
    addToCart('a', kv);
    addToCart('b', kv);
    expect(addToCart('a', kv)).toEqual(['a', 'b']);
    expect(removeFromCart('a', kv)).toEqual(['b']);
    addToCart('c', kv);
    expect(removeManyFromCart(['b', 'x'], kv)).toEqual(['c']);
    clearCart(kv);
    expect(readCart(kv)).toEqual([]);
  });

  it('limite de 20 peças', () => {
    const kv = memoryKV();
    for (let i = 0; i < 25; i++) addToCart(`p${i}`, kv);
    expect(readCart(kv)).toHaveLength(20);
  });

  it('conteúdo corrompido vira sacola vazia', () => {
    expect(readCart(memoryKV({ 'desapegos:sacola': '{oops' }))).toEqual([]);
    expect(readCart(memoryKV({ 'desapegos:sacola': '{"a":1}' }))).toEqual([]);
  });
});
```

Run: `npx vitest run src/lib/cart` → FAIL.

- [ ] **Step 2: implementação da sacola**

`src/lib/cart/storage.ts`:
```ts
export type KV = { getItem(k: string): string | null; setItem(k: string, v: string): void };

export const CART_KEY = 'desapegos:sacola';
export const CART_EVENT = 'desapegos:sacola';
const MAX_ITEMS = 20;

let memory: string | null = null;
const memoryKV: KV = { getItem: () => memory, setItem: (_k, v) => { memory = v; } };

function defaultKV(): KV {
  try {
    const ls = window.localStorage;
    ls.getItem(CART_KEY);
    return ls;
  } catch {
    return memoryKV;
  }
}

export function readCart(kv: KV = defaultKV()): string[] {
  try {
    const parsed = JSON.parse(kv.getItem(CART_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, MAX_ITEMS) : [];
  } catch {
    return [];
  }
}

function write(ids: string[], kv: KV): string[] {
  try {
    kv.setItem(CART_KEY, JSON.stringify(ids));
  } catch {
    memory = JSON.stringify(ids);
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(CART_EVENT, { detail: ids }));
  return ids;
}

export function addToCart(id: string, kv: KV = defaultKV()): string[] {
  const ids = readCart(kv);
  if (ids.includes(id) || ids.length >= MAX_ITEMS) return ids;
  return write([...ids, id], kv);
}

export function removeFromCart(id: string, kv: KV = defaultKV()): string[] {
  return write(readCart(kv).filter((x) => x !== id), kv);
}

export function removeManyFromCart(remove: string[], kv: KV = defaultKV()): string[] {
  const drop = new Set(remove);
  return write(readCart(kv).filter((x) => !drop.has(x)), kv);
}

export function clearCart(kv: KV = defaultKV()): void {
  write([], kv);
}

export function subscribeCart(cb: (ids: string[]) => void): () => void {
  const onChange = () => cb(readCart());
  window.addEventListener(CART_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CART_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}
```

Run: `npx vitest run src/lib/cart` → PASS.

- [ ] **Step 3: telas (com `impeccable`)**

- `CartCount` (Client): `useSyncExternalStore(subscribeCart, readCart, () => [])` → número no ícone da sacola do Header (sem número quando 0); `aria-label` "Sacola, N peças".
- `/sacola` (Client): lê a sacola; `POST /api/sacola/validar`; peças em `unavailable` são removidas com `removeManyFromCart` e aparece um aviso "X peça(s) saíram da sua sacola porque foram vendidas ou reservadas"; lista com foto, título, tamanho, preço e "remover"; subtotal; botão "Continuar para o pagamento" → `/checkout`. Estados: carregando, vazia (link para `/pecas`), erro de rede ("tentar de novo").
- `/checkout` (Client, `CheckoutForm`):
  - Resumo da sacola (revalidado igual à sacola; se ficar vazia, volta para `/sacola`).
  - Campos: nome completo, e-mail, CPF (máscara), celular (máscara), CEP (máscara). Com 8 dígitos no CEP: busca `https://viacep.com.br/ws/<cep>/json/` para preencher rua, bairro, cidade, UF (campos continuam editáveis; se o ViaCEP falhar ou devolver `erro`, só não preenche) e chama `POST /api/frete`.
  - Opções de frete como radios: "PAC — R$ X — até N dias úteis", "SEDEX — …". Erro 502 do frete → "Não foi possível calcular o frete agora" + "tentar de novo". Lista vazia → "Não há entrega pelos Correios para esse CEP".
  - Total = subtotal + frete escolhido (exibição; o servidor recalcula).
  - "Pagar com Pix ou cartão" → `POST /api/checkout` → 200: `window.location.assign(redirectUrl)`; 400: mostra `fieldErrors` ao lado dos campos (`aria-invalid`, `aria-describedby`); 409: `removeManyFromCart(taken)` e mensagem; 422: pede para escolher outro frete e recota; 502: mensagem genérica. Botão desativado e com "Aguarde…" enquanto envia (evita duplo clique).
  - Texto curto abaixo do botão: "Suas peças ficam reservadas por 30 minutos enquanto você paga."
- `/pedido/[code]` (Server): `getPublicOrderByCode` → `notFound()` se nulo. Mostra código, status em linguagem simples ("Aguardando pagamento", "Pagamento confirmado", "Etiqueta gerada — a Fran vai postar", "Postado", "Entregue", "Pagamento não concluído — as peças voltaram para a vitrine" para expired/cancelled, "Estamos resolvendo seu pedido — a Fran vai falar com você" para conflict, "Pagamento estornado" para refunded), itens, frete, total, rastreio com link `https://www.melhorrastreio.com.br/rastreio/<código>`.
  - `OrderRefresher` (Client): quando status = `pending_payment`, `router.refresh()` a cada 3 s por até 60 s (o webhook pode chegar depois do redirecionamento).
  - `ClearCartOnPaid` (Client): se status for `paid` ou posterior, `clearCart()` uma vez.

- [ ] **Step 4: verificar no navegador**

Com banco local: adicionar 2 peças à sacola, abrir `/sacola`; no banco local marcar uma como vendida (`update products set status='sold', sold_at=now() where id=...`) e recarregar → aviso e remoção. No checkout, sem credenciais do Melhor Envio o frete deve cair no estado de erro 502 com mensagem clara (comportamento esperado aqui; o fluxo completo é testado na Task 15). Conferir validação de CPF inválido e navegação só por teclado. Para `/pedido/[code]`, inserir um pedido de teste no banco local via `select place_order(...)` e ver os status mudando com `update orders set status=...`. Screenshots 390×844 e 1280×800.

- [ ] **Step 5: commit**

```bash
git add -A
git commit -m "feat: add cart, checkout form and order tracking pages"
```

---

### Task 12: Painel — peças (lista, cadastro com fotos, ações)

**Use a skill `impeccable`**. O painel precisa funcionar bem no celular (a Fran fotografa e cadastra ali) e no computador.

**Files:**
- Create: `src/lib/products/schema.ts`, `src/lib/db/admin-products-sql.ts`, `src/app/painel/(protegido)/pecas/page.tsx`, `src/app/painel/(protegido)/pecas/nova/page.tsx`, `src/app/painel/(protegido)/pecas/[id]/page.tsx`, `src/app/painel/(protegido)/pecas/actions.ts`, `src/components/painel/ProductForm.tsx`, `src/components/painel/PhotoPicker.tsx`
- Test: `src/lib/products/schema.test.ts`, `src/lib/db/admin-products-sql.test.ts`

**Interfaces:**
- Consumes: `requireAdmin` (Task 8), `createSupabaseAdminClient`/`createSupabaseBrowserClient` (Task 8), `markSoldOffline` (Task 2), `parseBRLToCents` (Task 1), `photoUrl` (Task 9).
- Produces:
  - `productInputSchema` (Zod) → `ProductCore` (Task 1); `slugify(s): string`
  - `createProduct(sql, input: ProductCore): Promise<{ id: string; slug: string }>` (sempre `draft`)
  - `updateProduct(sql, id, input: ProductCore): Promise<boolean>` (slug não muda — links compartilhados continuam valendo)
  - `setProductPhotos(sql, productId, paths: string[]): Promise<void>` (substitui tudo; máx. 6; ordem = posição)
  - `setProductStatus(sql, id, status: 'draft' | 'available' | 'hidden'): Promise<{ ok: true } | { ok: false; reason: 'sem_foto' | 'bloqueada' }>` — `available` exige ≥ 1 foto e define `published_at` na primeira publicação; peça `reserved` ou `sold` → `bloqueada`
  - `duplicateProduct(sql, id): Promise<{ id: string } | null>` (rascunho com mesmos campos e mesmas fotos)
  - `type AdminProductRow = { id; slug; title; brand; size; priceCents; status: ProductStatus; reservedUntil: Date | null; coverPath: string | null; updatedAt: Date }`
  - `listAdminProducts(sql, { status?: ProductStatus; q?: string }): Promise<AdminProductRow[]>`
  - `getAdminProduct(sql, id): Promise<(ProductCore & { id; slug; status: ProductStatus; photos: string[] }) | null>`
  - Server Actions (todas começam com `await requireAdmin()`): `saveProductAction(formState, formData)`, `createPhotoUploadsAction(productId, count)` → `{ path; token; thumbPath; thumbToken }[]`, `setStatusAction(id, status)`, `markSoldOfflineAction(id)`, `duplicateAction(id)`

- [ ] **Step 1: testes que falham**

`src/lib/products/schema.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { productInputSchema, slugify } from './schema';

const base = {
  title: 'Vestido midi floral', brand: 'farm', category: 'vestidos', size: 'M', condition: 'seminova',
  priceCents: 12990, originalPriceCents: 39990, description: '', measurements: {},
  weightG: null, heightCm: null, widthCm: null, lengthCm: null,
};

describe('productInputSchema', () => {
  it('aceita peça válida', () => {
    expect(productInputSchema.parse(base).title).toBe('Vestido midi floral');
  });
  it('recusa preço original menor que o de venda e marca desconhecida', () => {
    expect(productInputSchema.safeParse({ ...base, originalPriceCents: 1000 }).success).toBe(false);
    expect(productInputSchema.safeParse({ ...base, brand: 'zara' }).success).toBe(false);
    expect(productInputSchema.safeParse({ ...base, title: 'ab' }).success).toBe(false);
  });
});

describe('slugify', () => {
  it('remove acentos e símbolos', () => {
    expect(slugify('Macacão Pantalona — C&A!')).toBe('macacao-pantalona-c-a');
  });
});
```

`src/lib/db/admin-products-sql.test.ts`:
```ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer, insertProduct, shipping } from '../../../tests/helpers/factories';
import { placeOrder } from './orders-sql';
import {
  createProduct, duplicateProduct, getAdminProduct, listAdminProducts, setProductPhotos, setProductStatus, updateProduct,
} from './admin-products-sql';
import type { ProductCore } from '@/lib/types';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

const input: ProductCore = {
  title: 'Blusa de linho', brand: 'renner', category: 'blusas', size: 'P', condition: 'nova_com_etiqueta',
  priceCents: 5990, originalPriceCents: 12990, description: 'Nunca usada', measurements: { busto: 88 },
  weightG: null, heightCm: null, widthCm: null, lengthCm: null,
};

describe('admin products', () => {
  it('cria rascunho, edita sem mudar slug e publica só com foto', async () => {
    const { id, slug } = await createProduct(t.sql, input);
    expect(slug).toMatch(/^blusa-de-linho-[a-z0-9]{4}$/);
    expect(await updateProduct(t.sql, id, { ...input, title: 'Blusa de linho off-white' })).toBe(true);
    expect((await getAdminProduct(t.sql, id))).toMatchObject({ slug, title: 'Blusa de linho off-white', status: 'draft' });

    expect(await setProductStatus(t.sql, id, 'available')).toEqual({ ok: false, reason: 'sem_foto' });
    await setProductPhotos(t.sql, id, ['p/2.webp', 'p/1.webp']);
    expect(await setProductStatus(t.sql, id, 'available')).toEqual({ ok: true });
    const [row] = await t.sql`select published_at from products where id = ${id}`;
    expect(row.published_at).toBeInstanceOf(Date);
    expect((await getAdminProduct(t.sql, id))!.photos).toEqual(['p/2.webp', 'p/1.webp']);
  });

  it('não muda status de peça reservada ou vendida', async () => {
    const p = await insertProduct(t.sql);
    await placeOrder(t.sql, { productIds: [p.id], customer, shipping, reserveMinutes: 30 });
    expect(await setProductStatus(t.sql, p.id, 'hidden')).toEqual({ ok: false, reason: 'bloqueada' });
  });

  it('duplica como rascunho com as mesmas fotos', async () => {
    const { id } = await createProduct(t.sql, input);
    await setProductPhotos(t.sql, id, ['p/a.webp']);
    const copy = await duplicateProduct(t.sql, id);
    const got = await getAdminProduct(t.sql, copy!.id);
    expect(got).toMatchObject({ title: 'Blusa de linho', status: 'draft', photos: ['p/a.webp'] });
  });

  it('lista filtrando por status e busca', async () => {
    await createProduct(t.sql, input);
    await insertProduct(t.sql, { title: 'Saia jeans' });
    expect((await listAdminProducts(t.sql, { status: 'draft' })).map((r) => r.title)).toEqual(['Blusa de linho']);
    expect((await listAdminProducts(t.sql, { q: 'jeans' })).map((r) => r.title)).toEqual(['Saia jeans']);
  });
});
```

Run: `npx vitest run src/lib/products src/lib/db/admin-products-sql.test.ts` → FAIL.

- [ ] **Step 2: implementação dos dados**

`src/lib/products/schema.ts`:
```ts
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
```

`src/lib/db/admin-products-sql.ts`:
```ts
import { randomBytes } from 'node:crypto';
import { json, type Sql } from './client';
import { slugify } from '@/lib/products/schema';
import type { ProductCore, ProductStatus } from '@/lib/types';

function suffix(): string {
  return randomBytes(3).toString('base64url').toLowerCase().replace(/[^a-z0-9]/g, 'x').slice(0, 4);
}

function columns(sql: Sql, p: ProductCore) {
  return {
    title: p.title, brand: p.brand, category: p.category, size: p.size, condition: p.condition,
    price_cents: p.priceCents, original_price_cents: p.originalPriceCents, description: p.description,
    measurements: json(sql, p.measurements), weight_g: p.weightG, height_cm: p.heightCm,
    width_cm: p.widthCm, length_cm: p.lengthCm,
  };
}

export async function createProduct(sql: Sql, p: ProductCore): Promise<{ id: string; slug: string }> {
  const slug = `${slugify(p.title) || 'peca'}-${suffix()}`;
  const [r] = await sql`insert into products ${sql({ ...columns(sql, p), slug, status: 'draft' })} returning id, slug`;
  return { id: r.id, slug: r.slug };
}

export async function updateProduct(sql: Sql, id: string, p: ProductCore): Promise<boolean> {
  const r = await sql`update products set ${sql(columns(sql, p))}, updated_at = now() where id = ${id} returning id`;
  return r.length === 1;
}

export async function setProductPhotos(sql: Sql, productId: string, paths: string[]): Promise<void> {
  const list = paths.slice(0, 6);
  await sql.begin(async (tx) => {
    await tx`delete from product_photos where product_id = ${productId}`;
    for (const [position, storage_path] of list.entries()) {
      await tx`insert into product_photos (product_id, storage_path, position) values (${productId}, ${storage_path}, ${position})`;
    }
  });
}

export async function setProductStatus(
  sql: Sql, id: string, status: 'draft' | 'available' | 'hidden',
): Promise<{ ok: true } | { ok: false; reason: 'sem_foto' | 'bloqueada' }> {
  if (status === 'available') {
    const [c] = await sql`select count(*)::int as n from product_photos where product_id = ${id}`;
    if (c.n === 0) return { ok: false, reason: 'sem_foto' };
  }
  const r = await sql`
    update products
       set status = ${status}::product_status,
           published_at = case when ${status} = 'available' then coalesce(published_at, now()) else published_at end,
           updated_at = now()
     where id = ${id} and status in ('draft', 'available', 'hidden')
     returning id`;
  return r.length === 1 ? { ok: true } : { ok: false, reason: 'bloqueada' };
}

export async function duplicateProduct(sql: Sql, id: string): Promise<{ id: string } | null> {
  const original = await getAdminProduct(sql, id);
  if (!original) return null;
  const { id: newId } = await createProduct(sql, original);
  await setProductPhotos(sql, newId, original.photos);
  return { id: newId };
}

export type AdminProductRow = {
  id: string; slug: string; title: string; brand: string; size: string; priceCents: number;
  status: ProductStatus; reservedUntil: Date | null; coverPath: string | null; updatedAt: Date;
};

export async function listAdminProducts(sql: Sql, f: { status?: ProductStatus; q?: string }): Promise<AdminProductRow[]> {
  const conds = [sql`true`];
  if (f.status) conds.push(sql`p.status = ${f.status}::product_status`);
  if (f.q) conds.push(sql`p.title ilike ${`%${f.q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`}`);
  const where = conds.reduce((acc, c) => sql`${acc} and ${c}`);
  const rows = await sql`
    select p.id, p.slug, p.title, p.brand, p.size, p.price_cents, p.status, p.reserved_until, p.updated_at,
           (select ph.storage_path from product_photos ph where ph.product_id = p.id order by ph.position limit 1) as cover_path
    from products p where ${where} order by p.updated_at desc limit 200`;
  return rows.map((r) => ({
    id: r.id, slug: r.slug, title: r.title, brand: r.brand, size: r.size, priceCents: r.price_cents,
    status: r.status, reservedUntil: r.reserved_until, coverPath: r.cover_path, updatedAt: r.updated_at,
  }));
}

export async function getAdminProduct(sql: Sql, id: string) {
  const [r] = await sql`select * from products where id = ${id}`;
  if (!r) return null;
  const photos = await sql`select storage_path from product_photos where product_id = ${id} order by position`;
  return {
    id: r.id as string, slug: r.slug as string, status: r.status as ProductStatus,
    title: r.title, brand: r.brand, category: r.category, size: r.size, condition: r.condition,
    priceCents: r.price_cents, originalPriceCents: r.original_price_cents, description: r.description,
    measurements: r.measurements, weightG: r.weight_g, heightCm: r.height_cm, widthCm: r.width_cm, lengthCm: r.length_cm,
    photos: photos.map((p) => p.storage_path as string),
  } satisfies ProductCore & Record<string, unknown>;
}
```

Run: `npx vitest run src/lib/products src/lib/db/admin-products-sql.test.ts` → PASS.

- [ ] **Step 3: Server Actions e telas (com `impeccable`)**

```bash
npm i browser-image-compression
```

`src/app/painel/(protegido)/pecas/actions.ts` (`'use server'`; **cada ação começa com `await requireAdmin()`**):
- `saveProductAction(prev, formData)`: lê campos (preços via `parseBRLToCents`, números opcionais vazios → `null`), valida com `productInputSchema`; erro → `{ fieldErrors }`; sem `id` → `createProduct`; com `id` → `updateProduct`; depois `setProductPhotos(id, paths)` com `formData.getAll('photo')` (lista de paths, na ordem); se `intent === 'publicar'` → `setProductStatus(id, 'available')` (mensagem "Adicione pelo menos uma foto" se `sem_foto`); `revalidatePath('/painel/pecas')` e da vitrine (`/`, `/pecas`, `/peca/<slug>`); redireciona para `/painel/pecas/<id>?salvo=1`.
- `createPhotoUploadsAction(productId, count)`: valida `productId` (uuid ou `'nova'` — para peça nova usar um uuid gerado no cliente como pasta) e `1 ≤ count ≤ 6`; para cada foto: `base = products/<pasta>/<randomUUID()>`; `createSupabaseAdminClient().storage.from('fotos').createSignedUploadUrl(\`${base}.webp\`)` e o mesmo para `${base}_thumb.webp`; retorna `{ path, token, thumbPath, thumbToken }[]`.
- `setStatusAction`, `markSoldOfflineAction`, `duplicateAction`: chamam as funções de dados, `revalidatePath`, e devolvem mensagem de erro amigável quando `ok: false`.

`PhotoPicker` (Client): `<input type="file" accept="image/*" multiple>` (no celular abre câmera/galeria); para cada arquivo, `browser-image-compression` duas vezes — `{ maxWidthOrHeight: 1600, fileType: 'image/webp', initialQuality: 0.8 }` e `{ maxWidthOrHeight: 600, fileType: 'image/webp', initialQuality: 0.75 }`; pede URLs com `createPhotoUploadsAction`; envia com `createSupabaseBrowserClient().storage.from('fotos').uploadToSignedUrl(path, token, file, { contentType: 'image/webp' })`; mostra progresso por foto e erro com "tentar de novo"; grade de miniaturas com reordenação por arrastar **e** botões "mover para esquerda/direita" (acessível por teclado), "remover" e selo "Capa" na primeira; limite 6; renderiza `<input type="hidden" name="photo" value={path}>` na ordem atual.

`ProductForm` (Client, `useActionState(saveProductAction)`): título; marca, categoria, tamanho, estado como grupos de botões grandes (toque fácil) ou selects; preço e preço original com teclado numérico (`inputMode="decimal"`); descrição; medidas (busto, cintura, comprimento em cm); seção recolhida "Peso e caixa (opcional)" com placeholder mostrando o padrão da categoria; botões "Salvar rascunho" (`intent=rascunho`) e "Publicar" (`intent=publicar`); erros por campo.

Páginas:
- `/painel/pecas`: filtros por status (chips: Todas, Disponíveis, Reservadas, Vendidas, Rascunhos, Ocultas) via `?status=`, busca; linhas com miniatura, título, preço, status (reservada mostra "até HH:MM"); botão fixo "Nova peça" no celular.
- `/painel/pecas/nova`: `ProductForm` vazio.
- `/painel/pecas/[id]`: `ProductForm` preenchido + ações: "Ocultar"/"Publicar", "Duplicar", "Marcar como vendida fora do site" (confirmação), link "Ver na loja".

- [ ] **Step 4: verificar**

Run: `npx vitest run && npx tsc --noEmit`. Com Supabase configurado: cadastrar uma peça pelo celular emulado (390×844) com 2 fotos, reordenar, publicar, ver na vitrine; duplicar; ocultar; marcar vendida (aparece com selo na vitrine). Sem Supabase: validar o formulário e o fluxo de rascunho sem fotos contra o banco local e registrar que upload fica para a Task 15.

- [ ] **Step 5: commit**

```bash
git add -A
git commit -m "feat: add admin product management with photo upload"
```

---

### Task 13: Painel — pedidos, etiqueta, estorno e webhook do Melhor Envio

**Use a skill `impeccable`** para as telas.

**Files:**
- Create: `src/lib/db/admin-orders-sql.ts`, `src/lib/shipping/labels.ts`, `src/lib/shipping/webhook.ts`, `src/app/api/webhooks/melhor-envio/route.ts`, `src/app/painel/(protegido)/pedidos/page.tsx`, `src/app/painel/(protegido)/pedidos/[id]/page.tsx`, `src/app/painel/(protegido)/pedidos/actions.ts`
- Test: `src/lib/db/admin-orders-sql.test.ts`, `src/lib/shipping/labels.test.ts`, `src/lib/shipping/webhook.test.ts`

**Interfaces:**
- Consumes: `expireStaleOrders` (Task 2), `getSettings` (Task 2), `refundPayment` (Task 3), funções de etiqueta + `withMeToken` + `verifyMeSignature` (Task 4), `trackingEmail` + `sendEmail` (Task 5), `requireAdmin` (Task 8).
- Produces:
  - `type AdminOrder = { id; code; status: OrderStatus; customerName; customerEmail; customerCpf; customerPhone; address: Address; shippingService: ShippingService; shippingServiceId: number; shippingCents; shippingDays: number | null; packages: MePackage[]; subtotalCents; totalCents; expiresAt: Date; mpPaymentId: string | null; meShipmentId: string | null; trackingCode: string | null; labelUrl: string | null; createdAt: Date; paidAt: Date | null; items: { productId: string; title: string; priceCents: number; coverPath: string | null }[] }`
  - `type OrderFilter = 'ativos' | 'todos' | OrderStatus` — `ativos` = paid, conflict, label_generated, posted
  - `listAdminOrders(sql, filter): Promise<(Omit<AdminOrder, 'items' | 'address' | 'packages'> & { itemCount: number })[]>` — conflitos primeiro, depois mais recentes
  - `getAdminOrder(sql, id): Promise<AdminOrder | null>`
  - `setShipmentId(sql, orderId, meId)`, `setLabelInfo(sql, orderId, { trackingCode: string | null; labelUrl: string }): Promise<boolean>`, `markPosted(sql, orderId): Promise<boolean>`, `markPostedByShipment(sql, meId, tracking: string | null, at: Date): Promise<string | null>`, `setTrackingByShipment(sql, meId, tracking): Promise<string | null>`, `markDeliveredByShipment(sql, meId, at: Date): Promise<string | null>`, `markRefunded(sql, orderId): Promise<boolean>`, `claimTrackingEmail(sql, orderId): Promise<{ code; customerName; customerEmail; trackingCode } | null>`
  - `class LabelError extends Error` (mensagem pronta para a Fran)
  - `type LabelDeps = { sql: Sql; me: { addToCart(i: CartInput): Promise<string>; getShipment(id: string): Promise<{ id: string; status: string; tracking: string | null }>; checkout(ids: string[]): Promise<void>; generate(ids: string[]): Promise<void>; print(ids: string[]): Promise<string> }; sendEmail: (m: EmailMessage) => Promise<void>; siteUrl: string }`
  - `generateLabelForOrder(deps, orderId): Promise<{ labelUrl: string; trackingCode: string | null }>`
  - `sendTrackingEmailOnce(deps: { sql; sendEmail; siteUrl }, orderId): Promise<boolean>`
  - `refundConflictOrder(deps: { sql: Sql; refund: (paymentId: string) => Promise<unknown> }, orderId): Promise<void>`
  - `handleMeWebhook(deps: { sql; sendEmail; siteUrl }, payload: { event: string; data: { id: string; tracking?: string | null; posted_at?: string | null; delivered_at?: string | null } }): Promise<void>`
  - Rota `POST /api/webhooks/melhor-envio`: corpo cru + `X-ME-Signature` (segredo = `ME_CLIENT_SECRET`); 401 se inválida; 200 depois de processar; 500 em erro.

Fluxo de etiqueta (retomável — se falhar no meio, clicar de novo continua de onde parou):
1. Pedido precisa estar `paid` (se já `label_generated` com `labelUrl`, só devolve o link).
2. `packages.length !== 1` → `LabelError('Este pedido tem mais de um volume. Gere as etiquetas direto no site do Melhor Envio.')`.
3. Sem origem configurada → `LabelError('Configure o endereço de origem em Configurações.')`.
4. Se `meShipmentId` vazio → `addToCart` (from = origem da Fran; to = compradora; produtos = itens com valor; volume = `packages[0]`; seguro = subtotal) e grava com `setShipmentId`.
5. `getShipment`: `pending` → `checkout`; `pending`/`released` → `generate`.
6. `print` → link público; `getShipment` de novo para ler `tracking`; `setLabelInfo`; `sendTrackingEmailOnce`.
7. Erro do Melhor Envio no checkout com "saldo" na mensagem → `LabelError('Saldo insuficiente no Melhor Envio. Recarregue a carteira e tente de novo.')`; outros `ExternalServiceError` → `LabelError('O Melhor Envio recusou: <mensagem>')`; `MeNotConnectedError` → `LabelError` com a mensagem dele.

- [ ] **Step 1: testes que falham**

`src/lib/db/admin-orders-sql.test.ts`:
```ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer, insertProduct, shipping } from '../../../tests/helpers/factories';
import { applyPayment, placeOrder } from './orders-sql';
import {
  claimTrackingEmail, getAdminOrder, listAdminOrders, markDeliveredByShipment, markPosted,
  markPostedByShipment, markRefunded, setLabelInfo, setShipmentId,
} from './admin-orders-sql';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

async function paidOrder() {
  const p = await insertProduct(t.sql, { title: 'Casaco de lã' });
  const r = await placeOrder(t.sql, { productIds: [p.id], customer, shipping, reserveMinutes: 30 });
  if (!r.ok) throw new Error('setup');
  await applyPayment(t.sql, r.orderId, 'pay-1', 'approved');
  return r.orderId;
}

describe('admin orders', () => {
  it('detalhe traz endereço, volumes e itens', async () => {
    const id = await paidOrder();
    const o = await getAdminOrder(t.sql, id);
    expect(o).toMatchObject({ status: 'paid', customerCpf: customer.cpf, address: customer.address, packages: shipping.packages });
    expect(o!.items[0].title).toBe('Casaco de lã');
  });

  it('ciclo paid → etiqueta → postado → entregue', async () => {
    const id = await paidOrder();
    await setShipmentId(t.sql, id, 'me-1');
    expect(await setLabelInfo(t.sql, id, { trackingCode: null, labelUrl: 'https://me/print' })).toBe(true);
    expect(await markPostedByShipment(t.sql, 'me-1', 'AB123BR', new Date())).toBe(id);
    expect(await markDeliveredByShipment(t.sql, 'me-1', new Date())).toBe(id);
    expect((await getAdminOrder(t.sql, id))).toMatchObject({ status: 'delivered', trackingCode: 'AB123BR' });
    expect(await markPostedByShipment(t.sql, 'me-1', null, new Date())).toBeNull();
  });

  it('postado manual só depois da etiqueta', async () => {
    const id = await paidOrder();
    expect(await markPosted(t.sql, id)).toBe(false);
    await setLabelInfo(t.sql, id, { trackingCode: 'X', labelUrl: 'u' });
    expect(await markPosted(t.sql, id)).toBe(true);
  });

  it('e-mail de rastreio é reivindicado uma única vez e só com código', async () => {
    const id = await paidOrder();
    expect(await claimTrackingEmail(t.sql, id)).toBeNull();
    await setLabelInfo(t.sql, id, { trackingCode: 'AB123BR', labelUrl: 'u' });
    expect(await claimTrackingEmail(t.sql, id)).toMatchObject({ trackingCode: 'AB123BR', customerEmail: customer.email });
    expect(await claimTrackingEmail(t.sql, id)).toBeNull();
  });

  it('estorno só para conflito; lista ativa põe conflito primeiro e esconde pendentes', async () => {
    const paid = await paidOrder();
    const p = await insertProduct(t.sql);
    const pending = await placeOrder(t.sql, { productIds: [p.id], customer, shipping, reserveMinutes: 30 });
    await t.sql`update orders set status = 'conflict' where id = ${paid}`;
    const other = await paidOrder();
    const list = await listAdminOrders(t.sql, 'ativos');
    expect(list.map((o) => o.id)).toEqual([paid, other]);
    expect(list.find((o) => pending.ok && o.id === pending.orderId)).toBeUndefined();
    expect(await markRefunded(t.sql, other)).toBe(false);
    expect(await markRefunded(t.sql, paid)).toBe(true);
  });
});
```

`src/lib/shipping/labels.test.ts`:
```ts
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer, insertProduct, shipping } from '../../../tests/helpers/factories';
import { applyPayment, placeOrder } from '@/lib/db/orders-sql';
import { getAdminOrder } from '@/lib/db/admin-orders-sql';
import { updateOrigin } from '@/lib/db/settings-sql';
import { ExternalServiceError } from '@/lib/errors';
import { LabelError, generateLabelForOrder, refundConflictOrder, type LabelDeps } from './labels';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => {
  await t.reset();
  await updateOrigin(t.sql, { name: 'Fran', cpf: '52998224725', phone: '11999999999', email: 'fran@example.com', address: { ...customer.address, cep: '01001000' } });
});

async function paidOrder(packages = shipping.packages) {
  const p = await insertProduct(t.sql, { title: 'Vestido midi', price_cents: 12990 });
  const r = await placeOrder(t.sql, { productIds: [p.id], customer, shipping: { ...shipping, packages }, reserveMinutes: 30 });
  if (!r.ok) throw new Error('setup');
  await applyPayment(t.sql, r.orderId, 'pay-1', 'approved');
  return r.orderId;
}

function deps(shipmentStatus = 'pending'): LabelDeps & { me: Record<string, ReturnType<typeof vi.fn>> } {
  let status = shipmentStatus;
  const me = {
    addToCart: vi.fn(async () => 'me-1'),
    getShipment: vi.fn(async () => ({ id: 'me-1', status, tracking: status === 'generated' ? 'AB123BR' : null })),
    checkout: vi.fn(async () => { status = 'released'; }),
    generate: vi.fn(async () => { status = 'generated'; }),
    print: vi.fn(async () => 'https://me/print/1'),
  };
  return { sql: t.sql, me, sendEmail: vi.fn(async () => {}), siteUrl: 'https://site' } as never;
}

describe('generateLabelForOrder', () => {
  it('compra, gera, imprime, salva rastreio e avisa a compradora', async () => {
    const id = await paidOrder();
    const d = deps();
    expect(await generateLabelForOrder(d, id)).toEqual({ labelUrl: 'https://me/print/1', trackingCode: 'AB123BR' });
    const cart = d.me.addToCart.mock.calls[0][0];
    expect(cart).toMatchObject({
      serviceId: 1, insuranceCents: 12990, orderCode: expect.stringMatching(/^DF-/),
      from: { name: 'Fran', document: '52998224725', postalCode: '01001000' },
      to: { name: customer.name, document: customer.cpf, postalCode: customer.address.cep },
      products: [{ name: 'Vestido midi', unitaryValueCents: 12990 }],
      volume: shipping.packages[0],
    });
    expect(d.me.checkout).toHaveBeenCalledWith(['me-1']);
    expect(d.me.generate).toHaveBeenCalledWith(['me-1']);
    expect(await getAdminOrder(t.sql, id)).toMatchObject({ status: 'label_generated', meShipmentId: 'me-1', trackingCode: 'AB123BR' });
    expect(d.sendEmail).toHaveBeenCalledTimes(1);
  });

  it('retomada: envio já pago no Melhor Envio não é comprado de novo', async () => {
    const id = await paidOrder();
    await t.sql`update orders set me_shipment_id = 'me-1' where id = ${id}`;
    const d = deps('released');
    await generateLabelForOrder(d, id);
    expect(d.me.addToCart).not.toHaveBeenCalled();
    expect(d.me.checkout).not.toHaveBeenCalled();
    expect(d.me.generate).toHaveBeenCalled();
  });

  it('saldo insuficiente vira mensagem clara', async () => {
    const id = await paidOrder();
    const d = deps();
    d.me.checkout.mockRejectedValueOnce(new ExternalServiceError('melhor_envio', 422, { message: 'Saldo insuficiente para a compra' }));
    await expect(generateLabelForOrder(d, id)).rejects.toThrow(/Saldo insuficiente no Melhor Envio/);
    expect((await getAdminOrder(t.sql, id))!.meShipmentId).toBe('me-1');
  });

  it('recusa pedido não pago e pedido com mais de um volume', async () => {
    const p = await insertProduct(t.sql);
    const pending = await placeOrder(t.sql, { productIds: [p.id], customer, shipping, reserveMinutes: 30 });
    if (!pending.ok) throw new Error('setup');
    await expect(generateLabelForOrder(deps(), pending.orderId)).rejects.toBeInstanceOf(LabelError);
    const multi = await paidOrder([shipping.packages[0], shipping.packages[0]]);
    await expect(generateLabelForOrder(deps(), multi)).rejects.toThrow(/mais de um volume/);
  });
});

describe('refundConflictOrder', () => {
  it('estorna no MP e marca estornado; recusa pedido que não é conflito', async () => {
    const id = await paidOrder();
    const refund = vi.fn(async () => ({}));
    await expect(refundConflictOrder({ sql: t.sql, refund }, id)).rejects.toBeInstanceOf(LabelError);
    await t.sql`update orders set status = 'conflict' where id = ${id}`;
    await refundConflictOrder({ sql: t.sql, refund }, id);
    expect(refund).toHaveBeenCalledWith('pay-1');
    expect((await getAdminOrder(t.sql, id))!.status).toBe('refunded');
  });
});
```

`src/lib/shipping/webhook.test.ts`:
```ts
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb, type TestDb } from '../../../tests/helpers/db';
import { customer, insertProduct, shipping } from '../../../tests/helpers/factories';
import { applyPayment, placeOrder } from '@/lib/db/orders-sql';
import { getAdminOrder, setLabelInfo, setShipmentId } from '@/lib/db/admin-orders-sql';
import { handleMeWebhook } from './webhook';

let t: TestDb;
beforeAll(async () => { t = await createTestDb(); });
afterAll(async () => { await t.close(); });
beforeEach(async () => { await t.reset(); });

async function labeledOrder() {
  const p = await insertProduct(t.sql);
  const r = await placeOrder(t.sql, { productIds: [p.id], customer, shipping, reserveMinutes: 30 });
  if (!r.ok) throw new Error('setup');
  await applyPayment(t.sql, r.orderId, 'pay-1', 'approved');
  await setShipmentId(t.sql, r.orderId, 'me-1');
  await setLabelInfo(t.sql, r.orderId, { trackingCode: null, labelUrl: 'u' });
  return r.orderId;
}

describe('handleMeWebhook', () => {
  it('postado grava rastreio e manda e-mail uma vez; entregue fecha o pedido', async () => {
    const id = await labeledOrder();
    const d = { sql: t.sql, sendEmail: vi.fn(async () => {}), siteUrl: 'https://site' };
    await handleMeWebhook(d, { event: 'order.posted', data: { id: 'me-1', tracking: 'AB123BR', posted_at: '2026-09-27T10:00:00+00:00' } });
    await handleMeWebhook(d, { event: 'order.posted', data: { id: 'me-1', tracking: 'AB123BR' } });
    expect(d.sendEmail).toHaveBeenCalledTimes(1);
    await handleMeWebhook(d, { event: 'order.delivered', data: { id: 'me-1', delivered_at: '2026-09-30T10:00:00+00:00' } });
    expect(await getAdminOrder(t.sql, id)).toMatchObject({ status: 'delivered', trackingCode: 'AB123BR' });
  });

  it('evento de envio desconhecido ou de outro app é ignorado', async () => {
    const d = { sql: t.sql, sendEmail: vi.fn(async () => {}), siteUrl: 'https://site' };
    await expect(handleMeWebhook(d, { event: 'order.posted', data: { id: 'nao-existe' } })).resolves.toBeUndefined();
    await expect(handleMeWebhook(d, { event: 'order.paused', data: { id: 'me-1' } })).resolves.toBeUndefined();
    expect(d.sendEmail).not.toHaveBeenCalled();
  });
});
```

Run: `npx vitest run src/lib/db/admin-orders-sql.test.ts src/lib/shipping/labels.test.ts src/lib/shipping/webhook.test.ts` → FAIL.

- [ ] **Step 2: implementação**

`src/lib/db/admin-orders-sql.ts`:
```ts
import type { Sql } from './client';
import type { Address, MePackage, OrderStatus, ShippingService } from '@/lib/types';

export type AdminOrder = {
  id: string; code: string; status: OrderStatus;
  customerName: string; customerEmail: string; customerCpf: string; customerPhone: string;
  address: Address; shippingService: ShippingService; shippingServiceId: number; shippingCents: number;
  shippingDays: number | null; packages: MePackage[]; subtotalCents: number; totalCents: number;
  expiresAt: Date; mpPaymentId: string | null; meShipmentId: string | null; trackingCode: string | null;
  labelUrl: string | null; createdAt: Date; paidAt: Date | null;
  items: { productId: string; title: string; priceCents: number; coverPath: string | null }[];
};

export type OrderFilter = 'ativos' | 'todos' | OrderStatus;

function toOrder(o: Record<string, any>): Omit<AdminOrder, 'items'> {
  return {
    id: o.id, code: o.code, status: o.status, customerName: o.customer_name, customerEmail: o.customer_email,
    customerCpf: o.customer_cpf, customerPhone: o.customer_phone, address: o.address,
    shippingService: o.shipping_service, shippingServiceId: o.shipping_service_id, shippingCents: o.shipping_cents,
    shippingDays: o.shipping_days, packages: o.packages, subtotalCents: o.subtotal_cents, totalCents: o.total_cents,
    expiresAt: o.expires_at, mpPaymentId: o.mp_payment_id, meShipmentId: o.me_shipment_id,
    trackingCode: o.tracking_code, labelUrl: o.label_url, createdAt: o.created_at, paidAt: o.paid_at,
  };
}

export async function listAdminOrders(sql: Sql, filter: OrderFilter) {
  const where =
    filter === 'todos' ? sql`true` :
    filter === 'ativos' ? sql`o.status in ('paid', 'conflict', 'label_generated', 'posted')` :
    sql`o.status = ${filter}::order_status`;
  const rows = await sql`
    select o.*, (select count(*)::int from order_items oi where oi.order_id = o.id) as item_count
    from orders o where ${where}
    order by (o.status = 'conflict') desc, o.created_at desc limit 200`;
  return rows.map((r) => {
    const { address: _a, packages: _p, ...rest } = toOrder(r);
    return { ...rest, itemCount: r.item_count as number };
  });
}

export async function getAdminOrder(sql: Sql, id: string): Promise<AdminOrder | null> {
  const [o] = await sql`select * from orders where id = ${id}`;
  if (!o) return null;
  const items = await sql`
    select oi.product_id, oi.title, oi.price_cents,
           (select ph.storage_path from product_photos ph where ph.product_id = oi.product_id order by ph.position limit 1) as cover_path
    from order_items oi where oi.order_id = ${id} order by oi.title`;
  return {
    ...toOrder(o),
    items: items.map((i) => ({ productId: i.product_id, title: i.title, priceCents: i.price_cents, coverPath: i.cover_path })),
  };
}

export async function setShipmentId(sql: Sql, orderId: string, meId: string): Promise<void> {
  await sql`update orders set me_shipment_id = ${meId} where id = ${orderId} and me_shipment_id is null`;
}

export async function setLabelInfo(sql: Sql, orderId: string, info: { trackingCode: string | null; labelUrl: string }) {
  const r = await sql`
    update orders set status = 'label_generated', label_url = ${info.labelUrl},
      tracking_code = coalesce(${info.trackingCode}, tracking_code)
    where id = ${orderId} and status in ('paid', 'label_generated') returning id`;
  return r.length === 1;
}

export async function markPosted(sql: Sql, orderId: string): Promise<boolean> {
  const r = await sql`update orders set status = 'posted', posted_at = now() where id = ${orderId} and status = 'label_generated' returning id`;
  return r.length === 1;
}

export async function markPostedByShipment(sql: Sql, meId: string, tracking: string | null, at: Date) {
  const [r] = await sql`
    update orders set status = 'posted', posted_at = ${at}, tracking_code = coalesce(${tracking}, tracking_code)
    where me_shipment_id = ${meId} and status in ('paid', 'label_generated') returning id`;
  return (r?.id as string | undefined) ?? null;
}

export async function setTrackingByShipment(sql: Sql, meId: string, tracking: string) {
  const [r] = await sql`update orders set tracking_code = ${tracking} where me_shipment_id = ${meId} returning id`;
  return (r?.id as string | undefined) ?? null;
}

export async function markDeliveredByShipment(sql: Sql, meId: string, at: Date) {
  const [r] = await sql`
    update orders set status = 'delivered', delivered_at = ${at}
    where me_shipment_id = ${meId} and status in ('paid', 'label_generated', 'posted') returning id`;
  return (r?.id as string | undefined) ?? null;
}

export async function markRefunded(sql: Sql, orderId: string): Promise<boolean> {
  const r = await sql`update orders set status = 'refunded', refunded_at = now() where id = ${orderId} and status = 'conflict' returning id`;
  return r.length === 1;
}

export async function claimTrackingEmail(sql: Sql, orderId: string) {
  const [r] = await sql`
    update orders set tracking_emailed_at = now()
    where id = ${orderId} and tracking_emailed_at is null and tracking_code is not null
    returning code, customer_name, customer_email, tracking_code`;
  if (!r) return null;
  return { code: r.code as string, customerName: r.customer_name as string, customerEmail: r.customer_email as string, trackingCode: r.tracking_code as string };
}
```

`src/lib/shipping/labels.ts`:
```ts
import type { Sql } from '@/lib/db/client';
import { claimTrackingEmail, getAdminOrder, markRefunded, setLabelInfo, setShipmentId } from '@/lib/db/admin-orders-sql';
import { getSettings } from '@/lib/db/settings-sql';
import { trackingEmail, type EmailMessage } from '@/lib/email/templates';
import { ExternalServiceError } from '@/lib/errors';
import { MeNotConnectedError, type CartInput } from './melhor-envio';

export class LabelError extends Error {}

export type LabelDeps = {
  sql: Sql;
  me: {
    addToCart(input: CartInput): Promise<string>;
    getShipment(id: string): Promise<{ id: string; status: string; tracking: string | null }>;
    checkout(ids: string[]): Promise<void>;
    generate(ids: string[]): Promise<void>;
    print(ids: string[]): Promise<string>;
  };
  sendEmail: (m: EmailMessage) => Promise<void>;
  siteUrl: string;
};

function meMessage(err: ExternalServiceError): string {
  const body = err.body as { message?: string; error?: string } | string | null;
  if (typeof body === 'string') return body;
  return body?.message ?? body?.error ?? `erro ${err.status}`;
}

async function translate<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof LabelError) throw err;
    if (err instanceof MeNotConnectedError) throw new LabelError(err.message);
    if (err instanceof ExternalServiceError) {
      const msg = meMessage(err);
      if (/saldo/i.test(msg)) throw new LabelError('Saldo insuficiente no Melhor Envio. Recarregue a carteira e tente de novo.');
      throw new LabelError(`O Melhor Envio recusou: ${msg}`);
    }
    throw err;
  }
}

export async function sendTrackingEmailOnce(
  deps: { sql: Sql; sendEmail: (m: EmailMessage) => Promise<void>; siteUrl: string },
  orderId: string,
): Promise<boolean> {
  const claim = await claimTrackingEmail(deps.sql, orderId);
  if (!claim) return false;
  try {
    await deps.sendEmail({
      to: claim.customerEmail,
      ...trackingEmail({ code: claim.code, customerName: claim.customerName, trackingCode: claim.trackingCode, trackUrl: `${deps.siteUrl}/pedido/${claim.code}` }),
    });
  } catch (err) {
    console.error('[email rastreio]', err);
  }
  return true;
}

export async function generateLabelForOrder(deps: LabelDeps, orderId: string) {
  const order = await getAdminOrder(deps.sql, orderId);
  if (!order) throw new LabelError('Pedido não encontrado.');
  if (order.status === 'label_generated' && order.labelUrl) return { labelUrl: order.labelUrl, trackingCode: order.trackingCode };
  if (order.status !== 'paid') throw new LabelError('Só dá para gerar etiqueta de pedido pago.');
  if (order.packages.length !== 1) {
    throw new LabelError('Este pedido tem mais de um volume. Gere as etiquetas direto no site do Melhor Envio.');
  }
  const { origin } = await getSettings(deps.sql);
  if (!origin) throw new LabelError('Configure o endereço de origem em Configurações.');

  return translate(async () => {
    let shipmentId = order.meShipmentId;
    if (!shipmentId) {
      shipmentId = await deps.me.addToCart({
        serviceId: order.shippingServiceId,
        from: {
          name: origin.name, phone: origin.phone, email: origin.email, document: origin.cpf,
          address: origin.address.street, number: origin.address.number, complement: origin.address.complement,
          district: origin.address.district, city: origin.address.city, stateAbbr: origin.address.state, postalCode: origin.address.cep,
        },
        to: {
          name: order.customerName, phone: order.customerPhone, email: order.customerEmail, document: order.customerCpf,
          address: order.address.street, number: order.address.number, complement: order.address.complement,
          district: order.address.district, city: order.address.city, stateAbbr: order.address.state, postalCode: order.address.cep,
        },
        products: order.items.map((i) => ({ name: i.title, unitaryValueCents: i.priceCents })),
        volume: order.packages[0],
        insuranceCents: order.subtotalCents,
        orderCode: order.code,
        orderUrl: `${deps.siteUrl}/painel/pedidos/${order.id}`,
      });
      await setShipmentId(deps.sql, order.id, shipmentId);
    }

    const shipment = await deps.me.getShipment(shipmentId);
    if (shipment.status === 'pending') await deps.me.checkout([shipmentId]);
    if (shipment.status === 'pending' || shipment.status === 'released') await deps.me.generate([shipmentId]);

    const labelUrl = await deps.me.print([shipmentId]);
    const after = await deps.me.getShipment(shipmentId);
    await setLabelInfo(deps.sql, order.id, { trackingCode: after.tracking, labelUrl });
    await sendTrackingEmailOnce(deps, order.id);
    return { labelUrl, trackingCode: after.tracking };
  });
}

export async function refundConflictOrder(
  deps: { sql: Sql; refund: (paymentId: string) => Promise<unknown> },
  orderId: string,
): Promise<void> {
  const order = await getAdminOrder(deps.sql, orderId);
  if (!order || order.status !== 'conflict' || !order.mpPaymentId) {
    throw new LabelError('Só dá para estornar pedido em conflito com pagamento registrado.');
  }
  await deps.refund(order.mpPaymentId);
  await markRefunded(deps.sql, orderId);
}
```

`src/lib/shipping/webhook.ts`:
```ts
import type { Sql } from '@/lib/db/client';
import { markDeliveredByShipment, markPostedByShipment, setTrackingByShipment } from '@/lib/db/admin-orders-sql';
import type { EmailMessage } from '@/lib/email/templates';
import { sendTrackingEmailOnce } from './labels';

type Deps = { sql: Sql; sendEmail: (m: EmailMessage) => Promise<void>; siteUrl: string };

export type MeWebhookPayload = {
  event: string;
  data: { id: string; tracking?: string | null; posted_at?: string | null; delivered_at?: string | null };
};

const when = (s: string | null | undefined) => (s ? new Date(s) : new Date());

export async function handleMeWebhook(deps: Deps, payload: MeWebhookPayload): Promise<void> {
  const { event, data } = payload;
  if (!data?.id) return;
  let orderId: string | null = null;
  if (event === 'order.generated' && data.tracking) {
    orderId = await setTrackingByShipment(deps.sql, data.id, data.tracking);
  } else if (event === 'order.posted') {
    orderId = await markPostedByShipment(deps.sql, data.id, data.tracking ?? null, when(data.posted_at));
  } else if (event === 'order.delivered') {
    await markDeliveredByShipment(deps.sql, data.id, when(data.delivered_at));
    return;
  }
  if (orderId) await sendTrackingEmailOnce(deps, orderId);
}
```

`src/app/api/webhooks/melhor-envio/route.ts`:
```ts
import { emailConfig, requireEnv, siteUrl } from '@/lib/config';
import { db } from '@/lib/db/client';
import { sendEmail } from '@/lib/email/send';
import { verifyMeSignature } from '@/lib/shipping/melhor-envio';
import { handleMeWebhook, type MeWebhookPayload } from '@/lib/shipping/webhook';

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyMeSignature(requireEnv('ME_CLIENT_SECRET'), raw, req.headers.get('x-me-signature'))) {
    return Response.json({ error: 'assinatura inválida' }, { status: 401 });
  }
  let payload: MeWebhookPayload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return Response.json({ error: 'json inválido' }, { status: 400 });
  }
  try {
    const email = emailConfig();
    await handleMeWebhook({ sql: db(), sendEmail: (m) => sendEmail(email, m), siteUrl: siteUrl() }, payload);
    return Response.json({ ok: true });
  } catch (err) {
    console.error('[webhook me]', err);
    return Response.json({ error: 'falha ao processar' }, { status: 500 });
  }
}
```

Run: `npx vitest run && npx tsc --noEmit` → PASS.

- [ ] **Step 3: Server Actions e telas (com `impeccable`)**

`src/app/painel/(protegido)/pedidos/actions.ts` (`'use server'`; **cada ação começa com `await requireAdmin()`**):
- `generateLabelAction(orderId)`: monta `LabelDeps` com `withMeToken(db(), meConfig(), t => addToCart(cfg, t, i))` etc. para cada função do Melhor Envio; chama `generateLabelForOrder`; `LabelError` → `{ error: err.message }`; sucesso → `{ labelUrl }` e `revalidatePath`.
- `markPostedAction(orderId)`, `refundAction(orderId)` (usa `refundPayment(mpConfig(), id)`; pede confirmação no cliente antes).

Páginas:
- `/painel/pedidos`: chama `expireStaleOrders(db())` antes de listar; chips de filtro (`?filtro=ativos|todos|<status>`, padrão `ativos`); cada linha: código, nome, nº de peças, total, status com cor, data; conflitos no topo com destaque.
- `/painel/pedidos/[id]`: peças (miniatura, título, preço), compradora (nome, e-mail, telefone com link `tel:`, CPF), endereço completo, frete (serviço, valor, prazo), totais, linha do tempo de status. Ações por status:
  - `paid` → botão "Gerar etiqueta" (loading "Comprando etiqueta…"; erro aparece em destaque com o texto do `LabelError`);
  - `label_generated` → "Abrir etiqueta" (link `labelUrl` em nova aba) + "Marquei como postado";
  - `conflict` → explicação + "Estornar pagamento" (confirmação) + contato da compradora;
  - rastreio (quando houver) com link Melhor Rastreio.

- [ ] **Step 4: verificar**

Run: `npx vitest run && npx tsc --noEmit && npx next build`. Com banco local: criar pedido pago via SQL e abrir a lista e o detalhe no navegador (390×844 e 1280×800); o botão "Gerar etiqueta" deve mostrar o erro "Conta Melhor Envio não conectada…" enquanto não houver credenciais. Fluxo real fica para a Task 15.

- [ ] **Step 5: commit**

```bash
git add -A
git commit -m "feat: add admin orders with label generation, refunds and Melhor Envio webhook"
```

---

### Task 14: Painel — configurações e conexão com o Melhor Envio

**Use a skill `impeccable`**.

**Files:**
- Create: `src/lib/settings/schema.ts`, `src/app/painel/(protegido)/configuracoes/page.tsx`, `src/app/painel/(protegido)/configuracoes/actions.ts`, `src/app/api/melhor-envio/conectar/route.ts`, `src/app/api/melhor-envio/callback/route.ts`
- Test: `src/lib/settings/schema.test.ts`

**Interfaces:**
- Consumes: `getSettings`, `updateOrigin`, `updateCategoryDefaults`, `saveMeTokens` (Task 2); `authorizeUrl`, `exchangeCode` (Task 4); `requireAdmin` (Task 8); `isValidCpf`, `onlyDigits` (Task 6).
- Produces:
  - `originSchema` (Zod → `Origin`, CPF validado, CEP 8 dígitos, UF 2 letras) e `categoryDefaultsSchema` (Zod → `CategoryDefaults`, peso 1–30000 g, dimensões 1–100 cm, todas as 8 categorias)
  - `ME_REDIRECT_PATH = '/api/melhor-envio/callback'`
  - `GET /api/melhor-envio/conectar`: `requireAdmin`; gera `state` aleatório (32 bytes base64url), grava cookie `me_oauth_state` (httpOnly, secure em produção, sameSite lax, 10 min, path `/api/melhor-envio`), redireciona para `authorizeUrl(meConfig(), siteUrl() + ME_REDIRECT_PATH, state)`
  - `GET /api/melhor-envio/callback`: `requireAdmin`; confere `state` do query = cookie (senão redireciona para `/painel/configuracoes?me=erro`); `exchangeCode`; `saveMeTokens`; apaga cookie; redireciona para `/painel/configuracoes?me=ok`
  - Server Actions `saveOriginAction`, `saveDefaultsAction` (com `requireAdmin`)

- [ ] **Step 1: teste que falha**

`src/lib/settings/schema.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { categoryDefaultsSchema, originSchema } from './schema';

const origin = {
  name: 'Fran Calheira', cpf: '529.982.247-25', phone: '(11) 99999-9999', email: 'fran@example.com',
  address: { cep: '01001-000', street: 'Praça da Sé', number: '1', complement: '', district: 'Sé', city: 'São Paulo', state: 'sp' },
};

describe('originSchema', () => {
  it('normaliza e valida', () => {
    const o = originSchema.parse(origin);
    expect(o.cpf).toBe('52998224725');
    expect(o.address.cep).toBe('01001000');
    expect(o.address.state).toBe('SP');
    expect(originSchema.safeParse({ ...origin, cpf: '123' }).success).toBe(false);
  });
});

describe('categoryDefaultsSchema', () => {
  const one = { weightG: 400, heightCm: 10, widthCm: 20, lengthCm: 30 };
  const all = Object.fromEntries(['vestidos', 'blusas', 'saias', 'calcas', 'shorts', 'macacoes', 'casacos', 'acessorios'].map((c) => [c, one]));
  it('exige as 8 categorias com valores positivos', () => {
    expect(categoryDefaultsSchema.safeParse(all).success).toBe(true);
    const { vestidos: _v, ...missing } = all;
    expect(categoryDefaultsSchema.safeParse(missing).success).toBe(false);
    expect(categoryDefaultsSchema.safeParse({ ...all, saias: { ...one, weightG: 0 } }).success).toBe(false);
  });
});
```

Run: `npx vitest run src/lib/settings` → FAIL.

- [ ] **Step 2: implementação**

`src/lib/settings/schema.ts`:
```ts
import { z } from 'zod';
import { isValidCpf, onlyDigits } from '@/lib/cpf';

export const originSchema = z.object({
  name: z.string().trim().min(3).max(120),
  cpf: z.string().transform(onlyDigits).refine(isValidCpf, 'CPF inválido'),
  phone: z.string().transform(onlyDigits).refine((v) => v.length === 10 || v.length === 11, 'Telefone inválido'),
  email: z.email(),
  address: z.object({
    cep: z.string().transform(onlyDigits).refine((v) => v.length === 8, 'CEP inválido'),
    street: z.string().trim().min(2).max(200),
    number: z.string().trim().min(1).max(20),
    complement: z.string().trim().max(100).default(''),
    district: z.string().trim().min(2).max(100),
    city: z.string().trim().min(2).max(100),
    state: z.string().trim().toUpperCase().length(2),
  }),
});

const pkg = z.object({
  weightG: z.number().int().min(1).max(30000),
  heightCm: z.number().int().min(1).max(100),
  widthCm: z.number().int().min(1).max(100),
  lengthCm: z.number().int().min(1).max(100),
});

export const categoryDefaultsSchema = z.object({
  vestidos: pkg, blusas: pkg, saias: pkg, calcas: pkg, shorts: pkg, macacoes: pkg, casacos: pkg, acessorios: pkg,
});

export const ME_REDIRECT_PATH = '/api/melhor-envio/callback';
```

Rotas `conectar` e `callback` conforme a seção Interfaces (usar `cookies()` assíncrono de `next/headers`, `randomBytes(32).toString('base64url')`, `NextResponse.redirect`). Comparar `state` com `timingSafeEqual` sobre buffers de mesmo tamanho.

Página `/painel/configuracoes` (Server Component + formulários Client):
- **Melhor Envio:** status "Conectado — renova sozinho até DD/MM" (a partir de `meTokenExpiresAt`) ou "Não conectado"; botão "Conectar Melhor Envio" / "Reconectar" → link para `/api/melhor-envio/conectar`; aviso de sucesso/erro via `?me=ok|erro`; nota de qual ambiente está ativo (`ME_ENV`).
- **Endereço de envio (remetente):** nome, CPF, telefone, e-mail, CEP com ViaCEP, rua, número, complemento, bairro, cidade, UF → `saveOriginAction`.
- **Peso e caixa por categoria:** tabela editável (8 linhas × peso g, altura, largura, comprimento cm) → `saveDefaultsAction`.

- [ ] **Step 3: verificar**

Run: `npx vitest run && npx tsc --noEmit && npx next build`. No navegador com banco local: salvar origem inválida (erro por campo) e válida; editar pesos e recarregar. Conexão OAuth real fica para a Task 15.

- [ ] **Step 4: commit**

```bash
git add -A
git commit -m "feat: add settings page with Melhor Envio OAuth connection"
```

---

### Task 15: Infra real, deploy de preview e compra de ponta a ponta no sandbox

Esta tarefa depende de contas e credenciais que só o Arthur/Fran conseguem criar. **Executada pelo agente principal, não por subagente**, porque exige pedir ações manuais e parar antes de qualquer coisa que saia para produção.

**Pré-requisitos (ação manual, pedir no bloco "Preciso de você"):**
- Projeto Supabase criado (plano grátis) → `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, connection strings do **transaction pooler** (`DATABASE_URL`, porta 6543) e **session pooler** (`DATABASE_URL_MIGRATIONS`, porta 5432). Em Auth → desligar "Allow new users to sign up".
- Mercado Pago: credenciais de **teste** (`MP_ACCESS_TOKEN`); em "Suas integrações → Webhooks" cadastrar `https://<preview>/api/webhooks/mercado-pago`, evento "Pagamentos", e copiar a assinatura secreta (`MP_WEBHOOK_SECRET`); usuário comprador de teste.
- Melhor Envio **sandbox**: conta em sandbox.melhorenvio.com.br, aplicativo na Área Dev com callback `https://<preview>/api/melhor-envio/callback` (`ME_CLIENT_ID`, `ME_CLIENT_SECRET`), webhook `https://<preview>/api/webhooks/melhor-envio`.
- Resend: conta + domínio `cuponsdafran.com.br` verificado (registros DNS no provedor atual) → `RESEND_API_KEY`.
- E-mails: `ADMIN_EMAILS` (Fran + Arthur), `FRAN_NOTIFY_EMAIL`, `ME_CONTACT_EMAIL`.

**Steps:**

- [ ] **Step 1:** Preencher `.env.local` com as credenciais; `npm run db:migrate` (aplica 0001–0003 no Supabase); conferir no Supabase que o bucket `fotos` existe e é público; `node scripts/create-admin.mjs <email> <senha>` para Fran e Arthur (senhas geradas e entregues ao Arthur, nunca commitadas).
- [ ] **Step 2:** Criar projeto Vercel separado: `vercel link` → novo projeto `desapegos-da-fran` no time `arthurcalheira`; cadastrar todas as variáveis com `vercel env add` para Preview e Production (`ME_ENV=sandbox` por enquanto; `NEXT_PUBLIC_PHOTOS_BASE_URL=<SUPABASE_URL>/storage/v1/object/public/fotos`; `NEXT_PUBLIC_SITE_URL` = URL do preview). `vercel deploy` (preview, não produção).
- [ ] **Step 3:** No preview: login no painel; Configurações → origem da Fran e "Conectar Melhor Envio" (sandbox); cadastrar 2 peças com fotos pelo navegador em 390×844; publicar.
- [ ] **Step 4:** Compra de ponta a ponta: adicionar à sacola → checkout com CEP real → PAC → pagar com cartão de teste do MP → volta para `/pedido/<código>` → status muda para "Pagamento confirmado" em segundos (webhook) → e-mails chegam → painel mostra pedido pago → "Gerar etiqueta" (saldo fictício do sandbox) → PDF abre → após ~15 min o sandbox muda para postado e depois entregue (webhook) → e-mail de rastreio chega uma vez.
- [ ] **Step 5:** Casos de borda no real: segunda aba tentando pagar a mesma peça durante a reserva (recebe 409); pagamento recusado (peça continua reservada até vencer); abrir `/pedido/<código>` de um pedido não pago depois de 30 min (mostra "não concluído" e a peça voltou à vitrine).
- [ ] **Step 6:** Atualizar `STATE.md` com o que foi verificado e o que falta. **Parar e pedir confirmação** antes de: domínio `desapegos.cuponsdafran.com.br` (CNAME no provedor de DNS), `vercel deploy --prod`, trocar para credenciais reais do Mercado Pago e `ME_ENV=production`.

---

## Notas de decisão (desvios pequenos em relação ao spec)

- Pagamento recusado **não** libera a peça na hora: no Checkout Pro a compradora pode tentar outro cartão na mesma tela; a reserva de 30 min vence sozinha.
- Lista de acesso ao painel fica em `ADMIN_EMAILS` (variável de ambiente), não na tabela `settings`.
- Tamanho "Único" (`U`) incluído para acessórios.
- Pedido que o Melhor Envio empacota em mais de um volume (raríssimo em roupa) gera etiqueta direto no site do Melhor Envio.
- Endereço preenchido pelo CEP via ViaCEP (sem conta, sem chave).
- E-mail de rastreio sai quando o código existir (na geração da etiqueta ou no webhook de postagem), uma única vez.
