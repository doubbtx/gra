import * as THREE from 'three';
import { bendOf } from '../../ui/row.ts';
import { GENERALS } from '../../data/generals.ts';
import { Art } from '../../ui/figure.ts';
import { bake, ball, group, limb } from '../../ui/kit.ts';
import { HEAD_TOP, HIP } from '../../ui/model.ts';
import { Quality } from '../../ui/quality.ts';
import { DESK, LOOK, ROW } from '../data/look.ts';
import { isBlotted, isJammed, textOf } from '../sim/dictation.ts';
import type { DictationState } from '../sim/types.ts';
import { blotModel, deskModel, machineModel, officeModel, type Machine } from './models.ts';

export type Frame = {
  state: DictationState;
  /** Jaka część następnego ticku już minęła. */
  alpha: number;
  time: number;
  dt: number;
  /** Czy widać własną maszynę, czyli czy ktoś teraz gra. */
  playing: boolean;
  /** Ile liter jest na własnej kartce. */
  typed: number;
  /** Czy szczekaczka właśnie mówi. */
  speaking: boolean;
};
export type Spot = { x: number; y: number };

const FOV = 30;
const BAR = 60;
/** Własna maszyna wisi tuż przed kamerą, tyle od niej. */
const NEAR = 3;
const FLAT = 0.52;
const GLOVE = '#f3eadb';
const FLY_MS = 380;

/** Generał przy biurku. */
type Clerk = {
  root: THREE.Group;
  waist: THREE.Group;
  hands: [THREE.Group, THREE.Group];
  machine: Machine;
  blot: THREE.Group;
  letters: number;
  /** Rośnie przy każdej literze i zaraz gaśnie. */
  kick: number;
  lean: number;
};

