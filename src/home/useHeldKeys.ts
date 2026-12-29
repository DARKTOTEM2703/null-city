import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import { playInteractionCue } from '../game/interactionSound';
import type { Preferences } from '../game/SettingsPanel';

const MOVES = ['W', 'A', 'S', 'D', 'ARROWUP', 'ARROWDOWN', 'ARROWLEFT', 'ARROWRIGHT'];
const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.matches('input,textarea,select,[contenteditable="true"]') ||
    Boolean(target.closest('[data-editor-active="true"]')));

/** Teclas apretadas en este momento, aunque el dibujo del juego haya perdido el foco. */
export function useHeldKeys(
  mount: RefObject<HTMLDivElement | null>,
  preferencesRef: MutableRefObject<Preferences | undefined>,
  pausedRef: MutableRefObject<boolean>,
) {
  const held = useRef(new Set<string>());
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.repeat || typing(event.target) || pausedRef.current) return;
      const key = event.key.toUpperCase(),
        interact = (preferencesRef.current?.keys.interact ?? 'E').toUpperCase();
      if (!MOVES.includes(key) && key !== interact) return;
      const firstPress = !held.current.has(key);
      held.current.add(key);
      if (firstPress && key === interact && mount.current?.dataset.homeNearbyTarget)
        playInteractionCue(preferencesRef.current);
      if (key.startsWith('ARROW')) event.preventDefault();
    };
    const up = (event: KeyboardEvent) => held.current.delete(event.key.toUpperCase());
    const clear = () => held.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
      clear();
    };
  }, [mount, preferencesRef, pausedRef]);
  return held;
}
