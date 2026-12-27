import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb, type TestDb } from '../../../../../tests/helpers/db';
import { getSettings } from '@/lib/db/settings-sql';
import { CATEGORIES } from '@/lib/catalog';

const h = vi.hoisted(() => ({
  sql: null as unknown,
  admin: true,
  failDb: false,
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
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/db/client', async (original) => ({
  ...(await original<typeof import('@/lib/db/client')>()),
  db: () => {
    if (h.failDb) throw new Error('banco fora do ar');
    return h.sql;
  },
}));

import { saveDefaultsAction, saveOriginAction } from './actions';

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
  h.sql = t.sql;
});
afterAll(async () => { await t.close(); });
beforeEach(async () => {
  await t.reset();
  h.admin = true;
  h.failDb = false;
});

function fd(values: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.append(k, v);
  return f;
}

const origin = {
  name: 'Fran Calheira', cpf: '529.982.247-25', phone: '(11) 99999-9999', email: 'fran@example.com',
  cep: '01001-000', street: 'Praça da Sé', number: '1', complement: '', district: 'Sé', city: 'São Paulo', state: 'sp',
};

function defaultsForm(patch: Record<string, string> = {}) {
  const v: Record<string, string> = {};
  for (const c of Object.keys(CATEGORIES)) {
    v[`${c}.weightG`] = '350';
    v[`${c}.lengthCm`] = '30';
    v[`${c}.widthCm`] = '20';
    v[`${c}.heightCm`] = '10';
  }
  return fd({ ...v, ...patch });
}

describe('saveOriginAction', () => {
  it('sem sessão de admin não grava nada', async () => {
    h.admin = false;
    await expect(saveOriginAction({}, fd(origin))).rejects.toThrow('redirect:/painel/login');
    expect((await getSettings(t.sql)).origin).toBeNull();
  });

  it('grava o endereço normalizado (CPF, telefone e CEP só com números, UF maiúscula)', async () => {
    expect(await saveOriginAction({}, fd(origin))).toEqual({ saved: true });
    expect((await getSettings(t.sql)).origin).toEqual({
      name: 'Fran Calheira', cpf: '52998224725', phone: '11999999999', email: 'fran@example.com',
      address: { cep: '01001000', street: 'Praça da Sé', number: '1', complement: '', district: 'Sé', city: 'São Paulo', state: 'SP' },
    });
  });

  it('dado inválido volta com um aviso por campo e não grava', async () => {
    const result = await saveOriginAction({}, fd({ ...origin, cpf: '123.456.789-00', cep: '0100' }));
    expect(result).toMatchObject({ fieldErrors: { cpf: 'CPF inválido. Confira os números.', cep: 'CEP inválido. São 8 números.' }, message: 'Confira os 2 campos destacados.' });
    expect('saved' in result).toBe(false);
    expect((await getSettings(t.sql)).origin).toBeNull();
    expect(await saveOriginAction({}, fd({ ...origin, cpf: '1' }))).toMatchObject({ message: 'Confira o campo destacado.' });
  });

  it('um envio errado não apaga o endereço que já estava salvo', async () => {
    await saveOriginAction({}, fd(origin));
    await saveOriginAction({}, fd({ ...origin, street: '', state: 'ZZ' }));
    expect((await getSettings(t.sql)).origin?.address.street).toBe('Praça da Sé');
  });

  it('formulário vazio ou com lixo não lança: vira aviso nos campos', async () => {
    expect(await saveOriginAction({}, new FormData())).toMatchObject({ fieldErrors: expect.any(Object) });
    const evil = fd({ ...origin, name: "x'; drop table settings; --", email: 'a@b.co' });
    await saveOriginAction({}, evil);
    expect((await getSettings(t.sql)).categoryDefaults).toBeTruthy(); // a tabela continua lá
  });

  it('banco fora do ar: mensagem em português, sem detalhe técnico', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    h.failDb = true;
    const result = await saveOriginAction({}, fd(origin));
    expect(result).toEqual({ message: 'Não conseguimos salvar agora. Confira a internet e tente de novo.' });
    vi.restoreAllMocks();
  });
});

describe('saveDefaultsAction', () => {
  it('sem sessão de admin não grava nada', async () => {
    const before = (await getSettings(t.sql)).categoryDefaults;
    h.admin = false;
    await expect(saveDefaultsAction({}, defaultsForm())).rejects.toThrow('redirect:/painel/login');
    expect((await getSettings(t.sql)).categoryDefaults).toEqual(before);
  });

  it('grava os pesos e as caixas das 9 categorias', async () => {
    expect(await saveDefaultsAction({}, defaultsForm({ 'casacos.weightG': '900', 'casacos.heightCm': '15' }))).toEqual({ saved: true });
    const saved = (await getSettings(t.sql)).categoryDefaults;
    expect(Object.keys(saved)).toHaveLength(9);
    expect(saved.casacos).toEqual({ weightG: 900, heightCm: 15, widthCm: 20, lengthCm: 30 });
    expect(saved.vestidos).toEqual({ weightG: 350, heightCm: 10, widthCm: 20, lengthCm: 30 });
    expect(saved.conjuntos).toEqual({ weightG: 350, heightCm: 10, widthCm: 20, lengthCm: 30 });
  });

  it('valor inválido volta com o aviso no campo certo e não grava nenhuma categoria', async () => {
    const before = (await getSettings(t.sql)).categoryDefaults;
    const result = await saveDefaultsAction({}, defaultsForm({ 'saias.weightG': '0', 'shorts.lengthCm': '101', 'calcas.widthCm': 'abc' }));
    expect(result).toMatchObject({
      fieldErrors: { 'saias.weightG': 'De 1 a 30000 g.', 'shorts.lengthCm': 'De 1 a 100 cm.', 'calcas.widthCm': 'De 1 a 100 cm.' },
      message: 'Confira os 3 campos destacados.',
    });
    expect((await getSettings(t.sql)).categoryDefaults).toEqual(before);
  });

  it('banco fora do ar: mensagem em português', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    h.failDb = true;
    expect(await saveDefaultsAction({}, defaultsForm())).toEqual({ message: 'Não conseguimos salvar agora. Confira a internet e tente de novo.' });
    vi.restoreAllMocks();
  });
});
