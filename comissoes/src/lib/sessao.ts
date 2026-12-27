/**
 * Quem pode entrar no site.
 *
 * Login e senha fixos, definidos em `ACESSO_USUARIOS` (`nome:senha` separados por vírgula),
 * e um cookie assinado com `ACESSO_SEGREDO` para não perguntar a senha a cada clique.
 * É simples de propósito (decisão do Arthur em 2026-09-21): são duas pessoas num site
 * interno. O que ele precisa garantir é que **ninguém com o link grave na planilha de
 * pagamento** e que o nome de quem aprovou seja verdadeiro.
 *
 * O cookie guarda só o nome e a validade. Nenhuma senha sai daqui, nem vai para o navegador.
 * Assinatura com HMAC-SHA256 da Web Crypto, que roda no servidor e no middleware.
 */

const codificar = new TextEncoder()

/** Fica aqui, e não em `acesso.ts`, porque o middleware não pode importar `server-only`. */
export const NOME_DO_COOKIE = 'sessao'

/** `"francyne:abc,arthur:xyz"` → mapa nome → senha. Nome não diferencia maiúscula; senha sim. */
export function lerUsuarios(bruto: string | undefined | null): Map<string, string> {
  const usuarios = new Map<string, string>()
  const texto = (bruto ?? '').trim()
  if (!texto) return usuarios

  for (const parte of texto.split(',')) {
    if (!parte.trim()) continue
    const pedacos = parte.split(':')
    if (pedacos.length !== 2) {
      throw new Error(
        'ACESSO_USUARIOS está no formato errado. Use "nome:senha,outro:senha" — ' +
          'sem vírgula nem dois-pontos dentro da senha.'
      )
    }
    const nome = pedacos[0].trim().toLowerCase()
    const senha = pedacos[1].trim()
    if (!nome || !senha) {
      throw new Error('ACESSO_USUARIOS tem uma entrada sem nome ou sem senha.')
    }
    usuarios.set(nome, senha)
  }
  return usuarios
}

/** Devolve o nome guardado quando a senha bate, `null` quando não. */
export function conferirSenha(
  usuarios: Map<string, string>,
  usuario: string,
  senha: string
): string | null {
  const nome = (usuario ?? '').trim().toLowerCase()
  const esperada = usuarios.get(nome)
  if (!esperada) return null
  return iguais(esperada, senha ?? '') ? nome : null
}

/**
 * Compara percorrendo tudo, sempre: não responde mais rápido quando os primeiros
 * caracteres já diferem, que é o que permitiria adivinhar a senha byte a byte.
 */
function iguais(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  let diferenca = x.length ^ y.length
  const tamanho = Math.max(x.length, y.length)
  for (let i = 0; i < tamanho; i++) diferenca |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return diferenca === 0
}

async function chave(segredo: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    codificar.encode(segredo),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
}

async function assinar(corpo: string, segredo: string): Promise<string> {
  const bytes = await crypto.subtle.sign('HMAC', await chave(segredo), codificar.encode(corpo))
  return Buffer.from(bytes).toString('base64url')
}

/** Cookie de sessão: nome + validade, assinados. */
export async function assinarSessao(
  usuario: string,
  segredo: string,
  agora: number,
  duracaoMs: number
): Promise<string> {
  if (!segredo) throw new Error('Falta a variável de ambiente ACESSO_SEGREDO.')
  const corpo = Buffer.from(JSON.stringify({ u: usuario, exp: agora + duracaoMs })).toString(
    'base64url'
  )
  return `${corpo}.${await assinar(corpo, segredo)}`
}

/** Devolve o nome de quem está logado, ou `null` se o cookie for inválido, alterado ou vencido. */
export async function lerSessao(
  token: string | undefined | null,
  segredo: string,
  agora: number
): Promise<string | null> {
  if (!token || !segredo) return null

  const pedacos = token.split('.')
  if (pedacos.length !== 2) return null
  const [corpo, assinatura] = pedacos
  if (!corpo || !assinatura) return null

  const esperada = await assinar(corpo, segredo)
  if (!iguais(esperada, assinatura)) return null

  try {
    const dados = JSON.parse(Buffer.from(corpo, 'base64url').toString('utf8'))
    if (typeof dados?.u !== 'string' || typeof dados?.exp !== 'number') return null
    if (agora >= dados.exp) return null
    return dados.u
  } catch {
    return null
  }
}
