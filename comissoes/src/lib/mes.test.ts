import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { mesAnterior, mesPorExtenso, normalizarMes } from './mes'

describe('mesAnterior', () => {
  it('sugere o mês que acabou, que é o que se lança', () => {
    assert.equal(mesAnterior(new Date('2026-10-05T12:00:00Z')), '2026-09')
    assert.equal(mesAnterior(new Date('2026-09-22T12:00:00Z')), '2026-08')
  })

  it('em janeiro volta para dezembro do ano anterior', () => {
    assert.equal(mesAnterior(new Date('2027-01-10T12:00:00Z')), '2026-12')
  })

  it('usa a hora do Brasil, não a do servidor', () => {
    // 1º/out 02:00 em UTC ainda é 30/set 23:00 em São Paulo: o mês anterior é agosto.
    assert.equal(mesAnterior(new Date('2026-10-01T02:00:00Z')), '2026-08')
    // 1º/out 04:00 em UTC já é 1º/out em São Paulo.
    assert.equal(mesAnterior(new Date('2026-10-01T04:00:00Z')), '2026-09')
  })
})

describe('normalizarMes', () => {
  it('lê o mês como o painel escreve', () => {
    assert.equal(normalizarMes('Ago, 2026'), '2026-08')
    assert.equal(normalizarMes('ago, 2026'), '2026-08')
    assert.equal(normalizarMes('Dez, 2025'), '2025-12')
    assert.equal(normalizarMes('Março, 2026'), '2026-03')
  })

  it('aceita o formato que já vai para a planilha', () => {
    assert.equal(normalizarMes('2026-08'), '2026-08')
  })

  it('devolve null em vez de chutar', () => {
    assert.equal(normalizarMes(''), null)
    assert.equal(normalizarMes(null), null)
    assert.equal(normalizarMes('2026-13'), null)
    assert.equal(normalizarMes('Ago'), null)
    assert.equal(normalizarMes('Xyz, 2026'), null)
  })
})

describe('mesPorExtenso', () => {
  it('escreve como a pessoa fala', () => {
    assert.equal(mesPorExtenso('2026-08'), 'agosto de 2026')
    assert.equal(mesPorExtenso('2026-01'), 'janeiro de 2026')
    assert.equal(mesPorExtenso('2025-12'), 'dezembro de 2025')
    assert.equal(mesPorExtenso('2026-03'), 'março de 2026')
  })

  it('devolve o que veio quando não dá para escrever por extenso', () => {
    assert.equal(mesPorExtenso('2026-13'), '2026-13')
    assert.equal(mesPorExtenso('2026-00'), '2026-00')
    assert.equal(mesPorExtenso('agosto'), 'agosto')
    assert.equal(mesPorExtenso(''), '')
  })
})
