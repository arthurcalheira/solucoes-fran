# Desapegos da Fran — design

Data: 2026-09-26 · Status: aguardando revisão

## Objetivo

Loja online para a Fran vender as roupas do Instagram de desapegos (Farm, Renner, Riachuelo, C&A). Dois lados:

- **Vitrine** — a compradora navega por categoria/marca, filtra, monta uma sacola e paga no site.
- **Painel** — a Fran (e o Arthur) cadastram peças, acompanham pedidos e geram etiquetas.

Sucesso = a compradora que chega pelo Instagram consegue comprar uma ou várias peças sozinha, pelo celular, com frete Correios calculado e pagamento Pix/cartão; a Fran só separa, imprime etiqueta e posta.

Premissas: toda peça é única (estoque 1); volume de dezenas de peças/mês; público mulheres 25-50 vindo do Instagram, majoritariamente no celular.

## Decisões

| Tema | Decisão |
|---|---|
| Compra | Checkout completo no site |
| Pagamento | Mercado Pago Checkout Pro (redireciona ao MP). Só Pix e cartão; **boleto desativado** (`excluded_payment_types: ticket`) |
| Frete | Correios (PAC e SEDEX) cotados via **Melhor Envio** — a API oficial dos Correios exige CNPJ + contrato |
| Etiqueta | Gerada no nosso painel via API do Melhor Envio, paga com o saldo da Fran; postagem em agência dos Correios |
| Conta da compradora | Não existe — compra como visitante |
| Acesso ao painel | Só Fran e Arthur (lista fechada, sem cadastro aberto) |
| Endereço | `desapegos.cuponsdafran.com.br`, projeto Vercel próprio, separado do `cuponsdafran` |
| Hospedagem | Vercel **Hobby** — decisão consciente do Arthur. Risco registrado: os termos do Hobby proíbem uso comercial; se a Vercel suspender, a saída é Vercel Pro (~US$ 20/mês) |
| Vendidas | Continuam na vitrine por 7 dias com selo "vendida" |
| Visual | Mesma identidade do Cupons da Fran; trabalho visual feito com a skill `impeccable` na implementação |
| Pix pago após reserva vencida | **Pendente — Arthur vai perguntar à Fran** (ver Conflito) |

## Arquitetura

Um app **Next.js** (App Router, TypeScript) com duas áreas:

- **Vitrine** (pública): home, listagem por categoria/marca, busca, página da peça, sacola, checkout, retorno do pagamento, acompanhamento do pedido.
- **Painel** (`/painel`, autenticado): peças, pedidos, configurações.

Serviços:

- **Supabase** — Postgres, Storage (fotos), Auth (login do painel).
- **Mercado Pago** — cria preferência de pagamento; webhook de pagamento; API de estorno (só se a Fran optar).
- **Melhor Envio** — cotação no checkout; compra/geração/impressão de etiqueta no painel; webhook de status (postado, entregue). Conexão via OAuth, tokens guardados no banco e renovados pelo refresh token.
- **Resend** — e-mails transacionais.

Toda escrita e toda chamada a serviço externo passa pelo servidor (Route Handlers / Server Actions). O navegador só lê peças publicadas.

## Dados

**products**
- `id`, `slug`, `title`, `brand` (farm, renner, riachuelo, cea, outras), `category` (vestidos, blusas, saias, calcas, shorts, macacoes, casacos, acessorios), `size` (PP/P/M/G/GG ou 34–46), `condition` (nova_com_etiqueta, nova_sem_etiqueta, seminova)
- `price_cents`, `original_price_cents` (opcional), `description`, `measurements` (json: busto, cintura, comprimento — opcionais)
- `weight_g`, `height_cm`, `width_cm`, `length_cm` — nulos = usa o padrão da categoria
- `status` (draft, available, reserved, sold, hidden), `reserved_until`, `reserved_order_id`, `sold_at`, `created_at`, `updated_at`

**product_photos** — `product_id`, `storage_path`, `position` (0 = capa). Máx. 6 por peça.

**orders**
- `id`, `code` (ex.: `DF-4821`, único, usado no link de acompanhamento)
- compradora: `name`, `email`, `cpf`, `phone`, endereço (`cep`, `street`, `number`, `complement`, `district`, `city`, `state`)
- `shipping_service` (pac, sedex), `shipping_service_id` (Melhor Envio), `shipping_cents`, `subtotal_cents`, `total_cents`, `package` (json: peso e dimensões usados na cotação)
- `status` (pending_payment, paid, conflict, label_generated, posted, delivered, expired, cancelled, refunded)
- `mp_preference_id`, `mp_payment_id`, `me_shipment_id`, `tracking_code`, `label_url`
- `created_at`, `paid_at`, `posted_at`, `delivered_at`

