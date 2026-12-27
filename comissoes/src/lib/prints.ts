import 'server-only'

/**
 * Guarda o print para auditoria.
 *
 * O store do Blob é **privado**: `access: 'private'` é obrigatório, com `'public'`
 * o SDK recusa. O link fica na coluna J de `vendas` e na aba `registros`, para dar
 * para olhar o print de novo quando alguém contestar um pagamento meses depois.
 */

/** Nome estável e legível: `2026-08/2026-09-21T18-27-32-098Z-print.jpeg`. */
export function caminhoDoPrint(mes: string, nomeArquivo: string, quando: Date): string {
  const carimbo = quando.toISOString().replace(/[:.]/g, '-')
  const limpo = nomeArquivo.replace(/[^\w.\- ]+/g, '_').replace(/\s+/g, '_').slice(-60)
  return `${mes}/${carimbo}-${limpo}`
}

export async function guardarPrint(
  mes: string,
  nomeArquivo: string,
  bytes: Uint8Array,
  tipo: string
): Promise<string> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error('Falta a variável de ambiente BLOB_READ_WRITE_TOKEN.')
  }
  const { put } = await import('@vercel/blob')
  // O SDK aceita Buffer/Blob/stream, não Uint8Array cru.
  const corpo = new Blob([bytes as BlobPart], { type: tipo || 'image/jpeg' })
  const { url } = await put(caminhoDoPrint(mes, nomeArquivo, new Date()), corpo, {
    access: 'private',
    contentType: tipo || 'image/jpeg',
    addRandomSuffix: false,
  })
  return url
}
