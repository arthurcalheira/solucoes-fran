import { afterEach, describe, expect, it, vi } from 'vitest';
import { lookupCep, maskCep, maskCpf, maskPhone } from './br-fields';

describe('máscaras', () => {
  it('formatam enquanto digita e cortam o excesso', () => {
    expect(maskCpf('52998224725')).toBe('529.982.247-25');
    expect(maskCpf('5299')).toBe('529.9');
    expect(maskCpf('529982247259999')).toBe('529.982.247-25');
    expect(maskCep('01001000')).toBe('01001-000');
    expect(maskCep('0100')).toBe('0100');
    expect(maskPhone('11999999999')).toBe('(11) 99999-9999');
    expect(maskPhone('1133334444')).toBe('(11) 3333-4444');
    expect(maskPhone('+55 11 99999-9999')).toBe('(11) 99999-9999');
    expect(maskPhone('')).toBe('');
  });
});

describe('lookupCep', () => {
  afterEach(() => vi.unstubAllGlobals());
  const reply = (body: unknown, ok = true) => vi.stubGlobal('fetch', vi.fn(async () => ({ ok, json: async () => body })));

  it('devolve só o que veio preenchido e ignora UF desconhecida', async () => {
    reply({ logradouro: 'Praça da Sé', bairro: ' Sé ', localidade: 'São Paulo', uf: 'SP' });
    expect(await lookupCep('01001000')).toEqual({ street: 'Praça da Sé', district: 'Sé', city: 'São Paulo', state: 'SP' });
    reply({ logradouro: '', bairro: '', localidade: 'Cidade', uf: 'ZZ' });
    expect(await lookupCep('12345678')).toEqual({ city: 'Cidade' });
  });

  it('CEP inexistente, resposta ruim ou rede fora do ar viram null', async () => {
    reply({ erro: true });
    expect(await lookupCep('99999999')).toBeNull();
    reply({}, false);
    expect(await lookupCep('99999999')).toBeNull();
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    expect(await lookupCep('99999999')).toBeNull();
  });
});
