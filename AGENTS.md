# AGENTS.md

Este repositório unifica os projetos da Fran Calheira, cada um com deploy próprio.

| Pasta | Projeto / Site | Instruções |
| --- | --- | --- |
| raiz (`index.html`, `assets/`, `painel/`, `supabase/`) | Vitrine — `vitrine.cuponsdafran.com.br` | `README.md` |
| `cuponsdafran/` | Cupons — `cuponsdafran.com.br` (Astro) | **Leia `cuponsdafran/AGENTS.md` antes de mexer** |
| `desapegos/` | Desapegos — `desapegos.cuponsdafran.com.br` (Next.js) | **Leia `desapegos/AGENTS.md` e `desapegos/STATE.md` antes de mexer** |
| `comissoes/` | Comissões de Vendedoras — `comissoes-vendedoras.vercel.app` (Next.js) | **Leia `comissoes/AGENTS.md` e `comissoes/STATE.md` antes de mexer** |
| `fotos/` | Ferramenta de Etiquetas / Drive (Python, Easypanel) | `fotos/README.md` e `fotos/STATE.md` |

- Os projetos não compartilham código nem build. Comandos `npm`/`npx`/`astro`/`next`/`vercel` de cada site rodam de dentro da sua própria pasta (`cuponsdafran/`, `desapegos/`, `comissoes/`).
- O deploy da Vitrine publica a raiz. `.vercelignore` exclui `cuponsdafran/`, `desapegos/`, `comissoes/`, `fotos/` e `supabase/` para que o código dos outros projetos não vá junto.
- Nenhum dos projetos da Vercel está ligado ao GitHub: `git push` não publica automaticamente. Cada deploy na Vercel é feito pela Vercel CLI (ou API) usando a respectiva pasta; `fotos/` é publicado manualmente no Easypanel (`bot` / `pecas-drive`).
