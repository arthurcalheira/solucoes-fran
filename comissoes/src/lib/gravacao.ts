import { chaveRegistro } from './conferencia'

/**
 * Gravação do que a funcionária aprovou.
 *
 * Duas coisas acontecem por linha aprovada: entra uma linha em `vendas` (que é o
 * que vira pagamento) e uma linha em `registros` (histórico, incluindo o que a IA
 * tinha lido antes da correção).
 *
 * Duas travas moram aqui:
 * - a aba `vendas` tem fórmula pronta em C, E, F, G, L e M até a linha 6001. Gravar
 *   linha inteira apagaria a fórmula, então só as colunas manuais são escritas, e
 *   só em linha que já tenha fórmula esperando.
 * - a gravação vai em lotes (`TAMANHO_DO_LOTE`): um mês de ~200 linhas gasta ~16 requisições
 *   em vez de ~400. O Sheets deixa passar 60 escritas por minuto por usuário; uma requisição
 *   por linha estourava isso no primeiro minuto. Um lote que falha não derruba os outros, e
 *   cada linha volta com seu resultado.
 */

/** Última linha da aba `vendas` que já vem com fórmula pronta. */
export const ULTIMA_LINHA_COM_FORMULA = 6001

/** Linhas por requisição. Cada lote gasta 2 escritas: uma em `vendas`, uma em `registros`. */
export const TAMANHO_DO_LOTE = 25

/** Divide em pedaços de no máximo `tamanho`, preservando a ordem. */
export function emLotes<T>(itens: readonly T[], tamanho: number): T[][] {
  if (!Number.isInteger(tamanho) || tamanho < 1) {
    throw new RangeError(`Tamanho de lote inválido: ${tamanho}. Precisa ser um inteiro maior que zero.`)
  }
  const lotes: T[][] = []
  for (let i = 0; i < itens.length; i += tamanho) lotes.push(itens.slice(i, i + tamanho))
  return lotes
}

export type LinhaAprovada = {
  /** `AAAA-MM`. */
  mes: string
  codigo: string
  /** Valor aprovado pela pessoa, em centavos. */
  centavos: number
  /** Link do print no armazenamento, para auditoria. */
  linkPrint?: string
  observacao?: string
  /** O que a IA tinha lido, para o histórico. Pode diferir do aprovado. */
  lidoPelaIa?: { nome?: string; codigo?: string; centavos?: number | null; posicao?: number }
}

export type ResultadoLinha =
  | {
      ok: true
      codigo: string
      linhaPlanilha: number
      /** Entrou em `vendas`, mas algo ficou pela metade (o histórico não gravou). */
      aviso?: string
    }
  | { ok: false; codigo: string; erro: string }

export class SemLinhaLivreError extends Error {
  constructor(quantas: number) {
    super(
      `A aba "vendas" não tem ${quantas} linha(s) livre(s) com fórmula pronta ` +
        `(a fórmula vai até a linha ${ULTIMA_LINHA_COM_FORMULA}). ` +
        `Estenda a fórmula antes de gravar — não dá para acrescentar linha nova sem ela.`
    )
    this.name = 'SemLinhaLivreError'
  }
}

/**
 * Números das linhas livres, na ordem. Livre = coluna A (mês) vazia, dentro da
 * faixa que tem fórmula. `colunaA` vem como a planilha devolve, com o cabeçalho.
 */
export function linhasLivres(colunaA: readonly (readonly string[])[], quantas: number): number[] {
  const livres: number[] = []
  for (let linha = 2; linha <= ULTIMA_LINHA_COM_FORMULA && livres.length < quantas; linha++) {
    if (!String(colunaA[linha - 1]?.[0] ?? '').trim()) livres.push(linha)
  }
  if (livres.length < quantas) throw new SemLinhaLivreError(quantas)
  return livres
}

/**
 * Os intervalos a escrever para uma linha de `vendas`, pulando as colunas de fórmula.
 *
 * Centavos viram reais aqui: é a única fronteira onde o dinheiro deixa de ser inteiro,
 * porque a planilha guarda número. A divisão por 100 é exata para inteiro seguro.
 */
export function intervalosDaLinha(
  linha: number,
  aprovada: LinhaAprovada
): { intervalo: string; linhas: (string | number)[][] }[] {
  const partes = [
    { intervalo: `A${linha}:B${linha}`, linhas: [[aprovada.mes, aprovada.codigo]] },
    { intervalo: `D${linha}`, linhas: [[aprovada.centavos / 100]] },
  ]

  // J e K entram só quando há o que escrever, cada um por si. Gravar texto vazio nunca é
  // "não mexer": é escrever um valor, e num dos cantos do molde isso já custou o formato.
  if (aprovada.linkPrint) partes.push({ intervalo: `J${linha}`, linhas: [[aprovada.linkPrint]] })
  if (aprovada.observacao) partes.push({ intervalo: `K${linha}`, linhas: [[aprovada.observacao]] })
  return partes
}

