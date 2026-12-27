/**
 * O que obriga conferência manual antes de gravar.
 *
 * Uma linha com qualquer alerta não pode ser aprovada em lote — a funcionária
 * precisa olhar o print e decidir.
 */

import { precisaRevisar, type Casamento } from './vendedoras'

export type Alerta =
  | 'leitura-falhou'
  | 'leitura-incerta'
  | 'vendedora-nao-encontrada'
  | 'casamento-incerto'
  | 'valor-ausente'
  | 'valor-invalido'
  | 'valor-fora-da-faixa'
  | 'duplicata'
  | 'mes-diferente'

export const MENSAGENS: Record<Alerta, string> = {
  'mes-diferente':
    'O print é de outro mês. Esta linha não pode ser gravada no mês escolhido.',
  'leitura-falhou': 'A IA não conseguiu ler este print. Digite os dados ou tente de novo.',
  'leitura-incerta': 'A IA ficou em dúvida. Confira o valor no print.',
  'vendedora-nao-encontrada': 'Não achei esta vendedora no cadastro. Busque pelo nome ou código.',
  'casamento-incerto': 'Achei uma vendedora parecida, mas não idêntica. Confirme se é ela.',
  'valor-ausente': 'Não achei o valor vendido no print. Digite manualmente.',
  'valor-invalido': 'Valor zerado ou negativo.',
  'valor-fora-da-faixa': 'Valor muito diferente do histórico desta vendedora. Confira o print.',
  duplicata: 'Esta vendedora já tem lançamento neste mês. Gravar de novo vai duplicar.',
}

/** Abaixo disso, a leitura da IA não é confiável o bastante para passar direto. */
const CONFIANCA_MINIMA = 0.8

/** Quantas vezes acima da média histórica já é suspeito. */
const FATOR_FAIXA = 3

export type EntradaConferencia = {
  casamento: Casamento
  /** Valor lido, em centavos. `null` quando a IA não achou. */
  valorCentavos: number | null
  /** Confiança da IA, de 0 a 1. `null` quando a leitura falhou por completo. */
  confianca: number | null
  /** `true` quando a chamada à IA deu erro e a linha entrou vazia. */
  leituraFalhou?: boolean
  /** Chaves `codigo|mes` já gravadas, para detectar duplicata. */
  jaGravados?: ReadonlySet<string>
  mesReferencia: string
  /** Mês escrito no print (`AAAA-MM`), ou `null` quando a IA não achou. */
  mesNoPrint?: string | null
  /** Valores anteriores desta vendedora, em centavos, para a faixa. */
  historicoCentavos?: readonly number[]
}

export function chaveRegistro(codigo: string, mesReferencia: string): string {
  return `${codigo.trim().toUpperCase()}|${mesReferencia.trim()}`
}

export function avaliarLinha(entrada: EntradaConferencia): Alerta[] {
  const alertas: Alerta[] = []

  if (entrada.leituraFalhou) alertas.push('leitura-falhou')
  else if (entrada.confianca !== null && entrada.confianca < CONFIANCA_MINIMA) {
    alertas.push('leitura-incerta')
  }

  if (entrada.casamento.tipo === 'nao-encontrada') alertas.push('vendedora-nao-encontrada')
  else if (precisaRevisar(entrada.casamento)) alertas.push('casamento-incerto')

  if (entrada.valorCentavos === null) {
    alertas.push('valor-ausente')
  } else if (entrada.valorCentavos <= 0) {
    alertas.push('valor-invalido')
  } else if (entrada.historicoCentavos?.length) {
    const media =
      entrada.historicoCentavos.reduce((soma, v) => soma + v, 0) / entrada.historicoCentavos.length
    if (media > 0 && entrada.valorCentavos > media * FATOR_FAIXA) {
      alertas.push('valor-fora-da-faixa')
    }
  }

  const vendedora =
    entrada.casamento.tipo === 'codigo' ||
    entrada.casamento.tipo === 'nome' ||
    entrada.casamento.tipo === 'parecido'
      ? entrada.casamento.vendedora
      : null

  if (vendedora && entrada.jaGravados?.has(chaveRegistro(vendedora.codigo, entrada.mesReferencia))) {
    alertas.push('duplicata')
  }

  // Print sem mês legível não trava: o topo pode ter ficado de fora do print.
  if (entrada.mesNoPrint && entrada.mesNoPrint !== entrada.mesReferencia) {
    alertas.push('mes-diferente')
  }

  return alertas
}

/**
 * Os outros alertas pedem olho humano; este impede a gravação. Comissão lançada no mês
 * errado vira pagamento no mês errado, e não há conferência que conserte isso depois.
 */
export function bloqueiaGravacao(alertas: readonly Alerta[]): boolean {
  return alertas.includes('mes-diferente')
}

/** Uma linha só entra em aprovação em lote quando não tem nenhum alerta. */
export function podeAprovarEmLote(alertas: readonly Alerta[]): boolean {
  return alertas.length === 0
}
