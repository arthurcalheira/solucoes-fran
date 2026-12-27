import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  COLUNAS_REGISTROS,
  SemLinhaLivreError,
  TAMANHO_DO_LOTE,
  INTERVALO_DO_CABECALHO,
  ULTIMA_LINHA_COM_FORMULA,
  chavesJaGravadas,
  emLotes,
  intervalosDaLinha,
  linhaDeRegistro,
  linhasLivres,
  type LinhaAprovada,
} from './gravacao'
import { intervaloParaGrade } from './intervalos'

/** Coluna A como a planilha devolve: cabeçalho na posição 0, depois os meses. */
function colunaA(preenchidas: number): string[][] {
  const linhas: string[][] = [['Mês (AAAA-MM)']]
  for (let i = 0; i < preenchidas; i++) linhas.push(['2026-08'])
  return linhas
}

const aprovada: LinhaAprovada = { mes: '2026-08', codigo: '7H9256', centavos: 9900 }

describe('linhasLivres', () => {
  it('começa na linha 2, logo abaixo do cabeçalho', () => {
    assert.deepEqual(linhasLivres(colunaA(0), 3), [2, 3, 4])
  })

  it('pula as linhas que já têm mês', () => {
    assert.deepEqual(linhasLivres(colunaA(3021), 2), [3023, 3024])
  })

  it('aproveita buraco no meio, não só o fim', () => {
    const matriz = colunaA(5)
    matriz[3] = ['']
    assert.deepEqual(linhasLivres(matriz, 2), [4, 7])
  })

  it('trata célula só com espaço como livre', () => {
    const matriz = colunaA(2)
    matriz[2] = ['   ']
    assert.deepEqual(linhasLivres(matriz, 1), [3])
  })

  it('recusa passar do fim da fórmula em vez de gravar linha sem cálculo', () => {
    const cheia = colunaA(ULTIMA_LINHA_COM_FORMULA - 1)
    assert.throws(() => linhasLivres(cheia, 1), SemLinhaLivreError)
  })

  it('a mensagem do erro diz o que fazer', () => {
    try {
      linhasLivres(colunaA(ULTIMA_LINHA_COM_FORMULA - 1), 1)
      assert.fail('devia ter lançado')
    } catch (e) {
      assert.match((e as Error).message, /Estenda a fórmula/)
      assert.match((e as Error).message, /6001/)
    }
  })
})

describe('intervalosDaLinha', () => {
  it('não encosta nas colunas de fórmula', () => {
    const intervalos = intervalosDaLinha(3023, aprovada).map((p) => p.intervalo)
    assert.deepEqual(intervalos, ['A3023:B3023', 'D3023'])
    // C, E, F, G, L e M têm fórmula e não podem aparecer em nenhum intervalo.
    for (const col of ['C', 'E', 'F', 'G', 'L', 'M']) {
      assert.ok(!intervalos.some((i) => i.includes(col)), `intervalo não pode tocar em ${col}`)
    }
  })

  it('grava mês e código juntos, e o valor em reais', () => {
    const partes = intervalosDaLinha(10, aprovada)
    assert.deepEqual(partes[0].linhas, [['2026-08', '7H9256']])
    assert.deepEqual(partes[1].linhas, [[99]])
  })

  it('converte centavos sem perder a casa decimal', () => {
    const partes = intervalosDaLinha(10, { ...aprovada, centavos: 348867 })
    assert.deepEqual(partes[1].linhas, [[3488.67]])
  })

  it('só escreve J e K quando há link ou observação', () => {
    assert.equal(intervalosDaLinha(10, aprovada).length, 2)
    const com = intervalosDaLinha(10, { ...aprovada, linkPrint: 'https://x/p.jpg' })
    assert.equal(com.length, 3)
    assert.deepEqual(com[2], { intervalo: 'J10', linhas: [['https://x/p.jpg']] })
  })

  it('J e K vão cada um por si e nunca com texto vazio', () => {
    const soObs = intervalosDaLinha(10, { ...aprovada, observacao: 'conferido' })
    assert.deepEqual(soObs[2], { intervalo: 'K10', linhas: [['conferido']] })

    const ambos = intervalosDaLinha(10, { ...aprovada, linkPrint: 'https://x/p.jpg', observacao: 'ok' })
    assert.deepEqual(ambos.slice(2).map((p) => p.intervalo), ['J10', 'K10'])

    for (const p of [...soObs, ...ambos]) {
      for (const linha of p.linhas) for (const v of linha) assert.notEqual(v, '')
    }
  })
})

