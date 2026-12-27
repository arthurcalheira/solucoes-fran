'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

import { formatarBRL, parseValorBRL } from '@/lib/comissao'
import { bloqueiaGravacao } from '@/lib/conferencia'
import { lerEmGrupos, type NaoLido } from '@/lib/envio'
import { PRINTS_POR_REQUISICAO } from '@/lib/limites'
import { mesPorExtenso } from '@/lib/mes'
import {
  carregarFechamentoAction,
  gravar,
  lerGrupoDePrints,
  montarConferencia,
  sincronizarCadastrosAction,
  type Conferencia,
  type LinhaConferencia,
  type LinhaLida,
  type RespostaSincronizacao,
} from './acoes'
import { sair } from './entrar/acoes'
import type { FechamentoMes } from '@/lib/fechamento'
import type { ResultadoLinha } from '@/lib/gravacao'
import {
  IconeAtencao,
  IconeConfere,
  IconeEnviar,
  IconeFechar,
  IconeGirando,
  IconeLupa,
} from './icones'

/**
 * A tela inteira, em três passos: mandar os prints, conferir, gravar — mais a visão
 * de fechamento mensal e sincronização manual de cadastros.
 *
 * Tudo num componente só e o estado na memória da página, de propósito: a
 * funcionária não navega, não perde o que já conferiu, e não precisa entender
 * nada além de "manda, confere, grava".
 */

type Modo = 'lancar' | 'fechamento'
type Passo = 'enviar' | 'lendo' | 'parciais' | 'montando' | 'conferir' | 'gravando' | 'pronto'

const PASSOS: { id: Passo[]; rotulo: string }[] = [
  { id: ['enviar', 'lendo', 'parciais'], rotulo: 'Enviar os prints' },
  { id: ['montando', 'conferir', 'gravando'], rotulo: 'Conferir' },
  { id: ['pronto'], rotulo: 'Gravar' },
]

