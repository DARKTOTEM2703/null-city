import { useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import gothWalkSprites from '../assets/nullcity-goth-walk.webp';
import gothIdleSprites from '../assets/nullcity-goth-idle.webp';
import cyberpunkWalkSprites from '../assets/nullcity-cyberpunk-walk.webp';
import cyberpunkIdleSprites from '../assets/nullcity-cyberpunk-idle.webp';
import bootStreet from '../assets/boot-sequence-street.webp';
import bootStreetMap from './boot-street-map.json';
import novaSprite from '../assets/nullcity-nova-idle.png';
import propsSheet from '../assets/nullcity-props.png';
import { NPC_CELL, addNpc, facePlayer, groundShadow, softGlow } from './staging';
import serviceRobotSprite from '../assets/service-robot-pixel.webp';
import type { Preferences } from './SettingsPanel';
import { FrameDiagnostics, publishFrame } from './FrameDiagnostics';
import { TouchControls, type TouchVector } from './TouchControls';
import { RENDER_CONFIG, deviceSignals, resolveGraphicsQuality, setData } from './graphicsQuality';
import { playInteractionCue } from './interactionSound';
import type { AvatarChoice, Party, LinkStatus } from './sessionTypes';
import { announcePresence, presence } from './sessionTypes';
import { openGameSocket, type GameSocket } from './useGameSocket';
import { isEditableTarget } from './keyboardGuard';
import type { DoorView } from '../security/SessionQuest';
import { STREET_STAGE, stageZones } from '../security/stage';
import { StageProps, preloadStageProps } from './stageProps';
import { StreetAwake, preloadStreetAwake, type StreetState } from './streetAwake';
import { MARKERS, STREET_AREA, STREET_SPAWNS, ZONE_LABELS, blockedAt, ecoZone, resolveMove } from './walkAreas';
import {
  bodyScale,
  animationFrames,
  animationKey,
  facingFromVector,
  walkFrameAtDistance,
  type Facing,
} from './characterAnimation';
export type { AvatarChoice, Party, LinkStatus } from './sessionTypes';
const TRACE_ZONES = stageZones(STREET_STAGE);
export function City({
  party,
  onStatus,
  onPeer,
  onAction,
  onMove,
  relayEnabled = false,
  preferences,
  paused = false,
  guideTarget = '',
  onZone,
  active = true,
  doors = null,
  street,
}: {
  active?: boolean;
  /** Parada que ocurre en la calle. */ doors?: DoorView | null;
  street: StreetState;
  guideTarget?: string;
  onZone?: (zone: string) => boolean;
  party: Party;
  onStatus: (s: LinkStatus) => void;
  onPeer: (connected: boolean) => void;
  onAction: (action: string, playerId: string, data?: string) => void;
  onMove: (playerId: string, x: number, y: number, place?: string) => void;
  relayEnabled?: boolean;
  preferences?: Preferences;
  paused?: boolean;
}) {
  const guideRef = useRef(guideTarget),
    zoneRef = useRef(onZone);
  guideRef.current = guideTarget;
  zoneRef.current = onZone;
  const doorsRef = useRef(doors),
    streetRef = useRef(street);
  doorsRef.current = doors;
  streetRef.current = street;
  const activeRef = useRef(active);
  activeRef.current = active;
  useEffect(() => {
    if (!active) return;
    presence.place = 'city';
    const at = host.current?.dataset.playerPosition?.split(',').map(Number);
    presence.x = at?.[0] ?? 275;
    presence.y = at?.[1] ?? 320;
    announcePresence();
  }, [active]);
  const syncLoop = useRef<() => void>(() => {});
  useEffect(() => syncLoop.current(), [active]);
  const host = useRef<HTMLDivElement>(null);
  const [nearbyTarget, setNearbyTarget] = useState('');
  const touch = useRef<TouchVector>({ x: 0, y: 0 });
  const touchInteract = useRef(false);
  const relayGate = useRef(relayEnabled);
  const preferencesRef = useRef(preferences);
  const pausedRef = useRef(paused);
  const sceneRef = useRef<Phaser.Scene | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  useEffect(() => {
    preferencesRef.current = preferences;
    pausedRef.current = paused;
    sceneRef.current?.cameras?.main?.setZoom(
      (preferences?.cameraZoom ?? 1.04) * (preferences?.internalResolution ?? 1),
    );
    if (gameRef.current && preferences) gameRef.current?.loop?.setFPSLimit(preferences.fpsLimit);
  }, [preferences, paused]);
  useEffect(() => {
    relayGate.current = relayEnabled;
  }, [relayEnabled]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      const target = host.current?.dataset.nearbyInteraction || '';
      setNearbyTarget((current) => (current === target ? current : target));
    }, 120);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target?.matches('input,textarea,select,[contenteditable="true"]') ||
        target?.closest('[data-editor-active="true"]')
      )
        return;
      const interact = (preferencesRef.current?.keys.interact ?? 'E').toUpperCase();
      if (event.key.toUpperCase() === interact && host.current?.dataset.nearbyInteraction)
        playInteractionCue(preferencesRef.current);
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);
  useEffect(() => {
    if (!host.current) return;
    let socket: GameSocket | null = null;
    let gameScene: CityScene | null = null;
    let sceneReady = false;
    const pendingPeerMessages: any[] = [];
    class CityScene extends Phaser.Scene {
      player!: Phaser.GameObjects.Container;
      guideMarker!: Phaser.GameObjects.Text;
      npc!: Phaser.GameObjects.Container;
      robot!: Phaser.GameObjects.Container;
      dialogueBubble: Phaser.GameObjects.Container | null = null;
      interactionMarker!: Phaser.GameObjects.Graphics;
      activeInteraction = '';
      remote: Phaser.GameObjects.Container | null = null;
      remoteTarget = { x: 500, y: 350 };
      remoteLastUpdate = 0;
      cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
      keys!: Record<string, Phaser.Input.Keyboard.Key>;
      lastSent = 0;
      remoteAvatar: AvatarChoice = 'cyberpunk';
      relay!: Phaser.GameObjects.Image;
      walkPhase = 0;
      collisions: Phaser.Geom.Rectangle[] = [];
      interactionZones: { name: string; rect: Phaser.Geom.Rectangle }[] = [];
      padInteract = false;
      stats = new FrameDiagnostics();
      stageProps = new StageProps(this);
      awake = new StreetAwake(this);
      streetSeen: StreetState | null = null;
      constructor() {
        super('district');
      }
      preload() {
        preloadStageProps(this);
        preloadStreetAwake(this);
        this.load.spritesheet('goth-walk', gothWalkSprites, { frameWidth: 111, frameHeight: 300 });
        this.load.spritesheet('goth-idle', gothIdleSprites, { frameWidth: 111, frameHeight: 300 });
        this.load.spritesheet('cyberpunk-walk', cyberpunkWalkSprites, { frameWidth: 111, frameHeight: 300 });
        this.load.spritesheet('cyberpunk-idle', cyberpunkIdleSprites, { frameWidth: 111, frameHeight: 300 });
        this.load.image('boot-street', bootStreet);
        this.load.spritesheet('nova-idle', novaSprite, NPC_CELL);
        this.load.spritesheet('props', propsSheet, { frameWidth: 48, frameHeight: 48 });
        this.load.image('service-robot', serviceRobotSprite);
        this.load.tilemapTiledJSON('boot-street-map', bootStreetMap);
      }
      create() {
        gameScene = this;
        sceneRef.current = this;
        const pref = preferencesRef.current,
          internalRes = pref?.internalResolution ?? 1,
          quality = resolveGraphicsQuality(pref?.graphicsQuality ?? 'high', deviceSignals());
        const map = this.make.tilemap({ key: 'boot-street-map' });
        this.collisions = (map.getObjectLayer('collision')?.objects || []).map(
          (o) => new Phaser.Geom.Rectangle(o.x || 0, o.y || 0, o.width || 0, o.height || 0),
        );
        this.interactionZones = (map.getObjectLayer('interactions')?.objects || []).map((o) => ({
          name: o.name || '',
          rect: new Phaser.Geom.Rectangle(o.x || 0, o.y || 0, o.width || 0, o.height || 0),
        }));
        this.interactionMarker = this.add.graphics().setDepth(7);
        for (const choice of ['goth', 'cyberpunk'] as const) {
          for (const facing of ['down', 'up', 'left', 'right'] as const)
            for (const moving of [true, false]) {
              const action = moving ? 'walk' : 'idle',
                sheet = `${choice}-${action}`;
              this.anims.create({
                key: animationKey(choice, facing, moving),
                frames: animationFrames(facing).map((frame) => ({ key: sheet, frame })),
                frameRate: moving ? 8 : 2,
                repeat: -1,
              });
            }
        }
        this.add.image(450, 210, 'boot-street').setDisplaySize(900, 420);
        this.add
          .rectangle(450, 210, 900, 420, 0x101128, pref?.lighting === false ? 0.23 : 0.12)
          .setBlendMode(Phaser.BlendModes.MULTIPLY);
        this.relay = softGlow(this, 860, 215, 110, 130, 0x46eee0, 0.28).setDepth(2);
        this.add
          .text(834, 158, 'RELÉ', {
            fontFamily: 'monospace',
            fontSize: '10px',
            color: '#ffb4d1',
            stroke: '#101325',
            strokeThickness: 3,
          })
          .setOrigin(0.5, 1)
          .setDepth(4);
        const drops =
          pref?.rain === false || pref?.particles === false || quality === 'low' ? 0 : quality === 'medium' ? 16 : 42;
        for (let i = 0; i < drops; i++) {
          const x = Phaser.Math.Between(0, 900),
            y = Phaser.Math.Between(0, 420);
          const rain = this.add.rectangle(x, y, 1, Phaser.Math.Between(8, 16), 0x83cbd6, 0.2).setDepth(2);
          this.tweens.add({
            targets: rain,
            y: 440,
            x: x - 30,
            duration: Phaser.Math.Between(800, 1500),
            repeat: -1,
            onRepeat: () => {
              rain.y = -20;
              rain.x = Phaser.Math.Between(0, 900);
            },
          });
        }
        const shadows = pref?.shadows !== false && quality !== 'low';
        this.npc = addNpc(this, 'nova-idle', 445, 332, shadows).setDepth(432);
        // La radio que Nova intenta escuchar: apoyada en el suelo, con la señal saliendo de la antena.
        const signal = this.add.circle(13, -44, 5).setStrokeStyle(0.8, 0x77e9df, 0.8);
        this.tweens.add({
          targets: signal,
          scale: { from: 0.3, to: 2 },
          alpha: { from: 0.9, to: 0 },
          duration: 1500,
          repeat: -1,
          repeatDelay: 500,
        });
        this.add
          .container(493, 335, [
            groundShadow(this, 44, shadows),
            this.add.sprite(0, 1, 'props', 4).setOrigin(0.5, 1),
            signal,
          ])
          .setDepth(435);
        this.add
          .text(445, 214, 'NOVA', {
            fontFamily: 'monospace',
            fontSize: '10px',
            color: '#77e9df',
            stroke: '#101325',
            strokeThickness: 3,
          })
          .setOrigin(0.5, 1)
          .setDepth(4);
        this.robot = this.makeServiceRobot(172, 322);
        this.robot.setScale(1.25).setVisible(false).setDepth(6);
        this.player = this.avatar(
          party.roleSlot === 'owner' ? STREET_SPAWNS.owner[0] : STREET_SPAWNS.guest[0],
          STREET_SPAWNS.owner[1],
          party.avatar,
        );
        this.cameras.main
          .setBounds(0, 0, 900, 420)
          .setZoom((pref?.cameraZoom ?? 1.04) * internalRes)
          .setRoundPixels(true)
          .startFollow(this.player, true, 0.12, 0.12)
          .setDeadzone(300 * internalRes, 150 * internalRes);
        this.cursors = this.input.keyboard!.createCursorKeys();
        const keys = pref?.keys ?? { up: 'W', down: 'S', left: 'A', right: 'D', interact: 'E' };
        this.keys = this.input.keyboard!.addKeys({
          UP: keys.up,
          DOWN: keys.down,
          LEFT: keys.left,
          RIGHT: keys.right,
          INTERACT: keys.interact,
        }) as Record<string, Phaser.Input.Keyboard.Key>;
        this.input.keyboard!.disableGlobalCapture();
        for (const [x, label] of [
          [185, 'CAFÉ LÚMEN'],
          [277, 'CASA'],
        ] as const)
          this.add
            .text(x, 197, label, {
              fontFamily: 'monospace',
              fontSize: '10px',
              color: '#ffe0b0',
              stroke: '#101325',
              strokeThickness: 4,
            })
            .setOrigin(0.5, 1)
            .setDepth(4);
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
        sceneReady = true;
        this.game.events.once(Phaser.Core.Events.POST_RENDER, () => syncLoop.current());
        pendingPeerMessages.splice(0).forEach((m) => {
          if (m.type === 'peer-joined' && m.playerId !== party.playerId) {
            this.ensureRemote(m.character === 'goth' ? 'goth' : 'cyberpunk');
            onPeer(true);
          } else if (m.type === 'move' && m.playerId !== party.playerId) {
            this.ensureRemote(m.character === 'goth' ? 'goth' : 'cyberpunk');
            if (this.canStand(m.x, m.y) && this.remote) {
              this.remoteTarget = { x: m.x, y: m.y };
              this.remoteLastUpdate = performance.now();
            }
            onMove(m.playerId, m.x, m.y);
          } else if (m.type === 'action' && m.playerId !== party.playerId && m.action === 'avatar')
            this.ensureRemote(m.character === 'goth' ? 'goth' : 'cyberpunk');
        });
      }
      canStand(x: number, y: number) {
        return !blockedAt(STREET_AREA, x, y);
      }
      avatar(x: number, y: number, choice: AvatarChoice) {
        const quality = resolveGraphicsQuality(preferencesRef.current?.graphicsQuality ?? 'high', deviceSignals()),
          sheet = `${choice}-idle`,
          shadow = groundShadow(this, 46, preferencesRef.current?.shadows !== false && quality !== 'low'),
          sprite = this.add
            .sprite(0, 0, sheet, 0)
            .setOrigin(0.5, 1)
            .setScale(bodyScale(choice, 'down', false));
        const c = this.add.container(x, y, [shadow, sprite]);
        c.setData('avatar', choice);
        c.setData('facing', 'down');
        c.setData('sprite', sprite);
        c.setDepth(5);
        return c;
      }
      animateActor(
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
        if (host.current) {
          const prefix = actor === this.player ? 'player' : 'peer';
          setData(host.current, `${prefix}Facing`, facing);
          setData(host.current, `${prefix}Animation`, key);
          setData(
            host.current,
            `${prefix}Frame`,
            String(moving ? walkFrameAtDistance(facing, Number(actor.getData('walkDistance') || 0)) : frame),
          );
        }
      }
      flashRelay() {
        this.tweens.add({ targets: this.relay, alpha: { from: 0.2, to: 1 }, duration: 240, yoyo: true, repeat: 2 });
      }
      makeServiceRobot(x: number, y: number) {
        const body = this.add.container(x, y, [
          this.add.ellipse(0, 29, 43, 10, 0x000000, 0.52),
          this.add.image(0, -4, 'service-robot').setDisplaySize(72, 72),
        ]);
        return body;
      }
      showNovaDialogue(text = 'La red cayó después de este edificio. ¿Siguen ahí?') {
        if (host.current) host.current.dataset.novaDialogue = text;
        this.dialogueBubble?.destroy();
        const bubble = this.add.container(445, 264).setDepth(1000).setAlpha(0);
        const panel = this.add.graphics();
        panel
          .fillStyle(0x0a0d17, 0.96)
          .lineStyle(2, 0x70ded6, 0.9)
          .fillRoundedRect(-138, -42, 276, 82, 7)
          .strokeRoundedRect(-138, -42, 276, 82, 7);
        const name = this.add.text(-124, -31, 'NOVA · CANAL ABIERTO', {
          fontFamily: 'monospace',
          fontSize: '9px',
          color: '#77e9df',
        });
        const line = this.add.text(-124, -12, text, {
          fontFamily: 'sans-serif',
          fontSize: '12px',
          color: '#f1edf4',
          wordWrap: { width: 248 },
          lineSpacing: 2,
        });
        bubble.add([panel, name, line]);
        this.dialogueBubble = bubble;
        this.tweens.add({ targets: bubble, alpha: 1, duration: 180 });
        this.time.delayedCall(4800, () => {
          if (!bubble.active) return;
          this.tweens.add({
            targets: bubble,
            alpha: 0,
            duration: 220,
            onComplete: () => {
              bubble.destroy();
              if (this.dialogueBubble === bubble) this.dialogueBubble = null;
            },
          });
        });
      }
      dispatchRobotToRelay() {
        if (host.current) host.current.dataset.robotAtRelay = 'false';
        this.tweens.killTweensOf(this.robot);
        this.robot.setPosition(172, 322).setAlpha(1).setVisible(true);
        this.tweens.chain({
          targets: this.robot,
          tweens: [
            { x: 300, y: 312, duration: 500, ease: 'Sine.InOut' },
            { x: 445, y: 280, duration: 560, ease: 'Sine.InOut' },
            { x: 640, y: 300, duration: 560, ease: 'Sine.InOut' },
            { x: 805, y: 285, duration: 420, ease: 'Sine.InOut' },
          ],
          onComplete: () => {
            if (host.current) host.current.dataset.robotAtRelay = 'true';
            this.flashRelay();
            this.tweens.add({ targets: this.robot, scaleX: 1.4, scaleY: 1.05, duration: 160, yoyo: true, repeat: 1 });
          },
        });
      }
      ensureRemote(choice: AvatarChoice) {
        if (this.remote && this.remoteAvatar === choice) return;
        if (this.remote) this.remote.destroy();
        this.remoteAvatar = choice;
        this.remoteTarget = {
          x: party.roleSlot === 'owner' ? STREET_SPAWNS.guest[0] : STREET_SPAWNS.owner[0],
          y: STREET_SPAWNS.owner[1],
        };
        this.remote = this.avatar(this.remoteTarget.x, this.remoteTarget.y, choice);
        this.remote.setAlpha(0.96);
      }
      update(_: number, delta: number) {
        const frameDelta = Math.min(delta, 100),
          seconds = Math.max(frameDelta / 1000, 0.001),
          followLerp = 1 - Math.exp((-0.12 * frameDelta) / (1000 / 60));
        this.cameras.main.lerp.set(followLerp, followLerp);
        if (preferencesRef.current?.diagnostics && activeRef.current)
          publishFrame(this.stats, this.game.renderer?.type === Phaser.WEBGL, this.game.loop.fpsLimit);
        if (!pausedRef.current && !isEditableTarget(document.activeElement)) {
          const pref = preferencesRef.current,
            pad = navigator.getGamepads?.()[0],
            dead = pref?.deadzone ?? 0.18,
            ax = pad?.axes[0] ?? 0,
            ay = pad?.axes[1] ?? 0,
            analogX = Math.abs(ax) > dead ? ax : 0,
            analogY = Math.abs(ay) > dead ? ay : 0,
            sensitivity = pref?.sensitivity ?? 1,
            step = 0.12 * frameDelta * sensitivity;
          let dx = 0,
            dy = 0;
          if (this.keys.LEFT.isDown || this.cursors.left.isDown || analogX < 0 || pad?.buttons[14]?.pressed) dx--;
          if (this.keys.RIGHT.isDown || this.cursors.right.isDown || analogX > 0 || pad?.buttons[15]?.pressed) dx++;
          if (this.keys.UP.isDown || this.cursors.up.isDown || analogY < 0 || pad?.buttons[12]?.pressed) dy--;
          if (this.keys.DOWN.isDown || this.cursors.down.isDown || analogY > 0 || pad?.buttons[13]?.pressed) dy++;
          if (analogX) dx = analogX;
          if (analogY) dy = analogY;
          if (touch.current.x) dx = touch.current.x;
          if (touch.current.y) dy = touch.current.y;
          const magnitude = Math.hypot(dx, dy);
          if (magnitude > 1) {
            dx /= magnitude;
            dy /= magnitude;
          }
          const oldX = this.player.x,
            oldY = this.player.y;
          if (dx || dy) {
            const next = resolveMove(STREET_AREA, oldX, oldY, oldX + dx * step, oldY + dy * step);
            this.player.x = next.x;
            this.player.y = next.y;
          }
          const movedX = this.player.x - oldX,
            movedY = this.player.y - oldY,
            worldSpeed = Math.hypot(movedX, movedY) / seconds,
            moving = worldSpeed > 4;
          this.animateActor(this.player, party.avatar, movedX, movedY, Math.hypot(movedX, movedY), moving);
          if (moving) {
            const now = performance.now();
            if (now - this.lastSent > 70 && socket?.isOpen()) {
              ((presence.place = 'city'),
                (presence.x = this.player.x),
                (presence.y = this.player.y),
                announcePresence());
              this.lastSent = now;
            }
          }
          const inside = (z: { x: number; y: number; w: number; h: number }) =>
              this.player.x >= z.x && this.player.x <= z.x + z.w && this.player.y >= z.y && this.player.y <= z.y + z.h,
            nearby =
              (doorsRef.current && TRACE_ZONES.find(inside)) ||
              (streetRef.current.eco && inside(ecoZone) && ecoZone) ||
              this.interactionZones.find((z) => Phaser.Geom.Rectangle.Contains(z.rect, this.player.x, this.player.y)),
            nearbyName = nearby?.name || '';
          if (nearbyName !== this.activeInteraction) {
            this.activeInteraction = nearbyName;
          }
          setData(host.current, 'nearbyInteraction', nearbyName);
          const interact =
            Phaser.Input.Keyboard.JustDown(this.keys.INTERACT) ||
            (!!pad?.buttons[preferencesRef.current?.gamepadButtons.interact ?? 0]?.pressed && !this.padInteract) ||
            touchInteract.current;
          touchInteract.current = false;
          this.padInteract = !!pad?.buttons[preferencesRef.current?.gamepadButtons.interact ?? 0]?.pressed;
          if (interact && nearby) {
            if (zoneRef.current?.(nearby.name)) {
              /* lo atiende la historia o una puerta */
            } else if (nearby.name === 'relay') {
              if (relayGate.current && socket?.isOpen()) socket.send({ type: 'action', action: 'activate-relay' });
              else onAction('relay-locked', party.playerId);
            } else if (nearby.name === 'nova' && socket?.isOpen())
              socket.send({ type: 'action', action: 'talk-to-nova' });
            else if (nearby.name === 'terminal' && socket?.isOpen())
              socket.send({ type: 'action', action: 'inspect-terminal' });
          }
        }
        if (pausedRef.current) Phaser.Input.Keyboard.JustDown(this.keys.INTERACT);
        if (this.streetSeen !== streetRef.current) this.awake.apply((this.streetSeen = streetRef.current));
        this.stageProps.draw(doorsRef.current);
        const spot = this.stageProps.arrow(guideRef.current) ?? MARKERS['city:' + guideRef.current];
        this.guideMarker.setVisible(Boolean(spot));
        if (spot) this.guideMarker.setPosition(spot[0], spot[1] + Math.sin(this.time.now / 220) * 5);
        this.player.setDepth(100 + this.player.y);
        facePlayer(this.npc, this.player.x);
        this.robot.setDepth(100 + this.robot.y + 36);
        if (this.remote) {
          const oldX = this.remote.x,
            oldY = this.remote.y;
          this.remote.x = Phaser.Math.Linear(oldX, this.remoteTarget.x, 1 - Math.exp(-frameDelta / 60));
          this.remote.y = Phaser.Math.Linear(oldY, this.remoteTarget.y, 1 - Math.exp(-frameDelta / 60));
          const remoteDx = this.remote.x - oldX,
            remoteDy = this.remote.y - oldY,
            remoteDistance = Math.hypot(remoteDx, remoteDy),
            remoteSpeed = remoteDistance / Math.max(frameDelta / 1000, 0.001),
            recentPeerMove = performance.now() - this.remoteLastUpdate < 180;
          this.animateActor(
            this.remote,
            this.remoteAvatar,
            remoteDx,
            remoteDy,
            remoteDistance,
            remoteSpeed > 4 || recentPeerMove,
          );
          this.remote.setDepth(100 + this.remote.y);
          setData(host.current, 'peerPosition', Math.round(this.remote.x) + ',' + Math.round(this.remote.y));
        }
        setData(host.current, 'playerPosition', Math.round(this.player.x) + ',' + Math.round(this.player.y));
      }
    }
    const renderer =
        window.location.search.includes('e2e-canvas') || preferencesRef.current?.renderer === 'canvas'
          ? Phaser.CANVAS
          : Phaser.AUTO,
      internalRes = preferencesRef.current?.internalResolution ?? 1;
    const game = new Phaser.Game({
      type: renderer,
      parent: host.current,
      width: 900 * internalRes,
      height: 420 * internalRes,
      backgroundColor: '#101325',
      render: { ...RENDER_CONFIG, batchSize: 2048 },
      scene: CityScene,
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      fps: { target: 60, limit: preferencesRef.current?.fpsLimit ?? 0 },
    });
    gameRef.current = game;
    game.loop.setFPSLimit(preferencesRef.current?.fpsLimit ?? 0);
    // La calle sigue montada por su conexión, pero no se dibuja mientras se está en casa o la pestaña está oculta.
    // Al despertar se olvidan las teclas: una E pulsada en casa no debe activar nada en la calle.
    syncLoop.current = () => {
      if (!sceneReady) return;
      if (document.hidden || !activeRef.current) {
        game.loop.sleep();
        return;
      }
      if (game.loop.running) return;
      gameScene?.input.keyboard?.resetKeys();
      gameScene?.stats.clear();
      game.loop.wake();
    };
    const visibility = () => {
      syncLoop.current();
      if (!document.hidden) socket?.resume();
    };
    const onMessage = (m: any) => {
      if (
        !sceneReady &&
        (m.type === 'peer-joined' || m.type === 'move' || (m.type === 'action' && m.action === 'avatar'))
      ) {
        pendingPeerMessages.push(m);
        return;
      }
      if (m.type === 'peer-joined' && m.playerId !== party.playerId) {
        gameScene?.ensureRemote(m.character === 'goth' ? 'goth' : 'cyberpunk');
        onPeer(true);
        announcePresence();
      } else if (m.type === 'peer-left') {
        onPeer(false);
        gameScene?.remote?.setAlpha(0.35);
      } else if (m.type === 'action' && m.action === 'activate-relay') {
        gameScene?.flashRelay();
        onAction(m.action, m.playerId);
      } else if (m.type === 'cooperative-reward') {
        onAction(m.type, m.playerId || '');
      } else if (
        m.type === 'action' &&
        [
          'sit',
          'hug',
          'dance',
          'study-pair',
          'apartment-changed',
          'hug-invite',
          'hug-decline',
          'go-home',
          'go-cafe',
          'go-roof',
          'go-balcony',
          'talk-to-nova',
          'inspect-terminal',
          'generator-plan',
          'generator-review',
          'generator-run',
          'robot-plan',
          'robot-review',
          'robot-run',
          'robot-swap',
          'vault-query',
          'duo-state',
          'relay-locked',
        ].includes(m.action)
      ) {
        if (m.action === 'generator-run') gameScene?.flashRelay();
        if (m.action === 'talk-to-nova') gameScene?.showNovaDialogue();
        if (m.action === 'inspect-terminal')
          gameScene?.showNovaDialogue('El terminal conserva una firma borrada a las 02:17.');
        if (m.action === 'robot-run') gameScene?.dispatchRobotToRelay();
        onAction(m.action, m.playerId, m.data);
      } else if (m.type === 'move') {
        if (m.playerId !== party.playerId) {
          const here = !m.data || m.data === 'city';
          gameScene?.ensureRemote(m.character === 'goth' ? 'goth' : 'cyberpunk');
          gameScene?.remote?.setVisible(here);
          if (here && gameScene?.canStand(m.x, m.y)) {
            gameScene.remoteTarget = { x: m.x, y: m.y };
            gameScene.remoteLastUpdate = performance.now();
          }
          onMove(m.playerId, m.x, m.y, m.data);
        }
      } else if (m.type === 'action' && m.playerId !== party.playerId && m.action === 'avatar') {
        gameScene?.ensureRemote(m.character === 'goth' ? 'goth' : 'cyberpunk');
      }
    };
    socket = openGameSocket(party, { onStatus, onPeer, onAction, onMessage });
    document.addEventListener('visibilitychange', visibility);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      socket?.close();
      game.destroy(true);
    };
  }, [
    party.room,
    party.inviteToken,
    party.sessionToken,
    party.playerId,
    party.avatar,
    onStatus,
    onPeer,
    onAction,
    onMove,
    preferences?.renderer,
    preferences?.internalResolution,
  ]);
  const interactionLabel = nearbyTarget.startsWith('session-')
    ? (doors?.verb(Number(nearbyTarget.slice(8))) ?? 'Mirar')
    : (ZONE_LABELS[nearbyTarget] ?? 'Interactuar');
  return (
    <div className="game-stage">
      <div className="game" ref={host} aria-label="Mapa multijugador del distrito Boot Sequence" />
      {nearbyTarget && !paused && (
        <div className="city-context-prompt" role="status" data-testid="city-context-prompt">
          <kbd>E</kbd>
          <span>{interactionLabel}</span>
          <small>o toca INTERACTUAR</small>
        </div>
      )}
      <TouchControls
        onMove={(v) => {
          touch.current = v;
        }}
        onInteract={() => {
          playInteractionCue(preferencesRef.current);
          touchInteract.current = true;
        }}
        disabled={!nearbyTarget}
        label={nearbyTarget ? interactionLabel : 'Acércate a un objeto'}
      />
    </div>
  );
}
