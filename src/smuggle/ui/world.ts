import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Art } from '../../ui/figure.ts';
import { HEAD_TOP, HIP } from '../../ui/model.ts';
import { Quality } from '../../ui/quality.ts';
import { BELT, LOOK, ROW, TUNNEL } from '../data/look.ts';
import { BOOZE, RULES, TRAP } from '../data/rules.ts';
import { isOut, openersOf, opensAt, rattles } from '../sim/smuggle.ts';
import type { SmuggleState } from '../sim/types.ts';
import { beltModel, caseModel, dogModel, hallModel, type Case } from './models.ts';

export type Frame = {
  state: SmuggleState;
  /** Jaka część następnego ticku już minęła. */
  alpha: number;
  time: number;
  dt: number;
  /** Jaka część ekranu jest z lewej zasłonięta panelem. */
  left: number;
};
export type Spot = { x: number; y: number };

const FOV = 28;
const BAR = 60;

type Clerk = {
  root: THREE.Group;
  waist: THREE.Group;
  hat: THREE.Object3D;
  luggage: Case;
  dog: ReturnType<typeof dogModel>;
  /** Od 0 w tunelu do 1 na swoim miejscu przed właścicielem. */
  at: number;
  /** Od 0 przy drzwiach do 1 przy walizce. */
  run: number;
  nose: number;
  open: number;
  lean: number;
  sink: number;
};

