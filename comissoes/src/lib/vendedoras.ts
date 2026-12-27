/**
 * Casamento entre o que a IA leu no print e o cadastro de vendedoras.
 *
 * O cadastro é sujo: códigos com espaço sobrando, texto livre no lugar do código
 * ("outra multi", "ERRO: …"), nomes com acentuação inconsistente. Nada aqui pode
 * assumir que o código é único ou sequer válido.
 */

export type LinhaCadastro = {
  /** Número da linha na planilha, 1-based e contando o cabeçalho. Serve para auditoria. */
  linha: number
  codigo: string
  nome: string
  instagram: string
  pix: string
}

/** Código plausível: só letras e dígitos, curto, e com pelo menos um dígito. */
const CODIGO_RE = /^[0-9A-Z]{4,10}$/

/**
 * Devolve o código em forma canônica, ou `null` quando a célula não é um código
 * (vazio, "Multi", "Repetido", "ERRO: …", CPF colado no lugar errado).
 */
export function normalizarCodigo(bruto: string | null | undefined): string | null {
  const limpo = (bruto ?? '').toUpperCase().replace(/\s+/g, '')
  if (!CODIGO_RE.test(limpo)) return null
  if (!/[0-9]/.test(limpo)) return null
  return limpo
}

/** Nome em forma comparável: sem acento, sem caixa, sem espaço duplicado. */
export function normalizarNome(bruto: string | null | undefined): string {
  return (bruto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Distância de edição, usada só para sugerir nome parecido. */
function distancia(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length

  let anterior = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const atual = [i]
    for (let j = 1; j <= b.length; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1
      atual[j] = Math.min(atual[j - 1] + 1, anterior[j] + 1, anterior[j - 1] + custo)
    }
    anterior = atual
  }
  return anterior[b.length]
}

/** 1 = idêntico, 0 = nada a ver. */
export function semelhanca(a: string, b: string): number {
  const x = normalizarNome(a)
  const y = normalizarNome(b)
  if (!x && !y) return 1
  if (!x || !y) return 0
  const maior = Math.max(x.length, y.length)
  return (maior - distancia(x, y)) / maior
}

/** Abaixo disso não vale nem sugerir. */
const LIMIAR_SEMELHANCA = 0.85

export type Cadastro = {
  linhas: LinhaCadastro[]
  porCodigo: Map<string, LinhaCadastro[]>
  porNome: Map<string, LinhaCadastro[]>
}

export function indexarCadastro(linhas: LinhaCadastro[]): Cadastro {
  const porCodigo = new Map<string, LinhaCadastro[]>()
  const porNome = new Map<string, LinhaCadastro[]>()

  for (const linha of linhas) {
    const codigo = normalizarCodigo(linha.codigo)
    if (codigo) {
      const atual = porCodigo.get(codigo) ?? []
      atual.push(linha)
      porCodigo.set(codigo, atual)
    }
    const nome = normalizarNome(linha.nome)
    if (nome) {
      const atual = porNome.get(nome) ?? []
      atual.push(linha)
      porNome.set(nome, atual)
    }
  }

  return { linhas, porCodigo, porNome }
}

export type Casamento =
  | { tipo: 'codigo'; vendedora: LinhaCadastro }
  | { tipo: 'nome'; vendedora: LinhaCadastro }
  | { tipo: 'parecido'; vendedora: LinhaCadastro; semelhanca: number }
  | { tipo: 'ambiguo'; candidatas: LinhaCadastro[] }
  | { tipo: 'nao-encontrada' }

/** Só `codigo` e `nome` são casamentos certos; o resto vai para conferência manual. */
export function precisaRevisar(casamento: Casamento): boolean {
  return casamento.tipo !== 'codigo' && casamento.tipo !== 'nome'
}

/**
 * Tenta achar a vendedora: código exato, nome exato, nome parecido, nada.
 * Quando mais de uma linha do cadastro responde pelo mesmo código ou nome, devolve
 * `ambiguo` em vez de escolher sozinho.
 */
export function casar(
  cadastro: Cadastro,
  lido: { codigo?: string | null; nome?: string | null }
): Casamento {
  const codigo = normalizarCodigo(lido.codigo)
  if (codigo) {
    const achadas = cadastro.porCodigo.get(codigo)
    if (achadas?.length === 1) return { tipo: 'codigo', vendedora: achadas[0] }
    if (achadas && achadas.length > 1) return { tipo: 'ambiguo', candidatas: achadas }
  }

  const nome = normalizarNome(lido.nome)
  if (nome) {
    const achadas = cadastro.porNome.get(nome)
    if (achadas?.length === 1) return { tipo: 'nome', vendedora: achadas[0] }
    if (achadas && achadas.length > 1) return { tipo: 'ambiguo', candidatas: achadas }

    let melhor: LinhaCadastro | null = null
    let melhorScore = 0
    for (const linha of cadastro.linhas) {
      const score = semelhanca(nome, linha.nome)
      if (score > melhorScore) {
        melhor = linha
        melhorScore = score
      }
    }
    if (melhor && melhorScore >= LIMIAR_SEMELHANCA) {
      return { tipo: 'parecido', vendedora: melhor, semelhanca: melhorScore }
    }
  }

  return { tipo: 'nao-encontrada' }
}
