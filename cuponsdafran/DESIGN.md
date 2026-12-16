---
name: Cupons da Fran
description: Vitrines emprestadas das lojas parceiras e um corredor próprio (hub e grupos) assinado pela Fran.
colors:
  signature-red: "#d91e36"
  marker-yellow: "#ecfb00"
  ink: "#2c2c2c"
  ink-soft: "#66635e"
  paper: "#ffffff"
  surface-warm: "#faf8f3"
  line: "rgba(44, 44, 44, 0.14)"
  wa-green: "#25d366"
  wa-ink: "#0b141a"
  wa-deep: "#103529"
  wa-edge: "#008069"
  wa-mist: "#b9d6c9"
  copied-green: "#14713f"
typography:
  display:
    fontFamily: "'Instrument Serif', Georgia, serif"
    fontSize: "clamp(2.25rem, 9vw, 4.6rem)"
    fontWeight: 400
    lineHeight: 0.95
    letterSpacing: "0.01em"
  headline:
    fontFamily: "'Instrument Serif', Georgia, serif"
    fontSize: "clamp(2rem, 8vw, 3rem)"
    fontWeight: 400
    lineHeight: 0.98
    letterSpacing: "0.01em"
  title:
    fontFamily: "'Instrument Serif', Georgia, serif"
    fontSize: "clamp(1.4rem, 5.4vw, 1.9rem)"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "0.01em"
  body:
    fontFamily: "'Montserrat', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "'Montserrat', system-ui, sans-serif"
    fontSize: "0.82rem"
    fontWeight: 700
    lineHeight: 1.3
rounded:
  pill: "999px"
  card: "18px"
  preview: "0.4rem"
  thumb: "0.3rem"
  circle: "50%"
spacing:
  gutter: "1.25rem"
  gutter-wide: "1.5rem"
  gap-tight: "0.65rem"
  gap: "0.75rem"
  section: "3.5rem"
  section-wide: "5rem"
  container: "64rem"
  container-narrow: "34rem"
  tap-min: "2.75rem"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "1rem 1.75rem"
  button-group:
    backgroundColor: "{colors.wa-green}"
    textColor: "{colors.wa-ink}"
    rounded: "{rounded.pill}"
    padding: "0.7rem 1.25rem 0.7rem 0.7rem"
    height: "4.75rem"
  button-group-compact:
    backgroundColor: "{colors.wa-green}"
    textColor: "{colors.wa-ink}"
    rounded: "{rounded.pill}"
    padding: "0 1.15rem"
    height: "3rem"
  button-group-bar:
    backgroundColor: "{colors.wa-green}"
    textColor: "{colors.wa-ink}"
    rounded: "{rounded.pill}"
    padding: "0.4rem 0.75rem"
    height: "3.25rem"
  chip-plate:
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0.15rem 0.55rem 0.2rem"
  card-store:
    backgroundColor: "{colors.surface-warm}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
  band-groups:
    backgroundColor: "{colors.wa-deep}"
    textColor: "{colors.paper}"
  input-search:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0.2rem 0.3rem 0.2rem 1.1rem"
---

# Design System: Cupons da Fran

## Overview

**Creative North Star: "O Corredor de Vitrines"**

O site tem duas camadas, e o sistema só funciona se elas não se misturarem. As páginas de loja são **vitrines emprestadas**: cada uma veste a direção de arte medida da parceira (cor, fonte equivalente do Google, raio, forma do botão) através de um contrato de tokens em `body[data-brand]` (`--bg`, `--surface`, `--ink`, `--ink-soft`, `--line`, `--accent`, `--accent-ink`, `--font-display`, `--font-body`, `--display-*`, `--btn-*`, `--card-radius`, `--perk-title`, `--group-*`, `--code-*`). Não existe paleta global para elas; existe o contrato. As superfícies próprias da Fran (o hub `/cupons` e a landing `/grupos`) são **o corredor**: um mundo só, `body[data-brand='hub']`, e é ele que os tokens do frontmatter descrevem.

O corredor herda a gramática da vitrine da Farm, a referência que a dona pediu: papel branco com lavagem quente, Instrument Serif em caixa alta nos títulos, Montserrat no corpo, botão em pílula, cartão de 18px. A cor de assinatura é o vermelho do site; o amarelo da Farm sobrevive só como marca-texto. As lojas aparecem no corredor apenas como **placas** (`[data-plate]`): o par de cor medido de cada marca, sem a tipografia nem a forma dela. O canal dos grupos veste o verde do WhatsApp em todo lugar, inclusive dentro das vitrines, porque o grupo é da Fran e o botão precisa dizer para onde leva.

Densidade de página de anúncio: tudo que decide a visita cabe na primeira tela do celular (390x844), com alvos de toque de no mínimo 44px e contraste calculado em cada par. O movimento é curto, com curva de saída, e sempre para sozinho.

