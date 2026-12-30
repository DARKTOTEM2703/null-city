// Los 20 distritos del catálogo, seis niveles cada uno, y dos opcionales de React del otro lado del río.
import * as a from './a';
import * as b from './b';
import * as c from './c';
import * as d from './d';
import * as e from './e';
import * as f from './f';
import { BACKEND } from './backend';
import { INCIDENTS } from './incidents';
import type { District } from '../types';
const BASE: District[] = [
  a.D1,
  a.D2,
  a.D3,
  a.D4,
  b.D5,
  b.D6,
  b.D7,
  b.D8,
  c.D9,
  c.D10,
  c.D11,
  c.D12,
  d.D13,
  d.D14,
  d.D15,
  d.D16,
  e.D17,
  e.D18,
  e.D19,
  e.D20,
  f.D21,
  f.D22,
];
/** Incidentes y Java de trabajo real entran al final de su nivel: no cambian el catálogo ni el avance guardado. */
export const DISTRICTS: District[] = BASE.map((d) => ({
  ...d,
  levels: d.levels.map((l) => {
    const extra = [...(INCIDENTS[l.id] ? [INCIDENTS[l.id]] : []), ...(BACKEND[l.id] ?? [])];
    return extra.length ? { ...l, tasks: [...l.tasks, ...extra] } : l;
  }),
}));
