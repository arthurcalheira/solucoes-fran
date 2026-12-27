import { z } from 'zod'
import { parseValorBRL } from './comissao'
import { normalizarMes } from './mes'
import { normalizarCodigo } from './vendedoras'

/**
 * Leitura do print do painel pela IA.
 *
 * Um print é uma fatia do ranking do mês (~7 linhas), não o valor de uma vendedora.
 * Vários prints cobrem um mês e podem se sobrepor. Este módulo faz três coisas:
 * pede a leitura à IA, converte o texto cru em linhas confiáveis, e junta os prints
 * de um mês detectando sobreposição, conflito e buraco na sequência do ranking.
 *
 * A parte pura (tudo menos `lerPrints`) roda sem rede e é o que os testes cobrem.
 */

/** O que a IA devolve por linha. Valor vem como texto para não perder centavo em `float`. */
const LinhaBruta = z.object({
  posicao: z.number().int().describe('O número antes do "º". Ex.: 207'),
  nome: z.string().describe('Nome como aparece. String vazia quando a linha não mostra nome.'),
  codigo: z.string().describe('Código da vendedora, ex.: 7H9256, 7I0027.'),
  valor: z.string().describe('Valor exatamente como escrito, ex.: "R$ 3.759,51".'),
})

const PrintBruto = z.object({
  mes: z.string().describe('O mês escrito no topo do print, ex.: "Ago, 2026".'),
  linhas: z.array(LinhaBruta),
})

export type PrintBruto = z.infer<typeof PrintBruto>

/**
 * A resposta para um grupo de prints: um item por imagem, com o número dela. É o que
 * permite ligar cada linha ao print de onde saiu (a miniatura da conferência depende disso).
 */
const GrupoBruto = z.object({
  prints: z.array(
    z.object({
      imagem: z.number().int().describe('Número da imagem, a partir de 1, na ordem em que foram enviadas.'),
      mes: z.string().describe('O mês escrito no topo dessa imagem, ex.: "Ago, 2026".'),
      linhas: z.array(LinhaBruta),
    })
  ),
})

export type GrupoBruto = z.infer<typeof GrupoBruto>

/** Texto medido em 2026-09-21 (126/126 linhas certas em 18 prints): mexeu, mede de novo. */
const prefacio = (n: number) => `Você está lendo ${n} print${n > 1 ? 's' : ''} de um ranking de vendas tirado${n > 1 ? 's' : ''} de celular.
Cada imagem é uma tela DIFERENTE e vem precedida do texto "Imagem N:".

Devolva um item por imagem, com o número dela e, de cima para baixo, TODAS as linhas legíveis
daquela imagem, mais o mês escrito no topo. Nunca ponha numa imagem uma linha que está em outra.
Se a mesma pessoa aparecer em duas imagens, devolva a linha nas duas.

`

const REGRAS = `Cada linha tem posição ("207º"), nome, código e valor. O desenho varia dentro do mesmo print:
às vezes a posição e o nome ficam lado a lado, às vezes a posição fica sozinha e o nome vem
na linha de baixo. O código fica sempre logo abaixo do nome, em cinza.

Regras:
- O código é o dígito 7, depois UMA letra, depois 4 dígitos. Ex.: 7H9256, 7F5664, 7I0027.
  A segunda posição é sempre letra e as quatro últimas são sempre dígitos. Cuidado para não
  trocar a letra I pelo dígito 1, nem a letra O pelo dígito 0: são códigos de pessoas diferentes.
- Existe linha SEM nome, só com posição, código e valor. Devolva com nome vazio. Não invente nome.
- Copie o valor como está escrito, com "R$", ponto de milhar e vírgula de decimal. Não converta.
- A primeira e a última linha da tela podem estar cortadas. Só inclua a linha se der para ler
  posição, código e valor. Linha cortada pela metade: deixe de fora.
- Não complete, não corrija e não ordene nada. Se não tiver certeza de um caractere do código,
  ainda assim devolva o que está escrito — quem confere é a pessoa, na tela seguinte.`

export class CredencialAusenteError extends Error {
  constructor(variavel: string) {
    super(`Falta a variável de ambiente ${variavel} para a IA ler os prints.`)
    this.name = 'CredencialAusenteError'
  }
}