**Key Characteristics:**
- Um contrato de tokens, catorze vozes emprestadas, um corredor próprio.
- Serifada em caixa alta sobre Montserrat; pílula e cartão de 18px no corredor.
- Lojas representadas por placas de cor, nunca pela tipografia delas.
- WhatsApp sempre em verde do app (`wa-green`) sobre campo verde-escuro (`wa-deep`).
- Contraste medido (mínimo 4.5:1) anotado ao lado de cada par; hierarquia por tamanho e tinta medida, nunca por opacity.

## Colors

Um corredor branco e quente com uma assinatura vermelha, um canal verde e as cores das lojas confinadas às placas.

### Primary
- **Vermelho de Assinatura** (signature-red): a cor própria do site, a mesma do favicon. No corredor marca estado e foco de escolha: anel e etiqueta do cartão recomendado pelo assistente, halo de foco e cursor do campo de busca, link de resposta. Branco sobre ele dá 5.01:1. Nunca pinta fundo de seção.

### Secondary
- **Verde do App** (wa-green): o botão de todo grupo de ofertas, em todas as páginas; também o anel tracejado do avatar da /grupos, os ícones de check e o anel de atenção do hub. A 22% sobre branco (#cff5dd, 15.73:1 com `wa-ink`) é o selo e a marca-texto da /grupos. Texto sempre em `wa-ink` (9.38:1), nunca branco (1.98:1).
- **Campo do Grupo** (wa-deep): o campo sangrado que diz "WhatsApp" antes de qualquer palavra: faixa de grupos do hub, o fundo inteiro da /grupos (html, body e `theme-color`: com o body branco o Safari do iPhone pintava faixas brancas em cima e embaixo), painel de grupos das vitrines. Branco nele: 13.43:1.
- **Verde de Cabeçalho** (wa-edge): pílula "nos grupos" e checks do cartão da /grupos, contorno do botão de grupo nas vitrines claras (4.89:1 com branco).
- **Névoa Verde** (wa-mist): tinta secundária sobre `wa-deep` (9.33:1), para legendas e a linha de identificação.

### Tertiary
- **Marca-texto Farm** (marker-yellow): só a marcação de caneta atrás do trecho em destaque do h1 do hub (tinta da página por cima, 12.21:1), a seleção de texto e a placa da Farm. Em nenhum outro lugar.
- **Placas de loja** (`[data-plate]` em brands.css, `--plate-bg`/`--plate-ink`): doze pares medidos, todos >= 4.5:1, repetidos de propósito e vigiados por `tests/build-hub.test.mjs`. São as únicas cores de loja que entram no corredor.

### Neutral
- **Grafite** (ink): texto e o botão principal do hub (13.97:1 no papel).
- **Grafite Suave** (ink-soft): texto secundário (5.98:1), respostas do FAQ, linha do código no cartão.
- **Papel** (paper): fundo do corredor e do cartão da /grupos.
- **Papel Quente** (surface-warm): superfície de cartão e da caixa "+15 mil mulheres" da /grupos.
- **Linha** (line): bordas de cartão e divisórias do FAQ e do rodapé.
- **Verde Copiado** (copied-green): estado "Copiado!" do botão de copiar código, par medido em vez de rebaixar a tinta.

### Named Rules
**The Placa Rule.** No corredor, uma loja entra só pelo seu par de placa. Trazer a fonte, o raio ou o botão da marca faz o hub virar doze páginas empilhadas.

**The Green Means WhatsApp Rule.** Todo botão que abre um grupo é `wa-green` com texto `wa-ink`, em qualquer página, e nenhum outro botão usa esse verde. A marca da vitrine entra no painel de grupos só pela fonte do título e pelo raio.

**The Measured Ink Rule.** Hierarquia de texto vem de tamanho, peso ou de uma segunda tinta medida. Rebaixar a tinta com opacity está proibido: derrubou pares para 3.05 a 4.39 nas vitrines.

## Typography

**Display Font:** Instrument Serif (com Georgia, serif)
**Body Font:** Montserrat (com system-ui, sans-serif), pesos 400/500/600/700

**Character:** Serifada de revista em caixa alta, com entrelinha abaixo de 1, contra uma sans geométrica firme. A serifada é a voz da Fran (títulos, a citação da bio dela, o nome da loja no cartão, os números dos passos); a sans é a interface.

### Hierarchy
- **Display** (400, clamp(2.25rem, 9vw, 4.6rem), 0.95, caixa alta): o h1 da página; na /grupos clamp(1.6rem, 3.9dvh, 2.15rem), 1.5rem em tela baixa, em `wa-deep`. Com `text-wrap: balance`. O trecho em `<em>` perde o itálico e ganha cor (verde) ou marca-texto (amarelo).
- **Headline** (400, clamp(2rem, 8vw, 3rem), 0.98, caixa alta): sem uso desde que a /grupos virou uma tela só (2026-09-25).
- **Title** (400, clamp(1.4rem, 5.4vw, 1.9rem), 1.05, caixa alta): título da faixa de grupos, da folha de busca e o nome da loja no cartão (1.4rem, 1.7rem a partir de 40rem).
- **Body** (400, 1rem a 1.02rem, 1.45 a 1.6): corpo; a chamada da primeira tela limita a 34-36ch, o parágrafo corrido a 60ch.
- **Label** (700, 0.82rem): placas, prova social, linhas de confiança (600). Rótulo de botão de grupo 700 a 1.12rem.

### Named Rules
**The Serif Is Her Voice Rule.** Instrument Serif só em caixa alta para títulos e sem caixa alta para a fala da Fran. Nunca em corpo de texto nem em botão.

## Layout

Coluna única no celular, projetada para 390x844 com orçamento de altura: no hub o cartão da Farm com o código termina em 729px, e isso é restrição de projeto (remedir antes de somar altura acima dele). A /grupos/<slug> (uma por grupo) é uma tela só. O cartão inteiro cabe sem rolar em 360x640, 390x664, 390x844 e 1280x800 (tamanhos em `dvh`, com um degrau em `max-height: 680px`); nada entra nele sem remedir.

Contêiner de 64rem com calha de 1.5rem; o cartão da /grupos tem 25rem e raio 28px, sobre 1rem de campo. Seções respiram 3.5rem no celular e 5rem a partir de 56rem. Faixas de campo (`wa-deep`, lavagem do topo) sangram de borda a borda; o conteúdo dentro delas respeita o contêiner.

Pontos de quebra observados: 40rem (cartão ganha placa larga), 48rem (grupos do hub em duas colunas). Para baixo: 30rem (ações empilham). Na /grupos o ponto de quebra é de altura: 680px.


## Elevation & Depth

Híbrido contido: superfícies planas em repouso, separadas por cor de campo e por linha de 1px; sombra difusa só em objetos que flutuam ou respondem. Nenhuma sombra dura deslocada, exceto o degrau do botão da /grupos.

### Shadow Vocabulary
- **Botão de grupo da /grupos** (`0 5px 0 #0b806b, 0 14px 28px -6px rgba(37, 211, 102, 0.45)`): degrau duro de tecla, que afunda 4px no toque, mais um halo verde. Exceção consciente: é o botão que a dona pediu que chamasse atenção.
- **Cartão da /grupos** (`0 24px 48px -24px rgba(0, 0, 0, 0.6)`): tira o cartão branco do campo verde-escuro.
- **Cartão em hover** (`box-shadow: 0 6px 18px rgba(44, 44, 44, 0.12)`): só atrás de `(hover: hover) and (pointer: fine)`.
- **Folha** (`0 18px 40px -12px rgb(29 29 29 / 0.35)`): a folha de busca.

### Named Rules
**The Flat Until It Floats Rule.** Cartões e seções são planos. Sombra é para o que flutua (folha, cartão da /grupos) ou para o botão que precisa saltar.

## Shapes

Pílula (999px) em toda ação e placa do corredor: botão principal, botões de grupo, placas, campo de busca, etiqueta de recomendação. Cartões e fotos em 18px. Avatares e o ícone do WhatsApp dentro do botão em círculo, com anel tracejado de 2px `wa-green` a 6px do avatar da /grupos. O cartão da /grupos usa 28px.

Nas vitrines a forma é da marca: `--btn-radius` vai de 0 a 999px e `--card-radius` de 0 a 28px; o painel de grupos e seus botões herdam esses raios.

## Components

### Buttons
- **Shape:** pílula (999px) no corredor; raio da marca nas vitrines.
- **Primary:** grafite com texto branco, 1rem 1.75rem, 600, 0.95rem. Nas vitrines, `.cta` com cor, caixa e tracking da marca.
- **Botão de grupo da /grupos:** degradê `wa-green` → #1fb864 com `wa-ink` por cima (9.38 e 7.17:1; branco daria 1.98:1), 4rem de altura (3.5rem em tela baixa), borda branca a 50%, ícone num círculo `wa-ink` de 2.1rem, "ENTRAR NO GRUPO" em 800 caixa alta numa linha só. É `<a href>` comum: o gatilho do GTM depende disso (a referência da dona usa redirect por JS, que perderia a conversão).
- **Compacto:** "Entrar" de 3rem na faixa do hub (o cartão inteiro é o link).
- **Hover / Focus:** hover só em ponteiro fino (seta avança 3px; o botão da /grupos clareia 5%). Pressão `scale(0.97)`, mantida mesmo com movimento reduzido. Foco global 2px `currentColor` com 3px de folga; sobre `wa-deep` o foco vira 3px branco (13.43:1); no cartão branco da /grupos, 3px `wa-deep`.
- **Anel de atenção:** borda 2px `wa-green` que se expande e some, 1.6s, **exatamente 3 ciclos**, segundo botão meio passo depois; só com `prefers-reduced-motion: no-preference`. É do hub.
- **Pulso e brilho (/grupos):** o botão cresce 4% e volta (1.4s) e um brilho branco o atravessa (2.4s), **sem parar**, a pedido da dona (2026-09-25), sabendo que passa do WCAG 2.2.2. Só roda com `prefers-reduced-motion: no-preference`.

### Chips
- **Placa de loja:** `--plate-bg`/`--plate-ink`, 700 a 0.74-0.82rem, pílula, contorno de 1px em `color-mix` da tinta a 25-35% (existe pelo amarelo da Farm, que some no branco e no verde).

### Cards / Containers
- **Corner Style:** 18px.
- **Background:** papel quente com linha de 1px; placa colorida à esquerda (5rem, 8.5rem a partir de 40rem) com logo numa caixa fixa, nome da loja na serifada, benefício, código em tinta suave, seta.
- **Shadow Strategy:** plano; sombra só em hover (ver Elevation).
- **Recomendado:** anel interno 2px vermelho de assinatura mais etiqueta textual, porque estado só por cor não serve.

### Inputs / Fields
- **Style:** pílula branca, contorno 1.5px grafite, campo de 44px, dentro de uma folha `<dialog>` aberta pela lupa circular do topo.
- **Focus:** halo `0 0 0 3px` do vermelho a 30%; cursor no vermelho.

### Faixa de Grupos (signature)
Bloco sangrado em `wa-deep` com texto branco, título na serifada, chamada com o trecho-chave em verde, os botões de grupo e a linha "Grátis · Sai quando quiser" com checks verdes. Nas vitrines é o painel `.groups__panel` com o glifo do WhatsApp sangrando do canto a 12%.

### Cartão dos Grupos (signature)
Cada /grupos/<slug>, inspirada na página que a dona mandou (frannocloset.grupoviip.com): cartão branco de 25rem sobre `wa-deep`, centralizado. De cima para baixo: selo "🔥 Gratuito · Vagas limitadas", avatar no círculo com anel tracejado, "@fran.calheira · mais de 160 mil seguidores", h1 com as lojas, chamada com "Cupom" e "promoção relâmpago" em marca-texto verde e as lojas em placas, caixa "+15 mil mulheres | nos grupos", botão, checks "Só a Fran posta · Sai quando quiser" e uma nota de quem é a Fran e como ela ganha (o conteúdo próprio que o Google Ads cobra). Sem rodapé.

### Motion
Curva padrão `--ease-out` (cubic-bezier(0.23, 1, 0.32, 1)), 140-200ms em estados. Nada de movimento ambiente contínuo.

## Do's and Don'ts

### Do:
- **Do** calcular e anotar o contraste de todo par cor/texto novo (WCAG, mínimo 4.5:1), inclusive placas e estados.
- **Do** usar `wa-green` com `wa-ink` para qualquer botão que abra um grupo, em qualquer página.
- **Do** trazer lojas para o corredor só pelo par `[data-plate]`, e acrescentar o par novo nos dois lados vigiados pelo teste.
- **Do** manter 44px (`tap-min`) em toda ação, crescendo o alvo com `min-height` sem mexer no desenho.
- **Do** pôr hover atrás de `(hover: hover) and (pointer: fine)` e movimento atrás de `prefers-reduced-motion: no-preference`; o retorno de pressão fica.
- **Do** fazer qualquer animação de atenção terminar sozinha antes de 5s (WCAG 2.2.2) e dispará-la uma vez. Única exceção: o botão da /grupos, contínuo por decisão da dona.
- **Do** remedir a altura da primeira tela em 390x844 antes de acrescentar qualquer coisa acima do primeiro código.

### Don't:
- **Don't** rebaixar tinta de texto com opacity; use tamanho ou uma segunda tinta medida.
- **Don't** pintar o botão ou o painel de grupo na cor da loja.
- **Don't** usar o amarelo `marker-yellow` fora da marca-texto do título, da seleção e da placa da Farm.
- **Don't** trazer a tipografia ou o raio de uma marca parceira para o hub ou para a /grupos.
- **Don't** pôr etiqueta solta (kicker/eyebrow) acima do título, em nenhuma superfície. As eyebrows que as vitrines carregam hoje são defeito herdado, não padrão a copiar.
- **Don't** mostrar horário ou frequência de mensagens na /grupos, nem inventar valor, prazo ou código de oferta.
- **Don't** gerar foto sintética da Fran nem inventar logo; as fotos são as enviadas pela dona.
