# Desapegos da Fran

Loja online das peças de desapego da Fran (Farm, Renner, Riachuelo, C&A), em `desapegos.cuponsdafran.com.br`.

- Design aprovado: [docs/superpowers/specs/2026-09-26-desapegos-da-fran-design.md](docs/superpowers/specs/2026-09-26-desapegos-da-fran-design.md) — fonte da verdade para escopo e decisões.
- Estado atual e próximo passo: [STATE.md](STATE.md).

## Regras do projeto

- Stack: Next.js (App Router, TypeScript) + Supabase + Mercado Pago Checkout Pro + Melhor Envio + Resend, na Vercel (conta Hobby, projeto separado do `cuponsdafran`).
- Toda peça é única: qualquer mudança em reserva/venda precisa manter a reserva atômica e o webhook idempotente.
- Valores (preço, frete, total) só são calculados no servidor.
- Testar pagamentos e etiquetas no sandbox antes de usar credenciais reais. Nunca gerar etiqueta real ou cobrança real sem o Arthur pedir.
- Visual segue o redesign aprovado em 2026-10-29 ([docs/superpowers/specs/2026-10-29-redesign-vitrine-design.md](docs/superpowers/specs/2026-10-29-redesign-vitrine-design.md)): Fraunces + Instrument Sans, `#FAF7F2` / `#302824` / vinho `#782D40`; trabalho de interface com a skill `impeccable`.
- O schema já está em produção: mudança de banco é migration nova (`0005_…`), nunca edição das anteriores.
- Segredos só em `.env.local` e nas variáveis da Vercel.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
