// Habla con el proceso aislado de Java. Se descarga la primera vez que hace falta y se apaga solo para devolver la memoria.
import type { RealResult } from './check';

const URL_ = '/java/v1/worker.js',
  WAIT = { load: 90000, compile: 30000, run: 5000 },
  IDLE = 120000;
export class JavaStopped extends Error {
  constructor(public why: 'loop' | 'unavailable') {
    super(why);
  }
}
let worker: Worker | null = null,
  ready = false,
  idle = 0,
  line: Promise<unknown> = Promise.resolve();
const stop = () => {
  worker?.terminate();
  worker = null;
  ready = false;
};

/** Sin que nadie lo pida solo se descarga si no estorba: ni ahorro de datos ni equipos con poca memoria. */
export function javaIsEasy(): boolean {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return (
    typeof Worker !== 'undefined' &&
    typeof WebAssembly !== 'undefined' &&
    !n.connection?.saveData &&
    (n.deviceMemory ?? 8) >= 4
  );
}
function once(source: string, cases: number): Promise<RealResult> {
  clearTimeout(idle);
  return new Promise<RealResult>((ok, no) => {
    let clock = 0;
    const end = (f: () => void, kill = false) => {
      clearTimeout(clock);
      if (kill) stop();
      else idle = window.setTimeout(stop, IDLE);
      f();
    };
    const wait = (ms: number, why: 'loop' | 'unavailable') => {
      clearTimeout(clock);
      clock = window.setTimeout(() => end(() => no(new JavaStopped(why)), true), ms);
    };
    try {
      worker ??= new Worker(URL_);
    } catch {
      no(new JavaStopped('unavailable'));
      return;
    }
    wait(ready ? WAIT.compile : WAIT.load, 'unavailable');
    worker.onerror = () => end(() => no(new JavaStopped('unavailable')), true);
    worker.onmessage = ({ data }) => {
      if (data.at === 'ready') {
        ready = true;
        wait(WAIT.compile, 'unavailable');
      } else if (data.at === 'compiled') wait(WAIT.run, 'loop');
      else if (data.at === 'done') end(() => ok(data.result));
      else end(() => no(new JavaStopped('unavailable')), true);
    };
    worker.postMessage({ source, cases });
  });
}
/** Uno a la vez, en orden. */
export function runJava(source: string, cases: number): Promise<RealResult> {
  const r = line.then(() => once(source, cases));
  line = r.catch(() => undefined);
  return r;
}
