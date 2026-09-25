# STATE.md — handoff

Reescrito a cada handoff. Não acumula histórico.

## Onde o trabalho está (2026-09-25)

**Commitado, NÃO publicado:** página `/grupos`, a landing do anúncio de Google Ads
dos grupos de WhatsApp (spec em
`../docs/superpowers/specs/2026-09-22-pagina-grupos-design.md`, brief em
`.impeccable/surfaces/grupos.md`). Em 2026-09-25 a dona pediu para tirar a conversa
de WhatsApp de exemplo ("representação de um celular"): o componente `ChatPreview`
saiu, o topo virou coluna única (40rem) também no desktop e o piso de palavras do
teste caiu de 350 para 300 (a página tem 346). Testes 67/67. No 390x844 os dois
botões e a linha de confiança terminam em 569px.

Próximo passo:
1. Ela ver o preview (`npx astro preview --port 4399 --host`, depois `/grupos`;
   na rede local `http://192.168.0.65:4399/grupos`). Se o celular não abrir,
   oferecer deploy de prévia na Vercel.
2. No desktop, sem a conversa, a metade direita do topo ficou vazia. Perguntar
   se ela quer algo ali (ex.: a foto dela) ou se fica assim (o tráfego do anúncio
   é quase todo celular).
3. Deploy de produção só com o ok dela. Depois ela troca a URL final do anúncio
   para `/grupos` e confere a conversão primária (ver "Pendências fora do código").
4. OneDrive estava fechado nesta máquina desde 2026-09-22 (não fomos nós);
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
