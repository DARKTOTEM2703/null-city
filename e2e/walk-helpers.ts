import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

/** Camina con el teclado hasta una zona, rodeando muebles. */
type R = { x: number; y: number; w: number; h: number };
const layer = (file: string, name: string) =>
  JSON.parse(readFileSync(file, 'utf8'))
    .layers.find((l: { name: string }) => l.name === name)
    .objects.map((o: any) => ({ name: o.name, x: o.x, y: o.y, w: o.width, h: o.height })) as (R & { name: string })[];
const H = 'src/game/apartment-map.json',
  S = 'src/game/boot-street-map.json';
const crates = [
  [334, 326],
  [455, 320],
  [559, 327],
  [343, 395],
  [444, 391],
  [566, 394],
];
const doors = [0, 1, 2, 3, 4].map((i) => [304 + i * 73, i % 2 ? 284 : 274]);
const scenes = {
  home: { b: [22, 878, 108, 470], block: layer(H, 'collision'), zones: layer(H, 'interactions') },
  /** La sala con las puertas de «La sesión abierta». */
  doors: {
    b: [22, 878, 108, 470],
    block: [...layer(H, 'collision'), ...doors.map((d) => ({ x: d[0] - 17, y: d[1] - 7, w: 34, h: 8 }))],
    zones: [
      ...doors.map((d, i) => ({ name: `session-${i + 1}`, x: d[0] - 34, y: d[1] - 16, w: 68, h: 46 })),
      ...layer(H, 'interactions'),
    ],
  },
  city: { b: [30, 862, 205, 345], block: layer(S, 'collision'), zones: layer(S, 'interactions') },
  /** La azotea con los drones y la calle con las pisadas (src/security/stage.ts). */
  drones: {
    b: [105, 800, 150, 440],
    block: [
      { x: 130, y: 75, w: 195, h: 125 },
      { x: 595, y: 110, w: 200, h: 105 },
    ],
    zones: [
      ...[
        [240, 345],
        [350, 300],
        [455, 350],
        [560, 300],
        [670, 345],
      ].map(([x, y], i) => ({ name: `session-${i + 1}`, x: x - 10, y: y - 16, w: 20, h: 46 })),
      { name: 'radio', x: 232, y: 200, w: 104, h: 46 },
    ],
  },
  traces: {
    b: [30, 862, 205, 345],
    block: layer(S, 'collision'),
    zones: [
      ...[
        [620, 310],
        [700, 250],
        [215, 315],
        [560, 245],
        [340, 280],
      ].map(([x, y], i) => ({ name: `session-${i + 1}`, x: x - 34, y: y - 16, w: 68, h: Math.min(46, 345 - y + 16) })),
      ...layer(S, 'interactions'),
    ],
  },
  cafe: {
    b: [85, 815, 255, 462],
    block: [
      { x: 85, y: 328, w: 130, h: 112 },
      { x: 665, y: 328, w: 150, h: 112 },
      ...crates.map((c) => ({ x: c[0] - 18, y: c[1] - 8, w: 36, h: 10 })),
    ],
    zones: [
      { name: 'tia', x: 530, y: 255, w: 118, h: 45 },
      { name: 'exit', x: 365, y: 422, w: 130, h: 40 },
      ...crates.map((c, i) => ({ name: `crate-${i + 1}`, x: c[0] - 34, y: c[1] - 16, w: 68, h: 40 })),
      { name: 'console', x: 652, y: 255, w: 96, h: 50 },
    ],
  },
};
export type Place = keyof typeof scenes;
const outside = (w: Place) => w === 'city' || w === 'traces';
const pos = async (p: Page, where: Place) =>
  (await p
    .locator(outside(where) ? '.game' : '.apartment-phaser')
    .getAttribute(outside(where) ? 'data-player-position' : 'data-home-local-position'))!
    .split(',')
    .map(Number);

export async function walkTo(p: Page, where: Place, target: string) {
  const sc = scenes[where],
    z = sc.zones.find((q) => q.name === target)!,
    G = 8;
  const blocked = (x: number, y: number) =>
    x < sc.b[0] ||
    x > sc.b[1] ||
    y < sc.b[2] ||
    y > sc.b[3] ||
    sc.block.some((r: R) => x + 15 > r.x && x - 15 < r.x + r.w && y + 8 > r.y && y - 9 < r.y + r.h);
  const inZone = (x: number, y: number) => x >= z.x + 6 && x <= z.x + z.w - 6 && y >= z.y + 4 && y <= z.y + z.h - 4;
  // La escena publica la posición cuando termina de cargar; en un equipo ocupado tarda más que la interfaz.
  await p.waitForFunction(
    ([sel, at]) => document.querySelector(sel)?.hasAttribute(at),
    outside(where) ? ['.game', 'data-player-position'] : ['.apartment-phaser', 'data-home-local-position'],
    { timeout: 20000 },
  );
  for (let tries = 0; tries < 60; tries++) {
    const near = await p
      .locator(outside(where) ? '.game' : '.apartment-phaser')
      .getAttribute(outside(where) ? 'data-nearby-interaction' : 'data-home-nearby-target');
    if (near === target) return;
    const [x, y] = await pos(p, where),
      start = [Math.round(x / G), Math.round(y / G)],
      prev = new Map<string, string>([[start.join(), '']]),
      q = [start];
    let end = '';
    while (q.length) {
      const [cx, cy] = q.shift()!;
      if (inZone(cx * G, cy * G)) {
        end = `${cx},${cy}`;
        break;
      }
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const k = `${cx + dx},${cy + dy}`;
        if (!prev.has(k) && !blocked((cx + dx) * G, (cy + dy) * G)) {
          prev.set(k, `${cx},${cy}`);
          q.push([cx + dx, cy + dy]);
        }
      }
    }
    if (!end) throw new Error(`sin ruta a ${target} en ${where} desde ${x},${y}`);
    const path = [end];
    while (prev.get(path[0])) path.unshift(prev.get(path[0])!);
    if (path.length < 2) {
      // Por redondeo puede faltar menos de un píxel: un paso corto hacia el centro de la zona.
      const ox = z.x + z.w / 2 - x,
        oy = z.y + z.h / 2 - y,
        k = Math.abs(oy) / z.h > Math.abs(ox) / z.w ? (oy > 0 ? 's' : 'w') : ox > 0 ? 'd' : 'a';
      await p.keyboard.down(k);
      await p.waitForTimeout(60);
      await p.keyboard.up(k);
      await p.waitForTimeout(60);
      continue;
    }
    const [ax, ay] = path[0].split(',').map(Number),
      [bx, by] = path[1].split(',').map(Number);
    let run = 1;
    while (run + 1 < path.length) {
      const [c, d] = path[run + 1].split(',').map(Number),
        [e, f] = path[run].split(',').map(Number);
      if (c - e !== bx - ax || d - f !== by - ay) break;
      run++;
    }
    const key = bx > ax ? 'd' : bx < ax ? 'a' : by > ay ? 's' : 'w';
    await p.keyboard.down(key);
    await p.waitForTimeout(Math.max(45, ((run * G) / 0.12) * 0.85));
    await p.keyboard.up(key);
    await p.waitForTimeout(50);
  }
  await p.screenshot({ path: 'artifacts/story/atorado.png' });
  throw new Error(
    `no llegó a ${target}: ${await pos(p, where)} foco ${await p.evaluate(() => document.activeElement?.tagName + '.' + document.activeElement?.className)}`,
  );
}
