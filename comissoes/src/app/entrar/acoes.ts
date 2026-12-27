'use server'

import { redirect } from 'next/navigation'

import { abrirSessao, fecharSessao } from '@/lib/acesso'
import { conferirSenha, lerUsuarios } from '@/lib/sessao'

/**
 * Entrar e sair.
 *
 * Formulário comum, sem estado no cliente: funciona mesmo se o JavaScript falhar, que é o
 * mínimo que se espera da porta de entrada. O erro volta pela URL (`?erro=`), nunca com a
 * senha junto, e é sempre o mesmo texto — dizer se errou o nome ou a senha só ajuda quem
 * está tentando adivinhar.
 */

export type MotivoDoErro = 'falta' | 'credencial' | 'config'

export async function entrar(formulario: FormData): Promise<void> {
  const usuario = String(formulario.get('usuario') ?? '')
  const senha = String(formulario.get('senha') ?? '')

  if (!usuario || !senha) redirect('/entrar?erro=falta')

  let usuarios
  try {
    usuarios = lerUsuarios(process.env.ACESSO_USUARIOS)
  } catch (erro) {
    console.error('[acesso] ACESSO_USUARIOS inválido:', (erro as Error).message)
    redirect('/entrar?erro=config')
  }

  if (usuarios.size === 0) {
    console.error('[acesso] ACESSO_USUARIOS está vazio: ninguém consegue entrar.')
    redirect('/entrar?erro=config')
  }

  const nome = conferirSenha(usuarios, usuario, senha)
  if (!nome) redirect('/entrar?erro=credencial')

  await abrirSessao(nome)
  redirect('/')
}

export async function sair(): Promise<void> {
  await fecharSessao()
  redirect('/entrar')
}
