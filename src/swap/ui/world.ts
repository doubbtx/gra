import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { HEAD_TOP } from '../../ui/model.ts';
import { C } from '../../ui/palette.ts';
import { UNITS } from '../../ui/yard.ts';
import { RULES } from '../data/rules.ts';
import { flies, isDown, isOut, itemOf, lies } from '../sim/brawl.ts';
import type { Blow, Body, Exit, GameEvent, Hall, ItemKind, SwapState } from '../sim/types.ts';
import { bandage, burstModel, bustModel, creamModel, fistModel, hallModel, itemModel, puddleModel, tableModel, wreckModel } from './models.ts';

type Point = { x: number; y: number };
export type Positions = { bodies: Point[]; items: Point[] };
const at = ({ x, y }: Point): Point => ({ x, y });
export const positionsOf = (state: SwapState): Positions => ({ bodies: state.bodies.map(at), items: state.items.map(at) });

export type Frame = {
  state: SwapState;
  previous: Positions;
  alpha: number;
  time: number;
  dt: number;
  cast: readonly number[];
  /** Kto ma złotą obwódkę. -1, gdy nikt nie gra. */
  human: number;
  /** Ciało zwycięzcy, które na koniec staje na podium, albo -1. */
  winner: number;
  /** Jaka część ekranu z lewej jest zasłonięta panelem. */
  covered: number;
};

/** Punkt na ekranie w pikselach CSS. */
export type Spot = { x: number; y: number };
type Actor = {
  figure: Figure;
  hat: THREE.Mesh;
  arm: THREE.Object3D;
  /** Ręce, które wydłużają się przy ciosie, chwycie i niesieniu: prawa i lewa. */
  hands: [THREE.Group, THREE.Group];
  girth: number;
  wounds: THREE.Object3D[];
  shield: THREE.Mesh;
  cream: THREE.Object3D;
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
  punch: { at: number; hand: 0 | 1 };
};
/** `solid` to guzik albo klepka: odbija się od parkietu i chwilę na nim leży. */
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; total: number; size: number; color: THREE.Color; solid: boolean };
type Burst = { view: THREE.Object3D; life: number; total: number; size: number };

const MAX_BITS = 260;
/** Jak bardzo czuć każdy rodzaj trafienia: wielkość gwiazdy w metrach i siła wstrząsu. */
const WEIGHT: Record<Blow, { star: number; shake: number }> = {
  jab: { star: 0.42, shake: 0.03 }, strong: { star: 1.15, shake: 0.2 }, body: { star: 0.95, shake: 0.16 }, wall: { star: 0.95, shake: 0.16 }, table: { star: 1.2, shake: 0.24 },
  chair: { star: 1.05, shake: 0.18 }, cake: { star: 0.5, shake: 0.06 }, bowl: { star: 0.6, shake: 0.08 }, barrel: { star: 0.95, shake: 0.18 },
};
const DEBRIS: Record<ItemKind, readonly string[]> = {
  chair: ['#d9a441', '#d9a441', '#8b2231'], cake: ['#fffaf2', '#f7a8b8', '#fffaf2'], bowl: ['#e2568d', '#dfe5ef', '#ffbf3a'], barrel: ['#9a6233', '#6fae4a', '#4a4f5c'],
};
/** Wysokość paska z wynikami. */
const BAR = 60;
const TILT = new THREE.Vector3(0, 0.78, 0.63).normalize();
const UP = new THREE.Vector3(0, TILT.z, -TILT.y);
/** Tak kamera patrzy na zwycięzcę. */
const LOW = new THREE.Vector3(0, 0.2, 1).normalize();
const PODIUM = { x: 6.1, y: 0.58, z: -1.4 };
const FOV = 30;
/** Środek stojącego i leżącego generała nad parkietem, w metrach. Wokół niego pada. */
const CENTRE = 1;
const LYING = 0.6;
const ON_BACK = -Math.PI / 2;
/** Tak wysoko jest środek kogoś, kogo ktoś niesie nad głową. */
const CARRIED = 2.85;
const SHOULDER = 1.23;
const FORWARD = new THREE.Vector3(0, 0, 1);
/** Tyle ticków trwa wypadanie z sali i wskakiwanie z powrotem. */
const FALL_TICKS = 40;
const JUMP_TICKS = 22;
/** Bańka nietykalnego. Ten sam znak co w Jednym naboju. */
const BUBBLE = new THREE.SphereGeometry(1.35, 20, 14);

