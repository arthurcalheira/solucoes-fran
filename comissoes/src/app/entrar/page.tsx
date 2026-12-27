import type { Metadata } from 'next'

import { IconeAtencao } from '../icones'
import { entrar, type MotivoDoErro } from './acoes'

export const metadata: Metadata = { title: 'Entrar — Comissões das vendedoras' }

const MENSAGENS: Record<MotivoDoErro, string> = {
  falta: 'Preencha o usuário e a senha.',
  credencial: 'Usuário ou senha não conferem.',
  config: 'O acesso ainda não foi configurado. Avise o Arthur.',
}

const campo =
  'mt-1.5 w-full rounded-[--raio] border border-areia-300 bg-papel px-3 py-2 text-areia-900 transition-colors hover:border-areia-500'

export default async function Entrar({ searchParams }: PageProps<'/entrar'>) {
  const { erro } = await searchParams
  const mensagem = MENSAGENS[erro as MotivoDoErro]

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-12">
      <h1 className="text-xl font-semibold tracking-tight text-areia-900">
        Comissões das vendedoras
      </h1>
      <p className="mt-2 text-areia-700">Entre para lançar as comissões do mês.</p>

      <form action={entrar} className="mt-7 space-y-5">
        <label className="block">
          <span className="block text-sm font-medium text-areia-900">Usuário</span>
          <input name="usuario" autoComplete="username" autoFocus required className={campo} />
        </label>

        <label className="block">
          <span className="block text-sm font-medium text-areia-900">Senha</span>
          <input
            name="senha"
            type="password"
            autoComplete="current-password"
            required
            className={campo}
          />
        </label>

        {mensagem && (
          <p
            role="alert"
            className="flex items-start gap-2.5 rounded-[--raio] border border-atencao-borda bg-atencao-fundo px-4 py-3 text-atencao"
          >
            <IconeAtencao className="mt-0.5 size-5 shrink-0" />
            <span>{mensagem}</span>
          </p>
        )}

        <button
          type="submit"
          className="w-full rounded-[--raio] bg-acento px-5 py-2.5 font-medium text-white shadow-[--sombra] transition-colors hover:bg-[--acento-claro]"
        >
          Entrar
        </button>
      </form>
    </main>
  )
}
