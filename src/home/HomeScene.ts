import type { MutableRefObject, RefObject } from 'react';
import Phaser from 'phaser';
import { CONSOLE_AT, CRATES } from '../datavault/quest';
import type { QuestView } from '../datavault/VaultQuest';
import type { DoorView } from '../security/SessionQuest';
import { HOME_STAGE, stageArea, stageZones } from '../security/stage';
import { FrameDiagnostics, publishFrame } from '../game/FrameDiagnostics';
import type { Preferences } from '../game/SettingsPanel';
import type { TouchVector } from '../game/TouchControls';
import { SIT_FRAME, animationKey, type Facing } from '../game/characterAnimation';
import { RENDER_CONFIG, setData } from '../game/graphicsQuality';
import type { HomeState } from '../game/homeItems';
import { isEditableTarget } from '../game/keyboardGuard';
import { announcePresence, presence, type AvatarChoice, type Party } from '../game/sessionTypes';
import { StageProps } from '../game/stageProps';
import { glowKey, softGlow } from '../game/staging';
import { MARKERS, SEATS, SPAWNS, WALK_AREAS, ZONES, questArea, questZones, resolveMove } from '../game/walkAreas';
import { addAvatar, addPet, animateActor, holdPose, restPose } from './actors';
import { createHomeAnimations, makeSocialPlace, preloadHome } from './places';
import { drawCrates } from './questProps';

const QUEST_AREA = questArea(WALK_AREAS.cafe),
  QUEST_ZONES = [...questZones(), ...ZONES.cafe];

export type Place = 'home' | 'cafe' | 'roof' | 'balcony';
/** Lo que la pantalla le presta a la escena. Los «Ref» cambian sin volver a montar el juego. */
export type HomeLinks = {
  party: Party;
  peerAvatar: AvatarChoice;
  /** Con qué decoración y en qué lugar empieza. */
  state: HomeState | null;
  place: Place;
  mount: RefObject<HTMLDivElement | null>;
  preferencesRef: MutableRefObject<Preferences | undefined>;
  pausedRef: MutableRefObject<boolean>;
  peerConnectedRef: MutableRefObject<boolean>;
  peerAwayRef: MutableRefObject<boolean>;
  questRef: MutableRefObject<QuestView | null>;
  doorsRef: MutableRefObject<DoorView | null>;
  guideRef: MutableRefObject<string>;
  zoneRef: MutableRefObject<((zone: string) => boolean) | undefined>;
  contextActionRef: MutableRefObject<(target: string) => void>;
  heldKeys: MutableRefObject<Set<string>>;
  touch: MutableRefObject<TouchVector>;
  touchInteract: MutableRefObject<boolean>;
};

