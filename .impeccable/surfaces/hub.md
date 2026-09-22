---
version: 1
slug: "hub"
primary_target: "hub"
related_targets: []
---

## Direction contract

THESIS: O hub é o corredor de vitrines da Fran — seis placas de loja lado a lado,
cada uma na cor medida do site da própria marca, e uma pessoa assinando embaixo.
É a única página do site que não veste uma loja: aqui a vitrine é dela. Recusa a
pilha de botões coloridos idênticos do link-na-bio (que trata seis marcas como
seis linhas de uma lista) e recusa também repintar o hub de amarelo Farm, que
faria uma página de seis lojas ler como página de uma.

OWN-WORLD: Tokens em `body[data-brand='hub']` (brands.css). Fundo branco com
lavagem quente herdada da vitrine da Farm — a referência que a dona pediu —,
Instrument Serif em caixa alta nos títulos e Montserrat no corpo, botão pílula,
raio de cartão 18px. A cor de assinatura é o vermelho #d91e36: é o mesmo que o
favicon já usa, e é a primeira vez que o site decide uma cor própria em vez de
emprestar a de uma parceira (AGENTS.md pedia que isso fosse decidido, não
documentado como se existisse). O amarelo #ecfb00 sobrevive só como marca-texto
do h1 e como placa da Farm. A polifonia fica nas placas: `[data-plate]` carrega
o par --accent/--accent-ink medido de cada loja, sem trazer a tipografia junto.

STORY: A visitante vem da bio do Instagram e não sabe qual loja quer — sabe o que
quer comprar. Reconhece o rosto e o @ antes de qualquer oferta, lê que são seis
lojas, e então ou escolhe a placa que conhece ou digita "vestido de festa" e
deixa o assistente ordenar a prateleira. Ação primária: abrir a página da loja
(onde mora o botão de copiar e o GTM). Ação secundária, com peso de bloco: entrar
nos grupos de ofertas — o outro link que ela põe na bio.

FIRST VIEWPORT: Espinha de seis cores sangrando de borda a borda no topo, cada
faixa a cor de uma loja, na mesma ordem dos cartões. Abaixo, avatar + @ + linha
de identificação; h1 em serifada caixa alta com marca-texto amarela; uma linha de
promessa. Em seguida, sangrada na cor de assinatura, a faixa dos grupos de
oferta: cada grupo mostrando em etiquetas coloridas as lojas que cobre. Nada de
etiqueta solta acima do título.

Revisão de 2026-09-20, a pedido da dona: os grupos subiram para cá, antes das
lojas — o link da bio serve às duas coisas e o grupo é o canal que ela mantém.
Segunda revisão, mesmo dia: ela pediu a faixa menor e sem o parágrafo de apoio
para que os códigos aparecessem ao abrir. Agora cada grupo é uma linha (lojas à
esquerda, botão "Entrar" à direita) e a apresentação está mais justa; em
390x844 o cartão da Farm, com o código, termina em 835px. Isso é uma restrição
de projeto, não acaso: remedir antes de somar altura ali. As lojas ganharam uma
segunda prateleira, mais discreta, com as outras parceiras (sem a Oh Boy, que ela
tirou) e com o código na linha, como a de cima.

Terceira revisão (2026-09-22), a pedido da dona: a faixa dos grupos tinha que dizer
"WhatsApp". Saiu do vermelho da assinatura para o verde-escuro --wa-deep (#103529),
com o botão "Entrar" no verde do app (--wa #25d366, texto #0b141a) e título
"Grupos de ofertas no WhatsApp". O vermelho continua sendo a assinatura do resto do
hub. Alturas não mudaram: o cartão da Farm segue terminando em 835px.

Quarta revisão (mesmo dia): a busca saiu do fluxo e virou a lupa no canto superior
direito do topo, que abre uma folha (`<dialog>`) com o campo e as sugestões; a
resposta continua acima da prateleira. Com a altura liberada, a faixa dos grupos
ganhou a frase de chamada ("Promoção relâmpago acaba rápido. No grupo, você fica
sabendo primeiro."), botões "Entrar" maiores com anel de atenção (3 ciclos) e a
linha "Grátis · Sai quando quiser". Padrão de páginas de grupo de ofertas
(Promobit), sem números de vagas ou de ofertas, que não temos. Em 390x844 o
cartão da Farm agora termina em 729px.

FORM: Corredor de Vitrines — placa de loja + texto, na herança de diretório de
shopping, que é a mesma herança de "Vitrine Emprestada" em `site.md` vista de
fora em vez de por dentro. Sem sorteio de direção: o pedido veio com a estética
fixada pela dona ("se inspirar no estilo da página da Farm"), escopo estreito e
autorização explícita para decidir sem consulta, que é o caso em que
`reference/new-work.md` manda desenhar direto em vez de abrir rodada de conceito.
Construído code-led, sem comp aprovado.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Notas

- O assistente é determinístico de propósito (`matchHub` em `src/data/hub.mjs`,
  coberto por `tests/build-hub.test.mjs`). A dona pediu "suporte de IA 24/7"; o
  que o comportamento exige é roteamento sobre seis lojas, e um gerador de texto
  num site com tráfego pago poderia inventar um código de cupom — o único dado
  que PRODUCT.md marca como inviolável. Trocar por um modelo de linguagem é
  decisão de negócio (custo por mensagem, endpoint público, risco de alucinação),
  não de design.
- A lista de seis lojas é curadoria da dona (2026-09-20), não "todas as ativas".
  As outras seis páginas continuam no ar e no sitemap.
