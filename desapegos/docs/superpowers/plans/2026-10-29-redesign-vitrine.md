# Redesign da vitrine — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dar à loja da Fran a cara de "closet de uma mulher de bom gosto" (direção B), com abas de marca, busca por marca, WhatsApp e página da peça com ampliação, sem mudar o funcionamento de compra.

**Architecture:** A página inicial vira o catálogo (mesmo `listStorefront` de `/pecas`, que passa a redirecionar para `/` com a mesma query). A lógica nova fica em funções puras testadas (`src/lib/catalog.ts`, `src/lib/storefront-url.ts`, `src/lib/whatsapp.ts`) e em SQL testado no PGlite. O visual troca os valores dos tokens e as fontes, e cada tela da loja é refeita sobre esses tokens.

**Tech Stack:** Next.js 16 (App Router), React 19, Tailwind 4 (só tokens do projeto), TypeScript, Vitest + PGlite, Supabase Postgres.

**Spec:** `docs/superpowers/specs/2026-10-29-redesign-vitrine-design.md`. Mockups de referência (git-ignored, abrir no navegador ou ler o HTML): `.superpowers/brainstorm/1548-1793303984/content/direcao-celular.html` (opção **B**) e `pagina-peca.html`.

## Global Constraints

- Cores: fundo `#FAF7F2`, texto `#302824`, vinho `#782D40`. Só tons derivados dessas três; nenhum matiz novo. A paleta padrão do Tailwind continua desligada (`--color-*: initial`).
- Fontes: títulos e preços em **Fraunces**, texto em **Instrument Sans**, ambas via `next/font/google`.
- Texto de corpo ≥ 15 px; nenhum texto abaixo de 13 px; contraste ≥ 4,5:1 calculado pela fórmula WCAG (inclusive selos, marca no card e texto secundário). Alvos de toque ≥ 44 px. Foco visível. `prefers-reduced-motion` respeitado (já existe regra global).
- Sem degradês, sombras pesadas, emojis, banners. Selos só com dado real. Sem desconto ou escassez inventados.
- Copy fixa (exata): "Do meu closet para o seu"; "Peças que fizeram parte dos meus looks, prontas para novas histórias."; "Buscar peça ou marca"; "Fale comigo"; "Tirar dúvida sobre esta peça"; "Oi, Fran! Vim pelo seu site de desapegos e queria tirar uma dúvida."; "Oi, Fran! Tenho uma dúvida sobre a peça [NOME DA PEÇA]: [LINK]"; "Peças novas toda semana. Acompanhe no @desapegosfrancalheira"; "Por serem peças únicas de desapego, não fazemos trocas nem devoluções. Tire suas dúvidas antes de comprar."
- Ordem das abas: Todas, Farm, Dress To, Renner, Riachuelo, C&A, Outras. Só as marcas com peça disponível.
- WhatsApp: `NEXT_PUBLIC_WHATSAPP_NUMBER` (só dígitos, ex.: `5571988977320`). Sem ele, nenhum botão de WhatsApp aparece. Links `https://wa.me/<n>?text=<encodeURIComponent(msg)>`.
- Instagram: pessoal `https://www.instagram.com/fran.calheira` (seção "Sobre a Fran"); desapegos = `NEXT_PUBLIC_INSTAGRAM_URL` (rodapé e mensagem de loja vazia).
- Não mudar: reserva, checkout, webhooks, painel (layout), cálculo de valores. Os 280+ testes atuais continuam passando.
- Next 16: ler `node_modules/next/dist/docs` antes de usar API (`opengraph-image`, `redirect`, `usePathname`).
- Trabalho de interface com a skill `impeccable`. Implementadores de tarefas visuais (5–9) rodam em **Sonnet**; tarefas de lógica (1–4) e todas as revisões em **Opus** (regra global do Arthur).
- Máquina com pouca memória: `CIRCLE_NODE_TOTAL=2 npx next build`; banco local `node --liftoff-only scripts/dev-db.mjs`; `next start` para conferir no navegador (não `next dev`); skill `automacao-navegador-cdp` para screenshots.
- Nunca criar, ocultar ou alterar peças no banco de produção. Estados especiais são conferidos no banco local.
- Commits: um por tarefa, trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, staging por caminho explícito, branch `feat/redesign`.

