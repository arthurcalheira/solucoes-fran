import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { avaliarLinha, bloqueiaGravacao, chaveRegistro, podeAprovarEmLote } from './conferencia'
import type { Casamento, LinhaCadastro } from './vendedoras'

const vendedora: LinhaCadastro = {
  linha: 2,
  codigo: '7H3926',
  nome: 'Roberta Manzi Piergentile',
  instagram: 'roberta_manzip',
  pix: '',
}

const casamentoCerto: Casamento = { tipo: 'codigo', vendedora }

function base(extra: Partial<Parameters<typeof avaliarLinha>[0]> = {}) {
  return avaliarLinha({
    casamento: casamentoCerto,
    valorCentavos: 150000,
    confianca: 0.97,
    mesReferencia: '2026-08',
    ...extra,
  })
}

describe('avaliarLinha', () => {
  it('não alerta nada numa linha limpa', () => {
    const alertas = base()
    assert.deepEqual(alertas, [])
    assert.equal(podeAprovarEmLote(alertas), true)
  })

  it('alerta quando a IA ficou em dúvida', () => {
    assert.deepEqual(base({ confianca: 0.5 }), ['leitura-incerta'])
  })

  it('alerta quando a chamada à IA falhou', () => {
    const alertas = base({ leituraFalhou: true, valorCentavos: null, confianca: null })
    assert.ok(alertas.includes('leitura-falhou'))
    assert.ok(alertas.includes('valor-ausente'))
    assert.equal(podeAprovarEmLote(alertas), false)
  })

  it('alerta quando a vendedora não foi encontrada', () => {
    assert.deepEqual(base({ casamento: { tipo: 'nao-encontrada' } }), ['vendedora-nao-encontrada'])
  })

  it('alerta quando o casamento foi por semelhança', () => {
    const casamento: Casamento = { tipo: 'parecido', vendedora, semelhanca: 0.9 }
    assert.deepEqual(base({ casamento }), ['casamento-incerto'])
  })

  it('alerta em valor zerado ou negativo', () => {
    assert.deepEqual(base({ valorCentavos: 0 }), ['valor-invalido'])
    assert.deepEqual(base({ valorCentavos: -100 }), ['valor-invalido'])
  })

  it('alerta em valor muito acima do histórico', () => {
    const historico = [100000, 120000, 110000]
    assert.deepEqual(base({ valorCentavos: 900000, historicoCentavos: historico }), [
      'valor-fora-da-faixa',
    ])
  })

  it('não alerta quando o valor cabe no histórico', () => {
    assert.deepEqual(base({ valorCentavos: 130000, historicoCentavos: [100000, 120000] }), [])
  })

  it('não usa faixa quando a vendedora não tem histórico', () => {
    assert.deepEqual(base({ valorCentavos: 9000000, historicoCentavos: [] }), [])
  })

  it('alerta duplicata no mesmo código e mês', () => {
    const jaGravados = new Set([chaveRegistro('7H3926', '2026-08')])
    assert.deepEqual(base({ jaGravados }), ['duplicata'])
  })

  it('trava a linha quando o print é de outro mês', () => {
    const alertas = base({ mesNoPrint: '2026-07' })
    assert.deepEqual(alertas, ['mes-diferente'])
    assert.equal(bloqueiaGravacao(alertas), true)
  })

  it('não trava quando o mês do print bate ou o print não mostra o mês', () => {
    assert.deepEqual(base({ mesNoPrint: '2026-08' }), [])
    assert.deepEqual(base({ mesNoPrint: null }), [])
    assert.equal(bloqueiaGravacao(['duplicata', 'valor-fora-da-faixa']), false)
  })

  it('não alerta duplicata em mês diferente', () => {
    const jaGravados = new Set([chaveRegistro('7H3926', '2026-07')])
    assert.deepEqual(base({ jaGravados }), [])
  })

  it('acumula alertas de origens diferentes', () => {
    const alertas = base({
      confianca: 0.4,
      casamento: { tipo: 'nao-encontrada' },
      valorCentavos: null,
    })
    assert.deepEqual(alertas, ['leitura-incerta', 'vendedora-nao-encontrada', 'valor-ausente'])
    assert.equal(podeAprovarEmLote(alertas), false)
  })
})

describe('chaveRegistro', () => {
  it('ignora caixa e espaço', () => {
    assert.equal(chaveRegistro(' 7h3926 ', ' 2026-08 '), '7H3926|2026-08')
  })
})
