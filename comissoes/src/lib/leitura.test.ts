import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  alinharGrupo,
  buracosNoRanking,
  classificarFalhaDaIa,
  comRodizioDeModelos,
  MODELOS_PADRAO,
  modelosDeLeitura,
  interpretarPrint,
  juntarPrints,
  mensagemDeFalhaDaIa,
  type PrintBruto,
} from './leitura'

/** Linha crua como a IA devolve, com os campos default de um print de verdade. */
function bruta(over: Partial<PrintBruto['linhas'][number]> = {}) {
  return { posicao: 207, nome: 'Marcia', codigo: '7H9256', valor: 'R$ 99,00', ...over }
}

function print(linhas: PrintBruto['linhas'], mes = 'Ago, 2026'): PrintBruto {
  return { mes, linhas }
}

describe('interpretarPrint', () => {
  it('aceita a linha comum', () => {
    const { linhas, ilegiveis, mes } = interpretarPrint(print([bruta()]))
    assert.equal(mes, '2026-08')
    assert.deepEqual(ilegiveis, [])
    assert.deepEqual(linhas, [{ posicao: 207, nome: 'Marcia', codigo: '7H9256', centavos: 9900 }])
  })

  it('aceita a linha sem nome, que o painel mostra só com código', () => {
    const { linhas, ilegiveis } = interpretarPrint(
      print([bruta({ posicao: 55, nome: '', codigo: '7E0653', valor: 'R$ 2.252,39' })])
    )
    assert.deepEqual(ilegiveis, [])
    assert.deepEqual(linhas, [{ posicao: 55, nome: '', codigo: '7E0653', centavos: 225239 }])
  })

  it('aceita código com a letra I, que não é o dígito 1', () => {
    const { linhas } = interpretarPrint(print([bruta({ codigo: '7I0027', valor: 'R$ 3.488,67' })]))
    assert.equal(linhas[0].codigo, '7I0027')
    assert.equal(linhas[0].centavos, 348867)
  })

  it('normaliza espaço e caixa do código sem mudar o conteúdo', () => {
    const { linhas } = interpretarPrint(print([bruta({ codigo: ' 7h9256 ' })]))
    assert.equal(linhas[0].codigo, '7H9256')
  })

  it('reprova código fora do formato do painel em vez de corrigir', () => {
    const { linhas, ilegiveis } = interpretarPrint(print([bruta({ codigo: '7H925' })]))
    assert.deepEqual(linhas, [])
    assert.equal(ilegiveis.length, 1)
    assert.match(ilegiveis[0].motivo, /7 \+ letra \+ 4 dígitos/)
    assert.equal(ilegiveis[0].bruto.codigo, '7H925')
  })

  it('reprova valor ilegível em vez de chutar zero', () => {
    const { linhas, ilegiveis } = interpretarPrint(print([bruta({ valor: 'R$ ---' })]))
    assert.deepEqual(linhas, [])
    assert.match(ilegiveis[0].motivo, /valor/)
  })

  it('guarda o R$ 0,00 como linha válida, para não abrir buraco no ranking', () => {
    const { linhas } = interpretarPrint(print([bruta({ posicao: 211, valor: 'R$ 0,00' })]))
    assert.equal(linhas[0].centavos, 0)
  })

  it('uma linha ruim não derruba as outras do print', () => {
    const { linhas, ilegiveis } = interpretarPrint(
      print([bruta({ posicao: 207 }), bruta({ posicao: 208, codigo: 'ERRO' }), bruta({ posicao: 209, codigo: '7A7462' })])
    )
    assert.deepEqual(linhas.map((l) => l.posicao), [207, 209])
    assert.equal(ilegiveis.length, 1)
  })

  it('marca o mês como null quando o print não deixa claro', () => {
    assert.equal(interpretarPrint(print([bruta()], 'sei lá')).mes, null)
  })
})

