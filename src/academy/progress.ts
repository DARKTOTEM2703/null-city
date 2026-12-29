// Qué niveles ya se jugaron. Es avance de juego, no una calificación: el catálogo de campaña sigue en «designed».
const key = (p: string) => `nullcity:academy:${p}`;
export const DISTRICTS = 20, PER = 6;
export type Played = Record<number, number[]>;
export function loadPlayed(playerId: string): Played {
  try {
    const v = JSON.parse(localStorage.getItem(key(playerId)) ?? 'null') as Played | null, out: Played = {};
    if (v && typeof v === 'object') for (let d = 1; d <= DISTRICTS; d++) if (Array.isArray(v[d])) { const ok = [...new Set(v[d].filter((n) => Number.isInteger(n) && n >= 1 && n <= PER))].sort((a, b) => a - b); if (ok.length) out[d] = ok; }
    return out;
  } catch { return {}; }
}
export function savePlayed(playerId: string, p: Played) { try { localStorage.setItem(key(playerId), JSON.stringify(p)); } catch { /* sigue en memoria */ } }
export const addPlayed = (p: Played, d: number, n: number): Played => (p[d]?.includes(n) ? p : { ...p, [d]: [...(p[d] ?? []), n].sort((a, b) => a - b) });
export const total = (p: Played) => Object.values(p).reduce((s, l) => s + l.length, 0);
export const slotId = (d: number) => `d${String(d).padStart(2, '0')}`;
