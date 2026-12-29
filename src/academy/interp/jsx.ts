// JSX a llamadas h(...), antes de leer el código. Recorre letra por letra, respeta textos y comentarios, y conserva los saltos de línea
// para que los errores sigan señalando la línea que se escribió.
import { CodeError, tick } from './parse';

const lineAt = (s: string, i: number) => s.slice(0, i).split('\n').length;
export function jsx(src: string): string {
  if (!/<[A-Za-z>]/.test(src)) return src;
  let i = 0;
  const fail = (m: string, at = i): never => {
    throw new CodeError(m, lineAt(src, at));
  };
  /** Copia un texto o comentario completo. Null si aquí no empieza ninguno. */
  const literal = (): string | null => {
    const c = src[i],
      from = i;
    if (src.startsWith('//', i)) {
      while (i < src.length && src[i] !== '\n') i++;
      return src.slice(from, i);
    }
    if (src.startsWith('/*', i)) {
      const e = src.indexOf('*/', i + 2);
      i = e < 0 ? src.length : e + 2;
      return src.slice(from, i);
    }
    if (c !== '"' && c !== "'" && c !== '`') return null;
    if (c === '`') {
      i = tick(src, i + 1) + 1;
      return src.slice(from, i);
    }
    i++;
    while (i < src.length && src[i] !== c && src[i] !== '\n') i += src[i] === '\\' ? 2 : 1;
    i++;
    return src.slice(from, i);
  };
  /** Código normal hasta la llave que cierra (sin incluirla) o el final. */
  const code = (inside: boolean): string => {
    let out = '',
      depth = 0;
    const from = i;
    while (i < src.length) {
      const lit = literal();
      if (lit !== null) {
        out += lit;
        continue;
      }
      const c = src[i];
      if (inside && c === '}' && !depth) return out;
      if (c === '{') depth++;
      if (c === '}') depth--;
      if (c === '<' && /[A-Za-z>]/.test(src[i + 1] ?? '')) {
        const before = out.replace(/\/\*[^]*?\*\/|\/\/.*$/gm, '').trimEnd();
        if (!before || /[(,=?:&|{}[;>]$/.test(before) || /\b(return|default)$/.test(before)) {
          out += element();
          continue;
        }
      }
      out += c;
      i++;
    }
    if (inside) fail('Una llave { del JSX se quedó sin cerrar.', from);
    return out;
  };
  const space = () => {
    let s = '';
    for (;;) {
      if (/\s/.test(src[i] ?? '')) s += src[i++] === '\n' ? '\n' : '';
      else return s;
    }
  };
  const word = (re: RegExp) => {
    const m = re.exec(src.slice(i));
    if (!m) return '';
    i += m[0].length;
    return m[0];
  };
  const element = (): string => {
    const start = i;
    i++;
    const tag = word(/^[A-Za-z][\w.]*/);
    let nl = space();
    const props: string[] = [];
    while (src[i] !== '>' && !src.startsWith('/>', i)) {
      if (i >= src.length) fail(`La etiqueta <${tag}> se quedó a medias. Le falta >.`, start);
      if (src[i] === '{') {
        i++;
        const spread = code(true).trim();
        i++;
        if (!spread.startsWith('...')) fail('Entre las propiedades solo va {...objeto}.');
        props.push(nl + spread);
        nl = space();
        continue;
      }
      const name = word(/^[A-Za-z_][\w:-]*/);
      if (!name) fail(`No entiendo «${src[i]}» dentro de <${tag}>.`);
      const key = JSON.stringify(name);
      space();
      if (src[i] !== '=') {
        props.push(`${nl}${key}: true`);
        nl = space();
        continue;
      }
      i++;
      space();
      if (src[i] === '{') {
        i++;
        props.push(`${nl}${key}: (${code(true)})`);
        i++;
      } else if (src[i] === '"' || src[i] === "'") {
        const q = src[i],
          e = src.indexOf(q, i + 1);
        if (e < 0) fail(`El valor de ${name} se quedó sin cerrar comillas.`);
        props.push(`${nl}${key}: ${JSON.stringify(src.slice(i + 1, e))}`);
        i = e + 1;
      } else fail(`El valor de ${name} va entre comillas o entre llaves.`);
      nl = space();
    }
    const type = !tag ? '"$grupo"' : /^[a-z]/.test(tag) && !tag.includes('.') ? JSON.stringify(tag) : tag,
      head = `h(${type}, {${props.join(', ')}${nl}}`;
    if (src.startsWith('/>', i)) {
      i += 2;
      return `${head})`;
    }
    i++;
    const kids: string[] = [];
    for (;;) {
      if (i >= src.length) fail(`A <${tag}> le falta su cierre </${tag}>.`, start);
      if (src.startsWith('</', i)) {
        const at = i;
        i += 2;
        space();
        const close = word(/^[A-Za-z][\w.]*/);
        space();
        if (close !== tag) fail(`Se abrió <${tag}> pero se cierra </${close}>.`, at);
        if (src[i] !== '>') fail(`Al cierre </${tag} le falta >.`, at);
        i++;
        return `${head}${kids.map((k) => `, ${k}`).join('')})`;
      }
      if (src[i] === '<') {
        kids.push(element());
        continue;
      }
      if (src[i] === '{') {
        i++;
        const e = code(true);
        i++;
        const bare = e.replace(/\/\*[^]*?\*\//g, '').trim();
        kids.push(bare ? `(${e})` : `null${'\n'.repeat(e.split('\n').length - 1)}`);
        continue;
      }
      const from = i;
      while (i < src.length && src[i] !== '<' && src[i] !== '{') {
        if (src[i] === '}') fail('Hay una } suelta en el texto.');
        i++;
      }
      const raw = src.slice(from, i),
        lines = raw.split('\n'),
        text = lines
          .map((l, n) => (n ? l.trimStart() : l))
          .map((l, n) => (n < lines.length - 1 ? l.trimEnd() : l))
          .filter(Boolean)
          .join(' ');
      kids.push(`${text ? JSON.stringify(text) : 'null'}${'\n'.repeat(lines.length - 1)}`);
    }
  };
  return code(false);
}
