# STATE.md — handoff

Reescrito a cada handoff. Não acumula histórico.

## Onde o trabalho está (2026-09-20)

Entregue, testado, commitado e no ar: hub `/cupons`, reativação da C&A por link
e correção do link geral da Renner. Três commits: `06265bd` (código), `c69eba3`
(documentação), `6f1c649` (correções da revisão de acabamento).

`npm test` → 55 testes, 0 falhas. Detector do Impeccable → 0 achados.
Contraste medido em `/cupons` e `/franindica` → 0 pares abaixo do mínimo.

A revisão de acabamento do Impeccable voltou com `disposition: fix` e 8 itens;
todos os 8 foram aplicados, reconferidos por captura e publicados. Três eram de
veracidade, não de estética: a página da C&A afirmava "não tem cupom" no herói e
"use o cupom PRIMEIRA" mais abaixo sem dizer de quem era cada um; o assistente
respondia "Cupom de primeira compra: C&A e Dress To" logo acima do cartão que
diz "sem cupom"; e o rótulo em caixa alta do `LinkBox` era kicker. Há teste de
regressão para os dois primeiros.

Uma recomendação da revisão foi recusada com motivo declarado: estender a
remoção do rótulo em caixa alta para `.perks__title`. Ali o rótulo é o título do
próprio cartão (a descrição é o corpo), não uma etiqueta acima de um título — e
mudar isso mexeria nas 13 páginas de loja. Fica como decisão separada.

## O que mudou nesta sessão

1. **`/cupons` — o hub da bio do Instagram.** Seis lojas (Farm, Dress To, Live,
   Riachuelo, C&A, Renner), os dois grupos de ofertas e um assistente de busca.
   Dados em `src/data/hub.mjs`, componentes em `src/components/hub/`, tokens em
   `body[data-brand='hub']`. Direção registrada em `.impeccable/surfaces/hub.md`.
   - A lista de seis é **curadoria da dona**, não "todas as ativas". As outras
     seis páginas continuam no ar e no sitemap, só não aparecem no hub.
   - O assistente (`matchHub`) é determinístico e roda no navegador. Ver o
     porquê em AGENTS.md e a decisão pendente abaixo.
2. **C&A reativada com outro mecanismo.** O cupom FRANINDICA não funciona mais;
   a parceria é o link `https://minhacea.cea.com.br/?lcea=NDk1MjZfYmUxMDU2`.
   `franindica` perdeu o campo `code` e ganhou `linkOnly: true`. A página não
   oferece nada para copiar — `CeaHero` usa `LinkBox` no lugar do `CodeBox`, e a
   assinatura diz "Indicação da", não "Código indicado pela".
   Redirect de `/franindica` removido do `vercel.json`.
3. **Link geral da Renner** trocado para `https://tidd.ly/4ywSP6S` (era
   `tidd.ly/4fUB3DA`). O da Riachuelo já estava certo — nada a mudar.
4. **Link interno.** Toda página de loja agora linka para `/cupons` no rodapé.
   Era o maior buraco de SEO/busca por IA: nenhuma página linkava para outra.
5. **Cor própria do site.** `#d91e36` (o vermelho do favicon) decidido como a
   cor de assinatura, escopado só ao hub. Ver AGENTS.md, seção "Working with
   the data".

## Decisões pendentes da dona

1. **O assistente do hub é busca determinística, não um modelo de linguagem.**
   Ela pediu "suporte de IA 24/7". Trocar por LLM exige uma função serverless na
   Vercel, chave de API, custo por mensagem, endpoint público sujeito a abuso, e
   traz risco de inventar código de cupom. Decisão de negócio, não de design.
2. **As outras seis lojas (Oh Boy, Animale, Fábula, Off Premium, Le Lis, ZZ Mall)
   ficaram fora do hub** porque ela listou seis marcas explicitamente. Basta
   acrescentar a `source` em `src/data/hub.mjs` se ela quiser.
3. Perfis sociais além do Instagram (TikTok, YouTube, @fran.na.farm) para o
   `sameAs` do schema — perguntado, não respondido.

## Pendências do lado dela (fora do código)

- Pausar/repontar campanhas do Google Ads que apontem para `/mariafilo`
  (redireciona 307 para a home). `/franindica` voltou e já não redireciona.
- Pedir reindexação de `/cupons` e `/franindica` no Search Console, e conferir
  se o sitemap novo foi lido (14 URLs).
- Pôr `cuponsdafran.com.br/cupons` na bio do Instagram.

## Armadilhas desta máquina

- 3.7GB de RAM: `astro build` estoura se houver dev/preview server ou Chromium
  headless aberto. Serialize. O `gen-og.mjs` chegou a falhar por ETIMEDOUT com
  69MB livres — o timeout do Edge nele subiu para 3 min por isso.
- Matar só o Edge desta sessão (linha de comando contendo `_scratch`), nunca o
  navegador dela.
