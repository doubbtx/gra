import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { bake, limb, paintLast } from '../../ui/kit.ts';
import { HEAD_TOP } from '../../ui/model.ts';
import { turnUp, type Motion } from '../../ui/moves.ts';
import { C } from '../../ui/palette.ts';
import { Glances } from '../../ui/gaze.ts';
import { Quality } from '../../ui/quality.ts';
import { RULES, TICKS_PER_SECOND, UNITS } from '../data/rules.ts';
import type { Aim } from '../sim/loop.ts';
import type { Actor, Crate, Floor, GameEvent, LoopState } from '../sim/types.ts';
import { barrelModel, crateModel, cutoutGeometry, cutoutSheet, heavyLabel, markGeometry, PALLET, warehouseModel } from './models.ts';
import { BODY_SCALE, CARRY, CENTRE, CRATE, DOCK, HOLD, LEAN, LYING, SHOVE_FAR } from './shapes.ts';

type Point = { x: number; y: number };
export type Positions = readonly Point[];
export const positionsOf = (state: LoopState): Positions => state.actors.map(({ x, y }) => ({ x, y }));

export type Frame = {
  state: LoopState;
  previous: Positions;
  alpha: number;
  time: number;
  dt: number;
  /** Kto ma złotą obwódkę. -1, gdy nikt nie gra. */
  human: number;
  /** Dokąd poleci skrzynia, którą trzyma człowiek. */
  aim: Aim | null;
};

/** Punkt na ekranie w pikselach CSS. */
export type Spot = { x: number; y: number };
type Live = { figure: Figure; yaw: number };
/** Gdzie ktoś stoi na ekranie, w metrach. */
type Seen = { x: number; z: number; faceX: number; faceZ: number; copy: boolean };
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; total: number; size: number; color: THREE.Color };

const MAX_BITS = 260;
/** Wysokość paska z wynikami. */
const BAR = 60;
const TILT = new THREE.Vector3(0, 0.76, 0.65).normalize();
const UP = new THREE.Vector3(0, TILT.z, -TILT.y);
const FOV = 30;
/** Tyle ticków spada dostawa. Kwadraty na podłodze widać dużo wcześniej. */
const DROP_TICKS = 26;
const DROP_HEIGHT = 10;
/** Tyle ticków skrzynia zmienia miejsce: z rąk na paletę, z palety w ręce albo z rąk na podłogę. */
const HOP: Readonly<Record<Crate['state'], number>> = { air: 0, floor: 7, carried: 7, flying: 0, done: 18 };
const AIMS = { home: C.gold, rival: '#ff5340', floor: '#ffffff' };
const SHOVE_TICKS = 18;
/** Tyle ticków kopie schodzą się z kolejki na swoje miejsca. */
const LINE_UP_TICKS = 24;

