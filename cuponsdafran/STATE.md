# STATE.md — handoff

Reescrito a cada handoff. Não acumula histórico.

## No ar e commitado (2026-12-16): varredura completa de SEO, GEO/AEO, conversão, performance e visual

- **GEO / AEO (Busca com IA):** criados endpoints automáticos `src/pages/llms.txt.js` e
  `src/pages/llms-full.txt.js` (derivados de `pages.mjs`/`hub.mjs`/`seo.mjs`, sem duplicar códigos
  e sem vazar lojas inativas ou `/grupos/*`); `robots.txt` expandido para todos os crawlers de busca
  com IA e referência ao `llms.txt`; JSON-LD em `Layout.astro` enriquecido com `FAQPage`, `HowTo`,
  `Offer` nas páginas de loja, dois `ItemList`s no hub (`#lojas` + `#mais-lojas`), `speakable`,
  `Person` completo e ligação de ecossistema com `vitrine.cuponsdafran.com.br`.
- **SEO Técnico & Segurança:** `lang="pt-BR"`, `meta robots` (`max-image-preview:large, max-snippet:-1`),
  Twitter Cards completos, `og:image:type`, `<link rel="alternate" type="text/markdown" href="/llms.txt">`,
  `theme-color` por marca (mantendo `#103529` em `/grupos/*`), headers de segurança + cache longo
  (`/_astro/*`, `/og/*`, `/llms.txt`, `X-Robots-Tag: noindex` em `/grupos/*`) em `vercel.json`,
  e linkagem interna entre lojas com `RelatedStores.astro`.
- **Conversão, UX, Performance & A11y:**
  - `CopyScript.astro`: fallback `execCommand('copy')` para WebViews (Instagram/WhatsApp/TikTok) + clique em qualquer ponto do código.
  - `CodeBox.astro` + `Icon.astro`: corrigido bug de CSS escopado que mostrava `✓ Copiar` antes do clique (agora exibe ícone de cópia e troca para `✓ Copiado!`); classe `.codebox--long` impede quebra no meio da palavra em códigos longos (`FRANCALHEIRA`, `FRANNOCLOSET`, `ZZCUPOM4452`).
  - `riachuelo.svg` otimizado de 49 KB (export Lottie) → 6,7 KB (-86,5%), reduzindo `/cupons/index.html` de 208 KB → 134 KB (-35,5%) e `/riachuelo/index.html` de 85 KB → 58 KB (-31%); `fetchpriority="high"` nos heróis LCP de todas as marcas e no avatar do hub.
  - `AboutStore.astro` redesenhado com selo de atualização, passos numerados em cards e FAQ escaneável; `<main id="conteudo">` + `.skip-link` em todas as páginas indexáveis; `HubMasthead.astro` com pílula "Buscar loja ou peça" no desktop e primeira linha de lojas acima dos 800px; `RennerHero.astro` com recado no topo esquerdo no celular (rosto 100% livre) e `CeaHero.astro` com `object-position: 50% 3%` no celular.
- **Verificação:** `npm test` **85/85** (incluindo nova suíte `tests/build-geo.test.mjs`); inspeção visual em Chromium (390×844, 360×640 e 1280×800) com **0 erros de console**.

## No ar e commitado (2026-10-12): velocidade das landings de grupo

Queixa: leads saindo de `/grupos/<slug>` antes do clique porque a página demorava.
Regras e porquês em AGENTS.md ("Load speed on the Ads landings").

- `astro.config.mjs`: CSS embutido no HTML em todas as páginas.
- `Layout.astro`: nas landings, fontes do próprio domínio (`src/assets/fonts/`) no lugar
  do Google Fonts, e GTM + pixel começam no `load` (teto de 3s). Sem preload de fonte.
- `GruposHero.astro`: foto `eager` + `fetchpriority="high"`. `GroupButton.astro`: o
  brilho do botão anima por `transform`, não por `left`.
- `npm test` 79/79. Conferido por CDP no build local: as três landings sem rolagem em
  360x640, 390x664 e 390x844, fontes carregadas; `/renner` idêntica à produção.
