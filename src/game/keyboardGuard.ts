// Phaser captura WASD/E/espacio con preventDefault en toda la ventana, lo que impide escribir esas letras
// en editores y formularios. Se desactiva la captura global y se evita solo el scroll de flechas/espacio
// cuando el foco NO está en un campo editable.
const EDITABLE = 'input,textarea,select,[contenteditable="true"],[data-editor-active="true"]';
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ']);

export const isEditableTarget = (target: EventTarget | null): boolean =>
  target instanceof Element && Boolean(target.closest(EDITABLE));

export function installScrollGuard(): () => void {
  const handler = (event: KeyboardEvent) => {
    if (SCROLL_KEYS.has(event.key) && !isEditableTarget(event.target)) event.preventDefault();
  };
  window.addEventListener('keydown', handler);
  return () => window.removeEventListener('keydown', handler);
}
