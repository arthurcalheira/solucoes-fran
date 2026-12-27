import { agruparPorRequisicao } from './limites'
import { mesPorExtenso } from './mes'

/**
 * O laço que manda os prints para a IA, em grupos.
 *
 * Fica aqui, fora da tela, porque é onde moram as duas regras que não podem quebrar:
 * **falha de um print não derruba o lote** (regra 6 do `AGENTS.md`) e **cota estourada
 * para o envio** em vez de insistir. Quem chama passa a função que lê de verdade, então
 * isto roda nos testes sem rede.
 *
 * Nada aqui fala com o servidor nem importa a IA: a tela usa este módulo no navegador.
 */

/** O bastante de um arquivo para agrupar. `File` do navegador já serve. */
export type Arquivo = { name: string; size: number }

export type RespostaDeLeitura<L> =
  | { ok: true; arquivo: string; mesNoPrint: string | null; linhas: L[]; ilegiveis: string[] }
  | { ok: false; arquivo: string; erro: string; motivo?: 'cota' | 'sobrecarga' | 'indisponivel' | 'outra' }

/** Print que não virou linha. Guarda o arquivo para dar para tentar de novo. */
export type NaoLido<A> = { arquivo: A; erro: string }

export type Leitura<A, L> = {
  linhas: L[]
  /** Coisas para a pessoa olhar, mas que não impedem nada: mês trocado, linha ilegível. */
  avisos: string[]
  naoLidos: NaoLido<A>[]
  cotaAcabou: boolean
}

const SEM_COTA = 'não foi enviado, o limite de leituras de hoje acabou.'

export async function lerEmGrupos<A extends Arquivo, L>(
  arquivos: readonly A[],
  mesEscolhido: string,
  ler: (grupo: A[]) => Promise<RespostaDeLeitura<L>[]>,
  aoProgredir: (feitos: number) => void = () => {}
): Promise<Leitura<A, L>> {
  const linhas: L[] = []
  const avisos: string[] = []
  const naoLidos: NaoLido<A>[] = []
  let feitos = 0
  let cotaAcabou = false

  const grupos = agruparPorRequisicao(arquivos)

  for (const [indiceDoGrupo, grupo] of grupos.entries()) {
    try {
      const respostas = await ler(grupo)

      for (const [i, arquivo] of grupo.entries()) {
        const resposta = respostas[i]
        if (!resposta) {
          naoLidos.push({ arquivo, erro: 'Não veio resposta para este print.' })
          continue
        }
        if (!resposta.ok) {
          naoLidos.push({ arquivo, erro: resposta.erro })
          if (resposta.motivo === 'cota') cotaAcabou = true
          continue
        }

        linhas.push(...resposta.linhas)
        if (resposta.mesNoPrint && resposta.mesNoPrint !== mesEscolhido) {
          avisos.push(
            `${resposta.arquivo}: o print é de ${mesPorExtenso(resposta.mesNoPrint)}, ` +
              `mas você escolheu ${mesPorExtenso(mesEscolhido)}.`
          )
        }
        for (const ilegivel of resposta.ilegiveis) avisos.push(`${resposta.arquivo}: ${ilegivel}`)
      }
    } catch (erro) {
      // A chamada inteira morreu (rede, servidor). O lote continua no próximo grupo.
      const motivo = erro instanceof Error ? erro.message : String(erro)
      for (const arquivo of grupo) naoLidos.push({ arquivo, erro: motivo })
    }

    feitos += grupo.length
    aoProgredir(feitos)

    if (cotaAcabou) {
      for (const arquivo of grupos.slice(indiceDoGrupo + 1).flat()) {
        naoLidos.push({ arquivo, erro: SEM_COTA })
      }
      break
    }
  }

  return { linhas, avisos, naoLidos, cotaAcabou }
}
