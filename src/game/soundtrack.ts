// Música y ambiente de cada lugar, compuestos por datos y tocados con WebAudio: nada que descargar ni licenciar.
// Un solo contexto para todo el juego. Los navegadores piden un gesto antes de sonar: por eso «wake» va en un clic o tecla.
export type Theme = 'title' | 'home' | 'city' | 'cafe' | 'roof' | 'balcony' | 'awake';
type Score = {
  bpm: number;
  wave: OscillatorType;
  /** Acordes, uno por compás. */ chords: number[][];
  /** Ocho corcheas por compás; 0 es silencio. */ lead: number[];
  rain: number;
};
export const SCORES: Record<Theme, Score> = {
  title: {
    bpm: 58,
    wave: 'sine',
    chords: [
      [45, 52, 60],
      [41, 48, 57],
      [43, 50, 59],
      [40, 47, 55],
    ],
    lead: [0, 0, 76, 0, 0, 72, 0, 0, 0, 0, 69, 0, 0, 0, 0, 0, 0, 0, 71, 0, 0, 74, 0, 0, 0, 0, 67, 0, 0, 0, 0, 0],
    rain: 0.5,
  },
  home: {
    bpm: 66,
    wave: 'sine',
    chords: [
      [45, 52, 59],
      [41, 48, 57],
      [48, 55, 64],
      [43, 50, 59],
    ],
    lead: [69, 0, 72, 0, 76, 0, 0, 74, 72, 0, 0, 69, 0, 0, 0, 0, 67, 0, 72, 0, 76, 0, 79, 0, 74, 0, 0, 71, 0, 0, 0, 0],
    rain: 0.35,
  },
  city: {
    bpm: 72,
    wave: 'triangle',
    chords: [
      [38, 45, 53],
      [38, 45, 52],
      [34, 41, 50],
      [36, 43, 52],
    ],
    lead: [0, 0, 0, 62, 0, 0, 65, 0, 0, 69, 0, 0, 0, 0, 64, 0, 0, 0, 0, 65, 0, 0, 62, 0, 0, 0, 60, 0, 0, 0, 0, 0],
    rain: 1,
  },
  cafe: {
    bpm: 88,
    wave: 'triangle',
    chords: [
      [41, 57, 60, 64],
      [38, 57, 60, 65],
      [43, 55, 59, 65],
      [36, 55, 59, 64],
    ],
    lead: [
      72, 0, 76, 77, 0, 76, 0, 72, 0, 69, 0, 72, 0, 0, 0, 0, 71, 0, 74, 77, 0, 74, 0, 71, 0, 67, 0, 0, 72, 0, 0, 0,
    ],
    rain: 0.15,
  },
  roof: {
    bpm: 60,
    wave: 'sine',
    chords: [
      [40, 47, 55, 62],
      [36, 43, 52, 59],
      [45, 52, 60, 67],
      [38, 45, 54, 61],
    ],
    lead: [0, 0, 79, 0, 0, 0, 78, 0, 74, 0, 0, 0, 0, 0, 71, 0, 0, 0, 72, 0, 0, 0, 76, 0, 74, 0, 0, 0, 0, 0, 0, 0],
    rain: 0.9,
  },
  balcony: {
    bpm: 60,
    wave: 'sine',
    chords: [
      [41, 48, 57, 64],
      [43, 50, 59, 62],
      [40, 47, 55, 62],
      [45, 52, 60, 64],
    ],
    lead: [0, 76, 0, 0, 72, 0, 0, 0, 0, 74, 0, 0, 71, 0, 0, 0, 0, 71, 0, 0, 67, 0, 0, 0, 0, 72, 0, 69, 0, 0, 0, 0],
    rain: 0.6,
  },
  // La misma melodía de la calle, en tono mayor y con menos lluvia.
  awake: {
    bpm: 80,
    wave: 'triangle',
    chords: [
      [38, 45, 54, 57],
      [43, 50, 59, 62],
      [45, 52, 61, 64],
      [38, 45, 54, 57],
    ],
    lead: [0, 0, 0, 74, 0, 0, 78, 0, 81, 0, 0, 78, 0, 0, 79, 0, 0, 0, 0, 76, 0, 0, 73, 0, 74, 0, 0, 0, 0, 0, 0, 0],
    rain: 0.4,
  },
};
export type Cue = 'door' | 'paper' | 'step' | 'tick' | 'alarm';
type Volumes = { masterVolume: number; musicVolume: number; effectsVolume: number; ambientVolume: number };
/** Cada control va de 0 a 100; el general multiplica a los demás. */
export const levels = (v: Volumes) => {
  const m = v.masterVolume / 100;
  return { music: (m * v.musicVolume) / 100, rain: (m * v.ambientVolume) / 100, cue: (m * v.effectsVolume) / 100 };
};
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const KEY = 'nullcity:music';
const LOOKAHEAD = 0.6;

let ctx: AudioContext | null = null,
  music: GainNode,
  rain: GainNode,
  cues: GainNode,
  timer: number | undefined;
let theme: Theme = 'title',
  next = 0,
  at = 0,
  level = levels({ masterVolume: 70, musicVolume: 45, effectsVolume: 70, ambientVolume: 45 });

export const musicWanted = () => {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
};
export const musicPlaying = () => timer !== undefined;

