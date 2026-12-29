import { describe, expect, it } from 'vitest';
import {
  SCENES,
  STORY_STEPS,
  afterScene,
  autoScene,
  guideFor,
  sceneForTarget,
  type SceneId,
  type StoryStep,
  type Where,
} from './chapter1';
import { ZONES, WALK_AREAS, STREET_AREA, blockedAt } from '../game/walkAreas';

const PLACES: Where[] = ['home', 'city', 'cafe', 'roof', 'balcony'];
const DOORS: Record<string, Where> = { door: 'city', exit: 'city', 'cafe-door': 'cafe', 'home-door': 'home' };

/** Juega el capítulo siguiendo solo la flecha, desde un paso y un lugar dados. */
function play(step: StoryStep, where: Where) {
  const seen: string[] = [];
  for (let i = 0; i < 40; i++) {
    seen.push(`${step}@${where}`);
    if (step === 'end') return seen;
    const auto = autoScene(step);
    if (auto) {
      step = afterScene(auto);
      continue;
    }
    const guide = guideFor(step, where);
    if (!guide) throw new Error(`sin objetivo en ${step}@${where}`);
    if (DOORS[guide.target]) {
      where = DOORS[guide.target];
      continue;
    }
    if (step === 'vault' && guide.target === 'tia') {
      step = 'clue';
      continue;
    } // misión SQL resuelta
    const scene = sceneForTarget(step, guide.target);
    if (!scene) throw new Error(`el objetivo ${guide.target} no hace nada en ${step}`);
    step = afterScene(scene);
  }
  throw new Error(`bucle: ${seen.join(' → ')}`);
}

describe('capítulo 1', () => {
  it('no hay callejones sin salida desde ningún paso ni lugar', () => {
    for (const step of STORY_STEPS.filter((s) => s !== 'done'))
      for (const where of PLACES) expect(play(step, where).at(-1), `${step}@${where}`).toMatch(/^end@/);
  });
  it('cada flecha apunta a una zona real y alcanzable de esa escena', () => {
    for (const step of STORY_STEPS)
      for (const where of PLACES) {
        const guide = guideFor(step, where);
        if (!guide) continue;
        const zone = ZONES[where].find((z) => z.name === guide.target);
        expect(zone, `${guide.target} en ${where}`).toBeTruthy();
        const area = where === 'city' ? STREET_AREA : WALK_AREAS[where];
        let ok = false;
        for (let x = zone!.x; x <= zone!.x + zone!.w; x += 4)
          for (let y = zone!.y; y <= zone!.y + zone!.h; y += 4) ok ||= !blockedAt(area, x, y);
        expect(ok, `${guide.target} transitable`).toBe(true);
      }
  });
  it('los diálogos son cortos', () => {
    for (const id of Object.keys(SCENES) as SceneId[]) {
      expect(SCENES[id].length).toBeLessThanOrEqual(5);
      for (const l of SCENES[id]) expect(l.text.length, l.text).toBeLessThanOrEqual(120);
    }
  });
});
