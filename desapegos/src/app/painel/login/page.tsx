'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/Button';
import { signIn } from './actions';

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(signIn, undefined);
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-sm content-center px-4 py-12">
      <h1 className="display text-title">Entrar no painel</h1>
      <form action={formAction} className="mt-8 grid gap-5">
        <div className="grid gap-2">
          <label htmlFor="email" className="text-sm font-semibold">E-mail</label>
          <input id="email" name="email" type="email" autoComplete="username" required className="field" />
        </div>
        <div className="grid gap-2">
          <label htmlFor="password" className="text-sm font-semibold">Senha</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required className="field" />
        </div>
        {state?.error ? <p role="alert" className="text-sm font-semibold text-accent">{state.error}</p> : null}
        <Button type="submit" disabled={pending} fullWidth>
          {pending ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>
    </main>
  );
}
