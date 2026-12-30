import { describe, expect, it } from 'vitest';
import { nextHug, togetherActions } from './together';

const offered = (...args: Parameters<typeof togetherActions>) => togetherActions(...args).map((a) => a.action);

describe('menú «Juntos»', () => {
  it('en la calle solo ofrece el abrazo, porque ahí no hay dónde sentarse, bailar ni estudiar', () => {
    expect(offered('city', true)).toEqual(['hug-request']);
    expect(offered('city', false)).toEqual([]);
  });

  it.each(['home', 'cafe', 'roof', 'balcony'] as const)('en %s ofrece todo', (place) => {
    expect(offered(place, true)).toEqual(['sit', 'hug-request', 'dance', 'study-pair']);
  });

  it('sin pareja conectada no ofrece el abrazo', () => {
    expect(offered('home', false)).toEqual(['sit', 'dance', 'study-pair']);
  });
});

describe('abrazo', () => {
  it('quien recibe la invitación puede responder; quien la envía solo espera', () => {
    expect(nextHug(null, 'hug-invite', false)).toBe('invited');
    expect(nextHug(null, 'hug-invite', true)).toBe('sent');
  });

  it('se cierra al aceptar o declinar, venga de quien venga', () => {
    for (const own of [true, false]) {
      expect(nextHug('invited', 'hug', own)).toBe('hugged');
      expect(nextHug('sent', 'hug-decline', own)).toBe('declined');
    }
  });

  it('otras acciones de la pareja no borran una invitación pendiente', () => {
    for (const action of ['sit', 'dance', 'study-pair', 'go-cafe', 'apartment-changed'])
      expect(nextHug('invited', action, false)).toBe('invited');
  });
});
