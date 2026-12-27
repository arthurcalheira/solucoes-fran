# Estado do projeto

_Atualizado em 2026-09-21._

## Onde está

Planilha única no Google funcionando e verificada:
https://docs.google.com/spreadsheets/d/1VbxP1utwmF1cklb4gdQpxR5AmXoNd2rH4CrYglN4Lkc
("Vendedoras - Claude Code", pt_BR). O cadastro pelo formulário continua na planilha antiga e o
sistema copia de lá.

**O caminho inteiro existe e roda**: a tela sobe, os prints vão para o Blob privado, a IA lê,
a conferência casa com o cadastro e acusa duplicata, e a gravação entra em `vendas` + `registros`
sem encostar nas fórmulas. Cada peça foi executada de verdade contra a planilha real.

**No ar e funcionando desde 2026-09-22: https://comissoes-vendedoras.vercel.app** (projeto Vercel
`fran-calheira/comissoes-vendedoras`, deploy pela CLI, sem git). Usuários `arthur` e `francyne`.
Verificado no ar por HTTP: login dos dois, senha errada barrada, e `/api/saude` =
`{"planilha":"ok","blob":"ok","ia":"ok"}`. **Não verificado no ar**: um lote de prints de verdade
(ler + gravar) e o clique no navegador. Falta ainda o fechamento do mês.

### Transferência para a planilha do formulário (2026-09-22)

A pedido do Arthur, as 7 abas da "Vendedoras - Claude Code" foram copiadas para a planilha do
formulário (`1SnMeC0S…`), e o site passou a usá-la (Vercel + `.env.local`, 3 IDs iguais agora).
- Conferido célula por célula (`_scratch/transf_2_confere.mts`): 63 mil células e 36 mil fórmulas
  iguais, 0 erro de fórmula, formato TEXTO de A/B de `vendas`, coluna M oculta e as 2 formatações
  condicionais preservados.
- `Página1` com a mesma digital antes e depois (1.640 linhas): o Forms não foi tocado.
- Site no ar confirmado usando ela (`/api/saude` lista `Página1` entre as abas).
- Sincronização simulada sem gravar: 1.639 respostas, 0 faltando em `dados`.
- A antiga ficou intacta, como cópia de segurança.
- **A planilha do formulário é pública para quem tem o link** (baixei `vendas` e `Página1` em CSV
  sem login, HTTP 200). Com a transferência, `dados` (CPF/PIX de 3.415 pessoas) e os valores de
  comissão ficaram lá também. **Decisão do Arthur em 2026-09-22: o link fica aberto.** Não voltar a
  propor fechar.
- Se um dia o link for fechado: antes, compartilhar a planilha com
  `claude-code@comissoes-vendedoras.iam.gserviceaccount.com` como **Editor**. Não sei se a conta do
  sistema grava hoje por compartilhamento próprio ou pelo link (a API do Drive não está ativa no
  projeto do Google para eu conferir); se for pelo link, fechar sem isso tira o acesso do site.

### Rodízio de modelos do Gemini (2026-09-22, no ar)

Cada modelo tem cota própria de 20 requisições/dia no nível grátis. `MODELOS_PADRAO` em
`leitura.ts`: `gemini-flash-latest` → `gemini-flash-lite-latest` → `gemini-3.6-flash` (até ~60/dia;
um mês normal usa ~5). Cota (429), ocupado (503) ou modelo aposentado (404) passa para o próximo.
- Medido com o gabarito, grupos de 6, 100% em tudo que cada um leu: flash-latest 210 linhas,
  flash-lite-latest 168 (prints 1–24), 3.6-flash 91 (o menos medido).
- **Não medidos, fora da lista**: 3.5, 3.7, 3.8 e 3-flash-preview — responderam 503 na hora da medição.
  Vale medir de novo com calma; cada um gasta só a própria cota (`MODELO_LEITURA=<id>
  _scratch/mede_multi.mts 6 5 0`, logs em `_scratch/medicao/`).
- Testado com a API de verdade (`_scratch/testa_rodizio.mts`): `gemini-2.5-pro` na frente da fila
  (aposentado, 404) foi pulado e o `flash-lite-latest` leu as 7 linhas.
- Ainda **não é garantia de 100%**: o Google pode reduzir a cota grátis ou aposentar os modelos. A
  saída que tira o limite é ativar cobrança no AI Studio (cartão, decisão do Arthur, não tomada).
