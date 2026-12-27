# Redesign da vitrine — preview no ar (2026-10-30), aguardando aprovação do Arthur
- Tarefas 1–9 do plano implementadas, revisadas uma a uma e pela revisão geral (com rodada de correções). Branch `feat/redesign`, 301 testes, build ok. Ledger com todas as decisões: `.superpowers/sdd/2026-10-29-redesign-vitrine/progress.md`; prints por tarefa em `.superpowers/sdd/2026-10-29-redesign/shots/`.
- Feito (2026-10-30, autorizado pelo Arthur): `0004_dressto.sql` aplicada em produção (check de marca aceita `dressto`; 1 peça e 1 pedido, sem mudança). Preview `desapegos-da-fran-j908u97uv` com alias `desapegos-da-fran-preview.vercel.app`; conferido: rotas 200, `/pecas` 308, link do WhatsApp com número e texto certos, og:image 200, sem rolagem lateral em 390 px. Prints em `shots/preview/`. A loja não tem peça visível, então grade, abas e página da peça só foram conferidas no banco local (tarefas 6–7).
- Falta: aprovação do Arthur → `NEXT_PUBLIC_WHATSAPP_NUMBER` em Production + `vercel deploy --prod` (ambos com autorização) → merge de `feat/redesign` em `main` e apagar o workspace SDD do plano.
- Decisões que o Arthur deve conhecer: "Fale comigo" some enquanto a lista de peças está na tela (abaixo de 1400 px); no celular a foto da peça ocupa a largura toda e o botão de comprar fica logo abaixo; topo não é fixo no celular; o painel herdou as cores/botões novos.

