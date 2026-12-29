import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DONE, FINAL, decode, encode, makeRound, merge, myClues, myDoors, readsClue, type Slot } from './duo';
import { sessionsSql } from './session';

let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.waitReady;
}, 60000);
afterAll(() => db.close());

describe('ronda de puertas', () => {
  it('cada pista, ejecutada como SQL real, señala justo su puerta', async () => {
    for (let seed = 1000; seed < 1025; seed++)
      for (let round = 0; round < DONE; round++) {
        const r = makeRound(seed, round);
        await db.exec('DROP TABLE IF EXISTS sessions');
        await db.exec(sessionsSql(r.doors));
        for (const c of r.clues)
          expect(
            (await db.query<{ id: number }>(`SELECT id FROM sessions ${c.sql}`)).rows,
            `${seed}/${round} ${c.sql}`,
          ).toEqual([{ id: c.door }]);
      }
  }, 30000);
  it('la misma semilla da lo mismo en los dos equipos y no se traba con ninguna', () => {
    for (let seed = 1000; seed < 4000; seed++) for (let round = 0; round < DONE; round++) makeRound(seed, round);
    expect(makeRound(4321, 2)).toEqual(makeRound(4321, 2));
  });
  it('quien lee la pista no cierra, se turnan, y en la final cada quien tiene la pista ajena', () => {
    const slots: Slot[] = ['owner', 'guest'];
    for (let round = 0; round < FINAL; round++) {
      const r = makeRound(77, round);
      expect(slots.filter((s) => readsClue(round, s))).toEqual([slots[round % 2]]);
      for (const s of slots) expect(myClues(r, round, s, false).length + myDoors(r, round, s, false).length).toBe(1);
    }
    const last = makeRound(77, FINAL);
    expect(last.clues[0].door).not.toBe(last.clues[1].door);
    expect(myClues(last, FINAL, 'owner', false)[0].door).toBe(myDoors(last, FINAL, 'guest', false)[0]);
    expect(myClues(last, FINAL, 'guest', false)[0].door).toBe(myDoors(last, FINAL, 'owner', false)[0]);
    expect(myDoors(last, FINAL, 'guest', true)).toHaveLength(2);
  });
  it('los dos equipos convergen aunque los mensajes lleguen en otro orden', () => {
    const states = [
      { seed: 0, round: 0 },
      { seed: 50, round: 3 },
      { seed: 50, round: 1 },
      { seed: 51, round: 0 },
    ];
    for (const a of states) for (const b of states) expect(merge(a, b)).toEqual(merge(b, a));
    expect(states.reduce(merge)).toEqual({ seed: 51, round: 0 });
  });
  it('los mensajes van y vienen, y lo raro se ignora', () => {
    const b = { seed: 1234, round: 3, door: 5, held: true };
    expect(decode(encode(b))).toEqual(b);
    for (const bad of [undefined, '', '1.5.0.0', '1.0.6.0', '1.0.0', 'a.0.0.0', '1.0.0.0.0'])
      expect(decode(bad)).toBeNull();
  });
});
