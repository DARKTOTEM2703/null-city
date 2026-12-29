import Phaser from 'phaser';
import { CRATES } from '../datavault/quest';
import type { QuestView } from '../datavault/VaultQuest';
import { groundShadow, softGlow } from '../game/staging';

/** Cajas y lona del reto SQL. «picking»: si ahora se pueden señalar con el dedo. */
export function drawCrates(
  scene: Phaser.Scene,
  view: QuestView,
  picking: () => boolean,
  onCrate: (zone: string) => void,
) {
  const props: Phaser.GameObjects.Container[] = [];
  const text = (x: number, y: number, value: string, size: number, color: string) =>
    scene.add
      .text(x, y, value, {
        fontFamily: 'monospace',
        fontSize: size + 'px',
        color,
        stroke: '#120c1c',
        strokeThickness: 4,
        align: 'center',
        resolution: 2,
      })
      .setOrigin(0.5, 1);
  props.push(scene.add.container(450, 362, [scene.add.image(0, 0, 'tarp')]).setDepth(50));
  for (const c of CRATES) {
    const hit = view.lit?.get(c.id),
      picked = view.guess.includes(c.id),
      seen = view.opened.includes(c.id),
      empty = [2, 4].includes(c.id),
      parts: Phaser.GameObjects.GameObject[] = [groundShadow(scene, 46)];
    if (hit) {
      const glow = softGlow(scene, 0, -18, 120, 96, 0xffc45e, 0.7);
      scene.tweens.add({ targets: glow, alpha: { from: 0.45, to: 0.85 }, duration: 650, yoyo: true, repeat: -1 });
      parts.push(glow);
    }
    const box = scene.add.sprite(0, 1, 'props', seen || hit ? (empty ? 2 : 1) : 0).setOrigin(0.5, 1);
    if (view.lit && !hit) box.setAlpha(0.45);
    parts.push(box);
    if (picked) parts.push(scene.add.rectangle(0, -20, 56, 52).setStrokeStyle(3, 0x7fe3da));
    if (hit) {
      parts.push(text(0, -46, hit.label.replace(' · ', '\n'), 10, '#fff3d6'));
      parts.push(text(-26, -2, String(hit.order), 14, '#ffd27a'));
    }
    const container = scene.add.container(c.x, c.y, parts).setDepth(100 + c.y);
    if (hit) {
      container.setScale(0.92);
      scene.tweens.add({
        targets: container,
        scale: 1,
        duration: 260,
        delay: (hit.order - 1) * 110,
        ease: 'Back.easeOut',
      });
    }
    box.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      if (picking()) onCrate('crate-' + c.id);
    });
    props.push(container);
  }
  return props;
}
