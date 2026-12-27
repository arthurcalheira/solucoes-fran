import 'server-only'

import { JWT } from 'google-auth-library'

import { intervaloParaGrade } from './intervalos'

/**
 * Acesso ao Google Sheets pela API REST, autenticando como service account.
 *
 * As planilhas precisam estar compartilhadas com o e-mail da service account
 * (`GOOGLE_SERVICE_ACCOUNT_EMAIL`) — a de cadastro pode ser só leitura, a de
 * vendas precisa de edição.
 */

const API = 'https://sheets.googleapis.com/v4/spreadsheets'

function exigir(nome: string): string {
  const valor = process.env[nome]
  if (!valor) {
    throw new Error(`Falta a variável de ambiente ${nome}. Veja o .env.example.`)
  }
  return valor
}

let clientePromessa: Promise<JWT> | null = null

function cliente(): Promise<JWT> {
  clientePromessa ??= (async () => {
    const jwt = new JWT({
      email: exigir('GOOGLE_SERVICE_ACCOUNT_EMAIL'),
      // No .env a chave vem em uma linha só, com \n escapado.
      key: exigir('GOOGLE_PRIVATE_KEY').replace(/\\n/g, '\n'),
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    })
    await jwt.authorize()
    return jwt
  })()
  return clientePromessa
}

async function chamar<T>(caminho: string, init?: RequestInit): Promise<T> {
  const jwt = await cliente()
  const { token } = await jwt.getAccessToken()
  const resposta = await fetch(`${API}/${caminho}`, {
    ...init,
    headers: {
      ...init?.headers,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    cache: 'no-store',
  })

  if (!resposta.ok) {
    const corpo = await resposta.text()
    throw new Error(`Google Sheets respondeu ${resposta.status}: ${corpo.slice(0, 400)}`)
  }
  return (await resposta.json()) as T
}

/**
 * Como o Sheets trata o que recebe. `RAW` grava exatamente o que veio; `USER_ENTERED`
 * interpreta como se a pessoa tivesse digitado (data, número, fórmula).
 */
export type ModoDeEntrada = 'RAW' | 'USER_ENTERED'

/** Nome de aba vai entre aspas simples no range, e aspas internas dobram. */
function nomeFaixa(aba: string, intervalo?: string): string {
  const nome = `'${aba.replace(/'/g, "''")}'`
  return intervalo ? `${nome}!${intervalo}` : nome
}

function faixa(aba: string, intervalo?: string): string {
  return encodeURIComponent(nomeFaixa(aba, intervalo))
}

/** Lê uma aba inteira (ou um intervalo) como matriz de strings. */
export async function lerAba(
  planilhaId: string,
  aba: string,
  intervalo?: string,
  /** `FORMATTED_VALUE` = o texto como aparece na tela (datas, CEP e telefone já formatados). */
  render: 'UNFORMATTED_VALUE' | 'FORMATTED_VALUE' = 'UNFORMATTED_VALUE'
): Promise<string[][]> {
  const dados = await chamar<{ values?: string[][] }>(
    `${planilhaId}/values/${faixa(aba, intervalo)}?valueRenderOption=${render}&dateTimeRenderOption=FORMATTED_STRING`
  )
  return dados.values ?? []
}

/**
 * Acrescenta linhas depois da última com dados, gravando **tudo como texto puro**: nada é
 * interpretado (`7E0004` não vira 70000, `+55…` não perde o `+`, `=…` não vira fórmula) e o
 * formato das células não é tocado. Para dados digitados por terceiros, como o formulário.
 */
export async function acrescentarComoTexto(
  planilhaId: string,
  aba: string,
  linhas: readonly string[][]
): Promise<void> {
  if (linhas.length === 0) return
  const sheetId = await idDaAba(planilhaId, aba)
  await chamar(`${planilhaId}:batchUpdate`, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          appendCells: {
            sheetId,
            rows: linhas.map((linha) => ({
              values: linha.map((v) => (v === '' ? {} : { userEnteredValue: { stringValue: v } })),
            })),
            fields: 'userEnteredValue',
          },
        },
      ],
    }),
  })
}

/**
 * Acrescenta linhas no fim da aba. Devolve o intervalo que a API diz ter gravado,
 * para o chamador registrar exatamente o que entrou.
 */
export async function acrescentarLinhas(
  planilhaId: string,
  aba: string,
  linhas: (string | number)[][],
  modo: ModoDeEntrada = 'USER_ENTERED'
): Promise<string> {
  const resposta = await chamar<{ updates?: { updatedRange?: string } }>(
    `${planilhaId}/values/${faixa(aba)}:append?valueInputOption=${modo}&insertDataOption=INSERT_ROWS`,
    { method: 'POST', body: JSON.stringify({ values: linhas }) }
  )
  return resposta.updates?.updatedRange ?? ''
}

