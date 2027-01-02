import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { bake, ball, group, limb, put, sign, tube } from '../../ui/kit.ts';
import { Glances } from '../../ui/gaze.ts';
import type { Load } from '../../ui/figure.ts';
import { bodyRadius } from '../../ui/model.ts';
import type { Hands } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { BAYS, hallsFor, NEXT_HALL, shiftAt } from '../data/hall.ts';
import { LOOK } from '../data/look.ts';
import { PARTS, SLOTS } from '../data/parts.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { CRANK, dist } from '../sim/hall.ts';
import type { GameEvent, Part, Player, WorkshopState } from '../sim/types.ts';
import { deedAt, emptyFor, hammerAt, heapBy, inReach, isGone, isStunned, isWhole, partTarget, plungerAt, slotTarget, spotsOf, TARGET } from '../sim/workshop.ts';
import { carModel, crankModel } from './cars.ts';
import { GATE, gateModel, hallModel } from './hall.ts';
import { ghost, loose, lying, mounted, wrenchModel } from './parts.ts';

export type Spot = { x: number; y: number };
export type Frame = {
  state: WorkshopState;
  human: number;
  alpha: number;
  time: number;
  dt: number;
  playing: boolean;
  yaw: number;
  pitch: number;
  target: number;
  /** Naciąg i gniazdo z ręki gracza. */
  pull: number;
  socket: number;
};

const EYE = 1.68;
const CLOSE = 1.35;
const MAX_BITS = 320;
/** Ile sekund pojazd wyjeżdża tyłem przez bramę. */
const DRIVE = 2.6;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (t: number): number => t * t * (3 - 2 * t);

/** Tak daleko od środka ekranu może być miejsce na pasującą część. */
const FIT_WIDE = 1.7;

type CarView = { root: THREE.Group; body: THREE.Object3D; slots: THREE.Group[]; ghosts: THREE.Group[]; crank: THREE.Object3D; doors: THREE.Object3D[]; plate: THREE.Object3D; loosened: boolean };
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; total: number; size: number; color: THREE.Color; soft: boolean };

