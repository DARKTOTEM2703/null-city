import type { Preferences } from './SettingsPanel';

let context: AudioContext | null = null;

/** Tiny local confirmation sound; created only from a player's direct interaction. */
export function playInteractionCue(preferences?: Pick<Preferences, 'masterVolume' | 'effectsVolume'>): void {
  const volume = ((preferences?.masterVolume ?? 70) / 100) * ((preferences?.effectsVolume ?? 70) / 100);
  if (volume <= 0) return;
  const Audio = window.AudioContext;
  if (!Audio) return;
  try {
    context ??= new Audio();
    const current = context;
    const play = () => {
      if (current.state !== 'running') return;
      const oscillator = current.createOscillator(),
        gain = current.createGain(),
        now = current.currentTime;
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(620, now);
      oscillator.frequency.exponentialRampToValueAtTime(880, now + 0.075);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.035 * volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      oscillator.connect(gain).connect(current.destination);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
      oscillator.start(now);
      oscillator.stop(now + 0.12);
    };
    if (context.state === 'suspended')
      void context
        .resume()
        .then(play)
        .catch(() => {});
    else play();
  } catch {
    /* The game remains playable when audio is unavailable. */
  }
}

/** Tres notas que suben: algo se resolvió. */
export function playSuccessCue(preferences?: Pick<Preferences, 'masterVolume' | 'effectsVolume'>): void {
  const volume = ((preferences?.masterVolume ?? 70) / 100) * ((preferences?.effectsVolume ?? 70) / 100);
  if (volume <= 0 || !window.AudioContext) return;
  try {
    context ??= new AudioContext();
    const current = context;
    void current.resume();
    [523.25, 659.25, 783.99].forEach((frequency, i) => {
      const o = current.createOscillator(),
        g = current.createGain(),
        at = current.currentTime + i * 0.09;
      o.type = 'triangle';
      o.frequency.value = frequency;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.05 * volume, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);
      o.connect(g).connect(current.destination);
      o.start(at);
      o.stop(at + 0.34);
    });
  } catch {
    /* el sonido es opcional */
  }
}
