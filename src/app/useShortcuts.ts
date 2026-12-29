import { useEffect, useRef, useState } from 'react';
import type { Preferences } from '../game/SettingsPanel';
import type { Panels } from './usePanels';

const writing = (target: HTMLElement | null) =>
  Boolean(
    target?.matches('input,textarea,select,[contenteditable="true"]') || target?.closest('[data-editor-active="true"]'),
  );
/** Teclado: atajos configurables, 1 a 4 para la barra y Escape para cerrar. Durante la historia solo quedan Escape y pausa. */
export function useKeyboard(
  panels: Panels,
  preferences: Preferences,
  change: (next: Preferences) => void,
  guided: boolean,
) {
  const latest = useRef({ panels, preferences, change, guided });
  latest.current = { panels, preferences, change, guided };
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const { panels, preferences, change, guided } = latest.current,
        { keys } = preferences;
      if (event.key === 'F3') {
        event.preventDefault();
        if (!event.repeat) change({ ...preferences, diagnostics: !preferences.diagnostics });
        return;
      }
      if (event.key === 'Escape') {
        panels.escape();
        return;
      }
      if (writing(event.target as HTMLElement | null)) return;
      const pressed = event.key.toUpperCase();
      if (guided && pressed !== keys.pause) return;
      const act: Record<string, () => void> = {
        [keys.map]: () => panels.toggle('map'),
        [keys.inventory]: () => panels.toggle('inventory'),
        [keys.missions]: panels.toggleMission,
        [keys.journal]: () => panels.toggle('notebook'),
        1: panels.toggleMission,
        2: () => panels.toggle('social'),
        3: () => panels.toggle('settings'),
        4: () => panels.toggle('pause'),
      };
      if (act[pressed]) {
        event.preventDefault();
        act[pressed]();
      } else if (pressed === keys.pause) panels.toggle('pause');
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
}

const MENUS = '.journal-panel,.settings-panel,.social-menu,.pause-menu,.game-overlay';
/** Control: abre paneles con sus botones y recorre los menús con la cruceta o la palanca. */
export function useGamepad(panels: Panels, buttons: Preferences['gamepadButtons']) {
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    const check = () => setConnected((navigator.getGamepads?.() || []).some(Boolean));
    check();
    window.addEventListener('gamepadconnected', check);
    window.addEventListener('gamepaddisconnected', check);
    const timer = window.setInterval(check, 1200);
    return () => {
      clearInterval(timer);
      window.removeEventListener('gamepadconnected', check);
      window.removeEventListener('gamepaddisconnected', check);
    };
  }, []);
  const toggle = panels.toggle,
    /** Lo que ya estaba apretado: mantener un botón no lo repite. */
    held = useRef<boolean[]>([]);
  useEffect(() => {
    let lastMove = 0;
    const click = () => {
      const active = document.activeElement as HTMLElement | null;
      if (active?.tagName === 'BUTTON') active.click();
    };
    const actions: [button: number, act: () => void][] = [
      [buttons.journal, () => toggle('notebook')],
      [buttons.inventory, () => toggle('inventory')],
      [buttons.map, () => toggle('map')],
      [buttons.pause, () => toggle('pause')],
      [buttons.interact, click],
    ];
    const id = window.setInterval(() => {
      const pad = navigator.getGamepads?.()[0];
      if (!pad) return;
      const b = pad.buttons,
        now = actions.map(([button]) => Boolean(b[button]?.pressed));
      actions.forEach(([, act], i) => {
        if (now[i] && !held.current[i]) act();
      });
      held.current = now;
      const stick = pad.axes[1] ?? 0,
        dir = b[12]?.pressed || stick < -0.65 ? -1 : b[13]?.pressed || stick > 0.65 ? 1 : 0,
        menu = document.querySelector(MENUS);
      if (!menu || !dir || performance.now() - lastMove <= 190) return;
      const items = Array.from(menu.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,textarea')),
        at = items.indexOf(document.activeElement as HTMLElement);
      items[(at + dir + items.length) % items.length]?.focus();
      lastMove = performance.now();
    }, 100);
    return () => clearInterval(id);
  }, [buttons, toggle]);
  return connected;
}

export function useFullscreen(onDenied: (message: string) => void) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const change = () => setOn(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);
  const toggle = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      onDenied('El navegador no permitió pantalla completa. Usa el modo ventana o revisa sus permisos.');
    }
  };
  return { on, toggle };
}
