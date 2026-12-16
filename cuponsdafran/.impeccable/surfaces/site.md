---
version: 2
slug: "site"
primary_target: "site"
related_targets: []
---

## Direction contract

THESIS: Cada página veste a direção de arte da própria loja parceira e assina embaixo com a Fran — quem chega reconhece a marca antes de ler qualquer palavra, e só então descobre que o código é de uma pessoa, não de um agregador. Recusa tanto o card arredondado neutro de "app de desconto" quanto um tema único aplicado por cima de 14 marcas diferentes: um sistema só, com 14 vozes.

OWN-WORLD: Não existe paleta global. Existe um contrato de tokens que cada marca preenche em `styles/brands.css` (`--bg`, `--surface`, `--ink`, `--accent`, `--accent-ink`, `--font-display`, `--font-body`, `--btn-*`, `--card-radius`, `--group-*`), medidos do site oficial de cada loja e com fonte do Google escolhida como equivalente da proprietária. Farm é branco com amarelo #ecfb00 e Instrument Serif; Live é preto #1d1d1d com coral #ff3b5c e Barlow Condensed; Off Premium é branco com vinho #7a1a22 e condensada itálica; Dress To é creme #f7f2ea com marinho #1a2548 e terracota #9e5330; Animale é preto puro com coral; Fábula é creme com lilás; Maria Filó, Oh Boy e Le Lis são serifadas claras; C&A e Renner são sans geométricas. A forma acompanha: raio de card vai de 0 (Animale, Off Premium, Maria Filó) a 28px (Fábula), e o botão vai de tarja reta a pílula conforme a marca. A única cor que nunca muda é o vermelho do código do cupom — é a assinatura do site, não da loja.

STORY: A visitante vem do story ou do anúncio já sabendo de qual loja se trata. A página confirma isso no primeiro décimo de segundo pela cor e pela tipografia, entrega o código grande e copiável, manda pra loja, e só depois oferece o grupo de ofertas como segundo passo. Acredita porque parece a loja e porque tem nome e rosto de gente atrás. Ação primária: copiar o código e ir pra loja. Ação secundária, e única outra ação com peso de bloco: entrar no grupo.

FIRST VIEWPORT: Herói de largura cheia com a arte da marca (foto da Fran ou logo recolorido), o código em bloco de alto contraste com botão "Copiar" de 44px, e logo abaixo o CTA sólido pra loja. Hierarquia obrigatória e nessa ordem: código > botão do grupo > benefícios > ajuda. Nada de link de texto disputando com bloco: se é uma das duas ações principais, é bloco.

FORM: Vitrine Emprestada. Herança: vitrine de loja de shopping e material de PDV de vendedora — o espaço é da marca, a voz é de quem vende. Descartadas na prática: Encarte de Loja (era o contrato v1; genérico demais, achatava Farm e Off Premium na mesma superfície vermelha) e Raspadinha Premiada (o sorteio original; flertava com jogo de azar).

CONSTRAINTS: código de cupom, URL de destino e GTM-K7SLTP9D são dados de negócio com tráfego pago rodando — nenhuma mudança visual pode tocá-los. Contraste de qualquer par cor/texto é calculado, nunca estimado: mínimo 4.5:1. Alvo de toque mínimo de 44px para as duas ações principais. Hover só atrás de `@media (hover: hover)`, movimento só atrás de `prefers-reduced-motion: no-preference`.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Histórico

2026-09-22, a pedido da dona: o grupo de ofertas deixou de vestir a cor da loja. O botão do grupo no topo e o painel de grupos usam os tokens --wa-* de `global.css` (verde WhatsApp, painel #103529) em todas as vitrines; a marca entra só pela fonte do título e pelo raio. O motivo: o grupo é canal da Fran, não da loja, e a visitante precisa saber que o botão abre o WhatsApp. `--group-bg/--group-ink` em brands.css ficaram só para as placas do hub.


v1 (2026-09-12) fechou em "Encarte de Loja": base couché, vermelho #D91E36 em 30-60% da superfície, Anton/Archivo Black, tarja preta. Esse contrato nunca foi construído — uma busca por `D91E36`, `Anton` ou `Archivo Black` em `src/` e em `dist/` não retorna nada. v2 documenta a direção que está de fato no ar. As imagens em `.impeccable/review/` são da v1 e não correspondem ao código atual.
