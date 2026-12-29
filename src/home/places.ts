// Lo que se carga y cómo se ve cada lugar del hogar. Sin estado: solo dibuja.
import Phaser from 'phaser';
import gothWalkSprites from '../assets/nullcity-goth-walk.webp';
import coupleSprites from '../assets/nullcity-couple-sprites.webp';
import gothIdleSprites from '../assets/nullcity-goth-idle.webp';
import cyberpunkWalkSprites from '../assets/nullcity-cyberpunk-walk.webp';
import cyberpunkIdleSprites from '../assets/nullcity-cyberpunk-idle.webp';
import apartmentBackground from '../assets/apartment-background.webp';
import cafeBackground from '../assets/cafe-lumen-interior.webp';
import roofBackground from '../assets/rooftop-night.webp';
import balconyBackground from '../assets/apartment-balcony-night.webp';
import tiaSprite from '../assets/nullcity-tia-idle.png';
import tarpImage from '../assets/nullcity-tarp.png';
import petSprite from '../assets/nullcity-pet.png';
import propsSheet from '../assets/nullcity-props.png';
import { CONSOLE_AT } from '../datavault/quest';
import apartmentMap from '../game/apartment-map.json';
import { animationFrames, animationKey } from '../game/characterAnimation';
import { NPC_CELL, addNpc, groundShadow, softGlow } from '../game/staging';
import { preloadStageProps } from '../game/stageProps';

export function preloadHome(scene: Phaser.Scene) {
  scene.load.spritesheet('couple-poses', coupleSprites, { frameWidth: 256, frameHeight: 384 });
  scene.load.spritesheet('goth-walk', gothWalkSprites, { frameWidth: 111, frameHeight: 300 });
  scene.load.spritesheet('goth-idle', gothIdleSprites, { frameWidth: 111, frameHeight: 300 });
  scene.load.spritesheet('cyberpunk-walk', cyberpunkWalkSprites, { frameWidth: 111, frameHeight: 300 });
  scene.load.spritesheet('cyberpunk-idle', cyberpunkIdleSprites, { frameWidth: 111, frameHeight: 300 });
  scene.load.image('apartment-background', apartmentBackground);
  scene.load.image('cafe-background', cafeBackground);
  scene.load.image('roof-background', roofBackground);
  scene.load.image('balcony-background', balconyBackground);
  scene.load.spritesheet('tia-idle', tiaSprite, NPC_CELL);
  scene.load.spritesheet('pet', petSprite, { frameWidth: 32, frameHeight: 32 });
  scene.load.spritesheet('props', propsSheet, { frameWidth: 48, frameHeight: 48 });
  scene.load.image('tarp', tarpImage);
  preloadStageProps(scene);
  scene.load.tilemapTiledJSON('apartment-map', apartmentMap);
}

export function createHomeAnimations(scene: Phaser.Scene) {
  for (const choice of ['goth', 'cyberpunk'] as const)
    for (const facing of ['down', 'up', 'left', 'right'] as const)
      for (const moving of [true, false]) {
        const action = moving ? 'walk' : 'idle',
          sheet = `${choice}-${action}`;
        scene.anims.create({
          key: animationKey(choice, facing, moving),
          frames: animationFrames(facing).map((frame) => ({ key: sheet, frame })),
          frameRate: moving ? 8 : 2,
          repeat: -1,
        });
      }
  for (const [name, offset] of [
    ['pet-cyan', 0],
    ['pet-rose', 4],
  ] as const)
    scene.anims.create({
      key: name,
      frames: [0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 3, 3, 3].map((frame) => ({
        key: 'pet',
        frame: frame + offset,
      })),
      frameRate: 4,
      repeat: -1,
    });
}

/** Café, azotea y balcón: fondo pintado más lo poco que se mueve. */
export function makeSocialPlace(scene: Phaser.Scene, kind: 'cafe' | 'roof' | 'balcony') {
  const layer = scene.add.container(0, 0).setVisible(false);
  const background = kind === 'cafe' ? 'cafe-background' : kind === 'roof' ? 'roof-background' : 'balcony-background';
  layer.add(scene.add.image(450, 250, background).setDisplaySize(900, 500));
  layer.add(scene.add.rectangle(450, 250, 900, 500, 0x111322, 0.08).setBlendMode(Phaser.BlendModes.MULTIPLY));
  if (kind === 'cafe') {
    // Atiende detrás de la barra: el mismo fondo, recortado desde la orilla de la barra, la tapa de la cintura para abajo.
    const tia = addNpc(scene, 'tia-idle', 606, 217, false).setName('Tía Pixel');
    layer.addAt(tia, 1);
    layer.addAt(scene.add.image(450, 250, background).setDisplaySize(900, 500).setCrop(560, 168, 95, 90), 2);
    layer.add(
      scene.add.container(CONSOLE_AT.x, CONSOLE_AT.y, [
        groundShadow(scene, 46),
        scene.add.sprite(0, 1, 'props', 3).setOrigin(0.5, 1),
      ]),
    );
    layer.add(
      scene.add.text(572, 99, 'TÍA PIXEL', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffe1bd',
        stroke: '#211521',
        strokeThickness: 3,
      }),
    );
  } else if (kind === 'roof') {
    const firefly = softGlow(scene, 472, 175, 16, 16, 0xffd59a, 0.95);
    layer.add(firefly);
    scene.tweens.add({
      targets: firefly,
      x: 492,
      y: 158,
      alpha: 0.25,
      duration: 2600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut',
    });
  } else {
    // El vapor sale de la tetera dibujada, no de un punto del piso.
    const steam = softGlow(scene, 293, 196, 24, 40, 0xf5d6cc, 0.3);
    layer.add(steam);
    scene.tweens.add({
      targets: steam,
      y: 182,
      alpha: 0.05,
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut',
    });
  }
  return layer;
}
