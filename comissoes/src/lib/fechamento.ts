import { calcularComissao, parsePercentual, parseValorBRL } from './comissao'
import { normalizarCodigo } from './vendedoras'

/**
 * Fechamento mensal de comissões a partir da aba `vendas` e da aba `config`.
 *
 * Colunas da aba `vendas`:
 *   A (0) mês (`AAAA-MM`)   · B (1) código     · C (2) nome       · D (3) valor vendido
 *   E (4) %                 · F (5) comissão   · G (6) chave PIX  · H (7) pago
 *   L (11) duplicado
 *
 * Todo cálculo de dinheiro fica em centavos inteiros. A comissão da Francyne vem de
 * `config!B2` (padrão 2%) aplicada sobre o **total vendido no mês** (`totalVendasCentavos`),
 * sem alterar a comissão individual das vendedoras.
 */

export type ItemFechamento = {
  codigo: string
  nome: string
  pix: string
  vendasCentavos: number
  percentual: number | null
  comissaoCentavos: number
  linhas: number
  duplicada: boolean
  semComissaoDefinida: boolean
  pago: boolean
}

export type FechamentoMes = {
  mes: string
  itens: ItemFechamento[]
  totalVendasCentavos: number
  totalVendedorasCentavos: number
  francynePct: number
  francyneCentavos: number
  totalGeralCentavos: number
  semCadastroCount: number
  duplicadasCount: number
}

function normalizarCelulaMes(bruto: unknown): string {
  const s = String(bruto ?? '').trim()
  if (/^\d{4}-\d{2}$/.test(s)) return s
  const m = s.match(/^(\d{4}-\d{2})-\d{2}/)
  return m ? m[1] : s
}

/**
 * Consolida todas as vendas do mês escolhido agrupadas por vendedora,
 * calculando o total a pagar por PIX e a parcela da Francyne (`pctFrancyne`).
 */
export function calcularFechamento(
  mes: string,
  matrizVendas: readonly (readonly string[])[],
  pctFrancyne: number,
  pctPadrao: number,
  pixPorCodigo?: ReadonlyMap<string, { nome: string; pix: string }>
): FechamentoMes {
  const mesAlvo = mes.trim()
  const porCodigo = new Map<string, ItemFechamento>()

  for (let i = 1; i < matrizVendas.length; i++) {
    const linha = matrizVendas[i]
    if (!linha || linha.length === 0) continue

    const mesLinha = normalizarCelulaMes(linha[0])
    if (mesLinha !== mesAlvo) continue

    const codigoBruto = String(linha[1] ?? '').trim()
    const codigo = normalizarCodigo(codigoBruto) ?? codigoBruto.toUpperCase()
    if (!codigo) continue

    const vendasCentavos = parseValorBRL(linha[3]) ?? 0
    if (vendasCentavos <= 0) continue

    const nomePlanilha = String(linha[2] ?? '').trim()
    const pctLinha = parsePercentual(linha[4])
    const comissaoLida = parseValorBRL(linha[5])
    const pixPlanilha = String(linha[6] ?? '').trim()
    const pagoTexto = String(linha[7] ?? '').trim().toLowerCase()
    const pago = pagoTexto !== '' && !['nao', 'não', 'pendente', '0', 'false'].includes(pagoTexto)
    const duplicada = String(linha[11] ?? '').trim().toUpperCase().includes('DUPLICADO')

    const fallback = pixPorCodigo?.get(codigo)
    const nome = nomePlanilha && !/^(#N\/A|definir|não encontrado)/i.test(nomePlanilha)
      ? nomePlanilha
      : (fallback?.nome ?? nomePlanilha)
    const pix = pixPlanilha && !/^(#N\/A|definir|não encontrado)/i.test(pixPlanilha)
      ? pixPlanilha
      : (fallback?.pix ?? '')

    const semComissaoDefinida = comissaoLida === null
    const comissaoCentavos = comissaoLida ?? calcularComissao(vendasCentavos, pctLinha ?? pctPadrao)

    const existente = porCodigo.get(codigo)
    if (existente) {
      existente.vendasCentavos += vendasCentavos
      existente.comissaoCentavos += comissaoCentavos
      existente.linhas += 1
      existente.duplicada = existente.duplicada || duplicada || existente.linhas > 1
      existente.semComissaoDefinida = existente.semComissaoDefinida || semComissaoDefinida
      existente.pago = existente.pago && pago
      if (!existente.nome && nome) existente.nome = nome
      if (!existente.pix && pix) existente.pix = pix
    } else {
      porCodigo.set(codigo, {
        codigo,
        nome,
        pix,
        vendasCentavos,
        percentual: pctLinha,
        comissaoCentavos,
        linhas: 1,
        duplicada,
        semComissaoDefinida,
        pago,
      })
    }
  }

  const itens = [...porCodigo.values()].sort(
    (a, b) => b.comissaoCentavos - a.comissaoCentavos || a.nome.localeCompare(b.nome, 'pt-BR')
  )
  const totalVendasCentavos = itens.reduce((s, x) => s + x.vendasCentavos, 0)
  const totalVendedorasCentavos = itens.reduce((s, x) => s + x.comissaoCentavos, 0)
  const francyneCentavos = calcularComissao(totalVendasCentavos, pctFrancyne)

  return {
    mes: mesAlvo,
    itens,
    totalVendasCentavos,
    totalVendedorasCentavos,
    francynePct: pctFrancyne,
    francyneCentavos,
    totalGeralCentavos: totalVendedorasCentavos + francyneCentavos,
    semCadastroCount: itens.filter((x) => x.semComissaoDefinida || !x.pix).length,
    duplicadasCount: itens.filter((x) => x.duplicada).length,
  }
}
