export type FrameDiagnosticSample = {
  fps: number;
  low1Fps: number;
  frameMs: number;
  fpsLimit: number;
  renderer: 'WebGL' | 'Canvas';
  latencyMs: number | null;
};

/**
 * Ventana móvil de cinco segundos con la hora real de cada cuadro. No usa el delta de Phaser:
 * viene promediado entre varios cuadros y escondería los tirones.
 */
export class FrameDiagnostics {
  private times: number[] = [];
  private deltas: number[] = [];
  private head = 0;
  private last = 0;
  private readAt = 0;
  add(time = performance.now()) {
    const delta = time - this.last,
      first = !this.last;
    this.last = time;
    if (first || delta <= 0 || delta > 1000) return;
    this.times.push(time);
    this.deltas.push(delta);
    while (this.head < this.times.length && this.times[this.head] < time - 5000) this.head++;
    if (this.head > 600 && this.head > this.times.length / 2) {
      this.times = this.times.slice(this.head);
      this.deltas = this.deltas.slice(this.head);
      this.head = 0;
    }
  }
  /** true dos veces por segundo, para no ordenar la ventana en cada cuadro. */
  due() {
    if (this.last - this.readAt < 500) return false;
    this.readAt = this.last;
    return true;
  }
  read(renderer: 'WebGL' | 'Canvas', latencyMs: number | null, fpsLimit: number): FrameDiagnosticSample | null {
    const ordered = this.deltas.slice(this.head).sort((a, b) => a - b);
    if (ordered.length < 2) return null;
    const total = ordered.reduce((sum, delta) => sum + delta, 0),
      p99 = ordered[Math.min(ordered.length - 1, Math.ceil(ordered.length * 0.99) - 1)];
    return {
      fps: (ordered.length * 1000) / total,
      low1Fps: 1000 / p99,
      frameMs: total / ordered.length,
      fpsLimit,
      renderer,
      latencyMs,
    };
  }
  clear() {
    this.times = [];
    this.deltas = [];
    this.head = 0;
    this.last = 0;
    this.readAt = 0;
  }
}

export function formatDiagnostics(sample: Partial<FrameDiagnosticSample> | undefined, connected: boolean) {
  const n = (value: number | null | undefined, digits = 0) => (typeof value === 'number' ? value.toFixed(digits) : '–');
  return `FPS ${n(sample?.fps)} | 1% low ${n(sample?.low1Fps)} | ${n(sample?.frameMs, 1)} ms | RTT ${connected ? `${n(sample?.latencyMs)} ms` : '–'}`;
}

/** Lo llama cada escena en su update. Solo mide la que se está viendo. */
export function publishFrame(stats: FrameDiagnostics, webgl: boolean, fpsLimit: number) {
  stats.add();
  if (!stats.due()) return;
  const shared = window as Window & { __nullcityDiagnostics?: FrameDiagnosticSample },
    sample = stats.read(webgl ? 'WebGL' : 'Canvas', shared.__nullcityDiagnostics?.latencyMs ?? null, fpsLimit);
  if (sample) shared.__nullcityDiagnostics = sample;
}
