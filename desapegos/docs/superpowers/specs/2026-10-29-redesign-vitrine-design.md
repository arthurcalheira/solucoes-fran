# Redesign da vitrine — Desapegos da Fran

Data: 2026-10-29. Substitui, para a parte da loja vista pela compradora, a seção de identidade visual do spec original (`2026-09-26-desapegos-da-fran-design.md`, que seguia o Cupons da Fran com marcador amarelo). Todo o resto daquele spec continua valendo.

## Intenção

A loja está no ar (`desapegos.cuponsdafran.com.br`) e funciona, mas tem cara de site genérico. O Arthur quer que entrar nela pareça "entrar no closet de uma mulher com bom gosto": uma boutique de desapegos com identidade própria, curadoria e proximidade com a Fran. A maioria das visitas vem do Instagram, pelo celular. Então o redesign precisa mostrar as peças rápido, deixar a navegação fácil com o polegar e passar confiança na hora de pagar.

Sucesso: uma seguidora abre o link no celular, entende em segundos de quem é a loja, filtra pela marca que gosta, abre uma peça, vê bem as fotos e as medidas, tira dúvida pelo WhatsApp se precisar, e compra sem estranhar nenhuma tela.

## Objetivos

- Transformação visual perceptível: composição, tipografia, proporção das imagens, navegação e apresentação das peças. Não basta trocar cores.
- Mobile first, com adaptação cuidadosa para computador.
- Preservar o que funciona: cadastro (painel), dados, reserva atômica, checkout, Mercado Pago, Melhor Envio, e-mails. Toda função continua real; nada vira botão decorativo.

## Não objetivos

- Painel da Fran (`/painel`): fica como está.
- Mudar regra de negócio (reserva, frete, pagamento, estoque).
- Foto da Fran: não existe imagem dela no projeto. Não usar foto inventada nem modelo gerada. O espaço fica só com texto até o Arthur mandar uma foto.

## Anti-objetivos (seria fracasso mesmo funcionando)

- Excesso de caixas, sombras pesadas, degradês, emojis, banners promocionais.
- Letra pequena ou contraste baixo "para parecer sofisticado". Corpo de texto ≥ 15 px e contraste ≥ 4,5:1 (fórmula WCAG), inclusive em selos e textos secundários.
- Descontos, preços anteriores, contagem regressiva ou escassez inventados. Selos só quando o dado é real.
- Botão "Fale comigo" cobrindo peças, filtros ou botões de compra.
- Número de WhatsApp fictício.

## Direção visual (decidida pelo Arthur)

Direção **B, "Boutique contemporânea"**, escolhida entre dois mockups. A referência visual está em `.superpowers/brainstorm/1548-1793303984/content/direcao-celular.html` (opção B) e `pagina-peca.html` (git-ignored; o builder deve abrir os dois).

- Cores: fundo off-white `#FAF7F2`, texto café escuro `#302824`, vinho `#782D40` nos botões principais e detalhes (marca no card, aba ativa, destaque "para o seu"). Pode haver tons derivados dessas três (linha, superfície, texto secundário), mas nenhum matiz novo. Substituem os tokens atuais em `globals.css`; o Tailwind continua só com tokens do projeto.
- Tipografia: títulos e preços em serifa **Fraunces**; textos em sans legível (**Instrument Sans** no mockup). Ambas via `next/font/google`, substituindo Montserrat e Instrument Serif.
- Pílulas para abas, filtros e botões; cantos suaves; bordas discretas; sem sombra pesada.
- Fotos são protagonistas: proporção 3:4 em todo lugar, sem distorção (`object-fit: cover` com enquadramento central; as fotos já saem do painel em WebP 1600 px).

## Telas e comportamento

### Topo (todas as páginas da loja)
Compacto: "Desapegos da Fran" em serifa à esquerda, sacola com contador à direita (componentes atuais). No celular, a busca "Buscar peça ou marca" fica logo abaixo do nome. No computador, fica na mesma linha.

**A busca passa a encontrar por marca:** hoje `listStorefront` só procura em `title`/`description`. Ela deve casar também com o nome de exibição da marca (por exemplo, "farm" ou "C&A" → filtro por marca), mantendo o escape de LIKE e o limite de entrada que já existem.