/** Escreve em um intervalo específico, sobrescrevendo o que estiver lá. */
export async function escreverIntervalo(
  planilhaId: string,
  aba: string,
  intervalo: string,
  linhas: (string | number)[][]
): Promise<void> {
  await chamar(
    `${planilhaId}/values/${faixa(aba, intervalo)}?valueInputOption=USER_ENTERED`,
    { method: 'PUT', body: JSON.stringify({ values: linhas }) }
  )
}

const idsDasAbas = new Map<string, number>()

async function idDaAba(planilhaId: string, aba: string): Promise<number> {
  const chave = `${planilhaId}|${aba}`
  const guardado = idsDasAbas.get(chave)
  if (guardado !== undefined) return guardado

  const dados = await chamar<{ sheets?: { properties?: { sheetId?: number; title?: string } }[] }>(
    `${planilhaId}?fields=sheets.properties(sheetId,title)`
  )
  const achada = (dados.sheets ?? []).find((s) => s.properties?.title === aba)?.properties?.sheetId
  if (achada === undefined) throw new Error(`A planilha não tem a aba "${aba}".`)
  idsDasAbas.set(chave, achada)
  return achada
}

/**
 * Escreve vários intervalos numa tacada só, **sem tocar no formato das células**.
 *
 * Existe porque a aba `vendas` tem fórmula pré-pronta em C, E, F, G, L e M: gravar
 * uma linha inteira de A a M apagaria essas fórmulas. Escrevendo só os intervalos
 * das colunas manuais, a fórmula fica de pé.
 *
 * Por que `updateCells` e não `values.update`: medido na planilha real, as três formas de
 * gravar por `values` estragam alguma coisa. `USER_ENTERED` interpreta ("2026-08" vira data,
 * um código como `7E0004` vira o número 70000); `RAW` grava certo mas **zera o formato TEXTO**
 * de quem recebe texto; e gravar `""` para limpar também zera o formato. Com `updateCells` e
 * `fields: 'userEnteredValue'` o valor entra tipado (texto é texto, número é número) e o formato
 * da célula fica exatamente como o molde deixou.
 */
export async function escreverIntervalos(
  planilhaId: string,
  aba: string,
  partes: readonly { intervalo: string; linhas: (string | number)[][] }[]
): Promise<void> {
  if (partes.length === 0) return
  const sheetId = await idDaAba(planilhaId, aba)

  const requests = partes.map(({ intervalo, linhas }) => {
    const g = intervaloParaGrade(intervalo)
    const altura = g.linhaFinal - g.linhaInicial
    const largura = g.colunaFinal - g.colunaInicial
    if (linhas.length !== altura || linhas.some((l) => l.length !== largura)) {
      throw new Error(`Os valores não cabem em ${intervalo}: esperava ${altura}x${largura}.`)
    }
    return {
      updateCells: {
        range: {
          sheetId,
          startRowIndex: g.linhaInicial,
          endRowIndex: g.linhaFinal,
          startColumnIndex: g.colunaInicial,
          endColumnIndex: g.colunaFinal,
        },
        rows: linhas.map((linha) => ({
          values: linha.map((v) => ({
            userEnteredValue: typeof v === 'number' ? { numberValue: v } : { stringValue: v },
          })),
        })),
        fields: 'userEnteredValue',
      },
    }
  })

  await chamar(`${planilhaId}:batchUpdate`, { method: 'POST', body: JSON.stringify({ requests }) })
}

/** Cria uma aba, se ela ainda não existir. Devolve `true` quando criou. */
export async function criarAba(planilhaId: string, aba: string): Promise<boolean> {
  if ((await listarAbas(planilhaId)).includes(aba)) return false
  await chamar(`${planilhaId}:batchUpdate`, {
    method: 'POST',
    body: JSON.stringify({ requests: [{ addSheet: { properties: { title: aba } } }] }),
  })
  return true
}

/** Nomes das abas da planilha — útil para conferir configuração antes de gravar. */
export async function listarAbas(planilhaId: string): Promise<string[]> {
  const dados = await chamar<{ sheets?: { properties?: { title?: string } }[] }>(
    `${planilhaId}?fields=sheets.properties.title`
  )
  return (dados.sheets ?? []).map((s) => s.properties?.title ?? '').filter(Boolean)
}
