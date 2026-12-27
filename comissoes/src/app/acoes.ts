'use server'

import { exigirLogin } from '@/lib/acesso'
import { carregarCadastro } from '@/lib/cadastro'
import { MENSAGENS, avaliarLinha, type Alerta } from '@/lib/conferencia'
import { calcularComissao, parsePercentual } from '@/lib/comissao'
import {
  chavesJaGravadas,
  gravarAprovadas,
  type LinhaAprovada,
  type ResultadoLinha,
} from '@/lib/gravacao'
import {
  classificarFalhaDaIa,
  interpretarPrint,
  juntarPrints,
  lerPrints,
  mensagemDeFalhaDaIa,
  type FalhaDaIa,
  type LinhaPrint,
} from '@/lib/leitura'
import { PRINTS_POR_REQUISICAO } from '@/lib/limites'
import { mesPorExtenso } from '@/lib/mes'
import { guardarPrint } from '@/lib/prints'
import { casar } from '@/lib/vendedoras'

/**
 * O que as telas chamam no servidor.
 *
 * Os prints são lidos em **grupos**, a pedido da tela: cada chamada manda até
 * `PRINTS_POR_REQUISICAO` imagens juntas numa única requisição à IA. O teto do nível
 * grátis do Google é de 20 requisições por DIA, por modelo, e conta requisições, não
 * imagens; agrupar é o que faz um mês caber. A tela ainda mostra o progresso a cada
 * grupo, em vez de minutos de nada.
 */

/** `mesNoPrint`: o mês escrito no topo do print de onde a linha saiu (`null` se ilegível). */
export type LinhaLida = LinhaPrint & { arquivo: string; linkPrint: string; mesNoPrint: string | null }

export type RespostaLeitura =
  | { ok: true; arquivo: string; mesNoPrint: string | null; linhas: LinhaLida[]; ilegiveis: string[] }
  /** `motivo` só vem quando a falha foi da IA; a tela usa para parar de insistir na cota. */
  | { ok: false; arquivo: string; erro: string; motivo?: FalhaDaIa }

/**
 * Lê um grupo de prints: guarda cada imagem, manda todas juntas para a IA e devolve uma
 * resposta por arquivo, na mesma ordem. A falha fica marcada no print que falhou (ou no
 * grupo todo, se foi a IA que falhou); o lote não morre.
 */
export async function lerGrupoDePrints(mes: string, formData: FormData): Promise<RespostaLeitura[]> {
  await exigirLogin()

  const arquivos = formData.getAll('arquivo').filter((a): a is File => a instanceof File)
  if (arquivos.length === 0) return [{ ok: false, arquivo: '?', erro: 'Nenhum arquivo chegou.' }]
  if (arquivos.length > PRINTS_POR_REQUISICAO) {
    return arquivos.map((a) => ({
      ok: false,
      arquivo: a.name,
      erro: `Grupo grande demais: no máximo ${PRINTS_POR_REQUISICAO} prints por vez.`,
    }))
  }

  const respostas: (RespostaLeitura | undefined)[] = new Array(arquivos.length)

  // Guarda uma imagem de cada vez: o nome no armazenamento leva o instante do envio.
  const guardados: { indice: number; arquivo: File; bytes: Uint8Array; linkPrint: string }[] = []
  for (const [indice, arquivo] of arquivos.entries()) {
    try {
      const bytes = new Uint8Array(await arquivo.arrayBuffer())
      const linkPrint = await guardarPrint(mes, arquivo.name, bytes, arquivo.type)
      guardados.push({ indice, arquivo, bytes, linkPrint })
    } catch (erro) {
      respostas[indice] = {
        ok: false,
        arquivo: arquivo.name,
        erro: `Não consegui guardar o print: ${(erro as Error).message}`,
      }
    }
  }

  if (guardados.length > 0) {
    try {
      // Só as imagens vão para a IA. Nada do cadastro vai junto.
      const lidos = await lerPrints(
        guardados.map((g) => ({ dados: g.bytes, mediaType: g.arquivo.type || 'image/jpeg' }))
      )
      guardados.forEach((g, n) => {
        const bruto = lidos[n]
        if (!bruto) {
          respostas[g.indice] = {
            ok: false,
            arquivo: g.arquivo.name,
            erro: 'A IA não devolveu a leitura deste print. Tente de novo.',
          }
          return
        }
        const { mes: mesNoPrint, linhas, ilegiveis } = interpretarPrint(bruto)
        respostas[g.indice] = {
          ok: true,
          arquivo: g.arquivo.name,
          mesNoPrint,
          linhas: linhas.map((l) => ({ ...l, arquivo: g.arquivo.name, linkPrint: g.linkPrint, mesNoPrint })),
          ilegiveis: ilegiveis.map((i) => `${i.posicao ?? '?'}º — ${i.motivo}`),
        }
      })
    } catch (erro) {
      const motivo = classificarFalhaDaIa(erro)
      // Só a mensagem: o objeto do erro carrega as imagens em base64.
      console.error(
        `[leitura] grupo de ${guardados.length} falhou (${motivo}):`,
        erro instanceof Error ? erro.message : String(erro)
      )
      const paraTela = mensagemDeFalhaDaIa(erro)
      for (const g of guardados) {
        respostas[g.indice] = { ok: false, arquivo: g.arquivo.name, erro: paraTela, motivo }
      }
    }
  }

  return arquivos.map((a, i) => respostas[i] ?? { ok: false, arquivo: a.name, erro: 'Print não processado.' })
}