- O Google estava sobrecarregado em 22/09 à tarde: 503 em 7 dos 7 modelos em algum momento.

### Mês de lançamento (2026-09-22)

- **Foco de setembro/2026 em diante** (Arthur): os meses passados ficam como estão na planilha.
- A tela abre no **mês anterior** (`mesAnterior`, fuso de São Paulo, calculado no servidor): os
  prints de um mês chegam no seguinte. Conferido no ar: em 22/09 abre em agosto.
- **Print de outro mês trava a linha** (alerta `mes-diferente`, caixa desabilitada) e o `gravar`
  recusa no servidor também. Print sem mês legível não trava. Quando todos os prints são de um mesmo
  mês e o escolhido é outro, a conferência oferece "Lançar em <mês>", que refaz a conferência **sem
  reler os prints** (não gasta cota). A recusa no servidor **não foi exercitada por HTTP**: está
  coberta pela lógica testada (`bloqueiaGravacao`) e pela leitura do código.

**`/api/saude`** (só com login): testa planilha, Blob e Gemini só com leitura, sem gastar cota de
prints. Primeira coisa a abrir depois de trocar qualquer chave.

### Login (2026-09-22)

Usuário e senha fixos, decisão do Arthur ("não precisa ser complexo"). `ACESSO_USUARIOS` =
`nome:senha,nome:senha`; `ACESSO_SEGREDO` assina um cookie `httpOnly` de 30 dias que guarda só o
nome. `src/middleware.ts` fecha todas as rotas menos `/entrar`, e as três Server Actions chamam
`exigirLogin()` de novo. **Quem aprovou, na aba `registros`, vem do cookie, não do navegador**
(`gravar` não recebe mais esse parâmetro). O formulário de login é HTML comum, sem estado no cliente:
funciona sem JavaScript e deu para testar por HTTP (o `useActionState` não dava).

Verificado por HTTP num `next start` local: sem cookie → 307 para `/entrar`; senha certa → 303 com
cookie; senha errada e usuário inexistente → a mesma mensagem, sem cookie; cookie adulterado → 307;
com o cookie do login, `/` abre com o nome; "Sair" apaga o cookie. Em produção: `/` → 307 `/entrar`.
Não verificado: o clique no navegador.

### Deploy (2026-09-22)

- **`.vercelignore` é obrigatório**: sem git, a CLI envia a pasta inteira. Conferido pela API de
  arquivos do deployment (84 caminhos, 5 níveis): `credentials/`, `dados/`, `_scratch/` e
  `prints-dashboard/` subiram **só como pastas vazias**, nenhum `.xlsx`/`.pdf`/`.zip`/`.env.local`.
- A URL longa do deployment (`…-fran-calheira.vercel.app`) cai no login da Vercel (Deployment
  Protection). A que a funcionária usa é **https://comissoes-vendedoras.vercel.app**.
- **Todas as variáveis estão na Vercel (produção)**. As 4 chaves foram copiadas do `.env.local` por
  script sem imprimir valor (autorizado pelo Arthur). `ACESSO_SEGREDO` de produção foi gerada direto
  na Vercel e é **diferente** da local — um cookie de um lado não vale no outro.
- **A Vercel desta conta guarda variável de produção como secreta**: `vercel env pull` devolve
  `[SENSITIVE]` no lugar do valor. Não dá para conferir lendo de volta; confira pela `/api/saude`.
- Variável nova só vale **num deploy novo** (`vercel deploy --prod`).
- **Senha dos dois é `12345678`**, escolha do Arthur. Não há limite de tentativas no login.
- `vercel link` escreveu `VERCEL_OIDC_TOKEN` no `.env.local` por conta própria.
- **Limite da Vercel: 4,5 MB por requisição** (docs de Functions, conferido em 2026-09-22). O
  `bodySizeLimit` do `next.config.ts` não sobe isso. Por isso `BYTES_POR_REQUISICAO` = 4 MB e o
  `bodySizeLimit` local = 4,5 MB. Antes eu tinha posto 10 MB / 6 MB, que em produção dariam 413.
- Duração: Hobby tem teto de 300 s por chamada. Um grupo pode levar até ~250 s no pior caso
  (2 tentativas de 120 s + 8 s de espera) — cabe, mas sem folga grande.

## Planilha de trabalho (abas)

