import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CabecalhoInesperadoError, novasLinhasDoFormulario } from './sincronizacao'

const CABECALHO = [
  'Submitted at', 'CÓDIGO', 'CPF', 'Nome completo', 'E-mail', 'Número de telefone',
  'Cidade ', 'Estado', 'CEP', 'Chave PIX', 'Usuário do Instagram',
  '\n\nPor onde ficou sabendo desta oportunidade?\n\n', 'Status',
]

const linha = (codigo: string, nome = 'Fulana de Tal') => [
  '2026-09-01 10:00:00', codigo, '000.000.000-00', nome, 'f@ex.com', '71999990000',
  'Salvador', 'BA', '40000-000', '71999990000', '@fulana', 'Instagram', 'Aprovada',
]

test('traz só quem ainda não está no cadastro', () => {
  const novas = novasLinhasDoFormulario([CABECALHO, linha('7H1111'), linha('7H2222')], ['7H1111'])
  assert.equal(novas.length, 1)
  assert.equal(novas[0].codigo, '7H2222')
  assert.equal(novas[0].origem, 3)
})

test('normaliza o código antes de comparar', () => {
  const novas = novasLinhasDoFormulario([CABECALHO, linha(' 7h1111 ')], ['7H1111'])
  assert.deepEqual(novas, [])
})

test('ignora linha sem código válido', () => {
  const matriz = [CABECALHO, linha('outra multi'), linha(''), linha('ERRO: não apareceu')]
  assert.deepEqual(novasLinhasDoFormulario(matriz, []), [])
})

test('código repetido dentro do formulário entra uma vez só', () => {
  const novas = novasLinhasDoFormulario([CABECALHO, linha('7H3333', 'Primeira'), linha('7H3333', 'Segunda')], [])
  assert.equal(novas.length, 1)
  assert.equal(novas[0].valores[1], 'Primeira')
})

// Formato conferido contra as 1.369 linhas que já vieram do formulário (2026-09-22):
// cidade e estado com " - ", e observação vazia (o status do formulário não entra).
test('monta a linha na ordem e no formato das colunas de dados', () => {
  const [nova] = novasLinhasDoFormulario([CABECALHO, linha('7H4444', 'Maria')], [])
  assert.deepEqual(nova.valores, [
    '7H4444', 'Maria', '000.000.000-00', 'f@ex.com', '71999990000', 'Salvador - BA',
    '40000-000', '71999990000', '@fulana', 'formulário', '2026-09-01 10:00:00', '', '',
  ])
})

test('valor que parece fórmula ou número segue como veio, texto puro', () => {
  const l = linha('7E0004')
  l[5] = '+5571999990000'
  l[3] = '=HYPERLINK("x")'
  const [nova] = novasLinhasDoFormulario([CABECALHO, l], [])
  assert.equal(nova.codigo, '7E0004')
  assert.equal(nova.valores[0], '7E0004')
  assert.equal(nova.valores[4], '+5571999990000')
  assert.equal(nova.valores[1], '=HYPERLINK("x")')
})

test('cidade sem estado não vira "Salvador - "', () => {
  const l = linha('7H5555')
  l[7] = ''
  const [nova] = novasLinhasDoFormulario([CABECALHO, l], [])
  assert.equal(nova.valores[5], 'Salvador')
})

test('avisa qual coluna falta quando o formulário muda', () => {
  const semCodigo = CABECALHO.filter((c) => c !== 'CÓDIGO')
  assert.throws(() => novasLinhasDoFormulario([semCodigo, []], []), CabecalhoInesperadoError)
})

test('planilha vazia não quebra', () => {
  assert.deepEqual(novasLinhasDoFormulario([], []), [])
})