export default function Comissoes({
  quemEstaUsando,
  mesInicial,
}: {
  quemEstaUsando: string
  /** Calculado no servidor, no fuso do Brasil: o mês que acabou. */
  mesInicial: string
}) {
  const [modo, setModo] = useState<Modo>('lancar')
  const [passo, setPasso] = useState<Passo>('enviar')
  const [mes, setMes] = useState(mesInicial)
  const [arquivos, setArquivos] = useState<File[]>([])
  const [progresso, setProgresso] = useState({ feitos: 0, total: 0 })
  const [problemas, setProblemas] = useState<string[]>([])
  const [lidas, setLidas] = useState<LinhaLida[]>([])
  const [naoLidos, setNaoLidos] = useState<NaoLido<File>[]>([])
  const [cotaAcabou, setCotaAcabou] = useState(false)
  const [conferencia, setConferencia] = useState<Conferencia | null>(null)
  const [resultados, setResultados] = useState<ResultadoLinha[]>([])
  const [erroGeral, setErroGeral] = useState('')
  const [ampliado, setAmpliado] = useState<{ url: string; nome: string } | null>(null)
  const [sincronizando, setSincronizando] = useState(false)
  const [syncMsg, setSyncMsg] = useState<RespostaSincronizacao | null>(null)

  // Miniatura do print sem ir ao servidor: o arquivo ainda está aqui no navegador.
  const miniaturas = useMemo(() => {
    const mapa = new Map<string, string>()
    for (const a of arquivos) mapa.set(a.name, URL.createObjectURL(a))
    return mapa
  }, [arquivos])

  useEffect(() => {
    return () => {
      for (const url of miniaturas.values()) URL.revokeObjectURL(url)
    }
  }, [miniaturas])

  /**
   * Lê os prints pedidos e guarda o que voltou. Os que falharem ficam separados para a
   * pessoa tentar de novo, em vez de se perderem no meio dos avisos.
   */
  async function lerArquivos(aLer: File[], jaLidas: LinhaLida[], avisosAnteriores: string[]) {
    setErroGeral('')
    setPasso('lendo')
    setProgresso({ feitos: 0, total: aLer.length })

    // Vários prints por requisição: o teto do nível grátis do Google conta requisições
    // por dia, não imagens (ver `limites.ts`).
    const leitura = await lerEmGrupos(
      aLer,
      mes,
      (grupo) => {
        const dados = new FormData()
        for (const arquivo of grupo) dados.append('arquivo', arquivo)
        return lerGrupoDePrints(mes, dados)
      },
      (feitos) => setProgresso({ feitos, total: aLer.length })
    )

    const todas = [...jaLidas, ...leitura.linhas]
    setLidas(todas)
    setNaoLidos(leitura.naoLidos)
    setCotaAcabou(leitura.cotaAcabou)
    setProblemas([...avisosAnteriores, ...leitura.avisos])

    if (leitura.naoLidos.length > 0) {
      setPasso('parciais')
      return
    }
    await irParaConferencia(todas, 'enviar')
  }

  async function irParaConferencia(todas: LinhaLida[], voltarPara: Passo, mesUsado = mes) {
    if (todas.length === 0) {
      setErroGeral('Nenhum print pôde ser lido. Veja os avisos e tente de novo.')
      setPasso(voltarPara)
      return
    }
    setPasso('montando')
    try {
      setConferencia(await montarConferencia(mesUsado, todas))
      setPasso('conferir')
    } catch (erro) {
      setErroGeral((erro as Error).message)
      setPasso(voltarPara)
    }
  }

  function enviar() {
    setProblemas([])
    setLidas([])
    setNaoLidos([])
    setCotaAcabou(false)
    return lerArquivos(arquivos, [], [])
  }

  /**
   * Troca o mês depois de ler, sem mandar os prints para a IA de novo (a cota é por dia).
   * A conferência é refeita porque a duplicata depende do mês, então correções já feitas
   * na tabela se perdem. O botão só aparece quando nenhuma linha pode ser gravada no mês
   * escolhido, que é quando ainda não faz sentido ter corrigido nada.
   */
  function trocarMes(novo: string) {
    setMes(novo)
    return irParaConferencia(lidas, 'conferir', novo)
  }

  /** Só os que falharam voltam para a IA: os já lidos continuam guardados. */
  function tentarDeNovo() {
    return lerArquivos(naoLidos.map((n) => n.arquivo), lidas, problemas)
  }

  /** Segue com o que foi lido. O que ficou de fora vira aviso, para não sumir da tela. */
  function seguirSemOsQueFaltam() {
    setProblemas((antes) => [...antes, ...naoLidos.map((n) => `${n.arquivo.name}: ${n.erro}`)])
    setNaoLidos([])
    return irParaConferencia(lidas, 'enviar')
  }

  function mudarLinha(indice: number, mudanca: Partial<LinhaConferencia>) {
    setConferencia((atual) => {
      if (!atual) return atual
      const linhas = atual.linhas.map((l, i) => (i === indice ? { ...l, ...mudanca } : l))
      const marcadas = linhas.filter((l) => l.aprovar)
      return {
        ...atual,
        linhas,
        totalCentavos: marcadas.reduce((s, l) => s + l.centavos, 0),
        comissaoCentavos: marcadas.reduce((s, l) => s + l.comissaoCentavos, 0),
      }
    })
  }

  async function confirmarGravacao() {
    if (!conferencia) return
    setPasso('gravando')
    setErroGeral('')
    try {
      setResultados(await gravar(conferencia.mes, conferencia.linhas))
      setPasso('pronto')
    } catch (erro) {
      setErroGeral((erro as Error).message)
      setPasso('conferir')
    }
  }

  async function buscarCadastrosNovos() {
    if (sincronizando) return
    setSincronizando(true)
    setSyncMsg(null)
    try {
      setSyncMsg(await sincronizarCadastrosAction())
    } catch (erro) {
      setSyncMsg({ ok: false, erro: (erro as Error).message })
    } finally {
      setSincronizando(false)
    }
  }

  const marcadas = conferencia?.linhas.filter((l) => l.aprovar) ?? []

  return (
    <div className="min-h-full">
      <header className="border-b border-areia-300 bg-areia-100">
        <div className="mx-auto flex max-w-6xl flex-wrap items-baseline gap-x-4 gap-y-2 px-6 py-5">
          <h1 className="text-xl font-semibold tracking-tight text-areia-900">
            Comissões das vendedoras
          </h1>
          <p className="text-sm text-areia-700">{mesPorExtenso(mes)}</p>
          <nav aria-label="Telas" className="flex items-center gap-1 rounded-[--raio] border border-areia-300 bg-papel p-1 text-sm">
            <button
              type="button"
              onClick={() => setModo('lancar')}
              aria-current={modo === 'lancar' ? 'page' : undefined}
              className={`rounded px-3 py-1 font-medium transition-colors ${
                modo === 'lancar' ? 'bg-acento text-white' : 'text-areia-700 hover:text-areia-900'
              }`}
            >
              Lançar prints
            </button>
            <button
              type="button"
              onClick={() => setModo('fechamento')}
              aria-current={modo === 'fechamento' ? 'page' : undefined}
              className={`rounded px-3 py-1 font-medium transition-colors ${
                modo === 'fechamento' ? 'bg-acento text-white' : 'text-areia-700 hover:text-areia-900'
              }`}
            >
              Fechamento do mês
            </button>
          </nav>
          <form action={sair} className="ml-auto flex items-baseline gap-3 text-sm">
            <span className="text-areia-700">{quemEstaUsando}</span>
            <button
              type="submit"
              className="font-medium text-acento underline underline-offset-4 transition-opacity hover:opacity-70"
            >
              Sair
            </button>
          </form>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        {modo === 'fechamento' ? (
          <TelaFechamento mes={mes} aoMudarMes={setMes} />
        ) : (
          <>
            <Trilha passo={passo} />

            {erroGeral && (
              <p
                role="alert"
                className="mt-6 flex items-start gap-2.5 rounded-[--raio] border border-atencao-borda bg-atencao-fundo px-4 py-3 text-atencao"
              >
                <IconeAtencao className="mt-0.5 size-5 shrink-0" />
                <span>{erroGeral}</span>
              </p>
            )}

            {(passo === 'enviar' || passo === 'lendo') && (
              <PassoEnviar
                mes={mes}
                aoMudarMes={setMes}
                arquivos={arquivos}
                aoEscolher={setArquivos}
                lendo={passo === 'lendo'}
                progresso={progresso}
                aoEnviar={enviar}
                sincronizando={sincronizando}
                syncMsg={syncMsg}
                aoSincronizar={buscarCadastrosNovos}
              />
            )}

            {passo === 'parciais' && (
              <PassoParciais
                naoLidos={naoLidos}
                lidos={arquivos.length - naoLidos.length}
                total={arquivos.length}
                linhasLidas={lidas.length}
                cotaAcabou={cotaAcabou}
                aoTentarDeNovo={tentarDeNovo}
                aoSeguir={seguirSemOsQueFaltam}
              />
            )}

            {passo === 'montando' && (
              <section className="mt-8 max-w-2xl rounded-[--raio] border border-areia-300 bg-papel p-5 shadow-[--sombra]">
                <p className="flex items-center gap-2.5 font-medium text-areia-900">
                  <IconeGirando className="size-5 text-areia-700" />
                  Conferindo com o cadastro das vendedoras…
                </p>
              </section>
            )}

            {conferencia && (passo === 'conferir' || passo === 'gravando') && (
              <PassoConferir
                conferencia={conferencia}
                marcadas={marcadas.length}
                gravando={passo === 'gravando'}
                miniaturas={miniaturas}
                aoMudarLinha={mudarLinha}
                aoAmpliar={setAmpliado}
                aoGravar={confirmarGravacao}
                aoVoltar={() => setPasso('enviar')}
                aoTrocarMes={trocarMes}
              />
            )}

            {passo === 'pronto' && (
              <PassoPronto
                resultados={resultados}
                mes={mes}
                aoRecomecar={() => window.location.reload()}
              />
            )}

            {problemas.length > 0 && passo !== 'pronto' && <Avisos problemas={problemas} />}
          </>
        )}
      </main>

      {ampliado && <PrintAmpliado {...ampliado} aoFechar={() => setAmpliado(null)} />}
    </div>
  )
}

