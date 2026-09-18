# STATE.md

Handoff de sessão — o que uma sessão nova (Claude Code ou Codex) precisa saber
antes de continuar. Não é histórico permanente: reescreva as seções abaixo a
cada handoff, não acumule entradas antigas. Git (`git log`) já é o registro
histórico; isto é só o estado vivo agora.

## Antes de fazer qualquer coisa

Rode `git status` e `git diff --stat`. O resumo abaixo foi tirado em
2026-09-18 e fica velho rápido — trate como ponto de partida, não como
verdade atual.

## Estado em 2026-09-18

- Todo o trabalho pendente desde 2026-09-13 foi commitado, separado em
  commits por mudança lógica (dois grupos em todas as páginas, botão do grupo
  ao lado do CTA, pulso nos botões de grupo, feedback do Copiar, Fábula no
  CodeBox compartilhado, passes da Farm, correções de layout, movimento).
  Árvore limpa. Os testes (26/26) passaram sobre o estado final; os commits
  intermediários não foram buildados um a um.
- `cuponsdafran.com.br` está servido pela Vercel com HTTPS (apex + `www`).
  Detalhes de DNS/certificado em `AGENTS.md` → "Deploy & domain".
- O link do "Grupo Renner / RCHLO / C&A" mudou de `BvwDGxSyny67OV0loLpS9p`
  para `DypCI516GQh92YMIlphNNH` numa sessão anterior (já em produção). Não há
  registro de onde veio a instrução — se o grupo antigo ainda for o certo,
  reverter em `src/data/pages.mjs`.

## Próximo passo

1. Subdomínios antigos do Builderall (`farm.cuponsdafran.com.br`,
   `fabula.cuponsdafran.com.br`, `animale`, `mariafilo`, `ohboy`,
   `offpremium` — ainda apontando pra "CDN baseada na geolocalização" do
   Builderall) ficaram órfãos. Decidir com o usuário se apaga esses registros
   DNS ou deixa (o site novo usa paths `/farm`, `/fabula`, não subdomínios).
   Se algum anúncio antigo ainda aponta pra subdomínio, apagar quebra o
   anúncio — checar antes.