function note(
  f: number,
  start: number,
  length: number,
  gain: number,
  type: OscillatorType,
  out: AudioNode,
  soft = 0.03,
) {
  const o = ctx!.createOscillator(),
    g = ctx!.createGain();
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + soft);
  g.gain.exponentialRampToValueAtTime(0.0001, start + length);
  o.connect(g).connect(out);
  o.onended = () => {
    o.disconnect();
    g.disconnect();
  };
  o.start(start);
  o.stop(start + length + 0.05);
}
function noise() {
  const buffer = ctx!.createBuffer(1, ctx!.sampleRate * 2, ctx!.sampleRate),
    data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx!.createBufferSource();
  source.buffer = buffer;
  return source;
}
function ready(): boolean {
  if (ctx) return true;
  if (!window.AudioContext) return false;
  try {
    ctx = new AudioContext();
    [music, rain, cues] = [0, 0, level.cue].map((v) => {
      const g = ctx!.createGain();
      g.gain.value = v;
      g.connect(ctx!.destination);
      return g;
    });
    const drops = noise(),
      filter = ctx.createBiquadFilter();
    drops.loop = true;
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    drops.connect(filter).connect(rain);
    drops.start();
    document.addEventListener('visibilitychange', () => void (document.hidden ? ctx!.suspend() : ctx!.resume()));
    return true;
  } catch {
    return false;
  }
}
function mix() {
  if (!ctx) return;
  const on = musicPlaying(),
    t = ctx.currentTime;
  music.gain.setTargetAtTime(on ? level.music : 0, t, 0.4);
  rain.gain.setTargetAtTime(on ? level.rain * SCORES[theme].rain * 0.09 : 0, t, 0.8);
  cues.gain.setTargetAtTime(level.cue, t, 0.05);
}
function schedule() {
  if (!ctx || ctx.state !== 'running') return;
  // Tras una pausa larga se retoma desde ahora, sin tocar de golpe lo atrasado.
  if (at < ctx.currentTime) at = ctx.currentTime + 0.05;
  while (at < ctx.currentTime + LOOKAHEAD) {
    const s = SCORES[theme],
      eighth = 30 / s.bpm,
      step = next % s.lead.length;
    if (step % 8 === 0)
      for (const n of s.chords[(step / 8) % s.chords.length])
        note(hz(n), at, eighth * 8.6, 0.05, 'sine', music, eighth * 1.5);
    if (s.lead[step]) note(hz(s.lead[step]), at, eighth * 3.2, 0.07, s.wave, music);
    next++;
    at += eighth;
  }
}
export function startMusic() {
  try {
    localStorage.setItem(KEY, 'on');
  } catch {
    /* solo dura esta visita */
  }
  if (!ready()) return false;
  void ctx!.resume();
  if (timer === undefined) {
    timer = window.setInterval(schedule, 200);
    next = 0;
    at = 0;
  }
  mix();
  schedule();
  return true;
}
export function stopMusic(remember = true) {
  if (remember)
    try {
      localStorage.setItem(KEY, 'off');
    } catch {
      /* solo dura esta visita */
    }
  clearInterval(timer);
  timer = undefined;
  mix();
}
export function setTheme(t: Theme) {
  if (t === theme) return;
  theme = t;
  next = 0;
  mix();
}
export function setVolumes(v: Volumes) {
  level = levels(v);
  mix();
}

/** Una luz que se enciende: cada una suena un poco más arriba que la anterior. */
export function playLight(step: number, delay = 0) {
  if (level.cue <= 0 || !ready()) return;
  void ctx!.resume();
  note(
    hz(69 + [0, 2, 4, 7, 9, 12, 14, 16][Math.min(step, 7)]),
    ctx!.currentTime + 0.01 + delay,
    0.35,
    0.06,
    'triangle',
    cues,
    0.008,
  );
}
/** Efectos cortos. Solo suenan después de un gesto de quien juega. */
export function playCue(cue: Cue) {
  if (level.cue <= 0 || !ready()) return;
  void ctx!.resume();
  const t = ctx!.currentTime + 0.01;
  const hush = (from: number, length: number, gain: number) => {
    const s = noise(),
      f = ctx!.createBiquadFilter(),
      g = ctx!.createGain();
    f.type = 'bandpass';
    f.frequency.value = from;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    s.connect(f).connect(g).connect(cues);
    s.start(t);
    s.stop(t + length);
    s.onended = () => {
      s.disconnect();
      f.disconnect();
      g.disconnect();
    };
  };
  if (cue === 'door') {
    note(98, t, 0.22, 0.12, 'triangle', cues, 0.005);
    note(147, t + 0.09, 0.2, 0.07, 'triangle', cues, 0.005);
  } else if (cue === 'paper') {
    hush(3200, 0.16, 0.09);
    note(1046, t, 0.12, 0.03, 'sine', cues, 0.005);
  } else if (cue === 'step') {
    hush(420, 0.12, 0.25);
    note(392, t + 0.03, 0.3, 0.05, 'sine', cues, 0.01);
  } else if (cue === 'tick') note(1320, t, 0.035, 0.035, 'square', cues, 0.002);
  else for (let i = 0; i < 6; i++) note(i % 2 ? 988 : 1319, t + i * 0.09, 0.14, 0.05, 'triangle', cues, 0.004);
}
