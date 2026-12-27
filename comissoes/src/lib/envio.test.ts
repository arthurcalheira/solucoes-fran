import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { lerEmGrupos, type RespostaDeLeitura } from './envio'
import { PRINTS_POR_REQUISICAO } from './limites'

type Linha = { codigo: string }

const arquivo = (name: string) => ({ name, size: 80 * 1024 })
const arquivos = (n: number) => Array.from({ length: n }, (_, i) => arquivo(`p${i + 1}.jpeg`))

const lido = (nome: string, linhas: Linha[] = [{ codigo: '7H0001' }]): RespostaDeLeitura<Linha> => ({
  ok: true,
  arquivo: nome,
  mesNoPrint: '2026-08',
  linhas,
  ilegiveis: [],
})

const falhou = (nome: string, erro: string, motivo?: 'cota' | 'sobrecarga' | 'outra'): RespostaDeLeitura<Linha> => ({
  ok: false,
  arquivo: nome,
  erro,
  motivo,
})

describe('lerEmGrupos', () => {
  it('manda os prints em grupos, não um por um', async () => {
    const grupos: number[] = []
    await lerEmGrupos(arquivos(30), '2026-08', async (grupo) => {
      grupos.push(grupo.length)
      return grupo.map((a) => lido(a.name))
    })
    assert.equal(grupos.length, 5)
    assert.deepEqual(grupos, Array(5).fill(PRINTS_POR_REQUISICAO))
  })

  it('junta as linhas de todos os grupos, na ordem', async () => {
    const { linhas, naoLidos, avisos } = await lerEmGrupos(arquivos(8), '2026-08', async (grupo) =>
      grupo.map((a) => lido(a.name, [{ codigo: a.name }]))
    )
    assert.deepEqual(linhas.map((l) => l.codigo), arquivos(8).map((a) => a.name))
    assert.deepEqual(naoLidos, [])
    assert.deepEqual(avisos, [])
  })

  it('print que falhou fica separado para tentar de novo, com o motivo', async () => {
    const { linhas, naoLidos } = await lerEmGrupos(arquivos(3), '2026-08', async (grupo) => [
      lido(grupo[0].name),
      falhou(grupo[1].name, 'O serviço está ocupado.', 'sobrecarga'),
      lido(grupo[2].name),
    ])
    assert.equal(linhas.length, 2)
    assert.deepEqual(naoLidos.map((n) => n.arquivo.name), ['p2.jpeg'])
    assert.equal(naoLidos[0].erro, 'O serviço está ocupado.')
  })

  it('erro que derruba a chamada inteira marca o grupo todo, e o lote continua', async () => {
    const { linhas, naoLidos } = await lerEmGrupos(arquivos(12), '2026-08', async (grupo) => {
      if (grupo[0].name === 'p1.jpeg') throw new Error('rede caiu')
      return grupo.map((a) => lido(a.name))
    })
    assert.equal(linhas.length, 6)
    assert.deepEqual(naoLidos.map((n) => n.arquivo.name), arquivos(6).map((a) => a.name))
    assert.ok(naoLidos.every((n) => n.erro.includes('rede caiu')))
  })

  it('cota estourada para o envio: o que sobrou não é mandado', async () => {
    let chamadas = 0
    const { naoLidos, cotaAcabou } = await lerEmGrupos(arquivos(30), '2026-08', async (grupo) => {
      chamadas++
      return grupo.map((a) => falhou(a.name, 'O limite de leituras de hoje acabou.', 'cota'))
    })
    assert.equal(chamadas, 1, 'insistir na cota só gasta mais')
    assert.equal(cotaAcabou, true)
    assert.equal(naoLidos.length, 30, 'os 24 que nem foram enviados também dão para tentar de novo')
    assert.match(naoLidos[29].erro, /não foi enviado/i)
  })

  it('sem cota estourada, um grupo que falha não impede os seguintes', async () => {
    let chamadas = 0
    const { linhas, cotaAcabou } = await lerEmGrupos(arquivos(18), '2026-08', async (grupo) => {
      chamadas++
      if (chamadas === 1) return grupo.map((a) => falhou(a.name, 'ocupado', 'sobrecarga'))
      return grupo.map((a) => lido(a.name))
    })
    assert.equal(chamadas, 3)
    assert.equal(cotaAcabou, false)
    assert.equal(linhas.length, 12)
  })

  it('avisa quando o print é de outro mês, por extenso', async () => {
    const { avisos } = await lerEmGrupos(arquivos(1), '2026-08', async (grupo) => [
      { ...lido(grupo[0].name), mesNoPrint: '2026-07' },
    ])
    assert.equal(avisos.length, 1)
    assert.match(avisos[0], /julho de 2026/)
    assert.match(avisos[0], /agosto de 2026/)
  })

  it('não avisa nada quando o mês bate ou o print não mostra mês', async () => {
    const { avisos } = await lerEmGrupos(arquivos(2), '2026-08', async (grupo) => [
      lido(grupo[0].name),
      { ...lido(grupo[1].name), mesNoPrint: null },
    ])
    assert.deepEqual(avisos, [])
  })

  it('repassa o que a IA não conseguiu ler dentro do print', async () => {
    const { avisos } = await lerEmGrupos(arquivos(1), '2026-08', async (grupo) => [
      { ...lido(grupo[0].name), ilegiveis: ['12º — valor não dá para ler'] },
    ])
    assert.deepEqual(avisos, ['p1.jpeg: 12º — valor não dá para ler'])
  })

  it('resposta faltando não vira linha silenciosa', async () => {
    const { linhas, naoLidos } = await lerEmGrupos(arquivos(3), '2026-08', async (grupo) => [lido(grupo[0].name)])
    assert.equal(linhas.length, 1)
    assert.deepEqual(naoLidos.map((n) => n.arquivo.name), ['p2.jpeg', 'p3.jpeg'])
  })

  it('conta o progresso por print, inclusive os que falharam', async () => {
    const passos: number[] = []
    await lerEmGrupos(
      arquivos(13),
      '2026-08',
      async (grupo) => grupo.map((a) => (a.name === 'p1.jpeg' ? falhou(a.name, 'x') : lido(a.name))),
      (feitos) => passos.push(feitos)
    )
    assert.deepEqual(passos, [6, 12, 13])
  })

  it('sem arquivo nenhum, não chama a IA', async () => {
    let chamadas = 0
    const r = await lerEmGrupos(arquivos(0), '2026-08', async (grupo) => {
      chamadas++
      return grupo.map((a) => lido(a.name))
    })
    assert.equal(chamadas, 0)
    assert.deepEqual(r, { linhas: [], avisos: [], naoLidos: [], cotaAcabou: false })
  })
})