**order_items** — `order_id`, `product_id`, `price_cents` (preço no momento da compra), `title` (snapshot).

**settings** (linha única) — endereço de origem dos envios, pesos/dimensões padrão por categoria, tokens OAuth do Melhor Envio (criptografados ou só acessíveis pela service role), e-mails com acesso ao painel.

Pesos padrão iniciais (a Fran ajusta nas configurações): vestidos 400 g, blusas 200 g, saias 250 g, calças 500 g, shorts 200 g, macacões 450 g, casacos 700 g, acessórios 150 g. Caixa padrão 30×20×10 cm.

## Fluxo de compra

1. **Sacola** — lista de IDs no `localStorage`. Ao abrir a sacola e ao entrar no checkout, o servidor confere a disponibilidade e a sacola remove/avisa peças que saíram.
2. **Checkout** — dados da compradora + CEP. O servidor soma os pesos das peças, monta o pacote e cota no Melhor Envio filtrando só Correios PAC e SEDEX. Mostra preço e prazo de cada um.
3. **Pagar** — numa transação no banco:
   - reserva todas as peças: `UPDATE products SET status='reserved', reserved_until=now()+30min, reserved_order_id=… WHERE id IN (…) AND (status='available' OR (status='reserved' AND reserved_until < now()))`. Se o número de linhas afetadas for menor que o de peças, desfaz e informa quais peças foram pegas.
   - recalcula subtotal e frete no servidor (nunca confia em valores do navegador); o frete é cotado de novo nesse momento.
   - cria o pedido `pending_payment`.
   Em seguida cria a preferência no Mercado Pago com `external_reference = order.id`, boleto excluído, expiração da preferência e do Pix em 30 min, `back_urls` para a página de retorno, e redireciona.
4. **Webhook Mercado Pago** — valida a assinatura, busca o pagamento na API do MP pelo ID (não confia no corpo da notificação) e processa de forma idempotente (mesmo `mp_payment_id` duas vezes não repete efeito):
   - `approved` e reserva ainda pertence ao pedido → pedido `paid`, peças `sold` com `sold_at`, e-mail de confirmação para a compradora e aviso de venda para a Fran.
   - `approved` mas alguma peça já foi vendida a outro pedido → pedido `conflict` (ver abaixo).
   - `rejected`/`cancelled`/expirado → pedido `expired`, libera as peças ainda reservadas por ele.
5. **Página de retorno** — mostra o status real consultando o pedido (o webhook pode chegar depois do redirecionamento; a página atualiza sozinha por alguns segundos).
6. **Reserva vencida sem pagamento** — não depende de cron (Hobby limita cron). A vitrine e a etapa de reserva tratam `reserved` com `reserved_until < now()` como disponível. O status é normalizado quando alguém toca a peça.

**Conflito** (Pix pago depois de a reserva vencer e a peça ter sido vendida a outra pessoa): comportamento padrão até a Fran decidir — pedido entra como `conflict`, destacado no topo dos pedidos, e a Fran recebe e-mail. No detalhe do pedido ela tem o botão "estornar" (API de estorno do MP) e os dados da compradora para combinar outra solução. Se a Fran preferir estorno automático, basta chamar o estorno no próprio webhook.

## Vitrine

Celular primeiro.

- **Home** — novidades, atalhos de categoria e de marca.
- **Listagem** — grade de 2 colunas no celular; filtros (tamanho, marca, estado, faixa de preço) numa folha que sobe de baixo; ordenação por novidades ou preço; busca por texto no título/descrição. Mostra `available`, `reserved` e `sold` com `sold_at` nos últimos 7 dias.
- **Página da peça** — carrossel de fotos, preço com original riscado, tamanho, estado, medidas, descrição, "adicionar à sacola". Reservada: "alguém está finalizando a compra desta peça". Vendida: selo e botão desativado.
- **Compartilhamento** — cada peça tem URL própria (`/peca/<slug>`) com Open Graph usando a foto de capa, para story e bio.
- **Acompanhamento** — `/pedido/<code>`: status e rastreio, sem CPF nem endereço.

## Painel

Funciona bem no celular e no computador.