/** El hogar y sus lugares. Lee lo que cambia desde React por «links»; nunca guarda copias. */
export class HomeScene extends Phaser.Scene {
  homeLayer!: Phaser.GameObjects.Container;
  interactionZones: { name: string; rect: Phaser.Geom.Rectangle }[] = [];
  interactionMarker!: Phaser.GameObjects.Graphics;
  activeInteraction = '';
  guideMarker!: Phaser.GameObjects.Text;
  questSeen: QuestView | null = null;
  questProps: Phaser.GameObjects.Container[] = [];
  stageProps = new StageProps(this);
  cafeLayer!: Phaser.GameObjects.Container;
  roofLayer!: Phaser.GameObjects.Container;
  balconyLayer!: Phaser.GameObjects.Container;
  localActing = false;
  peerActing = false;
  interactHeld = false;
  local!: Phaser.GameObjects.Container;
  peer!: Phaser.GameObjects.Container;
  keys!: Record<string, Phaser.Input.Keyboard.Key>;
  lastMove = 0;
  stats = new FrameDiagnostics();
  pet!: Phaser.GameObjects.Container;
  lamp!: Phaser.GameObjects.Image;
  sofaGlow!: Phaser.GameObjects.Image;
  collisions: Phaser.Geom.Rectangle[] = [];
  roomState: HomeState | null = null;
  constructor(private readonly links: HomeLinks) {
    super('shared-home');
  }
  preload() {
    preloadHome(this);
  }
  create() {
    createHomeAnimations(this);
    const { party, peerAvatar, state, place } = this.links;
    const map = this.make.tilemap({ key: 'apartment-map' });
    this.collisions = (map.getObjectLayer('collision')?.objects || []).map(
      (o) => new Phaser.Geom.Rectangle(o.x || 0, o.y || 0, o.width || 0, o.height || 0),
    );
    this.interactionZones = (map.getObjectLayer('interactions')?.objects || []).map((o) => ({
      name: o.name || '',
      rect: new Phaser.Geom.Rectangle(o.x || 0, o.y || 0, o.width || 0, o.height || 0),
    }));
    const pref = this.links.preferencesRef.current,
      internalRes = pref?.internalResolution ?? 1;
    this.add.image(450, 250, 'apartment-background').setDisplaySize(900, 500);
    // Lighting remains a low-cost overlay above the authored pixel-art background.
    this.add
      .rectangle(450, 250, 900, 500, 0x101128, pref?.lighting === false ? 0.22 : 0.12)
      .setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.lamp = softGlow(this, 50, 178, 300, 260, 0xf1ad75, 0.22);
    this.sofaGlow = softGlow(this, 65, 300, 190, 280, 0x563452, 0.2);
    softGlow(this, 180, 130, 380, 200, 0x48d8dd, 0.12);
    this.interactionMarker = this.add.graphics().setDepth(40);
    this.homeLayer = this.add.container(0, 0, [...this.children.list]);
    this.cafeLayer = makeSocialPlace(this, 'cafe');
    this.roofLayer = makeSocialPlace(this, 'roof');
    this.balconyLayer = makeSocialPlace(this, 'balcony');
    const localX = party.roleSlot === 'owner' ? 392 : 452,
      peerX = party.roleSlot === 'owner' ? 452 : 392;
    this.local = addAvatar(this, localX, 392, party.avatar, pref);
    this.peer = addAvatar(this, peerX, 392, peerAvatar, pref);
    this.peer.setVisible(this.links.peerConnectedRef.current);
    this.keys = this.input.keyboard!.addKeys({
      UP: pref?.keys.up ?? 'W',
      DOWN: pref?.keys.down ?? 'S',
      LEFT: pref?.keys.left ?? 'A',
      RIGHT: pref?.keys.right ?? 'D',
    }) as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.keyboard!.disableGlobalCapture();
    this.guideMarker = this.add
      .text(0, 0, '▼', {
        fontFamily: 'sans-serif',
        fontSize: '26px',
        color: '#ffd27a',
        stroke: '#1a1020',
        strokeThickness: 5,
      })
      .setOrigin(0.5, 1)
      .setDepth(5000)
      .setVisible(false);
    this.local.setDepth(5);
    this.peer.setDepth(5);
    this.cameras.main
      .setBounds(0, 0, 900, 500)
      .setZoom((pref?.cameraZoom ?? 1.04) * internalRes)
      .startFollow(this.local, true, 0.12, 0.12)
      .setDeadzone(300 * internalRes, 150 * internalRes);
    this.pet = addPet(this, 560, 375, state?.petStyle || 'bot-cyan');
    this.apply(state);
    this.travel(place);
  }
  travel(next: Place) {
    if (this.place === next) return;
    this.place = next;
    this.cameras.main.fadeOut(110, 8, 8, 16);
    this.time.delayedCall(120, () => {
      this.homeLayer.setVisible(next === 'home');
      this.cafeLayer.setVisible(next === 'cafe');
      this.roofLayer.setVisible(next === 'roof');
      this.balconyLayer.setVisible(next === 'balcony');
      const spots = SPAWNS[next],
        [mine, theirs] =
          this.links.party.roleSlot === 'owner' ? [spots.owner, spots.guest] : [spots.guest, spots.owner];
      this.local.setPosition(...mine);
      this.peer.setPosition(...theirs);
      this.peer.setData('target', undefined);
      this.pet?.setVisible(next === 'home' || next === 'balcony');
      this.localActing = false;
      this.peerActing = false;
      this.cameras.main.setBackgroundColor(
        next === 'cafe' ? '#211728' : next === 'roof' ? '#15192d' : next === 'balcony' ? '#171529' : '#171824',
      );
      this.cameras.main.fadeIn(240, 8, 8, 16);
    });
  }
  place: Place = 'home';
  /** La parada en curso, si ocurre en este lugar. */
  stageView() {
    const view = this.links.doorsRef.current;
    return view && (view.stage ?? HOME_STAGE).place === this.place ? view : null;
  }
  react(action: string, sourceIsOwner: boolean) {
    if (this.links.mount.current) this.links.mount.current.dataset.homeSocialPose = action;
    const actor = sourceIsOwner ? this.local : this.peer;
    if (action === 'sit') {
      this.localActing = true;
      this.peerActing = true;
      const [mine, theirs] =
        this.links.party.roleSlot === 'owner' ? SEATS[this.place] : [...SEATS[this.place]].reverse();
      // Cada lugar tiene dónde sentarse; quien está en otra escena no se mueve.
      for (const [who, spot] of [
        [this.local, mine],
        [this.peer, theirs],
      ] as const) {
        this.tweens.killTweensOf(who);
        who.setScale(1).setAngle(0).setPosition(spot[0], spot[1]);
        holdPose(who, SIT_FRAME);
      }
      if (this.peer.getData('target')) this.peer.setData('target', { x: theirs[0], y: theirs[1] });
      presence.place = this.place;
      presence.x = mine[0];
      presence.y = mine[1];
    } else if (action === 'hug') {
      this.localActing = true;
      this.peerActing = true;
      this.tweens.killTweensOf(this.local);
      this.tweens.killTweensOf(this.peer);
      holdPose(this.local, 6);
      holdPose(this.peer, 6);
      this.tweens.add({ targets: this.local, x: 432, duration: 300, ease: 'Sine.Out' });
      this.tweens.add({ targets: this.peer, x: 474, duration: 300, ease: 'Sine.Out' });
      this.tweens.add({
        targets: [this.local, this.peer],
        angle: { from: -1.5, to: 1.5 },
        duration: 420,
        yoyo: true,
        repeat: 3,
        ease: 'Sine.InOut',
      });
      this.time.delayedCall(1900, () => {
        this.localActing = false;
        this.peerActing = false;
        this.local.setAngle(0);
        this.peer.setAngle(0);
        restPose(this.local);
        restPose(this.peer);
      });
    } else if (action === 'dance') {
      holdPose(actor, 7);
      if (actor === this.local) this.localActing = true;
      else this.peerActing = true;
      this.tweens.add({
        targets: actor,
        angle: { from: -9, to: 9 },
        duration: 220,
        yoyo: true,
        repeat: 5,
        onComplete: () => {
          actor.setAngle(0);
          restPose(actor);
          if (actor === this.local) this.localActing = false;
          else this.peerActing = false;
        },
      });
    }
  }
  interact() {
    this.localActing = true;
    const sprite = this.local.getData('sprite') as Phaser.GameObjects.Sprite,
      avatar = this.local.getData('avatar') as AvatarChoice,
      facing = (this.local.getData('facing') || 'down') as Facing;
    this.animate(this.local, avatar, 0, 0, 0, false);
    this.tweens.add({
      targets: this.local,
      scaleY: 0.96,
      duration: 110,
      yoyo: true,
      repeat: 1,
      onComplete: () => {
        this.local.setScale(1);
        this.localActing = false;
        sprite.play(animationKey(avatar, facing, false));
      },
    });
    if (this.links.mount.current) this.links.mount.current.dataset.homeSocialPose = 'interact';
  }
  apply(next: HomeState | null) {
    this.roomState = next;
    if (this.lamp) this.lamp.setTexture(glowKey(this, next?.lightingId === 'lamp-cyan' ? 0x63e4ef : 0xf1ad75));
    if (this.sofaGlow)
      this.sofaGlow
        .setTexture(glowKey(this, next?.furnitureId === 'sofa-neon' ? 0x43d8e8 : 0x563452))
        .setAlpha(next?.furnitureId === 'sofa-neon' ? 0.32 : 0.2);
    if (this.pet && next) {
      const x = this.pet.x,
        y = this.pet.y;
      this.pet.destroy();
      this.pet = addPet(this, x, y, next.petStyle).setVisible(this.place === 'home' || this.place === 'balcony');
    }
    this.cameras.main.setBackgroundColor(next?.lightingId === 'lamp-cyan' ? '#172438' : '#171824');
  }
  movePeer(x: number, y: number) {
    this.peer.setVisible(true);
    this.peer.setData('target', { x, y });
    this.peer.setData('lastTargetAt', performance.now());
  }
  setPeerConnected(connected: boolean) {
    if (!this.peer) return;
    this.peer.setVisible(connected && !this.links.peerAwayRef.current);
    if (!connected) this.peer.setData('target', undefined);
  }
  update(_: number, delta: number) {
    const pref = this.links.preferencesRef.current,
      frameDelta = Math.min(delta, 100),
      seconds = Math.max(frameDelta / 1000, 0.001);
    if (pref?.diagnostics) publishFrame(this.stats, this.game.renderer?.type === Phaser.WEBGL, this.game.loop.fpsLimit);
    const pad = navigator.getGamepads?.()[0],
      dead = pref?.deadzone ?? 0.18,
      ax = pad?.axes[0] ?? 0,
      ay = pad?.axes[1] ?? 0;
    let dx = 0,
      dy = 0,
      interactPressed = false;
    if (!this.links.pausedRef.current && !isEditableTarget(document.activeElement)) {
      const held = this.links.heldKeys.current,
        keys = pref?.keys ?? {},
        step = 0.12 * frameDelta * (pref?.sensitivity ?? 1);
      if (this.keys.LEFT.isDown || held.has((keys.left ?? 'A').toUpperCase()) || pad?.buttons[14]?.pressed) dx--;
      if (this.keys.RIGHT.isDown || held.has((keys.right ?? 'D').toUpperCase()) || pad?.buttons[15]?.pressed) dx++;
      if (this.keys.UP.isDown || held.has((keys.up ?? 'W').toUpperCase()) || pad?.buttons[12]?.pressed) dy--;
      if (this.keys.DOWN.isDown || held.has((keys.down ?? 'S').toUpperCase()) || pad?.buttons[13]?.pressed) dy++;
      if (Math.abs(ax) > dead) dx = ax;
      if (Math.abs(ay) > dead) dy = ay;
      if (this.links.touch.current.x) dx = this.links.touch.current.x;
      if (this.links.touch.current.y) dy = this.links.touch.current.y;
      const interactDown = held.has((keys.interact ?? 'E').toUpperCase()) || this.links.touchInteract.current;
      interactPressed = interactDown && !this.interactHeld;
      this.interactHeld = interactDown;
      this.links.touchInteract.current = false;
      const magnitude = Math.hypot(dx, dy);
      if (magnitude > 1) {
        dx /= magnitude;
        dy /= magnitude;
      }
      const oldX = this.local.x,
        oldY = this.local.y;
      if (dx || dy) {
        const next = resolveMove(
          this.links.questRef.current && this.place === 'cafe'
            ? QUEST_AREA
            : this.stageView()
              ? stageArea(WALK_AREAS[this.place], this.links.doorsRef.current!.stage ?? HOME_STAGE)
              : WALK_AREAS[this.place],
          oldX,
          oldY,
          oldX + dx * step,
          oldY + dy * step,
        );
        if (next.x !== oldX || next.y !== oldY) {
          this.local.x = next.x;
          this.local.y = next.y;
          setData(this.links.mount.current, 'homeMoved', 'true');
        }
      }
      const movedX = this.local.x - oldX,
        movedY = this.local.y - oldY,
        worldSpeed = Math.hypot(movedX, movedY) / seconds,
        moving = worldSpeed > 4;
      if (moving) {
        this.localActing = false;
        this.tweens.killTweensOf(this.local);
        this.local.setScale(1).setAngle(0);
        this.animate(this.local, this.links.party.avatar, movedX, movedY, Math.hypot(movedX, movedY), true);
        const now = performance.now(),
          ws = (window as any).__nullCitySocket as WebSocket | undefined;
        if (now - this.lastMove > 80 && ws?.readyState === WebSocket.OPEN) {
          presence.place = this.place;
          presence.x = this.local.x;
          presence.y = this.local.y;
          announcePresence();
          this.lastMove = now;
        }
      } else if (!this.localActing) this.animate(this.local, this.links.party.avatar, 0, 0, 0, false);
      const nearby = (
          this.links.questRef.current && this.place === 'cafe'
            ? QUEST_ZONES
            : this.stageView()
              ? [...stageZones(this.links.doorsRef.current!.stage ?? HOME_STAGE, this.time.now), ...ZONES[this.place]]
              : ZONES[this.place]
        ).find(
          (z) => this.local.x >= z.x && this.local.x <= z.x + z.w && this.local.y >= z.y && this.local.y <= z.y + z.h,
        ),
        nearbyName = nearby?.name || '';
      if (nearbyName !== this.activeInteraction) {
        this.activeInteraction = nearbyName;
      }
      setData(this.links.mount.current, 'homeNearbyTarget', nearbyName);
      if (interactPressed && nearby) {
        this.interact();
        this.links.contextActionRef.current(nearby.name);
      }
    }
    const target = this.peer.getData('target') as { x: number; y: number } | undefined;
    const followLerp = 1 - Math.exp((-0.12 * frameDelta) / (1000 / 60));
    this.cameras.main.lerp.set(followLerp, followLerp);
    this.local.setDepth(100 + this.local.y);
    this.peer.setDepth(100 + this.peer.y);
    if (target && this.peer.visible) {
      const oldX = this.peer.x,
        oldY = this.peer.y;
      this.peer.x = Phaser.Math.Linear(oldX, target.x, 1 - Math.exp(-frameDelta / 60));
      this.peer.y = Phaser.Math.Linear(oldY, target.y, 1 - Math.exp(-frameDelta / 60));
      const peerDx = this.peer.x - oldX,
        peerDy = this.peer.y - oldY,
        peerDistance = Math.hypot(peerDx, peerDy),
        peerSpeed = peerDistance / seconds,
        recentPeerMove = performance.now() - Number(this.peer.getData('lastTargetAt') || 0) < 180;
      if (peerSpeed > 4 || recentPeerMove) {
        this.peerActing = false;
        this.tweens.killTweensOf(this.peer);
        this.peer.setScale(1).setAngle(0);
        this.animate(this.peer, this.links.peerAvatar, peerDx, peerDy, peerDistance, true);
      } else if (!this.peerActing) this.animate(this.peer, this.links.peerAvatar, 0, 0, 0, false);
    }
    this.drawQuest();
    this.stageProps.draw(this.stageView());
    const aim = this.links.guideRef.current,
      door = this.stageProps.arrow(aim),
      crate =
        this.place === 'cafe' && aim.startsWith('crate-') ? CRATES.find((c) => 'crate-' + c.id === aim) : undefined,
      spot: [number, number] | undefined = door
        ? door
        : crate
          ? [crate.x, crate.y - 52]
          : this.place === 'cafe' && aim === 'console'
            ? [CONSOLE_AT.x, CONSOLE_AT.y - 50]
            : MARKERS[this.place + ':' + aim];
    this.guideMarker.setVisible(Boolean(spot));
    if (spot) this.guideMarker.setPosition(spot[0], spot[1] + Math.sin(this.time.now / 220) * 5);
    this.pet.setDepth(100 + this.pet.y);
    const el = this.links.mount.current;
    setData(el, 'homePeerPosition', Math.round(this.peer.x) + ',' + Math.round(this.peer.y));
    setData(el, 'homeLocalPosition', Math.round(this.local.x) + ',' + Math.round(this.local.y));
    setData(el, 'homePeerVisible', String(this.peer.visible));
    setData(el, 'homeNearbyTarget', this.activeInteraction);
  }
  /** Mueve a alguien y deja en la página lo que se ve, para las pruebas y el diagnóstico. */
  animate(
    actor: Phaser.GameObjects.Container,
    choice: AvatarChoice,
    dx: number,
    dy: number,
    distance: number,
    moving: boolean,
  ) {
    const seen = animateActor(actor, choice, dx, dy, distance, moving),
      el = this.links.mount.current;
    if (!el) return;
    const prefix = actor === this.local ? 'homeLocal' : 'homePeer';
    setData(el, `${prefix}Facing`, seen.facing);
    setData(el, `${prefix}Animation`, seen.animation);
    setData(el, `${prefix}Frame`, seen.frame);
  }
  /** Solo se redibuja cuando cambia la vista. */
  drawQuest() {
    const view = this.place === 'cafe' ? this.links.questRef.current : null;
    if (view === this.questSeen) return;
    this.questSeen = view;
    this.questProps.forEach((p) => p.destroy());
    this.questProps = view
      ? drawCrates(
          this,
          view,
          () => Boolean(this.links.questRef.current?.picking),
          (zone) => this.links.zoneRef.current?.(zone),
        )
      : [];
  }
  takePhoto() {
    return this.game.canvas.toDataURL('image/png');
  }
}

