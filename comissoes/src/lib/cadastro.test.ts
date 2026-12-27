import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { ColunaAusenteError, lerCadastroDeMatriz } from './cadastro'

const cabecalhoReal = [
  'Submitted at',
  'CÓDIGO',
  'CPF',
  'Nome completo',
  'E-mail',
  'Número de telefone',
  'Cidade ',
  'Estado',
  'CEP',
  'Chave PIX',
  'Usuário do Instagram',
  '\n\nPor onde ficou sabendo desta oportunidade?\n\n',
  'Status',
]

function linha(codigo: string, nome: string, pix = '', instagram = ''): string[] {
  return ['2025-07-20', codigo, '000', nome, 'a@b.c', '', '', '', '', pix, instagram, '', 'Enviado']
}

describe('lerCadastroDeMatriz', () => {
  it('lê as colunas pelo cabeçalho real da planilha', () => {
    const linhas = lerCadastroDeMatriz([
      cabecalhoReal,
      linha('7H3926', 'Roberta Manzi Piergentile', '21709405880', 'roberta_manzip'),
    ])
    assert.equal(linhas.length, 1)
    assert.deepEqual(linhas[0], {
      linha: 2,
      codigo: '7H3926',
      nome: 'Roberta Manzi Piergentile',
      instagram: 'roberta_manzip',
      pix: '21709405880',
    })
  })

  it('guarda o número real da linha na planilha', () => {
    const linhas = lerCadastroDeMatriz([
      cabecalhoReal,
      linha('7H0001', 'Uma Pessoa'),
      linha('7H0002', 'Outra Pessoa'),
    ])
    assert.deepEqual(
      linhas.map((l) => l.linha),
      [2, 3]
    )
  })

  it('aceita cabeçalho sem acento e com caixa diferente', () => {
    const linhas = lerCadastroDeMatriz([
      ['codigo', 'nome completo'],
      ['7H0001', 'Uma Pessoa'],
    ])
    assert.equal(linhas[0].codigo, '7H0001')
    assert.equal(linhas[0].nome, 'Uma Pessoa')
  })

  it('sobrevive a colunas opcionais ausentes', () => {
    const linhas = lerCadastroDeMatriz([
      ['CÓDIGO', 'Nome completo'],
      ['7H0001', 'Uma Pessoa'],
    ])
    assert.equal(linhas[0].pix, '')
    assert.equal(linhas[0].instagram, '')
  })

  it('tira espaço sobrando das células', () => {
    const linhas = lerCadastroDeMatriz([cabecalhoReal, linha('7H2483   ', 'Hana de Pádua ')])
    assert.equal(linhas[0].codigo, '7H2483')
    assert.equal(linhas[0].nome, 'Hana de Pádua')
  })

  it('descarta linhas sem nome e sem código', () => {
    const linhas = lerCadastroDeMatriz([cabecalhoReal, linha('', ''), linha('7H0001', 'Alguém')])
    assert.equal(linhas.length, 1)
  })

  it('mantém o texto livre da coluna CÓDIGO para quem for normalizar depois', () => {
    const linhas = lerCadastroDeMatriz([cabecalhoReal, linha('outra multi', 'Elys Maria')])
    assert.equal(linhas[0].codigo, 'outra multi')
  })

  it('devolve vazio para planilha vazia', () => {
    assert.deepEqual(lerCadastroDeMatriz([]), [])
  })

  it('reclama quando falta a coluna de código', () => {
    assert.throws(() => lerCadastroDeMatriz([['Nome completo'], ['Alguém']]), ColunaAusenteError)
  })

  it('reclama quando falta a coluna de nome', () => {
    assert.throws(() => lerCadastroDeMatriz([['CÓDIGO'], ['7H0001']]), ColunaAusenteError)
  })
})
