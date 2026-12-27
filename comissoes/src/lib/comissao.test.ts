import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { calcularComissao, formatarBRL, parsePercentual, parseValorBRL } from './comissao'

describe('parseValorBRL', () => {
  it('lê o formato brasileiro com símbolo e milhar', () => {
    assert.equal(parseValorBRL('R$ 1.234,56'), 123456)
    assert.equal(parseValorBRL('R$1.234,56'), 123456)
    assert.equal(parseValorBRL('1.234,56'), 123456)
    assert.equal(parseValorBRL('12.345.678,90'), 1234567890)
  })

  it('lê valores sem separador de milhar', () => {
    assert.equal(parseValorBRL('1234,56'), 123456)
    assert.equal(parseValorBRL('0,99'), 99)
    assert.equal(parseValorBRL('1234'), 123400)
  })

  it('trata ponto como milhar quando não sobram 2 casas', () => {
    assert.equal(parseValorBRL('1.234'), 123400)
    assert.equal(parseValorBRL('1.234.567'), 123456700)
  })

  it('trata ponto único com 2 casas como decimal', () => {
    assert.equal(parseValorBRL('12.50'), 1250)
  })

  it('completa uma casa decimal sozinha', () => {
    assert.equal(parseValorBRL('10,5'), 1050)
  })

  it('aceita número já numérico', () => {
    assert.equal(parseValorBRL(1234.56), 123456)
    assert.equal(parseValorBRL(0), 0)
  })

  it('devolve null quando não dá para ter certeza', () => {
    assert.equal(parseValorBRL(''), null)
    assert.equal(parseValorBRL(null), null)
    assert.equal(parseValorBRL(undefined), null)
    assert.equal(parseValorBRL('abc'), null)
    assert.equal(parseValorBRL('12,345'), null)
    assert.equal(parseValorBRL('1,2,3'), null)
    assert.equal(parseValorBRL('R$'), null)
  })

  it('preserva negativo, para o alerta de valor inválido pegar depois', () => {
    assert.equal(parseValorBRL('-50,00'), -5000)
  })
})

describe('calcularComissao', () => {
  it('aplica o percentual sobre os centavos', () => {
    assert.equal(calcularComissao(100000, 10), 10000)
    assert.equal(calcularComissao(123456, 10), 12346)
  })

  it('aceita percentual quebrado', () => {
    assert.equal(calcularComissao(100000, 12.5), 12500)
  })

  it('arredonda meio centavo para cima', () => {
    assert.equal(calcularComissao(101, 50), 51)
  })

  it('devolve zero para venda zero', () => {
    assert.equal(calcularComissao(0, 10), 0)
  })

  it('recusa valor que não está em centavos inteiros', () => {
    assert.throws(() => calcularComissao(1234.56, 10), /centavos inteiros/)
  })

  it('recusa percentual inválido', () => {
    assert.throws(() => calcularComissao(1000, -1), /percentual inválido/)
    assert.throws(() => calcularComissao(1000, Number.NaN), /percentual inválido/)
  })
})

describe('parsePercentual', () => {
  it('lê as formas que aparecem em planilha', () => {
    assert.equal(parsePercentual('10'), 10)
    assert.equal(parsePercentual('10%'), 10)
    assert.equal(parsePercentual('10,5%'), 10.5)
    assert.equal(parsePercentual(' 7 '), 7)
    assert.equal(parsePercentual(12), 12)
  })

  it('devolve null para lixo', () => {
    assert.equal(parsePercentual(''), null)
    assert.equal(parsePercentual('dez'), null)
    assert.equal(parsePercentual(null), null)
    assert.equal(parsePercentual(-5), null)
  })
})

describe('formatarBRL', () => {
  it('mostra centavos como moeda', () => {
    assert.match(formatarBRL(123456), /1\.234,56/)
    assert.match(formatarBRL(0), /0,00/)
  })
})
