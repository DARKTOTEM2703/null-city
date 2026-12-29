import { beforeEach, describe, expect, it } from 'vitest';
import { loadNarrative, loadPractice, recordAttempt, saveNarrative } from './progress';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  } as Storage;
});

describe('progreso de Data Vault', () => {
  it('el avance narrativo solo avanza y la práctica va aparte', () => {
    saveNarrative('p1', 'm1', 'where');
    saveNarrative('p1', 'm1', 'explore');
    expect(loadNarrative('p1').m1).toBe('where');
    expect(loadPractice('p1')).toEqual([]);
  });
  it('cada intento queda como no evaluado y acotado', () => {
    for (let i = 0; i < 120; i++)
      recordAttempt('p1', {
        missionId: 'm1',
        kind: 'coop',
        challenge: 'c',
        passed: true,
        datasetsPassed: 5,
        datasetsTotal: 5,
      });
    const list = loadPractice('p1');
    expect(list).toHaveLength(100);
    expect(list.every((a) => a.evaluation === 'not-evaluated')).toBe(true);
    expect(loadPractice('p2')).toEqual([]);
  });
});
