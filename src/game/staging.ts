// Puesta en escena: que nada flote, se encime mal ni cambie de tamaño. Lo usan la calle y los interiores.
import type Phaser from 'phaser';
import { AVATAR_SCALE } from './characterAnimation';

/** Hojas de scripts/make-npc-idle.py: 16 cuadros de espera con los pies fijos. */
export const NPC_CELL = { frameWidth: 150, frameHeight: 270 } as const;
const FRAMES = 16;

/** Textura de luz difusa. Un círculo de borde duro parece una calcomanía sobre el fondo. */
export function glowKey(scene: Phaser.Scene, color: number) {
  const key = `glow-${color.toString(16)}`;
  if (!scene.textures.exists(key)) {
    const rgb = [color >> 16, (color >> 8) & 255, color & 255].join(',');
    const texture = scene.textures.createCanvas(key, 64, 64)!,
      ctx = texture.getContext(),
      g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgba(${rgb},1)`);
    g.addColorStop(0.45, `rgba(${rgb},.55)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    texture.refresh();
  }
  return key;
}
export const softGlow = (
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  alpha: number,
) => scene.add.image(x, y, glowKey(scene, color)).setDisplaySize(w, h).setAlpha(alpha).setBlendMode('ADD');
/** Sombra de contacto: justo bajo la base, un poco más ancha que lo que la pisa. */
export const groundShadow = (scene: Phaser.Scene, width: number, visible = true) =>
  scene.add
    .image(0, -2, glowKey(scene, 0))
    .setDisplaySize(width * 1.35, width * 0.36)
    .setAlpha(0.75)
    .setVisible(visible);

/** Personaje de pie: respira y parpadea. Nunca se mueve la imagen entera, porque parece que flota. */
export function addNpc(scene: Phaser.Scene, sheet: string, x: number, y: number, shadow: boolean) {
  const key = `${sheet}-wait`;
  if (!scene.anims.exists(key))
    scene.anims.create({
      key,
      frames: scene.anims.generateFrameNumbers(sheet, { start: 0, end: FRAMES - 1 }),
      frameRate: 5,
      repeat: -1,
    });
  const sprite = scene.add.sprite(0, 1, sheet, 0).setOrigin(0.5, 1).setScale(AVATAR_SCALE);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) sprite.play(key);
  return scene.add.container(x, y, [groundShadow(scene, 44, shadow), sprite]).setData('sprite', sprite);
}

/** Voltea hacia quien se acerca. El margen evita que parpadee de lado a lado al pasar enfrente. */
export function facePlayer(npc: Phaser.GameObjects.Container, playerX: number) {
  const dx = playerX - npc.x;
  if (Math.abs(dx) > 14) (npc.getData('sprite') as Phaser.GameObjects.Sprite).setFlipX(dx < 0);
}
