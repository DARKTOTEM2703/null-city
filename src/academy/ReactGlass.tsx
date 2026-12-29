import { useEffect, useRef, useState } from 'react';
import { CodeError } from './interp/parse';
import { MiniReact, toHtml, type Net } from './interp/react';
import { Machine, Thrown } from './interp/run';

const BASE = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><style>
*{box-sizing:border-box}body{margin:0;padding:18px;font:18px/1.5 system-ui;background:#101a2b;color:#eef4ff}h1,h2,h3,p,ul{margin:0 0 10px}ul{padding-left:24px}button{min-height:40px;margin:0 8px 8px 0;padding:0 16px;border:0;border-radius:6px;background:#ffd27a;color:#1a1408;font:600 17px system-ui;cursor:pointer}button:disabled{opacity:.45;cursor:default}button:focus-visible,input:focus-visible{outline:3px solid #68ded4;outline-offset:2px}
input:not([type=checkbox]){display:block;width:100%;max-width:320px;min-height:40px;margin:4px 0 12px;padding:0 10px;border:1px solid #7f93b8;border-radius:6px;background:#0a1220;color:#fff;font:inherit}input[type=checkbox]{width:20px;height:20px;margin-right:8px}img{display:inline-block;min-width:60px;min-height:40px;border-radius:6px;background:#2b4a7a}.falla{color:#ffb4a8}</style></head><body></body></html>`;

/** El marco no pide nada a la red: cualquier foto que se escriba se ve como este barco. */
const PHOTO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><path fill="#17335c" d="M0 0h120v80H0z"/><path fill="#2f74a8" d="M0 56h120v24H0z"/><path fill="#ffd27a" d="M22 50h76L86 66H34z"/><path fill="#eef4ff" d="M58 12v34H32zM64 20v26h22z"/></svg>')}`;
const drawn = (html: string) => html.replace(/(<img\b[^>]*?\ssrc=")(?!data:)[^"]*/g, `$1${PHOTO}`);

/** Dibuja el componente mientras se escribe y deja tocarlo. El marco no corre scripts: los clics los atiende el intérprete. */
export function ReactGlass({ code, show, net }: { code: string; show: string; net?: Net }) {
  const frame = useRef<HTMLIFrameElement>(null),
    [ready, setReady] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const doc = frame.current?.contentDocument;
    if (!doc) return;
    let app: MiniReact | null = null,
      last = '';
    const say = (e: unknown) => {
      app = null;
      const p = doc.createElement('p');
      p.className = 'falla';
      p.textContent = e instanceof CodeError || e instanceof Thrown ? e.message : 'Todavía no se puede dibujar.';
      doc.body.replaceChildren(p);
      last = '';
    };
    const paint = () => {
      if (!app) return;
      const html = drawn(toHtml(app.tree, true));
      if (html === last) return;
      last = html;
      const el = doc.activeElement as HTMLInputElement | null,
        at = el?.getAttribute?.('data-p'),
        pos = el?.selectionStart ?? null;
      doc.body.innerHTML = html;
      const back = at
        ? [...doc.querySelectorAll<HTMLInputElement>('[data-p]')].find((x) => x.getAttribute('data-p') === at)
        : null;
      back?.focus({ preventScroll: true });
      if (back && pos !== null)
        try {
          back.setSelectionRange(pos, pos);
        } catch {
          /* las casillas no tienen cursor */
        }
    };
    const guard = (f: () => void) => {
      try {
        f();
        paint();
      } catch (e) {
        say(e);
      }
    };
    const target = (e: Event) => {
      const path = (e.target as Element | null)?.closest?.('[data-p]')?.getAttribute('data-p');
      return app?.all().find((d) => d.path === path);
    };
    const click = (e: Event) => {
      const d = target(e),
        a = (e.target as Element).closest('a');
      if (a) e.preventDefault();
      if (d && !['input', 'textarea', 'select', 'label'].includes(d.tag)) {
        e.preventDefault();
        guard(() => app!.click(d));
      }
    };
    const input = (e: Event) => {
      const d = target(e),
        el = e.target as HTMLInputElement;
      if (!d) return;
      last = '';
      guard(() => {
        app!.fire(d, 'onChange', el.type === 'checkbox' ? { checked: el.checked } : { value: el.value });
      });
    };
    const enter = (e: KeyboardEvent) => {
      const el = e.target as HTMLInputElement;
      if (e.key !== 'Enter' || el.tagName !== 'INPUT') return;
      e.preventDefault();
      const d = target(e),
        form = d && app?.parents(d)?.find((x) => x.tag === 'form');
      if (form) guard(() => app!.submit(form));
    };
    const start = window.setTimeout(() => {
      try {
        const m = new Machine('js');
        app = new MiniReact(m, net);
        m.load(code);
        app.mount(m.eval(show));
        paint();
      } catch (e) {
        say(e);
      }
    }, 280);
    const clock = window.setInterval(() => {
      if (app && !document.hidden) guard(() => app!.advance(100));
    }, 100);
    doc.addEventListener('click', click);
    doc.addEventListener('input', input);
    doc.addEventListener('keydown', enter);
    return () => {
      clearTimeout(start);
      clearInterval(clock);
      doc.removeEventListener('click', click);
      doc.removeEventListener('input', input);
      doc.removeEventListener('keydown', enter);
    };
  }, [ready, code, show, net]);
  return (
    <iframe
      ref={frame}
      title="Tu componente"
      data-testid="ac-glass"
      sandbox="allow-same-origin"
      srcDoc={BASE}
      onLoad={() => setReady(true)}
    />
  );
}
