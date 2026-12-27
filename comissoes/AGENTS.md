<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Comissões de vendedoras

Site interno onde a funcionária sobe os prints de dashboard que as vendedoras mandam todo mês, a IA lê
o valor vendido, **ela confere na tela**, e só então o sistema grava na planilha e calcula a comissão.

Quem usa: uma funcionária que não usa IA e não é técnica, e o dono (Arthur). O site tem que funcionar
como um formulário comum.

## Regras que não se quebram

1. **Nada vai para a planilha antes da aprovação humana.** O valor lido vira pagamento; a IA sugere, a
   pessoa confirma.
2. **A IA recebe só a imagem do print.** CPF, PIX e telefone nunca são enviados para a API de IA.
3. **Dinheiro em centavos** (inteiro). Nada de `float` para valor ou comissão.
4. **A planilha é a fonte da verdade** do percentual de comissão. O código não guarda regra de negócio
   de pagamento.
5. **Duplicata é erro, não aviso silencioso.** Mesmo código + mesmo mês já gravado precisa aparecer na
   tela antes de gravar de novo.
6. **Falha de leitura de um print não derruba o lote.** A linha fica marcada para tentar de novo.

## Dados

- **Planilha de cadastro** (Google Sheets, aba `Página1`, ~1.640 linhas): nome, `CÓDIGO` da vendedora na
  marca (`7H####` / `7F####`), CPF, PIX, Instagram, status.
  Os dados são sujos: CPF preenchido com e-mail, telefone na coluna de e-mail, códigos com espaço
  sobrando, e ~480 linhas com texto livre no lugar do código ("outra multi", "ERRO: …", vazio).
  **Sempre normalize antes de comparar** e nunca assuma que o código é único ou válido.
- **Planilha de vendas/comissão**: onde o sistema grava. Aba `registros` guarda o histórico (uma linha
  por print aprovado, incluindo o que a IA tinha lido antes da correção).

### Planilha no Google (ver STATE.md)

Desde 2026-09-22 é **uma só: a planilha do próprio formulário** ("Quer ser Vendedora Digital Farm?",
`1SnMeC0S…`), a pedido do Arthur. O Forms escreve na aba `Página1`; o sistema **só lê** a `Página1` e
grava nas outras: `dados`, `vendas`, `config`, `registros` (+ `sem_codigo`, `conferir`,
`duplicatas_removidas`, de auditoria). **Nunca renomeie, ordene, insira coluna ou apague linha na
`Página1`: é o que mantém o Forms gravando.** Não mude o fuso da planilha (GMT): o Forms carimba a
hora das respostas nele. A antiga "Vendedoras - Claude Code" (`1VbxP1u…`) ficou como cópia de
segurança de 2026-09-22 e não é mais usada. A planilha é **pt_BR**: fórmulas escritas
pela API usam `;` como separador (com `,` vira `#ERROR!`). CPF/PIX/telefone/CEP/mês/código são texto,
e as colunas já vêm com formato TEXTO no molde. **Em `vendas`, grave com `updateCells` +
`fields: 'userEnteredValue'` (`escreverIntervalos`), nunca com `values.update`** — medido na planilha
real: `USER_ENTERED` interpreta (mês vira data, `7E0004` vira número), `RAW` zera o formato TEXTO, e
gravar `""` para "limpar" também zera. Para limpar use `values:batchClear`. Histórico bruto de comissão
fica em `credentials/*.xlsx` (uma aba por mês; não é fonte para o site).

As vendedoras se cadastram pelo formulário, que cai na `Página1`. `src/lib/sincronizacao.ts` copia
para `dados` quem ainda não está lá (mesma planilha agora); nada é apagado nem sobrescrito.

`config!B1` = % de comissão da vendedora. `config!B2` = % da Francyne sobre o total de vendas do mês
(entra no fechamento, não na linha da vendedora).

## Como são os prints (visto em 2026-09-20)

Painel `maisvendas.somalabs.com.br`, aberto no celular. **Um print não é de uma vendedora: é uma
lista com ranking.** Cada linha traz posição (`207º`), nome (só o primeiro nome ou parte dele),
código (`7H9256`) e valor (`R$ 99,00`). No topo aparece o filtro do período (`Mês` / `Dia` /
`Personalizado`) e o mês escolhido (`Ago, 2026`). Cabem ~7 linhas por tela, e o ranking passa de
200 posições — então **vários prints cobrem um mês**, e eles se sobrepõem quando a pessoa rola a
tela.

Cada linha aparece em **um de dois desenhos**, e os dois convivem no mesmo print:

```
32º  Bruna              R$ 3.759,51     posição e nome na mesma linha
     7F5664

36º                                     posição sozinha, nome embaixo
Paloma Sousa            R$ 3.488,67
7I0027
```

