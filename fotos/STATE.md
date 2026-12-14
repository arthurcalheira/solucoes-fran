# Estado do site de fotos

Veio do repositório `scraper-lojas` (branch `claude/site-fotos-drive`) em 14/12/2026; o histórico dos commits ficou lá.

## Como está
- Roda no Easypanel, projeto `bot`, serviço `pecas-drive`: fonte "Dockerfile" com o `fotos/Dockerfile.easypanel` colado (baixa este repositório no build), porta 80. Deploy é manual.
- Sem senha (decisão da Fran, 13/12): quem tiver o endereço pode criar fotos na pasta, nunca apagar.
- Apps Script na conta arthurcalheira00@gmail.com, com acesso de Editor na pasta "Agente Renner". Salvar foto testado em 13/12: o nome sai sem extensão.
- Busca: C&A acha pela referência de 7 dígitos (confirmado com ela). Riachuelo acha nome, foto e link desde 14/12: o VPS principal manda o catálogo no fim de cada rodada (`deploy/fotos.env` + `rodar.sh` do `scraper-lojas`, `CATALOGO_TOKEN` no Easypanel); o catálogo fica em memória, então depois de um deploy volta na rodada seguinte. Renner acha a peça, mas a conversão etiqueta → código da cor nunca foi conferida numa peça real.
- Leitura da etiqueta por IA ligada (`ANTHROPIC_API_KEY`).

## Falta
- Renner: um par real etiqueta × código do aplicativo para acertar `busca.py`.
- Regra do "Multi" (perguntar a ela).
