import { useEffect, useRef, useState } from 'react';
import type { AvatarChoice, Party } from '../game/sessionTypes';
import { openSave } from '../story/cloudSave';
import { loadPlace, type Where } from '../story/chapter1';
import {
  hasInvitationLink,
  jsonRequest,
  parseInvitation,
  readParty,
  readSession,
  tab,
  writeParty,
  writeSession,
  type Session,
} from './session';

export type Screen = 'menu' | 'game' | 'productivity';
export type MenuPage = 'title' | 'create' | 'join' | 'recover';
type Slot = Party['roleSlot'];
type Created = { id: string; name: string; sessionToken: string; recoveryCode: string };

/** Quién juega y en qué sala: alta, unión, recuperación y volver. «onEnter» coloca a la persona en el mundo. */
export function useAccount({
  onEnter,
  onLoaded,
}: {
  onEnter: (at: Where, created: boolean) => void;
  onLoaded: (playerId: string) => void;
}) {
  const [screen, setScreen] = useState<Screen>('menu'),
    [page, setPage] = useState<MenuPage>('title'),
    [session, setSessionState] = useState(readSession),
    [party, setPartyState] = useState(readParty),
    [avatar, setAvatar] = useState<AvatarChoice>('goth'),
    [name, setName] = useState('Operador'),
    [signupCode, setSignupCode] = useState(''),
    [recoveryCode, setRecoveryCode] = useState(''),
    [room, setRoom] = useState(''),
    [invite, setInvite] = useState(''),
    [paste, setPasteState] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const visibleName = name.trim() || 'Operador';

  const setSession = (next: Session | null) => {
    writeSession(next);
    setSessionState(next);
  };
  const setParty = (next: Party) => {
    writeParty(next);
    setPartyState(next);
  };
  /** Corre algo que habla con el servidor: bloquea los botones y muestra lo que salga mal. */
  const attempt = async (work: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (e) {
      setError(String((e as Error).message || e));
    } finally {
      setBusy(false);
    }
  };
  const adopt = (created: Created): Session => {
    const next = { playerId: created.id, token: created.sessionToken, name: created.name };
    setSession(next);
    setRecoveryCode(created.recoveryCode);
    return next;
  };
  const authenticated = async (): Promise<Session> => {
    if (session) {
      try {
        await jsonRequest('/api/session', {}, session.token);
        return session;
      } catch (e) {
        // Solo se olvida la sesión si el servidor la rechazó; un corte de red no debe borrar la partida ni crear otra cuenta.
        if ((e as { status?: number }).status === 401) setSession(null);
        throw e;
      }
    }
    const created = await jsonRequest<Created>('/api/users', {
      method: 'POST',
      json: { name: visibleName, signupCode },
    });
    setSignupCode('');
    return adopt({ ...created, name: visibleName });
  };
  const partyOf = (who: Session, at: string, inviteToken: string, roleSlot: Slot): Party => ({
    room: at,
    inviteToken,
    sessionToken: who.token,
    playerId: who.playerId,
    avatar,
    roleSlot,
  });
  const enter = (next: Party, at: Where = 'home', created = false) => {
    setParty(next);
    onEnter(at, created);
    setScreen('game');
    setError('');
  };
  /** Trae el avance de la cuenta antes de entrar. */
  const loadSaved = async (who: Session) => {
    await openSave(who.playerId, who.token);
    onLoaded(who.playerId);
  };
  const joinRoom = async (who: Session) => {
    const joined = await jsonRequest<{ room: string; roleSlot: Slot }>(
      '/api/rooms/join',
      { method: 'POST', json: { room: room.trim().toUpperCase(), token: invite.trim() } },
      who.token,
    );
    return partyOf(who, joined.room, invite.trim(), joined.roleSlot);
  };

  const create = () =>
    attempt(async () => {
      const who = await authenticated();
      const made = await jsonRequest<{ room: string; token: string }>('/api/rooms', { method: 'POST' }, who.token);
      if (session) await loadSaved(who);
      enter(partyOf(who, made.room, made.token, 'owner'), 'home', true);
    });
  const join = () =>
    attempt(async () => {
      if (session) {
        const who = await authenticated(),
          next = await joinRoom(who);
        await loadSaved(who);
        return enter(next);
      }
      // La invitación de sala también autoriza la cuenta nueva, en un solo paso.
      const created = await jsonRequest<Created & { room: string; roleSlot: Slot }>('/api/users', {
        method: 'POST',
        json: { name: visibleName, room: room.trim().toUpperCase(), inviteToken: invite.trim() },
      });
      setName(created.name);
      enter(partyOf(adopt(created), created.room, invite.trim(), created.roleSlot));
    });
  const joinProductivity = () =>
    attempt(async () => {
      if (!session) throw new Error('Recupera tu cuenta primero para entrar desde este dispositivo.');
      setParty(await joinRoom(await authenticated()));
      setScreen('productivity');
    });
  const resume = () =>
    attempt(async () => {
      const who = await authenticated(),
        saved = readParty();
      if (!saved) throw new Error('No hay una partida guardada en este navegador.');
      await loadSaved(who);
      enter({ ...saved, playerId: who.playerId, sessionToken: who.token }, loadPlace(who.playerId));
    });
  const recover = (code: string, onDone: () => void) =>
    attempt(async () => {
      const recovered = await jsonRequest<Created>('/api/recovery', {
        method: 'POST',
        json: { recoveryCode: code.trim() },
      });
      adopt(recovered);
      setName(recovered.name);
      onDone();
      setPage('join');
      setError('Cuenta recuperada. Guarda el nuevo código; el anterior ya se consumió.');
    });

  const setPaste = (value: string) => {
    const found = parseInvitation(value);
    setPasteState(value);
    setRoom(found?.room ?? '');
    setInvite(found?.token ?? '');
  };
  const open = (next: MenuPage) => {
    setError('');
    setPage(next);
  };
  // Abrir el enlace de la pareja lleva directo a unirse, y el enlace desaparece de la barra.
  const [returning, setReturning] = useState(() => Boolean(tab.read() && session && party && !hasInvitationLink())),
    started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (hasInvitationLink()) {
      if (parseInvitation(window.location.hash)) {
        setPaste(window.location.hash);
        setPage('join');
      } else setError('El enlace de invitación llegó incompleto. Pídele a tu pareja que lo copie otra vez.');
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#inicio`);
    }
    // Recargar la página no debe sacarte del juego.
    if (!returning) return;
    if (tab.read() === 'productivity') {
      setScreen('productivity');
      setReturning(false);
    } else void resume().finally(() => setReturning(false));
  }, []);
  useEffect(() => {
    if (screen !== 'menu') tab.write(screen);
  }, [screen]);

  return {
    ...{ screen, setScreen, page, setPage, open, session, party, returning },
    ...{ avatar, setAvatar, name, setName, signupCode, setSignupCode, recoveryCode, setRecoveryCode },
    ...{ room, setRoom, invite, setInvite, paste, setPaste, error, setError, busy, setBusy },
    ...{ create, join, joinProductivity, resume, recover },
  };
}
export type Account = ReturnType<typeof useAccount>;