describe('juntarPrints', () => {
  const a = interpretarPrint(print([bruta({ posicao: 1, codigo: '7A0001', valor: 'R$ 10,00' })]))
  const sobreposto = interpretarPrint(print([bruta({ posicao: 1, codigo: '7A0001', valor: 'R$ 10,00' })]))

  it('junta a sobreposição de rolagem numa linha só', () => {
    const { linhas, conflitos } = juntarPrints([a, sobreposto])
    assert.equal(linhas.length, 1)
    assert.equal(linhas[0].vezes, 2)
    assert.deepEqual(conflitos, [])
  })

  it('acusa conflito quando o mesmo código vem com valor diferente', () => {
    const outro = interpretarPrint(print([bruta({ posicao: 1, codigo: '7A0001', valor: 'R$ 11,00' })]))
    const { conflitos } = juntarPrints([a, outro])
    assert.deepEqual(conflitos, [{ tipo: 'valor', codigo: '7A0001', valores: [1000, 1100] }])
  })

  it('acusa conflito quando duas vendedoras ocupam a mesma posição', () => {
    const outro = interpretarPrint(print([bruta({ posicao: 1, codigo: '7A0002', valor: 'R$ 9,00' })]))
    const { conflitos } = juntarPrints([a, outro])
    assert.deepEqual(conflitos, [{ tipo: 'posicao', posicao: 1, codigos: ['7A0001', '7A0002'] }])
  })

  it('completa o nome que faltava em um dos prints', () => {
    const semNome = interpretarPrint(print([bruta({ posicao: 1, nome: '', codigo: '7A0001', valor: 'R$ 10,00' })]))
    const comNome = interpretarPrint(print([bruta({ posicao: 1, nome: 'Ana', codigo: '7A0001', valor: 'R$ 10,00' })]))
    assert.equal(juntarPrints([semNome, comNome]).linhas[0].nome, 'Ana')
  })

  it('ordena pelo ranking e aponta o buraco entre os prints', () => {
    const topo = interpretarPrint(print([bruta({ posicao: 3, codigo: '7A0003', valor: 'R$ 30,00' })]))
    const fundo = interpretarPrint(print([bruta({ posicao: 6, codigo: '7A0006', valor: 'R$ 6,00' })]))
    const { linhas, buracos } = juntarPrints([fundo, topo])
    assert.deepEqual(linhas.map((l) => l.posicao), [3, 6])
    assert.deepEqual(buracos, [{ de: 1, ate: 2 }, { de: 4, ate: 5 }])
  })
})

describe('buracosNoRanking', () => {
  it('não acusa nada quando o ranking está inteiro', () => {
    assert.deepEqual(buracosNoRanking([1, 2, 3, 4]), [])
  })

  it('acusa o topo que faltou, que é o buraco mais fácil de passar batido', () => {
    assert.deepEqual(buracosNoRanking([4, 5, 6]), [{ de: 1, ate: 3 }])
  })

  it('acusa buraco no meio', () => {
    assert.deepEqual(buracosNoRanking([1, 2, 7]), [{ de: 3, ate: 6 }])
  })

  it('ignora repetição e desordem', () => {
    assert.deepEqual(buracosNoRanking([3, 1, 2, 3]), [])
  })

  it('sem nenhuma posição, não há o que cobrar', () => {
    assert.deepEqual(buracosNoRanking([]), [])
  })
})

describe('alinharGrupo', () => {
  const item = (imagem: number, codigo = '7H9256') => ({
    imagem,
    mes: 'Ago, 2026',
    linhas: [bruta({ codigo })],
  })

  it('devolve um resultado por imagem, na ordem em que foram enviadas', () => {
    const r = alinharGrupo(3, { prints: [item(1, '7H0001'), item(2, '7H0002'), item(3, '7H0003')] })
    assert.deepEqual(r.map((p) => p?.linhas[0].codigo), ['7H0001', '7H0002', '7H0003'])
  })

  it('não depende de a IA devolver as imagens em ordem', () => {
    const r = alinharGrupo(3, { prints: [item(3, '7H0003'), item(1, '7H0001'), item(2, '7H0002')] })
    assert.deepEqual(r.map((p) => p?.linhas[0].codigo), ['7H0001', '7H0002', '7H0003'])
  })

  it('imagem que a IA não devolveu vira null, para tentar de novo', () => {
    const r = alinharGrupo(3, { prints: [item(1), item(3)] })
    assert.equal(r[1], null)
    assert.ok(r[0] && r[2])
  })

  it('imagem devolvida duas vezes é ambígua: vira null em vez de escolher uma', () => {
    const r = alinharGrupo(2, { prints: [item(1, '7H0001'), item(1, '7H0009'), item(2, '7H0002')] })
    assert.equal(r[0], null)
    assert.equal(r[1]?.linhas[0].codigo, '7H0002')
  })

  it('ignora número de imagem que não existe no grupo', () => {
    const r = alinharGrupo(2, { prints: [item(0), item(1), item(2), item(3)] })
    assert.equal(r.length, 2)
    assert.ok(r[0] && r[1])
  })

  it('a resposta não carrega o número da imagem, só o print', () => {
    const [primeiro] = alinharGrupo(1, { prints: [item(1)] })
    assert.deepEqual(Object.keys(primeiro ?? {}).sort(), ['linhas', 'mes'])
  })
})

