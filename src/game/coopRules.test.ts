import { describe, expect, it } from 'vitest';
import {
  isCorrectGeneratorConfiguration,
  isGeneratorConfiguration,
  robotReachesRelay,
  traceRobotProgram,
} from './coopRules';

describe('reglas visuales cooperativas de Boot Sequence', () => {
  it('acepta únicamente configuraciones de tres interruptores binarios', () => {
    expect(isGeneratorConfiguration('000')).toBe(true);
    expect(isGeneratorConfiguration('101')).toBe(true);
    for (const invalid of ['', '01', '1010', '1x1', ' 01']) expect(isGeneratorConfiguration(invalid)).toBe(false);
  });

  it('reconoce el circuito objetivo sin mezclarlo con una aprobación Java', () => {
    expect(isCorrectGeneratorConfiguration('101')).toBe(true);
    expect(isCorrectGeneratorConfiguration('111')).toBe(false);
    expect(isCorrectGeneratorConfiguration('1x1')).toBe(false);
  });

  it('traza secuencias de giro y avance hacia el repetidor', () => {
    expect(traceRobotProgram('RFFLF')).toEqual({
      x: 2,
      y: 1,
      path: [
        { x: 0, y: 2 },
        { x: 1, y: 2 },
        { x: 2, y: 2 },
        { x: 2, y: 1 },
      ],
    });
    expect(robotReachesRelay('RFFLF')).toBe(true);
    expect(robotReachesRelay('FF')).toBe(false);
    expect(traceRobotProgram('R;F')).toBeNull();
    expect(traceRobotProgram('FFFFFFFFF')).toBeNull();
  });
});