- Publicado em 2026-10-12 (`vercel --prod`) e conferido por `curl` nas três landings.
- Medido em produção (Edge headless, Slow 4G simulado, sem throttle de CPU, conexão
  quente): antes pintava em ~650–950 ms, foto em ~1300 ms; agora pinta em ~340–400 ms,
  foto em ~680 ms, fontes em ~800 ms. O GTM começa em ~830 ms (antes ~410 ms) e o
  gtag termina em ~3,8 s (antes ~4,1 s). Não medido em celular de verdade.

Próximo: conferir no Gerenciador de Eventos do Meta e no GTM que PageView/Lead seguem
chegando com o rastreio adiado, e acompanhar se a taxa de clique das landings sobe.

## No ar e commitado (2026-10-06): pixel do Meta nas landings de grupo

Desde 2026-10-05 dois anúncios do Meta (campanha de Leads da Farm) apontam para
`/grupos/farm-dressto`, e a página não avisava o Meta de visita nem de lead. Diagnóstico
no projeto `trafego meta`, `analises/2026-10-06-leads-grupos/v1/`.

- `src/layouts/Layout.astro`: constante `META_PIXEL_ID` (`1333079899040505`) e um
  `<script is:inline>` só para `page.kind === 'grupos'`. Eventos iguais aos das landings
  antigas (`francalheira.com.br`): `PageView` e `ViewLP` ao carregar; `Lead` e
  `ClickGrupo` no clique em link `chat.whatsapp.com`. O clique é só ouvido (sem
  `preventDefault`): o `<a href>` segue sendo o gatilho do GTM. Hub e lojas ficam sem pixel.
- `tests/build-grupos.test.mjs`: um teste por landing e um que garante que hub e lojas
  não carregam o pixel. `npm test` 76/76.
- Publicado em 2026-10-06 17:53 (`vercel --prod`). Conferido em produção por `curl`: as
  três landings de `/grupos` trazem o pixel; `/`, `/cupons` e `/renner` não.
- `node _scratch/checa_pixel.mjs` simula os eventos do HTML construído num DOM de
  mentira. **Não foi testado em navegador de verdade.**

Falta confirmar com tráfego real, no projeto `trafego meta`:
`GET /1333079899040505/stats?aggregation=host` precisa passar a listar
`cuponsdafran.com.br` (a estatística do pixel atrasa 1–2 h).

Armadilha desta sessão: o build local morreu duas vezes por falta de memória com o commit
do Windows em 14,6 de 15,0 GB, e não era o OneDrive (várias sessões e um `next dev` de
outro projeto abertos). Passou na terceira tentativa, com ~640 MB de folga.

## Onde o trabalho está (2026-09-26)

**No ar e commitado (2026-09-26):** grupo de achadinhos
(`achadinhosGroup` em `pages.mjs`, link `chat.whatsapp.com/LAUSupgcVpcJeQOszczPfq`).
- `/grupos/achadinhos`: landing de anúncio no mesmo cartão dos outros grupos,
  com marketplaces em pílulas neutras (Shopee, Amazon, Mercado Livre e Shein) e
  sem a caixa "+15 mil" nem "Só a Fran posta", que ela não confirmou para este grupo.
- Hub: terceira linha "Achadinhos" na faixa de grupos. As páginas de loja não mostram.
- `npm test` 72/72. Medido por CDP: a landing cabe sem rolar em 360x640,
  390x664, 390x844 e 1280x800; no hub, o cartão da Farm termina em 840px de 844
  (sem folga).
- A frase da comissão saiu da página de achadinhos a pedido dela; a nota ficou
  só "Fran Calheira cria conteúdo de moda há mais de 6 anos."
- Próximo: ela apontar o anúncio para
  `https://cuponsdafran.com.br/grupos/achadinhos`.

**Antes disso (2026-09-25), no ar e commitado:** landings do anúncio dos grupos de WhatsApp, uma por grupo,
redesenhadas a pedido da dona a partir de `frannocloset.grupoviip.com`: uma tela só,
sem rolagem nem rodapé, botão pulsando sem parar (decisão dela, passa do WCAG 2.2.2),
"🔥 Gratuito · Vagas limitadas" e "+15 mil mulheres" (pedidos por ela; antes era
"cerca de 10 mil").
- `https://cuponsdafran.com.br/grupos/farm-dressto`
- `https://cuponsdafran.com.br/grupos/renner-riachuelo-cea`

