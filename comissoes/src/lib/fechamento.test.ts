import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { calcularFechamento } from './fechamento'

const CABECALHO = [
  'Mês',
  'Código',
  'Nome',
  'Valor',
  '%',
  'Comissão',
  'PIX',
  'Pago',
  'Data',
  'Print',
  'Obs',
  'Duplicado',
]

describe('calcularFechamento', () => {
  it('agrupa por vendedora no mês, ignora outros meses/zeros e calcula a comissão da Francyne (2%) sobre o total vendido', () => {
    const vendas = [
      CABECALHO,
      ['2026-09', '7H1001', 'Maria Silva', 'R$ 1.000,00', '4%', 'R$ 40,00', 'maria@pix.com', '', '', '', '', ''],
      ['2026-09', '7F2002', 'Ana Costa', 'R$ 500,50', '5%', 'R$ 25,03', '01234567890', 'sim', '', '', '', ''],
      ['2026-08', '7H1001', 'Maria Silva', 'R$ 9.999,00', '4%', 'R$ 399,96', 'maria@pix.com', '', '', '', '', ''],
      ['2026-09', '7H9999', 'Sem Venda', 'R$ 0,00', '4%', 'R$ 0,00', 'x@pix.com', '', '', '', '', ''],
    ]

    const f = calcularFechamento('2026-09', vendas, 2, 4)
    assert.equal(f.mes, '2026-09')
    assert.equal(f.itens.length, 2)
    assert.equal(f.totalVendasCentavos, 150050)
    assert.equal(f.totalVendedorasCentavos, 6503)
    assert.equal(f.francynePct, 2)
    // 2% sobre R$ 1.500,50 (150050 centavos) = 3001 centavos (R$ 30,01)
    assert.equal(f.francyneCentavos, 3001)
    assert.equal(f.totalGeralCentavos, 9504)
    assert.equal(f.itens[0].codigo, '7H1001')
    assert.equal(f.itens[1].pix, '01234567890')
    assert.equal(f.itens[1].pago, true)
  })

  it('sinaliza vendedora sem comissão definida ou sem PIX e usa fallback do cadastro quando disponível', () => {
    const vendas = [
      CABECALHO,
      ['2026-09', '7G0001', '#N/A', 'R$ 200,00', '', 'definir %', '', '', '', '', '', ''],
    ]
    const fallback = new Map([['7G0001', { nome: 'Carla Dias', pix: 'carla@pix.br' }]])

    const f = calcularFechamento('2026-09', vendas, 2, 4, fallback)
    assert.equal(f.itens[0].nome, 'Carla Dias')
    assert.equal(f.itens[0].pix, 'carla@pix.br')
    assert.equal(f.itens[0].comissaoCentavos, 800)
    assert.equal(f.itens[0].semComissaoDefinida, true)
    assert.equal(f.semCadastroCount, 1)
  })

  it('soma vendas repetidas do mesmo código no mês e marca duplicada', () => {
    const vendas = [
      CABECALHO,
      ['2026-09', '7h3003', 'Joana', 'R$ 100,00', '4%', 'R$ 4,00', 'pix-j', '', '', '', '', 'DUPLICADO'],
      ['2026-09', '7H3003', 'Joana', 'R$ 200,00', '4%', 'R$ 8,00', 'pix-j', '', '', '', '', 'DUPLICADO'],
    ]

    const f = calcularFechamento('2026-09', vendas, 2, 4)
    assert.equal(f.itens.length, 1)
    assert.equal(f.itens[0].vendasCentavos, 30000)
    assert.equal(f.itens[0].comissaoCentavos, 1200)
    assert.equal(f.itens[0].duplicada, true)
    assert.equal(f.duplicadasCount, 1)
  })
})