## Review Focus

- Busca com acento, caixa e símbolos ("C&A", "cea", "Dress", "riachuelo", "50%", "vestido farm") deve achar o esperado, sem 500 → testes na Task 2.
- Link antigo com várias marcas (`/pecas?marca=farm,renner&pagina=9`) deve redirecionar, filtrar e não acender aba errada → testes na Task 3.
- Peça com nome cheio de símbolos ("Saia & blusa #2 — 100% linho?") deve gerar link de WhatsApp válido com nome e URL inteiros → teste na Task 4.
- Botão "Fale comigo" nunca pode cobrir o botão de compra nem o último card → espaço reservado + ausência em `/peca/*`, `/checkout`, `/sacola` (Task 6, conferido em screenshot na Task 10).
- Peça sem foto, com 1 foto ou sem medidas não pode quebrar a página nem a ampliação → Task 7, estados conferidos no banco local.

---

### Task 1: Marca Dress To

**Files:**
- Create: `supabase/migrations/0004_dressto.sql`
- Modify: `src/lib/catalog.ts`, `src/lib/catalog.test.ts`, `src/lib/db/storefront-sql.test.ts`

**Interfaces:**
- Produces: `BRANDS` com a chave `dressto: 'Dress To'`, em ordem de exibição `farm, dressto, renner, riachuelo, cea, outras` (a ordem das chaves do objeto É a ordem das abas). `Brand` passa a incluir `'dressto'`.

- [ ] **Step 1: Testes que falham**
  - `catalog.test.ts`: `expect(isBrand('dressto')).toBe(true)`; `expect(Object.keys(BRANDS)).toEqual(['farm','dressto','renner','riachuelo','cea','outras'])`; `expect(BRANDS.dressto).toBe('Dress To')`.
  - `storefront-sql.test.ts`: `insertProduct(t.sql, { brand: 'dressto' })` não lança, e `listStorefront(t.sql, parseFilters({ marca: 'dressto' }))` devolve essa peça.
- [ ] **Step 2: Rodar** `npx vitest run src/lib/catalog.test.ts src/lib/db/storefront-sql.test.ts`. Esperado: FAIL (constraint `products_brand_check` e chave ausente).
- [ ] **Step 3: Implementar.** Em `0004_dressto.sql`: `alter table products drop constraint products_brand_check; alter table products add constraint products_brand_check check (brand in ('farm','dressto','renner','riachuelo','cea','outras'));`. Não editar `0001` (já aplicada em produção). Reordenar `BRANDS`.
- [ ] **Step 4: Rodar** a suíte inteira `npx vitest run` (o formulário do painel e o schema zod leem `BRANDS`). Esperado: PASS.
- [ ] **Step 5: Commit** `feat: add Dress To brand (migration 0004)`.

A migration é aplicada em produção (`npm run db:migrate`) pelo controlador na Task 10, com o ok que o Arthur já deu na aprovação do spec, e antes do deploy de preview.

### Task 2: Busca que entende marca

**Files:**
- Modify: `src/lib/catalog.ts`, `src/lib/catalog.test.ts`, `src/lib/db/storefront-sql.ts`, `src/lib/db/storefront-sql.test.ts`

**Interfaces:**
- Produces: `brandsMatching(term: string): Brand[]` em `catalog.ts`. Normaliza o termo (minúsculas, sem acento via `normalize('NFD')`, sem caracteres que não sejam letra ou dígito) e compara com o rótulo normalizado de cada marca e com aliases (`cea`: `['ca','cea']`; `dressto`: `['dressto']`). Uma marca casa quando um rótulo ou alias normalizado **começa com** o termo normalizado e o termo tem ≥ 2 caracteres. Para termo vazio, retorna `[]`.
- Produces: `searchTerms(q: string): string[]` (exportada de `storefront-sql.ts`): divide em palavras por espaço, descarta vazias, no máximo 6 termos.

