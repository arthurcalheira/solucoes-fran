import { NextResponse, type NextRequest } from 'next/server'

import { NOME_DO_COOKIE, lerSessao } from '@/lib/sessao'

/**
 * Nenhuma tela do site abre sem login. O site grava na planilha de pagamento, então o
 * padrão é fechado: protege tudo, e só `/entrar` fica de fora.
 *
 * Isto é a primeira tranca, não a única — as Server Actions conferem a sessão de novo antes
 * de gravar (`exigirLogin`), porque middleware protege rota, e quem grava é a ação.
 */
export async function middleware(pedido: NextRequest) {
  const usuario = await lerSessao(
    pedido.cookies.get(NOME_DO_COOKIE)?.value,
    process.env.ACESSO_SEGREDO ?? '',
    Date.now()
  )

  const entrando = pedido.nextUrl.pathname === '/entrar'

  if (!usuario && !entrando) {
    const destino = pedido.nextUrl.clone()
    destino.pathname = '/entrar'
    destino.search = ''
    return NextResponse.redirect(destino)
  }

  if (usuario && entrando) {
    const destino = pedido.nextUrl.clone()
    destino.pathname = '/'
    destino.search = ''
    return NextResponse.redirect(destino)
  }

  return NextResponse.next()
}

export const config = {
  // Tudo, menos os arquivos internos do Next e os estáticos.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|ico|webp)$).*)'],
}
