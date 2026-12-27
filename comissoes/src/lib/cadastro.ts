import { indexarCadastro, normalizarNome, type Cadastro, type LinhaCadastro } from './vendedoras'

/**
 * Leitura da planilha de cadastro.
 *
 * As colunas são localizadas pelo nome do cabeçalho, não pela posição, porque a
 * planilha vem de um formulário e ganha coluna nova de vez em quando.
 */

/** Cabeçalhos aceitos para cada campo, em ordem de preferência. */
const COLUNAS = {
  codigo: ['CODIGO', 'CODIGO DA VENDEDORA'],
  nome: ['NOME COMPLETO', 'NOME'],
  instagram: ['USUARIO DO INSTAGRAM', 'INSTAGRAM'],
  pix: ['CHAVE PIX', 'PIX'],
} as const

function acharColuna(cabecalho: string[], candidatos: readonly string[]): number {
  const normalizado = cabecalho.map((c) => normalizarNome(c))
  for (const candidato of candidatos) {
    const i = normalizado.indexOf(candidato)
    if (i !== -1) return i
  }
  return -1
}

export class ColunaAusenteError extends Error {
  constructor(campo: string, candidatos: readonly string[]) {
    super(
      `Não achei a coluna de ${campo} na planilha de cadastro. ` +
        `Esperava um cabeçalho como: ${candidatos.join(', ')}.`
    )
    this.name = 'ColunaAusenteError'
  }
}

/**
 * Converte a matriz crua da planilha em linhas de cadastro. A primeira linha é
 * o cabeçalho; `linha` guarda o número real na planilha, para auditoria.
 */
export function lerCadastroDeMatriz(valores: string[][]): LinhaCadastro[] {
  if (valores.length === 0) return []

  const [cabecalho, ...corpo] = valores
  const indices = {
    codigo: acharColuna(cabecalho, COLUNAS.codigo),
    nome: acharColuna(cabecalho, COLUNAS.nome),
    instagram: acharColuna(cabecalho, COLUNAS.instagram),
    pix: acharColuna(cabecalho, COLUNAS.pix),
  }

  if (indices.codigo === -1) throw new ColunaAusenteError('código', COLUNAS.codigo)
  if (indices.nome === -1) throw new ColunaAusenteError('nome', COLUNAS.nome)

  const celula = (linha: string[], i: number) => (i === -1 ? '' : String(linha[i] ?? '').trim())

  return corpo
    .map((linha, i) => ({
      linha: i + 2,
      codigo: celula(linha, indices.codigo),
      nome: celula(linha, indices.nome),
      instagram: celula(linha, indices.instagram),
      pix: celula(linha, indices.pix),
    }))
    .filter((v) => v.nome || v.codigo)
}

export async function carregarCadastro(): Promise<Cadastro> {
  const { lerAba } = await import('./sheets')
  const planilhaId = process.env.SHEET_CADASTRO_ID
  if (!planilhaId) throw new Error('Falta a variável de ambiente SHEET_CADASTRO_ID.')
  const aba = process.env.SHEET_CADASTRO_ABA || 'Página1'

  return indexarCadastro(lerCadastroDeMatriz(await lerAba(planilhaId, aba)))
}
