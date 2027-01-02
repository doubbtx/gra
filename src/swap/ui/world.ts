import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { paintLast } from '../../ui/kit.ts';
import { HEAD_TOP } from '../../ui/model.ts';
import { turnUp, type Motion } from '../../ui/moves.ts';
import { C } from '../../ui/palette.ts';
import { Glances } from '../../ui/gaze.ts';
import { Quality } from '../../ui/quality.ts';
import { UNITS } from '../../ui/yard.ts';
import { RULES } from '../data/rules.ts';
import { WEAPONS, type WeaponKey } from '../data/weapons.ts';
import { flies, guards, isDown, isOut, lies, weaponOf } from '../sim/brawl.ts';
import type { Body, GameEvent, Hall, SwapState } from '../sim/types.ts';
import { bandage, burstModel, fistModel } from './models.ts';
import { openRoom, OUTWARD, type Room } from './rooms.ts';
import { corkModel, holdOf, reachShape, SECOND_GRIP, THICKER, weaponModel, type Hold } from './weapons.ts';

type Point = { x: number; y: number };
export type Positions = { bodies: Point[]; hats: Point[]; corks: Point[] };
const at = ({ x, y }: Point): Point => ({ x, y });
export const positionsOf = (state: SwapState): Positions => ({ bodies: state.bodies.map(at), hats: state.hats.map(at), corks: state.corks.map(at) });

export type Frame = {
  state: SwapState;
  previous: Positions;
  alpha: number;
  time: number;
  dt: number;
  cast: readonly number[];
  /** Kto ma złotą obwódkę. -1, gdy nikt nie gra. */
  human: number;
};

/** Punkt na ekranie w pikselach CSS. */
export type Spot = { x: number; y: number };
type Actor = {
  figure: Figure;
  hat: THREE.Mesh;
  arm: THREE.Object3D;
  /** Ręce, które wydłużają się przy ciosie i rzucie czapką: prawa i lewa. */
  hands: [THREE.Group, THREE.Group];
  girth: number;
  wounds: THREE.Object3D[];
  shield: THREE.Mesh;
  dizzy: THREE.Object3D;
  /** Gdzie teraz jest środek ciała, w metrach, i jak bardzo leży. Prosto to 0, na plecach -90 stopni. */
  centre: THREE.Vector3;
  pitch: number;
  yaw: number;
  squash: number;
  /** Od czego zaczął się lot. Stan mówi tylko, kiedy się skończy. */
  flight: { left: number; total: number; height: number; pitch: number; turns: number } | null;
  /** Skąd wypadł z sali. */
  leaving: THREE.Vector3 | null;
  /** Broń w ręce. Obrót: najpierw w bok, potem w górę, a na końcu wokół siebie. */
  weapon: { holder: THREE.Group; key: number; hold: Hold | null };
};
/** `solid` to guzik albo klepka: odbija się od parkietu i chwilę na nim leży. */
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; total: number; size: number; color: THREE.Color; solid: boolean };
/** Zamiana, która właśnie trwa: czapka zamienionego leci na głowę, z której ktoś w niego rzucił. */
type Trade = { victim: number; from: number; to: number; at: number };
type Burst = { view: THREE.Object3D; life: number; total: number; size: number };

const MAX_BITS = 260;
/** Jak bardzo czuć trafienie każdą bronią: wielkość gwiazdy w metrach i siła wstrząsu. */
const WEIGHT: Record<WeaponKey, { star: number; shake: number }> = {
  pan: { star: 1.05, shake: 0.17 }, sabre: { star: 0.6, shake: 0.07 }, halberd: { star: 0.9, shake: 0.13 }, hammer: { star: 1.35, shake: 0.26 }, champagne: { star: 0.85, shake: 0.13 }, lid: { star: 0.75, shake: 0.1 },
};
const BUMPS = { wall: { star: 0.95, shake: 0.14 }, body: { star: 0.9, shake: 0.12 }, table: { star: 1.2, shake: 0.22 } } as const;
/** Zamach dłuższy niż tyle ticków zapowiada na parkiecie, gdzie spadnie. */
const WARNED = 30;
/** Tyle ticków przed końcem odnowienia czapka z podłogi wraca na głowę. */
const HAT_HOME = 16;
/** Wysokość paska z wynikami. */
const BAR = 60;
const TILT = new THREE.Vector3(0, 0.78, 0.63).normalize();
const UP = new THREE.Vector3(0, TILT.z, -TILT.y);
const FOV = 30;
/** Środek stojącego i leżącego generała nad parkietem, w metrach. Wokół niego pada. */
const CENTRE = 1;
const LYING = 0.6;
const ON_BACK = -Math.PI / 2;
const SHOULDER = 1.23;
const FORWARD = new THREE.Vector3(0, 0, 1);
/** Tyle ticków trwa wypadanie z sali i wskakiwanie z powrotem. */
const FALL_TICKS = 40;
const JUMP_TICKS = 22;
/** Tyle leci się z dachu do siatki, a w siatce tyle dalej za brzegiem. */
const DROP_TICKS = 30;
const NET_REACH = 1.35;
/** Bańka nietykalnego. Ten sam znak co w Jednym naboju. */
const BUBBLE = new THREE.SphereGeometry(1.35, 20, 14);

