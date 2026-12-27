import { describe, expect, it } from 'vitest';
import { ME_REASON_FALLBACK, meErrorText, parseMeResult } from './me-result';

describe('parseMeResult', () => {
  it('?me=ok e ?me=erro; qualquer outra coisa não mostra aviso', () => {
    expect(parseMeResult('ok', undefined)).toEqual({ result: 'ok' });
    expect(parseMeResult('erro', undefined)).toEqual({ result: 'erro', reason: null });
    for (const me of [undefined, '', 'OK', 'sim', 'constructor', '__proto__']) expect(parseMeResult(me, 'state')).toBeNull();
  });

  it('só os códigos conhecidos viram motivo', () => {
    for (const code of ['state', 'negado', 'config', 'troca', 'gravar', 'expirado']) {
      expect(parseMeResult('erro', code)).toEqual({ result: 'erro', reason: code });
    }
  });

  it('nomes herdados do Object e códigos desconhecidos não viram motivo', () => {
    for (const code of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf', 'desconhecido', '', '<script>']) {
      expect(parseMeResult('erro', code), code).toEqual({ result: 'erro', reason: null });
    }
  });
});

describe('meErrorText', () => {
  it('código conhecido devolve o texto próprio', () => {
    expect(meErrorText('state')).toMatch(/expirou/);
    expect(meErrorText('negado')).toMatch(/cancelada/);
    expect(meErrorText('troca')).toMatch(/não aceitou/);
    expect(meErrorText('gravar')).toMatch(/guardar/);
    expect(meErrorText('config')).toMatch(/chaves/);
    expect(meErrorText('expirado')).toMatch(/venceu/);
  });

  it('ausente, desconhecido ou herdado do Object cai no texto genérico, sempre uma string', () => {
    for (const reason of [null, undefined, '', 'constructor', '__proto__', 'toString', 'hasOwnProperty', 'nada']) {
      const text = meErrorText(reason);
      expect(typeof text, String(reason)).toBe('string');
      expect(text, String(reason)).toBe(ME_REASON_FALLBACK);
    }
  });
});