- `dados` — 3.415 vendedoras únicas. Colunas: A Código, B Nome, C CPF, D E-mail, E Telefone,
  F Cidade/UF, G CEP, H PIX, I Instagram, J Origem, K Data do cadastro, L Observação,
  **M % próprio** (vazio = usa o padrão).
- `vendas` — fórmula até a linha **6001**, 3.021 preenchidas (abr/2025 → ago/2026, importadas de
  `credentials/Comissão -Ano_atualizada_Agosto.xlsx`, só linhas com valor > 0). Primeira linha
  livre hoje: **3023**.
  Preenche a mão: A mês (AAAA-MM), B código, D valor, H pago, I data, J print, K obs.
  Automático: C nome, E %, F comissão, G PIX, L "DUPLICADO", M chave (oculta).
- `config` — B1 = 4 (% da vendedora), **B2 = 2 (% da Francyne sobre o total do mês, para o fechamento)**.
- `sem_codigo` (261), `conferir` (12), `duplicatas_removidas` (244) — auditoria da união.
- `registros` — **criada em 2026-09-21** pelo próprio código, uma linha por linha aprovada.
  Guarda o que a IA leu ao lado do que a pessoa aprovou. 12 colunas, ver `COLUNAS_REGISTROS`.

## Cadastro novo: como entra

O formulário continua na planilha antiga `1SnMeC0S-…` (aba `Página1`). `src/lib/sincronizacao.ts`
lê de lá e acrescenta em `dados` só quem tem código válido e ainda não existe. Não altera nem apaga
nada. Hoje: 1.416 códigos válidos no formulário, **0 fora de `dados`**. Rodar de novo a cada mês
(vira botão na tela quando a UI existir; runner temporário em `_scratch/roda_sync.mts`,
precisa de `node --conditions=react-server` por causa do `server-only`).

## Verificado ao vivo (2026-09-20)

- 0 células diferentes entre o arquivo local e o Google; zeros à esquerda de CPF/PIX preservados.
- `vendas`: 0 erros de fórmula; 4% em 3.022 linhas, "definir %" nas 9 sem cadastro.
- 6 testes de fórmula com dados fictícios (depois limpos): nome/PIX/comissão, DUPLICADO,
  código inexistente, % próprio, config vazio, valor em texto.
- `src/lib/sheets.ts` **executado de verdade**: leitura das duas planilhas e `acrescentarLinhas`
  (linha falsa gravada, lida de volta com zeros à esquerda intactos, e apagada).
- `npm run build` passa; `npm test` = 62 testes.

## Correções já feitas na planilha

Três códigos eram erro de digitação na planilha de comissão e foram corrigidos em `vendas`
(o código original ficou registrado na coluna Observação):
`7G88220`→`7G8822` (Eula paula da silva), `7G2429`→`7H2429` (Pollyana das Neves de Aguiar),
`7G7601`→`7H7601` (Maria Eduarda Barcelos Rezende).

## Armadilhas aprendidas

- **Planilha é pt_BR: fórmula gravada pela API usa `;`** (com `,` dá `#ERROR!`). Vale também para
  formatação condicional.
- Linha vazia (`[]`) num `values.update` **não apaga** o que estava na célula. Mandar `""` apaga o valor mas **zera o formato** (ver a armadilha de formato abaixo): para limpar, `values:batchClear`.
- `COUNTIFS` com "2026-08" pode virar data → duplicata usa coluna-chave `mês|código` + `COUNTIF`.
- CPF/PIX: célula em formato TEXTO; `RAW` ou `USER_ENTERED` preservam o zero à esquerda porque a
  coluna inteira está como texto.
- `server-only` impede rodar `sheets.ts` fora do Next sem `--conditions=react-server`.
- `_scratch/` fica fora do `tsconfig` (senão quebra o `npm run build`).
- **Escrever em `vendas` estraga o formato se for por `values`** (medido em 2026-09-21, antes e
  depois em linhas reais): `USER_ENTERED` interpreta ("2099-01" virou data, número 72686; `7E0004`
  viraria 70000); `RAW` grava certo mas **zera o formato TEXTO de A e B**; gravar `""` para limpar
  também zera. Certo: `escreverIntervalos` (`updateCells` + `fields: 'userEnteredValue'`), e limpar
  com `values:batchClear`. Verificado: 450 linhas gravadas e limpas, **0 linhas com formato
  diferente do molde**. Meus testes anteriores tinham deixado as linhas 3023–3030 assim; foram
  restauradas copiando o formato de uma linha nunca tocada (`_scratch/restaura_formatos.mjs`).