export class World {
  readonly art = new Art();
  private hall: Hall;
  private room: Room;
  /** Sale stawiamy dopiero wtedy, gdy są potrzebne, i zostają na później. */
  private readonly rooms = new Map<Hall, Room>();
  private readonly lamp = new THREE.DirectionalLight();
  private readonly second = new THREE.DirectionalLight();
  private readonly around = new THREE.HemisphereLight();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 200);
  private actors: Actor[] = [];
  private readonly glances = new Glances();
  private cast: readonly number[] = [];
  private readonly corks: THREE.Object3D[] = [];
  private readonly reaches = WEAPONS.map(reachShape);
  /** Zapowiedzi ciężkich ciosów, po jednej na ciało. */
  private readonly threats: THREE.Mesh[] = [];
  private readonly bursts: Burst[] = [];
  private readonly flying: THREE.Mesh[] = [];
  private trades: Trade[] = [];
  private readonly bits: Bit[] = [];
  private readonly dust: THREE.InstancedMesh;
  private readonly chunks: THREE.InstancedMesh;
  private readonly mine: THREE.Group;
  private readonly range: THREE.Mesh;
  private readonly look = new THREE.Vector3();
  private distance = 0;
  private size = { width: 1, height: 1 };
  private shake = 0;
  /** Szarpnięcie kamery w stronę ciosu i dojazd, tylko gdy bierze w nim udział gracz przy tym komputerze. */
  private readonly kick = new THREE.Vector2();
  private punchIn = 0;
  calm = false;

  constructor(canvas: HTMLCanvasElement, hall: Hall) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const { lamp, second, around } = this;
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(2048, 2048);
    lamp.shadow.normalBias = 0.04;
    lamp.shadow.bias = -0.0005;
    Object.assign(lamp.shadow.camera, { left: -14, right: 14, top: 12, bottom: -12, near: 1, far: 45 });
    this.quality = new Quality(this.renderer, [lamp]);
    this.scene.add(lamp, lamp.target, second, second.target, around);
    this.hall = hall;
    this.room = this.lay(hall);
    const star = burstModel();
    for (let i = 0; i < 10; i++) {
      const view = star.clone();
      view.visible = false;
      this.bursts.push({ view, life: 0, total: 1, size: 1 });
      this.scene.add(view);
    }
    this.chunks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.45, 1.5), new THREE.MeshLambertMaterial(), MAX_BITS);
    this.chunks.castShadow = true;
    this.chunks.frustumCulled = false;
    this.chunks.count = 0;
    this.chunks.setColorAt(0, new THREE.Color());
    this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.1 }), MAX_BITS);
    this.dust.frustumCulled = false;
    this.dust.count = 0;
    this.dust.setColorAt(0, new THREE.Color());
    this.mine = ring(C.gold);
    this.range = new THREE.Mesh(this.reaches[0], floorPaint('#ffe2a0'));
    this.range.position.y = 0.03;
    this.scene.add(this.dust, this.chunks, this.mine, this.range);
  }

  /** Wstawia salę na tę partię, razem ze światłem. */
  private lay(hall: Hall): Room {
    if (this.room) this.scene.remove(this.room.root);
    let room = this.rooms.get(hall);
    if (!room) {
      this.rooms.set(hall, (room = openRoom(hall)));
      paintLast(room.root.children[0]!);
    }
    this.scene.add(room.root);
    this.scene.background = new THREE.Color(room.background);
    const middle = new THREE.Vector3(hall.width / UNITS / 2, 0, hall.height / UNITS / 2);
    for (const [light, [color, power, from]] of [[this.lamp, room.lamp], [this.second, room.second]] as const) {
      light.color.set(color);
      light.intensity = power;
      light.position.set(...from);
      light.target.position.copy(middle);
    }
    const [above, below, power] = room.around;
    this.around.color.set(above);
    this.around.groundColor.set(below);
    this.around.intensity = power;
    this.look.copy(middle);
    this.hall = hall;
    this.room = room;
    return room;
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  reset(cast: readonly number[], hall: Hall): void {
    if (hall !== this.hall) this.lay(hall);
    for (const { figure, dizzy } of this.actors) this.scene.remove(figure.root, dizzy);
    for (const b of this.bursts) b.view.visible = false;
    for (const view of [...this.flying, ...this.corks, ...this.threats]) this.scene.remove(view);
    this.flying.length = this.corks.length = this.threats.length = this.trades.length = this.bits.length = 0;
    this.distance = this.shake = this.punchIn = 0;
    this.glances.reset();
    this.kick.set(0, 0);
    this.art.refresh();
    this.cast = cast;
    this.actors = cast.map((general) => {
      const figure = new Figure(this.art, general, false);
      figure.root.rotation.order = 'YXZ';
      const hat = figure.root.getObjectByName('hat') as THREE.Mesh;
      const wounds = ([1, 2] as const).map((step) => {
        const dressing = bandage(step);
        dressing.position.set(0, 1.71, 0.02);
        // Bandaż siedzi na głowie, więc skręca się razem z nią.
        figure.wear(dressing);
        return dressing;
      });
      const shield = new THREE.Mesh(BUBBLE, new THREE.MeshBasicMaterial({ color: '#7fc8ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      shield.position.y = 1.15;
      figure.root.add(shield);
      this.scene.add(figure.root);
      const { uniform, trim, girth } = GENERALS[general]!;
      const hands = [fistModel(uniform, trim), fistModel(uniform, trim)] as [THREE.Group, THREE.Group];
      const holder = new THREE.Group();
      holder.rotation.order = 'YXZ';
      const dizzy = dizzyStars();
      hat.parent!.add(...hands, holder);
      this.scene.add(dizzy);
      return {
        figure, hat, arm: figure.root.getObjectByName('arm')!, hands, girth, wounds, shield, dizzy, weapon: { holder, key: -1, hold: null },
        centre: new THREE.Vector3(0, CENTRE, 0), pitch: 0, yaw: 0, squash: 0, flight: null, leaving: null,
      };
    });
    for (const general of cast) {
      const hat = new THREE.Mesh(this.art.hats[general]!.geometry, this.art.hats[general]!.material);
      hat.castShadow = true;
      hat.visible = false;
      this.flying.push(hat);
      const cork = corkModel();
      const threat = new THREE.Mesh(this.reaches[0], floorPaint('#ff4b4b'));
      threat.position.y = 0.035;
      cork.visible = threat.visible = false;
      this.corks.push(cork);
      this.threats.push(threat);
      this.scene.add(hat, cork, threat);
    }
  }

  /** Miejsce w sali, na które pokazuje kursor, na wysokości brzucha. */
  pointAt(x: number, y: number): Point | null {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2), this.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.8), new THREE.Vector3());
    return hit && { x: hit.x * UNITS, y: hit.z * UNITS };
  }

  private project(p: THREE.Vector3): Spot {
    p.project(this.camera);
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height };
  }

  /** Miejsce na podpis nad danym ciałem. */
  overHead(body: number): Spot {
    const { centre, pitch } = this.actors[body]!;
    const lying = Math.min(1, Math.abs(Math.sin(pitch)));
    return this.project(new THREE.Vector3(centre.x, centre.y + (HEAD_TOP + 0.62 - CENTRE) * (1 - lying) + 0.75 * lying, centre.z));
  }

  /** Czapka gracza, którego właśnie zamieniono. Null, gdy nikt go nie zamienia. */
  travelling(player: number): Spot | null {
    return this.trades.some((t) => t.victim === player) ? this.project(this.flying[player]!.position.clone()) : null;
  }

  /** Środek ciała i jego promień na ekranie. */
  middle(body: number): Spot & { r: number } {
    const { x, y, z } = this.actors[body]!.centre;
    const a = this.project(new THREE.Vector3(x, y, z));
    return { ...a, r: this.project(new THREE.Vector3(x + 1, y, z)).x - a.x };
  }

  /** `mine` to ciało gracza przy tym komputerze albo -1. Jego ciosy i rany czuć najmocniej. */
  onEvents(events: readonly GameEvent[], state: SwapState, mine: number): void {
    const spray = (x: number, y: number, z: number, count: number, speed: number, colors: readonly string[], life: number, size: number, solid = false) => {
      for (let i = 0; i < count; i++) this.puff(x, y, z, speed, colors[i % colors.length]!, life, size, solid);
    };
    for (const e of events) {
      if (e.type === 'swap') {
        // Czapka już zrzucona nie ma po co lecieć.
        if (state.hats[e.victim]!.mode === 'on') this.trades.push({ victim: e.victim, from: e.from[1], to: e.from[0], at: state.tick });
        for (const body of e.from) {
          const b = state.bodies[body]!;
          spray(b.x, b.y, 88, 12, 3.6, [C.gold, '#fff4d6', '#b9a2ff'], 0.6, 0.17);
        }
        this.burst(state.bodies[e.from[1]]!.x, state.bodies[e.from[1]]!.y, e.from.includes(mine) ? 1.1 : 0.8);
      }
      if (e.type === 'hit') {
        const b = state.bodies[e.body]!;
        const { key } = WEAPONS[e.weapon]!;
        const attacker = state.players[e.player]?.body ?? -1;
        this.blow(e.body, e.dirX, e.dirY, WEIGHT[key], mine >= 0 && (e.body === mine || attacker === mine), state);
        // Z munduru lecą guziki i ordery. Po mocnym ciosie zostają chwilę na parkiecie.
        const { uniform, trim } = GENERALS[this.cast[e.body]!]!;
        if (key !== 'sabre') spray(b.x - e.dirX * 20, b.y - e.dirY * 20, 50, 6, 4.6, [uniform, '#ffcf5a', trim], 2.6, 0.12, true);
      }
      if (e.type === 'bump') this.blow(e.body, e.dirX, e.dirY, BUMPS[e.how], e.body === mine, state);
      if (e.type === 'strike') {
        const b = state.bodies[e.body]!;
        const { key, reach } = weaponOf(b);
        const [x, y] = [b.x + b.aimX * reach, b.y + b.aimY * reach];
        if (key === 'hammer') {
          spray(x, y, 6, 22, 6.5, ['#e9d9c4', '#c9b59c'], 0.55, 0.3);
          spray(x, y, 6, 6, 4, this.room.splinters, 2.2, 0.16, true);
          this.shake = Math.max(this.shake, e.body === mine ? 0.2 : 0.09);
        }
        if (key === 'champagne') spray(b.x + b.aimX * 44, b.y + b.aimY * 44, 54, 16, 4.4, ['#fffaf0', '#ffe9b0'], 0.55, 0.17);
      }
      if (e.type === 'parry') {
        const b = state.bodies[e.body]!;
        // Odbita czapka albo korek nie mają ciała, które mogłoby się zachwiać.
        const from = state.bodies[e.from];
        if (from) this.actors[e.from]!.figure.receiveHit(state.tick, from.x - b.x, from.y - b.y, 0.55);
        spray(b.x + b.aimX * 32, b.y + b.aimY * 32, 48, 10, 5, ['#ffffff', '#ffe08a', '#c3cad6'], 0.3, 0.12);
        if (e.body === mine || e.from === mine) this.shake = Math.max(this.shake, 0.1);
      }
      if (e.type === 'miss') spray(e.x, e.y, 10, 6, 2.2, ['#e9d9c4'], 0.4, 0.2);
      if (e.type === 'block') {
        // Cios odbity od nietykalnego: widać, że doszedł, choć nic nie zabrał.
        const b = state.bodies[e.body]!;
        spray(b.x, b.y, 74, 6, 3, ['#a9dcff'], 0.3, 0.13);
      }
      if (e.type === 'table') {
        const t = this.hall.tables[e.table]!;
        if (e.stands) {
          spray(t.x, t.y, 8, 10, 3, ['#e9d9c4'], 0.5, 0.3);
          continue;
        }
        spray(t.x, t.y, 38, 16, 5.4, this.room.debris, 3.5, 0.26, true);
        // Z gołębnika leci pierze.
        if (this.room.net !== null) spray(t.x, t.y, 60, 22, 6.5, ['#ffffff', '#e4e8f0'], 1.5, 0.17);
        spray(t.x, t.y, 20, 10, 3.4, ['#e9d9c4'], 0.6, 0.34);
      }
      if (e.type === 'out') {
        const b = state.bodies[e.body]!;
        const pit = this.room.net !== null || this.hall.exits[e.exit]!.side === 'top';
        spray(b.x, b.y, 50, 14, 5, pit ? ['#ffcf5a', '#e9d9c4'] : ['#cfe6ff', '#ffffff', '#8b2231'], pit ? 0.8 : 2.4, 0.18, !pit);
        if (e.body === mine) this.shake = Math.max(this.shake, 0.24);
      }
      if (e.type === 'knockout' || e.type === 'dash' || e.type === 'stand' || e.type === 'back') {
        const b = state.bodies[e.body]!;
        spray(b.x, b.y, 8, e.type === 'dash' ? 6 : 9, 2.6, ['#e9d9c4'], 0.5, 0.26);
      }
    }
  }

  /** Trafienie: gwiazda, spłaszczenie i szarpnięcie kamery. */
  private blow(body: number, dirX: number, dirY: number, { star, shake }: { star: number; shake: number }, own: boolean, state: SwapState): void {
    const b = state.bodies[body]!;
    const x = b.x - dirX * 20;
    const y = b.y - dirY * 20;
    this.burst(x, y, star * (own ? 1.15 : 0.85));
    this.actors[body]!.figure.receiveHit(state.tick, dirX, dirY, star / WEIGHT.hammer.star);
    this.actors[body]!.squash = Math.min(1, 0.25 + star * 0.7);
    this.shake = Math.max(this.shake, shake * (own ? 1 : 0.35));
    if (own) {
      this.kick.x += dirX * shake * 1.5;
      this.kick.y += dirY * shake * 1.5;
      this.punchIn = Math.max(this.punchIn, shake);
    }
    for (let i = 0; i < 7; i++) this.puff(x, y, 62, 3.4, i % 2 ? '#fff4d6' : C.gold, 0.35, 0.15);
  }

  private burst(x: number, y: number, size: number): void {
    const slot = this.bursts.reduce((a, b) => (b.life < a.life ? b : a));
    slot.life = slot.total = 0.12 + size * 0.11;
    slot.size = size;
    slot.view.position.set(x / UNITS, 1.25, y / UNITS);
    slot.view.userData.turn = Math.random() * Math.PI;
  }

  private moveBursts(dt: number): void {
    for (const b of this.bursts) {
      b.life -= dt;
      b.view.visible = b.life > 0;
      if (b.life <= 0) continue;
      const t = 1 - b.life / b.total;
      b.view.quaternion.copy(this.camera.quaternion);
      b.view.rotateZ(b.view.userData.turn as number);
      // Wyskakuje od razu prawie cała, a potem tylko gaśnie do środka.
      b.view.scale.setScalar(b.size * (t < 0.35 ? 0.75 + t : 1.1 * (1 - (t - 0.35) / 0.65) ** 0.6));
    }
  }

  private puff(x: number, y: number, z: number, speed: number, color: string, life: number, size: number, solid = false): void {
    if (this.bits.length >= MAX_BITS) this.bits.shift();
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    const total = life * (0.7 + Math.random() * 0.6);
    this.bits.push({
      x: x / UNITS, y: z / UNITS, z: y / UNITS, vx: Math.cos(a) * v * (solid ? 0.7 : 1), vz: Math.sin(a) * v * (solid ? 0.7 : 1), vy: (solid ? 0.5 + Math.random() * 0.8 : Math.random()) * speed,
      life: total, total, size: size * (0.7 + Math.random() * 0.6), color: new THREE.Color(color), solid,
    });
  }

  private moveBits(dt: number): void {
    const dummy = new THREE.Object3D();
    let n = 0;
    let soft = 0;
    let hard = 0;
    for (const b of this.bits) {
      b.life -= dt;
      if (b.life <= 0) continue;
      const deep = this.room.floor(b.x, b.z);
      const floor = deep + (b.solid ? b.size * 0.25 : 0.05);
      // Od podium się odbija.
      if (b.solid && this.room.stage && deep === 0 && b.z < -0.1) [b.z, b.vz] = [-0.1, Math.abs(b.vz) * 0.4];
      const lying = b.solid && b.y <= floor + 0.01 && Math.abs(b.vy) < 0.6;
      const drag = Math.exp(-dt * (b.solid ? (lying ? 9 : 0.6) : 3.2));
      b.vx *= drag;
      b.vz *= drag;
      b.vy = b.solid ? b.vy - dt * 15 : b.vy * drag - dt * 4;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (b.y < floor) {
        b.y = floor;
        b.vy = b.solid && b.vy < -1.4 ? b.vy * -0.42 : 0;
      }
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(lying ? 0 : b.y * 5, (b.x + b.z) * 4, lying ? 0 : b.x * 5);
      dummy.scale.setScalar(b.size * (b.solid ? Math.min(1, b.life * 3) : Math.sin(Math.min(1, (b.life / b.total) * 1.4) * Math.PI * 0.5)));
      dummy.updateMatrix();
      const mesh = b.solid ? this.chunks : this.dust;
      const slot = b.solid ? hard++ : soft++;
      mesh.setMatrixAt(slot, dummy.matrix);
      mesh.setColorAt(slot, b.color);
      this.bits[n++] = b;
    }
    this.bits.length = n;
    this.dust.count = soft;
    this.chunks.count = hard;
    for (const mesh of [this.dust, this.chunks]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  render(frame: Frame): void {
    const dt = Math.min(frame.dt, 0.05);
    this.quality.frame();
    const now = frame.state.tick + frame.alpha;
    this.trades = this.trades.filter((t) => now < t.at + RULES.swapTicks);
    this.glances.update(this.actors.map((actor) => actor.figure), dt, { range: 7 });
    for (const b of frame.state.bodies) this.poseBody(frame, b, now, dt);
    this.poseHats(frame, now);
    this.poseRoom(frame);
    this.poseFloor(frame, now);
    this.moveBits(dt);
    this.moveCamera(frame, dt);
    this.moveBursts(dt);
    this.renderer.render(this.scene, this.camera);
  }

  /** Kamera stoi w miejscu i widzi całą salę, więc przy zamianie nic nie ucieka spod oczu. */
  private moveCamera(frame: Frame, dt: number): void {
    const W = this.hall.width / UNITS;
    const D = this.hall.height / UNITS;
    const { width, height } = this.size;
    const wantLook = new THREE.Vector3(W / 2, 0.35, D / 2 + this.room.ahead);
    const tall = Math.tan((FOV * Math.PI) / 360);
    let want = 0;
    const sideRoom = tall * this.camera.aspect * 0.985;
    const upRoom = tall * ((height - BAR) / height) * 0.985;
    const { margin, corners } = this.room;
    for (const x of [-margin, W + margin]) for (const [y, z] of corners) {
      const q = new THREE.Vector3(x, y, z).sub(wantLook);
      want = Math.max(want, q.dot(TILT) + Math.abs(q.x) / sideRoom, q.dot(TILT) + Math.abs(q.dot(UP)) / upRoom);
    }
    const pace = !this.distance || this.calm ? 1 : 1 - Math.exp(-dt * 5);
    this.distance += (want - this.distance) * pace;
    this.look.lerp(wantLook, pace);
    this.shake *= Math.exp(-dt * 8);
    this.kick.multiplyScalar(Math.exp(-dt * 11));
    this.punchIn *= Math.exp(-dt * 8);
    this.camera.position.copy(this.look).addScaledVector(TILT, this.distance * (this.calm ? 1 : 1 - this.punchIn * 0.12));
    this.camera.lookAt(this.look);
    if (!this.calm) {
      this.camera.position.x += Math.sin(frame.time / 13) * this.shake + this.kick.x;
      this.camera.position.y += Math.sin(frame.time / 9.7) * this.shake * 0.7;
      this.camera.position.z += this.kick.y;
      this.camera.rotateZ(Math.sin(frame.time / 21) * this.shake * 0.03);
    }
    this.camera.setViewOffset(width, height, 0, -BAR / 2, width, height);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  private static between(a: Point | undefined, b: Point, t: number): Point {
    // Nowa rzecz pojawia się na swoim miejscu, a nie jedzie przez salę.
    if (!a || Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 60) return b;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  private poseBody(frame: Frame, b: Body, now: number, dt: number): void {
    const { state, time, alpha } = frame;
    const actor = this.actors[b.id]!;
    const { figure, hat, wounds, shield } = actor;
    const { root } = figure;
    const still = state.phase === 'over';
    const p = World.between(frame.previous.bodies[b.id], b, alpha);
    const out = isOut(state, b);
    const flying = flies(state, b);
    const lying = lies(state, b);
    const stopped = b.stopUntil > state.tick;
    const standing = !out && !flying && !lying;
    root.visible = true;

    // Lecący przebiera nogami w powietrzu.
    const struggling = flying && !stopped;
    const speed = still ? 0 : struggling ? 6 : standing && !stopped ? Math.sqrt(b.vx * b.vx + b.vy * b.vy) : 0;
    const up = Math.max(b.lieUntil, b.downUntil) - now;
    const rise = lying && !flying && !out ? Math.max(0, 1 - up / 11) : 0;
    const flight = actor.flight;
    let motion: Motion | undefined;
    if (!out && flying && !stopped && flight) motion = { kind: 'fall', at: 1 - (b.flightUntil - now) / flight.total };
    else if (!out && !flying && lying) motion = rise > 0 ? { kind: 'rise', at: rise } : { kind: 'fall', at: 1 };
    figure.pose({
      mood: now < b.dashUntil || (b.strikeAt >= 0 && Math.abs(now - b.strikeAt) < 16) ? { kind: 'anger' } : b.health <= 1 ? { kind: 'tired' } : undefined,
      motion, calm: this.calm, hit: out ? undefined : figure.hitAt(now, actor.yaw),
      stunLeft: standing ? Math.max(0, b.stunnedUntil - now) : 0, loaded: false, speed, sideSpeed: still || !standing ? 0 : -b.vx * b.aimY + b.vy * b.aimX, forward: still ? 0 : struggling ? 6 : b.vx * b.aimX + b.vy * b.aimY,
      slope: 0, charging: now < b.dashUntil, stunned: standing && b.stunnedUntil > state.tick, stack: [], time: time + b.id * 300, dt,
    });
    const soft = (rate: number) => (this.calm ? 1 : 1 - Math.exp(-dt * rate));
    this.poseWeapon(state, b, actor, now, standing, still, soft(55));
    const aim = Math.atan2(b.aimX, b.aimY);
    const { centre } = actor;
    centre.x = p.x / UNITS;
    centre.z = p.y / UNITS;
    if (out) this.poseLeaving(b, actor, now, p);
    else actor.leaving = null;
    if (!flying) actor.flight = null;
    if (flying && stopped) {
      // Chwila bezruchu przed odlotem: głowa już odskoczyła, nogi jeszcze nie wiedzą.
      actor.yaw = Math.atan2(-b.vx, -b.vy);
      actor.pitch += (Math.max(-0.35, ON_BACK) - actor.pitch) * soft(30);
      if (!this.calm) centre.x += Math.sin(now * 2.6) * 0.07;
    } else if (flying) {
      const left = b.flightUntil - now;
      if (!actor.flight || left > actor.flight.left + 3) {
        actor.yaw = Math.atan2(-b.vx, -b.vy);
        // Nokaut kręci jeszcze jedno salto.
        const turns = !this.calm && isDown(state, b) ? 1 : 0;
        actor.flight = { left, total: Math.max(1, left), height: centre.y, pitch: actor.pitch, turns };
      }
      const f = actor.flight;
      f.left = left;
      const t = Math.min(1, Math.max(0, 1 - left / f.total));
      centre.y = f.height + (LYING - f.height) * t * t + Math.sin(t * Math.PI);
      actor.pitch = f.pitch + (ON_BACK - f.turns * Math.PI * 2 - f.pitch) * t;
    } else if (!out) {
      while (actor.pitch < -Math.PI * 1.5) actor.pitch += Math.PI * 2;
      const flat = lying && up > 11;
      if (!lying) actor.yaw = actor.pitch < -0.15 ? turnTo(actor.yaw, aim, soft(14)) : aim;
      if (rise > 0 && !this.calm) actor.pitch = ON_BACK * (1 - turnUp(rise));
      else actor.pitch += ((flat ? ON_BACK : 0) - actor.pitch) * soft(lying && !flat ? 13 : 17);
      const height = LYING + (CENTRE - LYING) * Math.abs(Math.cos(actor.pitch));
      centre.y += (height - centre.y) * (rise > 0 ? 1 : soft(26));
    }
    if (stopped && standing && !this.calm) centre.x += Math.sin(now * 2.6) * 0.05;

    root.rotation.set(actor.pitch, actor.yaw, 0);
    // Obrót jest wokół środka ciała, a punkt zaczepienia modelu to stopy.
    root.position.set(0, -CENTRE, 0).applyEuler(root.rotation).add(centre);
    actor.squash *= Math.exp(-dt * (stopped ? 3 : 14));
    const s = this.calm ? 0 : actor.squash;
    root.scale.set(1 + s * 0.24, 1 - s * 0.26, 1 + s * 0.24);

    // Nietykalny stoi w bańce, a tuż po locie w ledwo widocznej.
    const stood = b.safeUntil - state.tick > RULES.riseTicks || (b.downUntil > 0 && state.tick < b.downUntil + RULES.standTicks);
    shield.visible = !still && standing && b.safeUntil > state.tick;
    (shield.material as THREE.MeshBasicMaterial).opacity = stood ? 0.2 : 0.09;
    actor.dizzy.visible = isDown(state, b) && !flying && b.downUntil - now > 14;
    if (actor.dizzy.visible) {
      const head = root.localToWorld(new THREE.Vector3(0, HEAD_TOP - 0.1, 0));
      actor.dizzy.position.set(head.x, head.y + 0.55, head.z);
      actor.dizzy.rotation.y = this.calm ? 0 : time / 260;
    }
    wounds[0]!.visible = b.health < RULES.health;
    wounds[1]!.visible = b.health <= 1;

    const owner = state.players.find((q) => q.body === b.id)!.id;
    const source = this.art.hats[frame.cast[owner]!]!;
    hat.geometry = source.geometry;
    hat.material = source.material;
    // Rzucona czapka leży na podłodze, a głowa świeci łysiną. Widać, kto teraz nie zamieni.
    hat.visible = state.hats[owner]!.mode === 'on' && !this.trades.some((t) => t.victim === owner);
  }

  /** Wypadanie przez okno, do kanału orkiestry albo z dachu do siatki i skok z powrotem. */
  private poseLeaving(b: Body, actor: Actor, now: number, inside: Point): void {
    const { side } = this.hall.exits[b.exit]!;
    const [dx, dz] = OUTWARD[side];
    const { centre } = actor;
    const left = b.outUntil - now;
    const since = RULES.outTicks - left;
    actor.leaving ??= new THREE.Vector3(centre.x, Math.max(CENTRE, centre.y), centre.z);
    const { root } = actor.figure;
    const { net } = this.room;
    if (net !== null) {
      const rest = net + 0.42;
      const from = { x: actor.leaving.x + dx * NET_REACH, z: actor.leaving.z + dz * NET_REACH };
      const t = Math.min(1, since / DROP_TICKS);
      const up = 1 - left / JUMP_TICKS;
      if (up <= 0) {
        // Salto w dół, a potem siatka kołysze go coraz słabiej.
        const swing = since - DROP_TICKS;
        const bob = swing > 0 && !this.calm ? Math.abs(Math.sin(swing / 8)) * 0.85 * Math.exp(-swing / 24) : 0;
        centre.set(actor.leaving.x + dx * NET_REACH * t, actor.leaving.y + (rest - actor.leaving.y) * t * t + Math.sin(t * Math.PI) * 0.8 + bob, actor.leaving.z + dz * NET_REACH * t);
        actor.pitch = ON_BACK - (this.calm ? 0 : Math.PI * 2 * t);
        return;
      }
      actor.pitch = 0;
      actor.yaw = Math.atan2(-dx, -dz);
      centre.set(from.x + (inside.x / UNITS - from.x) * up, rest + (CENTRE - rest) * up + Math.sin(up * Math.PI) * 2, from.z + (inside.y / UNITS - from.z) * up);
      return;
    }
    if (since < FALL_TICKS) {
      const t = since / FALL_TICKS;
      centre.set(actor.leaving.x + dx * (0.5 + t * 1.5), actor.leaving.y + 0.7 * Math.sin(Math.min(1, t * 2) * Math.PI) - t * t * 4.2, actor.leaving.z + dz * (0.3 + t * 0.9));
      actor.pitch = -0.6 - (this.calm ? 0 : t * 7);
      root.visible = centre.y > (side === 'top' ? -1.1 : -3);
      return;
    }
    // Tu wróci. Do tego czasu podpis czeka przy oknie.
    const t = Math.max(0, 1 - left / JUMP_TICKS);
    root.visible = t > 0;
    actor.pitch = 0;
    actor.yaw = Math.atan2(-dx, -dz);
    centre.set(inside.x / UNITS + dx * 1.9 * (1 - t), CENTRE - 1.9 * (1 - t) + Math.sin(t * Math.PI) * 1.5, inside.y / UNITS + dz * 1.7 * (1 - t));
  }

  /** Broń i ręce, które wydłużają się jak w kreskówce, żeby jej sięgnąć. Lewa rzuca czapką. */
  private poseWeapon(state: SwapState, b: Body, actor: Actor, now: number, standing: boolean, still: boolean, pace: number): void {
    const { hands, arm, girth, figure, weapon } = actor;
    const [right, left] = hands;
    const wide = 0.41 * girth;
    right.visible = left.visible = false;
    arm.visible = true;
    weapon.holder.visible = b.weapon >= 0;
    if (b.weapon < 0) return;
    const kind = weaponOf(b);
    if (weapon.key !== b.weapon) {
      weapon.key = b.weapon;
      weapon.holder.clear();
      weapon.holder.add(weaponModel(b.weapon));
      weapon.holder.scale.set(THICKER[kind.key], THICKER[kind.key], 1);
    }
    const t = now - b.strikeAt;
    const striking = standing && !still && b.strikeAt >= 0;
    const want = holdOf(kind, striking ? t : Infinity, b.cut, !guards(state, b));
    // Gruby generał trzyma wszystko trochę dalej od siebie.
    const hold = (weapon.hold ??= { ...want });
    for (const key of Object.keys(want) as (keyof Hold)[]) hold[key] += (want[key] - hold[key]) * pace;
    weapon.holder.position.set(hold.x * (0.7 + 0.3 * girth), hold.y, hold.z + 0.08 * (girth - 1));
    weapon.holder.rotation.set(-hold.pitch, hold.yaw, hold.roll);

    const waist = figure.root.getObjectByName('hat')!.parent!.parent!;
    const stretch = (index: 0 | 1, to: THREE.Vector3) => {
      const hand = hands[index];
      hand.visible = true;
      if (!index) arm.visible = false;
      hand.position.set((index ? 1 : -1) * wide, SHOULDER, 0.05);
      const way = to.clone().sub(hand.position);
      const length = Math.max(0.3, way.length());
      hand.scale.set(1, 1, length / 0.98);
      hand.quaternion.setFromUnitVectors(FORWARD, way.normalize());
    };
    stretch(0, weapon.holder.position);
    const second = SECOND_GRIP[kind.key];
    if (second) stretch(1, new THREE.Vector3(0, 0, second).applyEuler(weapon.holder.rotation).add(weapon.holder.position));
    if (striking && t > -kind.windup && t < 14) {
      // Całe ciało idzie za bronią: najpierw w tył, potem w przód.
      const lean = t < -4 ? -0.16 : t < 6 ? 0.26 : 0.26 * (1 - (t - 6) / 8);
      waist.rotation.x += lean * (kind.key === 'hammer' ? 1.5 : 1);
      if (kind.shape === 'sweep') waist.rotation.y += hold.yaw * 0.22;
    }
    const toss = now - b.tossAt;
    if (!standing || b.tossAt < 0 || toss < -RULES.hat.windup || toss > 9) return;
    // Sięga po czapkę, bierze zamach i puszcza.
    const k = toss < 0 ? 1 + toss / RULES.hat.windup : 1 - toss / 9;
    stretch(1, toss < 0 ? new THREE.Vector3(0.2 + 0.2 * k, 2.02, 0.1 - 0.5 * k) : new THREE.Vector3(0.1 + 0.3 * (1 - k), 1.4, 0.4 + 0.85 * k));
    waist.rotation.x += toss < 0 ? -0.18 * k : 0.24 * k;
  }

  /** Czapki, których nie ma na głowach: w locie, na podłodze i te, które przy zamianie przelatują na drugą głowę. */
  private poseHats(frame: Frame, now: number): void {
    const { state } = frame;
    const head = (body: number) => this.actors[body]!.figure.root.localToWorld(new THREE.Vector3(0, HEAD_TOP, 0));
    state.players.forEach((p, i) => {
      const view = this.flying[i]!;
      const hat = state.hats[i]!;
      const trade = this.trades.find((t) => t.victim === i);
      view.visible = (hat.mode !== 'on' || Boolean(trade));
      if (!view.visible) return;
      if (trade) {
        const k = Math.min(1, Math.max(0, (now - trade.at) / (RULES.swapTicks * 0.85)));
        view.position.lerpVectors(head(trade.from), head(trade.to), k * k * (3 - 2 * k));
        view.position.y += Math.sin(k * Math.PI) * 2.2;
        view.rotation.set(0, this.calm ? 0 : k * Math.PI * 4, 0);
        view.scale.setScalar(1 + Math.sin(k * Math.PI) * (i === frame.human ? 0.9 : 0.35));
        return;
      }
      const at = World.between(frame.previous.hats[i], hat, frame.alpha);
      const spin = this.calm ? 0 : hat.travelled / 26;
      if (hat.mode === 'fly') {
        view.position.set(at.x / UNITS, 1.62, at.y / UNITS);
        view.rotation.set(0.28, spin, 0);
        view.scale.setScalar(1.12);
        return;
      }
      view.position.set(hat.x / UNITS, 0.05, hat.y / UNITS);
      view.rotation.set(0.12, spin, 0.1);
      view.scale.setScalar(1);
      // Na koniec sama wskakuje na głowę.
      const k = 1 - (hat.readyAt - now) / HAT_HOME;
      if (k <= 0 || isOut(state, state.bodies[p.body]!)) return;
      const to = head(p.body);
      view.position.lerp(to, k).setY(view.position.y + Math.sin(k * Math.PI) * 1.2);
    });
    state.corks.forEach((cork, i) => {
      const view = this.corks[i]!;
      view.visible = cork.by >= 0;
      if (!view.visible) return;
      const at = World.between(frame.previous.corks[i], cork, frame.alpha);
      view.position.set(at.x / UNITS, 1.18, at.y / UNITS);
      view.rotation.set(this.calm ? 0 : now * 0.5, Math.atan2(cork.vx, cork.vy), 0);
      if (!this.calm && Math.random() < 0.6) this.puff(at.x, at.y, 52, 0.7, '#fffaf0', 0.3, 0.12);
    });
  }

  private poseRoom({ state }: Frame): void {
    this.room.tables.forEach(({ whole, wreck }, i) => {
      whole.visible = !state.tables[i];
      wreck.visible = !whole.visible;
    });
  }

  /** Znaki na parkiecie: złota obwódka i zasięg własnej broni, a pod cudzym młotem czerwone miejsce, w które spadnie. */
  private poseFloor(frame: Frame, now: number): void {
    const { state, human } = frame;
    const me = state.players[human];
    const place = (view: THREE.Object3D, b: Body) => {
      const p = World.between(frame.previous.bodies[b.id], b, frame.alpha);
      view.position.x = p.x / UNITS;
      view.position.z = p.y / UNITS;
      view.rotation.y = Math.atan2(b.aimX, b.aimY);
    };
    const mine = me && state.bodies[me.body]!;
    this.mine.visible = !!mine && !isOut(state, mine);
    const able = !!mine && mine.weapon >= 0 && state.phase !== 'over' && !isOut(state, mine) && !lies(state, mine) && !flies(state, mine);
    this.range.visible = able;
    if (mine) {
      place(this.mine, mine);
      this.mine.position.y = 0.05;
      // Leżący zakryłby zwykłą obwódkę brzuchem.
      this.mine.scale.setScalar(lies(state, mine) ? 1.25 : 1);
    }
    if (able) {
      place(this.range, mine);
      this.range.geometry = this.reaches[mine.weapon]!;
      // Jaśnieje, gdy można bić, i błyska w chwili ciosu.
      const since = now - mine.strikeAt;
      (this.range.material as THREE.MeshBasicMaterial).opacity = mine.strikeAt >= 0 && since > -4 && since < 6 ? 0.7 : state.tick >= mine.readyAt ? 0.42 : 0.18;
    }
    for (const b of state.bodies) {
      const view = this.threats[b.id]!;
      const { windup, shape } = weaponOf(b);
      view.visible = b.weapon >= 0 && b.id !== mine?.id && shape !== 'shot' && windup > WARNED && b.strikeAt >= state.tick && state.phase === 'play';
      if (!view.visible) continue;
      place(view, b);
      view.geometry = this.reaches[b.weapon]!;
      (view.material as THREE.MeshBasicMaterial).opacity = 0.2 + 0.45 * Math.max(0, 1 - (b.strikeAt - now) / windup);
    }
  }
}

const floorPaint = (color: string) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.17, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });

/** Gwiazdki nad głową znokautowanego. */
function dizzyStars(): THREE.Object3D {
  const root = new THREE.Group();
  const shape = new THREE.OctahedronGeometry(0.13, 0);
  const paint = new THREE.MeshBasicMaterial({ color: C.gold, toneMapped: false });
  for (let i = 0; i < 4; i++) {
    const star = new THREE.Mesh(shape, paint);
    star.position.set(Math.cos((i / 4) * Math.PI * 2) * 0.55, 0, Math.sin((i / 4) * Math.PI * 2) * 0.55);
    root.add(star);
  }
  return root;
}

/** Obraca się krótszą drogą. */
function turnTo(from: number, to: number, part: number): number {
  const full = Math.PI * 2;
  const way = ((((to - from + Math.PI) % full) + full) % full) - Math.PI;
  return from + way * part;
}

/** Obwódka na parkiecie ze strzałką w stronę ciosu. */
function ring(color: string): THREE.Group {
  const root = new THREE.Group();
  const paint = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const edge = new THREE.MeshBasicMaterial({ color: C.ink });
  const add = (shape: THREE.BufferGeometry, material: THREE.Material, y: number) => {
    const mesh = new THREE.Mesh(shape.rotateX(-Math.PI / 2), material);
    mesh.position.y = y;
    root.add(mesh);
  };
  add(new THREE.RingGeometry(0.84, 1.12, 40), edge, 0);
  add(new THREE.RingGeometry(0.89, 1.07, 40), paint, 0.012);
  const arrow = (grow: number) => new THREE.ShapeGeometry(new THREE.Shape().moveTo(-0.34 - grow, -1.02).lineTo(0.34 + grow, -1.02).lineTo(0, -1.6 - grow * 1.6).closePath());
  add(arrow(0.08), edge, 0.004);
  add(arrow(0), paint, 0.016);
  return root;
}