export type LinhaConferencia = {
  posicao: number
  codigo: string
  nomeNoPrint: string
  /** Nome do cadastro. Vazio quando não achou a vendedora. */
  nomeCadastrado: string
  centavos: number
  comissaoCentavos: number
  alertas: { codigo: Alerta; mensagem: string }[]
  /** Pré-marcada só quando não há nenhum alerta. */
  aprovar: boolean
  arquivo: string
  linkPrint: string
  /** Mês escrito no print. Diferente do mês escolhido = linha travada (`mes-diferente`). */
  mesNoPrint: string | null
  /**
   * O que a IA leu, congelado antes de a pessoa editar. A tela mexe em `codigo` e
   * `centavos`; isto aqui não muda, porque é o que a aba `registros` precisa guardar
   * para dar para auditar a correção depois.
   */
  lidoPelaIa: { codigo: string; nome: string; centavos: number; posicao: number }
}

export type Conferencia = {
  mes: string
  linhas: LinhaConferencia[]
  conflitos: string[]
  buracos: string[]
  totalCentavos: number
  comissaoCentavos: number
  /** Quantas vendedoras novas do formulário entraram em `dados` antes desta conferência. */
  cadastrosNovos: number
  /** Preenchido quando a cópia do formulário falhou: a conferência segue com o que já havia. */
  avisoCadastro: string | null
}