describe('classificarFalhaDaIa', () => {
  const comStatus = (statusCode: number, message = 'x') => Object.assign(new Error(message), { statusCode })

  it('429 é cota estourada', () => {
    assert.equal(classificarFalhaDaIa(comStatus(429)), 'cota')
  })

  it('reconhece cota pelo texto quando não há status', () => {
    assert.equal(classificarFalhaDaIa(new Error('RESOURCE_EXHAUSTED: quota exceeded')), 'cota')
  })

  it('503 e "high demand" são sobrecarga do modelo', () => {
    assert.equal(classificarFalhaDaIa(comStatus(503)), 'sobrecarga')
    assert.equal(
      classificarFalhaDaIa(new Error('This model is currently experiencing high demand. Try again later.')),
      'sobrecarga'
    )
  })

  it('enxerga o erro de dentro de um RetryError', () => {
    const dentro = comStatus(429)
    assert.equal(classificarFalhaDaIa(Object.assign(new Error('Failed after 3 attempts'), { lastError: dentro })), 'cota')
  })

  it('modelo aposentado ou inexistente é indisponível', () => {
    assert.equal(classificarFalhaDaIa(comStatus(404)), 'indisponivel')
    assert.equal(
      classificarFalhaDaIa(new Error('This model models/gemini-2.5-pro is no longer available to new users.')),
      'indisponivel'
    )
  })

  it('qualquer outra coisa é outra', () => {
    assert.equal(classificarFalhaDaIa(comStatus(400, 'bad request')), 'outra')
    assert.equal(classificarFalhaDaIa(new Error('boom')), 'outra')
    assert.equal(classificarFalhaDaIa('texto solto'), 'outra')
    assert.equal(classificarFalhaDaIa(undefined), 'outra')
  })
})

describe('mensagemDeFalhaDaIa', () => {
  it('diz à funcionária o que fazer, sem jargão de API', () => {
    const cota = mensagemDeFalhaDaIa(Object.assign(new Error('x'), { statusCode: 429 }))
    assert.match(cota, /limite de leituras de hoje/i)
    assert.doesNotMatch(cota, /429|quota|token/i)

    const ocupado = mensagemDeFalhaDaIa(Object.assign(new Error('x'), { statusCode: 503 }))
    assert.match(ocupado, /ocupado/i)
    assert.match(ocupado, /minutos/i)
  })

  it('modelo fora do ar pede para avisar quem cuida do site', () => {
    const msg = mensagemDeFalhaDaIa(Object.assign(new Error('x'), { statusCode: 404 }))
    assert.match(msg, /Avise o Arthur/)
  })

  it('em erro desconhecido, mostra o que veio, para não esconder a causa', () => {
    assert.equal(mensagemDeFalhaDaIa(new Error('formato inesperado')), 'formato inesperado')
    assert.equal(mensagemDeFalhaDaIa('texto solto'), 'texto solto')
  })
})