- [ ] **Step 1: Testes que falham**
  - `brandsMatching('farm')` → `['farm']`; `('FARM')` → `['farm']`; `('c&a')` → `['cea']`; `('cea')` → `['cea']`; `('dress')` → `['dressto']`; `('ria')` → `['riachuelo']`; `('re')` → `['renner']`; `('x')` → `[]`; `('vestido')` → `[]`; `('')` → `[]`.
  - `listStorefront`: com peças `Vestido floral` (farm), `Vestido liso` (renner), `Blusa` (cea, descrição "algodão"), `Saia` (dressto):
    - `q: 'farm'` → só a farm;
    - `q: 'vestido farm'` → só `Vestido floral`;
    - `q: 'c&a'` → só a Blusa;
    - `q: 'dress'` → só a Saia;
    - `q: 'algodão'` → a Blusa (busca na descrição continua);
    - `q: '50%'` continua escapando LIKE (teste atual);
    - `q: 'flor\u0000al'` continua sem 500 (teste atual).
- [ ] **Step 2: Rodar** os dois arquivos de teste. Esperado: FAIL.
- [ ] **Step 3: Implementar.** Em `listStorefront`, trocar o filtro único de `q` por: para cada termo de `searchTerms(f.q)`, uma condição `(title ilike $like or description ilike $like or brand = any($brands::text[]))`, com `$like` escapado como hoje e `$brands = brandsMatching(term)`. Os termos se combinam com AND.
- [ ] **Step 4: Rodar** `npx vitest run`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat: search matches brand names (e.g. "vestido farm", "c&a")`.

### Task 3: URLs do catálogo e `/pecas` → `/`

**Files:**
- Create: `src/lib/storefront-url.ts`, `src/lib/storefront-url.test.ts`
- Modify: `src/app/(loja)/pecas/page.tsx` (vira só redirect), `src/lib/db/storefront-sql.ts` (sai `getHome`; entra `getBrandCounts`), `src/lib/db/storefront-sql.test.ts`

**Interfaces:**
- Produces: `catalogHref(f: StorefrontFilters, patch?: Partial<StorefrontFilters>): string`, com a mesma serialização do `listingHref` atual de `pecas/page.tsx` (vírgulas literais, preço em reais, `ordem` e `pagina` omitidos no padrão), mas com base `/`. Retorna `'/'` sem query.
- Produces: `activeBrandTab(f: StorefrontFilters): Brand | 'todas' | null`: `'todas'` quando `marca` está vazia; a marca quando há exatamente uma; `null` quando há duas ou mais (nenhuma aba acesa).
- Produces: `hasActiveFilters(f: StorefrontFilters): boolean`: verdadeiro se houver categoria, marca, tamanho, estado, min, max ou q.
- Produces: `getBrandCounts(sql): Promise<Partial<Record<Brand, number>>>`, contando só peças com `display_status = 'available'` (mesma consulta de marcas do `getHome` atual). `getHome` e seus testes saem; a contagem por categoria sai junto, porque os atalhos de categoria deixam de existir.

- [ ] **Step 1: Testes que falham** em `storefront-url.test.ts`:
  - `catalogHref(parseFilters({}))` → `'/'`;
  - `catalogHref(parseFilters({ marca: 'farm,renner', min: '50', pagina: '2' }))` → `'/?marca=farm,renner&min=50&pagina=2'`;
  - `catalogHref(f, { pagina: 1 })` remove `pagina`;
  - `activeBrandTab` para `{}` → `'todas'`; `marca: 'farm'` → `'farm'`; `marca: 'farm,renner'` → `null`;
  - `hasActiveFilters(parseFilters({ ordem: 'menor-preco' }))` → `false`; `({ q: 'x' })` → `true`.
  - Em `storefront-sql.test.ts`: troca o teste de `getHome` por um de `getBrandCounts` (reservada vencida conta; vendida e rascunho não).
- [ ] **Step 2: Rodar** e ver FAIL.
- [ ] **Step 3: Implementar** as três funções em `storefront-url.ts`, `getBrandCounts` e o redirect. `pecas/page.tsx` passa a ser só `redirect(catalogHref(parseFilters(await searchParams)))` (redirect permanente, `permanentRedirect`). O conteúdo atual da página serve de base para a Task 6.
- [ ] **Step 4: Rodar** `npx vitest run` e `npx tsc --noEmit`. A home ainda importa `getHome`: deixe `src/app/(loja)/page.tsx` compilando com um stub mínimo (lista simples via `listStorefront`), porque a Task 6 o substitui. Esperado: PASS.
- [ ] **Step 5: Commit** `feat: catalog URLs on / and redirect /pecas`.

### Task 4: Links do WhatsApp

**Files:**
- Create: `src/lib/whatsapp.ts`, `src/lib/whatsapp.test.ts`

**Interfaces:**
- Produces: `whatsappNumber(): string | null`, que lê `process.env.NEXT_PUBLIC_WHATSAPP_NUMBER` (acesso literal, para o Next embutir), mantém só dígitos e retorna `null` se sobrar menos de 10 dígitos.
- Produces: `generalWhatsappHref(number: string): string` e `productWhatsappHref(number: string, title: string, url: string): string`, com as mensagens exatas das Global Constraints.

- [ ] **Step 1: Testes que falham**
  - `generalWhatsappHref('5571988977320')` === `'https://wa.me/5571988977320?text=' + encodeURIComponent('Oi, Fran! Vim pelo seu site de desapegos e queria tirar uma dúvida.')`;
  - `productWhatsappHref('5571988977320', 'Saia & blusa #2 — 100% linho?', 'https://desapegos.cuponsdafran.com.br/peca/saia-x')`: decodificando o `text`, o resultado é exatamente `'Oi, Fran! Tenho uma dúvida sobre a peça Saia & blusa #2 — 100% linho?: https://desapegos.cuponsdafran.com.br/peca/saia-x'`;
  - `whatsappNumber()`: com env `'+55 (71) 98897-7320'` → `'5571988977320'`; com `''` ou ausente → `null` (use `vi.stubEnv`).
- [ ] **Step 2: Rodar** e ver FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar.** Esperado: PASS.
- [ ] **Step 5: Commit** `feat: WhatsApp link helpers`.

### Task 5: Identidade nova (tokens, fontes, utilitários)

**Files:**
- Modify: `src/app/globals.css`, `src/app/layout.tsx`

**Interfaces:**
- Produces os tokens de cor que as tarefas seguintes usam: `cream` (#FAF7F2, fundo), `paper` (superfície clara), `well` (fundo de foto), `ink` (#302824), `ink-soft` (secundário, ≥ 4,5:1 sobre cream), `line`, **`wine` (#782D40)**, `wine-ink` (texto sobre wine, branco ou cream), `mark` (tom claro de vinho para destaque com texto `ink`, ≥ 4,5:1), `accent` (erro), `success`, `scrim`. Mantém os nomes atuais para o painel não quebrar; o painel herda a paleta nova sem mudar de layout (decisão do controlador).
- Produces as fontes `--font-sans` (Instrument Sans) e `--font-display` (Fraunces); o utilitário `display` deixa de usar caixa alta (direção B); o `caps` sobe para ≥ 13 px. O `mark` (marca-texto amarelo) passa a ser destaque em vinho no texto, sem fundo, ou é removido onde não fizer sentido.
- `themeColor` do viewport passa para `#FAF7F2`.

