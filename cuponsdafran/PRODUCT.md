# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Mulheres de 25 a 50 anos interessadas em moda, chegando por duas vias: tráfego
pago (Google Ads apontando direto para a página da loja/promoção específica)
ou já seguidoras de @fran.calheira no Instagram (160k+ seguidores, perfil
6+ anos). O job a ser feito: copiar um código/cupom de vendedora e ir
comprar na loja parceira antes que a promoção acabe — decisão rápida, sessão
curta, geralmente no celular.

Base de seguidores herdada é "suja" (tráfego aleatório da era em que o
perfil só trabalhava com Farm). Objetivo atual do negócio é atrair lead
qualificado — quem realmente engaja e passa a seguir de fato — não só
vaidade de curtida/view.

## Product Purpose

14 landing pages de cupom (`cuponsdafran.com.br`), uma por loja parceira,
cada uma com o código de vendedora/cupom daquela loja e o link de destino.
Servem duas funções: (1) capturar cliques de campanhas de Google Ads e
converter em venda na loja parceira via código de afiliada; (2) redirecionar
quem já é seguidora para o grupo VIP de ofertas no WhatsApp e para o
Instagram, ampliando a base de seguidoras qualificadas.

Sucesso = a visitante copia o código certo e chega à loja certa (conversão
de venda/comissão), e secundariamente entra no grupo/segue o Instagram.

## Positioning

Não é cupom genérico de agregador — é o código pessoal de uma afiliada de
moda conhecida (@fran.calheira), com relação de confiança já estabelecida
com parte do público. O valor não é só desconto, é a curadoria: ela escolhe
as lojas, testa os códigos, e a audiência confia que o código dela funciona.

## Operating Context

- Tráfego principal: campanhas de Google Ads apontando para URLs específicas
  por loja (ex: `/oh-boy`, `/riachuelo`).
- Tag do Google Tag Manager (`GTM-K7SLTP9D`) precisa estar em toda página —
  é a base de qualquer medição de conversão hoje.
- Grupos de WhatsApp de ofertas por loja/conjunto de lojas — canal de
  retenção, fora de escopo como métrica de sucesso principal (ver
  Capabilities and Constraints).
- Instagram (@fran.calheira, e uma conta secundária @fran.na.farm) como
  canal cruzado a partir das páginas.
- Lojas parceiras atuais: Farm (+ Live/Farm Rio),
  Oh Boy, Animale, ZZ Mall, Dress To, Fábula, Off Premium,
  Le Lis, Riachuelo, Renner e C&A. Desativada em 2026-09-20 pela dona: Maria Filó
  (página fora do ar, redireciona para a home). Cada uma com seu próprio código/cupom
  e link de destino — dado de negócio real, não pode ser inventado ou aproximado.
- **C&A é exceção**: o cupom não funciona mais e a parceria virou link parametrizado
  do programa Minha C&A. A página dela não oferece código nenhum para copiar.
- `/cupons` é o hub que vai na bio do Instagram: lista seis das lojas (Farm, Dress To,
  Live, Riachuelo, C&A, Renner) mais os grupos de ofertas, com um assistente de busca
  que roteia a visitante para a loja certa. A seleção de seis é curadoria da dona.

## Capabilities and Constraints

- Site estático (Astro), sem backend — todo o conteúdo (código, links,
  textos) vive em `src/data/pages.mjs`; componentes compartilhados renderizam
  os dados por página.
- Nenhum link de destino, código de cupom ou tag de rastreamento pode mudar
  sem confirmação explícita — são dados de negócio ativos (tráfego pago
  rodando de verdade). Um dos códigos (`/offpremium`) já teve um bug real de
  atribuição corrigido durante a migração; outro (`/mariafilo`) tem uma
  inconsistência de UTM sinalizada no código, aguardando confirmação do
  negócio antes de qualquer ajuste.
- WhatsApp/grupo de ofertas é canal de retenção, não KPI de conversão
  principal — não tratar custo-por-entrada-no-grupo como métrica de sucesso
  a menos que a dona do negócio reabra o assunto.
- Origem: migração 1:1 do Builderall Cheetah (builder fechado, sem API),
  já concluída e testada (24 testes automatizados cobrindo conteúdo e
  links). Este PRODUCT.md marca o início da fase de design visual —
  a fase de conteúdo/estrutura está pronta e não deve ser refeita.

## Brand Commitments

Ainda não há identidade visual formal — o site atual é um template genérico
do Builderall (foto de produto/hero, paleta teal/roxo sem sistema definido).
Fotos oficiais da Fran (e as capturas do site atual do Builderall, para
referência) serão enviadas pela dona do negócio depois — **deixar espaço
reservado para imagem/foto no design em vez de usar placeholder genérico ou
gerar imagem sintética da pessoa**. Nome do negócio: "Cupons da Fran" /
perfil @fran.calheira.

## Evidence on Hand

- Conteúdo real de todas as 14 páginas (textos, códigos, links) já
  capturado e migrado — ver `src/data/pages.mjs`.
- Screenshot do site atual (Builderall) disponível como referência do
  layout "hero com foto" (não como identidade a preservar — está em fase de
  redesign, tratar como anti-referência/evidência do que existia, não como
  alvo visual).
- **Ausência a não inventar:** nenhuma foto oficial da Fran, logo, ou guia
  de marca formal existe no repositório ainda — aguardando envio. Não gerar
  foto sintética da pessoa nem inventar um logo definitivo.

## Product Principles

1. Confiança e curadoria pessoal acima de volume de desconto — o design deve
   reforçar "é a Fran garantindo esse código", não parecer agregador anônimo.
2. Conversão rápida no primeiro scroll — quem chega por anúncio decide em
   segundos; código e botão de ação precisam estar imediatamente visíveis,
   sem depender de rolar a página.
3. Consistência entre as 14 páginas com identidade única por loja — mesmo
   sistema visual, mas cada loja mantém sua própria voz (nome, cores da
   marca parceira quando fizer sentido) sem virar 14 designs desconexos.
4. Rastreamento e dados de negócio são invioláveis — nenhuma mudança visual
   pode quebrar link, código ou tag de conversão.