/** Hala, pojazdy, części, reszta ekipy i własne ręce. */
export class World {
  readonly art = new Art();
  readonly camera = new THREE.PerspectiveCamera(66, 16 / 9, 0.05, 90);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly sun = new THREE.DirectionalLight('#fff0d2', 2.5);
  /** Druga hala stoi tylko wtedy, gdy graczy jest więcej niż stanowisk w jednej. */
  private readonly halls = [hallModel()];
  private readonly dust: THREE.InstancedMesh;
  private readonly bits: Bit[] = [];
  /** Cień miejsca na część, która jest w rękach. Widać go przez karoserię. */
  private readonly wanted = new THREE.MeshBasicMaterial({ color: LOOK.green, transparent: true, opacity: 0.6, depthWrite: false, depthTest: false });
  private readonly beacon = new THREE.Group();
  private readonly ghostly = new THREE.MeshBasicMaterial({ color: LOOK.gold, transparent: true, opacity: 0.4, depthWrite: false });
  private readonly hands = new THREE.Group();
  private readonly pocket = new THREE.Group();
  private tool: THREE.Group = new THREE.Group();
  private arms: THREE.Group[] = [];
  private figures: { figure: Figure; wrench: THREE.Group; held: number; carry: Load | null; bob: number }[] = [];
  private cars: CarView[] = [];
  private readonly lies = new Map<number, THREE.Group>();
  private readonly markers: THREE.Mesh[] = [];
  private seats: Spot[] = [];
  private round = -1;
  private cast: readonly number[] = [];
  private holding = -1;
  private bring = 0;
  private lean = 0;
  private swing = 0;
  private walked = 0;
  private shake = 0;
  private spun = 0;
  private lastTight = 0;
  private size = { width: 1280, height: 720 };
  /** Mniej ruchu kamery dla tych, którzy o to proszą. */
  calm = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(LOOK.sky);
    const { sun } = this;
    // Dach nie rzuca cienia, więc światło wpada jak przez świetlik.
    sun.position.set(5, 15, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 12, bottom: -12, near: 2, far: 32 });
    sun.shadow.normalBias = 0.05;
    sun.shadow.bias = -0.0008;
    this.quality = new Quality(this.renderer, [sun]);
    this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial(), MAX_BITS);
    this.dust.frustumCulled = false;
    this.dust.count = 0;
    this.dust.setColorAt(0, new THREE.Color());
    this.camera.add(this.hands);
    this.scene.add(sun, sun.target, new THREE.HemisphereLight('#eaf2ff', '#b7a184', 1.85), this.halls[0]!, this.dust, this.camera);
    const arrow = new THREE.ConeGeometry(0.12, 0.22, 4).rotateX(Math.PI);
    const lit = new THREE.MeshBasicMaterial({ color: LOOK.green, depthTest: false, transparent: true });
    const dark = new THREE.MeshBasicMaterial({ color: LOOK.dark, depthTest: false, transparent: true });
    for (const [material, grow, order] of [[dark, 0.07, 7], [lit, 0, 8]] as const) {
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.24 + grow * 1.3, 0.34 + grow * 2, 4).rotateX(Math.PI), material);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.17 + grow, 0.3 + grow, 0.17 + grow), material);
      head.position.y = 0.17;
      tail.position.y = 0.48;
      head.renderOrder = tail.renderOrder = order;
      this.beacon.add(head, tail);
    }
    this.beacon.visible = false;
    this.scene.add(this.beacon);
    for (let i = 0; i < 26; i++) {
      const mesh = new THREE.Mesh(arrow, new THREE.MeshBasicMaterial({ color: LOOK.gold }));
      mesh.visible = false;
      this.markers.push(mesh);
      this.scene.add(mesh);
    }
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  reset(cast: readonly number[], state: WorkshopState, human: number): void {
    for (const { figure } of this.figures) this.scene.remove(figure.root);
    this.art.refresh();
    this.cast = cast;
    this.figures = cast.map((general, i) => {
      const figure = new Figure(this.art, general, false);
      const wrench = wrenchModel();
      wrench.scale.setScalar(1.25);
      const upper = figure.root.children.at(-1)!.children[0]!;
      figure.palms[0].add(wrench);
      if (state.players[i]!.tape) upper.add(tapeModel(GENERALS[general]!.girth));
      figure.root.visible = false;
      this.scene.add(figure.root);
      return { figure, wrench, held: -1, carry: null, bob: 0 };
    });
    this.dress(GENERALS[cast[human]!]!.uniform, GENERALS[cast[human]!]!.trim);
    this.round = this.holding = -1;
    this.glances.reset();
    this.bits.length = 0;
  }

  private readonly glances = new Glances();
  /** Pompka, którą widać przed sobą tylko przy kole. */
  private readonly pump = pumpModel();
  /** Własne ręce: rękaw munduru, rękawica i klucz. */
  private dress(uniform: string, trim: string): void {
    this.hands.clear();
    const arm = (s: number) => bake(group(
      put(ball(0.075, LOOK.glove, 'matte', [1, 0.95, 1.1], 2), 0, 0, 0), ...[0, 1, 2, 3].map((i) => limb([-0.045 + i * 0.03, 0.045, -0.02], [-0.045 + i * 0.03, 0.05, 0.05], 0.022, LOOK.glove)), limb([-s * 0.07, 0.01, 0], [-s * 0.045, 0.07, 0.04], 0.024, LOOK.glove),
      limb([0, -0.05, 0.06], [0, -0.09, 0.13], 0.078, trim, 'matte', 12), limb([s * 0.01, -0.11, 0.17], [s * 0.1, -0.42, 0.62], 0.092, uniform, 'matte', 12),
    ), { vary: 0.03, shadows: false });
    this.arms = [arm(-1), arm(1)];
    this.tool = wrenchModel();
    this.tool.scale.setScalar(0.62);
    this.arms[1]!.add(put(this.tool, 0, 0.13, -0.01));
    this.pocket.clear();
    this.hands.add(...this.arms, this.pocket, this.pump.root);
  }

  /** Pojazdy i tabliczki nowej rundy. */
  private lay(state: WorkshopState, human: number): void {
    this.round = state.round;
    this.bits.length = 0;
    for (const car of this.cars) {
      this.scene.remove(car.root, car.plate, ...car.doors);
      const { map } = (car.plate as THREE.Mesh).material as THREE.MeshLambertMaterial;
      map?.dispose();
    }
    for (const model of this.lies.values()) this.scene.remove(model);
    this.lies.clear();
    const spots = spotsOf(state);
    this.cars = state.players.map((p, i) => {
      const bay = BAYS[p.bay]!;
      const general = GENERALS[this.cast[i]!]!;
      const body = new THREE.Group();
      body.add(carModel(state.vehicles[state.round]!, general.uniform));
      const seat = (model: THREE.Group, slot: number) => put(model, spots[slot]!.x, spots[slot]!.z, spots[slot]!.y);
      const slots = spots.map((spot, k) => seat(mounted(spot.type), k));
      const ghosts = i === human ? spots.map((spot, k) => seat(ghost(spot.type, this.ghostly), k)) : [];
      const crank = put(crankModel(), CRANK.x, CRANK.z, CRANK.y);
      body.add(...slots, ...ghosts, crank);
      const root = new THREE.Group();
      root.add(body);
      put(root, bay.x, 0, bay.y, 0, bay.side > 0 ? Math.PI : 0);
      const wall = bay.side * 9.66;
      const doors = [-1, 1].map((s) => put(gateModel(), bay.x + s * GATE.w, 0, wall, 0, s > 0 ? Math.PI : 0));
      const plate = put(sign(2.7, 0.56, general.uniform, '#ffffff', [[general.name.toUpperCase(), 0.56]]), bay.x, GATE.h + 0.5, bay.side * 9.42, 0, bay.side > 0 ? Math.PI : 0);
      this.scene.add(root, plate, ...doors);
      return { root, body, slots, ghosts, crank, doors, plate, loosened: false };
    });
    const halls = hallsFor(state.players.length);
    if (halls > this.halls.length) {
      const second = this.halls[0]!.clone();
      second.position.x = NEXT_HALL;
      this.halls.push(second);
      this.scene.add(second);
    }
    // Puste stanowiska mają zamknięte bramy.
    BAYS.slice(0, halls * 8).forEach((bay, k) => {
      if (state.players.some((p) => p.bay === k)) return;
      const doors = [-1, 1].map((s) => put(gateModel(), bay.x + s * GATE.w, 0, bay.side * 9.66, 0, s > 0 ? Math.PI : 0));
      this.scene.add(...doors);
      this.cars.push({ root: new THREE.Group(), body: new THREE.Group(), slots: [], ghosts: [], crank: new THREE.Group(), doors, plate: new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), new THREE.MeshLambertMaterial()), loosened: true });
    });
  }

  /** Miejsce części w świecie. */
  private spotAt(state: WorkshopState, car: number, slot: number): THREE.Vector3 {
    const bay = BAYS[state.players[car]!.bay]!;
    const s = spotsOf(state)[slot]!;
    return new THREE.Vector3(bay.x - bay.side * s.x, s.z, bay.y - bay.side * s.y);
  }

  /** Rzecz, na którą patrzy gracz: ta najbliżej środka ekranu wśród tych, których dosięgnie. */
  targetAt(state: WorkshopState, human: number, yaw: number, pitch: number): number {
    const p = state.players[human]!;
    const eye = new THREE.Vector3(p.x, EYE, p.y);
    const way = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    let best: number = TARGET.none;
    let least = 1;
    const at = new THREE.Vector3();
    const offer = (target: number, wide: number) => {
      if (!inReach(state, human, target)) return;
      at.sub(eye);
      const far = at.length();
      const along = at.dot(way);
      if (along <= 0 && far > 0.7) return;
      const off = Math.sqrt(Math.max(0, far * far - along * along));
      // Coś, z czym nic się nie zrobi, wygrywa tylko wtedy, gdy obok nie ma nic lepszego.
      const deed = deedAt(state, human, target);
      // Z pasującą częścią w rękach wystarczy patrzeć mniej więcej na swój pojazd.
      const score = off / (deed === 'fit' ? FIT_WIDE : wide) + (deed && deed !== 'throw' ? 0 : 0.6) + far * 0.02 - (deed === 'fit' ? 0.3 : 0);
      if (score < least) [best, least] = [target, score];
    };
    for (const part of state.parts) {
      if (part.lands > state.tick || dist(part.x, part.y, p.x, p.y) > RULES.reach) continue;
      at.set(part.x, part.z + 0.14, part.y);
      offer(partTarget(part.id), [0.42, 0.5, 0.62][PARTS[part.type]!.size]!);
    }
    state.cars.forEach((_, car) => {
      if (isGone(state, car) || dist(BAYS[state.players[car]!.bay]!.x, BAYS[state.players[car]!.bay]!.y, p.x, p.y) > 4.6) return;
      for (let slot = 0; slot < SLOTS; slot++) {
        at.copy(this.spotAt(state, car, slot));
        offer(slotTarget(car, slot), [0.34, 0.4, 0.55][PARTS[spotsOf(state)[slot]!.type]!.size]!);
      }
    });
    const bay = BAYS[p.bay]!;
    if (isWhole(state.cars[human]!)) {
      at.set(bay.x, CRANK.z + 0.1, bay.y - bay.side * CRANK.y);
      offer(TARGET.crank, 0.6);
    }
    // Sterta jest duża: wystarczy patrzeć mniej więcej na nią.
    if (best === TARGET.none) {
      const heap = heapBy(p.x);
      const near = Math.max(0.1, dist(p.x, p.y, heap.x, heap.y));
      const k = Math.max(0, 1 - 0.8 / near);
      at.set(p.x + (heap.x - p.x) * (1 - k * 0.6), 0.6, p.y + (heap.y - p.y) * (1 - k * 0.6));
      offer(TARGET.heap, 1.25);
    }
    return best;
  }

  onEvents(events: readonly GameEvent[], state: WorkshopState, human: number): void {
    for (const e of events) {
      const p = 'player' in e ? state.players[e.player]! : null;
      if (e.type === 'bonk') {
        const o = state.players[e.whom]!;
        // Po trafieniu prędkość ofiary jest nadana przez klucz lub lecącą część.
        this.figures[e.whom]!.figure.receiveHit(state.tick, o.vx, o.vy, e.with === 'wrench' ? 1 : 0.62);
        for (let i = 0; i < 14; i++) this.puff(o.x, 1.95, o.y, 2.6, [LOOK.gold, LOOK.white, '#ffe38a'][i % 3]!, 0.7, 0.07);
        if (e.whom === human) this.shake = 0.9;
      }
      if (e.type === 'puff') {
        const { job } = p!;
        if (job?.kind === 'burst') {
          const at = this.spotAt(state, job.car, job.slot);
          for (let i = 0; i < (e.how ? 3 : 9); i++) this.puff(at.x, at.y + 0.2, at.z, e.how ? 0.7 : 1.5, '#e9eef2', 0.5, 0.06, true);
        }
      }
      if (e.type === 'burst') {
        // Strzępy gumy, kłąb kurzu i błysk.
        for (let i = 0; i < 26; i++) this.puff(e.x, 0.5, e.y, 6, [LOOK.dark, '#3a3640', '#55505c'][i % 3]!, 1, 0.12);
        for (let i = 0; i < 16; i++) this.puff(e.x, 0.5, e.y, 3, ['#efe9dc', '#cfc7b6'][i % 2]!, 1, 0.34, true);
        for (let i = 0; i < 10; i++) this.puff(e.x, 0.6, e.y, 7, LOOK.gold, 0.35, 0.09);
        this.figures[e.player]!.figure.feel('joy', 2);
        this.figures[e.whom]!.figure.feel('anger', 2.5);
        const me = state.players[human]!;
        this.shake = Math.max(this.shake, 1.1 - dist(me.x, me.y, e.x, e.y) * 0.16);
      }
      if (e.type === 'swing') this.figures[e.player]!.figure.feel('anger', 0.7);
      // Zamach, podniesienie, rzut i włożenie części na miejsce widać w tym samym ticku, w którym się liczą.
      const deed = e.type === 'swing' ? 'swing' : e.type === 'pick' || e.type === 'stolen' || e.type === 'dug' ? 'lift' : e.type === 'throw' ? 'heave' : e.type === 'fit' ? 'shove' : null;
      if (deed && 'player' in e) this.figures[e.player]!.figure.act(deed, state.tick);
      if (e.type === 'loot' || e.type === 'leave') this.figures[e.player]!.figure.feel('joy', 2);
      if (e.type === 'stolen') this.figures[e.whom]!.figure.feel('anger', 2);
      if (e.type === 'swing' && e.player === human) this.swing = 1;
      if (e.type === 'dug') for (let i = 0; i < 16; i++) this.puff(p!.x * 0.7, 0.8, p!.y * 0.7, 2.6, [LOOK.rust, LOOK.iron, LOOK.dark][i % 3]!, 0.8, 0.09);
      if ((e.type === 'work' || e.type === 'slip') && p?.job?.kind === 'work') {
        const at = this.spotAt(state, e.player, p.job.slot);
        const bad = e.type === 'slip';
        for (let i = 0; i < (bad ? 12 : 5); i++) this.puff(at.x, at.y + 0.1, at.z, bad ? 2.4 : 1.3, bad && e.task === 'wires' ? '#bfe6ff' : [LOOK.gold, '#ffe9a8'][i % 2]!, 0.4, 0.035);
        if (bad && e.player === human) this.shake = 0.35;
      }
      if (e.type === 'tight') {
        const at = this.spotAt(state, e.player, e.slot);
        for (let i = 0; i < 12; i++) this.puff(at.x, at.y + 0.1, at.z, 1.7, [LOOK.green, LOOK.white][i % 2]!, 0.7, 0.05);
      }
      if (e.type === 'land') for (let i = 0; i < 6; i++) this.puff(e.x, 0.1, e.y, 1.2, LOOK.floor[1], 0.5, 0.08);
      if (e.type === 'leave') {
        const bay = BAYS[p!.bay]!;
        for (let i = 0; i < 60; i++) this.puff(bay.x + (Math.random() - 0.5) * 1.6, 0.5 + Math.random(), bay.y + bay.side * Math.random() * 2, 2.2, ['#6d6870', '#8c868e', '#4a464f'][i % 3]!, 1.9, 0.34, true);
      }
    }
  }

  private puff(x: number, y: number, z: number, speed: number, color: string, life: number, size: number, soft = false): void {
    if (this.bits.length >= MAX_BITS) return;
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.25 + Math.random() * 0.75);
    const total = life * (0.7 + Math.random() * 0.6);
    this.bits.push({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: soft ? Math.random() * 0.9 : Math.random() * speed, life: total, total, size: size * (0.5 + Math.random() * 0.8), color: new THREE.Color(color), soft });
  }

  private moveBits(dt: number): void {
    const dummy = new THREE.Object3D();
    let n = 0;
    for (const b of this.bits) {
      b.life -= dt;
      if (b.life <= 0) continue;
      const drag = Math.exp(-dt * (b.soft ? 2.4 : 1.2));
      b.vx *= drag;
      b.vz *= drag;
      if (!b.soft) b.vy -= dt * 7;
      b.x += b.vx * dt;
      b.y = Math.max(0.03, b.y + b.vy * dt);
      b.z += b.vz * dt;
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.life * 5, b.x * 5, 0);
      dummy.scale.setScalar(b.size * Math.min(1, (b.life / b.total) * (b.soft ? 1.4 : 3)) * (b.soft ? 1.6 - b.life / b.total : 1));
      dummy.updateMatrix();
      this.dust.setMatrixAt(n, dummy.matrix);
      this.dust.setColorAt(n, b.color);
      this.bits[n++] = b;
    }
    this.bits.length = this.dust.count = n;
    this.dust.instanceMatrix.needsUpdate = true;
    if (this.dust.instanceColor) this.dust.instanceColor.needsUpdate = true;
  }

  render(frame: Frame): void {
    const { state, human, alpha, time, dt } = frame;
    // Między rundami widać halę z góry, a nie czyjeś plecy.
    const playing = frame.playing && (state.phase === 'countdown' || state.phase === 'play');
    if (state.round !== this.round) this.lay(state, human);
    const now = state.tick - 1 + alpha;
    this.seats = state.players.map((p) => ({ x: p.x - (p.vx / TICKS_PER_SECOND) * (1 - alpha), y: p.y - (p.vy / TICKS_PER_SECOND) * (1 - alpha) }));
    this.placeCars(state, now, time, dt, playing);
    this.placeParts(state, alpha);
    this.mark(state, human, time, playing);
    this.aimCamera({ ...frame, playing }, now);
    // Kto pracuje, patrzy na swoją robotę, a reszta na najbliższego.
    const jobs = state.players.map(({ job }, i) => (job?.kind === 'work' || job?.kind === 'steal' || job?.kind === 'burst' ? this.spotAt(state, job.kind === 'work' ? i : job.car, job.slot) : null));
    this.glances.update(this.figures.map((view) => view.figure), dt, {
      range: 6, also: jobs.map((spot) => spot ?? { x: 0, y: 0, z: 0 }), focus: (i) => (jobs[i] ? state.players.length + i : -1),
      eye: playing ? { id: human, ...this.camera.position } : undefined,
    });
    state.players.forEach((p, i) => this.placeFigure(state, p, i, playing ? human : -1, now, time, dt));
    this.placeHands({ ...frame, playing }, now);
    this.moveBits(dt);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private placeCars(state: WorkshopState, now: number, time: number, dt: number, playing: boolean): void {
    state.cars.forEach((car, i) => {
      const view = this.cars[i]!;
      const working = state.players[i]!.job;
      car.slots.forEach((slot, k) => {
        const model = view.slots[k]!;
        const away = car.goneAt >= 0 && slot.tight < 1;
        model.visible = slot.on && !(away && now > car.goneAt + 95);
        const s = spotsOf(state)[k]!;
        const ghosts = view.ghosts[k];
        if (ghosts) {
          const mine = state.players[i]!.held === s.type;
          ghosts.visible = playing && !slot.on && car.goneAt < 0;
          ghosts.scale.setScalar(mine ? 1.06 + 0.06 * Math.sin(time / 130) : 1);
          if (ghosts.userData.mine !== mine) {
            ghosts.userData.mine = mine;
            ghosts.traverse((o) => o instanceof THREE.Mesh && Object.assign(o, { material: mine ? this.wanted : this.ghostly, renderOrder: mine ? 6 : 4 }));
          }
        }
        // Luźna część drży, wykręcana mocniej, a niedokręcona po odjeździe spada.
        const pried = state.players.some((o) => o.job?.kind === 'steal' && o.job.car === i && o.job.slot === k);
        const worked = working?.kind === 'work' && working.slot === k;
        const loose = slot.on && slot.tight < 1 ? (pried ? 1 : worked ? 0.35 : 0.14) * (1 - slot.tight * 0.7) : 0;
        model.position.set(s.x + Math.sin(time / 37 + k) * 0.012 * loose, s.z + (1 - slot.tight) * (slot.on ? 0.035 : 0) + Math.abs(Math.sin(time / 53 + k * 2)) * 0.02 * loose, s.y);
        model.rotation.z = Math.sin(time / 61 + k * 1.7) * 0.09 * loose + (slot.tight < 1 ? (k % 2 ? 0.07 : -0.07) * (1 - slot.tight) : 0);
        if (away && now > car.goneAt + 20) {
          const t = Math.min(1, (now - car.goneAt - 20) / 26);
          model.position.y = s.z * (1 - t * t) + 0.12;
          model.position.x = s.x * (1 + t * 0.7);
          model.rotation.x = t * 1.4;
        } else model.rotation.x = 0;
        // Koło bez powietrza siada, a przepompowane puchnie i drży, zanim pęknie.
        if (PARTS[s.type]!.task !== 'pump') return;
        const over = Math.max(0, slot.over);
        const quiver = this.calm ? 0 : over * over * 0.05 * Math.sin(time / 21);
        model.scale.set(1 + over * 0.75 + quiver, (0.8 + 0.2 * slot.tight) * (1 + over * 0.42 - quiver), 1 + over * 0.42 + quiver);
        model.position.y += over * 0.08 - (1 - slot.tight) * 0.07;
      });
      view.crank.visible = car.slots.every((slot) => slot.on) && car.goneAt < 0;
      view.crank.rotation.z = -car.crank * 16;
      const shaking = working?.kind === 'crank' ? 1 : car.goneAt >= 0 ? 1.4 : 0;
      view.body.position.y = shaking ? Math.abs(Math.sin(time / 24)) * 0.03 * shaking : 0;
      view.body.rotation.z = shaking ? Math.sin(time / 31) * 0.012 * shaking : 0;
      // Najpierw otwiera się brama, a potem pojazd wyjeżdża tyłem na plac.
      const gone = car.goneAt < 0 ? 0 : (now - car.goneAt) / TICKS_PER_SECOND;
      const open = ease(Math.min(1, gone / 0.5));
      const t = Math.max(0, gone - 0.35) / DRIVE;
      view.body.position.z = -Math.min(1, t * t) * 11;
      view.root.visible = t < 1;
      const { side } = BAYS[state.players[i]!.bay]!;
      view.doors.forEach((door, k) => (door.rotation.y = (k ? Math.PI : 0) + open * 1.9 * (k ? -1 : 1) * side));
      if (gone > 0.2 && gone < DRIVE && Math.random() < dt * 40) {
        const bay = BAYS[state.players[i]!.bay]!;
        this.puff(bay.x + (Math.random() - 0.5), 0.4, bay.y + bay.side * Math.min(1, t * t) * 11, 0.9, ['#6d6870', '#8c868e'][Math.random() < 0.5 ? 0 : 1]!, 1.2, 0.26, true);
      }
    });
    // Przy robocie cienie innych brakujących części nie mogą zasłaniać tej jednej.
    this.ghostly.opacity = (0.3 + 0.16 * Math.sin(time / 260)) * (1 - this.lean * 0.7) * (this.beacon.visible ? 0.45 : 1);
    this.wanted.opacity = 0.62 + 0.2 * Math.sin(time / 130);
  }

  private placeParts(state: WorkshopState, alpha: number): void {
    const seen = new Set<number>();
    for (const part of state.parts) {
      seen.add(part.id);
      let model = this.lies.get(part.id);
      if (!model) {
        model = lying(part.type);
        model.rotation.y = part.id * 2.4;
        this.lies.set(part.id, model);
        this.scene.add(model);
      }
      const back = (1 - alpha) / TICKS_PER_SECOND;
      const flying = part.lands > state.tick && (part.vx || part.vy);
      model.position.set(part.x - part.vx * back, flying ? Math.max(0.1, 1.2 - ((this.age(part, state) / 20) ** 2) * 0.5) : part.z, part.y - part.vy * back);
      model.rotation.x = flying ? this.age(part, state) * 0.2 : 0;
    }
    for (const [id, model] of this.lies) {
      if (seen.has(id)) continue;
      this.scene.remove(model);
      this.lies.delete(id);
    }
  }
  private age(part: Part, state: WorkshopState): number {
    const all = (RULES.throw.range[PARTS[part.type]!.size]! / RULES.throw.speed) * TICKS_PER_SECOND;
    return Math.max(0, all - (part.lands - state.tick));
  }

  /** Strzałki nad tym, co się teraz przyda: złote nad leżącymi częściami, czerwone nad luźnymi u sąsiada, którego już dobrze widać. */
  private mark(state: WorkshopState, human: number, time: number, playing: boolean): void {
    let n = 0;
    this.beacon.visible = false;
    const p = state.players[human]!;
    const add = (x: number, y: number, z: number, color: string, big: number) => {
      const mesh = this.markers[n++];
      if (!mesh) return;
      mesh.visible = true;
      (mesh.material as THREE.MeshBasicMaterial).color.set(color);
      mesh.position.set(x, y + Math.sin(time / 230 + x) * 0.05, z);
      mesh.rotation.y = time / 500;
      mesh.scale.setScalar(big * Math.min(1, dist(x, z, p.x, p.y) / 1.7));
    };
    if (playing && state.phase === 'play' && !isGone(state, human) && p.job?.kind !== 'work' && p.job?.kind !== 'burst') {
      if (p.held < 0) {
        for (const part of state.parts) if (part.lands <= state.tick && emptyFor(state, human, part.type) >= 0) add(part.x, part.z + 0.62, part.y, LOOK.gold, 1);
        state.cars.forEach((car, i) => {
          if (i === human || isGone(state, i)) return;
          car.slots.forEach((slot, k) => {
            if (!slot.on || slot.tight >= 1 || emptyFor(state, human, spotsOf(state)[k]!.type) < 0) return;
            const at = this.spotAt(state, i, k);
            if (dist(at.x, at.z, p.x, p.y) < 5.5) add(at.x, at.y + 0.5, at.z, '#ff5a48', 0.8);
          });
        });
        if (isWhole(state.cars[human]!)) {
          const bay = BAYS[p.bay]!;
          add(bay.x, 1.15, bay.y - bay.side * (CRANK.y + 0.2), LOOK.green, 1.1);
        }
      } else {
        const slot = emptyFor(state, human, p.held);
        if (slot >= 0) {
          // Duża zielona strzałka, którą widać z drugiego końca hali i przez pojazd.
          const at = this.spotAt(state, human, slot);
          this.beacon.visible = true;
          this.beacon.position.set(at.x, at.y + 0.55 + Math.abs(Math.sin(time / 260)) * 0.22, at.z);
          this.beacon.rotation.y = time / 600;
          this.beacon.scale.setScalar(0.75 + Math.min(1.5, dist(at.x, at.z, p.x, p.y) * 0.13));
        }
      }
    }
    for (let i = n; i < this.markers.length; i++) this.markers[i]!.visible = false;
  }

  /** Oczy gracza. Przy dokręcaniu nachylają się nad częścią, a w menu kamera krąży pod dachem. */
  private aimCamera({ state, human, time, dt, playing, yaw, pitch }: Frame, now: number): void {
    const { camera } = this;
    const { width, height } = this.size;
    camera.fov = playing ? (width / height < 1.3 ? 76 : 66) : 58;
    camera.updateProjectionMatrix();
    if (!playing) {
      const a = this.calm ? 0.6 : time / 15000 + 0.6;
      camera.position.set(Math.sin(a) * 10.4, 3.9, Math.cos(a) * 4.4);
      camera.lookAt(Math.sin(a + 2.6) * 2.4, 0.9, Math.cos(a + 2.6) * 3);
      return;
    }
    const p = state.players[human]!;
    const { x, y } = this.seats[human]!;
    // Słońce świeci w tej hali, w której się stoi.
    this.sun.position.x = shiftAt(x) + 5;
    this.sun.target.position.x = shiftAt(x);
    const speed = Math.hypot(p.vx, p.vy);
    this.walked += speed * dt;
    const bob = this.calm ? 0 : Math.min(1, speed / 3);
    const eye = new THREE.Vector3(x, EYE + Math.abs(Math.sin(this.walked * 3.3)) * 0.035 * bob, y);
    const look = new THREE.Vector3(eye.x + Math.sin(yaw) * Math.cos(pitch), eye.y + Math.sin(pitch), eye.z + Math.cos(yaw) * Math.cos(pitch));
    camera.position.copy(eye);
    camera.lookAt(look);
    const free = camera.quaternion.clone();
    const job = p.job;
    const near = job?.kind === 'work' ? this.spotAt(state, human, job.slot) : job?.kind === 'burst' ? this.spotAt(state, job.car, job.slot) : null;
    this.lean += ((near ? 1 : 0) - this.lean) * (1 - Math.exp(-dt * 9));
    if (near) this.nearest = near;
    if (this.lean > 0.01 && this.nearest) {
      const at = this.nearest;
      const from = eye.clone().sub(at);
      const long = Math.max(0.01, Math.hypot(from.x, from.z));
      const close = new THREE.Vector3(at.x + (from.x / long) * 1.08, Math.max(at.y + 0.42, 1.02), at.z + (from.z / long) * 1.08);
      camera.position.lerpVectors(eye, close, ease(this.lean));
      camera.lookAt(at.x, at.y - 0.1, at.z);
      camera.quaternion.copy(free.slerp(camera.quaternion, ease(this.lean)));
    }
    if (isStunned(state, p) && !this.calm) camera.rotateZ(Math.sin(now / 7) * 0.13 * Math.min(1, (p.stunUntil - now) / 40));
    this.shake = Math.max(0, this.shake - dt * 2.4);
    if (this.shake && !this.calm) camera.rotateX(Math.sin(time / 19) * 0.05 * this.shake).rotateZ(Math.sin(time / 27) * 0.06 * this.shake);
  }
  private nearest: THREE.Vector3 | null = null;

  private placeFigure(state: WorkshopState, p: Player, player: number, me: number, now: number, time: number, dt: number): void {
    const view = this.figures[player]!;
    const { figure, wrench } = view;
    const { root } = figure;
    let { x, y } = this.seats[player]!;
    root.visible = player !== me;
    if (player === me) return;
    // Kto stoi nos w nos z graczem, tego widać krok dalej. Inaczej brzuch zasłoniłby cały ekran.
    if (me >= 0) {
      const eye = this.seats[me]!;
      const d = Math.max(0.05, dist(x, y, eye.x, eye.y));
      if (d < CLOSE) [x, y] = [eye.x + ((x - eye.x) / d) * CLOSE, eye.y + ((y - eye.y) / d) * CLOSE];
    }
    if (view.held !== p.held) {
      view.held = p.held;
      figure.load.clear();
      view.carry = null;
      if (p.held >= 0) {
        const model = loose(p.held);
        model.scale.setScalar(PARTS[p.held]!.size === 2 ? 0.95 : 1.25);
        if (PARTS[p.held]!.key === 'barrel' || PARTS[p.held]!.key === 'exhaust') model.rotation.y = Math.PI / 2;
        // Dłonie trzymają część za boki, a część opiera się o brzuch.
        const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
        const { general } = figure;
        view.carry = { y: 1.05, z: Math.min(0.86, bodyRadius(general, 1.05) * general.girth + size.z / 2 + 0.02), half: Math.min(0.36, size.x / 2) };
        figure.load.add(model);
      }
    }
    const speed = Math.hypot(p.vx, p.vy);
    root.rotation.order = 'YXZ';
    let turn = Math.atan2(p.dirX, p.dirY);
    const { job } = p;
    if (job?.kind === 'work' || job?.kind === 'steal' || job?.kind === 'burst') {
      const at = this.spotAt(state, job.kind === 'work' ? player : job.car, job.slot);
      turn = Math.atan2(at.x - x, at.z - y);
    }
    root.rotation.y += wrap(turn - root.rotation.y) * (1 - Math.exp(-dt * 12));
    root.position.set(x, 0, y);
    // Przy robocie generał się pochyla i macha kluczem.
    view.bob += ((job ? 1 : 0) - view.bob) * (1 - Math.exp(-dt * 8));
    root.rotation.x = view.bob * (0.2 + Math.sin(time / 90) * 0.05);
    wrench.visible = p.held < 0;
    // Prawa kręci kluczem, a lewa przytrzymuje.
    const turnOf = this.calm ? 0 : Math.sin(time / 70);
    const pumping = pumped(state, p);
    wrench.visible &&= !pumping;
    const down = pumping ? 0.5 + 0.55 * plungerAt(pumping, now).up : 0;
    const hands: Hands | undefined = pumping ? [{ x: -0.13, y: 0.45 + down * 0.6, z: 0.72, pitch: 0.5 }, { x: 0.13, y: 0.45 + down * 0.6, z: 0.72, pitch: 0.5 }] : job && p.held < 0 ? [{ x: -0.16, y: 1.16 + turnOf * 0.07, z: 0.8, pitch: 1 + turnOf * 0.5 }, { x: 0.28, y: 1.02, z: 0.78 }] : undefined;
    const [sin, cos] = [Math.sin(root.rotation.y), Math.cos(root.rotation.y)];
    figure.pose({ loaded: false, calm: this.calm, act: figure.actAt(now), carry: view.carry, hands, hit: figure.hitAt(now), stunLeft: Math.max(0, p.stunUntil - now),
      speed, sideSpeed: p.vx * -cos + p.vy * sin, forward: p.vx * sin + p.vy * cos, slope: 0, charging: false, stunned: isStunned(state, p), stack: [], time, dt });
  }

  /** Własne ręce: klucz w prawej albo część w obu. Przy robocie sięgają do środka ekranu. */
  private placeHands({ state, human, time, dt, playing, pull, socket }: Frame, now: number): void {
    const p = state.players[human]!;
    this.hands.visible = playing;
    if (!playing) return;
    if (this.holding !== p.held) {
      this.holding = p.held;
      this.bring = 0;
      this.pocket.clear();
      if (p.held >= 0) {
        const model = loose(p.held);
        const { size, key } = PARTS[p.held]!;
        model.scale.setScalar([0.95, 0.72, 0.5][size]!);
        if (key === 'barrel' || key === 'exhaust') model.rotation.set(0.1, Math.PI / 2 - 0.25, 0);
        else if (key === 'wheel' || key === 'track') model.rotation.y = Math.PI / 2 - 0.35;
        else if (key === 'steering') model.rotation.x = 0.4;
        else if (key === 'belt') model.rotation.x = 0.7;
        else model.rotation.y = -0.3;
        this.pocket.add(model);
      }
    }
    const step = 1 - Math.exp(-dt * 11);
    this.bring += (1 - this.bring) * step;
    this.swing = Math.max(0, this.swing - dt * 3.2);
    const { job } = p;
    const sway = Math.sin(this.walked * 3.3) * 0.012;
    const dip = Math.abs(Math.cos(this.walked * 3.3)) * 0.014;
    const [left, right] = this.arms as [THREE.Group, THREE.Group];
    const goal = { x: 0.37, y: -0.34, z: -0.62, rx: 0.1, ry: 0, rz: -0.06, lx: -0.42, ly: -0.6, lz: -0.5, lrz: 0 };
    this.tool.visible = p.held < 0;
    const pumping = pumped(state, p);
    this.pump.root.visible = !!pumping;
    if (p.held >= 0) {
      const wide = [0.09, 0.17, 0.27][PARTS[p.held]!.size]!;
      Object.assign(goal, { x: wide, y: -0.31, z: -0.62, rx: 0, rz: 0.3, lx: -wide, ly: -0.31, lz: -0.62, lrz: -0.3 });
      this.pocket.position.set(sway, -0.23 - (1 - this.bring) * 0.4 - dip, -0.72);
    } else if (pumping) {
      const { up } = plungerAt(pumping, now);
      const y = -0.36 + up * 0.2;
      Object.assign(goal, { x: 0.1, y, z: -0.64, rx: 0.1, rz: 0.25, lx: -0.1, ly: y, lz: -0.64, lrz: -0.25 });
      this.pump.handle.position.y = y + 0.42;
      this.tool.visible = false;
    } else if (job?.kind === 'work') {
      const slot = state.cars[human]!.slots[job.slot]!;
      const { task } = PARTS[spotsOf(state)[job.slot]!.type]!;
      if (task === 'turn') {
        // Kręci się tyle, ile naprawdę przybyło.
        this.spun += Math.max(0, slot.tight - this.lastTight) * 32;
        Object.assign(goal, { x: 0.05 + Math.cos(this.spun) * 0.07, y: -0.16 + Math.sin(this.spun) * 0.07, z: -0.6, rx: -0.5, rz: Math.sin(this.spun) * 0.5 });
      } else if (task === 'hit') {
        const m = now < job.wait ? 1 : hammerAt(now, job.at, slot.tight);
        const down = Math.max(0, 1 - (now - job.at) / 9);
        Object.assign(goal, { x: 0.12, y: -0.06 - down * 0.16, z: -0.6 - down * 0.06, rx: -0.2 - down * 0.9, rz: 0.15 + m * 0.08 });
      } else if (task === 'wires') Object.assign(goal, { x: -0.12 + socket * 0.08, y: -0.2, z: -0.58, rx: -0.4, lx: -0.2, ly: -0.27, lz: -0.55 });
      else Object.assign(goal, { x: 0.07, y: -0.1 - pull * 0.13, z: -0.6 + pull * 0.08, rx: -0.3, lx: -0.09, ly: -0.1 - pull * 0.13, lz: -0.6 + pull * 0.08 });
      this.tool.visible = task === 'turn' || task === 'hit';
      this.lastTight = slot.tight;
    } else if (job) {
      const beat = Math.sin(time / (job.kind === 'dig' ? 95 : 70));
      if (job.kind === 'dig') Object.assign(goal, { x: 0.16, y: -0.24 + beat * 0.06, rx: -0.5, lx: -0.16, ly: -0.24 - beat * 0.06, lz: -0.6 });
      else Object.assign(goal, { x: 0.06 + Math.cos(time / 80) * 0.05, y: -0.17 + Math.sin(time / 80) * 0.05, z: -0.6, rx: -0.6, rz: beat * 0.4 });
      if (job.kind === 'dig') this.tool.visible = false;
    }
    if (job?.kind !== 'work') this.lastTight = 0;
    if (this.swing > 0) {
      const t = Math.sin(this.swing * Math.PI);
      Object.assign(goal, { x: 0.3 - t * 0.26, y: -0.2 + t * 0.14, z: -0.55 - t * 0.12, rx: 0.4 - t * 1.6, rz: -0.1 + t * 0.7 });
    }
    const fast = this.swing > 0 ? 1 - Math.exp(-dt * 34) : 1 - Math.exp(-dt * 16);
    right.position.x += (goal.x + sway - right.position.x) * fast;
    right.position.y += (goal.y - dip - right.position.y) * fast;
    right.position.z += (goal.z - right.position.z) * fast;
    right.rotation.x += (goal.rx - right.rotation.x) * fast;
    right.rotation.z += (goal.rz - right.rotation.z) * fast;
    left.position.x += (goal.lx + sway - left.position.x) * fast;
    left.position.y += (goal.ly - dip - left.position.y) * fast;
    left.position.z += (goal.lz - left.position.z) * fast;
    left.rotation.z += (goal.lrz - left.rotation.z) * fast;
  }

  /** Miejsce nad czyjąś głową na ekranie. */
  overHead(player: number): Spot & { behind: boolean; far: number } {
    const at = this.seats[player]!;
    const p = new THREE.Vector3(at.x, 2.3, at.y).project(this.camera);
    const { x, z } = this.camera.position;
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height, behind: p.z > 1, far: Math.hypot(at.x - x, at.y - z) };
  }
  /** O ile w bok od środka ekranu jest własny pojazd, w radianach. Dodatnie to w prawo. */
  homeward(state: WorkshopState, human: number, yaw: number): number {
    const bay = BAYS[state.players[human]!.bay]!;
    const p = this.seats[human]!;
    return wrap(yaw - Math.atan2(bay.x - p.x, bay.y - p.y));
  }
  /** Gdzie jest miejsce na część, która jest w rękach: o ile w bok i jak daleko. Null, gdy nigdzie nie pasuje. */
  way(state: WorkshopState, human: number, yaw: number): { slot: number; turn: number; far: number } | null {
    const slot = state.players[human]!.held < 0 || isGone(state, human) ? -1 : emptyFor(state, human, state.players[human]!.held);
    if (slot < 0) return null;
    const at = this.spotAt(state, human, slot);
    const p = this.seats[human]!;
    return { slot, turn: wrap(yaw - Math.atan2(at.x - p.x, at.z - p.y)), far: dist(at.x, at.z, p.x, p.y) };
  }
}