- Teste de gravação que só olha valor **não pega** isso: conferir também `userEnteredFormat` contra
  uma linha que ninguém tocou.

## Decidido pelo Arthur em 2026-09-20

- As 4 vendedoras sem cadastro (`7H5600` Marcio Bonfim, `7B1379` ANA, `7G7909` ROZANA,
  `7B1359` VALERIA) **ficam como estão**: 9 linhas sem comissão calculada, marcadas com
  "definir %". Não cadastrar por enquanto.
- Duplicatas: **fica o maior valor, o resto some**. Feito (ver abaixo).

## Pendências com o Arthur

1. **Gabarito de ago/2026 x aba `vendas` — decisão do Arthur pendente.** Comparação feita em
   2026-09-21 (`_scratch/confere_ago.mjs`, `_scratch/faltantes.mjs`). A planilha tem 163 códigos
   em ago/2026; o print tem 210.
   - **54 venderam no painel e não têm linha nenhuma na planilha**: R$ 209.054,47 de vendas,
     R$ 8.362,18 de comissão a 4%. Dessas, **52 não estão no cadastro (`dados`)** — nunca
     preencheram o formulário. É o caso das 4 que o Arthur já tinha decidido deixar como estão,
     mas em agosto são 52, não 4. **Ele precisa reconsiderar com o número na mão.**
     As duas que **têm** cadastro e mesmo assim ficaram de fora: `7F9242` Andréa (R$ 705,75) e
     `7G0119` Suzete (R$ 104,30).
   - ~~**5 valores divergentes**~~ **CORRIGIDOS em 2026-09-21** pelo print, a pedido do Arthur
     (`_scratch/corrige5.mjs`). O valor antigo ficou na coluna Observação de cada linha:
     `7F9851` 3.759,51 → 3.597,75 · `7G3067` 1.185,35 → 1.185,80 · `7G8841` 587,00 → 597,00 ·
     `7H6805` 325,30 → 335,30 · `7I0089` 257,41 → 257,08. Comissão recalculada, 0 erro de fórmula.
     Em dois casos a planilha tinha o valor da linha **vizinha** do ranking — erro de copiar à mão.
   - **10 códigos na planilha e fora do ranking do print.** Um é código digitado errado: `7H9242`
     R$ 705,75 é a Andréa `7F9242`. Sobre os outros 9, ver o bloco abaixo.

### Os 9 códigos que a planilha tem e o print não (investigado em 2026-09-21)

Arthur confirmou: **a planilha NÃO soma mais de uma marca** — é um painel só. Então a hipótese
de escopo diferente caiu. O cruzamento feito (`_scratch/perfil9.mjs`, xlsx mês a mês):

- **Todos os 9 estão cadastrados em `dados`** (2 vieram do formulário, 7 da lista antiga). Cidade,
  origem e status são iguais aos de quem aparece no print. **Nada os distingue.**
- **Não é erro de digitação de código**: nenhum código parecido (1 caractere de diferença) no
  print tem o valor que a planilha registra.
- **3 parecem valor de julho copiado para agosto**: `7G3082` (jul 580,89 = ago 580,89),
  `7I0701` (jul 531,58 = ago 531,58), `7I0327` (jul 609,30 → ago 609,20).
- Os outros 6 (`7G9049`, `7G8928`, `7B1328`, `7G8912`, `7G8949`, `7G8998`) têm valor de agosto
  diferente do de julho e que **não aparece em nenhuma linha do print**.
- Todos os 9 valores cairiam **dentro de trechos que os prints cobrem** — não é buraco conhecido.

**Encerrado assim, por decisão do Arthur em 2026-09-21.** Não vamos pedir mais print para fechar
isso. O gabarito fica do 4º ao 213º e os 9 ficam sem explicação — o sistema guarda o que tem,
compara com o que tem, e registra o que falta. **Lacuna é aviso, não impedimento**: mês incompleto
pode ser gravado e fechado. Isso vale como regra geral do produto, não só para este caso.

