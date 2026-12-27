# Estado do site de fotos

Veio do repositório `scraper-lojas` (branch `claude/site-fotos-drive`) em 14/12/2026; o histórico dos commits ficou lá.

## Como está
- Roda no Easypanel, projeto `bot`, serviço `pecas-drive`: fonte "Dockerfile" com o `fotos/Dockerfile.easypanel` colado (baixa este repositório no build), porta 80. Deploy é manual.
- Sem senha (decisão da Fran, 13/12): quem tiver o endereço pode criar fotos na pasta, nunca apagar.
- Apps Script na conta arthurcalheira00@gmail.com, com acesso de Editor na pasta "Agente Renner". Salvar foto testado em 13/12: o nome sai sem extensão.
- Busca: C&A acha pela referência de 7 dígitos (confirmado com ela). Riachuelo acha nome, foto e link desde 14/12: o VPS principal manda o catálogo no fim de cada rodada (`deploy/fotos.env` + `rodar.sh` do `scraper-lojas`, `CATALOGO_TOKEN` no Easypanel); o catálogo fica em memória, então depois de um deploy volta na rodada seguinte. Renner validada ao vivo em 27/12/2026 com 11 códigos reais da pasta do Drive (`Agente Renner`) contra o feed (`9.358` SKUs) e páginas da Renner: 11/11 encontradas com nome, cor, tamanho e conversão etiqueta → código da cor corretos (ex.: `930948092` → `930948121`, conferido com a foto real da blusa branca).
- Leitura da etiqueta por IA ligada (`ANTHROPIC_API_KEY`), com modelo padrão válido (`claude-sonnet-4-6` via `tool_choice` estável), chips clicáveis quando a IA lê vários números e detecção binária de tipo de imagem para Android/WebViews.
- Envio de fotos ao Drive otimizado para 4G no celular (`prepararFotoEnvio` reduz fotos > 1,5 MB ou HEIC/WebP para JPEG até 2400px no cliente antes de enviar) e cache de catálogo em disco (`CACHE_DIR`, padrão `/tmp/fotos-cache`; se montar volume persistente no Easypanel, sobrevive a redeploys).
- `"Multi"`: mantido manual como a Fran usa (também serve para o robô da Farm).

## Falta
- Apertar **Deploy** no serviço `pecas-drive` do Easypanel para subir estas correções.