export class World {
  readonly art = new Art();
  private readonly hall: Hall;
  private readonly pit: Exit;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 200);
  private actors: Actor[] = [];
  private cast: readonly number[] = [];
  private readonly items: Record<ItemKind, THREE.Object3D>[] = [];
  private readonly rests = {} as Record<ItemKind, number>;
  private readonly tables: { whole: THREE.Object3D; wreck: THREE.Object3D }[] = [];
  private readonly puddles: THREE.Mesh[] = [];
  private readonly bursts: Burst[] = [];
  private readonly flying: THREE.Mesh[] = [];
  private from: number[] = [];
  private readonly bits: Bit[] = [];
  private readonly dust: THREE.InstancedMesh;
  private readonly chunks: THREE.InstancedMesh;
  private readonly mine: THREE.Group;
  private readonly next: THREE.Group;
  private readonly look = new THREE.Vector3();
  private readonly tilt = TILT.clone();
  private distance = 0;
  private covered = 0;
  private size = { width: 1, height: 1 };
  private pixelRatio = 1;
  private slowTime = 0;
  private shake = 0;
  /** Szarpnięcie kamery w stronę ciosu i dojazd, tylko gdy bierze w nim udział gracz przy tym komputerze. */
  private readonly kick = new THREE.Vector2();
  private punchIn = 0;
  calm = false;

  constructor(canvas: HTMLCanvasElement, hall: Hall) {
    this.hall = hall;
    this.pit = hall.exits.find((e) => e.side === 'top')!;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color('#1c1626');
    const W = hall.width / UNITS;
    const D = hall.height / UNITS;
    // Ciepłe żyrandole z lewej, zimna noc z okien po prawej.
    const lamp = new THREE.DirectionalLight('#ffd49a', 3.4);
    lamp.position.set(W / 2 - 11, 20, D / 2 + 5);
    lamp.target.position.set(W / 2, 0, D / 2);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(2048, 2048);
    lamp.shadow.normalBias = 0.04;
    lamp.shadow.bias = -0.0005;
    Object.assign(lamp.shadow.camera, { left: -14, right: 14, top: 12, bottom: -12, near: 1, far: 45 });
    const night = new THREE.DirectionalLight('#7a8dff', 1.7);
    night.position.set(W + 8, 7, -4);
    night.target.position.set(W / 2, 0, D / 2);
    this.scene.add(hallModel(hall), lamp, lamp.target, night, night.target, new THREE.HemisphereLight('#ffe2c4', '#5b4a78', 1.5));
    for (const p of hall.pillars) {
      const bust = bustModel(p.r);
      bust.position.set(p.x / UNITS, 0, p.y / UNITS);
      this.scene.add(bust);
    }
    for (const t of hall.tables) {
      const table = { whole: tableModel(t.r), wreck: wreckModel(t.r) };
      for (const view of [table.whole, table.wreck]) {
        view.position.set(t.x / UNITS, 0, t.y / UNITS);
        this.scene.add(view);
      }
      this.tables.push(table);
    }
    const kinds = ['chair', 'cake', 'bowl', 'barrel'] as const;
    const models = kinds.map((kind) => [kind, itemModel(kind)] as const);
    for (const [kind, { rest }] of models) this.rests[kind] = rest;
    for (let i = 0; i < hall.spots.length; i++) {
      const views = {} as Record<ItemKind, THREE.Object3D>;
      for (const [kind, { model }] of models) {
        const copy = model.clone();
        copy.rotation.order = 'YXZ';
        copy.visible = false;
        this.scene.add(copy);
        views[kind] = copy;
      }
      this.items.push(views);
    }
    const spill = puddleModel();
    for (let i = 0; i < 3; i++) {
      const copy = spill.clone();
      copy.visible = false;
      this.puddles.push(copy);
      this.scene.add(copy);
    }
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
    this.mine = ring(C.gold, false);
    this.next = ring('#ffffff', true);
    this.scene.add(this.dust, this.chunks, this.mine, this.next);
    this.look.set(W / 2, 0, D / 2);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.pixelRatio = ratio;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
  }

  /** Na słabszym komputerze zmniejszamy rozdzielczość, bo płynność jest ważniejsza niż ostrość. */
  private keepSmooth(dt: number): void {
    this.slowTime = dt > 0.024 ? this.slowTime + dt : Math.max(0, this.slowTime - dt * 2);
    if (this.slowTime > 1.2 && this.pixelRatio > 0.75) {
      this.slowTime = 0;
      this.resize(this.size.width, this.size.height, Math.max(0.75, this.pixelRatio - 0.35));
    }
  }

  reset(cast: readonly number[]): void {
    for (const { figure, dizzy } of this.actors) this.scene.remove(figure.root, dizzy);
    for (const b of this.bursts) b.view.visible = false;
    for (const hat of this.flying) this.scene.remove(hat);
    this.flying.length = this.bits.length = 0;
    this.distance = this.shake = this.punchIn = 0;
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
        hat.parent!.add(dressing);
        return dressing;
      });
      const shield = new THREE.Mesh(BUBBLE, new THREE.MeshBasicMaterial({ color: '#7fc8ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      shield.position.y = 1.15;
      figure.root.add(shield);
      this.scene.add(figure.root);
      const { uniform, trim, girth } = GENERALS[general]!;
      const hands = [fistModel(uniform, trim), fistModel(uniform, trim)] as [THREE.Group, THREE.Group];
      const cream = creamModel();
      cream.position.set(0, 1.71, 0.1);
      const dizzy = dizzyStars();
      hat.parent!.add(...hands, cream);
      this.scene.add(dizzy);
      return {
        figure, hat, arm: figure.root.getObjectByName('arm')!, hands, girth, wounds, shield, cream, dizzy,
        centre: new THREE.Vector3(0, CENTRE, 0), pitch: 0, yaw: 0, squash: 0, flight: null, leaving: null, punch: { at: -1, hand: 0 },
      };
    });
    for (const general of cast) {
      const hat = new THREE.Mesh(this.art.hats[general]!.geometry, this.art.hats[general]!.material);
      hat.castShadow = true;
      hat.visible = false;
      this.flying.push(hat);
      this.scene.add(hat);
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

  /** Czapka gracza, także w locie. */
  hatOf(player: number, body: number): Spot {
    const hat = this.flying[player]!;
    return hat.visible ? this.project(hat.position.clone()) : this.overHead(body);
  }

  /** Środek ciała i jego promień na ekranie. */
  middle(body: number): Spot & { r: number } {
    const { x, y, z } = this.actors[body]!.centre;
    const a = this.project(new THREE.Vector3(x, y, z));
    return { ...a, r: this.project(new THREE.Vector3(x + 1, y, z)).x - a.x };
  }

  /** Miejsce w sali na wysokości głowy, na napisy przy uderzeniach. */
  spotAt(x: number, y: number): Spot {
    return this.project(new THREE.Vector3(x / UNITS, 1.7, y / UNITS));
  }

  /** `mine` to ciało gracza przy tym komputerze albo -1. Jego ciosy i rany czuć najmocniej. */
  onEvents(events: readonly GameEvent[], state: SwapState, mine: number): void {
    const spray = (x: number, y: number, z: number, count: number, speed: number, colors: readonly string[], life: number, size: number, solid = false) => {
      for (let i = 0; i < count; i++) this.puff(x, y, z, speed, colors[i % colors.length]!, life, size, solid);
    };
    for (const e of events) {
      if (e.type === 'swap') this.from = e.from;
      if (e.type === 'hit') {
        const b = state.bodies[e.body]!;
        const { star, shake } = WEIGHT[e.how];
        const attacker = state.players[e.player]?.body ?? -1;
        const own = mine >= 0 && (e.body === mine || attacker === mine);
        const x = b.x - e.dirX * 20;
        const y = b.y - e.dirY * 20;
        this.burst(x, y, star * (own ? 1.15 : 0.85));
        this.actors[e.body]!.squash = Math.min(1, 0.25 + star * 0.7);
        this.shake = Math.max(this.shake, shake * (own ? 1 : 0.35));
        if (own) {
          this.kick.x += e.dirX * shake * 1.5;
          this.kick.y += e.dirY * shake * 1.5;
          this.punchIn = Math.max(this.punchIn, shake);
        }
        spray(x, y, 62, e.how === 'jab' ? 4 : 9, 3.4, ['#fff4d6', C.gold], 0.35, 0.15);
        // Z munduru lecą guziki i ordery. Po mocnym ciosie zostają chwilę na parkiecie.
        const { uniform, trim } = GENERALS[this.cast[e.body]!]!;
        if (e.how === 'cake' || e.how === 'bowl') spray(x, y, 66, 16, 4.2, DEBRIS[e.how], 0.7, 0.2);
        else if (e.how !== 'jab') spray(x, y, 50, 6, 4.6, [uniform, '#ffcf5a', trim], 2.6, 0.12, true);
      }
      if (e.type === 'block') {
        // Cios odbity od nietykalnego: widać, że doszedł, choć nic nie zabrał.
        const b = state.bodies[e.body]!;
        spray(b.x, b.y, 74, 6, 3, ['#a9dcff'], 0.3, 0.13);
      }
      if (e.type === 'crash') {
        const solid = e.kind === 'chair' || e.kind === 'barrel';
        spray(e.x, e.y, 34, 13, 4.8, DEBRIS[e.kind], solid ? 3.5 : 0.8, solid ? 0.24 : 0.22, solid);
        if (e.kind === 'bowl') spray(e.x, e.y, 20, 10, 3.6, ['#e2568d'], 0.6, 0.2);
      }
      if (e.type === 'table') {
        const t = this.hall.tables[e.table]!;
        spray(t.x, t.y, 38, 16, 5.4, ['#f3ead8', '#7d5a47', '#b5642a', '#ffffff'], 3.5, 0.26, true);
        spray(t.x, t.y, 20, 10, 3.4, ['#e9d9c4'], 0.6, 0.34);
      }
      if (e.type === 'out') {
        const b = state.bodies[e.body]!;
        const pit = this.hall.exits[e.exit]!.side === 'top';
        spray(b.x, b.y, 50, 14, 5, pit ? ['#ffcf5a', '#e9d9c4'] : ['#cfe6ff', '#ffffff', '#8b2231'], pit ? 0.8 : 2.4, 0.18, !pit);
        if (e.body === mine) this.shake = Math.max(this.shake, 0.24);
      }
      if (e.type === 'knockout' || e.type === 'dash' || e.type === 'stand' || e.type === 'back' || e.type === 'slip') {
        const b = state.bodies[e.body]!;
        spray(b.x, b.y, 8, e.type === 'dash' ? 6 : 9, 2.6, e.type === 'slip' ? ['#e2568d'] : ['#e9d9c4'], 0.5, 0.26);
      }
      if (e.type === 'item') {
        const i = state.items[e.item]!;
        spray(i.x, i.y, 8, 5, 1.8, ['#e9d9c4'], 0.4, 0.2);
      }
    }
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
      // Za oknem nie ma na czym leżeć.
      const outside = b.x < -0.8 || b.x > this.hall.width / UNITS + 0.8;
      const pit = b.z < -0.1 && b.x * UNITS > this.pit.from && b.x * UNITS < this.pit.to;
      const floor = (outside ? -9 : pit ? -1.45 : 0) + (b.solid ? b.size * 0.25 : 0.05);
      // Od podium się odbija.
      if (b.solid && !pit && b.z < -0.1) [b.z, b.vz] = [-0.1, Math.abs(b.vz) * 0.4];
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
    this.keepSmooth(frame.dt);
    // W czasie zamiany sala stoi, a zegar idzie, więc między tickami też nic nie może drgnąć.
    const now = frame.state.tick + (frame.state.phase === 'swap' ? 0 : frame.alpha);
    // Najpierw ci, którzy stoją, bo niesiony wisi nad niosącym.
    for (const held of [false, true]) for (const b of frame.state.bodies) if (b.heldBy >= 0 === held) this.poseBody(frame, b, now, dt);
    this.poseHats(frame);
    this.poseItems(frame, now);
    this.poseRoom(frame, now);
    this.poseRings(frame);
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
    const wantLook = new THREE.Vector3(W / 2, 0.35, D / 2 - 0.35);
    const tall = Math.tan((FOV * Math.PI) / 360);
    let want = 0;
    if (frame.winner >= 0) {
      wantLook.set(PODIUM.x, PODIUM.y + 1.5, PODIUM.z);
      want = 10;
    } else {
      const sideRoom = tall * this.camera.aspect * (1 - frame.covered) * 0.985;
      const upRoom = tall * ((height - BAR) / height) * 0.985;
      for (const x of [-0.95, W + 0.95]) for (const [y, z] of [[0, D + 0.3], [2.9, 0]] as const) {
        const q = new THREE.Vector3(x, y, z).sub(wantLook);
        want = Math.max(want, q.dot(TILT) + Math.abs(q.x) / sideRoom, q.dot(TILT) + Math.abs(q.dot(UP)) / upRoom);
      }
    }
    const pace = !this.distance || this.calm ? 1 : 1 - Math.exp(-dt * 5);
    this.distance += (want - this.distance) * pace;
    this.look.lerp(wantLook, pace);
    this.tilt.lerp(frame.winner >= 0 ? LOW : TILT, pace).normalize();
    this.covered += (frame.covered - this.covered) * pace;
    this.shake *= Math.exp(-dt * 8);
    this.kick.multiplyScalar(Math.exp(-dt * 11));
    this.punchIn *= Math.exp(-dt * 8);
    this.camera.position.copy(this.look).addScaledVector(this.tilt, this.distance * (this.calm ? 1 : 1 - this.punchIn * 0.12));
    this.camera.lookAt(this.look);
    if (!this.calm) {
      this.camera.position.x += Math.sin(frame.time / 13) * this.shake + this.kick.x;
      this.camera.position.y += Math.sin(frame.time / 9.7) * this.shake * 0.7;
      this.camera.position.z += this.kick.y;
      this.camera.rotateZ(Math.sin(frame.time / 21) * this.shake * 0.03);
    }
    this.camera.setViewOffset(width, height, (-this.covered * width) / 2, frame.winner >= 0 ? 0 : -BAR / 2, width, height);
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
    const still = state.phase === 'swap' || state.phase === 'over';
    const p = World.between(frame.previous.bodies[b.id], b, alpha);
    const out = isOut(state, b);
    const flying = flies(state, b);
    const lying = lies(state, b);
    const held = b.heldBy >= 0;
    const stopped = b.stopUntil > state.tick;
    const standing = !out && !flying && !lying && !held;
    root.visible = true;

    // Niesiony i lecący przebiera nogami w powietrzu.
    const struggling = held || (flying && !stopped);
    const speed = still ? 0 : struggling ? 6 : standing && !stopped ? Math.sqrt(b.vx * b.vx + b.vy * b.vy) : 0;
    figure.pose({
      loaded: false, speed, sideSpeed: still || !standing ? 0 : -b.vx * b.aimY + b.vy * b.aimX, forward: still ? 0 : struggling ? 6 : b.vx * b.aimX + b.vy * b.aimY,
      slope: 0, charging: now < b.dashUntil, stunned: standing && b.stunnedUntil > state.tick, stack: [], time: time + b.id * 300, dt,
    });
    this.poseHands(state, b, actor, now, standing, still);

    const soft = (rate: number) => (this.calm ? 1 : 1 - Math.exp(-dt * rate));
    const aim = Math.atan2(b.aimX, b.aimY);
    const { centre } = actor;
    centre.x = p.x / UNITS;
    centre.z = p.y / UNITS;
    if (out) this.poseLeaving(state, b, actor, now, p);
    else actor.leaving = null;
    if (!flying) actor.flight = null;
    if (flying && stopped) {
      // Chwila bezruchu przed odlotem: głowa już odskoczyła, nogi jeszcze nie wiedzą.
      actor.yaw = Math.atan2(-b.vx, -b.vy);
      actor.pitch += (Math.max(-0.35, ON_BACK) - actor.pitch) * (held ? 0 : soft(30));
      if (!this.calm) centre.x += Math.sin(now * 2.6) * 0.07;
    } else if (flying) {
      const left = b.flightUntil - now;
      if (!actor.flight || left > actor.flight.left + 3) {
        actor.yaw = Math.atan2(-b.vx, -b.vy);
        // Nokaut i rzut kręcą jeszcze jedno salto.
        const turns = this.calm ? 0 : isDown(state, b) || centre.y > 1.8 ? 1 : 0;
        actor.flight = { left, total: Math.max(1, left), height: centre.y, pitch: actor.pitch, turns };
      }
      const f = actor.flight;
      f.left = left;
      const t = Math.min(1, Math.max(0, 1 - left / f.total));
      centre.y = f.height + (LYING - f.height) * t * t + Math.sin(t * Math.PI) * (f.height > 1.8 ? 0.35 : 1);
      actor.pitch = f.pitch + (ON_BACK - f.turns * Math.PI * 2 - f.pitch) * t;
    } else if (!out) {
      while (actor.pitch < -Math.PI * 1.5) actor.pitch += Math.PI * 2;
      const up = Math.max(b.lieUntil, b.downUntil) - now;
      const flat = held || (lying && up > 11);
      if (held) {
        // Leży w poprzek nad głową niosącego i wierzga.
        const under = this.actors[b.heldBy]!;
        actor.yaw = under.yaw + Math.PI / 2;
        centre.set(under.centre.x, centre.y, under.centre.z);
      } else if (!lying) actor.yaw = actor.pitch < -0.15 ? turnTo(actor.yaw, aim, soft(14)) : aim;
      const wiggle = held && !still && !this.calm ? Math.sin(now * 0.7) * 0.16 : 0;
      actor.pitch += ((flat ? ON_BACK : 0) + wiggle - actor.pitch) * soft(lying && !flat ? 13 : 17);
      const height = held ? CARRIED : LYING + (CENTRE - LYING) * Math.abs(Math.cos(actor.pitch));
      // W dół spada od razu, a w górę ktoś go musi podnieść.
      centre.y += (height - centre.y) * soft(held ? 15 : 26);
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
    shield.visible = !still && standing && frame.winner < 0 && b.safeUntil > state.tick;
    (shield.material as THREE.MeshBasicMaterial).opacity = stood ? 0.2 : 0.09;
    actor.cream.visible = b.creamUntil > state.tick && frame.winner < 0;
    actor.dizzy.visible = isDown(state, b) && !flying && b.downUntil - now > 14 && frame.winner < 0;
    if (actor.dizzy.visible) {
      const head = root.localToWorld(new THREE.Vector3(0, HEAD_TOP - 0.1, 0));
      actor.dizzy.position.set(head.x, head.y + 0.55, head.z);
      actor.dizzy.rotation.y = this.calm ? 0 : time / 260;
    }
    if (frame.winner >= 0) {
      root.visible = b.id === frame.winner;
      root.position.set(PODIUM.x, PODIUM.y, PODIUM.z);
      centre.set(PODIUM.x, PODIUM.y + CENTRE, PODIUM.z);
      root.rotation.set(0, 0, 0);
      root.scale.setScalar(1);
      actor.pitch = 0;
    }
    wounds[0]!.visible = b.health <= 4 * RULES.heart;
    wounds[1]!.visible = b.health <= 2 * RULES.heart;

    const owner = state.players.find((q) => q.body === b.id)!.id;
    const source = this.art.hats[frame.cast[owner]!]!;
    hat.geometry = source.geometry;
    hat.material = source.material;
    hat.visible = state.phase !== 'swap';
  }

  /** Wypadanie przez okno albo do kanału orkiestry i skok z powrotem na parkiet. */
  private poseLeaving(state: SwapState, b: Body, actor: Actor, now: number, inside: Point): void {
    const { side } = this.hall.exits[b.exit]!;
    const [dx, dz] = side === 'top' ? [0, -1] : [side === 'left' ? -1 : 1, 0];
    const { centre } = actor;
    const left = b.outUntil - now;
    const since = RULES.outTicks - left;
    actor.leaving ??= new THREE.Vector3(centre.x, Math.max(CENTRE, centre.y), centre.z);
    const { root } = actor.figure;
    if (since < FALL_TICKS) {
      const t = since / FALL_TICKS;
      centre.set(actor.leaving.x + dx * (0.5 + t * 1.5), actor.leaving.y + 0.7 * Math.sin(Math.min(1, t * 2) * Math.PI) - t * t * 4.2, actor.leaving.z + dz * (0.3 + t * 0.9));
      actor.pitch = -0.6 - (this.calm ? 0 : t * 7);
      root.visible = centre.y > (side === 'top' ? -1.1 : -3);
      return;
    }
    // Tu wróci. Do tego czasu podpis czeka przy oknie.
    const t = Math.max(0, 1 - left / JUMP_TICKS);
    root.visible = t > 0 && state.phase !== 'swap';
    actor.pitch = 0;
    actor.yaw = Math.atan2(-dx, -dz);
    centre.set(inside.x / UNITS + dx * 1.9 * (1 - t), CENTRE - 1.9 * (1 - t) + Math.sin(t * Math.PI) * 1.5, inside.y / UNITS + dz * 1.7 * (1 - t));
  }

  /** Ręce wydłużają się jak w kreskówce. Pięści sięgają dokładnie tam, gdzie symulacja szuka trafionych. */
  private poseHands(state: SwapState, b: Body, actor: Actor, now: number, standing: boolean, still: boolean): void {
    const { hands, arm, girth, figure } = actor;
    const [right, left] = hands;
    const wide = 0.41 * girth;
    right.visible = left.visible = false;
    arm.visible = true;
    const waist = figure.root.getObjectByName('hat')!.parent!.parent!;
    const stretch = (index: 0 | 1, x: number, y: number, z: number, size = 1) => {
      const hand = hands[index];
      const side = index ? 1 : -1;
      hand.visible = true;
      if (!index) arm.visible = false;
      hand.position.set(side * wide, SHOULDER, 0.05);
      const to = new THREE.Vector3(x, y, z).sub(hand.position);
      const length = Math.max(0.3, to.length());
      hand.scale.set(size, size, length / 0.98);
      hand.quaternion.setFromUnitVectors(FORWARD, to.normalize());
    };
    if (!standing || (still && state.phase === 'over')) return;
    if (b.holds >= 0) {
      for (const i of [0, 1] as const) stretch(i, (i ? 1 : -1) * (wide + 0.1), 2.45, 0.05);
      return;
    }
    const item = itemOf(state, b.id);
    if (item) {
      for (const i of [0, 1] as const) stretch(i, (i ? 1 : -1) * 0.36, 1.02, 0.72);
      return;
    }
    const reach = RULES.punchReach / UNITS;
    const since = now - b.grabAt;
    if (b.grabAt >= 0 && since > -RULES.grabWindup && since < 9) {
      const out = since < 0 ? 1 + since / RULES.grabWindup : 1 - since / 9;
      for (const i of [0, 1] as const) stretch(i, (i ? 1 : -1) * (0.62 - 0.36 * out), 1.05, 0.35 + (reach - 0.3) * out, 1.15);
      waist.rotation.x += 0.3 * out;
      return;
    }
    if (b.punchAt < 0) return;
    if (Math.abs(b.punchAt - actor.punch.at) > 3) actor.punch.hand = actor.punch.hand ? 0 : 1;
    actor.punch.at = b.punchAt;
    const windup = b.strong ? RULES.strongWindup : RULES.punchWindup;
    // Przy trafieniu ręka zostaje wyciągnięta tak długo, jak trwa zatrzymanie.
    const landed = b.stopUntil > b.punchAt && b.stopUntil < b.punchAt + 12 ? b.stopUntil : b.punchAt;
    const t = now - b.punchAt;
    const back = b.strong ? 13 : 8;
    if (t < -windup || now > landed + back) return;
    const { hand } = actor.punch;
    const side = hand ? 1 : -1;
    if (b.strong && t < -3) {
      // Zamach: cały generał bierze rozpęd, więc rywal ma chwilę na unik.
      const k = Math.min(1, (t + windup) / 4);
      stretch(hand, side * (0.6 + 0.2 * k), 1.0 + 0.75 * k, 0.3 - 0.75 * k, 1 + 0.55 * k);
      waist.rotation.x -= 0.32 * k;
      waist.rotation.y -= side * -0.55 * k;
      return;
    }
    const out = t < 0 ? 1 + t / Math.min(windup, 4) : now < landed ? 1 : 1 - (now - landed) / back;
    stretch(hand, side * 0.62 * (1 - out), 0.95 + 0.13 * out, 0.34 + (reach - 0.34) * out, b.strong ? 1.55 : 1.12);
    waist.rotation.x += (b.strong ? 0.42 : 0.14) * out;
    waist.rotation.y += side * -0.3 * out;
  }

  /** Przy zamianie czapki przelatują nad salą na nowe głowy. */
  private poseHats(frame: Frame): void {
    const { state } = frame;
    const swapping = state.phase === 'swap' && this.from.length > 0;
    const t = swapping ? Math.min(1, Math.max(0, 1 - (state.phaseEndsAt - state.tick - frame.alpha) / RULES.swapTicks)) : 0;
    const ease = Math.min(1, Math.max(0, (t - 0.08) / 0.8));
    const k = ease * ease * (3 - 2 * ease);
    for (const p of state.players) {
      const hat = this.flying[p.id]!;
      hat.visible = swapping;
      if (!swapping) continue;
      const head = (body: number) => this.actors[body]!.figure.root.localToWorld(new THREE.Vector3(0, HEAD_TOP, 0));
      const a = head(this.from[p.id]!);
      const b = head(p.body);
      hat.position.lerpVectors(a, b, k);
      hat.position.y += Math.sin(k * Math.PI) * (2.4 + (p.id % 3) * 0.7);
      hat.rotation.set(0, this.calm ? 0 : k * Math.PI * 4, 0);
      hat.scale.setScalar(1 + Math.sin(k * Math.PI) * (p.id === frame.human ? 1.1 : 0.3));
    }
  }

  private poseItems(frame: Frame, now: number): void {
    const { state, alpha } = frame;
    this.items.forEach((views, i) => {
      const item = state.items[i];
      for (const view of Object.values(views)) view.visible = false;
      if (!item || item.goneUntil > state.tick || frame.winner >= 0) return;
      const { kind } = item;
      const view = views[kind];
      view.visible = true;
      const rest = this.rests[kind];
      if (item.holder >= 0) {
        const { figure, yaw } = this.actors[item.holder]!;
        view.scale.setScalar(1);
        view.position.copy(figure.root.localToWorld(new THREE.Vector3(0, kind === 'chair' ? 1.05 : 0.95 + rest, kind === 'chair' ? 1.02 : 0.92)));
        // Krzesło trzyma nogami do przodu, jak pogromca lwów, a beczkę bokiem.
        view.rotation.set(kind === 'chair' ? -1.25 : 0, yaw, kind === 'barrel' ? Math.PI / 2 : 0);
        return;
      }
      const p = World.between(frame.previous.items[i], item, alpha);
      const flying = item.thrower >= 0;
      // Nowa rzecz wyskakuje z podłogi.
      const age = item.goneUntil > 0 ? now - item.goneUntil : 99;
      view.scale.setScalar(flying || age > 14 || this.calm ? 1 : Math.max(0.01, 1.15 * Math.sin((age / 14) * 2)));
      if (!flying) {
        view.position.set(p.x / UNITS, rest, p.y / UNITS);
        view.rotation.set(0, i * 1.3, 0);
        return;
      }
      const spin = this.calm ? 0 : item.travelled / 42;
      const yaw = Math.atan2(item.vx, item.vy);
      const fall = Math.min(1, item.travelled / 400);
      view.position.set(p.x / UNITS, kind === 'barrel' ? Math.max(0.47, 1.1 - item.travelled / 90) : 1.35 - fall * fall * 0.6, p.y / UNITS);
      view.rotation.set(kind === 'cake' ? 0.9 : spin, yaw, kind === 'barrel' ? Math.PI / 2 : 0);
    });
  }

  /** Stoły i kałuże. */
  private poseRoom(frame: Frame, now: number): void {
    const { state } = frame;
    this.tables.forEach(({ whole, wreck }, i) => {
      whole.visible = state.tables[i]!;
      wreck.visible = !whole.visible;
    });
    this.puddles.forEach((view, i) => {
      const puddle = state.puddles[i];
      view.visible = !!puddle && frame.winner < 0;
      if (!puddle) return;
      const left = puddle.until - now;
      const age = RULES.puddleTicks - left;
      view.position.set(puddle.x / UNITS, 0.02 + i * 0.004, puddle.y / UNITS);
      view.scale.setScalar((RULES.puddleRadius / UNITS) * Math.min(1, 0.4 + age / 12, left / 30));
    });
  }

  private poseRings(frame: Frame): void {
    const { state, human, time } = frame;
    const me = state.players[human];
    const show = !!me && state.phase !== 'swap' && frame.winner < 0;
    this.mine.visible = show;
    this.next.visible = show && me.next >= 0;
    if (!show) return;
    const place = (view: THREE.Object3D, body: number) => {
      const b = World.between(frame.previous.bodies[body], state.bodies[body]!, frame.alpha);
      view.position.set(b.x / UNITS, 0.05, b.y / UNITS);
      view.visible = !isOut(state, state.bodies[body]!);
      // Leżący zakryłby zwykłą obwódkę brzuchem.
      view.scale.setScalar(lies(state, state.bodies[body]!) ? 1.25 : 1);
    };
    const mine = state.bodies[me.body]!;
    place(this.mine, me.body);
    this.mine.rotation.y = Math.atan2(mine.aimX, mine.aimY);
    if (me.next < 0) return;
    place(this.next, me.next);
    this.next.rotation.y = this.calm ? 0 : time / 900;
  }
}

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

/** Obwódka na parkiecie. Twoja jest pełna i ma strzałkę w stronę ciosu, przyszła jest przerywana. */
function ring(color: string, dashed: boolean): THREE.Group {
  const root = new THREE.Group();
  const paint = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const edge = new THREE.MeshBasicMaterial({ color: C.ink });
  const add = (shape: THREE.BufferGeometry, material: THREE.Material, y: number) => {
    const mesh = new THREE.Mesh(shape.rotateX(-Math.PI / 2), material);
    mesh.position.y = y;
    root.add(mesh);
  };
  const arcs = dashed ? 6 : 1;
  for (let i = 0; i < arcs; i++) {
    const start = (i / arcs) * Math.PI * 2;
    const length = (Math.PI * 2) / arcs - (dashed ? 0.36 : 0);
    add(new THREE.RingGeometry(0.84, 1.12, dashed ? 6 : 40, 1, start, length), edge, 0);
    add(new THREE.RingGeometry(0.89, 1.07, dashed ? 6 : 40, 1, start + (dashed ? 0.05 : 0), length - (dashed ? 0.1 : 0)), paint, 0.012);
  }
  if (!dashed) {
    const arrow = (grow: number) => new THREE.ShapeGeometry(new THREE.Shape().moveTo(-0.34 - grow, -1.02).lineTo(0.34 + grow, -1.02).lineTo(0, -1.6 - grow * 1.6).closePath());
    add(arrow(0.08), edge, 0.004);
    add(arrow(0), paint, 0.016);
  }
  return root;
}
