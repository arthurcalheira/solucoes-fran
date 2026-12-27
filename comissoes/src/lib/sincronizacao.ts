import { normalizarCodigo } from './vendedoras'

/**
 * Traz para a aba `dados` os cadastros novos da planilha do formulário.
 *
 * O formulário grava na aba `Página1`, na mesma planilha (desde 2026-09-22). O sistema lê a
 * `Página1` e copia para `dados` o que ainda não existe lá, sem alterar nada na `Página1`.
 * Só entra linha com código válido e que não esteja em `dados`. Roda sozinha antes de cada
 * conferência (`montarConferencia`), para vendedora nova já ser encontrada.
 */

/** Colunas da aba `dados`, na ordem em que aparecem na planilha. */
export const COLUNAS_DADOS = [
  'Código',
  'Nome completo',
  'CPF',
  'E-mail',
  'Telefone',
  'Cidade / UF',
  'CEP',
  'Chave PIX',
  'Instagram',
  'Origem',
  'Data do cadastro (formulário)',
  'Observação',
  '% comissão (vazio = padrão)',
] as const

/** Cabeçalhos do formulário que alimentam cada coluna de `dados`. */
const DO_FORMULARIO = {
  codigo: ['CÓDIGO'],
  nome: ['Nome completo'],
  cpf: ['CPF'],
  email: ['E-mail'],
  telefone: ['Número de telefone'],
  cidade: ['Cidade'],
  estado: ['Estado'],
  cep: ['CEP'],
  pix: ['Chave PIX'],
  instagram: ['Usuário do Instagram'],
  data: ['Submitted at'],
} as const

export class CabecalhoInesperadoError extends Error {
  constructor(campo: string) {
    super(
      `Não achei a coluna "${campo}" na planilha do formulário. ` +
        'Se o formulário mudou, ajuste DO_FORMULARIO em src/lib/sincronizacao.ts.'
    )
    this.name = 'CabecalhoInesperadoError'
  }
}

const achatar = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase()

function indices(cabecalho: string[]): Record<keyof typeof DO_FORMULARIO, number> {
  const achatado = cabecalho.map(achatar)
  const saida = {} as Record<keyof typeof DO_FORMULARIO, number>
  for (const [campo, candidatos] of Object.entries(DO_FORMULARIO)) {
    const i = candidatos.map((c) => achatado.indexOf(achatar(c))).find((x) => x !== -1) ?? -1
    // Código e nome são obrigatórios; o resto pode faltar sem quebrar a sincronização.
    if (i === -1 && (campo === 'codigo' || campo === 'nome')) throw new CabecalhoInesperadoError(candidatos[0])
    saida[campo as keyof typeof DO_FORMULARIO] = i
  }
  return saida
}

export type LinhaNova = {
  /** Linha na planilha do formulário, para auditoria. */
  origem: number
  codigo: string
  valores: string[]
}

/**
 * Compara o formulário com os códigos que já existem em `dados` e devolve só as linhas
 * novas, já no formato das colunas de `dados`. Código repetido dentro do próprio
 * formulário entra uma vez só (fica a primeira ocorrência).
 */
export function novasLinhasDoFormulario(
  matrizFormulario: string[][],
  codigosExistentes: Iterable<string>
): LinhaNova[] {
  if (matrizFormulario.length === 0) return []

  const [cabecalho, ...corpo] = matrizFormulario
  const i = indices(cabecalho)
  const jaTem = new Set<string>()
  for (const c of codigosExistentes) {
    const n = normalizarCodigo(c)
    if (n) jaTem.add(n)
  }

  const novas: LinhaNova[] = []
  corpo.forEach((linha, idx) => {
    const celula = (col: number) => (col === -1 ? '' : String(linha[col] ?? '').trim())
    const codigo = normalizarCodigo(celula(i.codigo))
    if (!codigo || jaTem.has(codigo)) return
    jaTem.add(codigo)

    const cidade = celula(i.cidade)
    const estado = celula(i.estado)
    novas.push({
      origem: idx + 2,
      codigo,
      valores: [
        codigo,
        celula(i.nome),
        celula(i.cpf),
        celula(i.email),
        celula(i.telefone),
        [cidade, estado].filter(Boolean).join(' - '),
        celula(i.cep),
        celula(i.pix),
        celula(i.instagram),
        'formulário',
        celula(i.data),
        // Observação fica vazia: as linhas que já vieram do formulário não trazem o status dele.
        '',
        '',
      ],
    })
  })
  return novas
}

/**
 * Lê a planilha do formulário e acrescenta em `dados` quem ainda não está lá.
 * Não altera nem apaga linha existente.
 */
export async function sincronizarCadastro(): Promise<LinhaNova[]> {
  const { lerAba, acrescentarComoTexto } = await import('./sheets')

  const formularioId = process.env.SHEET_FORMULARIO_ID
  if (!formularioId) throw new Error('Falta a variável de ambiente SHEET_FORMULARIO_ID.')
  const destinoId = process.env.SHEET_CADASTRO_ID
  if (!destinoId) throw new Error('Falta a variável de ambiente SHEET_CADASTRO_ID.')
  const formularioAba = process.env.SHEET_FORMULARIO_ABA || 'Página1'
  const destinoAba = process.env.SHEET_CADASTRO_ABA || 'dados'

  const [formulario, destino] = await Promise.all([
    // Como aparece na tela: é assim que as linhas que já estão em `dados` foram gravadas
    // (a data vira "2025-07-20 16:53:32", não o número de série). Conferido nas 1.369.
    lerAba(formularioId, formularioAba, undefined, 'FORMATTED_VALUE'),
    lerAba(destinoId, destinoAba, 'A:A'),
  ])

  const novas = novasLinhasDoFormulario(
    formulario,
    destino.slice(1).map((l) => String(l[0] ?? ''))
  )
  // Texto puro: o que a vendedora digitou não pode virar número nem fórmula.
  await acrescentarComoTexto(destinoId, destinoAba, novas.map((n) => n.valores))
  return novas
}