/** Monta el juego del hogar. Devuelve cómo apagarlo; «onReady» entrega la escena ya creada. */
export function startHome(links: HomeLinks, onReady: (scene: HomeScene) => void) {
  const pref = links.preferencesRef.current,
    internalRes = pref?.internalResolution ?? 1,
    canvas = window.location.search.includes('e2e-canvas') || pref?.renderer === 'canvas',
    scene = new HomeScene(links);
  const game = new Phaser.Game({
    type: canvas ? Phaser.CANVAS : Phaser.AUTO,
    parent: links.mount.current!,
    width: 900 * internalRes,
    height: 500 * internalRes,
    backgroundColor: '#171824',
    render: { ...RENDER_CONFIG, batchSize: 2048 },
    scene,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    fps: { target: 60, limit: pref?.fpsLimit ?? 0 },
  });
  game.loop.setFPSLimit(pref?.fpsLimit ?? 0);
  const visibility = () => (document.hidden ? game.loop.sleep() : game.loop.wake());
  document.addEventListener('visibilitychange', visibility);
  game.events.once('ready', () => {
    scene.events.once(Phaser.Scenes.Events.CREATE, () => {
      if (game.canvas) game.canvas.tabIndex = 0;
      onReady(scene);
    });
  });
  return {
    game,
    stop: () => {
      document.removeEventListener('visibilitychange', visibility);
      game.destroy(true);
    },
  };
}
