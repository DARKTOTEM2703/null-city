// Qué niveles ya se jugaron. Es avance de juego, no una calificación: el catálogo de campaña sigue en «designed».
const key = (p: string) => `nullcity:academy:${p}`;
/** 20 distritos de la ciudad y dos del otro lado del río (React), que no cuentan para las 120 luces. */
export const CITY = 20,
  DISTRICTS = 22,
  PER = 6;
export type Played = Record<number, number[]>;
export function loadPlayed(playerId: string): Played {
  try {
    const v = JSON.parse(localStorage.getItem(key(playerId)) ?? 'null') as Played | null,
      out: Played = {};
    if (v && typeof v === 'object')
      for (let d = 1; d <= DISTRICTS; d++)
        if (Array.isArray(v[d])) {
          const ok = [...new Set(v[d].filter((n) => Number.isInteger(n) && n >= 1 && n <= PER))].sort((a, b) => a - b);
          if (ok.length) out[d] = ok;
        }
    return out;
  } catch {
    return {};
  }
}
export function savePlayed(playerId: string, p: Played) {
  try {
    localStorage.setItem(key(playerId), JSON.stringify(p));
  } catch {
    /* sigue en memoria */
  }
}
export const addPlayed = (p: Played, d: number, n: number): Played =>
  p[d]?.includes(n) ? p : { ...p, [d]: [...(p[d] ?? []), n].sort((a, b) => a - b) };
const lights = (p: Played, river: boolean) =>
  Object.entries(p).reduce((s, [d, l]) => s + (Number(d) > CITY === river ? l.length : 0), 0);
export const total = (p: Played) => lights(p, false);
export const across = (p: Played) => lights(p, true);
export const slotId = (d: number) => `d${String(d).padStart(2, '0')}`;
