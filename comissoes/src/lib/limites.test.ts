import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { PRINTS_POR_REQUISICAO, agruparPorRequisicao } from './limites'

const MB = 1024 * 1024
const print = (id: number, tamanho = 80 * 1024) => ({ id, size: tamanho })

describe('agruparPorRequisicao', () => {
  it('um mês de 30 prints cabe em 5 requisições', () => {
    const grupos = agruparPorRequisicao(Array.from({ length: 30 }, (_, i) => print(i)))
    assert.equal(PRINTS_POR_REQUISICAO, 6)
    assert.equal(grupos.length, 5)
    assert.ok(grupos.every((g) => g.length === 6))
  })

  it('o que sobra vira um grupo menor no fim', () => {
    const grupos = agruparPorRequisicao(Array.from({ length: 7 }, (_, i) => print(i)), 6)
    assert.deepEqual(grupos.map((g) => g.length), [6, 1])
  })

  it('mantém a ordem dos prints', () => {
    const grupos = agruparPorRequisicao(Array.from({ length: 8 }, (_, i) => print(i)), 3)
    assert.deepEqual(grupos.flat().map((p) => p.id), [0, 1, 2, 3, 4, 5, 6, 7])
  })

  it('não inventa grupo vazio', () => {
    assert.deepEqual(agruparPorRequisicao([]), [])
  })

  it('fecha o grupo antes de passar do limite de bytes', () => {
    // 4 prints de 2 MB com teto de 5 MB: 2 por grupo, não 3.
    const grupos = agruparPorRequisicao([0, 1, 2, 3].map((i) => print(i, 2 * MB)), 6, 5 * MB)
    assert.deepEqual(grupos.map((g) => g.length), [2, 2])
  })

  it('aceita o grupo que bate exatamente no limite', () => {
    const grupos = agruparPorRequisicao([0, 1, 2].map((i) => print(i, 2 * MB)), 6, 6 * MB)
    assert.deepEqual(grupos.map((g) => g.length), [3])
  })

  it('print maior que o limite vai sozinho, sem sumir', () => {
    const grupos = agruparPorRequisicao([print(0), print(1, 9 * MB), print(2)], 6, 5 * MB)
    assert.deepEqual(grupos.map((g) => g.map((p) => p.id)), [[0], [1], [2]])
  })

  it('recusa tamanho de grupo que não é inteiro positivo', () => {
    assert.throws(() => agruparPorRequisicao([print(0)], 0), RangeError)
    assert.throws(() => agruparPorRequisicao([print(0)], 2.5), RangeError)
    assert.throws(() => agruparPorRequisicao([print(0)], 6, 0), RangeError)
  })
})
