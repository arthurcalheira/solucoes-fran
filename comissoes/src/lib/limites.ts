/**
 * Quantos prints vão juntos numa requisição à IA.
 *
 * O teto do nível grátis do Google é de 20 requisições POR DIA, por modelo, e ele conta
 * requisições, não imagens. Com 6 prints por vez, um mês de 30 prints gasta 5 requisições
 * em vez de 30.
 *
 * Medido em 2026-09-21 contra o gabarito de ago/2026: 3 requisições de 6 imagens,
 * 126 de 126 linhas certas (código, valor e print de origem). Subir este número exige
 * medir de novo (`_scratch/mede_multi.mts`): mais imagens por chamada é onde a leitura
 * pode começar a trocar linha de lugar.
 *
 * Este arquivo não importa nada de propósito: a tela (navegador) e o servidor usam o mesmo.
 */
export const PRINTS_POR_REQUISICAO = 6

/**
 * Na Vercel, o corpo de uma requisição a uma Function tem teto de **4,5 MB** (acima disso,
 * erro 413 e o grupo inteiro cai). O `bodySizeLimit` do `next.config.ts` não sobe esse teto.
 * 4 MB deixa folga para o envelope do formulário. Um print típico tem ~80 KB.
 */
export const BYTES_POR_REQUISICAO = 4 * 1024 * 1024

/**
 * Divide os prints em grupos, um por requisição, sem mudar a ordem. O grupo fecha ao
 * atingir a quantidade ou antes de passar dos bytes; um print sozinho maior que o
 * limite ganha grupo próprio em vez de sumir.
 */
export function agruparPorRequisicao<T extends { size: number }>(
  itens: readonly T[],
  porGrupo: number = PRINTS_POR_REQUISICAO,
  maxBytes: number = BYTES_POR_REQUISICAO
): T[][] {
  if (!Number.isInteger(porGrupo) || porGrupo < 1) {
    throw new RangeError(`porGrupo precisa ser um inteiro positivo (veio ${porGrupo}).`)
  }
  if (!(maxBytes > 0)) throw new RangeError(`maxBytes precisa ser positivo (veio ${maxBytes}).`)

  const grupos: T[][] = []
  let atual: T[] = []
  let bytes = 0

  for (const item of itens) {
    const cheio = atual.length >= porGrupo || bytes + item.size > maxBytes
    if (atual.length > 0 && cheio) {
      grupos.push(atual)
      atual = []
      bytes = 0
    }
    atual.push(item)
    bytes += item.size
  }
  if (atual.length > 0) grupos.push(atual)

  return grupos
}