- [ ] **Step 1: Implementar** os valores (escolhas finas de tom e escala tipográfica com a skill `impeccable`, a partir da opção B do mockup). Calcular e anotar no comentário do `@theme` o contraste WCAG de `ink`, `ink-soft`, `wine` e do texto sobre `wine` e sobre `mark`.
- [ ] **Step 2: Verificar:** `npx tsc --noEmit`, `npx vitest run`, `CIRCLE_NODE_TOTAL=2 npx next build`. Esperado: tudo passa.
- [ ] **Step 3: Commit** `feat: new visual identity tokens and fonts (Fraunces + Instrument Sans)`.

### Task 6: Topo, catálogo na página inicial, abas, cards, "Fale comigo" e rodapé

**Files:**
- Modify: `src/components/loja/Header.tsx`, `ProductCard.tsx`, `StatusBadge.tsx`, `FiltersSheet.tsx`, `Footer.tsx`, `src/app/(loja)/page.tsx`, `src/app/(loja)/layout.tsx`
- Create: `src/components/loja/BrandTabs.tsx`, `src/components/loja/WhatsAppButton.tsx`, `src/components/loja/StoreIntro.tsx` (apresentação + "Sobre a Fran" + "Como funciona")

**Interfaces:**
- Consumes: `catalogHref`, `activeBrandTab`, `hasActiveFilters`, `getBrandCounts` (Task 3); `listStorefront`, `parseFilters`; `whatsappNumber`, `generalWhatsappHref` (Task 4); `BRANDS` (Task 1).
- Produces: `<WhatsAppButton />` (client; usa `usePathname` e não renderiza em `/peca/*`, `/sacola`, `/checkout`, nem sem número). O `layout.tsx` da loja renderiza o botão e reserva espaço no fim do `<main>` (ex.: `pb-24`) para ele nunca cobrir o último card.

