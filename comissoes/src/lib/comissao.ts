/**
 * Dinheiro e comissão.
 *
 * Todo valor circula como inteiro em centavos. `float` só aparece no percentual
 * e no instante do arredondamento — nunca guardando dinheiro.
 */

/**
 * Lê um valor em real escrito por humano ou por OCR: "R$ 1.234,56", "1234,56",
 * "1.234", "12.50". Devolve centavos, ou `null` quando não dá para ter certeza.
 *
 * Regra de separador: com `.` e `,` juntos, a vírgula é decimal (pt-BR). Só com
 * vírgula, é decimal quando sobram 1 ou 2 dígitos. Só com ponto, é decimal apenas
 * quando sobram exatamente 2 dígitos e há um único ponto — "1.234" continua 1234.
 */
export function parseValorBRL(bruto: string | number | null | undefined): number | null {
  if (typeof bruto === 'number') {
    if (!Number.isFinite(bruto)) return null
    return Math.round(bruto * 100)
  }

  const texto = (bruto ?? '').replace(/\s|R\$| /gi, '')
  if (!texto) return null
  if (!/^-?[\d.,]+$/.test(texto)) return null

  const negativo = texto.startsWith('-')
  const corpo = negativo ? texto.slice(1) : texto

  const pontos = (corpo.match(/\./g) ?? []).length
  const virgulas = (corpo.match(/,/g) ?? []).length

  let inteiro: string
  let decimal: string

  if (virgulas > 1) return null

  if (virgulas === 1) {
    const [esq, dir] = corpo.split(',')
    if (dir.length > 2) return null
    inteiro = esq.replace(/\./g, '')
    decimal = dir
  } else if (pontos === 1) {
    const [esq, dir] = corpo.split('.')
    if (dir.length === 2) {
      inteiro = esq
      decimal = dir
    } else {
      inteiro = corpo.replace(/\./g, '')
      decimal = ''
    }
  } else {
    inteiro = corpo.replace(/\./g, '')
    decimal = ''
  }

  if (!/^\d*$/.test(inteiro) || !/^\d*$/.test(decimal)) return null
  if (!inteiro && !decimal) return null

  const centavos = Number(inteiro || '0') * 100 + Number(decimal.padEnd(2, '0') || '0')
  if (!Number.isSafeInteger(centavos)) return null
  return negativo ? -centavos : centavos
}

/** Centavos para exibição: 123456 → "R$ 1.234,56". */
export function formatarBRL(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/**
 * `pct` é o percentual como as pessoas falam: 10 = 10%. Arredonda para o centavo
 * mais próximo, com meio centavo subindo.
 */
export function calcularComissao(valorCentavos: number, pct: number): number {
  if (!Number.isInteger(valorCentavos)) {
    throw new Error(`valor precisa estar em centavos inteiros, recebi ${valorCentavos}`)
  }
  if (!Number.isFinite(pct) || pct < 0) {
    throw new Error(`percentual inválido: ${pct}`)
  }
  return Math.round((valorCentavos * pct) / 100)
}

/** Percentual escrito como "10", "10%", "10,5%" ou já numérico. */
export function parsePercentual(bruto: string | number | null | undefined): number | null {
  if (typeof bruto === 'number') return Number.isFinite(bruto) && bruto >= 0 ? bruto : null
  const texto = (bruto ?? '').replace(/\s|%/g, '').replace(',', '.')
  if (!texto || !/^\d*\.?\d+$/.test(texto)) return null
  const n = Number(texto)
  return Number.isFinite(n) && n >= 0 ? n : null
}
