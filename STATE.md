# STATE.md

Handoff de sessão — o que uma sessão nova (Claude Code ou Codex) precisa saber
antes de continuar. Não é histórico permanente: reescreva as seções abaixo a
cada handoff, não acumule entradas antigas. Git (`git log`) já é o registro
histórico; isto é só o estado vivo agora.

## Antes de fazer qualquer coisa

Rode `git status` e `git diff --stat`. O resumo abaixo foi tirado em
2026-09-18 e fica velho rápido — trate como ponto de partida, não como
verdade atual.

## Estado em 2026-09-19

- SEO/GEO (opção B, etapa 1 + texto de apoio) **commitado e em produção**
  (2026-09-19, commits `f588f9c` e `20b4e90`): título/descrição únicos, OG,
  JSON-LD, seção "Como usar…" (`seo.mjs` + `AboutStore.astro`), canonical sem
  barra final, `sitemap.xml`, `robots.txt`. Verificado no ar: 13 URLs no
  sitemap, GTM e links de loja idênticos ao antes. Frases de comissão/afiliada
  e "Fran Calheira · 160 mil seguidores" confirmadas pelo usuário.
  `og:image` por loja (`public/og/*.jpg`, gerado por `scripts/gen-og.mjs`) no ar
  desde 2026-09-19. Decisões: sem `llms.txt` (Google diz que não ajuda), sem
  schema `FAQPage` (rich result aposentado), sem H1 novo (arte dos heros
  intocada), sem "atualizado em" (falta data verificada dos códigos).
- Favicons (`public/favicon.*`, `apple-touch-icon.png`, via
  `scripts/gen-favicon.mjs`) no ar desde 2026-09-19 — antes não havia nenhum e
  `/favicon.ico` dava 404.
- Auditoria de contraste por renderização (CDP/Edge, 430px, todas as 13 rotas):
  **nenhuma falha real**. O par branco-sobre-coral do Animale que eu havia
  sinalizado não é pintado em lugar nenhum (`--group-ink: #000000` e
  `--btn-bg/--btn-ink` já cobrem os dois usos) — alarme falso meu. As 7 falhas
  do Maria Filó são o falso positivo de fundo em gradiente já documentado no
  `AGENTS.md`; por pixel renderizado dão 5.48 a 14.57.
- Varredura das promoções públicas das 13 lojas (WebFetch nos domínios das
  próprias lojas — **nunca** nos links `tidd.ly`, que são de afiliada e um
  clique sujaria a atribuição). Três divergências corrigidas e no ar em
  2026-09-19: Oh Boy 10% com AME -> 15% de cashback; C&A `NOVOMINHA` ->
  `PRIMEIRA` (10% site / 20% app, sem mínimo); Dress To `APP15` ->
  `BEMVINDA15`. O bazar 50% da Dress To foi confirmado e ficou.
  Não confirmados, mantidos e pendentes de resposta da dona: `BEMVINDA20`
  (Oh Boy) e `NIVER15` (Dress To) — não aparecem no site das lojas, mas
  ausência não prova que morreram. Riachuelo e Animale deram timeout/página
  vazia (SPA) e não foram lidos; as páginas deles não afirmam promoção
  pública, então não há risco aberto.
- Benefícios dos códigos de vendedora informados pela dona em 2026-09-20 e
  **no ar** (commits `bd3efec`, `42868fc`): Farm 10% >= R$399; Riachuelo 10%
  >= R$99; Renner 15%; ZZ Mall 10%; Live 10% + frete grátis + cashback; Dress
  To 10% (entrou em `specialDiscounts`, porque o herói só renderiza
  `benefits[0]`); Oh Boy frete grátis R$280 -> R$450. Farm/Live/Riachuelo/
  Renner/ZZ Mall ganharam `BenefitList`. Le Lis "continua valendo" (sem
  mudança). Testes: benefício não pode citar código de outra loja; todo
  benefício precisa aparecer no corpo da página, não só no FAQ.
- Atualização da dona em 2026-09-20, **no ar** (`d20340b`, `0c5e63f`): Animale
  15% + frete grátis; Fábula 10% + frete grátis acima de R$198; Off Premium
  10%; Dress To frete grátis acima de R$400. **Maria Filó e C&A desativadas**:
  `inactive: true` nos dados, páginas renomeadas `_mariafilo.astro` /
  `_franindica.astro`, `/mariafilo` e `/franindica` redirecionam (307,
  temporário) para a home, fora do sitemap. Reativar: ver comentário em
  `pages.mjs`. Todas as páginas mostram "Atualizado em 20/09/2026" (constante
  `UPDATED` em `seo.mjs`, **à mão**) e `dateModified` no schema.
- Benefício do código agora **no herói**, colado no código (`highlight` em
  `pages.mjs` -> `CodeBox`). Custou ~60px, então a foto do topo encolheu no
  celular; medido a 390x844, o botão principal fica na tela em 11 de 11.
  Ao mexer no topo das páginas, re-medir (script de medição em `_scratch/`
  é local, gitignored; a regra e os números estão no `AGENTS.md`).
  Contraste renderizado: 0 falhas em todas as rotas (Live corrigido).
- **Ainda não confirmados pela dona:** `BEMVINDA20` (Oh Boy) e `NIVER15`
  (Dress To) seguem nas páginas sob a data "atualizado em 20/09/2026" — se
  não funcionarem mais, a data está afirmando algo que não foi verificado.
  **Campanhas do Google Ads** que apontem para `/mariafilo` ou `/franindica`
  agora caem na home (Farm): precisam ser pausadas ou reapontadas por ela.
- `cuponsdafran.com.br` está servido pela Vercel com HTTPS (apex + `www`).
  Detalhes de DNS/certificado em `AGENTS.md` → "Deploy & domain".
- O link do "Grupo Renner / RCHLO / C&A" (`DypCI516GQh92YMIlphNNH`) foi
  confirmado pelo usuário em 2026-09-18 como o correto.

## Próximo passo

1. SEO, próximas etapas: Search Console já verificado (DNS TXT, propriedade de
   domínio) e sitemap enviado com a URL completa em 2026-09-19; coletar desconto médio e validade real de
   cada código para "atualizado em" e números no texto. O plugin `claude-seo`
   está com runtime não pronto (`/seo setup` resolve). Snapshot do estado
   anterior de produção em `_scratch/prod-antes/` (gitignored) para comparar.
2. Usuário decidiu (2026-09-18) apagar os 6 subdomínios antigos do
   Builderall: `farm`, `fabula`, `animale`, `mariafilo`, `ohboy`,
   `offpremium` (.cuponsdafran.com.br). Todos `A → 137.131.215.227` e já
   quebrados (certificado vencido). Sem registro curinga. A remoção é manual
   no painel `dns.builderall.com/app/domains` (exige login, sem API). **Não**
   mexer em: `@ A 76.76.21.21`, `www` (CNAME → apex), MX `mail01.l4email.com`,
   TXT SPF, e os CNAMEs `mail`/`webmail`/`smtp`/`pop`/`imap`. Depois de
   apagados, confirmar NXDOMAIN (`dns.google/resolve?name=farm.cuponsdafran.com.br`
   → `Status: 3`) e que apex, `www` e MX seguem respondendo.