Comportamento (detalhes no spec, seções "Topo", "Página inicial", "WhatsApp"):
- Header: nome em Fraunces, sacola (`CartCount`); busca `form action="/"` com `role="search"`, `name="q"`, placeholder "Buscar peça ou marca", que preserva os outros filtros como hidden inputs (como o form atual de `/pecas`). No celular, a busca fica numa segunda linha; a partir de `sm`, na mesma linha.
- `/` lê `searchParams`. Sem filtro ativo (`hasActiveFilters` falso): mostra `StoreIntro` (só o título e a frase) acima das abas. Com filtro: não mostra. Depois vêm abas, a linha de controle (contagem total, "Limpar filtros" quando há filtro, Filtrar, Ordenar), a grade com 24 por página, a paginação (do `/pecas` atual, com `catalogHref`) e, só sem filtro, "Sobre a Fran" e "Como funciona" depois da grade.
- `BrandTabs`: `<nav aria-label="Marcas">` com links (`catalogHref(f, { marca: [b], pagina: 1 })`; "Todas" = `marca: []`), `aria-current="page"` na ativa (`activeBrandTab`), pílula vinho cheia na ativa, rolagem horizontal no celular com a ativa visível (`scrollIntoView` no carregamento só se estiver fora da área visível), só as marcas com contagem > 0 (mais "Todas").
- `FiltersSheet`: sai o grupo Marca; entra o grupo **Categoria** de escolha única (rádios estilizados como os chips, mais a opção "Todas"), escrevendo `categoria`. `listingUrl` usa a base `/` e continua preservando `q`, `ordem` e `marca`. `SheetFilters` troca `marca: Brand[]` por `categoria: Category | ''`.
- Estados vazios: sem filtro e 0 peças → mensagem "Peças novas toda semana. Acompanhe no @desapegosfrancalheira", com link para `NEXT_PUBLIC_INSTAGRAM_URL`, no lugar da grade; menos de 6 peças sem filtro → grade e a mesma mensagem abaixo; com filtro e 0 → "Nenhuma peça com esses filtros" + "Limpar filtros".
- Card (opção B): foto 3:4 `object-cover`; selo "Com etiqueta" quando `condition === 'nova_com_etiqueta'` e o status é disponível; selos "Reservada"/"Vendida" como hoje (vendida esmaecida); marca em vinho (caps), nome, "Tam. X · Estado" (rótulos de `SIZE_LABELS` e `CONDITIONS`), preço em Fraunces (`Price`, que mantém o preço anterior real quando existe). `ProductCardItem` ganha `condition: Condition`.
- "Sobre a Fran": rascunho curto em primeira pessoa (2 ou 3 frases, sem inventar números ou fatos além de "criadora de conteúdo de moda", das marcas e de "peças do meu closet"), com link "@fran.calheira no Instagram". Marque o texto com um comentário `// TEXTO PARA REVISÃO DO ARTHUR`.
- "Como funciona": envio pelos Correios (PAC ou SEDEX, frete calculado pelo CEP); pagamento pelo Mercado Pago (sem citar Pix); reserva de `RESERVE_MINUTES` minutos enquanto paga; a frase de trocas exata.
- Rodapé: "Instagram dos desapegos" (`NEXT_PUBLIC_INSTAGRAM_URL`) e o link "Cupons da Fran", com o visual novo.
- `metadata` de `/`: descrição sem citar Pix: "Peças únicas do closet da Fran: Farm, Dress To, Renner, Riachuelo e C&A. Compre pelo site e receba pelos Correios."

