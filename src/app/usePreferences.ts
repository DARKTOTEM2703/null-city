import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_PREFERENCES, type Preferences } from '../game/SettingsPanel';
import { jsonRequest, type Session } from './session';

const KEY = 'nullcity-preferences-pending';
/** Lo guardado puede ser de una versión anterior: lo que falte sale de los valores iniciales. */
const complete = (saved: Partial<Preferences>): Preferences => ({
  ...DEFAULT_PREFERENCES,
  ...saved,
  keys: { ...DEFAULT_PREFERENCES.keys, ...saved.keys },
  gamepadButtons: { ...DEFAULT_PREFERENCES.gamepadButtons, ...saved.gamepadButtons },
});
const keep = (value: Preferences) => localStorage.setItem(KEY, JSON.stringify(value));

/** Ajustes: se aplican al momento, quedan en el navegador y se copian a la cuenta. */
export function usePreferences(session: Session | null) {
  const [preferences, setPreferences] = useState<Preferences>(() => {
      try {
        return complete(JSON.parse(localStorage.getItem(KEY) || '{}'));
      } catch {
        return DEFAULT_PREFERENCES;
      }
    }),
    [loadedFor, setLoadedFor] = useState<string>(() => session?.playerId || 'local'),
    [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
  useEffect(() => {
    if (!session) return setLoadedFor('local');
    let active = true;
    setLoadedFor('');
    void jsonRequest<Preferences>('/api/preferences', {}, session.token)
      .then((value) => {
        if (!active) return;
        const merged = complete(value);
        setPreferences(merged);
        keep(merged);
      })
      .catch(() => {
        /* siguen los del navegador */
      })
      .finally(() => {
        if (active) setLoadedFor(session.playerId);
      });
    return () => {
      active = false;
    };
  }, [session?.playerId, session?.token]);
  // Nunca se guarda antes de haber leído lo de la cuenta: lo pisaría.
  useEffect(() => {
    if (!session || loadedFor !== session.playerId) return;
    setSaveState('saving');
    const timer = window.setTimeout(() => {
      void jsonRequest('/api/preferences', { method: 'PUT', json: preferences }, session.token)
        .then(() => setSaveState('saved'))
        .catch(() => setSaveState('error'));
    }, 650);
    return () => window.clearTimeout(timer);
  }, [preferences, loadedFor, session?.playerId, session?.token]);
  const change = useCallback((next: Preferences) => {
    setPreferences(next);
    keep(next);
  }, []);
  return { preferences, change, saveState };
}
