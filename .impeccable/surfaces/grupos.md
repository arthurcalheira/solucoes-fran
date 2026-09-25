---
version: 1
slug: "grupos"
primary_target: "grupos"
related_targets: ["src/pages/grupos.astro"]
---

## Escopo

`/grupos` — landing do anúncio do Google Ads para os grupos de ofertas no
WhatsApp. Modo Persuade. Superfície nova dentro do mundo do hub (`hub.md`), não
um mundo novo. Spec aprovado: `../docs/superpowers/specs/2026-09-22-pagina-grupos-design.md`
(na raiz do workspace).

## Direction contract

THESIS: A página é a porta do grupo, não uma lista de links: quem chega do
anúncio vê a Fran, entende o que chega no celular e entra com um toque. Recusa
a "bridge page" de dois botões soltos (reprovada pelo Google Ads) e recusa o
link-na-bio de botões iguais empilhados.

OWN-WORLD: Mundo do hub: Instrument Serif caixa alta + Montserrat, pílula,
raio 18px, placas `[data-plate]` das lojas. Estratégia de cor Committed: o
verde-escuro `--wa-deep` é o campo da primeira tela e do fechamento; `--wa`
é o botão; as cores das lojas vivem nas placas dos botões.

STORY: Ela clicou num anúncio e não conhece a Fran. Reconhece rosto e @, lê
que são grupos de oferta das lojas que ela compra, vê que ~10 mil mulheres
já estão lá e que só a Fran posta, e toca no botão verde do grupo das lojas
dela. Se rolar, vê quem é a Fran, como entra e as
dúvidas respondidas; o botão nunca some (barra fixa).

FIRST VIEWPORT: Celular 390x844: campo verde-escuro sangrado, sem a espinha do hub
(Renner e Riachuelo sumiam no verde); avatar + @; h1 serifado em 2-3 linhas com "no WhatsApp" no
verde do app; chamada de 2-3 linhas; prova social; dois botões verdes de
largura total (~76px) com ícone, "Entrar no grupo" e as lojas em placas;
linha "Grátis · Só a Fran posta · Sai quando quiser". Tudo acima de ~600px.
Desktop: coluna única de 40rem (a conversa de exemplo saiu em 2026-09-25, a pedido da dona).

FORM: Corredor de Vitrines estendido (hub), sem sorteio: pedido estreito com
estrutura aprovada pela dona, caso em que new-work manda desenhar direto.
Code-led, sem comp. Movimento: 3 ciclos de anel nos botões e barra fixa
que entra de baixo com curva de gaveta.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Notas

- Fatos confirmados pela dona em 2026-09-22: 10 grupos com ~1000 pessoas;
  cupom, promoção relâmpago, melhores ofertas, novidades; só a Fran posta.
  Frequência de mensagens NÃO pode aparecer (nem horário).
- Os links saem de `offerGroups`; a conversão de clique já existe no GTM
  (gatilho `chat.whatsapp`), então os botões são `<a href>` comuns.
- `noindex`, fora do sitemap e sem link a partir de outras páginas.