const soft = (dt: number, speed: number): number => 1 - Math.exp(-dt * speed);

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 60);
  private readonly key = new THREE.DirectionalLight('#ffe7c2', 2.7);
  private readonly rim = new THREE.DirectionalLight('#a9c2ff', 1.1);
  private readonly office = officeModel();
  private readonly drop = bake(ball(0.13, LOOK.ink, 'shiny', [1, 1, 1], 2));
  private readonly splash = blotModel();
  private own: Machine | null = null;
  private ownLetters = 0;
  private ownKick = 0;
  /** Biurka rywali od lewej do prawej, i czyje które jest. */
  private clerks: Clerk[] = [];
  private rivals: number[] = [];
  private drops: { mesh: THREE.Object3D; from: THREE.Vector3; to: THREE.Vector3; age: number }[] = [];
  private human = 0;
  private size = { width: 1, height: 1 };
  private readonly at = { distance: 12 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(LOOK.wall);
    this.key.position.set(-6, 9, 11);
    this.key.target.position.set(0, 1, 0);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.normalBias = 0.03;
    this.key.shadow.bias = -0.0006;
    Object.assign(this.key.shadow.camera, { left: -10, right: 10, top: 6, bottom: -6, near: 1, far: 32 });
    this.rim.position.set(8, 5, 6);
    this.quality = new Quality(this.renderer, [this.key]);
    this.scene.add(this.camera, this.key, this.key.target, this.rim, new THREE.HemisphereLight('#fff6e2', '#8a6a55', 1.45), this.office.root);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  reset(cast: readonly number[], human: number): void {
    this.art.refresh();
    for (const { root } of this.clerks) this.scene.remove(root);
    for (const { mesh } of this.drops) this.scene.remove(mesh);
    if (this.own) this.camera.remove(this.own.root);
    this.drops = [];
    this.human = human;
    this.rivals = cast.flatMap((_, id) => (id === human ? [] : [id]));
    this.clerks = this.rivals.map((id, i) => {
      const clerk = this.seat(cast[id]!);
      const { x, z, turn } = this.place(i);
      clerk.root.position.set(x, 0, z);
      clerk.root.rotation.y = turn;
      this.scene.add(clerk.root);
      return clerk;
    });
    this.own = machineModel(GENERALS[cast[human]!]!.uniform, 0.01);
    this.own.paper.visible = false;
    this.own.root.traverse((part) => (part.castShadow = part.receiveShadow = false));
    this.camera.add(this.own.root);
    this.ownLetters = this.ownKick = 0;
  }

  /** Biurka stoją w łuku, żeby każdy patrzył w stronę gracza. */
  private place(index: number): { x: number; z: number; turn: number } {
    const x = (index - (this.rivals.length - 1) / 2) * ROW.gap;
    const bend = bendOf(ROW.bend, this.rivals.length);
    return { x, z: x * x * bend, turn: -x * bend * 1.5 };
  }

  private seat(general: number): Clerk {
    const source = this.art.generals[general]!;
    const who = GENERALS[general]!;
    const root = new THREE.Group();
    const waist = new THREE.Group();
    waist.position.y = HIP;
    const upper = new THREE.Group();
    upper.position.y = -HIP;
    const guns: THREE.Object3D[] = [source.armed, source.empty];
    for (const child of source.upper.children) if (!guns.includes(child)) upper.add(child.clone());
    const hat = source.hat.clone();
    hat.position.set(0, HEAD_TOP, 0);
    // Przedramiona sięgają od łokci do klawiatury. Zwykłe chowają się za blatem.
    const hand = (s: number): THREE.Group => {
      const elbow = [s * 0.75 * who.girth, 0.99, 0.08] as const;
      const reach = [s * (0.17 - 0.75 * who.girth), 0.09, 0.62] as const;
      const cuff = reach.map((v) => v * 0.84) as unknown as [number, number, number];
      const arm = group(bake(group(limb([0, 0, 0], reach, 0.105, who.uniform), limb(cuff, reach, 0.13, who.trim), ball(0.125, GLOVE, 'matte', [1, 0.85, 1.1], 1).translateX(reach[0]).translateY(reach[1]).translateZ(reach[2] + 0.07))));
      arm.position.set(...elbow);
      return arm;
    };
    const hands: Clerk['hands'] = [hand(-1), hand(1)];
    const blot = this.splash.clone();
    blot.position.set(0.03, 1.66, 0.44);
    upper.add(hat, ...hands, blot);
    waist.add(upper);
    const machine = machineModel(who.uniform, 0.3);
    machine.root.position.set(0, DESK.top, DESK.at + 0.22);
    machine.root.rotation.y = Math.PI;
    const desk = deskModel(who.uniform);
    desk.position.z = DESK.at + 0.22;
    root.add(...source.legs.map((leg) => leg.clone()), waist, desk, machine.root);
    return { root, waist, hands, machine, blot, letters: 0, kick: 0, lean: 0 };
  }

  /** Środek przodu biurka gracza na ekranie. Tu wisi jego tabliczka. */
  plate(player: number): Spot {
    const { x, z } = this.place(this.rivals.indexOf(player));
    const point = new THREE.Vector3(x, 0.46, z + DESK.at + 0.62).project(this.camera);
    return { x: ((point.x + 1) / 2) * this.size.width, y: ((1 - point.y) / 2) * this.size.height };
  }

  /** Gdzie na ekranie ma stać kartka: środek, górna krawędź wałka maszyny i szerokość. */
  get sheet(): { x: number; y: number; width: number } {
    const { width, height } = this.size;
    return { x: width / 2, y: Math.round(height * 0.74), width: Math.min(780, width * 0.58) };
  }

  /** Kleks leci od jednego gracza do drugiego. */
  toss(by: number, whom: number): void {
    const spot = (player: number) => {
      const i = this.rivals.indexOf(player);
      if (i < 0) return new THREE.Vector3(0, -0.9, -4).applyMatrix4(this.camera.matrixWorld);
      const { x, z } = this.place(i);
      return new THREE.Vector3(x, 1.6, z + 0.5);
    };
    const mesh = this.drop.clone();
    this.scene.add(mesh);
    this.drops.push({ mesh, from: spot(by), to: spot(whom), age: 0 });
  }

  render({ state, alpha, time, dt, playing, typed, speaking }: Frame): void {
    const now = state.tick + alpha - 1;
    this.look(playing);
    this.clerks.forEach((clerk, i) => this.work(clerk, state, this.rivals[i]!, now, time, dt));
    this.type(state, typed, playing, time, dt);
    this.fly(dt);
    const shake = speaking && !this.calm ? Math.sin(time / 21) * 0.018 : 0;
    this.office.horn.scale.setScalar(speaking ? 1.05 + shake : 1);
    this.office.horn.rotation.z = shake * 0.8;
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  /** Jeden rywal: pisze, szarpie zaciętą maszynę, cieszy się albo zwiesza głowę. */
  private work(clerk: Clerk, state: DictationState, id: number, now: number, time: number, dt: number): void {
    const p = state.players[id]!;
    const letters = textOf(p).length;
    if (letters > clerk.letters && state.phase === 'write') clerk.kick = 1;
    clerk.letters = letters;
    clerk.kick *= Math.exp(-dt * 13);
    const jammed = state.phase === 'write' && isJammed(state, p);
    const done = p.doneAt >= 0;
    const over = state.phase === 'reveal' || state.phase === 'over';
    const breath = Math.sin(time / 480 + id * 1.9) * 0.012;
    // Do przodu, gdy pisze, do tyłu, gdy skończył, a kto nie napisał, ten patrzy w blat.
    const aim = over ? (done ? -0.06 : 0.2) : done ? -0.1 : state.phase === 'write' ? 0.05 : 0;
    clerk.lean += (aim - clerk.lean) * soft(dt, 7);
    const wild = jammed && !this.calm ? Math.sin(time / 34 + id) : 0;
    clerk.waist.rotation.set(clerk.lean + clerk.kick * 0.03 + Math.abs(wild) * 0.05, wild * 0.09, breath);
    const joy = over && done && p.gained > 0 && !this.calm ? Math.abs(Math.sin((now - state.phaseAt) / 9 + id)) * Math.max(0, 1 - (now - state.phaseAt) / 80) * 0.16 : 0;
    clerk.waist.position.y = HIP + joy;
    clerk.hands.forEach((hand, side) => {
      const mine = letters % 2 === side;
      // Kto nie pisze, ten trzyma ręce nad klawiszami albo je zwiesza.
      const rest = done || state.phase !== 'write' ? 0.16 : 0;
      hand.rotation.x = rest + (mine ? clerk.kick * 0.1 : 0) - (jammed ? Math.max(0, side ? wild : -wild) * 0.28 : 0);
    });
    this.machine(clerk.machine, letters, clerk.kick, jammed, wild, dt);
    const age = state.phase === 'write' || over ? now - (p.blotUntil - 180) : 0;
    clerk.blot.visible = isBlotted(state, p) && age * 16.7 > FLY_MS * 0.9;
    clerk.blot.scale.setScalar(1 + Math.max(0, 1 - (age * 16.7 - FLY_MS) / 130) * 0.5);
  }

  private machine(machine: Machine, letters: number, kick: number, jammed: boolean, wild: number, dt: number): void {
    // Karetka jedzie w lewo piszącego, a po nowej kartce wraca.
    const x = 0.14 - Math.min(1, letters / 26) * 0.3;
    machine.carriage.position.x += (x - machine.carriage.position.x) * soft(dt, letters ? 26 : 9);
    machine.hammer.rotation.x = jammed ? -0.9 : -1.25 * kick;
    machine.root.rotation.z = jammed ? wild * 0.05 : 0;
  }

  /** Własna maszyna pod kartką. */
  private type(state: DictationState, typed: number, playing: boolean, time: number, dt: number): void {
    const { own } = this;
    if (!own) return;
    own.root.visible = playing && state.phase !== 'over';
    if (!own.root.visible) return;
    if (typed !== this.ownLetters) this.ownKick = 1;
    this.ownLetters = typed;
    this.ownKick *= Math.exp(-dt * 15);
    const jammed = state.phase === 'write' && isJammed(state, state.players[this.human]!);
    const wild = jammed && !this.calm ? Math.sin(time / 26) : 0;
    const { width, height } = this.size;
    const h = height - BAR;
    const unit = (2 * NEAR * Math.tan(THREE.MathUtils.degToRad(FOV / 2))) / h;
    const sheet = this.sheet;
    // Wałek jest trochę szerszy od kartki, a kartka wychodzi zza niego.
    const scale = (sheet.width * 1.1 * unit) / 0.86;
    const top = (BAR + h / 2 - sheet.y) * unit;
    // Spłaszczona, bo inaczej klawisze wypadłyby pod ekranem.
    own.root.scale.set(scale, scale * FLAT, scale * FLAT);
    own.root.rotation.set(0.72, 0, wild * 0.012);
    // Górna krawędź wałka ma wypaść dokładnie na dolnej krawędzi kartki.
    const lift = new THREE.Vector3(0, 0.42, -0.12).applyEuler(own.root.rotation).multiplyScalar(scale * FLAT);
    own.root.position.set((sheet.x - width / 2) * unit + wild * 0.01, top - lift.y - (this.calm ? 0 : this.ownKick * 0.008), -NEAR);
    own.carriage.position.x = 0;
    own.hammer.rotation.x = jammed ? -0.9 : -1.2 * this.ownKick;
  }

  private fly(dt: number): void {
    this.drops = this.drops.filter((drop) => {
      drop.age += (dt * 1000) / FLY_MS;
      if (drop.age >= 1) {
        this.scene.remove(drop.mesh);
        return false;
      }
      drop.mesh.position.lerpVectors(drop.from, drop.to, drop.age);
      drop.mesh.position.y += Math.sin(drop.age * Math.PI) * 0.9;
      drop.mesh.scale.set(1, 1 + drop.age * 0.6, 1);
      return true;
    });
  }

  private look(playing: boolean): void {
    const { width, height } = this.size;
    const h = height - BAR;
    const slope = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const half = ((this.rivals.length - 1) / 2) * ROW.gap + 1.05;
    // Cały rząd w szerokość, a w wysokość tyle, żeby pod biurkami zostało miejsce na kartkę.
    const end = half * half * bendOf(ROW.bend, this.rivals.length);
    const distance = Math.max(half / (slope * (width / h)) + end, 5.2 / 2 / slope);
    this.at.distance = distance;
    const tall = 2 * slope * distance;
    this.camera.aspect = width / h;
    // W grze czapki są tuż pod paskiem z punktami, a w menu i w wynikach rząd stoi pośrodku.
    const middle = playing ? 3.4 - tall / 2 : 1.25;
    // Przy długim rzędzie kamera zeszłaby pod podłogę, więc zostaje wyżej, a przesuwa się sam obraz.
    const aim = Math.max(middle, -0.5);
    this.camera.position.set(0, aim + 2.1, distance + DESK.at);
    this.camera.lookAt(0, aim, 0);
    this.camera.setViewOffset(width, h, 0, ((aim - middle) * h) / tall - BAR, width, height);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
}