- **Login** — Supabase Auth, e-mail e senha; cadastro público desativado; acesso liberado só para os e-mails da lista em `settings` (Fran e Arthur). Proteção verificada no servidor em cada rota do painel.
- **Peças** — lista com busca e filtro por status. Nova/editar: fotos pela câmera ou galeria, até 6, arrastar para reordenar; compressão no navegador (lado maior ~1600 px, WebP) antes do upload; campos com listas de escolha; salvar como rascunho ou publicar. Ações: duplicar, ocultar, marcar como vendida fora do site.
- **Pedidos** — lista por status, conflitos no topo. Detalhe: peças, compradora, endereço, frete escolhido, valores.
  - **Gerar etiqueta** — insere o envio no carrinho do Melhor Envio, compra com o saldo, gera e abre o PDF para imprimir; grava `me_shipment_id`, `tracking_code`, `label_url`; status `label_generated`; e-mail de rastreio para a compradora. Saldo insuficiente → mensagem com link para recarregar no Melhor Envio.
  - **Postado / entregue** — automáticos pelo webhook do Melhor Envio (assinatura `X-ME-Signature` HMAC-SHA256 verificada). Funciona porque as etiquetas são geradas pelo nosso app — etiqueta criada no site do Melhor Envio não dispara o webhook. Botão manual "marquei como postado" como reserva.
- **Configurações** — conectar conta Melhor Envio (OAuth), endereço de origem, pesos/dimensões padrão por categoria.

## E-mails (Resend)

- Compradora: pedido confirmado (itens, total, link de acompanhamento); etiqueta gerada (código de rastreio).
- Fran: nova venda paga; pedido em conflito.

Remetente num endereço do domínio `cuponsdafran.com.br` (exige registros DNS de verificação no Resend).

## Visual

Mesma identidade do Cupons da Fran (site em Astro): fontes **Montserrat** (texto) e **Instrument Serif** (títulos), fundos creme/neutros quentes, tokens de cor por CSS variables. Na implementação, extrair os tokens do código-fonte do Cupons da Fran se estiver acessível, senão do CSS publicado. O trabalho de interface usa a skill `impeccable`.

## Segurança e erros

- Preço, frete e total sempre recalculados no servidor.
- Webhooks: Mercado Pago (assinatura `x-signature` + consulta à API) e Melhor Envio (`X-ME-Signature`); processamento idempotente.
- RLS no Supabase: leitura pública só de peças não-rascunho/não-ocultas e suas fotos; todo o resto só via service role no servidor.
- CPF e endereço só no painel.
- Falha na cotação do Melhor Envio → mensagem clara com "tentar de novo". Falha ao criar preferência no MP → libera a reserva e informa.
- Segredos só em variáveis de ambiente da Vercel e `.env.local` (fora do git).

## Testes

- **Automáticos** (lógica crítica): reserva atômica e concorrência (duas reservas da mesma peça), expiração de reserva, webhook repetido, pagamento aprovado após reserva vencida (conflito), cálculo de subtotal/frete/total, montagem do pacote por pesos padrão.
- **Ponta a ponta no sandbox**: compra completa com Mercado Pago de teste e Melhor Envio sandbox (cotação → pagamento → webhook → etiqueta → webhook postado/entregue) antes de trocar para credenciais reais.
- **Navegador**: vitrine e painel em largura de celular e de computador.

## Fora do escopo (primeira versão)

Conta da compradora, favoritos, cupom de desconto, promoções, retirada em mãos, outras transportadoras, boleto, pagamento transparente, notificação por WhatsApp.

## O que a Fran/Arthur precisam providenciar

- Conta Mercado Pago da Fran (credenciais de produção e de teste).
- Conta Melhor Envio da Fran com saldo; criar o aplicativo na área de desenvolvedor (client id/secret) e cadastrar a URL do webhook.
- Conta Supabase e conta Resend.
- Acesso ao provedor de DNS do `cuponsdafran.com.br` (CNAME do subdomínio + registros do Resend).

## Fontes consultadas

- API Preço/Prazo dos Correios exige contrato: https://www.correios.com.br/atendimento/developers/manuais/manual-api-preco-1
- Webhooks Melhor Envio: https://docs.melhorenvio.com.br/docs/webhooks
- Expiração no Checkout Pro: https://www.mercadopago.com.br/developers/en/docs/checkout-pro/additional-settings/expiration-date
- Excluir meios de pagamento: https://www.mercadopago.com.br/developers/pt/docs/checkout-pro/additional-settings/payment-methods

Não confirmado: taxas atuais do Mercado Pago por meio de pagamento; se postagem de etiqueta Melhor Envio é aceita igualmente em agências franqueadas (AGF) — verificar na primeira postagem.
