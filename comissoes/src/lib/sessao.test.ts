import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { assinarSessao, conferirSenha, lerSessao, lerUsuarios } from './sessao'

const SEGREDO = 'um-segredo-de-teste-bem-comprido-123456'
const AGORA = Date.UTC(2026, 8, 21, 12, 0, 0)
const DIA = 24 * 60 * 60 * 1000

describe('lerUsuarios', () => {
  it('lê o formato usuario:senha separado por vírgula', () => {
    const us = lerUsuarios('francyne:abc123,arthur:xyz789')
    assert.deepEqual([...us.keys()], ['francyne', 'arthur'])
    assert.equal(us.get('francyne'), 'abc123')
  })

  it('ignora espaço em volta e a caixa do nome, mas não mexe na senha', () => {
    const us = lerUsuarios(' Francyne : abc 123 , ARTHUR:xyz ')
    assert.equal(us.get('francyne'), 'abc 123')
    assert.ok(us.has('arthur'))
  })

  it('sem a variável configurada, não há ninguém — ninguém entra', () => {
    assert.equal(lerUsuarios(undefined).size, 0)
    assert.equal(lerUsuarios('').size, 0)
    assert.equal(lerUsuarios('   ').size, 0)
  })

  it('recusa entrada malformada em vez de criar usuário sem senha', () => {
    assert.throws(() => lerUsuarios('francyne'), /ACESSO_USUARIOS/)
    assert.throws(() => lerUsuarios('francyne:'), /ACESSO_USUARIOS/)
    assert.throws(() => lerUsuarios(':senha'), /ACESSO_USUARIOS/)
    assert.throws(() => lerUsuarios('a:b:c'), /ACESSO_USUARIOS/)
  })
})

describe('conferirSenha', () => {
  const us = lerUsuarios('francyne:abc123,arthur:xyz789')

  it('deixa entrar com a senha certa e devolve o nome guardado', () => {
    assert.equal(conferirSenha(us, 'francyne', 'abc123'), 'francyne')
    assert.equal(conferirSenha(us, ' FRANCYNE ', 'abc123'), 'francyne')
  })

  it('não deixa entrar com senha errada, nem por prefixo', () => {
    assert.equal(conferirSenha(us, 'francyne', 'abc12'), null)
    assert.equal(conferirSenha(us, 'francyne', 'abc1234'), null)
    assert.equal(conferirSenha(us, 'francyne', 'ABC123'), null)
    assert.equal(conferirSenha(us, 'francyne', ''), null)
  })

  it('usuário que não existe não entra', () => {
    assert.equal(conferirSenha(us, 'quemquer', 'abc123'), null)
    assert.equal(conferirSenha(new Map(), 'francyne', 'abc123'), null)
  })
})

describe('assinarSessao e lerSessao', () => {
  it('quem assinou volta a ser lido', async () => {
    const token = await assinarSessao('francyne', SEGREDO, AGORA, 30 * DIA)
    assert.equal(await lerSessao(token, SEGREDO, AGORA), 'francyne')
  })

  it('o nome não vai em claro no cookie, mas o cookie é só isso: um nome assinado', async () => {
    const token = await assinarSessao('francyne', SEGREDO, AGORA, 30 * DIA)
    assert.ok(!token.includes(' '))
    assert.equal(token.split('.').length, 2)
  })

  it('cookie adulterado não vale', async () => {
    const token = await assinarSessao('francyne', SEGREDO, AGORA, 30 * DIA)
    const [corpo, assinatura] = token.split('.')
    const outro = Buffer.from(JSON.stringify({ u: 'arthur', exp: AGORA + DIA })).toString('base64url')
    assert.equal(await lerSessao(`${outro}.${assinatura}`, SEGREDO, AGORA), null)
    assert.equal(await lerSessao(`${corpo}.${assinatura}x`, SEGREDO, AGORA), null)
  })

  it('cookie vencido não vale', async () => {
    const token = await assinarSessao('francyne', SEGREDO, AGORA, DIA)
    assert.equal(await lerSessao(token, SEGREDO, AGORA + DIA + 1), null)
    assert.equal(await lerSessao(token, SEGREDO, AGORA + DIA - 1), 'francyne')
  })

  it('cookie assinado com outro segredo não vale', async () => {
    const token = await assinarSessao('francyne', SEGREDO, AGORA, DIA)
    assert.equal(await lerSessao(token, SEGREDO + 'x', AGORA), null)
  })

  it('lixo não derruba a leitura, só não entra', async () => {
    for (const lixo of ['', '.', 'abc', 'a.b', 'eyJ1IjoieCJ9', 'a.b.c']) {
      assert.equal(await lerSessao(lixo, SEGREDO, AGORA), null, `falhou em "${lixo}"`)
    }
  })

  it('sem segredo configurado, ninguém entra', async () => {
    const token = await assinarSessao('francyne', SEGREDO, AGORA, DIA)
    assert.equal(await lerSessao(token, '', AGORA), null)
  })
})