/** Junta tudo que foi lido, casa com o cadastro e decide o que precisa de olho humano. */
export async function montarConferencia(mes: string, lidas: LinhaLida[]): Promise<Conferencia> {
  await exigirLogin()

  const { lerAba } = await import('@/lib/sheets')
  const id = process.env.SHEET_VENDAS_ID
  if (!id) throw new Error('Falta a variável de ambiente SHEET_VENDAS_ID.')

  // Quem se cadastrou pelo formulário entra em `dados` antes de casar: senão a vendedora
  // nova aparece como "não encontrada". Se falhar, confere com o cadastro que já havia.
  let cadastrosNovos = 0
  let avisoCadastro: string | null = null
  try {
    const { sincronizarCadastro } = await import('@/lib/sincronizacao')
    cadastrosNovos = (await sincronizarCadastro()).length
  } catch (erro) {
    console.error('[cadastro] cópia do formulário falhou:', erro instanceof Error ? erro.message : String(erro))
    avisoCadastro =
      'Não consegui trazer os cadastros novos do formulário. Quem se cadastrou há pouco pode aparecer como não encontrada.'
  }

  const [cadastro, matrizVendas, config] = await Promise.all([
    carregarCadastro(),
    lerAba(id, process.env.SHEET_VENDAS_ABA || 'vendas', 'A1:B6001'),
    lerAba(id, 'config', 'B1'),
  ])
  const jaGravados = chavesJaGravadas(matrizVendas)

  // A planilha manda no percentual (config!B1). O .env é só o valor de partida,
  // e a comissão mostrada aqui é prévia: quem calcula de verdade é a fórmula da aba.
  const pct = parsePercentual(config[0]?.[0]) ?? Number(process.env.COMISSAO_PADRAO_PCT || '4')

  // Reaproveita a junção: o mesmo código repetido entre prints vira uma linha só.
  const porCodigo = new Map(lidas.map((l) => [l.codigo, l]))
  const { linhas, conflitos, buracos } = juntarPrints([
    { mes, linhas: lidas, ilegiveis: [] },
  ])

  const conferencia: LinhaConferencia[] = linhas.map((linha) => {
    const origem = porCodigo.get(linha.codigo)
    const casamento = casar(cadastro, { codigo: linha.codigo, nome: linha.nome })
    const alertas = avaliarLinha({
      casamento,
      valorCentavos: linha.centavos,
      confianca: null,
      jaGravados,
      mesReferencia: mes,
      mesNoPrint: origem?.mesNoPrint ?? null,
    })
    const vendedora =
      casamento.tipo === 'codigo' || casamento.tipo === 'nome' || casamento.tipo === 'parecido'
        ? casamento.vendedora
        : null

    return {
      posicao: linha.posicao,
      codigo: linha.codigo,
      nomeNoPrint: linha.nome,
      nomeCadastrado: vendedora?.nome ?? '',
      centavos: linha.centavos,
      comissaoCentavos: calcularComissao(linha.centavos, pct),
      alertas: alertas.map((a) => ({ codigo: a, mensagem: MENSAGENS[a] })),
      aprovar: alertas.length === 0,
      arquivo: origem?.arquivo ?? '',
      linkPrint: origem?.linkPrint ?? '',
      mesNoPrint: origem?.mesNoPrint ?? null,
      lidoPelaIa: {
        codigo: linha.codigo,
        nome: linha.nome,
        centavos: linha.centavos,
        posicao: linha.posicao,
      },
    }
  })

  const aprovaveis = conferencia.filter((l) => l.aprovar)
  return {
    mes,
    linhas: conferencia,
    conflitos: conflitos.map((c) =>
      c.tipo === 'valor'
        ? `${c.codigo} apareceu com valores diferentes: ${c.valores.map((v) => (v / 100).toFixed(2)).join(' e ')}`
        : `A posição ${c.posicao}º apareceu com códigos diferentes: ${c.codigos.join(' e ')}`
    ),
    buracos: buracos.map((b) =>
      b.de === b.ate ? `falta o ${b.de}º` : `faltam do ${b.de}º ao ${b.ate}º`
    ),
    totalCentavos: aprovaveis.reduce((s, l) => s + l.centavos, 0),
    comissaoCentavos: aprovaveis.reduce((s, l) => s + l.comissaoCentavos, 0),
    cadastrosNovos,
    avisoCadastro,
  }
}

/**
 * Grava o que a pessoa aprovou. Linha que falha volta marcada; as outras entram.
 *
 * Quem aprovou vem do cookie assinado, **não** do navegador: é o nome que fica no
 * histórico ao lado de um pagamento.
 */
