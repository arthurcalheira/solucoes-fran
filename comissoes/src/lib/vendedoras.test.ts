import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  casar,
  indexarCadastro,
  normalizarCodigo,
  normalizarNome,
  precisaRevisar,
  semelhanca,
  type LinhaCadastro,
} from './vendedoras'

const cadastroExemplo: LinhaCadastro[] = [
  { linha: 2, codigo: '7H3926', nome: 'Roberta Manzi Piergentile', instagram: 'roberta_manzip', pix: '' },
  { linha: 3, codigo: '7H2483   ', nome: 'Hana de Pádua Oliveira Borges ', instagram: '@hanaborges', pix: '' },
  { linha: 4, codigo: 'outra multi', nome: 'Elys Maria passos de Carvalho ', instagram: 'Elysmpassos', pix: '' },
  { linha: 5, codigo: '', nome: 'Sandra Cristina Senne', instagram: 'sandrasennewb', pix: '' },
  { linha: 6, codigo: '7F9294 ', nome: 'Vívian Cugula ratier de Souza', instagram: 'Viviancugularatier', pix: '' },
]

describe('normalizarCodigo', () => {
  it('limpa espaço e caixa', () => {
    assert.equal(normalizarCodigo('7H2483   '), '7H2483')
    assert.equal(normalizarCodigo(' 7f9294 '), '7F9294')
  })

  it('recusa o texto livre que aparece na coluna CÓDIGO', () => {
    assert.equal(normalizarCodigo('outra multi'), null)
    assert.equal(normalizarCodigo('Multi'), null)
    assert.equal(normalizarCodigo('Repetido'), null)
    assert.equal(normalizarCodigo('ERRO: Confirmação não apareceu'), null)
    assert.equal(normalizarCodigo('cpf inválido'), null)
    assert.equal(normalizarCodigo(''), null)
    assert.equal(normalizarCodigo(null), null)
  })

  it('recusa CPF colado no lugar do código', () => {
    assert.equal(normalizarCodigo('21709405880'), null)
  })
})

describe('normalizarNome', () => {
  it('tira acento, caixa e espaço sobrando', () => {
    assert.equal(normalizarNome('  Vívian  Cugula ratier de Souza '), 'VIVIAN CUGULA RATIER DE SOUZA')
    assert.equal(normalizarNome('Hana de Pádua'), 'HANA DE PADUA')
  })

  it('devolve string vazia para vazio', () => {
    assert.equal(normalizarNome(null), '')
  })
})

describe('semelhanca', () => {
  it('dá 1 para nomes iguais a menos de acento e caixa', () => {
    assert.equal(semelhanca('Vívian Cugula', 'VIVIAN CUGULA'), 1)
  })

  it('cai para nomes diferentes', () => {
    assert.ok(semelhanca('Roberta Manzi', 'Sandra Senne') < 0.5)
  })
})

describe('casar', () => {
  const cadastro = indexarCadastro(cadastroExemplo)

  it('casa pelo código mesmo com espaço sobrando dos dois lados', () => {
    const r = casar(cadastro, { codigo: ' 7h2483 ', nome: 'nome que nem confere' })
    assert.equal(r.tipo, 'codigo')
    assert.equal(r.tipo === 'codigo' && r.vendedora.linha, 3)
    assert.equal(precisaRevisar(r), false)
  })

  it('casa pelo nome quando o print não traz código', () => {
    const r = casar(cadastro, { codigo: null, nome: 'sandra cristina senne' })
    assert.equal(r.tipo, 'nome')
    assert.equal(r.tipo === 'nome' && r.vendedora.linha, 5)
    assert.equal(precisaRevisar(r), false)
  })

  it('sugere nome parecido, mas manda revisar', () => {
    const r = casar(cadastro, { codigo: null, nome: 'Roberta Manzi Piergentil' })
    assert.equal(r.tipo, 'parecido')
    assert.equal(r.tipo === 'parecido' && r.vendedora.linha, 2)
    assert.equal(precisaRevisar(r), true)
  })

  it('não casa quando o código do cadastro é texto livre', () => {
    const r = casar(cadastro, { codigo: 'outra multi', nome: null })
    assert.equal(r.tipo, 'nao-encontrada')
  })

  it('devolve nao-encontrada quando nada bate', () => {
    const r = casar(cadastro, { codigo: '9Z0000', nome: 'Fulana de Tal Silva Souza' })
    assert.equal(r.tipo, 'nao-encontrada')
    assert.equal(precisaRevisar(r), true)
  })

  it('devolve ambiguo quando o mesmo código aparece duas vezes no cadastro', () => {
    const comDuplicata = indexarCadastro([
      ...cadastroExemplo,
      { linha: 7, codigo: '7H3926', nome: 'Outra Pessoa Qualquer', instagram: '', pix: '' },
    ])
    const r = casar(comDuplicata, { codigo: '7H3926', nome: null })
    assert.equal(r.tipo, 'ambiguo')
    assert.equal(r.tipo === 'ambiguo' && r.candidatas.length, 2)
    assert.equal(precisaRevisar(r), true)
  })

  it('prefere o código ao nome quando os dois vêm no print', () => {
    const r = casar(cadastro, { codigo: '7H3926', nome: 'Sandra Cristina Senne' })
    assert.equal(r.tipo, 'codigo')
    assert.equal(r.tipo === 'codigo' && r.vendedora.linha, 2)
  })
})