(Para quem retomar: a hipótese não testada é que o ranking continue depois do 213º com linhas
zeradas, já que 211–213 estão em R$ 0,00. Não custa nada confirmar se um print novo aparecer,
mas não é para ir atrás.)
2. **Duplicatas removidas** (10 linhas, não 9: a correção do código da Pollyana revelou mais uma).
   Ficou o maior valor de cada par. A comissão total caiu R$ 916,01, o que é a medida do que foi
   pago duas vezes: abr/25 −168,39; ago/25 −99,75; dez/25 −19,98; jan/26 −185,34; fev/26 −185,84;
   mar/26 −12,57; abr/26 −148,86; jun/26 −38,00; jul/26 −57,28. `vendas` foi de 3.031 para 3.021
   linhas, 0 DUPLICADO e 0 erro de fórmula depois.
3. **Colunas H e I do xlsx = vendedoras sem cadastro** (confirmado com o print de ago/26). Dos 7
   códigos visíveis no print, os 4 que não estão em `dados` (`7A7462`, `7B1369`, `7B1307`,
   `7B1372`) estão todos na coluna H. Ou seja: são vendedoras que existem no painel e nunca
   preencheram o formulário. Coluna H = 140 códigos (7 no cadastro), coluna I = 232 (nenhum no
   cadastro, nenhum vendeu). Não importei: elas entram sozinhas quando preencherem o formulário.
   **Consequência achada no print de agosto**: Letícia Maramduba (`7A7462`, R$ 84,50) não tem
   linha nenhuma na aba de agosto, e Ana Carolina (`7G2706`, R$ 89,10) tem linha com o valor
   vazio. As duas venderam e não receberam — é exatamente o erro que o site vai evitar.
4. **Erros nos totais do xlsx original** (não afetam a planilha nova, que recalcula tudo):
   ago/26 "total da comissão" soma as vendas; fev/26 ignora as linhas 2-29 (≈ R$ 6.412,90);
   jan/26 e a comissão da Francyne de ago/26 digitados à mão.
5. ~~Restringir o compartilhamento da planilha do formulário~~ **não será feito**: decisão do
   Arthur em 2026-09-22 (ver "Transferência para a planilha do formulário").

## Prints de exemplo: lidos os 30 (2026-09-21)

Os 30 prints de `prints-dashboard/` foram lidos um a um. São **ago/2026, do 4º ao 213º, 7 linhas
por print, contíguos e sem nenhuma sobreposição** — e **faltam o 1º, 2º e 3º colocados**.
O que foi lido virou gabarito em `_scratch/gabarito-ago2026.tsv`
(posição, nome, código, valor, print de origem; 210 linhas, R$ 499.132,11).

Serve para testar a leitura da IA quando a credencial existir: o mesmo prompt tem que devolver isso.

Achados de layout já escritos no `AGENTS.md` (não repetir aqui): dois desenhos de linha, linha sem
nome, letra `I` no código, resoluções diferentes, linha cortada na borda.

## Pronto no código

`src/lib/`: `vendedoras` (normalização/casamento), `comissao` (centavos, BRL), `conferencia`
(8 alertas), `cadastro` (lê por nome de cabeçalho), `sheets` (cliente JWT, testado),
`sincronizacao` (formulário → `dados`, testado), `leitura` (IA em grupo + junção de prints),
`limites` (quantos prints por requisição, agrupamento por quantidade e bytes),
`envio` (o laço que manda os grupos, separa o que não foi lido e para na cota — testado sem rede),
`mes` (`normalizarMes`/`mesPorExtenso`; separado da leitura para a tela não arrastar a IA
para o pacote do navegador), `gravacao` (aprovadas → `vendas` + `registros`),
`prints` (upload para o Blob privado).

`src/app/`: `acoes.ts` (server actions: `lerGrupoDePrints`, `montarConferencia`, `gravar`),
`comissoes.tsx` (a tela inteira num componente só), `page.tsx`, `layout.tsx`.

`npm test` = 156 testes, `npm run build` e `npm run lint` passam (2026-09-21).

### A tela (2026-09-21)

Fluxo num componente só, estado na memória da página, sem navegação: **enviar → (o que faltou) →
conferir → gravar**.

**Print que não foi lido não obriga a recomeçar** (2026-09-21). Quando algum print falha, a tela
para num passo próprio que mostra quantos foram lidos, quais faltaram e por quê, com dois
caminhos: **tentar de novo só os que faltaram** (os já lidos continuam guardados) ou **conferir
sem eles** (a falha vira aviso e continua visível). Existe porque o Gemini responde 503 com
frequência. Duas consequências conhecidas: a retentativa **sobe o print no Blob de novo**
(o primeiro envio já tinha subido antes de a IA falhar), deixando um objeto órfão por tentativa;
e tudo vive na memória da página, então **fechar a aba perde o que foi lido**. A funcionária escolhe o mês, manda vários prints, vê a barra de progresso, confere a
tabela (código e valor editáveis, comissão calculada, linha com alerta em vermelho e desmarcada),
e só então grava.

