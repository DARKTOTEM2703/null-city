// Un nivel de los distritos: algo pasa, un ejemplo corto y dos retos. Todo son datos; judge.ts decide si algo sirve.
import type { Lang } from './interp/parse';
import type { Net } from './interp/react';

type Base = {
  /** Qué hay que hacer, sin rodeos. */ task: string;
  hints?: string[];
  /** Lo que cambia en la ciudad al lograrlo. */ win: string;
};
export type Case = {
  /** Nombre corto de la ventana. */ label: string;
  /** Expresión que se evalúa después del código. */ call?: string;
  /** Lo que se teclea en la consola. */ input?: string[];
};
/** Escribir código de verdad. La respuesta esperada sale de correr «ref», nunca de un texto copiado. */
export type CodeTask = Base & {
  k: 'code';
  lang: Lang;
  before?: string;
  start: string;
  after?: string;
  ref: string;
  cases: Case[];
  /** Lo que el código debe usar, con su razón. */ must?: [RegExp, string][];
  ban?: [RegExp, string][];
  host?: Record<string, unknown>;
  /** Con React: qué se dibuja en el cristal mientras se escribe, y lo que contesta «pedir». */ react?: {
    show: string;
    net?: Net;
  };
};
/** Preguntarle a una base. «setups»: la que se ve y otras para que no sirva copiar. */
export type SqlTask = Base & { k: 'sql'; setups: string[]; table: string; ref: string; start?: string };
/** Página pequeña: se dibuja de verdad y se mide. */
export type WebTask = Base & {
  k: 'web';
  html: string;
  css?: string;
  edit: 'html' | 'css';
  ref: string;
  width?: number;
  checks: { label: string; ok: (doc: Document, win: Window) => boolean }[];
};
/** Completar huecos ___ ; cada uno acepta varias formas. */
export type GapTask = Base & { k: 'gap'; lang: string; code: string; gaps: (string | RegExp)[][] };
/** Seguir el código con la vista y escribir qué da cada caso. Lo correcto sale de ejecutarlo. */
export type TraceTask = Base & { k: 'trace'; lang: Lang; code: string; cases: { label: string; call: string }[] };
export type OrderTask = Base & { k: 'order'; /** En el orden correcto. */ lines: string[] };
export type PickTask = Base & {
  k: 'pick';
  code?: string;
  options: [string, string?][];
  /** Índice de la correcta. */ ok: number;
};
/** Tocar la línea que está mal. */
export type BugTask = Base & { k: 'bug'; lang: string; lines: string[]; bad: number; miss: string };
/** Consola de juguete: cada paso acepta varias formas del mismo comando. */
export type TermTask = Base & { k: 'term'; steps: { goal: string; accept: RegExp; sample: string; out: string }[] };
export type Task = CodeTask | SqlTask | WebTask | GapTask | TraceTask | OrderTask | PickTask | BugTask | TermTask;

export type Level = {
  id: string;
  name: string;
  /** Qué está pasando en el distrito. */ say: string;
  learn: { text: string; code: string };
  tasks: Task[];
  /** Lenguaje del ejemplo cuando no se deduce del distrito. */ lang?: 'java' | 'js' | 'sql';
};
export type District = {
  n: number;
  name: string;
  /** Qué es este lugar y qué se apagó. */ place: string;
  topic: string;
  hue: number;
  /** Quién cuenta la historia. */ who: 'bit' | 'nova' | 'tia' | 'eco';
  levels: Level[];
};
