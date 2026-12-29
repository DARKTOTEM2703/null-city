// La calle después del final: letrero con su nombre, ventanas encendidas y Eco de pie. Antes de eso no se dibuja nada.
import type Phaser from 'phaser';
import ecoSheet from '../assets/nullcity-eco.png';
import signImage from '../assets/nullcity-sign.png';
import { ECO_AT } from './walkAreas';
import { groundShadow, softGlow } from './staging';

export type StreetState = {
  /** Ya se conoce el nombre de la calle. */ awake: boolean;
  /** Eco está en la calle (durante el final y después). */ eco: boolean;
  street: string;
};
export function preloadStreetAwake(scene: Phaser.Scene) {
  scene.load.spritesheet('eco', ecoSheet, { frameWidth: 56, frameHeight: 72 });
  scene.load.image('street-sign', signImage);
}
const WINDOWS = [
  [110, 40, 60, 70],
  [163, 40, 60, 70],
  [285, 14, 60, 50],
  [498, 14, 60, 50],
  [278, 126, 60, 80],
  [140, 142, 150, 60],
  [638, 150, 110, 80],
  [724, 150, 80, 80],
  [868, 50, 50, 70],
] as const;
export class StreetAwake {
  private lights: Phaser.GameObjects.GameObject[] = [];
  private eco: Phaser.GameObjects.Container | null = null;
  constructor(private scene: Phaser.Scene) {}
  apply({ awake, eco, street }: StreetState) {
    const s = this.scene;
    if (awake && !this.lights.length) {
      this.lights = WINDOWS.map(([x, y, w, h]) => softGlow(s, x, y, w * 1.6, h * 1.6, 0xffb866, 0.42).setDepth(3));
      // Cuelga de la tubería que cruza la fachada.
      const label = s.add
        .text(0, 26, street.toUpperCase(), {
          fontFamily: 'monospace',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#ffe0a8',
          resolution: 2,
        })
        .setOrigin(0.5);
      const glow = softGlow(s, 0, 26, 220, 90, 0xffb866, 0.35);
      this.lights.push(
        s.add.container(640, 62, [glow, s.add.image(0, 0, 'street-sign').setOrigin(0.5, 0), label]).setDepth(4),
      );
      s.tweens.add({
        targets: glow,
        alpha: { from: 0.22, to: 0.42 },
        duration: 2400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.InOut',
      });
    } else if (!awake && this.lights.length) {
      for (const l of this.lights) {
        s.tweens.killTweensOf(l);
        l.destroy();
      }
      this.lights = [];
    }
    if (eco && !this.eco) {
      if (!s.anims.exists('eco-wait'))
        s.anims.create({
          key: 'eco-wait',
          frames: [0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 2, 0, 1, 1, 1, 1].map((frame) => ({ key: 'eco', frame })),
          frameRate: 5,
          repeat: -1,
        });
      const sprite = s.add.sprite(0, 1, 'eco', 3).setOrigin(0.5, 1),
        light = softGlow(s, 0, -66, 60, 60, 0x4ad8d0, 0.5);
      this.eco = s.add
        .container(ECO_AT.x, ECO_AT.y, [groundShadow(s, 40), light, sprite])
        .setDepth(100 + ECO_AT.y)
        .setAlpha(0);
      s.tweens.add({ targets: this.eco, alpha: 1, duration: 900 });
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
        s.time.delayedCall(1200, () => {
          if (sprite.active) sprite.play('eco-wait');
        });
      else sprite.setFrame(0);
    } else if (!eco && this.eco) {
      this.eco.destroy();
      this.eco = null;
    }
  }
}
