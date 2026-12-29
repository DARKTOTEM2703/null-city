import { useCallback, useEffect, useState } from 'react';
import { call, type CallInit } from '../api';
import type { HomeState } from '../game/homeItems';
import type { Party } from '../game/sessionTypes';

export type HomePatch = Partial<Pick<HomeState, 'furnitureId' | 'lightingId' | 'petStyle'>>;
const messageOf = (e: unknown) => String((e as Error).message || e);

/** Decoración y monedas del hogar compartido. El servidor decide precios, saldo y qué está desbloqueado. */
export function useHomeState(party: Party, onChanged: () => void) {
  const [state, setState] = useState<HomeState | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const res = await call(`/api/apartment?room=${encodeURIComponent(party.room)}`, party.sessionToken);
    if (!res.ok) throw new Error('No se pudo recuperar el hogar compartido.');
    setState(await res.json());
  }, [party.room, party.sessionToken]);
  const refresh = useCallback(() => void load().catch((e) => setError(messageOf(e))), [load]);
  useEffect(refresh, [refresh]);
  const send = async (
    path: string,
    init: CallInit,
    refused: [status: number, message: string],
    failed: string,
    then: () => unknown,
  ) => {
    setBusy(true);
    setError('');
    try {
      const res = await call(path, party.sessionToken, init);
      if (!res.ok) throw new Error(res.status === refused[0] ? refused[1] : failed);
      await then();
      onChanged();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };
  const update = async (patch: HomePatch) => {
    if (!state) return;
    const next = { ...state, ...patch },
      { furnitureId, lightingId, petStyle } = next;
    await send(
      '/api/apartment',
      { method: 'PUT', json: { room: party.room, furnitureId, lightingId, petStyle } },
      [403, 'Ese objeto todavía está bloqueado.'],
      'No se pudo guardar la decoración.',
      () => setState(next),
    );
  };
  const purchase = (itemId: string) =>
    send(
      '/api/apartment/purchase',
      { method: 'POST', json: { room: party.room, itemId } },
      [409, 'Necesitas más monedas o el objeto ya se desbloqueó.'],
      'No se pudo desbloquear el objeto.',
      load,
    );
  return { state, error, setError, busy, refresh, update, purchase };
}
export type Home = ReturnType<typeof useHomeState>;