const soft = (dt: number, speed: number): number => 1 - Math.exp(-dt * speed);
const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Sprężyna, która wyskakuje i jeszcze chwilę drga. */
const spring = (t: number): number => (t <= 0 ? 0 : 1 - Math.exp(-t * 7) * Math.cos(t * 19));

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 90);
  private readonly key = new THREE.DirectionalLight('#fff1d6', 2.7);
  private readonly rim = new THREE.DirectionalLight('#a9d4ff', 1.1);
  private readonly belts = new Map<number, ReturnType<typeof beltModel>>();
  private belt: ReturnType<typeof beltModel> | null = null;
  private clerks: Clerk[] = [];
  private size = { width: 1, height: 1 };
  private left = 0;
  private roll = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(LOOK.wall);
    this.key.position.set(-5, 10, 11);
    this.key.target.position.set(0, 1, 0);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.normalBias = 0.03;
    this.key.shadow.bias = -0.0006;
    Object.assign(this.key.shadow.camera, { left: -11, right: 11, top: 7, bottom: -6, near: 1, far: 34 });
    this.rim.position.set(8, 5, 5);
    this.quality = new Quality(this.renderer, [this.key]);
    this.scene.add(this.camera, this.key, this.key.target, this.rim, new THREE.HemisphereLight('#fffaf0', '#6f7d74', 1.4), hallModel());
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  reset(cast: readonly number[]): void {
    this.art.refresh();
    for (const { root, luggage, dog } of this.clerks) this.scene.remove(root, luggage.root, dog.root);
    if (this.belt) this.scene.remove(this.belt.root, this.belt.slats);
    this.belt = this.belts.get(cast.length) ?? beltModel(((cast.length - 1) / 2) * ROW.gap);
    this.belts.set(cast.length, this.belt);
    this.belt.root.position.z = this.belt.slats.position.z = BELT.at;
    this.scene.add(this.belt.root, this.belt.slats);
    this.clerks = cast.map((general, i) => {
      const clerk = this.stand(general, i);
      clerk.root.position.x = this.spot(i, cast.length);
      this.scene.add(clerk.root, clerk.luggage.root, clerk.dog.root);
      return clerk;
    });
  }

  private spot(i: number, all = this.clerks.length): number {
    return (i - (all - 1) / 2) * ROW.gap;
  }

  private stand(general: number, i: number): Clerk {
    const source = this.art.generals[general]!;
    const who = GENERALS[general]!;
    const waist = new THREE.Group();
    waist.position.y = HIP;
    const upper = new THREE.Group();
    upper.position.y = -HIP;
    for (const child of source.upper.children) if (child !== source.armed && child !== source.empty) upper.add(child.clone());
    const hat = source.hat.clone();
    hat.position.set(0, HEAD_TOP, 0);
    upper.add(hat);
    waist.add(upper);
    const root = new THREE.Group();
    root.add(...source.legs.map((leg) => leg.clone()), waist);
    const dog = dogModel(who.uniform);
    dog.root.visible = false;
    return { root, waist, hat, luggage: caseModel(who.uniform, i), dog, at: 0, run: 0, nose: -1, open: 0, lean: 0, sink: 0 };
  }

  private toScreen(point: THREE.Vector3): Spot {
    point.project(this.camera);
    return { x: ((point.x + 1) / 2) * this.size.width, y: ((1 - point.y) / 2) * this.size.height };
  }

  /** Miejsce na przodzie taśmy, w którym wisi tabliczka gracza. */
  plate(player: number): Spot {
    return this.toScreen(new THREE.Vector3(this.spot(player), BELT.top - 0.14, BELT.at + BELT.wide / 2 + 0.12));
  }

  /** Ile pikseli ma na ekranie odstęp między generałami. */
  get gap(): number {
    return Math.abs(this.toScreen(new THREE.Vector3(ROW.gap, BELT.top, BELT.at)).x - this.toScreen(new THREE.Vector3(0, BELT.top, BELT.at)).x);
  }

  render({ state, alpha, time, dt, left }: Frame): void {
    this.look(left, dt);
    const moving = state.phase === 'control' && state.tick - state.phaseAt < RULES.beltTicks;
    this.roll = (this.roll + (moving ? dt * 4.2 : 0)) % 0.39;
    this.belt!.slats.position.x = this.roll;
    this.clerks.forEach((clerk, id) => {
      this.luggage(clerk, state, id, alpha, time);
      this.act(clerk, state, id, alpha, time, dt);
      this.fetch(clerk, state, id, time, dt);
    });
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private luggage(clerk: Clerk, state: SmuggleState, id: number, alpha: number, time: number): void {
    const { root, lid, items, glove } = clerk.luggage;
    const p = state.players[id]!;
    const since = state.tick + alpha - state.phaseAt;
    const shown = state.phase === 'control' || state.phase === 'reveal' || state.phase === 'over';
    root.visible = shown;
    if (!shown) {
      clerk.at = clerk.open = 0;
      return;
    }
    const target = state.phase === 'control' ? ease(since / RULES.beltTicks) : 1;
    clerk.at = target;
    // Wszystkie jadą w jednym rzędzie, więc odstępy między nimi się nie zmieniają.
    const from = -this.spot(this.clerks.length - 1) * 2 - TUNNEL - 1.4;
    const x = this.spot(id) + from * (1 - target);
    const loud = state.phase === 'control' && rattles(state, id);
    // Kto brzęczy, ten podskakuje: mocno w czasie jazdy, a potem co chwilę.
    const beat = Math.max(0, Math.sin(time / 260 + id * 1.9)) ** 6;
    const shake = loud && !this.calm ? (target < 1 ? 1 : beat * 0.75) : 0;
    root.position.set(x, BELT.top + Math.abs(Math.sin(time / 34 + id)) * 0.035 * shake, BELT.at);
    root.rotation.set(0, Math.sin(time / 27 + id * 2) * 0.035 * shake, Math.sin(time / 31 + id) * 0.03 * shake);
    root.visible = x > -this.spot(this.clerks.length - 1) - TUNNEL + 0.9;

    const after = state.phase === 'over' ? 9 : state.phase === 'reveal' ? (state.tick + alpha - opensAt(state, id)) / 60 : -1;
    const item = Math.max(0, p.item);
    items.forEach((thing, i) => (thing.visible = after > 0 && i === item));
    clerk.open = after > 0 ? spring(after * 0.8) : 0;
    lid.rotation.x = -1.95 * clerk.open;
    if (after <= 0) return;
    const thing = items[item]!;
    const pop = this.calm ? 1 : spring(after);
    if (item === TRAP) {
      // Bez chętnych rękawica tylko smętnie wystaje.
      glove.scale.set(1, openersOf(state, id).length ? 0.2 + pop * 1.25 : 0.2 + pop * 0.45, 1);
      glove.rotation.z = this.calm ? 0 : Math.sin(after * 13) * 0.25 * Math.exp(-after * 1.8);
    } else {
      thing.position.y = 0.08 + pop * (item === BOOZE ? 0.12 : 0.04);
      thing.scale.setScalar(0.4 + 0.75 * pop);
    }
  }

  private act(clerk: Clerk, state: SmuggleState, id: number, alpha: number, time: number, dt: number): void {
    const p = state.players[id]!;
    const now = state.tick + alpha;
    let [joy, squash, lean] = [0, 0, 0];
    if (state.phase === 'reveal') {
      // Cieszy się ten, komu przybywa, a kto otworzył podpuchę, dostaje po czapce.
      for (const owner of new Set([id, p.open < state.players.length ? p.open : id])) {
        const t = (now - opensAt(state, owner)) / 60;
        if (t < 0 || t > 1.5) continue;
        const { item } = state.players[owner]!;
        const by = openersOf(state, owner).length;
        const mine = owner === id;
        const won = mine ? (item === BOOZE ? !by : item === TRAP && by > 0) : item === BOOZE;
        const hurt = mine ? item === BOOZE && by > 0 : item === TRAP;
        if (won) joy = Math.abs(Math.sin(t * 9)) * (1 - t / 1.5) * 0.24;
        if (hurt && !mine) squash = Math.max(0, 1 - t * 1.4);
        if (hurt) lean = 0.22;
      }
    } else if (state.phase === 'pack' && p.item < 0) lean = 0.16;
    else if (state.phase === 'control' && p.open < 0) lean = 0.08;
    if (isOut(state, p) && state.phase !== 'countdown') lean = 0.42;
    clerk.lean += (lean - clerk.lean) * soft(dt, 7);
    const sway = this.calm ? 0 : Math.sin(time / 700 + id * 1.7);
    const busy = state.phase === 'pack' && p.item < 0 && !this.calm ? Math.sin(time / 90 + id) * 0.05 : 0;
    clerk.waist.position.y = HIP + (this.calm ? 0 : joy) - squash * 0.14;
    clerk.waist.rotation.set(clerk.lean + squash * 0.2, sway * 0.03 + busy, sway * 0.02);
    clerk.hat.position.y = HEAD_TOP - squash * 0.12;
    clerk.hat.rotation.z = squash * 0.35 * (id % 2 ? 1 : -1);
  }

  /** Pies wybiega zza kadru, wskakuje na walizkę i siedzi na niej, dopóki jej nie otworzą. */
  private fetch(clerk: Clerk, state: SmuggleState, id: number, time: number, dt: number): void {
    const { root, legs, tail, head } = clerk.dog;
    const { sniff } = state.players[id]!;
    if (sniff >= 0) clerk.nose = sniff;
    const goal = sniff >= 0 && state.phase === 'control' ? 1 : 0;
    const before = clerk.run;
    const pace = dt / (this.calm ? 0.01 : 0.85);
    clerk.run = goal ? Math.min(1, clerk.run + pace) : Math.max(0, clerk.run - pace);
    root.visible = clerk.run > 0;
    if (!root.visible) return;
    const to = this.spot(clerk.nose);
    const side = to < 0 ? -1 : 1;
    // Gdy do jednej walizki przybiegnie kilka psów, siadają obok siebie.
    const pack = state.players.slice(0, id).filter((p) => p.sniff === clerk.nose && p.sniff >= 0).length;
    const from = side * (this.spot(this.clerks.length - 1) + 5);
    const t = ease(clerk.run);
    const running = clerk.run !== before;
    const floor = BELT.at + BELT.wide / 2 + 0.5;
    const top = BELT.top + 0.37;
    // Ostatni kawałek drogi to skok z podłogi na wieko.
    const jump = ease((clerk.run - 0.78) / 0.22);
    root.scale.setScalar(0.7);
    root.position.set(from + (to + side * (0.3 - pack * 0.42) - from) * Math.min(1, t * 1.06), top * jump + Math.sin(jump * Math.PI) * 0.4 + (running && !jump ? Math.abs(Math.sin(time / 55)) * 0.07 : 0), floor + (BELT.at - floor) * jump);
    root.rotation.y = running ? (goal ? -side : side) * 1.5 : -side * 0.6;
    legs.forEach((leg, i) => (leg.rotation.x = running ? Math.sin(time / 50 + (i % 3 ? 0 : Math.PI)) * 0.8 : 0));
    tail.rotation.z = this.calm ? 0 : Math.sin(time / 70) * 0.7;
    head.rotation.x = running ? 0 : 0.5 + (this.calm ? 0 : Math.sin(time / 90) * 0.12);
  }

  private look(left: number, dt: number): void {
    const { width, height } = this.size;
    const h = height - BAR;
    this.left += (left - this.left) * (this.calm ? 1 : soft(dt, 6));
    const free = Math.max(0.25, 1 - this.left) * width;
    const slope = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const half = this.spot(this.clerks.length - 1) + 0.8;
    // Cały rząd w szerokość, a w wysokość tyle, żeby pod taśmą zmieściły się karty, a nad czapkami rozkaz dnia.
    const distance = Math.max(half / (slope * (free / h)), 6.6 / 2 / slope);
    const tall = 2 * slope * distance;
    const middle = BELT.top + tall * 0.06;
    this.camera.aspect = free / h;
    this.camera.position.set(0, middle + 1.5, distance + BELT.at + 0.5);
    this.camera.lookAt(0, middle, BELT.at);
    this.camera.setViewOffset(free, h, -this.left * width, -BAR, width, height);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
}

