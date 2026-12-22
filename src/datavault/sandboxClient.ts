// Controlador del Worker: límites de tiempo con terminate() y reinicio limpio.
import type { DatasetVerdict, RunResult } from './sandbox';

export const TIMEOUTS = { boot: 60000, run: 4000, validate: 12000 } as const;

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> };
export class SandboxTimeout extends Error {}

export class SqlSandbox {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private seq = 0;
  private pending = new Map<number, Pending>();

  private spawn() {
    const worker = new Worker(new URL('./sqlWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (ev: MessageEvent<{ id: number; ok: boolean; result?: unknown; error?: string }>) => {
      const p = this.pending.get(ev.data.id);
      if (!p) return;
      clearTimeout(p.timer);
      this.pending.delete(ev.data.id);
      if (ev.data.ok) p.resolve(ev.data.result);
      else p.reject(new Error(ev.data.error ?? 'Error del sandbox'));
    };
    worker.onerror = () => this.kill('El sandbox falló y se reinició.');
    this.worker = worker;
    this.ready = this.call({ type: 'init' }, TIMEOUTS.boot, true).then(() => undefined);
  }

  private kill(reason: string) {
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
    for (const [, p] of this.pending) {
      clearTimeout(p.timer);
      p.reject(new SandboxTimeout(reason));
    }
    this.pending.clear();
  }

  private call(msg: Record<string, unknown>, ms: number, skipReady = false): Promise<unknown> {
    if (!this.worker) this.spawn();
    const send = () =>
      new Promise<unknown>((resolve, reject) => {
        const id = ++this.seq;
        const timer = setTimeout(
          () => this.kill(`La consulta superó el límite de ${Math.round(ms / 1000)} s y se canceló.`),
          ms,
        );
        this.pending.set(id, { resolve, reject, timer });
        this.worker!.postMessage({ id, ...msg });
      });
    return skipReady ? send() : this.ready!.then(send);
  }

  run(setup: string, sql: string): Promise<RunResult> {
    return this.call({ type: 'run', setup, sql }, TIMEOUTS.run) as Promise<RunResult>;
  }

  validate(setups: { id: string; sql: string }[], student: string, reference: string) {
    return this.call({ type: 'validate', setups, student, reference }, TIMEOUTS.validate) as Promise<{
      verdicts: DatasetVerdict[];
      visible: RunResult;
    }>;
  }

  dispose() {
    this.kill('Sandbox cerrado.');
  }
}