export async function gravar(mes: string, linhas: LinhaConferencia[]): Promise<ResultadoLinha[]> {
  const quemAprovou = await exigirLogin()

  // Print de outro mês nunca grava, nem se a tela deixar marcar por algum defeito.
  const deOutroMes = linhas.filter((l) => l.aprovar && l.mesNoPrint && l.mesNoPrint !== mes)
  const recusadas: ResultadoLinha[] = deOutroMes.map((l) => ({
    ok: false,
    codigo: l.codigo,
    erro: `O print é de ${mesPorExtenso(l.mesNoPrint!)}, não de ${mesPorExtenso(mes)}. Não gravei.`,
  }))

  const aprovadas: LinhaAprovada[] = linhas
    // R$ 0,00 não gera comissão: nunca vai para a planilha, mesmo aprovado por engano.
    .filter((l) => l.aprovar && l.centavos > 0 && !deOutroMes.includes(l))
    .map((l) => ({
      mes,
      codigo: l.codigo,
      centavos: l.centavos,
      linkPrint: l.linkPrint,
      // O que a IA leu, não o que a pessoa deixou nos campos.
      lidoPelaIa: l.lidoPelaIa,
    }))

  return [...recusadas, ...(await gravarAprovadas(aprovadas, quemAprovou))]
}

export type RespostaSincronizacao =
  | { ok: true; novos: number; resumo: string[] }
  | { ok: false; erro: string }

/** Copia vendedoras novas do formulário (`Página1`) para `dados` manualmente. */
export async function sincronizarCadastrosAction(): Promise<RespostaSincronizacao> {
  await exigirLogin()
  try {
    const { sincronizarCadastro } = await import('@/lib/sincronizacao')
    const novas = await sincronizarCadastro()
    return {
      ok: true,
      novos: novas.length,
      resumo: novas.slice(0, 10).map((n) => `${n.codigo} — ${n.valores[1] || 'sem nome'}`),
    }
  } catch (erro) {
    console.error('[cadastro] sincronização manual falhou:', erro instanceof Error ? erro.message : String(erro))
    return { ok: false, erro: erro instanceof Error ? erro.message : 'Não consegui buscar os cadastros novos agora.' }
  }
}

export type RespostaFechamento =
  | { ok: true; fechamento: import('@/lib/fechamento').FechamentoMes }
  | { ok: false; erro: string }

/** Lê a aba `vendas` e `config!B1:B2` para fechar o mês (total por vendedora + PIX + Francyne). */
export async function carregarFechamentoAction(mes: string): Promise<RespostaFechamento> {
  await exigirLogin()
  const mesLimpo = mes.trim()
  if (!/^\d{4}-\d{2}$/.test(mesLimpo)) {
    return { ok: false, erro: 'Escolha um mês válido no formato AAAA-MM.' }
  }

  try {
    const { lerAba } = await import('@/lib/sheets')
    const { calcularFechamento } = await import('@/lib/fechamento')
    const id = process.env.SHEET_VENDAS_ID
    if (!id) throw new Error('Falta a variável de ambiente SHEET_VENDAS_ID.')
    const abaVendas = process.env.SHEET_VENDAS_ABA || 'vendas'

    const [matrizVendas, config, cadastro] = await Promise.all([
      lerAba(id, abaVendas, 'A1:L6001', 'FORMATTED_VALUE'),
      lerAba(id, 'config', 'B1:B2', 'FORMATTED_VALUE'),
      carregarCadastro().catch(() => null),
    ])

    const pctPadrao = parsePercentual(config[0]?.[0]) ?? Number(process.env.COMISSAO_PADRAO_PCT || '4')
    const pctFrancyne = parsePercentual(config[1]?.[0]) ?? 2

    const pixPorCodigo = new Map<string, { nome: string; pix: string }>()
    if (cadastro) {
      for (const [cod, lista] of cadastro.porCodigo.entries()) {
        const v = lista[0]
        if (v) pixPorCodigo.set(cod, { nome: v.nome, pix: v.pix })
      }
    }

    return {
      ok: true,
      fechamento: calcularFechamento(mesLimpo, matrizVendas, pctFrancyne, pctPadrao, pixPorCodigo),
    }
  } catch (erro) {
    console.error('[fechamento] falhou:', erro instanceof Error ? erro.message : String(erro))
    return { ok: false, erro: erro instanceof Error ? erro.message : 'Não consegui carregar o fechamento agora.' }
  }
}