/**
 * Os modelos do Gemini que leem os prints, em ordem de preferência. No nível grátis a cota é
 * de 20 requisições POR DIA e POR MODELO: quando um esgota (ou está ocupado), o próximo lê.
 *
 * **Só entra aqui modelo medido contra o gabarito de ago/2026** (`_scratch/mede_multi.mts`,
 * grupos de 6): um modelo que lê pior vira valor errado na conferência. Medido em 2026-09-22,
 * 100% de código, valor e print de origem em tudo que cada um leu:
 *   - `gemini-flash-latest`      — 210 linhas (prints 1–18 e 25–30)
 *   - `gemini-flash-lite-latest` — 168 linhas (prints 1–24)
 *   - `gemini-3.6-flash`         — 91 linhas (42 em grupo + 49 um a um); o menos medido, por isso por último
 * 3.5, 3.7, 3.8 e 3-preview ficaram de fora: responderam "ocupado" e não deu para medir.
 */
export const MODELOS_PADRAO = ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-3.6-flash'] as const

/** `MODELOS_LEITURA` (ou o antigo `MODELO_LEITURA`) troca a lista sem mexer no código. */
export function modelosDeLeitura(bruto: string | undefined): string[] {
  const lista = [...new Set((bruto ?? '').split(',').map((m) => m.trim()).filter(Boolean))]
  return lista.length ? lista : [...MODELOS_PADRAO]
}

/**
 * Quem lê. O Google vem primeiro porque é o caminho sem cartão; o AI Gateway entra quando
 * só ele estiver configurado. Devolve a lista de modelos e como montar cada um.
 */
async function provedorDeLeitura() {
  const escolhidos = process.env.MODELOS_LEITURA || process.env.MODELO_LEITURA

  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    const { google } = await import('@ai-sdk/google')
    return { modelos: modelosDeLeitura(escolhidos), montar: (id: string) => google(id) }
  }
  if (process.env.AI_GATEWAY_API_KEY) {
    return { modelos: escolhidos ? modelosDeLeitura(escolhidos) : ['anthropic/claude-sonnet-5'], montar: (id: string) => id }
  }

  throw new CredencialAusenteError('GOOGLE_GENERATIVE_AI_API_KEY (ou AI_GATEWAY_API_KEY)')
}

export type ImagemParaLer = { dados: Uint8Array | URL; mediaType: string }

/** Cada tentativa espera a IA por no máximo isto. Medido: um grupo de 6 leva de 15 a 50 s. */
const TEMPO_LIMITE_MS = 120_000

/**
 * Manda um grupo de imagens numa única requisição e devolve o que a IA leu de cada uma,
 * na mesma ordem, sem interpretar. `null` na posição de uma imagem = a IA não devolveu
 * (ou devolveu de forma ambígua) esse print: a tela marca para tentar de novo.
 *
 * Só as imagens saem daqui: nenhum dado de cadastro (CPF, PIX, telefone) é enviado.
 * O teto do nível grátis é de requisições por dia, então o agrupamento é o que faz um
 * mês caber (ver `limites.ts`).
 */
export async function lerPrints(imagens: ImagemParaLer[]): Promise<(PrintBruto | null)[]> {
  if (imagens.length === 0) return []

  const { modelos, montar } = await provedorDeLeitura()
  const { generateObject } = await import('ai')

  const content = [
    { type: 'text' as const, text: prefacio(imagens.length) + REGRAS },
    ...imagens.flatMap((imagem, i) => [
      { type: 'text' as const, text: `Imagem ${i + 1}:` },
      { type: 'file' as const, data: imagem.dados, mediaType: imagem.mediaType },
    ]),
  ]

  const { valor, modelo } = await comRodizioDeModelos(modelos, (id) =>
    generateObject({
      model: montar(id),
      schema: GrupoBruto,
      // O SDK repetiria sozinho até em cota estourada, e repetir só gasta mais cota.
      // Quem decide o que repetir, e em qual modelo, é `comRodizioDeModelos`.
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(TEMPO_LIMITE_MS),
      messages: [{ role: 'user', content }],
    })
  )
  if (modelo !== modelos[0]) console.info(`[leitura] grupo lido por ${modelo} (rodízio)`)

  return alinharGrupo(imagens.length, valor.object)
}

/**
 * Casa a resposta da IA com as imagens enviadas, pelo número que ela devolveu (não pela
 * ordem da lista). Número fora do grupo é ignorado; imagem que não voltou, ou voltou duas
 * vezes, vira `null` — escolher uma das duas leituras seria chutar.
 */
export function alinharGrupo(quantidade: number, bruto: GrupoBruto): (PrintBruto | null)[] {
  const porImagem = new Map<number, PrintBruto | null>()

  for (const item of bruto.prints) {
    if (!Number.isInteger(item.imagem) || item.imagem < 1 || item.imagem > quantidade) continue
    porImagem.set(item.imagem, porImagem.has(item.imagem) ? null : { mes: item.mes, linhas: item.linhas })
  }

  return Array.from({ length: quantidade }, (_, i) => porImagem.get(i + 1) ?? null)
}

