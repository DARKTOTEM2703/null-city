// Campos donde se escribe: las teclas de juego (WASD, E, flechas, espacio) no deben mover al personaje.
// Phaser ignora los eventos con defaultPrevented, así que NO se debe llamar a preventDefault globalmente.
const EDITABLE = 'input,textarea,select,[contenteditable="true"],[data-editor-active="true"]';

export const isEditableTarget = (target: EventTarget | null): boolean =>
  target instanceof Element && Boolean(target.closest(EDITABLE));