Existe também **linha sem nome nenhum**, só posição + código + valor (55º `7E0653`). Não é erro de
leitura: o painel não tem o nome. A linha vale e precisa ser gravada.

Consequências para a leitura:

- A IA devolve **uma lista de linhas por print**, não um valor só.
- **Os prints vão para a IA em grupos de 6 por requisição** (`src/lib/limites.ts`). O teto do
  Gemini grátis é de **20 requisições por dia, por modelo**, e conta requisições, não imagens; um
  print por chamada não fecha nem um mês. A IA devolve as linhas com o número da imagem de onde
  saíram, e é isso que liga a linha à miniatura. Medido: 168/168 linhas certas. **Subir o 6 exige
  medir de novo** (`_scratch/mede_multi.mts`). **Rodízio de modelos** (`MODELOS_PADRAO` em
  `leitura.ts`): cada modelo tem sua cota de 20/dia, então 429 (cota) ou 503 ("high demand") passa
  para o próximo; qualquer outro erro para na hora. Todos ocupados → espera 8 s e tenta de novo só
  os ocupados. O erro só é "cota" quando acabou em todos, e aí a tela para de enviar. **Só entra no
  rodízio modelo medido contra o gabarito.** Não ligue o retry automático do SDK: ele repete até 429.
- **Mesma vendedora repetida entre prints com o mesmo valor = sobreposição de rolagem**, não erro:
  junta em uma linha só. Valor diferente para o mesmo código e mês = conflito, vai para conferência.
  (Na amostra de 30 prints de ago/2026 não houve **nenhuma** sobreposição — 7 linhas por print,
  4º ao 213º sem repetir. Mas a junção continua obrigatória: depende de como a pessoa rola.)
- Linha com `R$ 0,00` não gera comissão — não grava.
- A posição do ranking mede a completude: se as posições lidas pulam (207, 208, 213), falta print
  no meio. **Isso é aviso, não trava** (decisão do Arthur em 2026-09-21): grava-se o que foi lido e
  a falta fica registrada. Mês incompleto é aceitável; o que não é aceitável é pagar sem conferir.
  O buraco mais fácil de passar batido é o **começo** — na amostra de ago/2026 faltavam justamente
  o 1º, 2º e 3º colocados.
- O nome no print é curto ("Ana", "Marcia") e não serve para casar sozinho. **O código manda.**
- O mês vem escrito no próprio print: conferir contra o mês escolhido na tela antes de gravar.

Armadilhas visuais confirmadas nos 30 prints de exemplo:

- **O código tem a letra `I`** (`7I0027`, `7I0707`, `7I0089`…) e tem o dígito `0` e o dígito `1`.
  Confundir `I`/`1` ou `O`/`0` troca a vendedora. O código é sempre `7` + letra + 4 dígitos.
- Os prints **não têm resolução fixa** (apareceram 739×1600 e 591×1280). Nada de posição fixa.
- A primeira e a última linha da tela podem vir **cortadas ao meio**. Só valem as linhas em que dá
  para ler posição, código e valor; o resto se ignora (o print vizinho cobre).
- O valor usa formato pt_BR (`R$ 3.759,51`): ponto é milhar, vírgula é decimal.

## Como casar print → vendedora

Na ordem: código exato → nome exato → nome parecido (marca para revisão) → não encontrada (linha em
vermelho, busca manual). Nunca casar em silêncio por semelhança.

## Estrutura

```
src/lib/          lógica pura, testável sem rede (normalização, casamento, comissão)
src/app/          rotas e telas
_scratch/         temporários, fora do git
```

## Comandos

```
npm run dev       # desenvolvimento
npm run build     # build de produção
npm test          # testes (node:test)
npm run lint
```

## Credenciais

Ficam no `.env.local` (fora do git). Ver `.env.example` para a lista. Se faltar variável, o código deve
falhar com mensagem dizendo **qual** variável falta — nunca com valor inventado ou silêncio.

## Acesso e deploy

- **Login é usuário e senha fixos** (`ACESSO_USUARIOS`, `ACESSO_SEGREDO`), por decisão do Arthur.
  O middleware fecha tudo menos `/entrar`, e **toda Server Action chama `exigirLogin()`** — o
  middleware protege rota, quem grava é a ação. Quem aprovou vem do cookie assinado, **nunca de
  um parâmetro vindo do navegador**.
- Produção: https://comissoes-vendedoras.vercel.app (`fran-calheira/comissoes-vendedoras`), deploy
  com `vercel deploy --prod` (a pasta não tem git). **O `.vercelignore` é o que impede
  `credentials/`, `dados/` e o `.env.local` de subirem** — não apague; ao criar pasta sensível
  nova, acrescente lá. Confira o que subiu pela API de arquivos do deployment.
- Na Vercel o corpo de uma requisição tem **teto de 4,5 MB**; `bodySizeLimit` não sobe isso.