# Redesign da vitrine (2026-10-29) — histórico
- Branch `feat/redesign` (a partir do `main`). Spec aprovado: `docs/superpowers/specs/2026-10-29-redesign-vitrine-design.md` (direção B: Fraunces + Instrument Sans, #FAF7F2 / #302824 / vinho #782D40; abas de marca; busca por marca; WhatsApp 5571988977320; página da peça com ampliação; sacola/checkout/pedido no visual novo; prévia de link). Plano: `docs/superpowers/plans/2026-10-29-redesign-vitrine.md` (10 tarefas).
- Arthur aprovou a migration `0004_dressto.sql` em produção (só alarga o check de marca). Entrega = preview para revisão; produção só com autorização.
- Pendências do Arthur: texto "Sobre a Fran", foto opcional, CDC (sem troca), Pix na conta real, compra real de teste (DF-MFMZHR expirou sem pagar; a única peça, "teste", está oculta).
- Mockups (git-ignored): `.superpowers/brainstorm/1548-1793303984/content/`.

# Estado — 2026-10-10

## Onde estamos
- `main` avançado (fast-forward) até `feat/loja` em 2026-10-22; trabalho novo segue no `main` ou em branch nova. Sem remoto git. Tasks 1–14 do plano (`docs/superpowers/plans/2026-09-26-desapegos-da-fran.md`) implementadas e revisadas uma a uma por subagente; revisão geral do branch feita (0 críticos) e a rodada única de correções pós-revisão aplicada e re-revisada (F1–F10 ok). 280 testes passando, `tsc` e `next build` limpos.
- Falta só a **Task 15**: infra real (Supabase, Mercado Pago teste, Melhor Envio sandbox, Resend), deploy de preview na Vercel e compra de ponta a ponta no sandbox. Depende de credenciais do Arthur (lista abaixo).
- Ledger completo (decisões, achados adiados, screenshots): `.superpowers/sdd/2026-09-26-desapegos-da-fran/progress.md` (git-ignored; manter até fechar a Task 15).

## Como rodar localmente
- `node --liftoff-only scripts/dev-db.mjs` (Postgres local em 54329, com seed) e `npm run build && npm start` (`next dev` estoura a memória desta máquina). Painel não abre sem Supabase.
- Testes: `npx vitest run` (serial, PGlite; se o worker morrer com OOM, rodar de novo). Build: `CIRCLE_NODE_TOTAL=2 npx next build` se faltar memória.
- O schema já foi aplicado no Supabase real (2026-10-09): mudança de schema daqui em diante é migration nova (`0004_…`), não edição da `0001_schema.sql`. `.devdb` local foi alterado de forma aditiva.

## Task 15 — andamento (2026-10-10)
O Arthur faz um passo manual por vez; eu confiro cada um antes de passar o próximo.
- Feito: projeto Supabase conectado (região us-east-1), migrations 0001–0003 aplicadas, RLS/grants conferidos (chave pública recebe 401), bucket `fotos` público, concorrência real conferida (duas compras simultâneas da mesma peça → uma só passa), logins da Fran e do Arthur criados e testados (senhas em `.env.senhas-painel`, fora do git), e-mails de admin/aviso no `.env.local`, `maxDuration` do checkout em 60, cadastro público desligado (`disable_signup = true` conferido pela API).
- Feito: painel verificado no navegador contra o Supabase real, 7/7 (login, configurações, peça com upload de foto assinado, vitrine, ações); dados de teste apagados, banco remoto e bucket vazios. Relatório em `.superpowers/sdd/2026-09-26-desapegos-da-fran/task-15-painel-report.md`.
- Feito: Mercado Pago — aplicação Checkout Pro com a **API de Preferences** (o código usa `/checkout/preferences` + `/v1/payments`, não a API de Orders); `MP_ACCESS_TOKEN` validado (`/users/me` 200, conta marcada `test_user`, prefixo `APP_USR-` = credencial de conta de teste, sem dinheiro real). Falta um comprador de teste para a compra de ponta a ponta.
- Feito: projeto Vercel `desapegos-da-fran` criado e linkado (time `arthurcalheira`, framework Next.js, região iad1); variáveis preenchidas enviadas só para **Preview**, com `NEXT_PUBLIC_SITE_URL=https://desapegos-da-fran-preview.vercel.app` (alias planejado, ainda não criado). Production não tem variável nenhuma.
- Decisão do Arthur (2026-10-17): opção A. Ele desligou a "Vercel Authentication" do projeto; testes de sandbox rodam no alias `https://desapegos-da-fran-preview.vercel.app`.
- Vercel promove a produção todo deploy feito enquanto o projeto não tem produção (até com `--target preview`). Apaguei o primeiro acidental; o segundo (`desapegos-da-fran-3hqafgxdm`) ficou como produção de propósito, sem variáveis, respondendo 500 em `desapegos-da-fran.vercel.app` — só existe para os próximos deploys irem para preview. Será substituído no lançamento.
- Preview atual: `desapegos-da-fran-motsjulpm` com alias `desapegos-da-fran-preview.vercel.app`. `/sacola` e `/painel/login` 200; webhook do MP 500 por falta de `MP_WEBHOOK_SECRET` (esperado).
- Supabase pausou por inatividade em 2026-10-17 e foi restaurado pelo Arthur no mesmo dia: mesma `DATABASE_URL`, logins e bucket de volta, `disable_signup` true; vitrine do preview 200. 
- Feito (2026-10-17): app do Melhor Envio sandbox criado (callback no alias de preview); `ME_CLIENT_ID`/`ME_CLIENT_SECRET` aceitos pelo `/oauth/token` e enviados ao Preview; preview refeito (`desapegos-da-fran-7nub2lri3`, alias movido). Cada mudança de variável exige novo deploy + mover o alias.
- Feito (2026-10-17): Arthur preencheu o endereço de envio (Camaçari/BA) e conectou o Melhor Envio sandbox pelo painel do preview (tokens gravados; cotação real funcionando). Criei 2 peças TESTE direto no banco + Storage (`teste-vestido-midic787c4`, `teste-blusa-de-linho153167`, fotos geradas): vitrine, foto e `/api/frete` ok no preview (PAC R$ 36,79 / SEDEX R$ 75,72 para SP). Apagar antes do lançamento.
- Adiado a pedido do Arthur: cadastro de peça pelo celular (upload pela câmera/galeria e arraste por toque).
- Feito (2026-10-18): webhook do MP cadastrado (URL do preview, evento Pagamentos); `MP_WEBHOOK_SECRET` no Preview; aviso com assinatura certa passa a validação e consulta o MP (404 para id inventado), assinatura errada → 401. Preview atual `desapegos-da-fran-1l5x7p5qb`.
- **Compra de ponta a ponta adiada a pedido do Arthur (2026-10-19)** — fazer antes do lançamento. Achado: o checkout do MP recusa com "Uma das partes ... é de teste" quando o navegador está logado numa conta MP real; o comprador precisa estar logado como usuário de teste (conta "Comprador" já criada pelo Arthur) e o e-mail do formulário não pode ser de conta real. Checkout em si ok: preferência criada, cartão liberado, valor certo. Pix não aparece nos meios ativos da conta vendedora de teste: conferir na conta real da Fran. Pedidos de teste DF-Y2BZ8M, DF-GCB4L5, DF-VDJ25P cancelados.
- Feito (2026-10-19): Resend — conta, domínio `cuponsdafran.com.br` (região sa-east-1), API key de envio no `.env.local` e no Preview (deploy `desapegos-da-fran-5hhzj0jeb`). Registros TXT `resend._domainkey` e CNAMEs `send`/`rsend` publicados (conferidos em ns5.l4dns.com). DNS do domínio: domínio no Registro.br, nameservers l4dns (provedor do Arthur).
- Feito (2026-10-19): domínio verificado no Resend; e-mail de teste de `pedidos@cuponsdafran.com.br` chegou na caixa de entrada do Hotmail do Arthur.
- Feito (2026-10-19): `NEXT_PUBLIC_INSTAGRAM_URL=https://www.instagram.com/desapegosfrancalheira` no `.env.local` e no Preview; rodapé conferido (deploy `desapegos-da-fran-2v55991kf`).
- Decisão do Arthur (2026-10-19): B — pular a compra de sandbox e lançar, testando com compra pequena real autorizada por ele.
- Lançamento (pedir autorização): credenciais reais MP (Fran) e Melhor Envio produção, webhooks na URL final, CNAME `desapegos` no DNS l4dns, `vercel deploy --prod`, apagar peças/pedidos/fotos TESTE, keep-alive diário do Supabase grátis. DNS do domínio está em `ns5/ns6.l4dns.com` (não na Vercel); o domínio já recebe e-mail por `mail01.l4email.com` e tem SPF próprio — os registros do Resend vão no subdomínio `send` + DKIM `resend._domainkey`, sem mexer no MX/SPF da raiz.
- Lançamento em andamento (2026-10-22): `vercel.json` com cron diário em `/pecas` (keep-alive do Supabase; só roda em produção). Arthur ligou `desapegos.cuponsdafran.com.br` ao projeto e criou o CNAME no DNS l4dns (resolve; HTTPS ok, produção ainda sem variáveis → 500). Token real do MP validado (conta da Fran, sem `test_user`) e guardado em `MP_ACCESS_TOKEN_PROD` no `.env.local` (`MP_ACCESS_TOKEN` local ficou vazio; o de teste segue só na Vercel Preview). Webhook do MP em modo produção cadastrado na URL final. 
- **No ar (2026-10-22), autorizado pelo Arthur:** dados de teste apagados (0 pedidos/peças/fotos); variáveis de Production na Vercel com valores `_PROD` (MP real, app ME de produção, `ME_ENV=production`, `NEXT_PUBLIC_SITE_URL=https://desapegos.cuponsdafran.com.br`); `vercel deploy --prod` → `desapegos-da-fran-9y7fctsh0`. Conferido no domínio final: `/`, `/pecas`, `/sacola`, `/painel/login` 200, Instagram no rodapé, rota de conectar protegida, webhook assinado chega ao MP real (404 para id inventado).
- Feito (2026-10-22): Melhor Envio real conectado pelo painel do domínio final (conta da Fran; o ME exigiu escolher um ponto Pegaki no cadastro — sem efeito no site). Token real cota em produção (PAC R$ 27,59 / SEDEX R$ 60,59 Camaçari→SP) e é recusado no sandbox: o preview não gera mais etiqueta. Fran colocou saldo no ME (2026-10-22, não conferível pela API: escopo sem leitura de saldo).
- Próximo: Fran cadastra peças; compra pequena real do Arthur; conferir Pix na conta real; teste de cadastro pelo celular.
- Depois: Melhor Envio sandbox (client id/secret; callback e webhook dependem da URL escolhida acima), Resend (API key + DNS), Instagram; então webhooks e compra de ponta a ponta no sandbox.

## Credenciais que a Task 15 precisa (Arthur)
1. Supabase (grátis): URL, publishable key, secret key, pooler 6543 (`DATABASE_URL`) e 5432 (`DATABASE_URL_MIGRATIONS`); desligar signup em Auth.
2. Mercado Pago (conta da Fran): access token de **teste** + usuário comprador de teste; webhook e assinatura secreta configurados depois com a URL do preview.
3. Melhor Envio **sandbox**: client id/secret do app; callback = `NEXT_PUBLIC_SITE_URL` + `/api/melhor-envio/callback`; webhook `/api/webhooks/melhor-envio`.
4. Resend: API key; DNS do domínio `cuponsdafran.com.br` para enviar como `pedidos@…` (qual provedor?).
5. `ADMIN_EMAILS` (Fran + Arthur), `FRAN_NOTIFY_EMAIL`, `ME_CONTACT_EMAIL`, `NEXT_PUBLIC_INSTAGRAM_URL`.

## Checklist da Task 15 (além do roteiro do plano)
- Antes do deploy: subir `maxDuration` da rota `/api/checkout` para 60 (dois provedores lentos podem passar de 30 s).
- Supabase: `npm run db:migrate` (0001–0003), bucket `fotos` público, `node scripts/create-admin.mjs` para Fran e Arthur; dois checkouts simultâneos de verdade (locks); login real; upload de foto pelo navegador (CORS/content-type) e por iPhone (Safari pode mandar JPEG com nome .webp); arraste de fotos por toque num celular de verdade.
- Mercado Pago: Pix com expiração < 30 min — confirmar que o Checkout Pro oferece e aceita Pix 5–25 min depois de iniciada a reserva; resposta a estorno duplicado; pagamento extra (Pix + cartão) gera e-mail para a Fran; e-mails são reenviados só se o MP notificar de novo.
- Melhor Envio sandbox: nomes de status reais e momento em que o `tracking` aparece; texto real do erro de saldo (código casa `/saldo/i`); payload e assinatura do webhook; se o `state` volta no redirect de cancelamento do OAuth; dois toques simultâneos em "Gerar etiqueta" (lease no banco) e se o ME recusa um segundo checkout; `removeFromCart` real; com que frequência 3+ peças viram mais de um volume (pedido multi-volume: etiqueta no site do ME, sem rastreio automático).
- Vercel: duração das funções (fluxo de etiqueta = 6 chamadas ao ME); `ME_ENV=production` só junto com as credenciais reais do MP; Hobby não permite uso comercial (decisão do Arthur).
- Parar e pedir confirmação antes de: CNAME `desapegos.cuponsdafran.com.br`, `vercel deploy --prod`, credenciais reais.

## Decisões pendentes (Fran/Arthur)
- Estorno automático ou manual em pedido "conflito" (hoje: manual, no painel).
- Pagamento a mais (Pix + cartão): hoje avisa a Fran por e-mail para estornar no painel do MP (sem estorno automático).
- Teto de 2 pedidos aguardando pagamento por e-mail/CPF (proteção contra bot segurando estoque) — remover se incomodar.
- Instagram dos desapegos (rodapé).

## Adiados para depois do lançamento (não bloqueiam)
Lista completa no ledger. Destaques: avisar a Fran quando o Melhor Envio desconectar; reivindicação de e-mail de confirmação sem expiração; pedidos multi-volume sem rastreio automático; fotos nunca apagadas do Storage; `CheckoutForm.tsx`/`PhotoPicker.tsx` grandes; sem limite de taxa além do teto de pedidos pendentes.

## Próximo passo
Task 15 com as credenciais → depois `superpowers:finishing-a-development-branch` (merge de `feat/loja` em `main`).
