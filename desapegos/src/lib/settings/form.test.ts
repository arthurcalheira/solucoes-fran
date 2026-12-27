import { describe, expect, it } from 'vitest';
import { CATEGORIES } from '@/lib/catalog';
import { DEFAULT_FIELDS, parseDefaultsForm, parseOriginForm } from './form';

function fd(values: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.append(k, v);
  return f;
}

const origin = {
  name: 'Fran Calheira', cpf: '529.982.247-25', phone: '(11) 99999-9999', email: 'fran@example.com',
  cep: '01001-000', street: 'Praça da Sé', number: '1', complement: '', district: 'Sé', city: 'São Paulo', state: 'sp',
};

describe('parseOriginForm', () => {
  it('normaliza o endereço de envio', () => {
    const r = parseOriginForm(fd(origin));
    expect(r).toEqual({
      ok: true,
      data: {
        name: 'Fran Calheira', cpf: '52998224725', phone: '11999999999', email: 'fran@example.com',
        address: { cep: '01001000', street: 'Praça da Sé', number: '1', complement: '', district: 'Sé', city: 'São Paulo', state: 'SP' },
      },
    });
  });

  it('um aviso em português por campo com problema', () => {
    const r = parseOriginForm(fd({ ...origin, name: 'Fr', cpf: '111.111.111-11', phone: '123', email: 'sem-arroba', cep: '0100', street: '', number: '', district: '', city: '', state: '' }));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.fieldErrors).sort()).toEqual(['city', 'cep', 'cpf', 'district', 'email', 'name', 'number', 'phone', 'state', 'street'].sort());
    for (const message of Object.values(r.fieldErrors)) expect(message).toMatch(/[a-zç]/i);
    expect(r.fieldErrors.cpf).toBe('CPF inválido. Confira os números.');
    expect(r.fieldErrors.cep).toBe('CEP inválido. São 8 números.');
  });

  it('recusa UF que não existe e campos ausentes ou com valor estranho', () => {
    const r = parseOriginForm(fd({ ...origin, state: 'ZZ' }));
    expect(r).toMatchObject({ ok: false, fieldErrors: { state: expect.any(String) } });
    const missing = parseOriginForm(new FormData());
    expect(missing.ok).toBe(false);
    const file = new FormData();
    file.append('name', new File(['x'], 'x.txt'));
    expect(parseOriginForm(file).ok).toBe(false);
  });

  it('complemento é opcional e tem limite', () => {
    expect(parseOriginForm(fd({ ...origin, complement: 'ap 12' }))).toMatchObject({ ok: true, data: { address: { complement: 'ap 12' } } });
    expect(parseOriginForm(fd({ ...origin, complement: 'x'.repeat(101) }))).toMatchObject({ ok: false, fieldErrors: { complement: expect.any(String) } });
  });
});

describe('parseDefaultsForm', () => {
  const all = () => {
    const v: Record<string, string> = {};
    for (const c of Object.keys(CATEGORIES)) for (const f of DEFAULT_FIELDS) v[`${c}.${f}`] = f === 'weightG' ? '400' : '20';
    return v;
  };

  it('lê as 9 categorias', () => {
    const r = parseDefaultsForm(fd(all()));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(Object.keys(r.data)).toHaveLength(9);
    expect(r.data.vestidos).toEqual({ weightG: 400, heightCm: 20, widthCm: 20, lengthCm: 20 });
    expect(r.data.conjuntos).toEqual({ weightG: 400, heightCm: 20, widthCm: 20, lengthCm: 20 });
  });

  it('aceita espaços, mas não decimais, negativos, zero, texto ou valor acima do limite', () => {
    expect(parseDefaultsForm(fd({ ...all(), 'saias.weightG': ' 250 ' })).ok).toBe(true);
    for (const bad of ['', '0', '-5', '1,5', '1.5', 'abc', '30001', '1e3', '0x10']) {
      const r = parseDefaultsForm(fd({ ...all(), 'saias.weightG': bad }));
      expect(r.ok, bad).toBe(false);
      if (!r.ok) expect(Object.keys(r.fieldErrors)).toEqual(['saias.weightG']);
    }
    const dims = parseDefaultsForm(fd({ ...all(), 'casacos.heightCm': '101', 'shorts.lengthCm': '0' }));
    expect(dims).toMatchObject({ ok: false, fieldErrors: { 'casacos.heightCm': 'De 1 a 100 cm.', 'shorts.lengthCm': 'De 1 a 100 cm.' } });
  });

  it('categoria que falta no envio vira aviso no campo', () => {
    const v = all();
    delete v['calcas.widthCm'];
    expect(parseDefaultsForm(fd(v))).toMatchObject({ ok: false, fieldErrors: { 'calcas.widthCm': expect.any(String) } });
  });
});