/** `indisponivel`: modelo aposentado pelo Google (já aconteceu com 2.5-flash e 2.5-pro). */
export type FalhaDaIa = 'cota' | 'sobrecarga' | 'indisponivel' | 'outra'

/**
 * Separa as duas falhas que pedem atitudes opostas: cota estourada (não adianta repetir,
 * só gasta mais) e modelo sobrecarregado (passa sozinho, vale tentar de novo).
 */
export function classificarFalhaDaIa(erro: unknown): FalhaDaIa {
  // Um RetryError esconde o erro de verdade em `lastError`.
  const interno = (erro as { lastError?: unknown } | null | undefined)?.lastError
  if (interno) return classificarFalhaDaIa(interno)

  const status = (erro as { statusCode?: unknown } | null | undefined)?.statusCode
  const texto = erro instanceof Error ? erro.message : String(erro ?? '')

  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(texto)) return 'cota'
  if (status === 503 || /high demand|overloaded|UNAVAILABLE/i.test(texto)) return 'sobrecarga'
  if (status === 404 || /no longer available|is not found|NOT_FOUND/i.test(texto)) return 'indisponivel'
  return 'outra'
}

/** O que mostrar na tela: sem jargão de API. Erro desconhecido aparece como veio. */
export function mensagemDeFalhaDaIa(erro: unknown): string {
  switch (classificarFalhaDaIa(erro)) {
    case 'cota':
      return 'O limite de leituras de hoje acabou. Tente de novo amanhã.'
    case 'sobrecarga':
      return 'O serviço de leitura está muito ocupado agora. Espere alguns minutos e tente de novo.'
    case 'indisponivel':
      return 'O modelo de leitura saiu do ar no Google. Avise o Arthur.'
    default:
      return erro instanceof Error ? erro.message : String(erro)
  }
}

/**
 * Chama a IA passando pelos modelos em ordem. Cota esgotada (429), modelo ocupado (503) ou
 * modelo aposentado (404): vai para o próximo. Qualquer outro erro sobe na hora — trocar de
 * modelo não conserta imagem inválida nem chave errada.
 *
 * Se todos falharem e algum só estava ocupado, espera um pouco e tenta de novo **só os
 * ocupados** (ocupado passa em segundos; cota só no dia seguinte). O erro final só é de
 * cota quando a cota acabou em todos — é isso que faz a tela parar de enviar.
 */
export async function comRodizioDeModelos<T>(
  modelos: readonly string[],
  chamar: (modelo: string) => Promise<T>,
  {
    esperaMs = 8_000,
    dormir = (ms: number) => new Promise<unknown>((ok) => setTimeout(ok, ms)),
  }: { esperaMs?: number; dormir?: (ms: number) => Promise<unknown> } = {}
): Promise<{ valor: T; modelo: string }> {
  if (modelos.length === 0) throw new Error('Nenhum modelo de leitura configurado.')

  let pendentes = [...modelos]
  let erroDeCota: unknown
  let erroDeOcupado: unknown
  let erroForaDoAr: unknown

  for (let rodada = 1; rodada <= 2 && pendentes.length > 0; rodada++) {
    if (rodada === 2) await dormir(esperaMs)
    const ocupados: string[] = []
    erroDeOcupado = undefined

    for (const modelo of pendentes) {
      try {
        return { valor: await chamar(modelo), modelo }
      } catch (erro) {
        const tipo = classificarFalhaDaIa(erro)
        if (tipo === 'outra') throw erro
        if (tipo === 'cota') erroDeCota = erro
        else if (tipo === 'indisponivel') {
          erroForaDoAr = erro
          console.warn(`[leitura] ${modelo} saiu do ar; tire da lista de modelos`)
        } else {
          erroDeOcupado = erro
          ocupados.push(modelo)
        }
      }
    }
    pendentes = ocupados
  }

  throw erroDeOcupado ?? erroDeCota ?? erroForaDoAr
}

/** Uma linha do print já validada. `nome` vazio é legítimo: o painel nem sempre mostra. */
export type LinhaPrint = {
  posicao: number
  nome: string
  codigo: string
  centavos: number
}

/** Linha que a IA devolveu mas não passou na validação. Vai para digitação manual. */
export type LinhaIlegivel = {
  posicao: number | null
  motivo: string
  bruto: z.infer<typeof LinhaBruta>
}

export type PrintInterpretado = {
  mes: string | null
  linhas: LinhaPrint[]
  ilegiveis: LinhaIlegivel[]
}

/** Código do painel: 7 + letra + 4 dígitos. Mais estreito que o do cadastro, que é sujo. */
const CODIGO_PAINEL_RE = /^7[A-Z]\d{4}$/

