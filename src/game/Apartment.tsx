import type { HomeState } from './homeItems';
import { useCallback, useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import coupleSprites from '../assets/nullcity-couple-sprites.webp';
import gothWalkSprites from '../assets/nullcity-goth-walk.webp';
import gothIdleSprites from '../assets/nullcity-goth-idle.webp';
import cyberpunkWalkSprites from '../assets/nullcity-cyberpunk-walk.webp';
import cyberpunkIdleSprites from '../assets/nullcity-cyberpunk-idle.webp';
import apartmentBackground from '../assets/apartment-background.webp';
import cafeBackground from '../assets/cafe-lumen-interior.webp';
import roofBackground from '../assets/rooftop-night.webp';
import balconyBackground from '../assets/apartment-balcony-night.webp';
import tiaSprite from '../assets/nullcity-tia-idle.png';
import tarpImage from '../assets/nullcity-tarp.png';
import { NPC_CELL, addNpc, glowKey, groundShadow, softGlow } from './staging';
import petSprite from '../assets/nullcity-pet.png';
import apartmentMap from './apartment-map.json';
import type { AvatarChoice, Party } from './sessionTypes';
import { announcePresence, presence } from './sessionTypes';
import type { Preferences } from './SettingsPanel';
import { FrameDiagnostics, publishFrame } from './FrameDiagnostics';
import './apartment.css';
import { call } from '../api';
import { TouchControls, type TouchVector } from './TouchControls';
import { RENDER_CONFIG, deviceSignals, resolveGraphicsQuality, setData } from './graphicsQuality';
import { playInteractionCue } from './interactionSound';
import { isEditableTarget } from './keyboardGuard';
import {
  SIT_FRAME,
  bodyScale,
  poseFit,
  animationFrames,
  animationKey,
  facingFromVector,
  walkFrameAtDistance,
  type Facing,
} from './characterAnimation';
import {
  MARKERS,
  SEATS,
  SPAWNS,
  WALK_AREAS,
  ZONES,
  ZONE_LABELS,
  questArea,
  questZones,
  resolveMove,
} from './walkAreas';
import { CONSOLE_AT, CRATES } from '../datavault/quest';
import type { QuestView } from '../datavault/VaultQuest';
import { HOME_STAGE, stageArea, stageZones } from '../security/stage';
import { StageProps, preloadStageProps } from './stageProps';
import type { DoorView } from '../security/SessionQuest';
import propsSheet from '../assets/nullcity-props.png';
const QUEST_AREA = questArea(WALK_AREAS.cafe),
  QUEST_ZONES = [...questZones(), ...ZONES.cafe];
const zoneLabel = (zone: string, verb?: (id: number) => string) =>
  zone.startsWith('crate-')
    ? 'Abrir la caja'
    : zone.startsWith('session-')
      ? (verb?.(Number(zone.slice(8))) ?? 'Mirar esta puerta')
      : (ZONE_LABELS[zone] ?? 'Interactuar');

type ApartmentState = HomeState;
type SocialEvent = { action: string; playerId: string; sequence: number } | null;
type WorldMove = { playerId: string; x: number; y: number; place?: string; sequence: number } | null;
type Place = 'home' | 'cafe' | 'roof' | 'balcony';
type SceneHandle = {
  apply: (state: ApartmentState | null) => void;
  react: (action: string, sourceIsOwner: boolean) => void;
  movePeer: (x: number, y: number) => void;
  setPeerConnected: (connected: boolean) => void;
  travel: (place: Place) => void;
  cameraZoom: (zoom: number) => void;
  photo: () => string;
};

export function Apartment({
  party,
  playerId,
  peerConnected,
  peerAvatar,
  socialEvent,
  worldMove,
  onLeave,
  onStudy,
  onOpenVault,
  vaultDone = false,
  preferences,
  paused = false,
  initialPlace = 'home',
  guided = false,
  guideTarget = '',
  onPlace,
  onZone,
  quest = null,
  doors = null,
  onDesk,
  musicOn = false,
  onMusic,
}: {
  musicOn?: boolean;
  onMusic?: () => void;
  party: Party;
  playerId: string;
  peerConnected: boolean;
  peerAvatar: AvatarChoice;
  socialEvent: SocialEvent;
  worldMove: WorldMove;
  onLeave: () => void;
  onStudy: (pair: boolean) => void;
  onOpenVault?: () => void;
  vaultDone?: boolean;
  preferences?: Preferences;
  paused?: boolean;
  initialPlace?: Place;
  guided?: boolean;
  guideTarget?: string;
  onPlace?: (place: Place) => void;
  onZone?: (zone: string) => boolean;
  quest?: QuestView | null;
  doors?: DoorView | null;
  onDesk?: () => void;
}) {
  const questRef = useRef<QuestView | null>(quest),
    zoneRef = useRef(onZone);
  questRef.current = quest;
  const doorsRef = useRef<DoorView | null>(doors);
  doorsRef.current = doors;
  zoneRef.current = onZone;
  const mountedAt = useRef(Date.now()),
    peerAwayRef = useRef(false),
    guideRef = useRef(guideTarget);
  guideRef.current = guideTarget;
  const mount = useRef<HTMLDivElement>(null),
    scene = useRef<SceneHandle | null>(null),
    preferencesRef = useRef(preferences),
    pausedRef = useRef(paused),
    peerConnectedRef = useRef(peerConnected),
    onStudyRef = useRef(onStudy),
    contextActionRef = useRef<(target: string) => void>(() => {}),
    heldKeys = useRef(new Set<string>()),
    touchInteract = useRef(false),
    gameRef = useRef<Phaser.Game | null>(null),
    touch = useRef<TouchVector>({ x: 0, y: 0 });
  const tutorialKey = `nullcity-apartment-first-steps-v1:${playerId}`;
  const [state, setState] = useState<ApartmentState | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [social, setSocial] = useState(''),
    [photo, setPhoto] = useState(''),
    [place, setPlace] = useState<Place>(initialPlace),
    [hugInvite, setHugInvite] = useState(false),
    [tiaTalk, setTiaTalk] = useState(false),
    [nearbyTarget, setNearbyTarget] = useState(''),
    [tutorialStep, setTutorialStep] = useState<'move' | 'computer' | 'done'>(() =>
      localStorage.getItem(tutorialKey) === 'done' ? 'done' : 'move',
    );
  const fetchState = useCallback(async () => {
    const response = await call(`/api/apartment?room=${encodeURIComponent(party.room)}`, party.sessionToken);
    if (!response.ok) throw new Error('No se pudo recuperar el hogar compartido.');
    setState(await response.json());
  }, [party.room, party.sessionToken]);
  useEffect(() => {
    void fetchState().catch((e) => setError(String(e.message || e)));
  }, [fetchState]);
  useEffect(() => {
    preferencesRef.current = preferences;
    pausedRef.current = paused;
    peerConnectedRef.current = peerConnected;
    onStudyRef.current = onStudy;
    scene.current?.cameraZoom((preferences?.cameraZoom ?? 1.04) * (preferences?.internalResolution ?? 1));
    scene.current?.setPeerConnected(peerConnected);
    if (gameRef.current && preferences) gameRef.current?.loop?.setFPSLimit(preferences.fpsLimit);
  }, [preferences, paused, peerConnected, onStudy]);
  useEffect(() => {
    const typing = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      (target.matches('input,textarea,select,[contenteditable="true"]') ||
        Boolean(target.closest('[data-editor-active="true"]')));
    const down = (event: KeyboardEvent) => {
      if (event.repeat || typing(event.target) || pausedRef.current) return;
      const key = event.key.toUpperCase();
      if (
        [
          'W',
          'A',
          'S',
          'D',
          'ARROWUP',
          'ARROWDOWN',
          'ARROWLEFT',
          'ARROWRIGHT',
          (preferencesRef.current?.keys.interact ?? 'E').toUpperCase(),
        ].includes(key)
      ) {
        const firstPress = !heldKeys.current.has(key);
        heldKeys.current.add(key);
        if (
          firstPress &&
          key === (preferencesRef.current?.keys.interact ?? 'E').toUpperCase() &&
          mount.current?.dataset.homeNearbyTarget
        )
          playInteractionCue(preferencesRef.current);
        if (key.startsWith('ARROW')) event.preventDefault();
      }
    };
    const up = (event: KeyboardEvent) => heldKeys.current.delete(event.key.toUpperCase());
    const clear = () => heldKeys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
      heldKeys.current.clear();
    };
  }, []);
  useEffect(() => {
    const timer = window.setInterval(() => {
      const target = mount.current?.dataset.homeNearbyTarget || '';
      setNearbyTarget((current) => (current === target ? current : target));
      if (mount.current?.dataset.homeMoved === 'true')
        setTutorialStep((current) => {
          if (current !== 'move') return current;
          localStorage.setItem(tutorialKey, 'computer');
          return 'computer';
        });
    }, 160);
    return () => clearInterval(timer);
  }, [tutorialKey]);
  useEffect(() => {
    if (!mount.current) return;
    class RoomScene extends Phaser.Scene {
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
      roomState: ApartmentState | null = null;
      constructor() {
        super('shared-home');
      }
      preload() {
        this.load.spritesheet('couple-poses', coupleSprites, { frameWidth: 256, frameHeight: 384 });
        this.load.spritesheet('goth-walk', gothWalkSprites, { frameWidth: 111, frameHeight: 300 });
        this.load.spritesheet('goth-idle', gothIdleSprites, { frameWidth: 111, frameHeight: 300 });
        this.load.spritesheet('cyberpunk-walk', cyberpunkWalkSprites, { frameWidth: 111, frameHeight: 300 });
        this.load.spritesheet('cyberpunk-idle', cyberpunkIdleSprites, { frameWidth: 111, frameHeight: 300 });
        this.load.image('apartment-background', apartmentBackground);
        this.load.image('cafe-background', cafeBackground);
        this.load.image('roof-background', roofBackground);
        this.load.image('balcony-background', balconyBackground);
        this.load.spritesheet('tia-idle', tiaSprite, NPC_CELL);
        this.load.spritesheet('pet', petSprite, { frameWidth: 32, frameHeight: 32 });
        this.load.spritesheet('props', propsSheet, { frameWidth: 48, frameHeight: 48 });
        this.load.image('tarp', tarpImage);
        preloadStageProps(this);
        this.load.tilemapTiledJSON('apartment-map', apartmentMap);
      }
      create() {
        for (const choice of ['goth', 'cyberpunk'] as const)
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
        for (const [name, offset] of [
          ['pet-cyan', 0],
          ['pet-rose', 4],
        ] as const)
          this.anims.create({
            key: name,
            frames: [0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 3, 3, 3].map((frame) => ({
              key: 'pet',
              frame: frame + offset,
            })),
            frameRate: 4,
            repeat: -1,
          });
        const map = this.make.tilemap({ key: 'apartment-map' });
        this.collisions = (map.getObjectLayer('collision')?.objects || []).map(
          (o) => new Phaser.Geom.Rectangle(o.x || 0, o.y || 0, o.width || 0, o.height || 0),
        );
        this.interactionZones = (map.getObjectLayer('interactions')?.objects || []).map((o) => ({
          name: o.name || '',
          rect: new Phaser.Geom.Rectangle(o.x || 0, o.y || 0, o.width || 0, o.height || 0),
        }));
        const pref = preferencesRef.current,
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
        this.cafeLayer = this.makeSocialPlace('cafe');
        this.roofLayer = this.makeSocialPlace('roof');
        this.balconyLayer = this.makeSocialPlace('balcony');
        const localX = party.roleSlot === 'owner' ? 392 : 452,
          peerX = party.roleSlot === 'owner' ? 452 : 392;
        this.local = this.avatar(localX, 392, party.avatar);
        this.peer = this.avatar(peerX, 392, peerAvatar);
        this.peer.setVisible(peerConnectedRef.current);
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
        this.pet = this.bot(560, 375, state?.petStyle || 'bot-cyan');
        this.apply(state);
        this.travel(place);
      }
      makeSocialPlace(kind: 'cafe' | 'roof' | 'balcony') {
        const layer = this.add.container(0, 0).setVisible(false);
        const background =
          kind === 'cafe' ? 'cafe-background' : kind === 'roof' ? 'roof-background' : 'balcony-background';
        layer.add(this.add.image(450, 250, background).setDisplaySize(900, 500));
        layer.add(this.add.rectangle(450, 250, 900, 500, 0x111322, 0.08).setBlendMode(Phaser.BlendModes.MULTIPLY));
        if (kind === 'cafe') {
          // Atiende detrás de la barra: el mismo fondo, recortado desde la orilla de la barra, la tapa de la cintura para abajo.
          const tia = addNpc(this, 'tia-idle', 606, 217, false).setName('Tía Pixel');
          layer.addAt(tia, 1);
          layer.addAt(this.add.image(450, 250, background).setDisplaySize(900, 500).setCrop(560, 168, 95, 90), 2);
          layer.add(
            this.add.container(CONSOLE_AT.x, CONSOLE_AT.y, [
              groundShadow(this, 46),
              this.add.sprite(0, 1, 'props', 3).setOrigin(0.5, 1),
            ]),
          );
          layer.add(
            this.add.text(572, 99, 'TÍA PIXEL', {
              fontFamily: 'monospace',
              fontSize: '12px',
              color: '#ffe1bd',
              stroke: '#211521',
              strokeThickness: 3,
            }),
          );
        } else if (kind === 'roof') {
          const firefly = softGlow(this, 472, 175, 16, 16, 0xffd59a, 0.95);
          layer.add(firefly);
          this.tweens.add({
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
          const steam = softGlow(this, 293, 196, 24, 40, 0xf5d6cc, 0.3);
          layer.add(steam);
          this.tweens.add({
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
            [mine, theirs] = party.roleSlot === 'owner' ? [spots.owner, spots.guest] : [spots.guest, spots.owner];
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
        const view = doorsRef.current;
        return view && (view.stage ?? HOME_STAGE).place === this.place ? view : null;
      }
      react(action: string, sourceIsOwner: boolean) {
        if (mount.current) mount.current.dataset.homeSocialPose = action;
        const actor = sourceIsOwner ? this.local : this.peer;
        const pose = (who: Phaser.GameObjects.Container, frame: number) => {
          const sprite = who.getData('sprite') as Phaser.GameObjects.Sprite,
            who2 = who.getData('avatar') as AvatarChoice,
            fit = poseFit(who2, frame);
          sprite.anims.stop();
          sprite
            .setTexture('couple-poses', (who2 === 'goth' ? 0 : 8) + frame)
            .setOrigin(0.5, fit.originY)
            .setScale(fit.scale);
          who.setData('animationKey', 'social');
        };
        const restore = (who: Phaser.GameObjects.Container) => {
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
        };
        if (action === 'sit') {
          this.localActing = true;
          this.peerActing = true;
          const [mine, theirs] = party.roleSlot === 'owner' ? SEATS[this.place] : [...SEATS[this.place]].reverse();
          // Cada lugar tiene dónde sentarse; quien está en otra escena no se mueve.
          for (const [who, spot] of [
            [this.local, mine],
            [this.peer, theirs],
          ] as const) {
            this.tweens.killTweensOf(who);
            who.setScale(1).setAngle(0).setPosition(spot[0], spot[1]);
            pose(who, SIT_FRAME);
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
          pose(this.local, 6);
          pose(this.peer, 6);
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
            restore(this.local);
            restore(this.peer);
          });
        } else if (action === 'dance') {
          pose(actor, 7);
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
              restore(actor);
              if (actor === this.local) this.localActing = false;
              else this.peerActing = false;
            },
          });
        }
      }
      drawComputer(g: Phaser.GameObjects.Graphics, x: number, label: string) {
        g.fillStyle(0x57404f).fillRect(x, 250, 120, 18);
        g.fillStyle(0x493444).fillRect(x + 12, 268, 8, 54);
        g.fillStyle(0x493444).fillRect(x + 100, 268, 8, 54);
        g.fillStyle(0x1a2234).fillRoundedRect(x + 28, 184, 68, 55, 4);
        g.lineStyle(3, 0x70dcd7).strokeRoundedRect(x + 28, 184, 68, 55, 4);
        g.fillStyle(0x72e2da, 0.72).fillRect(x + 37, 194, 48, 32);
        this.add.text(x + 16, 330, label, { fontFamily: 'monospace', fontSize: '9px', color: '#dfd9e7' });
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
        if (mount.current) {
          const prefix = actor === this.local ? 'homeLocal' : 'homePeer';
          setData(mount.current, `${prefix}Facing`, facing);
          setData(mount.current, `${prefix}Animation`, key);
          setData(
            mount.current,
            `${prefix}Frame`,
            String(moving ? walkFrameAtDistance(facing, Number(actor.getData('walkDistance') || 0)) : frame),
          );
        }
      }
      interact() {
        this.localActing = true;
        const sprite = this.local.getData('sprite') as Phaser.GameObjects.Sprite,
          avatar = this.local.getData('avatar') as AvatarChoice,
          facing = (this.local.getData('facing') || 'down') as Facing;
        this.animateActor(this.local, avatar, 0, 0, 0, false);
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
        if (mount.current) mount.current.dataset.homeSocialPose = 'interact';
      }
      bot(x: number, y: number, style: string) {
        const rose = style === 'bot-rose',
          sprite = this.add
            .sprite(0, 0, 'pet', rose ? 4 : 0)
            .setOrigin(0.5, 1)
            .setScale(1.5);
        sprite.play(rose ? 'pet-rose' : 'pet-cyan');
        return this.add.container(x, y, [groundShadow(this, 26), sprite]);
      }
      apply(next: ApartmentState | null) {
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
          this.pet = this.bot(x, y, next.petStyle).setVisible(this.place === 'home' || this.place === 'balcony');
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
        this.peer.setVisible(connected && !peerAwayRef.current);
        if (!connected) this.peer.setData('target', undefined);
      }
      update(_: number, delta: number) {
        const pref = preferencesRef.current,
          frameDelta = Math.min(delta, 100),
          seconds = Math.max(frameDelta / 1000, 0.001);
        if (pref?.diagnostics)
          publishFrame(this.stats, this.game.renderer?.type === Phaser.WEBGL, this.game.loop.fpsLimit);
        const pad = navigator.getGamepads?.()[0],
          dead = pref?.deadzone ?? 0.18,
          ax = pad?.axes[0] ?? 0,
          ay = pad?.axes[1] ?? 0;
        let dx = 0,
          dy = 0,
          interactPressed = false;
        if (!pausedRef.current && !isEditableTarget(document.activeElement)) {
          const held = heldKeys.current,
            keys = pref?.keys ?? {},
            step = 0.12 * frameDelta * (pref?.sensitivity ?? 1);
          if (this.keys.LEFT.isDown || held.has((keys.left ?? 'A').toUpperCase()) || pad?.buttons[14]?.pressed) dx--;
          if (this.keys.RIGHT.isDown || held.has((keys.right ?? 'D').toUpperCase()) || pad?.buttons[15]?.pressed) dx++;
          if (this.keys.UP.isDown || held.has((keys.up ?? 'W').toUpperCase()) || pad?.buttons[12]?.pressed) dy--;
          if (this.keys.DOWN.isDown || held.has((keys.down ?? 'S').toUpperCase()) || pad?.buttons[13]?.pressed) dy++;
          if (Math.abs(ax) > dead) dx = ax;
          if (Math.abs(ay) > dead) dy = ay;
          if (touch.current.x) dx = touch.current.x;
          if (touch.current.y) dy = touch.current.y;
          const interactDown = held.has((keys.interact ?? 'E').toUpperCase()) || touchInteract.current;
          interactPressed = interactDown && !this.interactHeld;
          this.interactHeld = interactDown;
          touchInteract.current = false;
          const magnitude = Math.hypot(dx, dy);
          if (magnitude > 1) {
            dx /= magnitude;
            dy /= magnitude;
          }
          const oldX = this.local.x,
            oldY = this.local.y;
          if (dx || dy) {
            const next = resolveMove(
              questRef.current && this.place === 'cafe'
                ? QUEST_AREA
                : this.stageView()
                  ? stageArea(WALK_AREAS[this.place], doorsRef.current!.stage ?? HOME_STAGE)
                  : WALK_AREAS[this.place],
              oldX,
              oldY,
              oldX + dx * step,
              oldY + dy * step,
            );
            if (next.x !== oldX || next.y !== oldY) {
              this.local.x = next.x;
              this.local.y = next.y;
              setData(mount.current, 'homeMoved', 'true');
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
            this.animateActor(this.local, party.avatar, movedX, movedY, Math.hypot(movedX, movedY), true);
            const now = performance.now(),
              ws = (window as any).__nullCitySocket as WebSocket | undefined;
            if (now - this.lastMove > 80 && ws?.readyState === WebSocket.OPEN) {
              presence.place = this.place;
              presence.x = this.local.x;
              presence.y = this.local.y;
              announcePresence();
              this.lastMove = now;
            }
          } else if (!this.localActing) this.animateActor(this.local, party.avatar, 0, 0, 0, false);
          const nearby = (
              questRef.current && this.place === 'cafe'
                ? QUEST_ZONES
                : this.stageView()
                  ? [...stageZones(doorsRef.current!.stage ?? HOME_STAGE, this.time.now), ...ZONES[this.place]]
                  : ZONES[this.place]
            ).find(
              (z) =>
                this.local.x >= z.x && this.local.x <= z.x + z.w && this.local.y >= z.y && this.local.y <= z.y + z.h,
            ),
            nearbyName = nearby?.name || '';
          if (nearbyName !== this.activeInteraction) {
            this.activeInteraction = nearbyName;
          }
          setData(mount.current, 'homeNearbyTarget', nearbyName);
          if (interactPressed && nearby) {
            this.interact();
            contextActionRef.current(nearby.name);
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
            this.animateActor(this.peer, peerAvatar, peerDx, peerDy, peerDistance, true);
          } else if (!this.peerActing) this.animateActor(this.peer, peerAvatar, 0, 0, 0, false);
        }
        this.drawQuest();
        this.stageProps.draw(this.stageView());
        const aim = guideRef.current,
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
        const el = mount.current;
        setData(el, 'homePeerPosition', Math.round(this.peer.x) + ',' + Math.round(this.peer.y));
        setData(el, 'homeLocalPosition', Math.round(this.local.x) + ',' + Math.round(this.local.y));
        setData(el, 'homePeerVisible', String(this.peer.visible));
        setData(el, 'homeNearbyTarget', this.activeInteraction);
      }
      /** Cajas y pantalla del reto SQL. Solo se redibuja cuando cambia la vista. */
      drawQuest() {
        const view = this.place === 'cafe' ? questRef.current : null;
        if (view === this.questSeen) return;
        this.questSeen = view;
        this.questProps.forEach((p) => p.destroy());
        this.questProps = [];
        if (!view) return;
        const text = (x: number, y: number, value: string, size: number, color: string) =>
          this.add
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
        this.questProps.push(this.add.container(450, 362, [this.add.image(0, 0, 'tarp')]).setDepth(50));
        for (const c of CRATES) {
          const hit = view.lit?.get(c.id),
            picked = view.guess.includes(c.id),
            seen = view.opened.includes(c.id),
            empty = [2, 4].includes(c.id),
            parts: Phaser.GameObjects.GameObject[] = [groundShadow(this, 46)];
          if (hit) {
            const glow = softGlow(this, 0, -18, 120, 96, 0xffc45e, 0.7);
            this.tweens.add({ targets: glow, alpha: { from: 0.45, to: 0.85 }, duration: 650, yoyo: true, repeat: -1 });
            parts.push(glow);
          }
          const box = this.add.sprite(0, 1, 'props', seen || hit ? (empty ? 2 : 1) : 0).setOrigin(0.5, 1);
          if (view.lit && !hit) box.setAlpha(0.45);
          parts.push(box);
          if (picked) parts.push(this.add.rectangle(0, -20, 56, 52).setStrokeStyle(3, 0x7fe3da));
          if (hit) {
            parts.push(text(0, -46, hit.label.replace(' · ', '\n'), 10, '#fff3d6'));
            parts.push(text(-26, -2, String(hit.order), 14, '#ffd27a'));
          }
          const container = this.add.container(c.x, c.y, parts).setDepth(100 + c.y);
          if (hit) {
            container.setScale(0.92);
            this.tweens.add({
              targets: container,
              scale: 1,
              duration: 260,
              delay: (hit.order - 1) * 110,
              ease: 'Back.easeOut',
            });
          }
          box.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
            if (questRef.current?.picking) zoneRef.current?.('crate-' + c.id);
          });
          this.questProps.push(container);
        }
      }
      takePhoto() {
        return this.game.canvas.toDataURL('image/png');
      }
    }
    const internalRes = preferencesRef.current?.internalResolution ?? 1,
      renderer =
        window.location.search.includes('e2e-canvas') || preferencesRef.current?.renderer === 'canvas'
          ? Phaser.CANVAS
          : Phaser.AUTO;
    const game = new Phaser.Game({
      type: renderer,
      parent: mount.current,
      width: 900 * internalRes,
      height: 500 * internalRes,
      backgroundColor: '#171824',
      render: { ...RENDER_CONFIG, batchSize: 2048 },
      scene: RoomScene,
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      fps: { target: 60, limit: preferencesRef.current?.fpsLimit ?? 0 },
    });
    gameRef.current = game;
    game.loop.setFPSLimit(preferencesRef.current?.fpsLimit ?? 0);
    const visibility = () => (document.hidden ? game.loop.sleep() : game.loop.wake());
    document.addEventListener('visibilitychange', visibility);
    game.events.once('ready', () => {
      const active = game.scene.getScene('shared-home') as RoomScene;
      active.events.once(Phaser.Scenes.Events.CREATE, () => {
        scene.current = {
          apply: (s) => active.apply(s),
          react: (a, o) => active.react(a, o),
          movePeer: (x, y) => active.movePeer(x, y),
          setPeerConnected: (connected) => active.setPeerConnected(connected),
          travel: (p) => active.travel(p),
          cameraZoom: (zoom) => active.cameras.main.setZoom(zoom),
          photo: () => active.takePhoto(),
        };
        active.apply(state);
        active.setPeerConnected(peerConnectedRef.current);
        if (game.canvas) game.canvas.tabIndex = 0;
      });
    });
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      game.destroy(true);
      scene.current = null;
    };
  }, [party.avatar, peerAvatar, preferences?.renderer, preferences?.internalResolution]);
  useEffect(() => scene.current?.apply(state), [state]);
  useEffect(() => scene.current?.travel(place), [place]);
  // Viajar desde un menú también mueve esta escena cuando ya estaba abierta en otro lugar.
  useEffect(() => setPlace(initialPlace), [initialPlace]);
  useEffect(() => {
    if (!worldMove || worldMove.playerId === playerId) return;
    peerAwayRef.current = Boolean(worldMove.place && worldMove.place !== place);
    if (peerAwayRef.current) scene.current?.setPeerConnected(false);
    else scene.current?.movePeer(worldMove.x, worldMove.y);
  }, [worldMove, playerId, place]);
  useEffect(() => {
    const spawn = SPAWNS[place][party.roleSlot === 'owner' ? 'owner' : 'guest'];
    presence.place = place;
    presence.x = spawn[0];
    presence.y = spawn[1];
    announcePresence();
  }, [place, party.roleSlot]);
  useEffect(() => {
    if (!socialEvent) return;
    if (socialEvent.action === 'hug-invite') {
      if (socialEvent.playerId === playerId) {
        setHugInvite(false);
        setSocial('Invitación enviada; tu pareja decide si aceptar.');
        return;
      }
      setHugInvite(true);
      setSocial('Tu pareja te invita a un abrazo. Tú decides si aceptar.');
      return;
    }
    if (socialEvent.action === 'hug-decline') {
      setHugInvite(false);
      setSocial('Invitación declinada; pueden seguir su paseo con calma.');
      return;
    }
    if (
      socialEvent.action === 'go-cafe' ||
      socialEvent.action === 'go-roof' ||
      socialEvent.action === 'go-balcony' ||
      socialEvent.action === 'go-home'
    ) {
      if (guided || socialEvent.sequence < mountedAt.current) return;
      const next: Place =
        socialEvent.action === 'go-cafe'
          ? 'cafe'
          : socialEvent.action === 'go-roof'
            ? 'roof'
            : socialEvent.action === 'go-balcony'
              ? 'balcony'
              : 'home';
      setPlace(next);
      scene.current?.travel(next);
      setSocial(
        next === 'cafe' ? 'Llegaron juntos al Café Lúmen.' : 'La azotea tiene una vista tranquila de la ciudad.',
      );
      return;
    }
    if (socialEvent.action === 'apartment-changed' || socialEvent.action === 'cooperative-reward') {
      void fetchState().catch((e) => setError(String(e.message || e)));
      return;
    }
    if (socialEvent.action === 'sit' || socialEvent.action === 'hug' || socialEvent.action === 'dance') {
      setHugInvite(false);
      const own = socialEvent.playerId === playerId;
      scene.current?.react(socialEvent.action, own);
      setSocial(
        own
          ? `Te pusiste a ${socialEvent.action === 'sit' ? 'descansar' : socialEvent.action === 'hug' ? 'abrazar' : 'bailar'}.`
          : `Tu pareja decidió ${socialEvent.action === 'sit' ? 'sentarse contigo' : socialEvent.action === 'hug' ? 'abrazarte' : 'bailar contigo'}.`,
      );
    }
  }, [socialEvent, fetchState, playerId]);
  // Cambiar de lugar funciona aunque la conexión parpadee; avisarle a la pareja, solo si hay conexión.
  const signal = (action: string) => {
    playInteractionCue(preferencesRef.current);
    if (action === 'hug-request' && !peerConnected) {
      setSocial('Tu pareja aún no está conectada; el abrazo puede esperar.');
      return;
    }
    const next = (
      { 'go-cafe': 'cafe', 'go-roof': 'roof', 'go-balcony': 'balcony', 'go-home': 'home' } as Record<
        string,
        Place | undefined
      >
    )[action];
    if (next) {
      setPlace(next);
      scene.current?.travel(next);
    }
    const ws = (window as any).__nullCitySocket as WebSocket | undefined;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'action', action }));
      if (action === 'hug-invite') setSocial('Invitación enviada; el abrazo solo ocurre si tu pareja acepta.');
    } else if (!next) setError('La conexión se está recuperando; inténtalo de nuevo.');
  };
  const interactWithTarget = (target: string) => {
    if (onZone?.(target)) return;
    if (target === 'door' || target === 'exit') {
      onLeave();
      return;
    }
    if (target === 'tia') {
      setTiaTalk(true);
      return;
    }
    if (target.startsWith('computer-')) {
      localStorage.setItem(tutorialKey, 'done');
      setTutorialStep('done');
      onDesk?.();
    } else if (target === 'resting-couch' || target === 'bedroom') {
      signal('sit');
      setSocial('Se tomaron una pausa en casa. No cambia el progreso de la misión.');
    }
  };
  contextActionRef.current = interactWithTarget;
  const startStudy = (pair = false) => {
    localStorage.setItem(tutorialKey, 'done');
    setTutorialStep('done');
    onStudy(pair);
  };
  const update = async (patch: Partial<Pick<ApartmentState, 'furnitureId' | 'lightingId' | 'petStyle'>>) => {
    if (!state) return;
    setBusy(true);
    setError('');
    try {
      const next = { ...state, ...patch };
      const res = await call('/api/apartment', party.sessionToken, {
        method: 'PUT',
        json: {
          room: party.room,
          furnitureId: next.furnitureId,
          lightingId: next.lightingId,
          petStyle: next.petStyle,
        },
      });
      if (!res.ok)
        throw new Error(
          res.status === 403 ? 'Ese objeto todavía está bloqueado.' : 'No se pudo guardar la decoración.',
        );
      setState(next);
      signal('apartment-changed');
    } catch (e) {
      setError(String((e as Error).message || e));
    } finally {
      setBusy(false);
    }
  };
  const purchase = async (itemId: string) => {
    setBusy(true);
    setError('');
    try {
      const res = await call('/api/apartment/purchase', party.sessionToken, {
        method: 'POST',
        json: { room: party.room, itemId },
      });
      if (!res.ok)
        throw new Error(
          res.status === 409
            ? 'Necesitas más monedas o el objeto ya se desbloqueó.'
            : 'No se pudo desbloquear el objeto.',
        );
      await fetchState();
      signal('apartment-changed');
    } catch (e) {
      setError(String((e as Error).message || e));
    } finally {
      setBusy(false);
    }
  };
  const takePhoto = () => {
    const image = scene.current?.photo();
    if (!image) return;
    setPhoto(image);
    localStorage.setItem(`nullcity-home-photo:${party.room}`, image);
  };
  useEffect(() => {
    onPlace?.(place);
  }, [place, onPlace]);
  return (
    <section className="apartment-shell" aria-labelledby="apartment-title" aria-label="Un lugar para volver">
      <header className="apartment-head">
        <div>
          <small>// HOGAR COMPARTIDO · SALA {party.room}</small>
          <h2 id="apartment-title" data-testid="apartment-title">
            {place === 'home'
              ? 'Un lugar para volver'
              : place === 'cafe'
                ? 'Café Lúmen'
                : place === 'balcony'
                  ? 'El balcón compartido'
                  : 'La azotea bajo la lluvia'}
          </h2>
          <p>Su hogar persiste entre misiones. La decoración es compartida; las monedas son personales.</p>
          <div className="apartment-invite">
            <small data-testid="apartment-room-code">{party.room}</small>
            <code data-testid="apartment-invite-token">{party.inviteToken}</code>
            <button
              data-testid="copy-invite"
              onClick={() => navigator.clipboard?.writeText(`${party.room} ${party.inviteToken}`)}
            >
              COPIAR INVITACIÓN
            </button>
          </div>
          <nav className="apartment-places" aria-label="Espacios sociales">
            <button data-testid="place-home" aria-pressed={place === 'home'} onClick={() => signal('go-home')}>
              Hogar
            </button>
            <button data-testid="place-cafe" aria-pressed={place === 'cafe'} onClick={() => signal('go-cafe')}>
              Café Lúmen
            </button>
            <button data-testid="place-roof" aria-pressed={place === 'roof'} onClick={() => signal('go-roof')}>
              Azotea
            </button>
            <button data-testid="place-balcony" aria-pressed={place === 'balcony'} onClick={() => signal('go-balcony')}>
              Balcón
            </button>
          </nav>
          {place === 'cafe' && (
            <button
              className="apartment-npc-action"
              data-testid="talk-to-tia"
              onClick={() => {
                setTiaTalk((v) => !v);
                setSocial(
                  'Tía Pixel les deja dos tazas y baja la música. “No todo tiene que convertirse en una misión; a veces basta con sentarse juntos.”',
                );
              }}
            >
              E · HABLAR CON TÍA PIXEL
            </button>
          )}
          {place === 'roof' && (
            <button className="apartment-npc-action" data-testid="roof-rest" onClick={() => signal('sit')}>
              SENTARSE JUNTOS A MIRAR LA LLUVIA
            </button>
          )}
          {place === 'balcony' && (
            <button
              className="apartment-npc-action"
              data-testid="balcony-tea"
              onClick={() => {
                signal('sit');
                setSocial('Se acomodan con una taza caliente mientras la lluvia baja el ritmo de la ciudad.');
              }}
            >
              COMPARTIR UN TÉ EN SILENCIO
            </button>
          )}
          {place === 'cafe' && !tiaTalk && (
            <button
              className="apartment-talk"
              data-testid="talk-tia"
              style={{
                position: 'fixed',
                left: '50%',
                bottom: 64,
                transform: 'translateX(-50%)',
                zIndex: 59,
                background: '#68ded4',
                color: '#111',
                border: 0,
                padding: '10px 14px',
                font: '12px monospace',
                cursor: 'pointer',
              }}
              onClick={() => setTiaTalk(true)}
            >
              HABLAR CON TÍA PIXEL · E
            </button>
          )}
          {tiaTalk && place === 'cafe' && (
            <div
              className="apartment-dialogue tia-dialogue"
              data-testid="tia-dialogue"
              style={{ position: 'fixed', right: 16, bottom: 96, zIndex: 59, width: 'min(440px,calc(100vw - 2rem))' }}
            >
              <img src={tiaSprite} alt="Tía Pixel, barista del Café Lúmen" />
              <div>
                <small>TÍA PIXEL · CAFÉ LÚMEN</small>
                <p>“No todo tiene que convertirse en una misión. A veces basta con sentarse juntos.”</p>
              </div>
              {onOpenVault && (
                <button
                  data-testid="open-vault"
                  onClick={() => {
                    setTiaTalk(false);
                    onOpenVault();
                  }}
                >
                  {vaultDone ? 'REVISAR EL INVENTARIO OTRA VEZ' : 'AYUDAR CON EL INVENTARIO'}
                </button>
              )}
              <button onClick={() => setTiaTalk(false)}>SEGUIR PASEANDO</button>
            </div>
          )}
        </div>
        <div className="apartment-head-actions">
          <span data-testid="apartment-wallet">◈ {state?.coins ?? 0} monedas</span>
          <button onClick={onMusic} data-testid="apartment-music">
            {musicOn ? 'MÚSICA · ON' : 'MÚSICA AMBIENTAL'}
          </button>
          <button onClick={onLeave} data-testid="leave-apartment">
            VOLVER A LA CIUDAD
          </button>
        </div>
      </header>
      <div className="apartment-stage">
        <div
          className="apartment-phaser"
          ref={mount}
          data-testid="apartment-scene"
          aria-label="Apartamento compartido, usa WASD o flechas para caminar"
        />
        {tutorialStep !== 'done' && (
          <div className="apartment-controls-hint" aria-label="Controles del apartamento">
            <span>
              <kbd>W</kbd>
              <kbd>A</kbd>
              <kbd>S</kbd>
              <kbd>D</kbd> / <kbd>← ↑ ↓ →</kbd> CAMINAR
            </span>
            <span>
              <kbd>E</kbd> INTERACTUAR CERCA
            </span>
          </div>
        )}
        {place === 'home' && tutorialStep !== 'done' && (
          <aside className="apartment-onboarding" data-testid="apartment-onboarding" aria-live="polite">
            <small>{tutorialStep === 'move' ? 'PRIMER PASO · EXPLORAR' : 'SIGUIENTE · INTERACTUAR'}</small>
            <p>
              {tutorialStep === 'move'
                ? `${matchMedia('(pointer:coarse)').matches ? 'Muévete con el control de la izquierda.' : 'Muévete con WASD o las flechas.'} ${peerConnected ? 'Tu pareja está aquí; pueden explorar a su ritmo.' : 'Tu pareja puede llegar cuando quiera.'}`
                : nearbyTarget
                  ? 'Estás junto a una computadora. Pulsa E o toca «Usar equipo».'
                  : 'Acércate a una de las pantallas del escritorio. Cuando la marques, pulsa E o toca «Usar equipo».'}
            </p>
            <button
              type="button"
              onClick={() => {
                localStorage.setItem(tutorialKey, 'done');
                setTutorialStep('done');
              }}
            >
              OCULTAR GUÍA
            </button>
          </aside>
        )}
        {nearbyTarget && !paused && (
          <div className="apartment-context-prompt" data-testid="apartment-context-prompt">
            <kbd>E</kbd>
            <span>{zoneLabel(nearbyTarget, doors?.verb)}</span>
          </div>
        )}
        <TouchControls
          onMove={(v) => {
            touch.current = v;
          }}
          onInteract={() => {
            playInteractionCue(preferencesRef.current);
            if (place === 'home' || nearbyTarget) touchInteract.current = true;
            else if (place === 'cafe') {
              setTiaTalk(true);
              setSocial('Tía Pixel les deja dos tazas y baja la música.');
            } else signal('sit');
          }}
          disabled={(place === 'home' || guided) && !nearbyTarget}
          label={
            nearbyTarget
              ? zoneLabel(nearbyTarget, doors?.verb)
              : place === 'home' || guided
                ? 'Acércate a algo'
                : place === 'cafe'
                  ? 'Hablar'
                  : 'Descansar'
          }
        />
        <div className="apartment-labels">
          <span>
            {place === 'home' ? 'SALA' : place === 'cafe' ? 'CAFÉ LÚMEN' : place === 'balcony' ? 'BALCÓN' : 'AZOTEA'}
          </span>
          <span>
            {place === 'home'
              ? 'HABITACIÓN'
              : place === 'cafe'
                ? 'TÍA PIXEL · BARISTA'
                : place === 'balcony'
                  ? 'PLANTAS · TÉ · LLUVIA'
                  : 'NOVA · CANAL ABIERTO'}
          </span>
          <span>
            {place === 'home'
              ? 'COCINA'
              : place === 'cafe'
                ? 'TÉ Y CHOCOLATE CALIENTE'
                : place === 'balcony'
                  ? 'DOS SILLAS · UNA MESA'
                  : 'VISTA DE NULL//CITY'}
          </span>
          <span>
            {place === 'home'
              ? 'ESPACIO DE PROGRAMACIÓN · 2 COMPUTADORAS'
              : place === 'balcony'
                ? 'ACTIVIDAD OPCIONAL · SIN EFECTO ACADÉMICO'
                : 'UN PASEO OPCIONAL · SIN EFECTO EN EL PROGRESO'}
          </span>
        </div>
        {place !== 'home' && (
          <div className="apartment-dialogue" data-testid="social-space-dialogue">
            <div>
              <small>
                {place === 'cafe'
                  ? 'TÍA PIXEL · CAFÉ LÚMEN'
                  : place === 'balcony'
                    ? 'UN DESCANSO EN CASA'
                    : 'NOVA · TRANSMISIÓN DE MANTENIMIENTO'}
              </small>
              <p>
                {place === 'cafe'
                  ? '“El apagón llegó sin tormenta. Desde entonces preparo el té a la luz de emergencia. ¿Les guardo una mesa?”'
                  : place === 'balcony'
                    ? '“No hace falta resolver nada ahora. La ciudad puede esperar unos minutos.”'
                    : '“La señal no se cayó: alguien la apagó desde dentro. Cuando estén listos, revisamos el registro. Hoy también pueden descansar.”'}
              </p>
              <small>
                {place === 'cafe'
                  ? '“The lights went out before the rain.” · Las luces se fueron antes de la lluvia.'
                  : place === 'balcony'
                    ? '“Let’s take a quiet moment.” · Tomémonos un momento tranquilo.'
                    : '“The city is still listening.” · La ciudad todavía escucha.'}
              </small>
            </div>
            <button data-testid="social-space-back" onClick={() => signal('go-home')}>
              VOLVER A CASA
            </button>
          </div>
        )}
      </div>
      <div className="apartment-grid">
        <section className="apartment-card">
          <small>// INTERACCIONES</small>
          <h3>Descansen juntos</h3>
          <div className="apartment-actions">
            <button data-testid="sit-together" onClick={() => signal('sit')}>
              Sentarse juntos
            </button>
            <button data-testid="hug-together" onClick={() => signal('hug-request')}>
              Invitar a un abrazo
            </button>
            {hugInvite && (
              <div className="hug-consent" role="group" aria-label="Invitación de abrazo">
                <span>¿Te gustaría un abrazo?</span>
                <button
                  data-testid="hug-accept"
                  onClick={() => {
                    setHugInvite(false);
                    signal('hug-accept');
                  }}
                >
                  Sí, aceptar
                </button>
                <button
                  data-testid="hug-decline"
                  onClick={() => {
                    setHugInvite(false);
                    signal('hug-decline');
                  }}
                >
                  Ahora no
                </button>
              </div>
            )}
            <button data-testid="dance-together" onClick={() => signal('dance')}>
              Bailar
            </button>
            <button data-testid="home-photo" onClick={takePhoto}>
              Tomar foto
            </button>
          </div>
          <p data-testid="apartment-social-status">
            {social || (peerConnected ? 'Tu pareja está en casa.' : 'Tu pareja todavía no llegó.')}
          </p>
          {photo && <img className="apartment-photo" src={photo} alt="Foto guardada del apartamento" />}
          <div className="apartment-actions study-actions">
            <button data-testid="computer-individual" onClick={() => startStudy(false)}>
              Usar computadora · individual
            </button>
            <button
              data-testid="computer-pair"
              onClick={() => {
                signal('study-pair');
                startStudy(true);
              }}
            >
              Estudiar juntos
            </button>
          </div>
        </section>
        <section className="apartment-card">
          <small>// PERSONALIZACIÓN COMPARTIDA</small>
          <h3>Decoren su hogar</h3>
          <div className="apartment-style-row">
            <span>Luz</span>
            <button
              disabled={busy || !state}
              aria-pressed={state?.lightingId === 'lamp-warm'}
              onClick={() => void update({ lightingId: 'lamp-warm' })}
            >
              Cálida
            </button>
            <button
              disabled={busy || !state || !state.unlocks.includes('lamp-cyan')}
              aria-pressed={state?.lightingId === 'lamp-cyan'}
              onClick={() => void update({ lightingId: 'lamp-cyan' })}
            >
              Cian
            </button>
          </div>
          <div className="apartment-style-row">
            <span>Sofá</span>
            <button
              disabled={busy || !state}
              aria-pressed={state?.furnitureId === 'sofa-basic'}
              onClick={() => void update({ furnitureId: 'sofa-basic' })}
            >
              Clásico
            </button>
            <button
              disabled={busy || !state || !state.unlocks.includes('sofa-neon')}
              aria-pressed={state?.furnitureId === 'sofa-neon'}
              onClick={() => void update({ furnitureId: 'sofa-neon' })}
            >
              Neón
            </button>
          </div>
          <div className="apartment-style-row">
            <span>Mascota bot</span>
            <button
              disabled={busy || !state}
              aria-pressed={state?.petStyle === 'bot-cyan'}
              onClick={() => void update({ petStyle: 'bot-cyan' })}
            >
              Cian
            </button>
            <button
              disabled={busy || !state || !state.unlocks.includes('bot-rose')}
              aria-pressed={state?.petStyle === 'bot-rose'}
              onClick={() => void update({ petStyle: 'bot-rose' })}
            >
              Rosa
            </button>
          </div>
          <div className="apartment-shop">
            <strong>Desbloqueos por juego cooperativo</strong>
            {state?.catalog.map((item) => (
              <button
                key={item.id}
                disabled={busy || !state || state.unlocks.includes(item.id) || state.coins < item.cost}
                onClick={() => void purchase(item.id)}
              >
                {state?.unlocks.includes(item.id) ? '✓ ' : ''}
                {item.name} · {item.cost} ◈
              </button>
            ))}
          </div>
          {error && (
            <p className="apartment-error" role="alert">
              {error}
            </p>
          )}
        </section>
        <section className="apartment-card apartment-cozy">
          <small>// RECUERDOS</small>
          <h3>Estantería de la ciudad</h3>
          <p>
            La repisa y los marcos recuerdan la primera misión cooperativa. Los objetos que desbloqueen quedarán
            disponibles para las dos personas de esta sala.
          </p>
          <span className="apartment-presence" data-testid="apartment-peer">
            {peerConnected ? '● Tu pareja está en casa' : '○ Esperando a tu pareja'}
          </span>
        </section>
      </div>
    </section>
  );
}