Decisões que valem lembrar:
- Os prints são lidos **em grupos de 6 por requisição, a pedido da tela** (`lerGrupoDePrints`),
  com progresso a cada grupo (~1 min cada). O teto do Gemini grátis é de **20 requisições por
  dia**, então agrupar é o que faz um mês caber: 30 prints = 5 requisições. Cota do dia estourada:
  a tela para e marca os prints que sobraram, não insiste. Modelo sobrecarregado (503): uma
  repetição depois de 8 s, e se falhar a mensagem pede para tentar de novo em alguns minutos.
- `lidoPelaIa` é **congelado** antes de a pessoa editar, e é isso que vai para `registros`.
  Sem isso o histórico guardaria a correção no lugar da leitura, que é justo o que ele existe
  para separar.
- O percentual vem de `config!B1` (a planilha manda, regra 4). O `.env` é só o valor de partida
  e a comissão na tela é prévia — quem calcula de verdade é a fórmula da aba.
- Linha com R$ 0,00 não é gravada nem se for marcada por engano.

### Ponta a ponta: rodou de verdade (2026-09-21)

Dois prints reais passaram pelo caminho inteiro — upload para o Blob privado, leitura pela IA,
conferência contra o cadastro, gravação — e **8 linhas entraram em `vendas` + `registros`** (depois, em lotes, 450) com
nome, PIX, % e comissão calculados pela fórmula, 0 falhas. Tudo em `2099-01` e depois apagado:
`vendas` voltou a 3.021 linhas reais, `registros` só com o cabeçalho, 0 erro de fórmula.

A IA acertou as duas leituras batendo com o gabarito. As linhas sem cadastro e as de R$ 0,00
ficaram desmarcadas sozinhas e não foram gravadas, como tem que ser.

**Visual verificado por medição, não no olho**: contraste calculado pela fórmula do WCAG em
todos os textos, desktop e 390px. Achei 3 reprovações (números da trilha a 4,19:1 e botão
desabilitado a 2,94:1) e corrigi calculando a cor certa — `--areia-500` virou `#786857`
(5,07:1 na página, 5,36 no papel, 4,58 na faixa). Sem rolagem lateral nas duas larguras.

**Não verificado**: o clique a clique no navegador. A automação por CDP travou neste ambiente
(a máquina tem 3,6 GB de RAM e fica perto de 0 livre com dois `next dev` abertos — dois travamentos
intermitentes em 2026-09-21, um de `npm test` e um do lint, vieram provavelmente daí). O ponta a
ponta chama as mesmas server actions na mesma ordem. Em 2026-09-21 a página foi buscada por HTTP
no `next dev` (**porta 3001** — a 3000 é o projeto `site mr john`) e renderiza a trilha, a zona de
arrastar e o botão, sem erro. O passo "o que faltou" e o botão de tentar de novo **nunca foram
clicados**: a lógica por trás deles é que está coberta por teste (`envio.test.ts`).

### Leitura pela IA: medida contra o gabarito (2026-09-21)

7 dos 30 prints passaram antes da cota estourar. Nesses, **49 de 49 linhas certas: 100% de
acerto em código e valor**, zero divergência — incluindo códigos com a letra `I`.
Os outros 23 falharam **por cota, não por erro de leitura**.

**A cota do nível grátis é POR MODELO e POR DIA — não por minuto (corrigido em 2026-09-21).**
O que a mensagem de erro sugere ("retry in 30s") faz parecer limite por minuto; não é. Depois de
150 segundos **sem nenhuma chamada** o `gemini-3.6-flash` continuou barrado, enquanto
`gemini-flash-latest` e `gemini-3-flash-preview` responderam na hora, com a mesma chave.

Por isso o padrão em `leitura.ts` é **`gemini-flash-latest`**: o apelido `-latest` não tem o teto
apertado dos modelos de versão fixa, e não sai do ar para contas novas (o `gemini-2.5-flash` já
devolve 404 mandando atualizar). `MODELO_LEITURA` troca sem mexer no código.

