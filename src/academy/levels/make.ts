// Atajos para escribir niveles sin repetir la forma. Solo arman los objetos de types.ts.
import type { Net } from '../interp/react';
import type {
  BugTask,
  Case,
  CodeTask,
  District,
  GapTask,
  Level,
  OrderTask,
  PickTask,
  SqlTask,
  Task,
  TermTask,
  TraceTask,
  WebTask,
} from '../types';

type Extra = { hints?: string[] };
export const level = (name: string, say: string, text: string, code: string, ...tasks: Task[]) => ({
  name,
  say,
  learn: { text, code },
  tasks,
});
export const district = (
  n: number,
  name: string,
  topic: string,
  hue: number,
  who: District['who'],
  place: string,
  levels: Omit<Level, 'id'>[],
  id = (i: number) => `D${String(n).padStart(2, '0')}-N${i + 1}`,
): District => ({ n, name, topic, hue, who, place, levels: levels.map((l, i) => ({ ...l, id: id(i) })) });
/** Casos: «etiqueta»: «expresión». */
const cases = (c: Record<string, string>): Case[] => Object.entries(c).map(([label, call]) => ({ label, call }));
type CodeMore = Partial<Pick<CodeTask, 'before' | 'after' | 'must' | 'ban' | 'host' | 'hints'>>;
export const java = (
  task: string,
  start: string,
  ref: string,
  c: Record<string, string>,
  win: string,
  more: CodeMore = {},
): CodeTask => ({ k: 'code', lang: 'java', task, start, ref, cases: cases(c), win, ...more });
export const js = (
  task: string,
  start: string,
  ref: string,
  c: Record<string, string>,
  win: string,
  more: CodeMore = {},
): CodeTask => ({ ...java(task, start, ref, c, win, more), lang: 'js' });
/** Componentes de React: «show» es lo que se ve en el cristal; los casos lo tocan con pantalla(...). */
export const react = (
  task: string,
  show: string,
  start: string,
  ref: string,
  c: Record<string, string>,
  win: string,
  more: CodeMore & { net?: Net } = {},
): CodeTask => {
  const { net, ...rest } = more;
  return { ...js(task, start, ref, c, win, rest), react: { show, net } };
};
/** Programas que imprimen: cada ventana es una corrida con lo que alguien teclea. */
export const prints = (
  task: string,
  start: string,
  ref: string,
  c: Record<string, string[]>,
  win: string,
  more: CodeMore = {},
): CodeTask => ({
  k: 'code',
  lang: 'java',
  task,
  start,
  ref,
  cases: Object.entries(c).map(([label, input]) => ({ label, input })),
  win,
  ...more,
});
export const gap = (
  task: string,
  lang: string,
  code: string,
  gaps: (string | RegExp)[][],
  win: string,
  more: Extra = {},
): GapTask => ({ k: 'gap', task, lang, code, gaps, win, ...more });
/** «calls»: lo que se pregunta, tal como se lee en pantalla. */
export const trace = (task: string, code: string, calls: string[], win: string, more: Extra = {}): TraceTask => ({
  k: 'trace',
  lang: 'java',
  task,
  code,
  cases: calls.map((call) => ({ label: call, call })),
  win,
  ...more,
});
/** La primera opción es la correcta; en pantalla salen revueltas. */
export const pick = (task: string, right: string, wrong: [string, string][], win: string, code?: string): PickTask => ({
  k: 'pick',
  task,
  code,
  options: [[right], ...wrong],
  ok: 0,
  win,
});
export const bug = (task: string, lang: string, lines: string, bad: number, miss: string, win: string): BugTask => ({
  k: 'bug',
  task,
  lang,
  lines: lines.split('\n'),
  bad: bad - 1,
  miss,
  win,
});
export const order = (task: string, lines: string[], win: string, more: Extra = {}): OrderTask => ({
  k: 'order',
  task,
  lines,
  win,
  ...more,
});
export const term = (
  task: string,
  steps: [string, RegExp, string, string][],
  win: string,
  more: Extra = {},
): TermTask => ({
  k: 'term',
  task,
  steps: steps.map(([goal, accept, sample, out]) => ({ goal, accept, sample, out })),
  win,
  ...more,
});
export const sql = (
  task: string,
  table: string,
  setups: string[],
  ref: string,
  win: string,
  more: Extra & { start?: string } = {},
): SqlTask => ({ k: 'sql', task, table, setups, ref, win, ...more });
export const web = (
  task: string,
  edit: 'html' | 'css',
  html: string,
  css: string,
  ref: string,
  checks: WebTask['checks'],
  win: string,
  more: Extra & { width?: number } = {},
): WebTask => ({ k: 'web', task, edit, html, css, ref, checks, win, ...more });
