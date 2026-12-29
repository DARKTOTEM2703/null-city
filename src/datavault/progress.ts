// Dos registros separados, ambos locales al navegador y por jugador:
//  - narrativo: dónde va la historia (no implica aprendizaje);
//  - práctica: intentos con resultado de la comprobación del navegador, siempre "not-evaluated".

export type MissionStep = 'brief' | 'explore' | 'schema' | 'select' | 'where' | 'coop1' | 'coop2' | 'solo' | 'done';
export const STEP_ORDER: MissionStep[] = [
  'brief',
  'explore',
  'schema',
  'select',
  'where',
  'coop1',
  'coop2',
  'solo',
  'done',
];

export type PracticeAttempt = {
  missionId: string;
  kind: 'guided' | 'coop' | 'individual';
  challenge: string;
  passed: boolean;
  datasetsPassed: number;
  datasetsTotal: number;
  at: string;
  /** La comprobación del navegador nunca concede dominio. */
  evaluation: 'not-evaluated';
};

const nKey = (p: string) => `nullcity:datavault:narrative:${p}`;
const pKey = (p: string) => `nullcity:datavault:practice:${p}`;
const MAX_ATTEMPTS = 100;

const read = <T>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback;
  } catch {
    return fallback;
  }
};

export const loadNarrative = (playerId: string): Record<string, MissionStep> => read(nKey(playerId), {});
export function saveNarrative(playerId: string, missionId: string, step: MissionStep) {
  const all = loadNarrative(playerId);
  if (STEP_ORDER.indexOf(step) <= STEP_ORDER.indexOf(all[missionId] ?? 'brief') && all[missionId]) return;
  localStorage.setItem(nKey(playerId), JSON.stringify({ ...all, [missionId]: step }));
}

export const loadPractice = (playerId: string): PracticeAttempt[] => read(pKey(playerId), []);
export function recordAttempt(playerId: string, attempt: Omit<PracticeAttempt, 'at' | 'evaluation'>) {
  const next = [
    ...loadPractice(playerId),
    { ...attempt, at: new Date().toISOString(), evaluation: 'not-evaluated' as const },
  ];
  localStorage.setItem(pKey(playerId), JSON.stringify(next.slice(-MAX_ATTEMPTS)));
}
export const missionDone = (playerId: string, missionId: string) => loadNarrative(playerId)[missionId] === 'done';
