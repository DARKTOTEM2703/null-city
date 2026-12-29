import { useRef, type TextareaHTMLAttributes } from 'react';
import './CodeSymbolBar.css';
const symbols = ['{', '}', '[', ']', '(', ')', ';'] as const;
/** Adds code punctuation at the caret without dismissing a mobile soft keyboard. */
export function CodeSymbolBar({
  value,
  onChange,
  label = 'Símbolos de programación',
  ...textareaProps
}: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> & {
  value: string;
  onChange: (next: string) => void;
  label?: string;
}) {
  const input = useRef<HTMLTextAreaElement>(null),
    selection = useRef<[number, number]>([0, 0]);
  const insert = (symbol: string) => {
    const el = input.current,
      [start, end] = selection.current;
    const next = value.slice(0, start) + symbol + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus({ preventScroll: true });
      const caret = start + symbol.length;
      el.setSelectionRange(caret, caret);
      selection.current = [caret, caret];
    });
  };
  return (
    <div className="code-editor-wrap">
      <textarea
        {...textareaProps}
        ref={input}
        value={value}
        onChange={(e) => {
          selection.current = [e.currentTarget.selectionStart, e.currentTarget.selectionEnd];
          onChange(e.target.value);
        }}
        onSelect={(e) => {
          selection.current = [e.currentTarget.selectionStart, e.currentTarget.selectionEnd];
        }}
      />
      <div className="code-symbol-bar" role="toolbar" aria-label={label}>
        {symbols.map((symbol, i) => (
          <button
            type="button"
            key={`${symbol}-${i}`}
            aria-label={`Insertar ${symbol}`}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => insert(symbol)}
          >
            {symbol}
          </button>
        ))}
      </div>
    </div>
  );
}