describe('comRodizioDeModelos', () => {
  const sobrecarga = () => Object.assign(new Error('high demand'), { statusCode: 503 })
  const cota = () => Object.assign(new Error('quota'), { statusCode: 429 })

  /** Faz de conta que chama a IA: cada modelo responde o que o roteiro mandar, em ordem. */
  function ia(roteiro: Record<string, (Error | string)[]>) {
    const chamadas: string[] = []
    const esperas: number[] = []
    return {
      chamadas,
      esperas,
      dormir: async (ms: number) => void esperas.push(ms),
      chamar: async (modelo: string) => {
        chamadas.push(modelo)
        const proximo = roteiro[modelo]?.shift()
        if (proximo instanceof Error) throw proximo
        return proximo ?? `leitura de ${modelo}`
      },
    }
  }

  it('usa o primeiro modelo quando ele responde', async () => {
    const f = ia({})
    const r = await comRodizioDeModelos(['a', 'b'], f.chamar, { dormir: f.dormir })
    assert.deepEqual(r, { valor: 'leitura de a', modelo: 'a' })
    assert.deepEqual(f.chamadas, ['a'])
  })

  it('cota do primeiro acabou: passa para o segundo, sem esperar', async () => {
    const f = ia({ a: [cota()] })
    const r = await comRodizioDeModelos(['a', 'b'], f.chamar, { dormir: f.dormir })
    assert.equal(r.modelo, 'b')
    assert.deepEqual(f.esperas, [])
  })

  it('primeiro ocupado: passa para o segundo', async () => {
    const f = ia({ a: [sobrecarga()] })
    assert.equal((await comRodizioDeModelos(['a', 'b'], f.chamar, { dormir: f.dormir })).modelo, 'b')
  })

  it('erro de outro tipo para na hora: trocar de modelo não resolve', async () => {
    const f = ia({ a: [new Error('imagem inválida')] })
    await assert.rejects(comRodizioDeModelos(['a', 'b'], f.chamar, { dormir: f.dormir }), /imagem inválida/)
    assert.deepEqual(f.chamadas, ['a'])
  })

  it('todos ocupados: espera e tenta de novo só os ocupados', async () => {
    const f = ia({ a: [cota()], b: [sobrecarga()], c: [sobrecarga()] })
    const r = await comRodizioDeModelos(['a', 'b', 'c'], f.chamar, { esperaMs: 8000, dormir: f.dormir })
    assert.equal(r.modelo, 'b')
    assert.deepEqual(f.esperas, [8000])
    assert.deepEqual(f.chamadas, ['a', 'b', 'c', 'b'], 'o modelo sem cota não é chamado de novo')
  })

  it('modelo que saiu do ar é pulado, e o próximo lê', async () => {
    const foraDoAr = Object.assign(new Error('models/x is no longer available to new users'), { statusCode: 404 })
    const f = ia({ a: [foraDoAr] })
    const r = await comRodizioDeModelos(['a', 'b'], f.chamar, { dormir: f.dormir })
    assert.equal(r.modelo, 'b')
    assert.deepEqual(f.esperas, [])
  })

  it('todos fora do ar: o erro diz isso, não que a cota acabou', async () => {
    const foraDoAr = () => Object.assign(new Error('not found'), { statusCode: 404 })
    const f = ia({ a: [foraDoAr()], b: [foraDoAr()] })
    await assert.rejects(
      comRodizioDeModelos(['a', 'b'], f.chamar, { dormir: f.dormir }),
      (e: unknown) => classificarFalhaDaIa(e) === 'indisponivel'
    )
  })

  it('só diz que a cota acabou quando acabou em todos', async () => {
    const f = ia({ a: [cota()], b: [cota()] })
    await assert.rejects(comRodizioDeModelos(['a', 'b'], f.chamar, { dormir: f.dormir }), (e: unknown) => classificarFalhaDaIa(e) === 'cota')
    assert.deepEqual(f.esperas, [], 'sem cota, esperar não adianta')
  })

  it('se sobrou algum só ocupado, o erro é de ocupado, não de cota', async () => {
    const f = ia({ a: [cota()], b: [sobrecarga(), sobrecarga()] })
    await assert.rejects(
      comRodizioDeModelos(['a', 'b'], f.chamar, { dormir: f.dormir }),
      (e: unknown) => classificarFalhaDaIa(e) === 'sobrecarga'
    )
  })

  it('sem modelo nenhum configurado, falha dizendo isso', async () => {
    await assert.rejects(comRodizioDeModelos([], async () => 'x'), /modelo/i)
  })
})

describe('modelosDeLeitura', () => {
  it('sem variável, usa a lista padrão medida', () => {
    assert.deepEqual(modelosDeLeitura(undefined), [...MODELOS_PADRAO])
    assert.ok(MODELOS_PADRAO.length >= 1)
  })

  it('MODELOS_LEITURA troca a lista, na ordem dada, sem repetir nem vazio', () => {
    assert.deepEqual(modelosDeLeitura(' x , y,,x '), ['x', 'y'])
  })
})
