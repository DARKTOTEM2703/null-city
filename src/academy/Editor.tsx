import { useLayoutEffect, useMemo, useRef } from 'react';

const WORDS: Record<string, string> = {
  java: 'abstract|boolean|break|case|catch|char|class|continue|default|do|double|else|enum|extends|final|finally|for|if|implements|instanceof|int|interface|long|new|null|private|protected|public|record|return|static|super|switch|this|throw|throws|true|false|try|var|void|while|yield',
  js: 'async|await|break|case|catch|class|const|continue|default|else|export|extends|false|for|from|function|if|import|in|interface|let|new|null|of|return|super|switch|this|throw|true|try|type|typeof|undefined|while',
  sql: 'AND|AS|ASC|AVG|BETWEEN|BY|COUNT|CREATE|DESC|DISTINCT|FROM|GROUP|HAVING|IN|IS|JOIN|LEFT|LIKE|LIMIT|MAX|MIN|NOT|NULL|OFFSET|ON|OR|ORDER|SELECT|SUM|TABLE|WHERE',
};
/** Colores del código. Un trozo por color, nunca HTML: lo que se escribe sigue siendo texto. */
export function paint(code: string, lang: string): { c: string; t: string }[] {
  const w = WORDS[lang === 'ts' ? 'js' : lang],
    re = new RegExp(
      `(\\/\\/.*|\\/\\*[^]*?\\*\\/|--.*|<!--[^]*?-->${lang === 'yaml' || lang === 'dockerfile' ? '|#.*' : ''})|("(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\\\\\n]|\\\\.)*'|\`(?:[^\`\\\\]|\\\\.)*\`)|(\\b\\d[\\d_.]*\\b)${w ? `|(\\b(?:${w})\\b)` : '|(<\\/?[a-z][\\w-]*|[.#]?[\\w-]+(?=\\s*[{:]))'}`,
      lang === 'sql' ? 'gi' : 'g',
    );
  const out: { c: string; t: string }[] = [];
  let at = 0;
  for (const m of code.matchAll(re)) {
    if (m.index > at) out.push({ c: '', t: code.slice(at, m.index) });
    out.push({ c: m[1] ? 'note' : m[2] ? 'str' : m[3] ? 'num' : 'word', t: m[0] });
    at = m.index + m[0].length;
  }
  if (at < code.length) out.push({ c: '', t: code.slice(at) });
  return out;
}
export const Code = ({ code, lang }: { code: string; lang: string }) => (
  <>
    {paint(code, lang).map((p, i) =>
      p.c ? (
        <span key={i} className={`c-${p.c}`}>
          {p.t}
        </span>
      ) : (
        p.t
      ),
    )}
  </>
);

const KEYS: Record<string, string[]> = {
  code: ['{', '}', '(', ')', '[', ']', ';', '"', '=', '.'],
  sql: ["'", '*', ',', '=', '<', '>', '(', ')', '%', '.'],
  html: ['<', '>', '/', '"', '='],
  css: ['{', '}', ':', ';', '.', '-', '(', ')', '@'],
};
/** Editor chico: colores, números de línea y la línea con error marcada. Tab pone dos espacios; Ctrl+Enter ejecuta. */
export function Editor({
  value,
  lang,
  bad,
  disabled,
  onChange,
  onRun,
  inputRef,
}: {
  value: string;
  lang: string;
  bad?: number;
  disabled?: boolean;
  onChange: (v: string) => void;
  onRun: () => void;
  inputRef: (el: HTMLTextAreaElement | null) => void;
}) {
  const area = useRef<HTMLTextAreaElement | null>(null),
    caret = useRef<number | null>(null),
    back = useRef<HTMLPreElement>(null),
    lines = value.split('\n'),
    colors = useMemo(() => <Code code={`${value}\n`} lang={lang} />, [value, lang]);
  const put = (el: HTMLTextAreaElement, text: string, from = el.selectionStart) => {
    const to = el.selectionEnd,
      next = value.slice(0, from) + text + value.slice(to);
    caret.current = from + text.length;
    onChange(next);
  };
  // El cursor se coloca en el mismo dibujo que el texto: si esperara un cuadro, en un equipo lento la siguiente letra caería en otro lugar.
  useLayoutEffect(() => {
    if (caret.current === null) return;
    area.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [value]);
  return (
    <>
      <div
        className="ac-editor"
        style={{ '--rows': Math.max(4, Math.min(16, lines.length + 1)) } as React.CSSProperties}
      >
        <ol aria-hidden="true">
          {lines.map((_, i) => (
            <li key={i} className={i + 1 === bad ? 'bad' : undefined}>
              {i + 1}
            </li>
          ))}
        </ol>
        <div>
          <pre ref={back} aria-hidden="true">
            {colors}
          </pre>
          <textarea
            ref={(el) => {
              area.current = el;
              inputRef(el);
            }}
            data-testid="ac-code"
            aria-label="Tu código"
            value={value}
            readOnly={disabled}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            wrap="off"
            maxLength={4000}
            onChange={(e) => onChange(e.target.value)}
            onScroll={(e) => {
              const p = back.current;
              if (p) {
                p.style.transform = `translate(${-e.currentTarget.scrollLeft}px,${-e.currentTarget.scrollTop}px)`;
                const ol = e.currentTarget.closest('.ac-editor')!.querySelector('ol')!;
                ol.style.transform = `translateY(${-e.currentTarget.scrollTop}px)`;
              }
            }}
            onKeyDown={(e) => {
              const el = e.currentTarget;
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                onRun();
              } else if (disabled) return;
              else if (e.key === 'Tab' && !e.shiftKey) {
                e.preventDefault();
                put(el, '  ');
              } else if (e.key === 'Enter') {
                e.preventDefault();
                const before = value.slice(0, el.selectionStart),
                  line = before.slice(before.lastIndexOf('\n') + 1);
                put(el, `\n${/^\s*/.exec(line)![0]}${/[{([]\s*$/.test(line) ? '  ' : ''}`);
              } else if (e.key === '}' && /(^|\n) {2,}$/.test(value.slice(0, el.selectionStart))) {
                e.preventDefault();
                put(el, '}', el.selectionStart - 2);
              }
            }}
          />
        </div>
      </div>
      {/* pointerdown sin efecto: el teclado del teléfono no se cierra al tocar un símbolo. */}
      {!disabled && (
        <div className="ac-keys" role="group" aria-label="Símbolos">
          {KEYS[lang === 'sql' || lang === 'html' || lang === 'css' ? lang : 'code'].map((k) => (
            <button
              key={k}
              type="button"
              aria-label={`Escribir ${k}`}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => {
                if (area.current) {
                  area.current.focus();
                  put(area.current, k);
                }
              }}
            >
              {k}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
