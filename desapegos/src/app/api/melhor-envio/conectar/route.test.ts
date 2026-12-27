import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const h = vi.hoisted(() => ({
  admin: true,
  jar: new Map<string, { value: string; options?: Record<string, unknown> }>(),
}));

class Redirect extends Error {
  constructor(public url: string) {
    super(`redirect:${url}`);
  }
}

vi.mock('@/lib/auth/admin', () => ({
  requireAdmin: vi.fn(async () => {
    if (!h.admin) throw new Redirect('/painel/login');
    return { email: 'fran@example.com' };
  }),
}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    set: (name: string, value: string, options?: Record<string, unknown>) => void h.jar.set(name, { value, options }),
    get: (name: string) => (h.jar.has(name) ? { name, value: h.jar.get(name)!.value } : undefined),
    delete: (arg: string | { name: string }) => void h.jar.delete(typeof arg === 'string' ? arg : arg.name),
  }),
}));

import { GET } from './route';

const request = () => new NextRequest('http://localhost:3000/api/melhor-envio/conectar');

beforeEach(() => {
  h.admin = true;
  h.jar.clear();
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://desapegos.example.com/');
  vi.stubEnv('ME_ENV', 'sandbox');
  vi.stubEnv('ME_CLIENT_ID', '1234');
  vi.stubEnv('ME_CLIENT_SECRET', 'segredo-do-app');
  vi.stubEnv('ME_CONTACT_EMAIL', 'fran@example.com');
});
afterEach(() => vi.unstubAllEnvs());

describe('GET /api/melhor-envio/conectar', () => {
  it('sem sessão de admin não gera state nem manda para o Melhor Envio', async () => {
    h.admin = false;
    await expect(GET(request())).rejects.toThrow('redirect:/painel/login');
    expect(h.jar.size).toBe(0);
  });

  it('guarda o state num cookie fechado e redireciona para a autorização, com o mesmo state', async () => {
    const res = await GET(request());
    expect(res.status).toBe(307);
    const to = new URL(res.headers.get('location')!);
    expect(to.origin + to.pathname).toBe('https://sandbox.melhorenvio.com.br/oauth/authorize');
    expect(to.searchParams.get('client_id')).toBe('1234');
    expect(to.searchParams.get('redirect_uri')).toBe('https://desapegos.example.com/api/melhor-envio/callback');
    expect(to.searchParams.get('response_type')).toBe('code');

    const state = to.searchParams.get('state')!;
    expect(state).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const cookie = h.jar.get('me_oauth_state')!;
    expect(cookie.value).toBe(state);
    expect(cookie.options).toEqual({ httpOnly: true, secure: false, sameSite: 'lax', maxAge: 600, path: '/api/melhor-envio' });
    expect(res.headers.get('location')).not.toContain('segredo-do-app');
  });

  it('cookie só viaja por HTTPS em produção', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    await GET(request());
    expect(h.jar.get('me_oauth_state')!.options).toMatchObject({ secure: true });
  });

  it('cada clique gera um state novo', async () => {
    await GET(request());
    const first = h.jar.get('me_oauth_state')!.value;
    await GET(request());
    expect(h.jar.get('me_oauth_state')!.value).not.toBe(first);
  });

  it('sem as chaves do aplicativo volta para as configurações com o motivo, sem cookie e sem erro 500', async () => {
    vi.stubEnv('ME_CLIENT_ID', '');
    const res = await GET(request());
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location')!).pathname + new URL(res.headers.get('location')!).search).toBe(
      '/painel/configuracoes?me=erro&motivo=config',
    );
    expect(h.jar.size).toBe(0);
  });
});
