import { expect, it } from 'vitest';
import { clipBytes } from './text';

it('respeta el tope en bytes sin partir letras ni comerse el final', () => {
  expect(clipBytes('año', 4)).toBe('año');
  expect(clipBytes('ááá', 5)).toBe('áá');
  expect(clipBytes('a😀', 3)).toBe('a');
  expect(clipBytes('xab', 2, 'ab')).toBe('ab');
});