export class World {
  readonly art = new Art();
  private floor: Floor;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 200);
  /** Arkusz z tekturowymi generałami. */
  private readonly sheet = new THREE.MeshLambertMaterial({ alphaTest: 0.5, side: THREE.DoubleSide });
  private readonly barrels: THREE.Object3D[] = [];
  private readonly boxes: THREE.InstancedMesh;
  private readonly heavies: THREE.InstancedMesh;
  private readonly labels: THREE.InstancedMesh;
  private readonly marks: THREE.InstancedMesh;
  private readonly dust: THREE.InstancedMesh;
  private readonly mine = ring(C.gold);
  private readonly aim = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.58, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  private cast: readonly number[] = [];
  private live: Live[] = [];
  private readonly glances = new Glances();
  private copies: THREE.InstancedMesh[] = [];
  private docks: THREE.Object3D[] = [];
  private seen: Seen[] = [];
  /** Gdzie ostatnio widać było każdą skrzynię i skąd przeskakuje na nowe miejsce. */
  private readonly shown = new Map<number, { key: string; since: number; from: THREE.Vector3; at: THREE.Vector3 }>();
  private readonly shoveAt = new Map<number, number>();
  private readonly fellAt = new Map<number, number>();
  private round = 0;
  private readonly bits: Bit[] = [];
  private readonly look = new THREE.Vector3();
  private distance = 0;
  private size = { width: 1, height: 1 };
  private shake = 0;
  private readonly dummy = new THREE.Object3D();
  calm = false;

  constructor(canvas: HTMLCanvasElement, floor: Floor) {
    this.floor = floor;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.print();
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color('#1b2130');
    // Zimne jarzeniówki z góry i ciepłe światło z otwartych bram.
    const lamp = new THREE.DirectionalLight('#dfe9ff', 2.9);
    lamp.position.set(-9, 22, 7);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(2048, 2048);
    lamp.shadow.normalBias = 0.04;
    lamp.shadow.bias = -0.0005;
    Object.assign(lamp.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 48 });
    this.quality = new Quality(this.renderer, [lamp]);
    const gate = new THREE.DirectionalLight('#ffb36b', 1.5);
    gate.position.set(14, 6, 6);
    this.scene.add(lamp, gate, new THREE.HemisphereLight('#cfdcff', '#5a4d52', 1.5));

    const crates = 8 * 13;
    const box = crateModel('box');
    const heavy = crateModel('heavy');
    const label = heavyLabel(RULES.points.heavy);
    this.boxes = new THREE.InstancedMesh(box.geometry, box.material, crates);
    this.heavies = new THREE.InstancedMesh(heavy.geometry, heavy.material, crates);
    this.labels = new THREE.InstancedMesh(label.geometry, label.material, crates);
    this.marks = new THREE.InstancedMesh(markGeometry(), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false }), crates);
    this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.1 }), MAX_BITS);
    this.boxes.castShadow = this.boxes.receiveShadow = this.heavies.castShadow = this.heavies.receiveShadow = true;
    for (const mesh of [this.boxes, this.heavies, this.labels, this.marks, this.dust]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.scene.add(mesh);
    }
    this.marks.setColorAt(0, new THREE.Color());
    this.dust.setColorAt(0, new THREE.Color());
    this.aim.renderOrder = 2;
    this.scene.add(this.mine, this.aim);
  }

  /** Drukuje tekturowych generałów. Od nowa, gdy któryś się przebierze. */
  private print(): void {
    this.sheet.map?.dispose();
    this.renderer.toneMappingExposure = 1.3;
    this.sheet.map = cutoutSheet(this.renderer, this.art);
    this.sheet.needsUpdate = true;
    this.renderer.toneMappingExposure = 1.05;
    // Ręka musi dać się znaleźć w gotowej figurce, bo tu nosi i pcha.
    for (const general of this.art.generals) general.free.name = 'arm';
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  /** Magazyn zależy od liczby graczy, więc przy nowej grze stawiamy go od nowa. */
  reset(floor: Floor, cast: readonly number[], human: number): void {
    if (this.art.refresh()) {
      this.print();
      this.quality.restore();
    }
    this.floor = floor;
    this.cast = cast;
    for (const object of [...this.docks, ...this.barrels, ...this.copies, ...this.live.map((l) => l.figure.root)]) this.scene.remove(object);
    for (const mesh of this.copies) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    const house = paintLast(warehouseModel(floor));
    this.docks = [house, ...cast.map((general, player) => this.dockModel(general, player))];
    this.barrels.length = 0;
    for (const p of floor.pillars) {
      const barrel = barrelModel(p.r);
      barrel.position.set(p.x / UNITS, 0, p.y / UNITS);
      this.barrels.push(barrel);
    }
    this.live = cast.map((general) => {
      const figure = new Figure(this.art, general, false);
      figure.root.rotation.order = 'YXZ';
      figure.root.scale.setScalar(BODY_SCALE);
      return { figure, yaw: NaN };
    });
    this.copies = cast.map((general, player) => {
      const mesh = new THREE.InstancedMesh(cutoutGeometry(general, player === human), this.sheet, RULES.rounds);
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.setColorAt(0, new THREE.Color());
      return mesh;
    });
    this.scene.add(...this.docks, ...this.barrels, ...this.copies, ...this.live.map((l) => l.figure.root));
    this.bits.length = 0;
    this.distance = this.shake = this.round = 0;
    this.glances.reset();
    this.clearRound();
  }

  private clearRound(): void {
    this.shown.clear();
    this.shoveAt.clear();
    this.fellAt.clear();
  }

  /** Koło na podłodze w kolorze munduru i czapka na słupku. Koło to dokładnie miejsce, w którym skrzynia się liczy. */
  private dockModel(general: number, player: number): THREE.Group {
    const root = new THREE.Group();
    const { x, y } = this.floor.docks[player]!;
    root.position.set(x / UNITS, 0, y / UNITS);
    root.rotation.y = Math.atan2(x, y);
    const { uniform, trim } = GENERALS[general]!;
    const paint = (geometry: THREE.BufferGeometry, color: string, height: number) => {
      const mesh = new THREE.Mesh(geometry.rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color }));
      mesh.position.y = height;
      mesh.receiveShadow = true;
      root.add(mesh);
    };
    paint(new THREE.CircleGeometry(DOCK, 40), uniform, 0.012);
    paint(new THREE.RingGeometry(DOCK - 0.14, DOCK, 40), trim, 0.018);
    const post = bake(limb([0, 0, 0], [0, 1.15, 0], 0.07, '#3b4150'));
    post.position.set(2.05, 0, this.floor.radius / UNITS - Math.hypot(x, y) / UNITS + PALLET.out);
    const hat = new THREE.Mesh(this.art.hats[general]!.geometry, this.art.hats[general]!.material);
    hat.castShadow = true;
    hat.scale.setScalar(1.9);
    hat.position.set(0, 1.15, 0);
    // Czapki patrzą do kamery, bo po nich poznaje się paletę.
    hat.rotation.y = -root.rotation.y;
    post.add(hat);
    root.add(post);
    return root;
  }

  private project(p: THREE.Vector3): Spot {
    p.project(this.camera);
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height };
  }

  /** Miejsce nad głową. */
  overHead(actor: number): Spot {
    const { x, z } = this.seen[actor]!;
    return this.project(new THREE.Vector3(x, (HEAD_TOP + 0.6) * BODY_SCALE, z));
  }

  /** Miejsce nad paletą gracza. */
  overDock(player: number): Spot {
    const { x, y } = this.floor.docks[player]!;
    return this.project(new THREE.Vector3(x / UNITS, 1.6, y / UNITS));
  }

  /** Ile pikseli ma metr na środku magazynu. */
  metre(): number {
    return this.project(new THREE.Vector3(1, 1, 0)).x - this.project(new THREE.Vector3(0, 1, 0)).x;
  }

  onEvents(events: readonly GameEvent[], state: LoopState): void {
    if (state.round !== this.round) {
      this.round = state.round;
      this.clearRound();
    }
    for (const e of events) {
      if (e.type === 'landed') {
        for (const c of state.crates) {
          if (this.floor.crates[c.id]!.wave !== e.wave) continue;
          for (let i = 0; i < 3; i++) this.puff(c.x, c.y, 0.1, 2.4, '#c9ccd4', 0.45, 0.2);
        }
        this.shake = Math.max(this.shake, 0.08);
      }
      if (e.type === 'deliver') {
        const dock = this.floor.docks[state.actors[e.actor]!.owner]!;
        if (e.points > 1) for (let i = 0; i < 8; i++) this.puff(dock.x, dock.y, 1, 3, C.gold, 0.5, 0.14);
      }
      // Kopie są z tektury i mają numery dalej niż żywi.
      if (e.type === 'shove' || e.type === 'throw') this.live[e.actor]?.figure.feel('anger', 0.8);
      if (e.type === 'shove') this.live[e.actor]?.figure.act('shove', state.tick, 0, SHOVE_FAR);
      if (e.type === 'throw') this.live[e.actor]?.figure.act('heave', state.tick);
      if (e.type === 'grab' || e.type === 'steal') this.live[e.actor]?.figure.act('lift', state.tick);
      if (e.type === 'steal') this.live[e.actor]?.figure.feel('joy', 1.4);
      if (e.type === 'shove' || e.type === 'throw' || e.type === 'steal') this.shoveAt.set(e.actor, state.tick);
      if (e.type === 'steal') {
        const dock = this.floor.docks[e.victim]!;
        for (let i = 0; i < 10; i++) this.puff(dock.x, dock.y, 0.8, 3.4, i % 2 ? '#ff6a55' : '#c99a5b', 0.45, 0.15);
      }
      if (e.type === 'drop') {
        const { x, y } = state.crates[e.crate]!;
        for (let i = 0; i < 6; i++) this.puff(x, y, 0.1, 2.6, '#c9ccd4', 0.4, 0.17);
      }
      if (e.type === 'shoved') {
        const by = state.actors[e.actor]!;
        const victim = state.actors[e.victim]!;
        this.fellAt.set(victim.id, state.tick);
        // Pada na plecy w stronę, w którą go pchnięto, więc staje przodem do winnego.
        if (victim.tape < 0) {
          const view = this.live[victim.id]!;
          view.yaw = Math.atan2(-by.faceX, -by.faceY);
          view.figure.receiveHit(state.tick, victim.vx, victim.vy, e.how === 'crate' ? 1 : 0.7);
        }
        this.shake = Math.max(this.shake, e.how === 'crate' ? 0.14 : victim.tape < 0 ? 0.1 : 0.05);
        for (let i = 0; i < 8; i++) this.puff(victim.x, victim.y, 0.9, 3.2, victim.tape < 0 ? '#fff4d6' : '#c9a06a', 0.4, 0.15);
      }
    }
  }

  /** Środek niesionej skrzyni. Czubek odchylonej tektury jest dalej od kamery niż jej stopa. */
  private overhead(actor: number): THREE.Vector3 {
    const { x, z, faceX, faceZ, copy } = this.seen[actor] ?? { x: 0, z: 0, faceX: 0, faceZ: 1, copy: false };
    if (copy) return new THREE.Vector3(x, CARRY.up, z + CARRY.up * Math.sin(LEAN));
    // Skrzynia leży na dłoniach, więc pochyla się i podnosi razem z nimi.
    const live = this.live[actor]?.figure;
    if (live?.load.visible) return live.load.localToWorld(new THREE.Vector3(0, CARRY.up / BODY_SCALE - HOLD.y, 0));
    return new THREE.Vector3(x + faceX * CARRY.forward, CARRY.up, z + faceZ * CARRY.forward);
  }

  private puff(x: number, y: number, up: number, speed: number, color: string, life: number, size: number): void {
    if (this.bits.length >= MAX_BITS) return;
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    const total = life * (0.7 + Math.random() * 0.6);
    this.bits.push({ x: x / UNITS, y: up, z: y / UNITS, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: Math.random() * speed, life: total, total, size: size * (0.7 + Math.random() * 0.6), color: new THREE.Color(color) });
  }

  private moveBits(dt: number): void {
    const { dummy } = this;
    dummy.rotation.order = 'XYZ';
    let n = 0;
    for (const b of this.bits) {
      b.life -= dt;
      if (b.life <= 0) continue;
      const drag = Math.exp(-dt * 3.2);
      b.vx *= drag;
      b.vz *= drag;
      b.vy = b.vy * drag - dt * 4;
      b.x += b.vx * dt;
      b.y = Math.max(0.05, b.y + b.vy * dt);
      b.z += b.vz * dt;
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.x * 5, b.z * 5, 0);
      dummy.scale.setScalar(b.size * Math.sin(Math.min(1, (b.life / b.total) * 1.4) * Math.PI * 0.5));
      dummy.updateMatrix();
      this.dust.setMatrixAt(n, dummy.matrix);
      this.dust.setColorAt(n, b.color);
      this.bits[n++] = b;
    }
    this.bits.length = this.dust.count = n;
    this.dust.instanceMatrix.needsUpdate = true;
    this.dust.instanceColor!.needsUpdate = true;
  }

  render(frame: Frame): void {
    const dt = Math.min(frame.dt, 0.05);
    this.quality.frame();
    this.seen = frame.state.actors.map((a) => this.place(frame, a));
    this.glances.update(this.live.map((one) => one.figure), dt, { range: 6 });
    for (const a of frame.state.actors) if (a.tape < 0) this.poseLive(frame, a, dt);
    this.poseCopies(frame);
    this.poseCrates(frame);
    const show = frame.human >= 0;
    this.mine.visible = show;
    if (show) this.mine.position.set(this.seen[frame.human]!.x, 0.03, this.seen[frame.human]!.z);
    this.aim.visible = show && !!frame.aim;
    if (frame.aim) {
      const { at, on } = frame.aim;
      this.aim.position.set(at.x / UNITS, 0.05, at.y / UNITS);
      this.aim.scale.setScalar(on === 'floor' ? 0.75 : 1.3);
      this.aim.material.color.set(AIMS[on]);
      this.aim.material.opacity = on === 'floor' ? 0.6 : 0.95;
    }
    this.moveBits(dt);
    this.moveCamera(frame, dt);
    this.renderer.render(this.scene, this.camera);
  }

  /** Kamera stoi w miejscu i widzi cały magazyn, bo cudze kopie na drugim końcu też są ważne. */
  private moveCamera(frame: Frame, dt: number): void {
    const { width, height } = this.size;
    const tall = Math.tan((FOV * Math.PI) / 360);
    const wantLook = new THREE.Vector3();
    let want = Infinity;
    const sideRoom = tall * this.camera.aspect * 0.985;
    const upRoom = tall * ((height - BAR) / height) * 0.985;
    const far = this.floor.radius / UNITS + PALLET.out + 1;
    // Szukamy środka kadru, przy którym kamera może podejść najbliżej.
    for (let z = -2; z <= 2; z += 0.25) {
      const look = new THREE.Vector3(0, 0, z);
      let need = 0;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const q = new THREE.Vector3(Math.sin(a) * far, Math.cos(a) < 0 ? 1.7 : 0, Math.cos(a) * far).sub(look);
        need = Math.max(need, q.dot(TILT) + Math.abs(q.x) / sideRoom, q.dot(TILT) + Math.abs(q.dot(UP)) / upRoom);
      }
      if (need >= want) continue;
      want = need;
      wantLook.copy(look);
    }
    const pace = !this.distance || this.calm ? 1 : 1 - Math.exp(-dt * 5);
    this.distance += (want - this.distance) * pace;
    this.look.lerp(wantLook, pace);
    this.shake *= Math.exp(-dt * 9);
    this.camera.position.copy(this.look).addScaledVector(TILT, this.distance);
    this.camera.lookAt(this.look);
    if (!this.calm) this.camera.position.x += Math.sin(frame.time / 17) * this.shake;
    this.camera.setViewOffset(width, height, 0, -BAR / 2, width, height);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  /** Miejsce między dwoma tickami. Kopie czekają na start w kolejce obok generała, a nie jedna w drugiej. */
  private place(frame: Frame, a: Actor): Seen {
    const { state, alpha } = frame;
    const from = frame.previous[a.id];
    const jumped = !from || Math.abs(from.x - a.x) + Math.abs(from.y - a.y) > 60;
    let x = (jumped ? a.x : from.x + (a.x - from.x) * alpha) / UNITS;
    let z = (jumped ? a.y : from.y + (a.y - from.y) * alpha) / UNITS;
    if (a.tape >= 0) {
      const waiting = state.phase === 'countdown' ? 1 : state.phase === 'work' ? Math.max(0, 1 - (state.tick + alpha - state.startedAt) / LINE_UP_TICKS) : 0;
      if (waiting) {
        const k = state.tapes[a.tape]!.round;
        const side = (k % 2 ? 1 : -1) * (1 + Math.floor(k / 2)) * 0.95 * waiting;
        const dock = this.floor.docks[a.owner]!;
        const far = Math.hypot(dock.x, dock.y);
        x += (dock.y / far) * side;
        z -= (dock.x / far) * side;
      }
    }
    return { x, z, faceX: a.faceX, faceZ: a.faceY, copy: a.tape >= 0 };
  }

  /** Od 0 do 1 i z powrotem: jak daleko jest teraz wyciągnięta ręka. */
  private shoving(actor: number, now: number): number {
    const t = (now - (this.shoveAt.get(actor) ?? -Infinity)) / SHOVE_TICKS;
    if (t < 0 || t >= 1) return 0;
    return t < 0.25 ? t * 4 : (1 - t) / 0.75;
  }

  private poseLive(frame: Frame, a: Actor, dt: number): void {
    const { state, time, alpha } = frame;
    const view = this.live[a.id]!;
    view.figure.shod = Boolean(state.players[a.owner]!.shod);
    const { root } = view.figure;
    const now = state.tick + alpha;
    const { x, z } = this.seen[a.id]!;
    const still = state.phase !== 'work';
    const stunned = !still && a.stunnedUntil > state.tick;
    const want = Math.atan2(a.faceX, a.faceY);
    if (Number.isNaN(view.yaw)) view.yaw = want;
    if (!stunned) view.yaw += Math.atan2(Math.sin(want - view.yaw), Math.cos(want - view.yaw)) * (1 - Math.exp(-dt * 16));
    root.position.set(x, 0, z);
    root.rotation.set(0, view.yaw, 0);
    const speed = still || stunned ? 0 : Math.hypot(a.vx, a.vy);
    let motion: Motion | undefined;
    if (stunned) {
      const fall = Math.min(1, (now - (a.stunnedUntil - RULES.shoveStunTicks)) / 10);
      const rise = Math.max(0, 1 - (a.stunnedUntil - now) / 12);
      motion = rise > 0 ? { kind: 'rise', at: rise } : { kind: 'fall', at: fall };
      const lie = Math.min(fall, 1 - (this.calm ? rise : turnUp(rise)));
      // Pada wokół środka ciała, a nie stóp, więc nie wpada w podłogę.
      root.rotation.x = (-lie * Math.PI) / 2;
      const middle = LYING + (CENTRE - LYING) * Math.cos(root.rotation.x) + (fall < 1 && !this.calm ? Math.sin(fall * Math.PI) * 0.5 : 0);
      root.position.set(0, -CENTRE, 0).applyEuler(root.rotation).add(new THREE.Vector3(x, middle, z));
    }
    view.figure.pose({ motion, hit: stunned ? view.figure.hitAt(now) : undefined, loaded: false, speed, pace: speed * TICKS_PER_SECOND / (UNITS * BODY_SCALE), calm: this.calm, act: view.figure.actAt(now), carry: a.crate >= 0 ? HOLD : null, sideSpeed: 0, forward: speed, slope: 0, charging: false, stunned: false, stack: [], time: time + a.id * 300, dt });

    view.figure.root.updateWorldMatrix(true, true);
    const foot = view.figure.footstep();
    if (foot) this.puff(foot.x * UNITS, foot.z * UNITS, 0.08, 0.85, '#c9ccd4', 0.28, 0.12);
  }

  private poseCopies(frame: Frame): void {
    const { state, alpha, time } = frame;
    const now = state.tick + alpha;
    const { dummy } = this;
    dummy.rotation.order = 'YXZ';
    const color = new THREE.Color();
    for (const mesh of this.copies) mesh.count = 0;
    for (const a of state.actors) {
      if (a.tape < 0) continue;
      const mesh = this.copies[a.owner]!;
      const { x, z } = this.seen[a.id]!;
      const pace = state.phase === 'work' && !a.down ? Math.min(1, Math.hypot(a.vx, a.vy) / RULES.runSpeed) : 0;
      const beat = time / 75 + a.id * 1.7;
      const out = this.shoving(a.id, now);
      const fall = a.down ? Math.min(1, (now - (this.fellAt.get(a.id) ?? -Infinity)) / 14) : 0;
      // Tektura nie ma nóg, więc podskakuje i kiwa się na boki.
      dummy.position.set(x + a.faceX * out * 0.5, 0.05 + Math.abs(Math.sin(beat)) * 0.16 * pace * (1 - fall), z + a.faceY * out * 0.5);
      dummy.rotation.set(LEAN + (-Math.PI / 2 - LEAN) * fall * fall, fall * (((a.id * 1.7) % 1.4) - 0.7), (Math.sin(beat) * 0.13 * pace - a.faceX * 0.16 * pace) * (1 - fall));
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      const n = mesh.count++;
      mesh.setMatrixAt(n, dummy.matrix);
      mesh.setColorAt(n, color.set(a.down ? '#8d8a92' : '#ffffff'));
    }
    for (const mesh of this.copies) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }

  /** Za ile ticków spadnie ta skrzynia. */
  private fallsIn(state: LoopState, id: number, alpha: number): number {
    const start = state.phase === 'work' ? state.startedAt : state.phase === 'countdown' ? state.phaseEndsAt : Infinity;
    return start + RULES.deliveries[this.floor.crates[id]!.wave]! + 1 - state.tick - alpha;
  }

  /** Miejsca na paletach. Najwyżej leży to, co ktoś odstawił ostatnie, i to właśnie ginie pierwsze. */
  private slots(state: LoopState): Map<number, number> {
    const slots = new Map<number, number>();
    const used = state.players.map(() => 0);
    for (const c of state.crates.filter((c) => c.state === 'done').sort((a, b) => a.freeAt - b.freeAt || a.id - b.id)) slots.set(c.id, used[c.of]!++);
    return slots;
  }

  /** Skrzynia nie znika i nie pojawia się gdzie indziej, tylko przeskakuje tam z miejsca, w którym ją było widać. */
  private hop(crate: Crate, now: number): void {
    const { position } = this.dummy;
    const key = `${crate.state} ${crate.state === 'carried' ? crate.by : ''}`;
    const last = this.shown.get(crate.id);
    if (!last) {
      this.shown.set(crate.id, { key, since: -Infinity, from: position.clone(), at: position.clone() });
      return;
    }
    if (last.key !== key) {
      last.key = key;
      last.since = now;
      last.from.copy(last.at);
    }
    const t = HOP[crate.state] ? Math.min(1, Math.max(0, now - last.since) / HOP[crate.state]) : 1;
    if (t < 1) {
      position.lerpVectors(last.from, position.clone(), t);
      if (crate.state === 'done') position.y += Math.sin(t * Math.PI) * 1.1;
    }
    last.at.copy(position);
  }

  private poseCrates(frame: Frame): void {
    const { state, alpha } = frame;
    const now = state.tick + alpha;
    const { dummy } = this;
    dummy.rotation.order = 'YXZ';
    dummy.scale.setScalar(1);
    const color = new THREE.Color();
    let boxes = 0;
    let heavies = 0;
    let marks = 0;
    const slots = this.slots(state);
    for (const crate of state.crates) {
      const heavy = crate.kind === 'heavy';
      dummy.position.set(crate.x / UNITS, CRATE / 2, crate.y / UNITS);
      dummy.rotation.set(0, Math.sin(crate.id * 5.3) * 0.16, 0);
      if (crate.state === 'air') {
        const left = this.fallsIn(state, crate.id, alpha);
        dummy.position.y = 0.02;
        dummy.updateMatrix();
        this.marks.setMatrixAt(marks, dummy.matrix);
        this.marks.setColorAt(marks++, color.set(heavy ? C.gold : '#ffffff'));
        if (left > DROP_TICKS) continue;
        const p = 1 - Math.max(0, left) / DROP_TICKS;
        dummy.position.y = CRATE / 2 + DROP_HEIGHT * (1 - p * p);
      } else if (crate.state === 'floor' && crate.of >= 0) {
        // Rzucona skrzynia leży w kwadracie w barwach tego, kto rzucił: cudze kopie się o nią przewrócą.
        dummy.position.y = 0.025;
        dummy.scale.setScalar(1.35);
        dummy.updateMatrix();
        this.marks.setMatrixAt(marks, dummy.matrix);
        this.marks.setColorAt(marks++, color.set(GENERALS[this.cast[crate.of]!]!.trim));
        dummy.scale.setScalar(1);
        dummy.position.y = CRATE / 2;
      } else if (crate.state === 'carried') {
        const { faceX, faceZ } = this.seen[crate.by]!;
        dummy.position.copy(this.overhead(crate.by));
        dummy.rotation.y = Math.atan2(faceX, faceZ);
      } else if (crate.state === 'flying') {
        const flight = state.flights.find((f) => f.crate === crate.id);
        // Bez lotu to serwer jeszcze nie policzył skrzyni, która już dotarła na paletę.
        dummy.position.y = this.shown.get(crate.id)?.at.y ?? CRATE / 2;
        if (flight) {
          const total = RULES.throwRange[crate.kind] / RULES.throwSpeed;
          const p = Math.min(1, Math.max(0, 1 - (flight.until - now) / total));
          dummy.position.set((crate.x - flight.vx * (1 - alpha)) / UNITS, CARRY.up - (CARRY.up - CRATE / 2) * p * p, (crate.y - flight.vy * (1 - alpha)) / UNITS);
          dummy.rotation.set(p * Math.PI * 2, Math.atan2(flight.vx, flight.vy), 0);
        }
      } else if (crate.state === 'done') {
        const slot = slots.get(crate.id)!;
        const dock = this.floor.docks[crate.of]!;
        const a = Math.atan2(dock.x, dock.y);
        const across = ((slot % PALLET.columns) - (PALLET.columns - 1) / 2) * PALLET.pitch;
        const out = this.floor.radius / UNITS + PALLET.out + 0.24 + ((Math.floor(slot / PALLET.columns) % PALLET.rows) - (PALLET.rows - 1) / 2) * PALLET.pitch;
        const layer = Math.floor(slot / (PALLET.columns * PALLET.rows));
        dummy.position.set(Math.sin(a) * out + Math.cos(a) * across, 0.21 + CRATE / 2 + layer * CRATE, Math.cos(a) * out - Math.sin(a) * across);
        dummy.rotation.y = a + Math.sin(crate.id * 5.3) * 0.05;
      }
      this.hop(crate, now);
      dummy.updateMatrix();
      if (!heavy) this.boxes.setMatrixAt(boxes++, dummy.matrix);
      else {
        this.labels.setMatrixAt(heavies, dummy.matrix);
        this.heavies.setMatrixAt(heavies++, dummy.matrix);
      }
    }
    this.boxes.count = boxes;
    this.heavies.count = this.labels.count = heavies;
    this.marks.count = marks;
    for (const mesh of [this.boxes, this.heavies, this.labels, this.marks]) mesh.instanceMatrix.needsUpdate = true;
    this.marks.instanceColor!.needsUpdate = true;
  }
}

/** Obwódka na podłodze pod człowiekiem. */
function ring(color: string): THREE.Group {
  const root = new THREE.Group();
  const add = (inner: number, outer: number, material: THREE.Material, y: number) => {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 40).rotateX(-Math.PI / 2), material);
    mesh.position.y = y;
    root.add(mesh);
  };
  add(0.72, 1.04, new THREE.MeshBasicMaterial({ color: C.ink }), 0);
  add(0.78, 0.98, new THREE.MeshBasicMaterial({ color, toneMapped: false }), 0.012);
  return root;
}
