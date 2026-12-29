import { useState } from 'react';
import { execute } from './interp/run';
import { checkErrors, runWith } from './java/check';
import { runJava } from './java/client';
import { joined } from './judge';
import type { CodeTask } from './types';

/** Para experimentar: la persona teclea sus datos y ve qué contesta su programa. No cuenta como respuesta. */
export function TryInput({ task, code }: { task: CodeTask; code: string }) {
  const [typed, setTyped] = useState(() => task.cases[0]?.input?.join('\n') ?? ''),
    [out, setOut] = useState<{ text: string; bad?: boolean } | null>(null),
    [busy, setBusy] = useState(false);
  const run = async () => {
    const input = typed.split('\n'),
      r = execute('java', joined(task, code), undefined, input);
    if (!r.error) return setOut({ text: r.out.trimEnd() || 'El programa terminó sin escribir nada.' });
    const mine = {
      text: [r.out.trimEnd(), checkErrors[r.error.thrown ?? ''] ?? r.error.message].filter(Boolean).join('\n'),
      bad: true,
    };
    if (r.error.thrown) return setOut(mine);
    // Puede ser Java correcto que el intérprete no conoce: se le pregunta a javac.
    setBusy(true);
    try {
      setOut((await runWith(task, code, input, runJava)) ?? mine);
    } catch {
      setOut(mine);
    } finally {
      setBusy(false);
    }
  };
  return (
    <details className="ac-try">
      <summary>Prueba con tus datos</summary>
      <label>
        Lo que vas a teclear, un dato por línea
        <textarea
          data-testid="ac-try-input"
          value={typed}
          rows={3}
          maxLength={400}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          onChange={(e) => {
            setTyped(e.target.value);
            setOut(null);
          }}
        />
      </label>
      <button className="ac-javac" data-testid="ac-try-run" disabled={busy || !code.trim()} onClick={() => void run()}>
        {busy ? 'Ejecutando…' : 'Ejecutar'}
      </button>
      {out && (
        <pre className={out.bad ? 'bad' : undefined} role="status" data-testid="ac-try-out">
          {out.text}
        </pre>
      )}
    </details>
  );
}
