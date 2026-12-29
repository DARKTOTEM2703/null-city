// Objetos de una parada en el piso: puertas, drones o pisadas. Mismo código para interiores y calle.
import Phaser from 'phaser';
import doorsSheet from '../assets/nullcity-doors.png';
import dronesSheet from '../assets/nullcity-drones.png';
import tracesSheet from '../assets/nullcity-traces.png';
import type { DoorView } from '../security/SessionQuest';
import { HOME_STAGE, driftAt } from '../security/stage';
import { groundShadow, softGlow } from './staging';

export function preloadStageProps(scene: Phaser.Scene) {
  scene.load.spritesheet('doors', doorsSheet, { frameWidth: 48, frameHeight: 76 });
  scene.load.spritesheet('drones', dronesSheet, { frameWidth: 48, frameHeight: 40 });
  scene.load.spritesheet('traces', tracesSheet, { frameWidth: 48, frameHeight: 28 });
}
/** Altura del dron sobre su sombra y dónde va la flecha de cada objeto. */
const HOVER = 44,
  ARROW = { door: 80, drone: 96, trace: 34 } as const;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const GLOW = {
  door: { y: -30, w: 84, h: 100 },
  drone: { y: -58, w: 80, h: 70 },
  trace: { y: -10, w: 90, h: 44 },
} as const;

/** Ámbar o cian: normal. Rojo: por ahí pasa quien no debe. Apagado: cerrado o ya recorrido. */
export class StageProps {
  private seen: DoorView | null = null;
  private props: { id: number; x: number; box: Phaser.GameObjects.Container }[] = [];
  constructor(private scene: Phaser.Scene) {}

  draw(view: DoorView | null) {
    if (view !== this.seen) this.rebuild(view);
    const stage = view?.stage ?? HOME_STAGE;
    if (stage.prop === 'drone' && !still())
      for (const p of this.props) p.box.x = p.x + driftAt(stage, p.id, this.scene.time.now);
  }
  /** Dónde flota la flecha de objetivo, si apunta a uno de estos objetos. */
  arrow(aim: string): [number, number] | undefined {
    const p = aim.startsWith('session-') ? this.props.find((q) => `session-${q.id}` === aim) : undefined;
    return p && [p.box.x, p.box.y - ARROW[this.seen?.stage?.prop ?? 'door']];
  }
  private rebuild(view: DoorView | null) {
    this.seen = view;
    for (const p of this.props) {
      this.scene.tweens.killTweensOf(p.box.list);
      p.box.destroy();
    }
    this.props = [];
    if (!view) return;
    const { prop, spots } = view.stage ?? HOME_STAGE,
      s = this.scene,
      dim = GLOW[prop];
    const text = (x: number, y: number, value: string, size: number, color: string, top: number) =>
      s.add
        .text(x, y, value, {
          fontFamily: 'monospace',
          fontSize: `${size}px`,
          color,
          stroke: '#120c1c',
          strokeThickness: 4,
          align: 'center',
          resolution: 2,
          wordWrap: { width: prop === 'door' ? 72 : 96 },
        })
        .setOrigin(0.5, top);
    for (const d of spots) {
      const shut = view.closed.includes(d.id),
        bad = view.red.includes(d.id) && !shut,
        hit = view.lit?.get(d.id),
        name = view.looked.includes(d.id) ? view.name(d.id) : '';
      const parts: Phaser.GameObjects.GameObject[] =
        prop === 'trace' ? [] : [groundShadow(s, prop === 'door' ? 44 : 34)];
      if (!shut || hit) {
        const glow = softGlow(
          s,
          0,
          dim.y,
          dim.w * (hit ? 1.4 : 1),
          dim.h * (hit ? 1.3 : 1),
          bad ? 0xff4a5e : prop === 'trace' ? 0x4ad8d0 : 0xffc45e,
          hit || bad ? 0.6 : 0.28,
        );
        if (hit || bad)
          s.tweens.add({
            targets: glow,
            alpha: { from: 0.35, to: 0.8 },
            duration: bad ? 420 : 650,
            yoyo: true,
            repeat: -1,
          });
        parts.push(glow);
      }
      const frame = prop === 'trace' ? (shut ? 2 : bad ? 1 : 0) : shut ? 0 : bad ? 2 : 1;
      const sprite = s.add.sprite(0, prop === 'drone' ? -HOVER + 4 : 1, `${prop}s`, frame).setOrigin(0.5, 1);
      if (prop === 'drone' && !still()) {
        const key = `drone-${frame}`;
        if (!s.anims.exists(key))
          s.anims.create({
            key,
            frames: [frame, frame + 3].map((f) => ({ key: 'drones', frame: f })),
            frameRate: 14,
            repeat: -1,
          });
        sprite.play(key);
        s.tweens.add({
          targets: sprite,
          y: '-=5',
          duration: 1100 + d.id * 90,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.InOut',
        });
      }
      if (view.lit && !hit && !bad) sprite.setAlpha(0.45);
      parts.push(sprite);
      const label = hit ? hit.label.replace(/ · /g, '\n') : name;
      if (label) parts.push(text(0, 4, label, 10, hit ? '#fff3d6' : shut ? '#a7a2b6' : bad ? '#ffb4a8' : '#e6dccb', 0));
      if (hit)
        parts.push(
          text(-24, prop === 'door' ? -58 : prop === 'drone' ? -64 : -14, String(hit.order), 14, '#ffd27a', 1),
        );
      // Las pisadas están pintadas en el piso: siempre debajo de quien camina.
      this.props.push({
        id: d.id,
        x: d.x,
        box: s.add.container(d.x, d.y, parts).setDepth(prop === 'trace' ? 60 : 100 + d.y),
      });
    }
  }
}