/** Cabeçalho da aba `registros`. A ordem aqui manda em `linhaDeRegistro`. */
export const COLUNAS_REGISTROS = [
  'Quando',
  'Quem aprovou',
  'Mês (AAAA-MM)',
  'Código gravado',
  'Valor gravado (R$)',
  'Linha em vendas',
  'Código lido pela IA',
  'Nome lido pela IA',
  'Valor lido pela IA (R$)',
  'Posição no ranking',
  'Print (link)',
  'Observação',
] as const

/** Onde o cabeçalho cai: uma célula por coluna, A até L. Um teste garante que os dois batem. */
export const INTERVALO_DO_CABECALHO = 'A1:L1'

/** Uma linha do histórico. Guarda o que a IA leu **e** o que a pessoa aprovou. */
export function linhaDeRegistro(
  aprovada: LinhaAprovada,
  linhaVendas: number,
  quemAprovou: string,
  quando: Date
): (string | number)[] {
  const lido = aprovada.lidoPelaIa
  return [
    quando.toISOString(),
    quemAprovou,
    aprovada.mes,
    aprovada.codigo,
    aprovada.centavos / 100,
    linhaVendas,
    lido?.codigo ?? '',
    lido?.nome ?? '',
    lido?.centavos == null ? '' : lido.centavos / 100,
    lido?.posicao ?? '',
    aprovada.linkPrint ?? '',
    aprovada.observacao ?? '',
  ]
}

/**
 * Códigos que já têm linha no mês, para a tela acusar duplicata antes de gravar.
 * `matriz` são as colunas A e B da aba `vendas`, com cabeçalho.
 */
export function chavesJaGravadas(matriz: readonly (readonly string[])[]): Set<string> {
  const chaves = new Set<string>()
  for (let i = 1; i < matriz.length; i++) {
    const mes = String(matriz[i]?.[0] ?? '').trim()
    const codigo = String(matriz[i]?.[1] ?? '').trim()
    if (mes && codigo) chaves.add(chaveRegistro(codigo, mes))
  }
  return chaves
}

/**
 * Grava as linhas aprovadas, em lotes. Se um lote falhar, os outros continuam e o
 * resultado diz exatamente quais linhas entraram e quais não.
 */
export async function gravarAprovadas(
  aprovadas: readonly LinhaAprovada[],
  quemAprovou: string
): Promise<ResultadoLinha[]> {
  if (aprovadas.length === 0) return []

  const { lerAba, escreverIntervalos, acrescentarLinhas, criarAba } = await import('./sheets')

  const planilhaId = process.env.SHEET_VENDAS_ID
  if (!planilhaId) throw new Error('Falta a variável de ambiente SHEET_VENDAS_ID.')
  const abaVendas = process.env.SHEET_VENDAS_ABA || 'vendas'
  const abaRegistros = process.env.SHEET_REGISTROS_ABA || 'registros'

  if (await criarAba(planilhaId, abaRegistros)) {
    await escreverIntervalos(planilhaId, abaRegistros, [
      { intervalo: INTERVALO_DO_CABECALHO, linhas: [[...COLUNAS_REGISTROS]] },
    ])
  }

  const livres = linhasLivres(
    await lerAba(planilhaId, abaVendas, `A1:A${ULTIMA_LINHA_COM_FORMULA}`),
    aprovadas.length
  )

  const quando = new Date()
  const resultados: ResultadoLinha[] = []
  let proxima = 0

  for (const lote of emLotes(aprovadas, TAMANHO_DO_LOTE)) {
    const numeros = livres.slice(proxima, proxima + lote.length)
    proxima += lote.length

    try {
      await escreverIntervalos(
        planilhaId,
        abaVendas,
        lote.flatMap((aprovada, i) => intervalosDaLinha(numeros[i], aprovada))
      )
    } catch (erro) {
      // Nenhuma linha do lote é dada como gravada. Se alguma tiver entrado mesmo assim,
      // a detecção de duplicata acusa na próxima conferência.
      const mensagem = (erro as Error).message
      for (const aprovada of lote) resultados.push({ ok: false, codigo: aprovada.codigo, erro: mensagem })
      continue
    }

    // Daqui em diante as linhas já estão em `vendas`, que é o que vira pagamento. Se o
    // histórico falhar, elas continuam valendo — mas o aviso vai junto, para a lacuna
    // em `registros` não passar em silêncio.
    let aviso: string | undefined
    try {
      await acrescentarLinhas(
        planilhaId,
        abaRegistros,
        lote.map((aprovada, i) => linhaDeRegistro(aprovada, numeros[i], quemAprovou, quando)),
        // RAW: o nome vem da IA. Com USER_ENTERED, um texto começando em "=" viraria fórmula.
        'RAW'
      )
    } catch (erro) {
      aviso = `Entrou em "${abaVendas}", mas o histórico ("${abaRegistros}") não gravou: ${(erro as Error).message}`
    }

    lote.forEach((aprovada, i) =>
      resultados.push({
        ok: true,
        codigo: aprovada.codigo,
        linhaPlanilha: numeros[i],
        ...(aviso ? { aviso } : {}),
      })
    )
  }

  return resultados
}