/**
 * Converte a leitura crua em linhas confiáveis. Nada é corrigido em silêncio: o que
 * não passa vira `ilegivel` com o motivo, para a pessoa resolver na tela.
 */
export function interpretarPrint(bruto: PrintBruto): PrintInterpretado {
  const linhas: LinhaPrint[] = []
  const ilegiveis: LinhaIlegivel[] = []

  for (const linha of bruto.linhas) {
    const posicao = Number.isSafeInteger(linha.posicao) && linha.posicao > 0 ? linha.posicao : null
    const reprovar = (motivo: string) => ilegiveis.push({ posicao, motivo, bruto: linha })

    if (posicao === null) {
      reprovar('posição não é um número válido')
      continue
    }

    const codigo = normalizarCodigo(linha.codigo)
    if (!codigo || !CODIGO_PAINEL_RE.test(codigo)) {
      reprovar(`código "${linha.codigo}" não tem o formato 7 + letra + 4 dígitos`)
      continue
    }

    const centavos = parseValorBRL(linha.valor)
    if (centavos === null || centavos < 0) {
      reprovar(`valor "${linha.valor}" não dá para ler com certeza`)
      continue
    }

    linhas.push({ posicao, codigo, centavos, nome: (linha.nome ?? '').trim() })
  }

  return { mes: normalizarMes(bruto.mes), linhas, ilegiveis }
}

export type LinhaJuntada = LinhaPrint & {
  /** Em quantos prints a linha apareceu. Mais de um = sobreposição de rolagem, normal. */
  vezes: number
}

export type Conflito =
  | { tipo: 'valor'; codigo: string; valores: number[] }
  | { tipo: 'posicao'; posicao: number; codigos: string[] }

export type Juncao = {
  linhas: LinhaJuntada[]
  conflitos: Conflito[]
  /** Faixas de posição que nenhum print cobriu, contando desde o 1º colocado. */
  buracos: { de: number; ate: number }[]
}

/**
 * Junta os prints de um mês.
 *
 * Mesmo código com o mesmo valor em prints diferentes é sobreposição de rolagem: vira
 * uma linha só. Com valor diferente, é conflito e não se escolhe sozinho. Duas vendedoras
 * na mesma posição também é conflito — alguém leu a linha errada.
 */
export function juntarPrints(prints: PrintInterpretado[]): Juncao {
  const porCodigo = new Map<string, LinhaJuntada>()
  const valoresVistos = new Map<string, Set<number>>()
  const codigosPorPosicao = new Map<number, Set<string>>()

  for (const print of prints) {
    for (const linha of print.linhas) {
      const valores = valoresVistos.get(linha.codigo) ?? new Set()
      valores.add(linha.centavos)
      valoresVistos.set(linha.codigo, valores)

      const codigos = codigosPorPosicao.get(linha.posicao) ?? new Set()
      codigos.add(linha.codigo)
      codigosPorPosicao.set(linha.posicao, codigos)

      const existente = porCodigo.get(linha.codigo)
      if (!existente) {
        porCodigo.set(linha.codigo, { ...linha, vezes: 1 })
        continue
      }
      existente.vezes++
      // O nome pode faltar num print e aparecer no outro; fica o mais completo.
      if (linha.nome.length > existente.nome.length) existente.nome = linha.nome
      existente.posicao = Math.min(existente.posicao, linha.posicao)
    }
  }

  const conflitos: Conflito[] = []
  for (const [codigo, valores] of valoresVistos) {
    if (valores.size > 1) conflitos.push({ tipo: 'valor', codigo, valores: [...valores].sort((a, b) => a - b) })
  }
  for (const [posicao, codigos] of codigosPorPosicao) {
    if (codigos.size > 1) conflitos.push({ tipo: 'posicao', posicao, codigos: [...codigos].sort() })
  }

  const linhas = [...porCodigo.values()].sort((a, b) => a.posicao - b.posicao)
  return { linhas, conflitos, buracos: buracosNoRanking(linhas.map((l) => l.posicao)) }
}

/**
 * Faixas de posição que ninguém cobriu, sempre a partir do 1º. O buraco mais comum
 * é no começo: quem rola a tela costuma esquecer o print do topo do ranking.
 */
export function buracosNoRanking(posicoes: number[]): { de: number; ate: number }[] {
  if (posicoes.length === 0) return []

  const vistas = [...new Set(posicoes)].sort((a, b) => a - b)
  const buracos: { de: number; ate: number }[] = []
  let esperada = 1

  for (const posicao of vistas) {
    if (posicao > esperada) buracos.push({ de: esperada, ate: posicao - 1 })
    esperada = posicao + 1
  }

  return buracos
}