### Página inicial
1. Apresentação curta, alinhada à esquerda: título "Do meu closet para o seu", com "para o seu" em vinho, e a frase "Peças que fizeram parte dos meus looks, prontas para novas histórias." Ocupa pouco espaço no celular, para que as peças apareçam logo na primeira tela.
2. Abas de marca em pílula, com rolagem horizontal no celular: **Todas | Farm | Dress To | Renner | Riachuelo | C&A | Outras**, nessa ordem. Só aparecem as marcas com peça disponível (a contagem já existe em `getHome().brandCounts`). A ativa fica preenchida em vinho. Elas filtram de verdade, usando o filtro `marca` existente. Decisão de implementação (do builder): filtrar na própria página inicial ou levar para `/pecas?marca=…`, contanto que a aba ativa continue destacada.
3. Linha de controle: número de peças, "Filtrar" (tamanho, estado e preço, que já existem em `FiltersSheet`, mais categoria, que entra no painel de filtros; ver "Decisões" 3) e "Ordenar" (novidades, menor preço, maior preço, que já existem).
4. Grade: 2 colunas no celular, 3 a 4 no computador. Card: foto 3:4, marca em vinho (caixa alta pequena, mas ≥ 13 px e com contraste), nome, "Tam. X · Estado", preço em serifa. Selos discretos sobre a foto, só quando forem verdade: "Com etiqueta" (`nova_com_etiqueta`), "Reservada", "Vendida" (peça vendida continua 7 dias, esmaecida).
5. Sem resultado: mensagem útil e botão "Limpar filtros". **Loja vazia ou com poucas peças:** em vez de uma grade vazia, "Peças novas toda semana. Acompanhe no @desapegosfrancalheira", com link.
6. **Sobre a Fran** (mais abaixo): seção curta com texto em primeira pessoa e link para o Instagram pessoal **@fran.calheira**. O texto inicial fica a cargo do builder, como rascunho, e é revisado pelo Arthur antes de publicar. Base: criadora de conteúdo de moda, closet com Farm, Renner, Riachuelo, C&A.
7. **Como funciona:** envio pelos Correios (PAC ou SEDEX, frete pelo CEP); pagamento pelo Mercado Pago (não citar Pix até ele ser confirmado na conta real); peça reservada por 30 minutos durante o pagamento; **trocas:** "Por serem peças únicas de desapego, não fazemos trocas nem devoluções. Tire suas dúvidas antes de comprar."
8. Rodapé: Instagram **@desapegosfrancalheira** (variável `NEXT_PUBLIC_INSTAGRAM_URL` já existente) e o link do painel, como hoje.

### Lista de peças (`/pecas`)
Mesmo visual de abas, controle, grade e estados vazios da página inicial. Filtros, ordenação, paginação e URLs atuais são preservados.

### Página da peça (`/peca/[slug]`) — conforme `pagina-peca.html`
- "← Voltar para as peças"; galeria 3:4 com pontinhos e miniaturas; **ampliação** em tela cheia (fundo café escuro, contador "2 / 5", × para fechar, deslizar para trocar de foto, Esc e setas no computador, foco preso e devolvido ao fechar).
- Marca em vinho, nome, preço em serifa, chips "Tam. M" e estado.
- Botão principal "Adicionar à sacola" (fluxo atual, incluindo os estados reservada/vendida). Botão secundário "Tirar dúvida sobre esta peça" abre o WhatsApp com a mensagem da peça.
- "Peça única · reservada por 30 min enquanto você paga".
- Seções: "Sobre a peça" (descrição; sinais de uso entram aqui, pois não há campo próprio), "Medidas" (do campo `measurements`, só as preenchidas), "Envio e pagamento", "Trocas", "Você também pode gostar" (2 a 4 peças disponíveis, de preferência da mesma categoria ou marca).
- O "Fale comigo" flutuante **não aparece** nesta página.

### Sacola, checkout e página do pedido
Mesmo visual (cores, tipografia, pílulas, cards). Comportamento, validações, mensagens de erro, reserva, aviso de "pagamento em andamento" e redirecionamento ao Mercado Pago ficam exatamente como estão. O "Fale comigo" flutuante não aparece no checkout.

### WhatsApp
- Número em um único lugar: variável `NEXT_PUBLIC_WHATSAPP_NUMBER=5571988977320` (DDI + DDD + número, só dígitos), em `.env.local` e nas variáveis Preview e Production da Vercel. Sem número, os botões de WhatsApp não aparecem.
- Links `https://wa.me/<número>?text=<mensagem codificada>`.
- Botão flutuante discreto (ícone + "Fale comigo"), canto inferior direito, com margem segura e espaço reservado embaixo do conteúdo, para nunca cobrir peças, filtros ou botões. Mensagem: "Oi, Fran! Vim pelo seu site de desapegos e queria tirar uma dúvida."
- Na peça: "Oi, Fran! Tenho uma dúvida sobre a peça [NOME DA PEÇA]: [LINK]", com o nome real e a URL absoluta real da peça.

### Prévia ao compartilhar o link
- Peça: já existe (`openGraph` com a foto de capa, título e descrição). Conferir que continua funcionando e acrescentar o preço na descrição se não estiver.
- Loja (página inicial e `/pecas`): criar uma imagem de prévia com "Desapegos da Fran" e "Do meu closet para o seu" na nova identidade (`opengraph-image` do App Router), sem foto de pessoa.

## Dados

- **Nova marca "Dress To"**: o banco limita `brand` a `farm, renner, riachuelo, cea, outras` (check em `0001_schema.sql`). O schema já está aplicado em produção, então a mudança vai numa **migration nova `0004_…`** que troca o check por um que inclua `dressto`, sem tocar nos dados existentes. Atualizar `BRANDS` em `src/lib/catalog.ts` (rótulo "Dress To"), a ordem de exibição das abas e o formulário do painel (o select de marca lê `BRANDS`). Aplicar no Supabase com `npm run db:migrate` só depois da aprovação do Arthur para mexer em produção.
- Nenhuma outra mudança de dados. Peças e pedidos atuais permanecem.

