import { useCallback, useEffect, useState } from 'react';
import type { Preferences } from '../game/SettingsPanel';
import { musicPlaying, musicWanted, setTheme, setVolumes, startMusic, stopMusic } from '../game/soundtrack';
import type { Screen } from './useAccount';

/** Música: suena desde el primer clic o tecla dentro del juego, salvo que se haya apagado. En el título solo si se pide. */
export function useMusic(screen: Screen, theme: Parameters<typeof setTheme>[0], preferences: Preferences) {
  const [on, setOn] = useState(false);
  const toggle = useCallback(() => {
    if (musicPlaying()) stopMusic();
    else startMusic();
    setOn(musicPlaying());
  }, []);
  useEffect(
    () => setVolumes(preferences),
    [preferences.masterVolume, preferences.musicVolume, preferences.effectsVolume, preferences.ambientVolume],
  );
  useEffect(() => setTheme(screen === 'game' ? theme : 'title'), [screen, theme]);
  useEffect(() => {
    if (screen === 'productivity') {
      stopMusic(false);
      setOn(false);
      return;
    }
    if (screen !== 'game' || !musicWanted()) return;
    const wake = () => {
        if (musicWanted() && !musicPlaying()) startMusic();
        setOn(musicPlaying());
        off();
      },
      off = () => {
        window.removeEventListener('pointerdown', wake);
        window.removeEventListener('keydown', wake);
      };
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    return off;
  }, [screen]);
  return { on, toggle };
}
