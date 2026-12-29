// La sesión y la sala de este navegador, y cómo se pide algo al servidor explicando lo que salió mal.
import { call, type CallInit } from '../api';
import type { Party } from '../game/sessionTypes';

export type Session = { playerId: string; token: string; name: string };
const SESSION_KEY = 'nullcity-auth-v1',
  PARTY_KEY = 'nullcity-party-v1',
  /** Dónde estaba esta pestaña: recargar vuelve ahí; abrir una nueva empieza en el menú. */
  TAB_KEY = 'nullcity:tab';

const read = <T>(key: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
};
const write = (key: string, value: unknown) =>
  value ? localStorage.setItem(key, JSON.stringify(value)) : localStorage.removeItem(key);
export const readSession = () => read<Session>(SESSION_KEY);
export const writeSession = (session: Session | null) => write(SESSION_KEY, session);
/** Las salas guardadas por versiones viejas no decían qué lugar ocupa cada quien. */
export const readParty = (): Party | null => {
  const party = read<Party>(PARTY_KEY);
  return party && { ...party, roleSlot: party.roleSlot || 'guest' };
};
export const writeParty = (party: Party) => write(PARTY_KEY, party);
export const tab = {
  read: () => sessionStorage.getItem(TAB_KEY),
  write: (screen: string) => sessionStorage.setItem(TAB_KEY, screen),
  clear: () => sessionStorage.removeItem(TAB_KEY),
};

const REFUSED: Record<string, string> = {
  '/api/users':
    'No se pudo crear la cuenta: la invitación de sala puede no ser válida, ya se usó o la sala está llena. Si ya tienes cuenta, recupérala.',
  '/api/rooms/join': 'No se pudo entrar. Verifica que abriste el enlace completo y que la sala siga disponible.',
};
function explain(status: number, path: string): string {
  if (status === 429) return 'Van muy rápido: espera unos segundos y vuelve a intentarlo.';
  if (status === 403) return REFUSED[path] ?? 'Tu cuenta no tiene permiso para esa acción.';
  if (status === 401) return 'La sesión venció. Regresa al menú y recupera tu cuenta.';
  return `No se pudo completar la solicitud (${status}).`;
}
/** El error lleva «status»: solo un 401 permite olvidar la sesión. */
export async function jsonRequest<T>(path: string, init: CallInit = {}, token?: string): Promise<T> {
  const response = await call(path, token, init).catch(() => {
    throw new Error('No hay conexión con el juego. Tu partida sigue guardada; inténtalo de nuevo en un momento.');
  });
  if (!response.ok) throw Object.assign(new Error(explain(response.status, path)), { status: response.status });
  return response.status === 204 ? (undefined as T) : response.json();
}

const JOIN = '#join=';
export const hasInvitationLink = () => window.location.hash.startsWith(JOIN);
export const invitationLink = (party: Party) =>
  `${window.location.origin}${window.location.pathname}${JOIN}${encodeURIComponent(`${party.room} ${party.inviteToken}`)}`;
/** Acepta el enlace completo o el texto «SALA token». */
export function parseInvitation(value: string): { room: string; token: string } | null {
  let payload = value.trim();
  const at = payload.lastIndexOf(JOIN);
  if (at >= 0)
    try {
      payload = decodeURIComponent(payload.slice(at + JOIN.length));
    } catch {
      return null;
    }
  const [room, token, ...rest] = payload.split(/\s+/);
  return !rest.length && /^[A-Z0-9]{6}$/i.test(room) && /^[a-f0-9]{64}$/i.test(token ?? '')
    ? { room: room.toUpperCase(), token }
    : null;
}