describe('linhaDeRegistro', () => {
  const quando = new Date('2026-09-21T12:00:00.000Z')

  it('guarda o que a IA leu ao lado do que foi aprovado', () => {
    const linha = linhaDeRegistro(
      {
        ...aprovada,
        centavos: 9900,
        lidoPelaIa: { codigo: '7H9256', nome: 'Marcia', centavos: 9800, posicao: 207 },
      },
      3023,
      'funcionaria@exemplo.com',
      quando
    )
    assert.equal(linha.length, COLUNAS_REGISTROS.length)
    assert.deepEqual(linha, [
      '2026-09-21T12:00:00.000Z',
      'funcionaria@exemplo.com',
      '2026-08',
      '7H9256',
      99,
      3023,
      '7H9256',
      'Marcia',
      98,
      207,
      '',
      '',
    ])
  })

  it('não inventa nada quando a IA não leu a linha', () => {
    const linha = linhaDeRegistro(aprovada, 3023, 'arthur', quando)
    assert.deepEqual(linha.slice(6, 10), ['', '', '', ''])
  })

  it('valor lido zero é zero, não vazio', () => {
    const linha = linhaDeRegistro({ ...aprovada, lidoPelaIa: { centavos: 0 } }, 1, 'x', quando)
    assert.equal(linha[8], 0)
  })
})

describe('chavesJaGravadas', () => {
  it('monta a chave código|mês de cada linha preenchida', () => {
    const chaves = chavesJaGravadas([
      ['Mês', 'Código'],
      ['2026-08', '7H9256'],
      ['2026-07', '7H9256'],
    ])
    assert.deepEqual([...chaves].sort(), ['7H9256|2026-07', '7H9256|2026-08'])
  })

  it('ignora linha sem mês ou sem código', () => {
    const chaves = chavesJaGravadas([
      ['Mês', 'Código'],
      ['2026-08', ''],
      ['', '7H9256'],
    ])
    assert.equal(chaves.size, 0)
  })

  it('a mesma vendedora em meses diferentes não é duplicata', () => {
    const chaves = chavesJaGravadas([
      ['Mês', 'Código'],
      ['2026-07', '7H9256'],
    ])
    assert.ok(!chaves.has('7H9256|2026-08'))
  })
})

describe('emLotes', () => {
  const de = (n: number) => Array.from({ length: n }, (_, i) => i)

  it('divide em pedaços do tamanho pedido, com o resto no último', () => {
    assert.deepEqual(emLotes(de(7), 3), [[0, 1, 2], [3, 4, 5], [6]])
  })

  it('preserva a ordem e não perde nem repete item', () => {
    const lotes = emLotes(de(207), TAMANHO_DO_LOTE)
    assert.deepEqual(lotes.flat(), de(207))
  })

  it('um mês de 207 linhas vira 9 lotes, não 207 requisições', () => {
    assert.equal(emLotes(de(207), TAMANHO_DO_LOTE).length, 9)
  })

  it('lista que cabe num lote só vira um lote', () => {
    assert.deepEqual(emLotes(de(3), 25), [[0, 1, 2]])
  })

  it('lista vazia não vira lote vazio', () => {
    assert.deepEqual(emLotes([], 25), [])
  })

  it('tamanho inválido levanta erro em vez de laço infinito', () => {
    assert.throws(() => emLotes(de(3), 0), RangeError)
    assert.throws(() => emLotes(de(3), -1), RangeError)
    assert.throws(() => emLotes(de(3), 2.5), RangeError)
  })
})

describe('cabeçalho de registros', () => {
  it('o intervalo tem uma célula para cada coluna', () => {
    const grade = intervaloParaGrade(INTERVALO_DO_CABECALHO)
    assert.equal(grade.colunaFinal - grade.colunaInicial, COLUNAS_REGISTROS.length)
    assert.equal(grade.linhaFinal - grade.linhaInicial, 1)
  })
})