**Armadilha que custou tempo**: retry automático dentro de um limite de vazão se retroalimenta.
O SDK tenta 3 vezes por imagem, então cada tentativa de um lote de 2 gasta 6 chamadas e mantém a
cota estourada. Um laço de "tenta de novo até passar" nunca passa. Se a leitura falhar por cota,
**pare e espere** — não tente sozinho.

### Vários prints por requisição: medido e implementado (2026-09-21)

Grupos de 6 imagens numa só chamada, contra o gabarito de ago/2026, com o mesmo prompt que está
em `leitura.ts`. **Prints 1–18 (3 requisições) e 25–30 (1 requisição, pelo caminho de produção
inteiro): 168 de 168 linhas certas** em código, valor **e print de origem** (a miniatura da
conferência depende dessa atribuição: 42/42 ligadas ao print certo). Os prints 19–24 **ainda não
foram lidos em grupo**: o Gemini respondeu 503 duas vezes seguidas nesse grupo e parei de gastar cota.

- **503 "high demand" não é cota** (429). Em 8 requisições desta tarde, **4 voltaram 503**.
  Cada requisição de 6 prints levou de 15 a 63 s (a maior parte é raciocínio do modelo, ~2–3 mil
  tokens de "pensamento"). Não medi se reduzir o raciocínio acelera sem perder acerto: ideia, não fato.
- O SDK repete sozinho até em 429, o que só gasta cota. Por isso `maxRetries: 0` e
  `comRepeticaoNaSobrecarga` decide: repete 1 vez só o 503; cota e erro desconhecido sobem na hora.
- Subir `PRINTS_POR_REQUISICAO` acima de 6 exige medir de novo (`_scratch/mede_multi.mts <n>`):
  não testei 8, 10 ou 15 imagens por chamada.
- O script `_scratch/e2e_grupo.mts` roda o caminho novo sem gravar na planilha e apaga o que subiu
  no Blob.

### Limites de requisição (medido em 2026-09-21)

- **Gemini (leitura) — é o gargalo.** Teto do nível grátis: **20 requisições POR DIA, por modelo**
  (`GenerateRequestsPerDayPerProjectPerModel-FreeTier`). O `gemini-3.6-flash` bateu nele; o Arthur
  conferiu em `ai.dev/rate-limit` que o **`gemini-flash-latest` também é 20/dia** (6 usados na hora).
  **Um mês de ~30 prints não cabe num dia.** Espaçar chamadas não ajuda; retry só gasta mais.
  Saídas, da mais barata para a mais cara (**só a 1 está implementada**):
  1. ~~**Vários prints por requisição.**~~ **Feito e medido em 2026-09-21** (seção acima): 6 por
     chamada leva 30 prints a 5 requisições. Sobra folga: 20/dia dá para ~120 prints por dia.
  2. Dividir o mês em 2 dias.
  3. Girar entre modelos: cada um tem os seus 20/dia (`gemini-3-flash-preview` também respondeu).
     Só o `gemini-3.6-flash` teve o acerto medido (49/49); os outros precisam do mesmo teste.
  4. Pagar: cartão na Vercel (AI Gateway) ou chave da Anthropic. ~US$ 0,30 por mês de 30 prints.
- **Google Sheets (gravação) — resolvido e medido.** 450 linhas = **36 escritas + 3 leituras em
  ~17 s** (teto: 60 escritas/min). Antes seriam 900. Lote de 25 linhas × 2 escritas. O teto que
  sobra é a fórmula até a linha 6001: **2.979 linhas livres, ~12 meses a 250/mês**;
  `SemLinhaLivreError` avisa antes de gravar sem fórmula. Nada no código assume 207 linhas.
- **Corpo da requisição.** Na Vercel o teto é **4,5 MB** (corrigido em 2026-09-22; eu tinha posto
  10 MB). `BYTES_POR_REQUISICAO` = 4 MB fecha o grupo antes. **Não exercitado por HTTP com arquivo
  grande.**
- **Vercel Blob.** ~30–150 envios/mês; risco baixo, teto do plano não conferido.
- **Planilha do formulário: nunca foi escrita.** Todas as gravações desta sessão foram na planilha
  unificada (`1VbxP1u…`). A do formulário (`1SnMeC0S…`) só foi lida.

### Gravação: testada na planilha de verdade (2026-09-21)