- [ ] **Step 1:** Ler o mockup B e o spec; implementar com a skill `impeccable`.
- [ ] **Step 2: Verificar** `npx tsc --noEmit`, `npx vitest run`, build. Banco local com seed (`scripts/dev-seed.sql`; acrescente peças locais com `dressto`, `nova_com_etiqueta`, reservada e vendida se faltarem) e `next start`. No navegador (390×844 e 1280×800): busca "farm" e "vestido farm", cada aba, Filtrar com categoria, Ordenar, Limpar filtros, `/pecas?marca=farm,renner` (redireciona, sem aba acesa), loja vazia (banco local sem peças), "Fale comigo" com `NEXT_PUBLIC_WHATSAPP_NUMBER=5571988977320` (href correto, não cobre o último card). Screenshots em `.superpowers/sdd/2026-10-29-redesign/shots/task-6/`.
- [ ] **Step 3: Commit** `feat: storefront home as catalog with brand tabs, search, WhatsApp and new cards`.

### Task 7: Página da peça

**Files:**
- Modify: `src/app/(loja)/peca/[slug]/page.tsx`, `src/components/loja/Gallery.tsx`, `src/lib/db/storefront-sql.ts`, `src/lib/db/storefront-sql.test.ts`
- Create: `src/components/loja/PhotoViewer.tsx` (ampliação)

**Interfaces:**
- Produces: `listRelated(sql, p: { id: string; category: Category; brand: Brand }, limit = 4): Promise<StorefrontItem[]>`: só peças disponíveis (`display_status = 'available'`), sem a própria, ordenadas por mesma categoria primeiro, depois mesma marca, depois as mais novas.
- Consumes: `whatsappNumber`, `productWhatsappHref` (Task 4); `siteUrl()` de `src/lib/config.ts` para a URL absoluta da peça; `ProductCard` (Task 6).

- [ ] **Step 1: Teste que falha** `listRelated`: com a peça-alvo (vestidos/farm), um vestido renner, uma blusa farm, uma blusa cea, um vestido vendido e um rascunho → retorna `[vestido renner, blusa farm, blusa cea]`, sem a própria peça, o vendido e o rascunho; `limit` respeitado.
- [ ] **Step 2: Rodar** e ver FAIL; **Step 3:** implementar `listRelated`; **Step 4:** PASS.
- [ ] **Step 5: Página** conforme `pagina-peca.html` e o spec: "← Voltar para as peças" (para `/`); galeria 3:4 com pontinhos e miniaturas; botão "Ampliar" que abre o `PhotoViewer` (`<dialog>` modal, fundo `ink`, contador "n / total", × para fechar, deslizar e setas ←/→, Esc fecha, foco volta ao botão que abriu, rolagem da página travada como no `FiltersSheet`); com 0 foto, sem ampliação; com 1 foto, sem pontinhos nem miniaturas. Marca em vinho, título, preço, chips de tamanho e estado. "Adicionar à sacola" (`AddToCartButton`, com os estados reservada e vendida atuais e a barra fixa no celular atual). "Tirar dúvida sobre esta peça" (link `productWhatsappHref(n, p.title, siteUrl() + '/peca/' + p.slug)`, `target="_blank" rel="noopener"`, só com número). "Peça única · reservada por 30 min enquanto você paga" (usar `RESERVE_MINUTES`). Seções: "Sobre a peça" (descrição), "Medidas" (só as preenchidas; sem nenhuma, a seção some), "Envio e pagamento", "Trocas" (frase exata), "Você também pode gostar" (`listRelated`; com 0, a seção some). Links de categoria e marca apontam para `/?categoria=…` e `/?marca=…`.
- [ ] **Step 6: Metadata:** manter o `openGraph` atual (foto de capa) e garantir que a descrição tenha o preço (já tem, via `formatBRL`); trocar "Peça única do closet da Fran." apenas se o texto novo for igual em sentido.
- [ ] **Step 7: Verificar** tsc, vitest, build e navegador local (peça com 5 fotos, 1 foto, sem foto, sem medidas, reservada, vendida; ampliação no celular e no computador; teclado). Screenshots em `shots/task-7/`.
- [ ] **Step 8: Commit** `feat: product page with zoom viewer, sections, WhatsApp question and related pieces`.

