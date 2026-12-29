import { useEffect, useRef } from 'react';
import { formatDiagnostics, type FrameDiagnosticSample } from './FrameDiagnostics';

/** Escribe directo en el DOM dos veces por segundo: medir el juego no debe volver a pintar la interfaz. */
export function PerformancePill({ connected }: { connected: boolean }) {
  const pill = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const read = () => {
      const el = pill.current,
        sample = (window as Window & { __nullcityDiagnostics?: FrameDiagnosticSample }).__nullcityDiagnostics;
      if (!el) return;
      el.textContent = formatDiagnostics(sample, connected);
      if (typeof sample?.fps === 'number') {
        el.dataset.renderer = sample.renderer;
        el.dataset.limit = String(sample.fpsLimit);
      }
    };
    read();
    const timer = window.setInterval(read, 500);
    return () => clearInterval(timer);
  }, [connected]);
  return (
    <div
      ref={pill}
      className="performance-pill"
      role="note"
      aria-label="Rendimiento"
      data-testid="performance-overlay"
    />
  );
}