## Decisões tomadas pelo Claude (revisáveis pelo Arthur)

Tomadas depois da revisão do builder. Cada uma é uma escolha minha, não algo que o Arthur pediu.

1. **A página inicial passa a ser o catálogo inteiro.** `/` mostra todas as peças à venda, com paginação, as abas, "Filtrar", "Ordenar" e a contagem (total de peças que batem com o filtro, não só as da tela). Usa o mesmo `listStorefront` de `/pecas`. `/pecas` continua existindo com os mesmos parâmetros, para os links antigos não quebrarem. A apresentação, "Sobre a Fran" e "Como funciona" aparecem só em `/`, e só sem filtro ativo (com filtro, a apresentação some para as peças subirem). O "Ver todas" e a grade limitada a 12 saem.
2. **Abas de marca são de escolha única, e a marca sai do "Filtrar".** Uma marca por vez (`marca=<uma>`), "Todas" sem parâmetro. Links antigos com várias marcas (`marca=farm,renner`) continuam filtrando, e nesse caso nenhuma aba fica acesa (ou "Todas"). As abas são uma navegação por links (`<nav>` com `aria-current`), não um controle de abas ARIA.
3. **Categoria entra no "Filtrar"** como escolha única, mantendo o parâmetro `categoria` e o título de `/pecas` como hoje ("Vestidos", por exemplo). Os atalhos de categoria da página inicial atual saem.
4. **Busca por marca:** a busca é dividida em palavras, e cada palavra precisa casar com o nome da peça, a descrição **ou** o nome da marca (sem acento, sem diferenciar maiúsculas; "c&a" e "cea" valem para C&A; "dress" ou "dress to" para Dress To). "vestido farm" → vestidos da Farm. Palavra parcial casa por prefixo do nome da marca ("ria" → Riachuelo) e por trecho no nome ou na descrição, como hoje. A busca não muda a URL de marca nem acende aba. Mantém o escape de LIKE e os limites atuais.
5. **Loja vazia ou com poucas peças:** com 0 peças à venda e sem filtro, a mensagem "Peças novas toda semana. Acompanhe no @desapegosfrancalheira" substitui a grade. Com menos de 6, a grade aparece normalmente e a mensagem fica logo abaixo dela. Com filtro e 0 resultados, vale o estado "nada encontrado" + "Limpar filtros".
6. **Onde testar:** os estados que pedem dados especiais (loja vazia, selos Reservada, Vendida e Com etiqueta, peças Dress To, muitas peças) são verificados no banco local (`node --liftoff-only scripts/dev-db.mjs` + build de produção local), com screenshots. O preview da Vercel usa o banco real, então nele só se testa com os dados que existem, sem criar nem ocultar peças. Nada de dados de teste no banco de produção.
7. **Migration `0004` (Dress To):** só alarga o check de `brand` (não muda dado nenhum). Faz parte desta entrega, mas é aplicada no Supabase de produção só com o ok explícito do Arthur, **antes** do deploy de preview. Assim, o painel do preview não oferece "Dress To" sem o banco aceitar. As peças "Outras" que na verdade são Dress To continuam "Outras" até a Fran trocar no painel, e a aba Dress To só aparece quando existir uma peça disponível com essa marca.

## Restrições

- Next.js 16 (ler `node_modules/next/dist/docs` antes de usar uma API), React 19, Tailwind 4 com tokens, TypeScript estrito; os testes existentes continuam passando (Vitest).
- Valores continuam calculados só no servidor; reserva atômica e webhooks intocados.
- Trabalho de interface com a skill `impeccable`. Design visual em subagente Sonnet (regra global do Arthur); execução do plano e revisão em Opus.
- Acessibilidade: alvos de toque ≥ 44 px, foco visível, abas como navegação acessível, `prefers-reduced-motion` respeitado.
- Entrega: **deploy de preview para revisão, não produção.** Publicar em produção só com autorização explícita do Arthur.

## Verificação antes de entregar

Prévias em 390×844 e 1280×800 de: página inicial, lista com filtro, peça (fechada e ampliada), sacola, checkout e pedido. Testar no real (preview): busca por nome e por marca, cada aba de marca, filtros e ordenação, limpar filtros, loja vazia, os dois links de WhatsApp (abrir e conferir número e texto), prévia de compartilhamento. Contraste calculado pela fórmula.

## Pendências do Arthur (não bloqueiam o build)

- Foto da Fran, se quiser na apresentação.
- Revisar o texto "Sobre a Fran".
- Confirmar com contador ou advogado a regra "sem troca e sem devolução" frente ao art. 49 do CDC (direito de arrependimento em compra online).
- Compra real de teste (pendente desde o lançamento) antes de divulgar.
- Confirmar o Pix na conta real do Mercado Pago (o texto "Como funciona" cita Pix só depois disso).

## Atualizar ao final
- `AGENTS.md`: a regra "Visual segue a identidade do Cupons da Fran" passa a apontar para este documento.
- `STATE.md`.
