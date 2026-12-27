/**
 * Mês de referência: como o painel escreve, como a planilha guarda e como a pessoa fala.
 *
 * Fica separado da leitura de propósito: a tela (navegador) precisa escrever o mês por
 * extenso, e não pode arrastar o módulo da IA junto para o pacote do cliente.
 *
 * Na planilha o mês é **texto** `AAAA-MM` (ver `AGENTS.md`): nada de `Date` aqui.
 */

const NUMERO_DO_MES: Record<string, string> = {
  JAN: '01', FEV: '02', MAR: '03', ABR: '04', MAI: '05', JUN: '06',
  JUL: '07', AGO: '08', SET: '09', OUT: '10', NOV: '11', DEZ: '12',
}

const POR_EXTENSO = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

/**
 * "Ago, 2026" → "2026-08". Aceita o que já vier no formato final. Devolve `null`
 * quando não dá para ter certeza — mês errado grava comissão no mês errado.
 */
export function normalizarMes(bruto: string | null | undefined): string | null {
  const texto = (bruto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim()
  if (!texto) return null

  const jaPronto = texto.match(/^\d{4}-(\d{2})$/)
  if (jaPronto) {
    const mes = Number(jaPronto[1])
    return mes >= 1 && mes <= 12 ? texto : null
  }

  const escrito = texto.match(/^([A-Z]{3})[A-Z]*\.?[,\s/]+(\d{4})$/)
  if (!escrito) return null
  const mes = NUMERO_DO_MES[escrito[1]]
  return mes ? `${escrito[2]}-${mes}` : null
}

/**
 * O mês a lançar por padrão: o que acabou. Os prints de setembro chegam em outubro, então
 * sugerir o mês corrente faria a comissão cair no mês errado.
 *
 * Conta no fuso do Brasil: o servidor da Vercel roda em UTC, e às 23h do dia 30 aqui já
 * seria o mês seguinte lá.
 */
export function mesAnterior(agora: Date, fuso = 'America/Sao_Paulo'): string {
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit' })
    .formatToParts(agora)
  const ano = Number(partes.find((p) => p.type === 'year')?.value)
  const mes = Number(partes.find((p) => p.type === 'month')?.value)
  return mes === 1 ? `${ano - 1}-12` : `${ano}-${String(mes - 1).padStart(2, '0')}`
}

/** "2026-08" → "agosto de 2026", que é como a pessoa fala. O que não der, volta como veio. */
export function mesPorExtenso(mes: string): string {
  const [ano, m] = mes.split('-')
  const nome = POR_EXTENSO[Number(m) - 1]
  return nome ? `${nome} de ${ano}` : mes
}
