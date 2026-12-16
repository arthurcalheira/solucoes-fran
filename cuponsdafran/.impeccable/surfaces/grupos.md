---
version: 1
slug: "grupos"
primary_target: "grupos"
related_targets: ["src/pages/grupos/[grupo].astro"]
---

## Escopo

`/grupos/<slug>` (uma por grupo; `/grupos` com os dois saiu em 2026-09-25) — landings do anúncio
do Google Ads para os grupos de ofertas no WhatsApp. Redesenhadas em 2026-09-25 a
pedido da dona: uma tela só, sem rolagem, inspirada em frannocloset.grupoviip.com. Modo Persuade. Superfície nova dentro do mundo do hub (`hub.md`), não
um mundo novo. Spec aprovado: `../docs/superpowers/specs/2026-09-22-pagina-grupos-design.md`
(na raiz do workspace).

## Direction contract

THESIS: A página é a porta do grupo numa tela só: quem chega do anúncio vê a
Fran, entende o que chega e entra com um toque num botão que não dá para não
ver. Recusa a "bridge page" muda (Google Ads reprova): o cartão diz quem é a
Fran, o que chega, a prova e como ela ganha.

OWN-WORLD: Mundo do hub: Instrument Serif caixa alta + Montserrat, pílula,
raio 18px, placas `[data-plate]` das lojas. Estratégia de cor Committed: o
verde-escuro `--wa-deep` é o campo atrás do cartão branco; `--wa` é o
botão; as cores das lojas vivem nas placas da chamada.

STORY: Ela clicou num anúncio e não conhece a Fran. Reconhece rosto e @, lê
que são grupos de oferta das lojas que ela compra, vê que +15 mil mulheres
já estão lá e que só a Fran posta, e toca no botão verde do grupo das lojas
dela. Não há rolagem nem rodapé.

FIRST VIEWPORT: a página inteira. Cartão branco de 25rem centralizado no
campo verde-escuro: selo "🔥 Gratuito · Vagas limitadas"; avatar com anel
tracejado; @ e seguidores; h1 serifado com as lojas; chamada com marca-texto
e placas; caixa "+15 mil mulheres | nos grupos"; botão; checks; nota
de quem é a Fran. Cabe sem rolar em 360x640, 390x664, 390x844 e 1280x800.

FORM: Corredor de Vitrines estendido (hub), sem sorteio: pedido estreito com
estrutura aprovada pela dona, caso em que new-work manda desenhar direto.
Code-led, sem comp. Movimento: pulso (1.4s) e brilho (2.4s) no botão, sem
parar, como a referência (decisão da dona, passa do WCAG 2.2.2).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Notas

- Fatos confirmados pela dona em 2026-09-22: 10 grupos com ~1000 pessoas;
  cupom, promoção relâmpago, melhores ofertas, novidades; só a Fran posta.
  Frequência de mensagens NÃO pode aparecer (nem horário).
- Os links saem de `offerGroups`; a conversão de clique já existe no GTM
  (gatilho `chat.whatsapp`), então os botões são `<a href>` comuns.
- `noindex`, fora do sitemap e sem link a partir de outras páginas.
- Da referência NÃO vieram: redirect por JS (perderia a conversão do GTM),
  texto branco no verde (1.98:1), anel girando sem parar. "+15 mil" e "vagas
  limitadas" vieram, a pedido da dona em 2026-09-25.
- Fundo verde-escuro em html/body + `theme-color`: com o body branco o Safari do
  iPhone mostrava faixas brancas em cima e embaixo.
- `/grupos/achadinhos` (2026-09-26): mesmo cartão para o grupo de achadinhos
  (Shopee, Amazon, Mercado Livre, Shein). Marketplaces em pílulas neutras, sem
  placa de cor; sem a caixa "+15 mil" (número não confirmado para este grupo);
  checks só "Sai quando quiser"; nota sem a frase da comissão (pedido dela). Medido: cabe sem rolar em 360x640, 390x664,
  390x844 e 1280x800.
