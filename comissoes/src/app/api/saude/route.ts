import { exigirLogin } from '@/lib/acesso'

/**
 * Os serviços de que o site depende estão respondendo com as chaves configuradas?
 *
 * Só leitura, e sem gastar a cota de leitura de prints: a planilha lê uma célula, o Blob
 * lista um arquivo, o Gemini lista os modelos. Devolve "ok" ou o erro, nunca um valor de
 * chave. Serve para conferir o deploy e, depois, a troca das chaves.
 */

type Resultado = 'ok' | string

/** Erro sem nada que pareça chave ou token. */
function limpo(erro: unknown): string {
  const texto = erro instanceof Error ? erro.message : String(erro)
  return texto.replace(/[A-Za-z0-9_\-]{24,}/g, '<omitido>').slice(0, 200)
}

async function checar(teste: () => Promise<unknown>): Promise<Resultado> {
  try {
    await teste()
    return 'ok'
  } catch (erro) {
    return limpo(erro)
  }
}

export async function GET() {
  try {
    await exigirLogin()
  } catch {
    return Response.json({ erro: 'sem login' }, { status: 401 })
  }

  // Nomes das abas da planilha em uso: mostram qual planilha o site está usando de fato.
  let abas: string[] = []
  const [planilha, blob, ia] = await Promise.all([
    checar(async () => {
      const { lerAba, listarAbas } = await import('@/lib/sheets')
      const id = process.env.SHEET_VENDAS_ID
      if (!id) throw new Error('Falta a variável de ambiente SHEET_VENDAS_ID.')
      await lerAba(id, 'config', 'B1')
      abas = await listarAbas(id)
    }),
    checar(async () => {
      if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error('Falta a variável de ambiente BLOB_READ_WRITE_TOKEN.')
      const { list } = await import('@vercel/blob')
      await list({ limit: 1 })
    }),
    checar(async () => {
      const chave = process.env.GOOGLE_GENERATIVE_AI_API_KEY
      if (!chave) throw new Error('Falta a variável de ambiente GOOGLE_GENERATIVE_AI_API_KEY.')
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', {
        headers: { 'x-goog-api-key': chave },
        cache: 'no-store',
      })
      if (!r.ok) throw new Error(`Gemini respondeu ${r.status}`)
    }),
  ])

  const tudoOk = planilha === 'ok' && blob === 'ok' && ia === 'ok'
  return Response.json({ planilha, blob, ia, abas }, { status: tudoOk ? 200 : 503 })
}
