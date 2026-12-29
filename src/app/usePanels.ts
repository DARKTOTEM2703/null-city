import { useMemo, useState } from 'react';

/** Todo lo que se abre encima del juego. */
export type Panel =
  | 'route'
  | 'desk'
  | 'settings'
  | 'notebook'
  | 'voice'
  | 'alerts'
  | 'inventory'
  | 'map'
  | 'social'
  | 'journal'
  | 'workspace'
  | 'invite'
  | 'city'
  | 'lab'
  | 'lesson'
  | 'pause';
/** Escape cierra lo primero que esté abierto, en este orden; si no hay nada, pausa. */
const ESCAPE: Panel[] = [
  'route',
  'desk',
  'settings',
  'notebook',
  'voice',
  'alerts',
  'inventory',
  'map',
  'social',
  'journal',
];

export function usePanels() {
  const [shown, setShown] = useState<ReadonlySet<Panel>>(new Set());
  const actions = useMemo(() => {
    const change = (panel: Panel, next: (open: boolean) => boolean) =>
      setShown((now) => {
        const open = now.has(panel);
        if (next(open) === open) return now;
        const copy = new Set(now);
        if (open) copy.delete(panel);
        else copy.add(panel);
        return copy;
      });
    return {
      open: (panel: Panel) => change(panel, () => true),
      close: (...panels: Panel[]) => panels.forEach((p) => change(p, () => false)),
      toggle: (panel: Panel) => change(panel, (open) => !open),
      /** «Misión» cierra el diario si está abierto; si no, muestra la ruta. */
      toggleMission: () =>
        setShown((now) => {
          const copy = new Set(now);
          if (!copy.delete('journal') && !copy.delete('route')) copy.add('route');
          return copy;
        }),
      escape: () =>
        setShown((now) => {
          const copy = new Set(now),
            top = ESCAPE.find((p) => now.has(p)) ?? 'pause';
          if (!copy.delete(top)) copy.add(top);
          return copy;
        }),
    };
  }, []);
  return { ...actions, has: (...panels: Panel[]) => panels.some((p) => shown.has(p)) };
}
export type Panels = ReturnType<typeof usePanels>;