### Task 8: Sacola, checkout e pedido no visual novo

**Files:**
- Modify: `src/components/loja/CartView.tsx`, `CheckoutForm.tsx`, `OrderSummary.tsx`, `Price.tsx`, `src/components/ui/Button.tsx`, `src/app/(loja)/pedido/[code]/page.tsx`, `src/app/(loja)/sacola/page.tsx`, `src/app/(loja)/checkout/page.tsx`

Só classes, marcação de apresentação e textos estáticos de título. **Não mudar:** handlers, estados, validação, mensagens de erro, chamadas de API, chaves de `localStorage`, aviso de "pagamento em andamento", redirecionamento ao Mercado Pago, `OrderRefresher`, `ClearCartOnPaid`. O `Button` ganha a variante principal em vinho (`bg-wine text-wine-ink`); o painel também usa `Button`, e herda isso.

- [ ] **Step 1: Implementar** com a skill `impeccable`.
- [ ] **Step 2: Verificar** `npx vitest run` (os testes de checkout e pedido continuam iguais), tsc e build. No navegador local: sacola com 2 peças, uma que saiu; checkout com erro de CEP e erro de campo; resposta 200 interceptada como nas tarefas antigas (sem chamar o Mercado Pago); pedido pendente, pago e expirado. Screenshots em `shots/task-8/`.
- [ ] **Step 3: Commit** `feat: cart, checkout and order pages in the new identity`.

### Task 9: Prévia ao compartilhar

**Files:**
- Create: `src/app/(loja)/opengraph-image.tsx` (e `alt` exportado)
- Modify: `src/app/(loja)/page.tsx` (`metadata.openGraph` com título e URL)

- [ ] **Step 1: Implementar** a imagem 1200×630 com `ImageResponse` (consultar `node_modules/next/dist/docs` para a API de `opengraph-image` no Next 16): fundo `#FAF7F2`, "Desapegos da Fran" em Fraunces (carregar a fonte do Google conforme a documentação), "Do meu closet para o seu" com "para o seu" em `#782D40`. Sem foto de pessoa.
- [ ] **Step 2: Verificar** no build local: `curl -s -o og.png -w "%{http_code} %{content_type}" http://localhost:3000/opengraph-image` → `200 image/png`; abrir a imagem. O HTML de `/` tem `og:image` absoluto (`NEXT_PUBLIC_SITE_URL`). O HTML de `/peca/<slug>` continua com `og:image` da foto e com o preço em `og:description`.
- [ ] **Step 3: Commit** `feat: share preview image for the store`.

### Task 10: Migration em produção, preview e entrega (controlador)

Executada pelo agente principal, não por subagente.

- [ ] **Step 1:** `npm run db:migrate` (aplica `0004_dressto.sql` no Supabase; aprovado pelo Arthur junto com o spec). Conferir com uma consulta que a constraint aceita `dressto` e que a contagem de peças e pedidos não mudou.
- [ ] **Step 2:** Pôr `NEXT_PUBLIC_WHATSAPP_NUMBER=5571988977320` no `.env.local` e na Vercel (Preview **e** Production, para o próximo deploy de produção não sair sem ele).
- [ ] **Step 3:** `vercel deploy --target preview` e mover o alias `desapegos-da-fran-preview.vercel.app`. Atenção: as variáveis de Preview ainda têm `ME_ENV=sandbox` e o token MP de teste, mas o banco é o de produção. **Não** comprar nem gerar etiqueta pelo preview.
- [ ] **Step 4:** Conferir no preview, com os dados reais (sem criar peças): busca, abas, filtros, ordenação, os dois links do WhatsApp (número e texto decodificados), prévia do link (`og:image` 200), em 390×844 e 1280×800, com screenshots.
- [ ] **Step 5:** Atualizar `AGENTS.md` (a regra de identidade visual passa a apontar para o spec do redesign) e `STATE.md`. Commit.
- [ ] **Step 6:** Entregar ao Arthur: o link do preview, as screenshots, o que mudou e o que ele precisa preencher ou revisar (texto "Sobre a Fran", foto opcional, CDC, Pix, compra real). **Não** rodar `vercel deploy --prod` sem a autorização dele.
