import { expect, it } from 'vitest';
import { dueNow, mark, refId, taskFor, type Marks } from './review';

const DAY = 86_400_000,
  a = { d: 1, i: 1 },
  b = { d: 2, i: 3 };
it('lo recién terminado descansa un día, y cada acierto espera más', () => {
  let m: Marks = mark({}, a, 0, 0);
  expect(dueNow({ 1: [1] }, m, DAY - 1)).toEqual([]);
  expect(dueNow({ 1: [1] }, m, DAY)).toEqual([a]);
  const waits = [3, 7, 16, 35, 60, 60];
  for (const w of waits) {
    m = mark(m, a, 0, 0);
    expect(m[refId(a)].due).toBe(w * DAY);
  }
  expect(mark(m, a, 1, 0)[refId(a)].box).toBe(m[refId(a)].box);
  expect(mark(m, a, 4, 0)[refId(a)].due).toBe(DAY);
});
it('primero lo que más costó; lo que no se ha encendido nunca aparece', () => {
  const m = { ...mark({}, a, 0, 0), ...mark({}, b, 5, 0) };
  expect(dueNow({ 1: [1], 2: [3] }, m, 2 * DAY)).toEqual([b, a]);
  expect(dueNow({ 1: [1] }, m, 2 * DAY)).toEqual([a]);
  expect(dueNow({ 1: [1], 9: [2] }, {}, 0)).toHaveLength(2);
});
it('alterna los retos de un nivel', () => {
  let m: Marks = {};
  const seen = new Set<number>();
  for (let n = 0; n < 4; n++) {
    m = mark(m, a, 0, 0);
    seen.add(taskFor(m, a, 2));
  }
  expect(seen.size).toBe(2);
  expect(taskFor({}, a, 1)).toBe(0);
});
