import { describe, expect, it } from 'vitest';
import { newOauthState, statesMatch } from './oauth-state';

describe('newOauthState', () => {
  it('32 bytes aleatórios em base64url, diferentes a cada vez', () => {
    const a = newOauthState();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newOauthState()).not.toBe(a);
  });
});

describe('statesMatch', () => {
  it('só aceita texto idêntico', () => {
    const s = newOauthState();
    expect(statesMatch(s, s)).toBe(true);
    expect(statesMatch(s, newOauthState())).toBe(false);
  });

  it('ausente, vazio ou de tamanho diferente não casa (e não lança)', () => {
    const s = newOauthState();
    expect(statesMatch(undefined, s)).toBe(false);
    expect(statesMatch(s, null)).toBe(false);
    expect(statesMatch('', '')).toBe(false);
    expect(statesMatch(s, s.slice(0, 40))).toBe(false);
    expect(statesMatch(s, `${s}x`)).toBe(false);
    // mesmo número de caracteres, mas bytes diferentes em UTF-8
    expect(statesMatch('é'.repeat(43), 'a'.repeat(43))).toBe(false);
  });
});
