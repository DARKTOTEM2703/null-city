// Los personajes del hogar: cómo se crean, caminan y posan.
import Phaser from 'phaser';
import type { Preferences } from '../game/SettingsPanel';
import {
  animationFrames,
  animationKey,
  bodyScale,
  facingFromVector,
  poseFit,
  walkFrameAtDistance,
  type Facing,
} from '../game/characterAnimation';
import { deviceSignals, resolveGraphicsQuality } from '../game/graphicsQuality';
import type { AvatarChoice } from '../game/sessionTypes';
import { groundShadow } from '../game/staging';

export function addAvatar(scene: Phaser.Scene, x: number, y: number, choice: AvatarChoice, preferences?: Preferences) {
  const quality = resolveGraphicsQuality(preferences?.graphicsQuality ?? 'high', deviceSignals()),
    sheet = `${choice}-idle`,
    shadow = groundShadow(scene, 46, preferences?.shadows !== false && quality !== 'low'),
    sprite = scene.add
      .sprite(0, 0, sheet, 0)
      .setOrigin(0.5, 1)
      .setScale(bodyScale(choice, 'down', false));
  const c = scene.add.container(x, y, [shadow, sprite]);
  c.setData('avatar', choice);
  c.setData('facing', 'down');
  c.setData('sprite', sprite);
  return c;
}

export function addPet(scene: Phaser.Scene, x: number, y: number, style: string) {
  const rose = style === 'bot-rose',
    sprite = scene.add
      .sprite(0, 0, 'pet', rose ? 4 : 0)
      .setOrigin(0.5, 1)
      .setScale(1.5);
  sprite.play(rose ? 'pet-rose' : 'pet-cyan');
  return scene.add.container(x, y, [groundShadow(scene, 26), sprite]);
}

/** Sentarse, abrazar o bailar: un cuadro fijo. */
export function holdPose(who: Phaser.GameObjects.Container, frame: number) {
  const sprite = who.getData('sprite') as Phaser.GameObjects.Sprite,
    who2 = who.getData('avatar') as AvatarChoice,
    fit = poseFit(who2, frame);
  sprite.anims.stop();
  sprite
    .setTexture('couple-poses', (who2 === 'goth' ? 0 : 8) + frame)
    .setOrigin(0.5, fit.originY)
    .setScale(fit.scale);
  who.setData('animationKey', 'social');
}

export function restPose(who: Phaser.GameObjects.Container) {
  const avatar = who.getData('avatar') as AvatarChoice,
    facing = (who.getData('facing') || 'down') as Facing,
    sprite = who.getData('sprite') as Phaser.GameObjects.Sprite,
    key = animationKey(avatar, facing, false);
  who.setData('animationKey', key);
  sprite
    .setTexture(`${avatar}-idle`, animationFrames(facing)[0])
    .setOrigin(0.5, 1)
    .setScale(bodyScale(avatar, facing, false));
  sprite.play(key);
  sprite.anims.timeScale = 1;
}

/** Mueve los pies según lo que de verdad caminó. Devuelve lo que se ve, para el diagnóstico de la escena. */
export function animateActor(
  actor: Phaser.GameObjects.Container,
  choice: AvatarChoice,
  dx: number,
  dy: number,
  distance: number,
  moving: boolean,
) {
  const facing = facingFromVector(dx, dy, (actor.getData('facing') || 'down') as Facing);
  actor.setData('facing', facing);
  if (actor.getData('animationFacing') !== facing || actor.getData('animationAvatar') !== choice) {
    actor.setData('animationFacing', facing);
    actor.setData('animationAvatar', choice);
    actor.setData('walkDistance', 0);
  }
  const sprite = actor.getData('sprite') as Phaser.GameObjects.Sprite,
    key = animationKey(choice, facing, moving);
  if (actor.getData('animationKey') !== key) {
    actor.setData('animationKey', key);
    sprite
      .setTexture(`${choice}-${moving ? 'walk' : 'idle'}`)
      .setOrigin(0.5, 1)
      .setScale(bodyScale(choice, facing, moving));
    if (moving) {
      sprite.anims.stop();
      sprite.setFrame(walkFrameAtDistance(facing, Number(actor.getData('walkDistance') || 0)));
    } else sprite.play(key);
  }
  let frame = Number(sprite.anims.currentFrame?.textureFrame ?? sprite.frame.name) || 0;
  if (moving) {
    const walked = Number(actor.getData('walkDistance') || 0) + distance;
    actor.setData('walkDistance', walked);
    frame = walkFrameAtDistance(facing, walked);
    sprite.setFrame(frame);
  }
  return {
    facing,
    animation: key,
    frame: String(moving ? walkFrameAtDistance(facing, Number(actor.getData('walkDistance') || 0)) : frame),
  };
}
