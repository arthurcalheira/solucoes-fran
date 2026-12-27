import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { NextRequest } from 'next/server'

import { middleware } from './middleware'
import { NOME_DO_COOKIE, assinarSessao } from './lib/sessao'

/**
 * A tranca da porta. Este teste existe porque o site grava na planilha de pagamento:
 * qualquer rota que abra sem cookie válido é uma pessoa estranha gravando comissão.
 */

const SEGREDO = 'segredo-de-teste-para-o-middleware'
const DIA = 24 * 60 * 60 * 1000

const pedido = (caminho: string, cookie?: string) => {
  const req = new NextRequest(new URL(`https://exemplo.com${caminho}`))
  if (cookie !== undefined) req.cookies.set(NOME_DO_COOKIE, cookie)
  return req
}

/** Para onde o middleware mandou, ou `null` quando deixou passar. */
const destino = (resposta: Response) => {
  const location = resposta.headers.get('location')
  return location ? new URL(location).pathname : null
}

describe('middleware', () => {
  let antes: string | undefined

  before(() => {
    antes = process.env.ACESSO_SEGREDO
    process.env.ACESSO_SEGREDO = SEGREDO
  })
  after(() => {
    if (antes === undefined) delete process.env.ACESSO_SEGREDO
    else process.env.ACESSO_SEGREDO = antes
  })

  it('sem cookie, nenhuma tela abre', async () => {
    for (const caminho of ['/', '/qualquer', '/api/o-que-for']) {
      assert.equal(destino(await middleware(pedido(caminho))), '/entrar', `abriu ${caminho}`)
    }
  })

  it('com cookie válido, deixa passar', async () => {
    const token = await assinarSessao('francyne', SEGREDO, Date.now(), DIA)
    assert.equal(destino(await middleware(pedido('/', token))), null)
  })

  it('cookie adulterado ou vencido não abre nada', async () => {
    const vencido = await assinarSessao('francyne', SEGREDO, Date.now() - 2 * DIA, DIA)
    const deOutroSegredo = await assinarSessao('francyne', 'outro-segredo', Date.now(), DIA)

    for (const ruim of ['', 'lixo', 'a.b', vencido, deOutroSegredo]) {
      assert.equal(destino(await middleware(pedido('/', ruim))), '/entrar', `abriu com "${ruim}"`)
    }
  })

  it('a tela de entrar abre sem cookie, senão ninguém consegue entrar', async () => {
    assert.equal(destino(await middleware(pedido('/entrar'))), null)
  })

  it('quem já entrou não fica preso na tela de login', async () => {
    const token = await assinarSessao('francyne', SEGREDO, Date.now(), DIA)
    assert.equal(destino(await middleware(pedido('/entrar', token))), '/')
  })

  it('sem ACESSO_SEGREDO no ambiente, o site fecha em vez de abrir', async () => {
    const token = await assinarSessao('francyne', SEGREDO, Date.now(), DIA)
    delete process.env.ACESSO_SEGREDO
    try {
      assert.equal(destino(await middleware(pedido('/', token))), '/entrar')
    } finally {
      process.env.ACESSO_SEGREDO = SEGREDO
    }
  })

  it('não leva a busca da URL junto para a tela de login', async () => {
    const req = new NextRequest(new URL('https://exemplo.com/?codigo=7H9256'))
    const resposta = await middleware(req)
    assert.equal(resposta.headers.get('location'), 'https://exemplo.com/entrar')
  })
})
