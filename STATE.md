# STATE.md — handoff

Reescrito a cada handoff. Não acumula histórico.

## Onde o trabalho está (2026-09-20, segunda rodada)

Entregue, testado e no ar: foto nova, hub enxuto, código nas duas prateleiras.
Ver o último commit e `npm test` para o estado exato.

## O que existe hoje

- **`/cupons`** — o hub da bio do Instagram. Ordem: apresentação → **grupos de
  oferta** (faixa vermelha enxuta: uma linha por grupo, sem parágrafo) → as seis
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
- **Redes** — Instagram, TikTok e YouTube (`@fran.calheira`).

## Pendente, e só a dona destrava

1. **Frase de abertura do hub.** Ela pediu que tenha mais relação com a bio do
   Instagram. A bio não é legível sem login: falta ela colar o texto. Onde
   mexer: `masthead__lead` em `src/components/hub/HubMasthead.astro` e a linha
   "Moda e achados · 160 mil seguidoras".
2. **Página da Live** ainda diz "Código de vendedora" enquanto o cartão do hub diz
   "voucher" (a dona confirmou que o da Live é voucher; só o cartão foi mudado).
   Trocar a página muda título/descrição de uma página com tráfego pago.
3. **TikTok não verificado.** O @ entrou pela palavra dela.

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
