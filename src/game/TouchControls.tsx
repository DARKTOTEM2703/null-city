import { useRef, type PointerEvent } from 'react';
import './touch-controls.css';

export type TouchVector = { x: number; y: number };
/** Touch-only movement. Pointer capture keeps a held joystick stable at screen edges. */
export function TouchControls({
  onMove,
  onInteract,
  label = 'Explorar',
  disabled = false,
}: {
  onMove: (vector: TouchVector) => void;
  onInteract: () => void;
  label?: string;
  disabled?: boolean;
}) {
  const base = useRef<HTMLDivElement>(null),
    knob = useRef<HTMLSpanElement>(null),
    pointer = useRef<number | null>(null);
  const update = (event: PointerEvent<HTMLDivElement>) => {
    const el = base.current;
    if (!el) return;
    const r = el.getBoundingClientRect(),
      radius = r.width * 0.34,
      cx = r.left + r.width / 2,
      cy = r.top + r.height / 2;
    let x = (event.clientX - cx) / radius,
      y = (event.clientY - cy) / radius;
    const m = Math.hypot(x, y);
    if (m > 1) {
      x /= m;
      y /= m;
    }
    if (knob.current) knob.current.style.transform = `translate(${x * radius}px,${y * radius}px)`;
    onMove({ x, y });
  };
  const end = (event: PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    onMove({ x: 0, y: 0 });
    if (knob.current) knob.current.style.transform = 'translate(0,0)';
  };
  return (
    <div className="touch-controls" aria-label="Controles táctiles">
      <div
        ref={base}
        className="touch-stick"
        role="group"
        aria-label="Joystick de movimiento"
        onPointerDown={(e) => {
          pointer.current = e.pointerId;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            /* synthetic pointer in browser tests */
          }
          update(e);
        }}
        onPointerMove={(e) => {
          if (pointer.current === e.pointerId) update(e);
        }}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <span ref={knob} className="touch-stick-knob" />
        <small>◉</small>
      </div>
      <button
        type="button"
        className="touch-interact"
        aria-label="Interactuar"
        disabled={disabled}
        onPointerDown={(e) => e.preventDefault()}
        onClick={onInteract}
      >
        <b> E </b>
        <small>{label}</small>
      </button>
    </div>
  );
}
