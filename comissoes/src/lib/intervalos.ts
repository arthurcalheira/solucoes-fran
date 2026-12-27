/**
 * Conversão de intervalo em notação A1 ("A3023:B3023", "D3023") para os índices da
 * grade que a API do Sheets usa em `updateCells`. Fica fora de `sheets.ts` (que é
 * `server-only`) para poder ser testada sem rede.
 */

export type Grade = {
  /** Índices começam em zero; os finais são exclusivos, como a API pede. */
  linhaInicial: number
  linhaFinal: number
  colunaInicial: number
  colunaFinal: number
}

const A1 = /^([A-Z]{1,2})(\d+)(?::([A-Z]{1,2})(\d+))?$/

/** "A" → 0, "Z" → 25, "AA" → 26. */
export function colunaParaIndice(letras: string): number {
  let indice = 0
  for (const c of letras) indice = indice * 26 + (c.charCodeAt(0) - 64)
  return indice - 1
}

export function intervaloParaGrade(intervalo: string): Grade {
  const m = A1.exec(intervalo)
  if (!m) throw new Error(`Intervalo "${intervalo}" não está em notação A1 (ex.: "A3023:B3023" ou "D3023").`)

  const [, colA, linhaA, colB = colA, linhaB = linhaA] = m
  const [c1, c2] = [colunaParaIndice(colA), colunaParaIndice(colB)]
  const [l1, l2] = [Number(linhaA), Number(linhaB)]
  if (l1 < 1 || l2 < l1 || c2 < c1) throw new Error(`Intervalo "${intervalo}" está invertido ou fora da grade.`)

  return { linhaInicial: l1 - 1, linhaFinal: l2, colunaInicial: c1, colunaFinal: c2 + 1 }
}
