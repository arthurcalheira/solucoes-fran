# AGENTS.md

Este repositório guarda dois sites da Fran Calheira, cada um com deploy próprio na Vercel.

| Pasta | Site | Instruções |
| --- | --- | --- |
| raiz (`index.html`, `assets/`, `painel/`, `supabase/`, `fotos/`) | Vitrine — vitrine.cuponsdafran.com.br | `README.md` e `fotos/STATE.md` |
| `cuponsdafran/` | Cupons — cuponsdafran.com.br (Astro) | **Leia `cuponsdafran/AGENTS.md` antes de mexer** |

- Os dois não compartilham código nem build. Comandos `npm`/`astro`/`vercel` do site de cupons
  rodam de dentro de `cuponsdafran/`. Nada dele roda na raiz.
- O deploy da vitrine publica a raiz. `.vercelignore` exclui `cuponsdafran/` para o código do
  site de cupons não ir junto.
- Nenhum dos dois projetos da Vercel está ligado ao GitHub: push não publica. Cada deploy é feito
  pela Vercel CLI, de dentro da pasta do site.
