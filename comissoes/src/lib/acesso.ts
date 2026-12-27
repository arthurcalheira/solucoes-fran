import 'server-only'

import { cookies } from 'next/headers'

import { NOME_DO_COOKIE, assinarSessao, lerSessao } from './sessao'

/**
 * A sessão do lado do servidor: lê o cookie, abre e fecha.
 *
 * Quem está logado **nunca** vem do navegador: vem daqui. É este nome que vai para a
 * coluna "Quem aprovou" da aba `registros`, e um pagamento assinado com o nome errado
 * seria pior do que não ter nome nenhum.
 */

const DURACAO_MS = 30 * 24 * 60 * 60 * 1000

export class SemLoginError extends Error {
  constructor() {
    super('Sua sessão expirou. Entre de novo para continuar.')
    this.name = 'SemLoginError'
  }
}

function segredo(): string {
  const valor = process.env.ACESSO_SEGREDO
  if (!valor) throw new Error('Falta a variável de ambiente ACESSO_SEGREDO.')
  return valor
}

/** O nome de quem está logado, ou `null`. */
export async function quemEstaLogado(): Promise<string | null> {
  const cookie = (await cookies()).get(NOME_DO_COOKIE)?.value
  return lerSessao(cookie, process.env.ACESSO_SEGREDO ?? '', Date.now())
}

/** Igual ao anterior, mas para quem não pode seguir sem saber: levanta em vez de devolver `null`. */
export async function exigirLogin(): Promise<string> {
  const usuario = await quemEstaLogado()
  if (!usuario) throw new SemLoginError()
  return usuario
}

export async function abrirSessao(usuario: string): Promise<void> {
  const token = await assinarSessao(usuario, segredo(), Date.now(), DURACAO_MS)
  ;(await cookies()).set(NOME_DO_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: DURACAO_MS / 1000,
  })
}

export async function fecharSessao(): Promise<void> {
  ;(await cookies()).delete(NOME_DO_COOKIE)
}
