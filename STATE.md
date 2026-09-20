# STATE.md — handoff

Reescrito a cada handoff. Não acumula histórico.

## Onde o trabalho está (2026-09-20)

Tudo entregue, testado, commitado e no ar. `npm test` → 58 testes, 0 falhas.
Detector do Impeccable → 0 achados. Contraste medido em `/cupons` e
`/franindica` → 0 pares abaixo do mínimo.

Último commit publicado: `b48f3ac`.

## O que existe hoje

- **`/cupons`** — o hub da bio do Instagram. Ordem da página, definida pela
  dona: apresentação → **grupos de oferta** → as seis lojas escolhidas →
  mais seis parceiras → redes sociais → texto de apoio.
  - Duas prateleiras: `hubCards` (curadoria dela) e `hubMoreCards` (o resto
    das lojas ativas, em seção mais discreta). Trocar loja de prateleira é
    decisão dela.
  - Assistente de busca determinístico (`matchHub`), com movimento FLIP na
    reordenação. Ver AGENTS.md para a regra tópico × atalho.
  - Grupos reestruturados: cada um mostra as lojas que cobre em etiquetas da
    cor de cada marca, em vez de um rótulo escrito.
- **C&A (`/franindica`)** — sem cupom. A parceria é o link
  `https://minhacea.cea.com.br/?lcea=NDk1MjZfYmUxMDU2`. A página não oferece
  nada para copiar, e há teste que quebra se o código morto voltar.
- **Redes** — Instagram, TikTok e YouTube (`@fran.calheira`) no `sameAs` do
  schema e na faixa social do hub.

## Pendente, e só a dona destrava

1. **Foto do site.** Ela pediu para trocar `src/assets/fran/avatar.jpg` pela
   foto atual do Instagram. O Instagram não entrega foto de perfil sem login
   — nem por fetch nem por og:image —, então ela precisa mandar o arquivo.
   Ao trocar: manter o nome e o recorte quadrado; a imagem é usada no hub,
   no `Signed` de todas as páginas e nas imagens OG (rodar
   `node scripts/gen-og.mjs` depois).
2. **Frase de abertura do hub.** Ela pediu que tenha mais relação com a bio
   do Instagram dela. A bio também não é legível sem login. Falta ela colar o
   texto. Onde mexer: `masthead__lead` em
   `src/components/hub/HubMasthead.astro` (hoje: "Seis lojas parceiras, seis
   descontos meus…"), e a linha de identificação logo acima ("Moda e achados ·
   160 mil seguidoras").
3. **TikTok não verificado.** `https://www.tiktok.com/@fran.calheira` entrou
   pela palavra dela; o TikTok bloqueia leitura automática. Se o @ estiver
   errado, o `sameAs` do schema aponta para o nada.

## Decisões dela que continuam de pé

- O assistente é busca determinística, não LLM. Trocar exige função serverless,
  chave de API, custo por mensagem e traz risco de inventar cupom.
- A lista das seis em destaque é curadoria, não "todas as ativas".

## Pendências fora do código

- Pôr `cuponsdafran.com.br/cupons` na bio do Instagram.
- Pedir reindexação de `/cupons` e `/franindica` no Search Console.
- Pausar/repontar campanhas do Google Ads que apontem para `/mariafilo`
  (redireciona 307 para a home).

## Armadilhas desta máquina

- 3.7GB de RAM. Além do dev server e do Chromium, **o OneDrive derruba o
  build**: o projeto mora dentro da pasta dele e o serviço de sync chegou a
  segurar 4.1GB de commit. Diagnóstico e conserto em AGENTS.md, seção
  "This machine has 3.7GB RAM". Se for parado, tem que ser religado.
- Matar só o Edge desta sessão (linha de comando contendo `_scratch`), nunca o
  navegador dela.
- `cat <<'EOF'` neste shell come crase e barra invertida: arquivo com template
  literal ou regex escapada tem que ser escrito por ferramenta de escrita, não
  por heredoc.