/**
 * O que fazer quando parte dos prints não foi lida. Existe porque o serviço de leitura
 * responde "ocupado" com frequência: sem isto, a pessoa teria que recomeçar o lote
 * inteiro só por causa de um print.
 */
function PassoParciais({
  naoLidos,
  lidos,
  total,
  linhasLidas,
  cotaAcabou,
  aoTentarDeNovo,
  aoSeguir,
}: {
  naoLidos: NaoLido<File>[]
  lidos: number
  total: number
  linhasLidas: number
  cotaAcabou: boolean
  aoTentarDeNovo: () => void
  aoSeguir: () => void
}) {
  return (
    <section className="mt-8 max-w-2xl">
      <div className="rounded-[--raio] border border-atencao-borda bg-atencao-fundo p-5">
        <h2 className="flex items-center gap-2.5 font-semibold text-areia-900">
          <IconeAtencao className="size-5 shrink-0 text-atencao" />
          {naoLidos.length === 1
            ? 'Um print não foi lido'
            : `${naoLidos.length} prints não foram lidos`}
        </h2>

        <p className="numeros mt-2 text-sm text-areia-700">
          {lidos} de {total} foram lidos, com {linhasLidas}{' '}
          {linhasLidas === 1 ? 'linha' : 'linhas'} até agora. Nada foi para a planilha ainda.
        </p>

        {cotaAcabou && (
          <p className="mt-3 text-sm text-areia-900">
            O limite de leituras de hoje acabou. Você pode tentar de novo amanhã: o que já foi lido
            continua aqui enquanto a página estiver aberta.
          </p>
        )}

        <ul className="mt-4 space-y-1.5 text-sm text-areia-900">
          {naoLidos.map((n) => (
            <li key={n.arquivo.name} className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-medium">{n.arquivo.name}</span>
              <span className="text-areia-700">{n.erro}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={aoTentarDeNovo}
          className="rounded-[--raio] bg-acento px-5 py-2.5 font-medium text-white shadow-[--sombra] transition-colors hover:bg-[--acento-claro]"
        >
          Tentar de novo {naoLidos.length === 1 ? 'esse print' : `esses ${naoLidos.length}`}
        </button>
        <button
          type="button"
          onClick={aoSeguir}
          disabled={linhasLidas === 0}
          className="rounded-[--raio] border border-areia-300 bg-papel px-5 py-2.5 font-medium text-areia-900 transition-colors hover:border-areia-500 disabled:cursor-not-allowed disabled:border-areia-200 disabled:text-areia-500"
        >
          Conferir sem eles
        </button>
      </div>
    </section>
  )
}

function Trilha({ passo }: { passo: Passo }) {
  const atual = PASSOS.findIndex((p) => p.id.includes(passo))
  return (
    <ol className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
      {PASSOS.map((p, i) => {
        const feito = i < atual
        const agora = i === atual
        return (
          <li key={p.rotulo} className="flex items-center gap-3">
            {i > 0 && <span aria-hidden className="h-px w-6 bg-areia-300" />}
            <span
              className={`flex items-center gap-2 ${
                agora ? 'font-medium text-areia-900' : feito ? 'text-ok' : 'text-areia-500'
              }`}
              aria-current={agora ? 'step' : undefined}
            >
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-xs ${
                  agora
                    ? 'border-acento bg-acento text-white'
                    : feito
                      ? 'border-ok-borda bg-ok-fundo text-ok'
                      : 'border-areia-300 text-areia-500'
                }`}
              >
                {feito ? <IconeConfere className="size-3.5" /> : i + 1}
              </span>
              {p.rotulo}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function PassoEnviar({
  mes,
  aoMudarMes,
  arquivos,
  aoEscolher,
  lendo,
  progresso,
  aoEnviar,
  sincronizando,
  syncMsg,
  aoSincronizar,
}: {
  mes: string
  aoMudarMes: (m: string) => void
  arquivos: File[]
  aoEscolher: (a: File[]) => void
  lendo: boolean
  progresso: { feitos: number; total: number }
  aoEnviar: () => void
  sincronizando: boolean
  syncMsg: RespostaSincronizacao | null
  aoSincronizar: () => void
}) {
  const [arrastando, setArrastando] = useState(false)
  const entrada = useRef<HTMLInputElement>(null)
  const pct = progresso.total ? (progresso.feitos / progresso.total) * 100 : 0

  return (
    <section className="mt-8 max-w-2xl">
      <p className="text-areia-700">
        Escolha o mês e mande os prints que as vendedoras enviaram. Você confere tudo na tela antes
        de qualquer coisa ir para a planilha.
      </p>

      <div className="mt-7 flex flex-wrap items-end gap-4">
        <label className="block">
          <span className="block text-sm font-medium text-areia-900">Mês de referência</span>
          <input
            type="month"
            value={mes}
            disabled={lendo}
            onChange={(e) => aoMudarMes(e.target.value)}
            className="numeros mt-1.5 rounded-[--raio] border border-areia-300 bg-papel px-3 py-2 text-areia-900 transition-colors hover:border-areia-500 disabled:bg-areia-100 disabled:text-areia-500"
          />
        </label>

        <button
          type="button"
          disabled={lendo || sincronizando}
          onClick={aoSincronizar}
          className="inline-flex items-center gap-2 rounded-[--raio] border border-areia-300 bg-papel px-4 py-2 text-sm font-medium text-areia-900 transition-colors hover:border-areia-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {sincronizando && <IconeGirando className="size-4 text-areia-700" />}
          {sincronizando ? 'Buscando cadastros…' : 'Buscar cadastros novos'}
        </button>
      </div>

      {syncMsg && (
        <div
          role={syncMsg.ok ? 'status' : 'alert'}
          className={`mt-4 rounded-[--raio] border px-4 py-3 text-sm ${
            syncMsg.ok
              ? 'border-ok-borda bg-ok-fundo text-areia-900'
              : 'border-atencao-borda bg-atencao-fundo text-atencao'
          }`}
        >
          {syncMsg.ok ? (
            <>
              <p className="flex items-center gap-2 font-medium text-ok">
                <IconeConfere className="size-4 shrink-0" />
                {syncMsg.novos === 0
                  ? 'Nenhum cadastro novo no formulário.'
                  : syncMsg.novos === 1
                    ? '1 cadastro novo copiado para a planilha.'
                    : `${syncMsg.novos} cadastros novos copiados para a planilha.`}
              </p>
              {syncMsg.resumo.length > 0 && (
                <ul className="mt-1.5 space-y-0.5 text-areia-700">
                  {syncMsg.resumo.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="flex items-center gap-2">
              <IconeAtencao className="size-4 shrink-0" />
              {syncMsg.erro}
            </p>
          )}
        </div>
      )}

      <div className="mt-6">
        <span className="block text-sm font-medium text-areia-900">Prints do painel</span>
        <div
          onDragOver={(e) => {
            e.preventDefault()
            if (!lendo) setArrastando(true)
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={(e) => {
            e.preventDefault()
            setArrastando(false)
            if (lendo) return
            const caiu = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'))
            if (caiu.length) aoEscolher(caiu)
          }}
          className={`mt-1.5 rounded-[--raio] border border-dashed px-6 py-10 text-center transition-colors ${
            arrastando ? 'border-acento bg-areia-200' : 'border-areia-300 bg-papel'
          } ${lendo ? 'opacity-60' : ''}`}
        >
          <IconeEnviar className="mx-auto size-7 text-areia-500" />
          <p className="mt-3 text-areia-900">Arraste os prints para cá</p>
          <p className="mt-1 text-sm text-areia-700">
            ou{' '}
            <button
              type="button"
              disabled={lendo}
              onClick={() => entrada.current?.click()}
              className="font-medium text-acento underline underline-offset-4 transition-opacity hover:opacity-70 disabled:opacity-50"
            >
              escolha os arquivos
            </button>
          </p>
          <input
            ref={entrada}
            type="file"
            accept="image/*"
            multiple
            disabled={lendo}
            onChange={(e) => aoEscolher([...(e.target.files ?? [])])}
            className="sr-only"
          />
        </div>

        {arquivos.length > 0 && (
          <p className="numeros mt-2 text-sm text-areia-700">
            {arquivos.length === 1 ? '1 print escolhido' : `${arquivos.length} prints escolhidos`}
          </p>
        )}
      </div>

      {lendo ? (
        <div className="mt-8 rounded-[--raio] border border-areia-300 bg-papel p-5 shadow-[--sombra]">
          <p className="numeros flex items-center gap-2.5 font-medium text-areia-900">
            <IconeGirando className="size-5 text-areia-700" />
            {progresso.feitos} de {progresso.total} prints lidos
          </p>
          <div
            role="progressbar"
            aria-valuenow={progresso.feitos}
            aria-valuemin={0}
            aria-valuemax={progresso.total}
            className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-areia-200"
          >
            <div
              className="h-full rounded-full bg-acento transition-[width] duration-300 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="mt-3 text-sm text-areia-700">
            Os prints são lidos em grupos de até {PRINTS_POR_REQUISICAO}, e cada grupo leva cerca
            de 1 minuto. Pode deixar a página aberta e esperar.
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={aoEnviar}
          disabled={arquivos.length === 0 || !mes}
          className="mt-8 rounded-[--raio] bg-acento px-5 py-2.5 font-medium text-white shadow-[--sombra] transition-colors hover:bg-[--acento-claro] disabled:cursor-not-allowed disabled:bg-areia-200 disabled:text-areia-700 disabled:shadow-none"
        >
          Ler os prints
        </button>
      )}
    </section>
  )
}

function PassoConferir({
  conferencia,
  marcadas,
  gravando,
  miniaturas,
  aoMudarLinha,
  aoAmpliar,
  aoGravar,
  aoVoltar,
  aoTrocarMes,
}: {
  conferencia: Conferencia
  marcadas: number
  gravando: boolean
  miniaturas: Map<string, string>
  aoMudarLinha: (i: number, m: Partial<LinhaConferencia>) => void
  aoAmpliar: (p: { url: string; nome: string }) => void
  aoGravar: () => void
  aoVoltar: () => void
  aoTrocarMes: (mes: string) => void
}) {
  const precisamOlho = conferencia.linhas.filter((l) => l.alertas.length).length
  // Meses escritos nos prints que não batem com o escolhido.
  const outrosMeses = [
    ...new Set(
      conferencia.linhas
        .map((l) => l.mesNoPrint)
        .filter((m): m is string => !!m && m !== conferencia.mes)
    ),
  ]
  // O caso comum: todos os prints são de um mesmo mês, e o escolhido é outro.
  const mesUnicoDosPrints =
    outrosMeses.length === 1 && conferencia.linhas.every((l) => !l.mesNoPrint || l.mesNoPrint === outrosMeses[0])
      ? outrosMeses[0]
      : null

  return (
    <section className="mt-8">
      <h2 className="text-lg font-medium tracking-tight text-areia-900">
        Confira antes de gravar
      </h2>

      {conferencia.cadastrosNovos > 0 && (
        <p className="numeros mt-3 flex items-start gap-2.5 text-sm text-ok">
          <IconeConfere className="mt-0.5 size-4 shrink-0" />
          {conferencia.cadastrosNovos === 1
            ? '1 vendedora nova do formulário entrou no cadastro agora.'
            : `${conferencia.cadastrosNovos} vendedoras novas do formulário entraram no cadastro agora.`}
        </p>
      )}

      {conferencia.avisoCadastro && (
        <p
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-[--raio] border border-aviso-borda bg-aviso-fundo px-4 py-3 text-sm text-aviso"
        >
          <IconeAtencao className="mt-0.5 size-5 shrink-0" />
          <span>{conferencia.avisoCadastro}</span>
        </p>
      )}

      {outrosMeses.length > 0 && (
        <div
          role="alert"
          className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[--raio] border border-atencao-borda bg-atencao-fundo px-4 py-3 text-atencao"
        >
          <p className="flex flex-1 items-start gap-2.5">
            <IconeAtencao className="mt-0.5 size-5 shrink-0" />
            <span>
              {mesUnicoDosPrints ? (
                <>
                  Os prints são de <strong>{mesPorExtenso(mesUnicoDosPrints)}</strong>, mas você
                  escolheu <strong>{mesPorExtenso(conferencia.mes)}</strong>. Nada pode ser gravado
                  assim.
                </>
              ) : (
                <>
                  Tem prints de {outrosMeses.map(mesPorExtenso).join(' e ')} misturados. Só as linhas
                  de <strong>{mesPorExtenso(conferencia.mes)}</strong> podem ser gravadas; as outras
                  ficam travadas.
                </>
              )}
            </span>
          </p>
          {mesUnicoDosPrints && (
            <button
              type="button"
              disabled={gravando}
              onClick={() => aoTrocarMes(mesUnicoDosPrints)}
              className="rounded-[--raio] bg-acento px-4 py-2 text-sm font-medium text-white shadow-[--sombra] transition-colors hover:bg-[--acento-claro] disabled:cursor-not-allowed disabled:bg-areia-200 disabled:text-areia-700"
            >
              Lançar em {mesPorExtenso(mesUnicoDosPrints)}
            </button>
          )}
        </div>
      )}
      <p className="mt-1 text-sm text-areia-700">
        {precisamOlho === 0
          ? 'Nenhuma linha pediu conferência. Ainda assim, dê uma olhada antes de gravar.'
          : precisamOlho === 1
            ? '1 linha precisa da sua conferência. Ela está marcada e não será gravada sem você aprovar.'
            : `${precisamOlho} linhas precisam da sua conferência. Estão marcadas e não serão gravadas sem você aprovar.`}
      </p>

      {(conferencia.conflitos.length > 0 || conferencia.buracos.length > 0) && (
        <div className="mt-5 space-y-2 rounded-[--raio] border border-aviso-borda bg-aviso-fundo px-4 py-3 text-sm text-aviso">
          {conferencia.buracos.length > 0 && (
            <p className="flex items-start gap-2.5">
              <IconeAtencao className="mt-0.5 size-5 shrink-0" />
              <span>
                <strong className="font-semibold">Faltam posições do ranking:</strong>{' '}
                {conferencia.buracos.join('; ')}. Dá para gravar assim mesmo — o mês fica incompleto.
              </span>
            </p>
          )}
          {conferencia.conflitos.map((c, i) => (
            <p key={i} className="flex items-start gap-2.5">
              <IconeAtencao className="mt-0.5 size-5 shrink-0" />
              <span>
                <strong className="font-semibold">Conflito:</strong> {c}
              </span>
            </p>
          ))}
        </div>
      )}

      <div className="mt-5 overflow-hidden rounded-[--raio] border border-areia-300 bg-papel shadow-[--sombra]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-areia-300 bg-areia-100 text-left text-xs font-medium uppercase tracking-wide text-areia-700">
                <th scope="col" className="py-2.5 pl-4 pr-2">Gravar</th>
                <th scope="col" className="px-2 py-2.5">Print</th>
                <th scope="col" className="px-2 py-2.5">Pos.</th>
                <th scope="col" className="px-2 py-2.5">Código</th>
                <th scope="col" className="px-2 py-2.5">Vendedora</th>
                <th scope="col" className="px-2 py-2.5 text-right">Vendas</th>
                <th scope="col" className="py-2.5 pl-2 pr-4 text-right">Comissão</th>
              </tr>
            </thead>
            <tbody>
              {conferencia.linhas.map((linha, i) => {
                const atencao = linha.alertas.length > 0
                const mini = miniaturas.get(linha.arquivo)
                return (
                  <tr
                    key={`${linha.codigo}-${linha.posicao}`}
                    className={`border-b border-areia-200 last:border-0 transition-colors ${
                      atencao ? 'bg-atencao-fundo' : 'hover:bg-areia-50'
                    }`}
                  >
                    <td className="py-3 pl-4 pr-2 align-top">
                      <input
                        type="checkbox"
                        checked={linha.aprovar}
                        disabled={gravando || bloqueiaGravacao(linha.alertas.map((a) => a.codigo))}
                        aria-label={`Gravar a linha de ${linha.nomeCadastrado || linha.codigo}`}
                        onChange={(e) => aoMudarLinha(i, { aprovar: e.target.checked })}
                        className="size-4 accent-[--acento]"
                      />
                    </td>
                    <td className="px-2 py-3 align-top">
                      {mini ? (
                        <button
                          type="button"
                          onClick={() => aoAmpliar({ url: mini, nome: linha.arquivo })}
                          title={`Ver o print ${linha.arquivo}`}
                          className="group relative block h-12 w-9 overflow-hidden rounded border border-areia-300 transition-colors hover:border-acento"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={mini}
                            alt=""
                            className="h-full w-full object-cover object-top"
                          />
                          <span className="absolute inset-0 flex items-center justify-center bg-areia-900/0 text-white opacity-0 transition-opacity group-hover:bg-areia-900/45 group-hover:opacity-100">
                            <IconeLupa className="size-4" />
                          </span>
                        </button>
                      ) : (
                        <span className="text-xs text-areia-500">—</span>
                      )}
                    </td>
                    <td className="numeros px-2 py-3 align-top text-areia-500">{linha.posicao}º</td>
                    <td className="px-2 py-3 align-top">
                      <input
                        value={linha.codigo}
                        disabled={gravando}
                        aria-label="Código da vendedora"
                        onChange={(e) => aoMudarLinha(i, { codigo: e.target.value.toUpperCase() })}
                        className="numeros w-24 rounded border border-areia-300 bg-papel px-2 py-1 font-mono text-areia-900 transition-colors hover:border-areia-500 disabled:bg-areia-100"
                      />
                    </td>
                    <td className="max-w-xs px-2 py-3 align-top">
                      {linha.nomeCadastrado ? (
                        <span className="text-areia-900">{linha.nomeCadastrado}</span>
                      ) : (
                        <span className="text-atencao">
                          não está no cadastro
                          {linha.nomeNoPrint && (
                            <span className="text-areia-700"> · no print: {linha.nomeNoPrint}</span>
                          )}
                        </span>
                      )}
                      {linha.alertas.map((a) => (
                        <span
                          key={a.codigo}
                          className="mt-1.5 flex items-start gap-1.5 text-xs text-atencao"
                        >
                          <IconeAtencao className="mt-px size-3.5 shrink-0" />
                          {a.mensagem}
                        </span>
                      ))}
                    </td>
                    <td className="px-2 py-3 align-top text-right">
                      <input
                        defaultValue={formatarBRL(linha.centavos)}
                        disabled={gravando}
                        inputMode="decimal"
                        aria-label="Valor vendido"
                        onBlur={(e) => {
                          const centavos = parseValorBRL(e.target.value)
                          if (centavos === null) e.target.value = formatarBRL(linha.centavos)
                          else {
                            e.target.value = formatarBRL(centavos)
                            aoMudarLinha(i, { centavos })
                          }
                        }}
                        className="numeros w-32 rounded border border-areia-300 bg-papel px-2 py-1 text-right text-areia-900 transition-colors hover:border-areia-500 disabled:bg-areia-100"
                      />
                    </td>
                    <td className="numeros py-3 pl-2 pr-4 align-top text-right text-areia-700">
                      {formatarBRL(linha.comissaoCentavos)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4 rounded-[--raio] border border-areia-300 bg-areia-100 px-5 py-4">
        <dl className="numeros flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div>
            <dt className="text-areia-700">Linhas marcadas</dt>
            <dd className="text-base font-medium text-areia-900">
              {marcadas} de {conferencia.linhas.length}
            </dd>
          </div>
          <div>
            <dt className="text-areia-700">Vendas</dt>
            <dd className="text-base font-medium text-areia-900">
              {formatarBRL(conferencia.totalCentavos)}
            </dd>
          </div>
          <div>
            <dt className="text-areia-700">Comissão</dt>
            <dd className="text-base font-medium text-areia-900">
              {formatarBRL(conferencia.comissaoCentavos)}
            </dd>
          </div>
        </dl>

        <div className="ml-auto flex flex-wrap gap-3">
          <button
            type="button"
            onClick={aoVoltar}
            disabled={gravando}
            className="rounded-[--raio] border border-areia-300 bg-papel px-4 py-2.5 font-medium text-areia-900 transition-colors hover:border-areia-500 disabled:opacity-50"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={aoGravar}
            disabled={gravando || marcadas === 0}
            className="flex items-center gap-2 rounded-[--raio] bg-acento px-5 py-2.5 font-medium text-white shadow-[--sombra] transition-colors hover:bg-[--acento-claro] disabled:cursor-not-allowed disabled:bg-areia-200 disabled:text-areia-700 disabled:shadow-none"
          >
            {gravando && <IconeGirando className="size-4" />}
            {gravando
              ? 'Gravando…'
              : marcadas === 0
                ? 'Marque ao menos uma linha'
                : `Gravar ${marcadas === 1 ? '1 linha' : `${marcadas} linhas`} na planilha`}
          </button>
        </div>
      </div>

      <p className="mt-2.5 text-xs text-areia-500">
        A comissão acima é prévia. Quem calcula o valor final é a própria planilha.
      </p>
    </section>
  )
}

function PassoPronto({
  resultados,
  mes,
  aoRecomecar,
}: {
  resultados: ResultadoLinha[]
  mes: string
  aoRecomecar: () => void
}) {
  const gravadas = resultados.filter((r) => r.ok)
  const falhas = resultados.filter((r) => !r.ok)
  // Entrou em `vendas` (o que vira pagamento), mas o histórico não gravou: não pode passar em silêncio.
  const avisos = [...new Set(gravadas.flatMap((r) => (r.ok && r.aviso ? [r.aviso] : [])))]

  return (
    <section className="mt-8 max-w-2xl">
      <div className="flex items-start gap-3 rounded-[--raio] border border-ok-borda bg-ok-fundo px-5 py-4">
        <IconeConfere className="mt-0.5 size-5 shrink-0 text-ok" />
        <div>
          <p className="font-medium text-areia-900">
            {gravadas.length === 1
              ? '1 linha gravada na planilha'
              : `${gravadas.length} linhas gravadas na planilha`}
          </p>
          <p className="mt-0.5 text-sm text-areia-700">
            Referente a {mesPorExtenso(mes)}. A comissão já está calculada lá.
          </p>
        </div>
      </div>

      {avisos.length > 0 && (
        <div className="mt-4 rounded-[--raio] border border-aviso-borda bg-aviso-fundo px-5 py-4 text-sm text-aviso">
          <p className="flex items-center gap-2.5 font-medium">
            <IconeAtencao className="size-5 shrink-0" />
            Entrou na planilha, mas ficou uma pendência
          </p>
          <ul className="mt-2 space-y-1 text-areia-900">
            {avisos.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      )}

      {falhas.length > 0 && (
        <div className="mt-4 rounded-[--raio] border border-atencao-borda bg-atencao-fundo px-5 py-4">
          <p className="flex items-center gap-2.5 font-medium text-atencao">
            <IconeAtencao className="size-5 shrink-0" />
            {falhas.length === 1 ? '1 linha não entrou' : `${falhas.length} linhas não entraram`}
          </p>
          <ul className="mt-2.5 space-y-1.5 text-sm text-areia-900">
            {falhas.map((f, i) => (
              <li key={i}>
                <span className="numeros font-mono">{f.codigo}</span> — {'erro' in f ? f.erro : ''}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-areia-700">
            As outras já entraram. Refaça só estas, para não gravar nada duas vezes.
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={aoRecomecar}
        className="mt-6 rounded-[--raio] bg-acento px-5 py-2.5 font-medium text-white shadow-[--sombra] transition-colors hover:bg-[--acento-claro]"
      >
        Lançar outro mês
      </button>
    </section>
  )
}

function Avisos({ problemas }: { problemas: string[] }) {
  return (
    <section className="mt-8 rounded-[--raio] border border-aviso-borda bg-aviso-fundo px-5 py-4">
      <h2 className="flex items-center gap-2.5 font-medium text-aviso">
        <IconeAtencao className="size-5 shrink-0" />
        {problemas.length === 1 ? '1 aviso' : `${problemas.length} avisos`}
      </h2>
      <ul className="mt-2.5 space-y-1.5 text-sm text-areia-900">
        {problemas.map((p, i) => (
          <li key={i}>{p}</li>
        ))}
      </ul>
    </section>
  )
}

function PrintAmpliado({
  url,
  nome,
  aoFechar,
}: {
  url: string
  nome: string
  aoFechar: () => void
}) {
  const dialogo = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialogo.current?.showModal()
  }, [])

  return (
    <dialog
      ref={dialogo}
      onClose={aoFechar}
      onClick={(e) => {
        if (e.target === dialogo.current) dialogo.current?.close()
      }}
      className="m-auto max-h-[92vh] w-[min(30rem,92vw)] rounded-[--raio] border border-areia-300 bg-papel p-0 text-areia-900 backdrop:bg-areia-900/55"
    >
      <div className="flex items-center justify-between gap-4 border-b border-areia-300 px-4 py-3">
        <p className="truncate text-sm text-areia-700">{nome}</p>
        <button
          type="button"
          onClick={() => dialogo.current?.close()}
          aria-label="Fechar"
          className="rounded p-1 text-areia-700 transition-colors hover:bg-areia-200 hover:text-areia-900"
        >
          <IconeFechar className="size-5" />
        </button>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={`Print ${nome}`} className="max-h-[80vh] w-full object-contain" />
    </dialog>
  )
}

function TelaFechamento({
  mes,
  aoMudarMes,
}: {
  mes: string
  aoMudarMes: (m: string) => void
}) {
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [fechamento, setFechamento] = useState<FechamentoMes | null>(null)
  const [copiado, setCopiado] = useState<string | null>(null)

  async function carregar(mesAlvo = mes) {
    setCarregando(true)
    setErro('')
    try {
      const r = await carregarFechamentoAction(mesAlvo)
      if (!r.ok) setErro(r.erro)
      else setFechamento(r.fechamento)
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    let ativo = true
    ;(async () => {
      try {
        const r = await carregarFechamentoAction(mes)
        if (!ativo) return
        if (!r.ok) setErro(r.erro)
        else setFechamento(r.fechamento)
      } catch (e) {
        if (ativo) setErro((e as Error).message)
      } finally {
        if (ativo) setCarregando(false)
      }
    })()
    return () => {
      ativo = false
    }
    // Executa apenas na abertura da aba usando o mês selecionado no momento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function copiarTexto(chave: string, texto: string) {
    navigator.clipboard?.writeText(texto).then(() => {
      setCopiado(chave)
      window.setTimeout(() => setCopiado((atual) => (atual === chave ? null : atual)), 1800)
    })
  }

  function copiarResumo() {
    if (!fechamento) return
    const linhas = [
      `Fechamento ${mesPorExtenso(fechamento.mes)}`,
      `Total vendido: ${formatarBRL(fechamento.totalVendasCentavos)}`,
      `Francyne (${fechamento.francynePct}% sobre vendas): ${formatarBRL(fechamento.francyneCentavos)}`,
      `Vendedoras (${fechamento.itens.length}): ${formatarBRL(fechamento.totalVendedorasCentavos)}`,
      `Total geral: ${formatarBRL(fechamento.totalGeralCentavos)}`,
      '',
      ...fechamento.itens.map(
        (i) => `${i.codigo}\t${i.nome || 'Sem cadastro'}\t${formatarBRL(i.comissaoCentavos)}\tPIX: ${i.pix || '—'}`
      ),
    ]
    copiarTexto('resumo', linhas.join('\n'))
  }

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-lg font-medium tracking-tight text-areia-900">Fechamento do mês</h2>
        <p className="mt-1 text-sm text-areia-700">
          Consolida o que já está gravado na aba vendas, soma cada vendedora com a chave PIX e
          calcula a comissão da Francyne sobre o total vendido no mês.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <label className="block">
          <span className="block text-sm font-medium text-areia-900">Mês de referência</span>
          <input
            type="month"
            value={mes}
            disabled={carregando}
            onChange={(e) => {
              const novo = e.target.value
              aoMudarMes(novo)
              if (/^\d{4}-\d{2}$/.test(novo)) void carregar(novo)
            }}
            className="numeros mt-1.5 rounded-[--raio] border border-areia-300 bg-papel px-3 py-2 text-areia-900 transition-colors hover:border-areia-500 disabled:bg-areia-100"
          />
        </label>

        <button
          type="button"
          disabled={carregando}
          onClick={() => void carregar(mes)}
          className="inline-flex items-center gap-2 rounded-[--raio] bg-acento px-5 py-2.5 text-sm font-medium text-white shadow-[--sombra] transition-colors hover:bg-[--acento-claro] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {carregando && <IconeGirando className="size-4" />}
          {carregando ? 'Calculando…' : 'Atualizar fechamento'}
        </button>

        {fechamento && fechamento.itens.length > 0 && (
          <button
            type="button"
            onClick={copiarResumo}
            className="ml-auto rounded-[--raio] border border-areia-300 bg-papel px-4 py-2 text-sm font-medium text-areia-900 transition-colors hover:border-areia-500"
          >
            {copiado === 'resumo' ? '✓ Resumo copiado!' : 'Copiar lista para pagamento'}
          </button>
        )}
      </div>

      {erro && (
        <p
          role="alert"
          className="flex items-start gap-2.5 rounded-[--raio] border border-atencao-borda bg-atencao-fundo px-4 py-3 text-sm text-atencao"
        >
          <IconeAtencao className="mt-0.5 size-5 shrink-0" />
          <span>{erro}</span>
        </p>
      )}

      {fechamento && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[--raio] border border-areia-300 bg-papel p-4 shadow-[--sombra]">
              <p className="text-xs font-medium uppercase tracking-wide text-areia-700">Total vendido</p>
              <p className="numeros mt-1 text-xl font-semibold text-areia-900">
                {formatarBRL(fechamento.totalVendasCentavos)}
              </p>
              <p className="mt-0.5 text-xs text-areia-700">{fechamento.itens.length} vendedoras no mês</p>
            </div>

            <div className="rounded-[--raio] border border-areia-300 bg-papel p-4 shadow-[--sombra]">
              <p className="text-xs font-medium uppercase tracking-wide text-areia-700">Vendedoras</p>
              <p className="numeros mt-1 text-xl font-semibold text-areia-900">
                {formatarBRL(fechamento.totalVendedorasCentavos)}
              </p>
              <p className="mt-0.5 text-xs text-areia-700">Soma das comissões individuais</p>
            </div>

            <div className="rounded-[--raio] border border-acento bg-areia-100 p-4 shadow-[--sombra]">
              <p className="text-xs font-medium uppercase tracking-wide text-acento">
                Francyne ({fechamento.francynePct}%)
              </p>
              <p className="numeros mt-1 text-xl font-semibold text-areia-900">
                {formatarBRL(fechamento.francyneCentavos)}
              </p>
              <p className="mt-0.5 text-xs text-areia-700">Sobre o total vendido no mês</p>
            </div>

            <div className="rounded-[--raio] border border-areia-300 bg-papel p-4 shadow-[--sombra]">
              <p className="text-xs font-medium uppercase tracking-wide text-areia-700">Total a pagar</p>
              <p className="numeros mt-1 text-xl font-semibold text-areia-900">
                {formatarBRL(fechamento.totalGeralCentavos)}
              </p>
              <p className="mt-0.5 text-xs text-areia-700">Vendedoras + Francyne</p>
            </div>
          </div>

          {(fechamento.semCadastroCount > 0 || fechamento.duplicadasCount > 0) && (
            <div className="space-y-1.5 rounded-[--raio] border border-aviso-borda bg-aviso-fundo px-4 py-3 text-sm text-aviso">
              {fechamento.semCadastroCount > 0 && (
                <p>
                  {fechamento.semCadastroCount} vendedora(s) sem PIX ou sem percentual definido no
                  cadastro.
                </p>
              )}
              {fechamento.duplicadasCount > 0 && (
                <p>
                  {fechamento.duplicadasCount} código(s) apareceram em mais de uma linha no mês
                  (somados abaixo — confira na planilha).
                </p>
              )}
            </div>
          )}

          {fechamento.itens.length === 0 ? (
            <p className="rounded-[--raio] border border-areia-300 bg-papel px-5 py-6 text-sm text-areia-700">
              Nenhuma venda gravada para {mesPorExtenso(fechamento.mes)}.
            </p>
          ) : (
            <div className="overflow-hidden rounded-[--raio] border border-areia-300 bg-papel shadow-[--sombra]">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-areia-300 bg-areia-100 text-left text-xs font-medium uppercase tracking-wide text-areia-700">
                      <th scope="col" className="py-2.5 pl-4 pr-2">Código</th>
                      <th scope="col" className="px-2 py-2.5">Vendedora</th>
                      <th scope="col" className="px-2 py-2.5">Chave PIX</th>
                      <th scope="col" className="px-2 py-2.5 text-right">Vendas</th>
                      <th scope="col" className="px-2 py-2.5 text-right">%</th>
                      <th scope="col" className="py-2.5 pl-2 pr-4 text-right">Comissão</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-areia-300 bg-areia-100/70 font-medium">
                      <td className="py-3 pl-4 pr-2 font-mono text-xs text-acento">FRANCYNE</td>
                      <td className="px-2 py-3 text-areia-900">Francyne (fechamento)</td>
                      <td className="px-2 py-3 text-areia-700">—</td>
                      <td className="numeros px-2 py-3 text-right text-areia-700">
                        {formatarBRL(fechamento.totalVendasCentavos)}
                      </td>
                      <td className="numeros px-2 py-3 text-right text-areia-700">
                        {fechamento.francynePct}%
                      </td>
                      <td className="numeros py-3 pl-2 pr-4 text-right text-areia-900">
                        {formatarBRL(fechamento.francyneCentavos)}
                      </td>
                    </tr>
                    {fechamento.itens.map((item) => (
                      <tr
                        key={item.codigo}
                        className={`border-b border-areia-200 last:border-0 ${
                          item.duplicada || item.semComissaoDefinida ? 'bg-atencao-fundo/60' : 'hover:bg-areia-50'
                        }`}
                      >
                        <td className="numeros py-3 pl-4 pr-2 font-mono text-xs text-areia-900">
                          {item.codigo}
                        </td>
                        <td className="px-2 py-3 text-areia-900">
                          {item.nome || <span className="text-atencao">Sem cadastro</span>}
                          {item.duplicada && (
                            <span className="ml-2 rounded bg-aviso-fundo px-1.5 py-0.5 text-xs text-aviso">
                              {item.linhas} linhas
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-3">
                          {item.pix ? (
                            <div className="flex items-center gap-2">
                              <span className="numeros font-mono text-xs text-areia-800">{item.pix}</span>
                              <button
                                type="button"
                                onClick={() => copiarTexto(item.codigo, item.pix)}
                                className="rounded border border-areia-300 px-2 py-0.5 text-xs font-medium text-areia-700 transition-colors hover:border-areia-500 hover:text-areia-900"
                              >
                                {copiado === item.codigo ? 'Copiado!' : 'Copiar'}
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-atencao">Sem PIX</span>
                          )}
                        </td>
                        <td className="numeros px-2 py-3 text-right text-areia-700">
                          {formatarBRL(item.vendasCentavos)}
                        </td>
                        <td className="numeros px-2 py-3 text-right text-areia-700">
                          {item.percentual != null ? `${item.percentual}%` : '—'}
                        </td>
                        <td className="numeros py-3 pl-2 pr-4 text-right font-medium text-areia-900">
                          {formatarBRL(item.comissaoCentavos)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  )
}

