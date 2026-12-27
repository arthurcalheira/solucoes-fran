import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { colunaParaIndice, intervaloParaGrade } from './intervalos'

describe('colunaParaIndice', () => {
  it('conta a partir de zero', () => {
    assert.equal(colunaParaIndice('A'), 0)
    assert.equal(colunaParaIndice('D'), 3)
    assert.equal(colunaParaIndice('M'), 12)
    assert.equal(colunaParaIndice('Z'), 25)
  })

  it('passa de Z para AA', () => {
    assert.equal(colunaParaIndice('AA'), 26)
    assert.equal(colunaParaIndice('AB'), 27)
  })
})

describe('intervaloParaGrade', () => {
  it('lê um intervalo de duas colunas', () => {
    assert.deepEqual(intervaloParaGrade('A3023:B3023'), {
      linhaInicial: 3022, linhaFinal: 3023, colunaInicial: 0, colunaFinal: 2,
    })
  })

  it('lê uma célula só', () => {
    assert.deepEqual(intervaloParaGrade('D3023'), {
      linhaInicial: 3022, linhaFinal: 3023, colunaInicial: 3, colunaFinal: 4,
    })
  })

  it('lê um bloco de várias linhas', () => {
    const g = intervaloParaGrade('A2:C11')
    assert.equal(g.linhaFinal - g.linhaInicial, 10)
    assert.equal(g.colunaFinal - g.colunaInicial, 3)
  })

  it('o fim é exclusivo, como a API do Sheets pede', () => {
    const g = intervaloParaGrade('A1')
    assert.equal(g.linhaFinal, g.linhaInicial + 1)
    assert.equal(g.colunaFinal, g.colunaInicial + 1)
  })

  it('recusa o que não é notação A1', () => {
    for (const ruim of ['', 'vendas!A1', 'A', '3023', 'a1', 'A0', 'A1:', 'A1:B']) {
      assert.throws(() => intervaloParaGrade(ruim), /A1|invertido/, `devia recusar "${ruim}"`)
    }
  })

  it('recusa intervalo invertido', () => {
    assert.throws(() => intervaloParaGrade('B5:A5'), /invertido/)
    assert.throws(() => intervaloParaGrade('A9:A2'), /invertido/)
  })
})