`gravarAprovadas()` rodou contra a planilha real com 3 linhas num mês impossível (`2099-01`),
depois apagadas. Confirmado ao vivo: aba `registros` criada sozinha com cabeçalho; fórmulas de
`vendas` calcularam nome, %, comissão e PIX; código inexistente virou "código não encontrado" +
"definir %" sem comissão; nada de duplicata falsa; limpeza voltou tudo ao normal.

**Armadilha registrada no código**: `vendas` tem fórmula pronta em C, E, F, G, L e M até a linha
**6001**. Não dá para usar `append` — ele grava depois da fórmula. Gravar é achar a primeira linha
com A vazia dentro da faixa e escrever **só** A, B, D e (se houver) J, K. Passar de 6001 levanta
`SemLinhaLivreError` mandando estender a fórmula, em vez de gravar linha sem cálculo.

A junção foi rodada contra os 30 prints reais (`_scratch/roda_juncao.ts`): 210 linhas aceitas,
0 ilegíveis, 0 conflitos, buraco `{de: 1, ate: 3}` acusado, 207 linhas graváveis (3 com R$ 0,00).

## Próximos passos

1. ~~Decidir como o Gemini cabe no dia~~ **feito em 2026-09-21**: 6 prints por requisição
   (`src/lib/limites.ts`), medido 168/168. Sobra: ler os prints 19–24 em grupo (o Gemini deu 503) e
   decidir o que fazer se o 503 continuar frequente (ver "Vários prints por requisição").
2. **Credenciais (situação em 2026-09-21).** Todas no `.env.local`, fora do git.
   - `BLOB_READ_WRITE_TOKEN`: **funciona, testado de verdade** (upload + delete). O store é
     **privado**, então `put()` tem que usar `access: 'private'` — com `'public'` o SDK recusa.
   - `AI_GATEWAY_API_KEY`: chave válida, mas o Gateway devolve **403
     `customer_verification_required`** — exige cartão cadastrado para liberar até o crédito
     grátis. **Não usado.** Fica no `.env.local` como plano B.
   - `GOOGLE_GENERATIVE_AI_API_KEY`: **é o que está em uso.** Nível grátis do AI Studio, sem
     cartão. Modelo padrão `gemini-flash-latest`; o `gemini-2.5-flash` foi descontinuado para
     contas novas e devolve 404 mandando atualizar. `MODELO_LEITURA` troca o modelo sem mexer no código.
   - `leitura.ts` escolhe o provedor pela chave presente: Google primeiro, Gateway se for o único.
   - **Atenção ao nível grátis do Google: o conteúdo enviado pode ser usado para treinar modelo.**
     Vai só a imagem do ranking (nome curto + código + valor); CPF/PIX nunca saem da planilha.
     Se isso virar problema, o caminho é cartão na Vercel ou `ANTHROPIC_API_KEY`.
   - As chaves passaram pelo chat. **Trocar todas depois que o site estiver no ar.**
3. Ler os prints 19–24 em grupo (1 requisição): é o que falta para ter o corpus inteiro medido no
   caminho novo. Baixa prioridade — o acerto já foi demonstrado em 24 dos 30. Gasta cota do dia.
4. ~~Login~~ **feito em 2026-09-22** (usuário e senha fixos, ver "Login"). **Pendente para o site
   funcionar no ar**: as 5 variáveis que faltam na Vercel + novo deploy (ver "Deploy").
5. ~~Botão de tentar de novo para os prints que falharam~~ **feito em 2026-09-21** (ver "A tela").
6. ~~Miniatura do print na conferência~~ **feita em 2026-09-21**: a imagem vem do próprio
   arquivo que ainda está no navegador (`URL.createObjectURL`), sem ida ao servidor nem link
   assinado; clicar abre em tamanho grande num `<dialog>`.
6. Fechamento do mês: total por vendedora + PIX + a linha da Francyne (2% de `config!B2`).
7. Botão "buscar cadastros novos" chamando `sincronizarCadastro()`.

## Pastas sensíveis (gitignored)

`credentials/` (JSON da conta de serviço + xlsx de comissão), `dados/` (xlsx unificado),
`.env.local`, `_scratch/`. Não há git nesta pasta (OneDrive) — decisão pendente.

A chave antiga da conta de serviço (`87eb2523f349`) foi revogada e o JSON dela apagado. Em uso:
`a5ee23cc33a8`.