/** Robota gracza, jeśli właśnie pompuje koło: swoje albo cudze. */
function pumped(state: WorkshopState, { job }: Player) {
  if (job?.kind === 'burst') return job;
  return job?.kind === 'work' && PARTS[spotsOf(state)[job.slot]!.type]!.task === 'pump' ? job : null;
}

/** Ręczna pompka: cylinder stoi w miejscu, a drążek chodzi razem z dłońmi. */
function pumpModel(): { root: THREE.Group; handle: THREE.Group } {
  const handle = group(put(tube(0.012, 0.012, 0.4, LOOK.iron, 'shiny', 8), 0, -0.2, 0), put(tube(0.02, 0.02, 0.3, LOOK.red, 'matte', 10), 0, 0, 0, 0, 0, Math.PI / 2));
  const root = group(put(tube(0.05, 0.055, 0.36, LOOK.red, 'shiny', 14), 0, -0.24, 0), put(tube(0.058, 0.058, 0.03, LOOK.iron, 'shiny', 14), 0, -0.06, 0), handle);
  root.position.set(0, -0.42, -0.62);
  root.visible = false;
  return { root, handle };
}

/** Rolka szarej taśmy przy pasie. */
const tapeModel = (girth: number): THREE.Group => bake(put(group(put(new THREE.Group().add(tube(0.15, 0.15, 0.1, '#a9adb4', 'shiny', 16), tube(0.075, 0.075, 0.105, LOOK.dark, 'matte', 12)), 0, 0, 0, 0, 0, Math.PI / 2)), 0.56 * girth, 0.8, 0.1));
