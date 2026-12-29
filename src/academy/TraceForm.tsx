import type { Light } from './judge';
import { Code } from './Editor';
import type { TraceTask } from './types';

type Props = {
  task: TraceTask;
  values: string[];
  lights?: Light[];
  solved: boolean;
  onChange: (values: string[]) => void;
  onRun: () => void;
  inputRef: (el: HTMLInputElement | null) => void;
};
/** El código a la vista y una respuesta por caso. */
export function TraceForm({ task, values, lights, solved, onChange, onRun, inputRef }: Props) {
  return (
    <form
      className="ac-trace"
      onSubmit={(e) => {
        e.preventDefault();
        onRun();
      }}
    >
      <pre className="ac-given" aria-label="El código">
        <Code code={task.code} lang={task.lang} />
      </pre>
      {task.cases.map((c, i) => (
        <label key={c.label}>
          <code>{c.label}</code>
          <input
            ref={i ? undefined : inputRef}
            data-testid={`ac-trace-${i}`}
            aria-label={`Qué da ${c.label}`}
            className={lights ? (lights[i].on ? 'ok' : 'no') : undefined}
            readOnly={solved}
            value={values[i] ?? ''}
            placeholder="¿Qué da?"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            maxLength={60}
            onChange={(e) => onChange(task.cases.map((_, j) => (j === i ? e.target.value : (values[j] ?? ''))))}
          />
        </label>
      ))}
      <button type="submit" hidden />
    </form>
  );
}
