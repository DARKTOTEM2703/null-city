export type GraphicsQuality = 'auto' | 'low' | 'medium' | 'high';
export type DeviceSignals = { cores?: number; memoryGiB?: number; coarsePointer?: boolean };
/** Heurística local. Si el navegador oculta el equipo, se queda en media; una PC de escritorio capaz usa alta. */
export function resolveGraphicsQuality(quality: GraphicsQuality, signals: DeviceSignals = {}) {
  if (quality !== 'auto') return quality;
  const { cores, memoryGiB, coarsePointer } = signals;
  if ((cores !== undefined && cores <= 4) || (memoryGiB !== undefined && memoryGiB <= 4) || coarsePointer)
    return 'low' as const;
  return cores !== undefined && cores >= 8 ? ('high' as const) : ('medium' as const);
}
export const deviceSignals = (): DeviceSignals => ({
  cores: navigator.hardwareConcurrency,
  memoryGiB: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
  coarsePointer: matchMedia('(pointer: coarse)').matches,
});
/** Lo que cambia al elegir una calidad en Ajustes. */
export function qualityPreset(quality: GraphicsQuality, signals: DeviceSignals = {}) {
  const level = resolveGraphicsQuality(quality, signals);
  return {
    graphicsQuality: quality,
    internalResolution: level === 'low' ? 0.5 : level === 'medium' ? 0.75 : 1,
    lighting: level !== 'low',
    particles: level !== 'low',
    rain: level !== 'low',
    shadows: level === 'high',
  };
}
/** Igual para la calle y los interiores. En laptops con dos GPU pide la dedicada. */
export const RENDER_CONFIG = {
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  powerPreference: 'high-performance',
} as const;

/** Escribir un atributo invalida estilos aunque el valor sea igual; a 144 Hz eso se nota. */
export function setData(el: HTMLElement | null, key: string, value: string) {
  if (el && el.dataset[key] !== value) el.dataset[key] = value;
}