`/grupos` com os dois botões saiu (ela não ia usar), e a URL agora dá 404. Fundo
verde-escuro em html/body + `theme-color` para tirar as faixas brancas que ela via no
iPhone; conferido em headless (Chromium), **não num iPhone de verdade** — pedir para ela
confirmar.

Próximo passo:
1. Ela confirmar no iPhone que as faixas brancas sumiram.
2. Ela apontar cada anúncio do Google Ads para a página do grupo dele e conferir a
   conversão primária (ver "Pendências fora do código"). Risco a acompanhar: página
   curta está mais perto de "bridge page"; "+15 mil" precisa ser verdade.
3. OneDrive estava fechado nesta máquina desde 2026-09-22 (não fomos nós);
   perguntar se religa.

No ar e commitado (ver `git log`):
- Links novos dos dois grupos de WhatsApp em `offerGroups` (`pages.mjs`), que
  todas as páginas e o hub leem. Os campos antigos de grupo (`whatsappUrl`,
  `vipUrl`) foram apagados, e `CtaRow` só lê `groups`.
- Grupos em verde WhatsApp no site todo (tokens `--wa-*` em `global.css`).
- Hub: a busca virou a lupa do topo, que abre uma folha; a faixa dos grupos
  ganhou frase de chamada, botões maiores e "Grátis · Sai quando quiser". O
  cartão da Farm termina em 729px no 390x844.

Antes disso (2026-09-20): foto nova, hub enxuto, código nas duas prateleiras, no ar.

## O que existe hoje

- **`/cupons`** — o hub da bio do Instagram. Ordem: apresentação → **grupos de
  oferta** (faixa verde WhatsApp: frase de chamada + uma linha por grupo) → as seis
  lojas escolhidas → mais cinco parceiras → redes → texto de apoio.
  - No 390x844 o cartão da Farm, com o código, termina em 835px: cabe na
    primeira tela. Mexer na altura da apresentação, dos grupos ou do espaço
    acima da busca quebra isso — remedir.
  - Segunda prateleira agora mostra o código como a de cima. **Oh Boy saiu do
    hub** (a página continua no ar). Palavra do cartão: cupom (Renner,
    Riachuelo, Le Lis), voucher (Live, ZZ Mall), código (o resto).
  - Assistente de busca determinístico (`matchHub`), FLIP na reordenação.
- **Foto**: `src/assets/fran/avatar.jpg` é a foto que ela mandou (480x480,
  recorte de rosto). Vale para hub, `Signed` de todas as páginas e imagens OG.
- **C&A (`/franindica`)** — sem cupom, só o link parametrizado. Logo centralizado
  na placa do hub (viewBox recortado no glifo; antes descia 12px).
- **Frase de abertura do hub** vem da bio dela (colada em 2026-09-20): "Eu
  provo as tendências pra você não comprar errado" e "Looks que valorizam corpo
  real". Manter o parágrafo em ~3 linhas no celular (a dobra depende disso).
- **Live é voucher**, na página e no cartão (eyebrow, rótulo do box, botão,
  h1 "Voucher da Fran"). O valor FRANCALHEIRA não mudou. O `<title>` continua
  "Cupom Live da Fran: código …" como o da ZZ Mall, que também é voucher —
  é a palavra que as pessoas buscam.
- **Redes** — Instagram, TikTok e YouTube (`@fran.calheira`).

## Pendente, e só a dona destrava

Nada no momento. O @ do TikTok foi reconfirmado por ela (o TikTok segue sem
leitura automática, então não há verificação independente).

## Decisões dela que continuam de pé

- O assistente é busca determinística, não LLM. Trocar exige função serverless,
  chave de API, custo por mensagem e traz risco de inventar cupom.
- A lista das seis em destaque é curadoria, não "todas as ativas".

## Pendências fora do código

- Google Ads: a conversão primária da campanha dos grupos deve ser o clique no
  WhatsApp (`AW-17639403965/8yqu…`), não a `FS0f…`, que o GTM dispara em toda
  visualização de página do domínio.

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
