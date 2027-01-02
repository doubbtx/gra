import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { cheer, pair } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { LOOK, ROOM } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { driest, inRhythm, isLoose, toCharge } from '../sim/submarine.ts';
import type { GameEvent, SubmarineState } from '../sim/types.ts';
import { arrowModel, chargeModel, diverModel, holeModel, jetModel, KINDS, patchModels, pumpModel, roomModel, seaModel, valveModel } from './models.ts';

export type Spot = { x: number; y: number };
type Wave = { front: THREE.Mesh; top: THREE.Mesh; level: number; slosh: number };
type Hole = { root: THREE.Group; mark: THREE.Object3D; jet: THREE.Mesh; patch: THREE.Object3D | null; item: number; state: number; pop: number };
type PumpView = ReturnType<typeof pumpModel> & { swing: number };
/** Jeden przedział razem z generałem. Przy małej liczbie osób okręt zawija się na ekranie, więc ten sam przedział może stać dwa razy. */
type Cabin = {
  id: number;
  root: THREE.Group;
  figure: Figure;
  man: THREE.Group;
  gear: ReturnType<typeof diverModel>;
  wave: Wave;
  holes: Hole[];
  pumps: [PumpView, PumpView];
  valve: THREE.Group;
  shut: THREE.Mesh[];
  arrows: THREE.Mesh[];
  yaw: number;
  tilt: number;
  /** Sekundy od utonięcia albo -1. */
  sunk: number;
  spin: number;
  fall: { x: number; y: number; tilt: number };
};
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; size: number; rise: number; color: THREE.Color };

const { room: W, spots: SPOTS } = RULES;
const { tall: H, deep: D } = ROOM;
const FOV = 27;
const BITS = 320;
const WAVES = 22;
/** Ile metrów widać w poziomie i na jaką wysokość patrzy kamera: na początku, gdy nad kadłubem już ktoś pływa, i w skafandrze. */
const VIEW = { inside: [15, 1.5], above: [17, 2.05], diver: [20, 2.25] } as const;
const DECK = H + 0.53;
const soft = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const wrap = (v: number, around: number) => ((((v + around / 2) % around) + around) % around) - around / 2;
const V = new THREE.Vector3();
const dummy = new THREE.Object3D();
const WATER = new THREE.MeshLambertMaterial({ color: LOOK.water, emissive: '#114a5c', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
const SURFACE = new THREE.MeshLambertMaterial({ color: LOOK.surface, emissive: '#3f8f9c', emissiveIntensity: 0.5, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
/** Gdzie stoi generał na ekranie. Przy grodzi odsuwa się od ściany, żeby było go widać zza pompy. */
const standAt = (x: number): number => (x < 1.15 ? 0.95 + (x - 0.45) * 0.286 : x > W - 1.15 ? W - 0.95 - (W - 0.45 - x) * 0.286 : x);
/** O ile rzeczy i ludzie unoszą się z wodą. */
const liftOf = (water: number): number => clamp(water * H - 1.15, 0, H - 2.2);

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 120);
  private readonly sea = seaModel();
  private readonly sun = new THREE.DirectionalLight('#fff1d8', 2.5);
  private readonly models = { hole: holeModel(), jet: jetModel(), patches: patchModels(), charge: chargeModel(), arrow: arrowModel() };
  private readonly flash = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: '#fff3c9', transparent: true, depthWrite: false }));
  private readonly bitMesh: THREE.InstancedMesh;
  private readonly bits: Bit[] = [];
  /** Przedziały i ich bliźniaki, najpierw wszystkie pierwsze. */
  private cabins: Cabin[] = [];
  private twins: (Cabin | undefined)[] = [];
  private cast: readonly number[] = [];
  /** O ile przedział jest jeszcze odsunięty od miejsca, na które się zsuwa. */
  private slide: number[] = [];
  private spots: number[] = [];
  /** Ile wody idzie grodzią po prawej stronie każdego: w prawo dodatnie, w lewo ujemne. */
  private flow: number[] = [];
  private size = { width: 1, height: 1 };
  private seen = '';
  private middle = 0;
  private wide: number = VIEW.inside[0];
  private aim: number = VIEW.inside[1];
  /** O ile dłuższy był okręt, zanim odpadł przedział. Gaśnie razem ze zsuwaniem. */
  private gap = 0;
  private around = 0;
  /** Chwila, w której zalany przedział już spada, a reszta jeszcze się nie zsuwa. */
  private hold = 0;
  private quake = 0;
  private bang = 9;
  private bangAt = 0;
  private drip = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(LOOK.sea[1]);
    this.scene.fog = new THREE.Fog(LOOK.sea[1], 46, 90);
    this.sun.position.set(-4, 9, 12);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.03;
    Object.assign(this.sun.shadow.camera, { left: -12, right: 12, top: 8, bottom: -7, near: 1, far: 34 });
    this.quality = new Quality(this.renderer, [this.sun]);
    this.bitMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ emissive: '#2b5a66', emissiveIntensity: 0.5 }), BITS);
    this.bitMesh.frustumCulled = false;
    this.flash.visible = false;
    this.models.charge.visible = false;
    this.scene.add(this.sun, this.sun.target, new THREE.HemisphereLight('#dff3f2', '#4b5f5c', 1.55), this.sea, this.flash, this.models.charge, this.bitMesh);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  reset(cast: readonly number[], state: SubmarineState, human: number): void {
    this.art.refresh();
    for (const cabin of [...this.cabins, ...this.twins]) if (cabin) this.scene.remove(cabin.root, cabin.man);
    this.cast = cast;
    this.cabins = cast.map((_, id) => this.cabin(id));
    this.twins = [];
    this.bits.length = 0;
    this.quake = 0;
    this.bang = 9;
    this.setUp(state);
    this.middle = state.order.indexOf(Math.max(0, human)) * W + W / 2;
  }

  /** Nowa runda: wszyscy siadają od nowa. */
  private setUp(state: SubmarineState): void {
    this.slide = this.cabins.map(() => 0);
    this.spots = this.cabins.map(() => 0);
    this.flow = this.cabins.map(() => 0);
    this.seen = state.order.join();
    [this.wide, this.aim] = VIEW.inside;
    this.gap = 0;
    this.around = state.order.length * W;
    for (const cabin of [...this.cabins, ...this.twins]) if (cabin) Object.assign(cabin, { sunk: -1, tilt: 0, spin: 0, fall: { x: 0, y: 0, tilt: 0 } });
  }

  private cabin(id: number): Cabin {
    const { models } = this;
    const root = roomModel(id % KINDS);
    const figure = new Figure(this.art, this.cast[id]!, false);
    const man = new THREE.Group();
    man.add(figure.root);
    const gear = diverModel();
    figure.root.add(gear.helmet);
    gear.drill.position.set(0, 0.95, 0.62);
    figure.root.add(gear.drill);
    gear.helmet.visible = gear.drill.visible = false;

    const front = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.3, 1, WAVES, 1), WATER);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.3, 1, WAVES, 1), SURFACE);
    front.frustumCulled = top.frustumCulled = false;
    front.renderOrder = 4;
    top.renderOrder = 3;
    root.add(front, top);

    const holes = SPOTS.map((x, i): Hole => {
      const spot = new THREE.Group();
      spot.position.set(x, ROOM.holes[i]!, -D / 2 + 0.03);
      const mark = models.hole.clone();
      const jet = models.jet.clone();
      // Strumień odchyla się w stronę środka, żeby nie chować się za grodzią.
      jet.scale.x = x < W / 2 ? 1 : -1;
      spot.add(mark, jet);
      root.add(spot);
      return { root: spot, mark, jet, patch: null, item: -1, state: 0, pop: 0 };
    });
    const pumps = [0, 1].map((side) => {
      const pump = { ...pumpModel(), swing: 9 };
      pump.root.position.set(side ? W - 0.38 : 0.38, 0, 0.1);
      if (side) pump.root.rotation.y = Math.PI;
      root.add(pump.root);
      return pump;
    }) as [PumpView, PumpView];
    const valve = valveModel();
    valve.pipe.position.set(W / 2, 0, -D / 2 + 0.34);
    valve.wheel.position.set(W / 2, 1.25, -D / 2 + 0.47);
    root.add(valve.pipe, valve.wheel);
    // Czerwone krążki na rurach, gdy zawór jest zakręcony.
    const shut = [0, 1].map((side) => {
      const plate = new THREE.Mesh(new THREE.CircleGeometry(0.42, 8).rotateZ(Math.PI / 8), new THREE.MeshBasicMaterial({ color: LOOK.red }));
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.13), new THREE.MeshBasicMaterial({ color: LOOK.white }));
      bar.position.z = 0.01;
      plate.add(bar);
      plate.position.set(side ? W - 0.1 : 0.1, 1.5, D / 2 + 0.16);
      plate.visible = false;
      root.add(plate);
      return plate;
    });
    const arrows = [0, 1, 2].map(() => {
      const arrow = new THREE.Mesh(models.arrow.geometry, (models.arrow.material as THREE.MeshBasicMaterial).clone());
      arrow.renderOrder = 6;
      arrow.visible = false;
      root.add(arrow);
      return arrow;
    });
    this.scene.add(root, man);
    return { id, root, figure, man, gear, wave: { front, top, level: 0.06, slosh: 0 }, holes, pumps, valve: valve.wheel, shut, arrows, yaw: 0, tilt: 0, sunk: -1, spin: 0, fall: { x: 0, y: 0, tilt: 0 } };
  }

  private both(id: number): Cabin[] {
    return [this.cabins[id]!, this.twins[id]].filter((c) => !!c);
  }

  onEvents(events: readonly GameEvent[], state: SubmarineState, human: number): void {
    for (const e of events) {
      if (e.type === 'seats') this.setUp(state);
      if (e.type === 'stroke') {
        for (const cabin of this.both(e.player)) cabin.pumps[e.side as 0 | 1].swing = 0;
        if (e.dry) continue;
        const left = e.side ? e.player : e.on;
        const push = (0.5 + e.combo * 0.18) * (e.how ? 1 : 0.3);
        this.flow[left] = clamp(this.flow[left]! + (e.side ? push : -push), -1.6, 1.6);
        for (const cabin of this.both(e.on)) cabin.wave.slosh = Math.min(1, cabin.wave.slosh + 0.16);
        this.splash(e.on, e.side ? 0.35 : W - 0.35, 0.6, e.how === 2 ? 7 : 3);
      }
      if (e.type === 'return') {
        this.splash(e.on, e.side ? W - 0.6 : 0.6, 1.3, 26);
        for (const cabin of this.both(e.on)) cabin.wave.slosh = 1;
        if (e.on === human) this.quake = Math.max(this.quake, 0.5);
      }
      if (e.type === 'leak') {
        for (const cabin of this.both(e.on)) cabin.holes[e.spot]!.pop = 1;
        this.splash(e.on, SPOTS[e.spot]!, ROOM.holes[e.spot]!, 14);
      }
      if (e.type === 'patch' || e.type === 'tight') for (const cabin of this.both(e.player)) cabin.holes[e.spot]!.pop = 1;
      if (e.type === 'jam') this.steam(e.player, e.side ? W - 0.4 : 0.4, 1.2, 12);
      if (e.type === 'boom') {
        this.bang = 0;
        this.bangAt = e.on;
        this.quake = Math.max(this.quake, e.on === human ? 1 : 0.45);
        for (const cabin of [...this.cabins, ...this.twins]) if (cabin) cabin.wave.slosh = Math.max(cabin.wave.slosh, cabin.id === e.on ? 1 : 0.5);
      }
      if (e.type === 'drown') {
        for (const cabin of this.both(e.on)) {
          cabin.sunk = 0;
          cabin.fall = { x: cabin.root.position.x, y: 0, tilt: 0 };
        }
        this.bubbles(this.cabins[e.on]!.root.position.x + W / 2, H, 34);
        if (e.on === human) this.quake = 1;
      }
      if (e.type === 'bonk') this.quake = Math.max(this.quake, e.player === human || e.on === human ? 0.4 : 0);
    }
  }

  private add(bit: Omit<Bit, 'color'>, color: string): void {
    if (this.bits.length >= BITS) this.bits.shift();
    this.bits.push({ ...bit, color: new THREE.Color(color) });
  }
  private splash(id: number, x: number, y: number, count: number): void {
    const at = this.cabins[id]!.root.position;
    for (let i = 0; i < count; i++) this.add({ x: at.x + x, y: at.y + y, z: 0.3 + Math.random() * 0.7, vx: (Math.random() - 0.5) * 3.4, vy: 0.5 + Math.random() * 3, vz: Math.random(), life: 0.5 + Math.random() * 0.4, size: 0.03 + Math.random() * 0.055, rise: -10 }, i % 3 ? LOOK.surface : LOOK.foam);
  }
  private steam(id: number, x: number, y: number, count: number): void {
    const at = this.cabins[id]!.root.position;
    for (let i = 0; i < count; i++) this.add({ x: at.x + x, y: at.y + y, z: 0.4 + Math.random() * 0.5, vx: (Math.random() - 0.5) * 0.9, vy: 0.7 + Math.random(), vz: 0, life: 0.7 + Math.random() * 0.7, size: 0.1 + Math.random() * 0.12, rise: 0.4 }, LOOK.white);
  }
  private bubbles(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) this.add({ x: x + (Math.random() - 0.5) * 3, y: y + Math.random(), z: -0.5 + Math.random() * 2, vx: (Math.random() - 0.5) * 1.6, vy: 1.5 + Math.random() * 3, vz: 0, life: 1 + Math.random() * 1.4, size: 0.04 + Math.random() * 0.1, rise: 1.2 }, LOOK.foam);
  }

  private project(v: THREE.Vector3): Spot {
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height };
  }
  /** Punkt w czyimś przedziale na ekranie. */
  at(id: number, x: number, y: number): Spot {
    const { position } = this.cabins[id]!.root;
    return this.project(V.set(position.x + x, position.y + y, 0.5));
  }
  /** Nad głową generała, także tego w skafandrze. */
  crown(id: number): Spot & { on: boolean } {
    const [first, twin] = this.both(id);
    const half = this.wide / 2;
    const man = (twin?.man.visible && Math.abs(first!.man.position.x) > half ? twin : first!).man;
    const spot = this.project(V.set(man.position.x, man.position.y + 2.5, man.position.z));
    return { ...spot, on: man.visible && spot.x > -60 && spot.x < this.size.width + 60 };
  }
  /** Czy właśnie leci z wyrzutni. */
  launched(id: number): boolean {
    return this.cabins[id]!.sunk < 1.5;
  }

  render({ state, alpha, time, dt, eye }: Look<SubmarineState>): void {
    const tick = state.tick + (state.phase === 'over' ? 0 : alpha);
    this.seat(state, eye, time, dt);
    for (const cabin of this.cabins) this.paint(cabin, state, tick, time, dt, eye);
    for (const cabin of this.twins) if (cabin) this.paint(cabin, state, tick, time, dt, eye);
    this.flow = this.flow.map((v) => v * Math.exp(-dt * 1.5));
    this.charge(state, tick, dt);
    this.fleck(dt);
    this.shoot(time, dt);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  /** Rozstawia przedziały tak, żeby własny albo ten pod nurkiem był pośrodku. */
  private seat(state: SubmarineState, eye: number, time: number, dt: number): void {
    const { order, players } = state;
    const around = Math.max(1, order.length) * W;
    const own = eye >= 0 ? players[eye]! : null;
    const want = own && !own.out ? order.indexOf(eye) * W + W / 2 : own ? own.x : (time / 1400) % around;
    const key = order.join();
    const changed = key !== this.seen;
    this.seen = key;
    // Własny przedział stoi w miejscu, a za nurkiem kamera płynie.
    this.middle = own && !own.out ? want : this.middle + wrap(want - this.middle, around) * (changed ? 1 : soft(dt, 5));
    const [view, aim] = own?.out || !own ? VIEW.diver : players.some((p) => p.out) ? VIEW.above : VIEW.inside;
    this.aim += (aim - this.aim) * soft(dt, 2.4);
    // Przy dwóch przedziałach sąsiad jest po obu stronach, a szerszy kadr pokazałby też drugi raz własny.
    this.wide += ((order.length < 2 ? view : Math.min(view, around * 2 - W)) - this.wide) * soft(dt, 2.4);
    const before = this.around;
    this.around = around;
    if (changed) this.gap = before - around;
    if (!this.hold) this.gap *= Math.exp(-dt * 4);
    this.hold = changed ? 0.45 : Math.max(0, this.hold - dt);
    order.forEach((id, slot) => {
      const at = wrap(slot * W + W / 2 - this.middle, around);
      if (changed) {
        const jump = wrap(this.spots[id]! + this.slide[id]! - at, before);
        this.slide[id] = Math.abs(jump) < W * 1.6 ? jump : 0;
      }
      if (!this.hold) this.slide[id]! *= Math.exp(-dt * 4);
      this.spots[id] = at;
      const cabin = this.cabins[id]!;
      cabin.root.position.set(at + this.slide[id]! - W / 2, 0, 0);
      cabin.root.rotation.z = 0;
      cabin.root.visible = true;
      // Gdy okręt jest krótszy niż ekran, z drugiej strony widać go jeszcze raz.
      const other = at > 0 ? at - around : at + around;
      const needed = order.length > 1 && Math.abs(other) < this.wide / 2 + W / 2 + 0.5;
      if (needed && !this.twins[id]) this.twins[id] = this.cabin(id);
      const twin = this.twins[id];
      if (!twin) return;
      twin.root.visible = twin.man.visible = needed;
      twin.root.position.set(other + this.slide[id]! + Math.sign(other - at) * this.gap - W / 2, 0, 0);
      twin.root.rotation.z = 0;
    });
  }

  private paint(cabin: Cabin, state: SubmarineState, tick: number, time: number, dt: number, eye: number): void {
    const { id, root, wave } = cabin;
    const p = state.players[id]!;
    const twin = this.twins[id] === cabin;
    const aboard = state.order.includes(id);
    if (aboard && !root.visible) return;
    const near = Math.abs(root.position.x + W / 2) < this.wide / 2 + W;
    if (!aboard) {
      // Zalany przedział odpada i idzie na dno.
      if (cabin.sunk < 0) cabin.sunk = 99;
      cabin.sunk += dt;
      const t = cabin.sunk;
      root.visible = t < 4;
      root.position.set(cabin.fall.x, -2.1 * t * t, -Math.min(3.6, t * 7));
      root.rotation.z = (id % 2 ? 1 : -1) * t * 0.14;
      if (root.visible && Math.random() < dt * 14) this.bubbles(root.position.x + Math.random() * W, root.position.y + H, 1);
    } else if (!near) {
      root.visible = cabin.man.visible = false;
      return;
    }
    if (root.visible) {
      wave.level += ((aboard ? p.water : 1) - wave.level) * soft(dt, 7);
      wave.slosh *= Math.exp(-dt * 0.9);
      this.flood(wave, time + id * 700);
      this.machines(cabin, state, tick, time, dt, eye);
    }
    if (twin && !aboard) cabin.man.visible = false;
    else if (p.out) this.swim(cabin, state, tick, time, dt);
    else this.walk(cabin, state, tick, time, dt);
  }

  private flood({ front, top, level, slosh }: Wave, time: number): void {
    const y = (x: number) => Math.min(H - 0.01, level * H + (this.calm ? 0 : Math.sin(x * 2.1 + time / 420) * (0.018 + slosh * 0.07) + Math.sin(x * 0.9 - time / 300) * (0.012 + slosh * 0.11)));
    const a = front.geometry.getAttribute('position') as THREE.BufferAttribute;
    const b = top.geometry.getAttribute('position') as THREE.BufferAttribute;
    const n = WAVES + 1;
    for (let i = 0; i < n; i++) {
      const x = 0.15 + (i / WAVES) * (W - 0.3);
      const h = y(x);
      a.setXYZ(i, x, h, D / 2 - 0.02);
      a.setXYZ(n + i, x, 0.01, D / 2 - 0.02);
      b.setXYZ(i, x, h, -D / 2 + 0.01);
      b.setXYZ(n + i, x, h, D / 2 - 0.02);
    }
    a.needsUpdate = b.needsUpdate = true;
  }

  private machines(cabin: Cabin, state: SubmarineState, tick: number, time: number, dt: number, eye: number): void {
    const { id, root, wave, holes, pumps, valve, arrows, shut } = cabin;
    const p = state.players[id]!;
    const lift = liftOf(cabin.wave.level);
    holes.forEach((hole, i) => {
      const now = p.holes[i]!;
      hole.pop = Math.max(0, hole.pop - dt * 4);
      if (now.state !== hole.state || (now.state === 2 && now.item !== hole.item)) {
        hole.state = now.state;
        hole.item = now.item;
        if (hole.patch) hole.root.remove(hole.patch);
        hole.patch = now.state === 2 ? this.models.patches[now.item]!.clone() : null;
        if (hole.patch) hole.root.add(hole.patch);
      }
      hole.root.visible = now.state > 0;
      hole.mark.visible = hole.jet.visible = now.state === 1;
      const gush = this.calm ? 0 : Math.sin(time / 46 + i) * 0.1;
      // Strumień kończy się na wodzie, a dziura pod wodą już nie chlapie.
      const drop = ROOM.holes[i]! - wave.level * H;
      hole.jet.visible &&= drop > 0.12;
      hole.jet.scale.y = drop / 2.6;
      hole.jet.scale.z = (1 + gush) * Math.min(1, 0.4 + drop * 0.5);
      if (hole.jet.visible && Math.random() < dt * 16) this.splash(id, SPOTS[i]! + hole.jet.scale.x * 0.46, wave.level * H, 1);
      if (hole.mark.visible && !hole.jet.visible && Math.random() < dt * 5) this.bubbles(root.position.x + SPOTS[i]! - 0.5 + Math.random(), wave.level * H - 0.6, 1);
      if (hole.patch) {
        const loose = isLoose(now, tick);
        hole.patch.scale.setScalar(1.1 + hole.pop * 0.5);
        hole.patch.rotation.z = loose ? Math.sin(time / 34) * 0.2 : 0;
        hole.patch.position.z = loose ? 0.05 + Math.abs(Math.sin(time / 51)) * 0.12 : 0;
      }
    });
    pumps.forEach((pump, side) => {
      const unit = p.pumps[side]!;
      const jammed = unit.jam > tick;
      pump.swing += dt;
      pump.root.position.y = lift;
      pump.lever.rotation.z = jammed ? 0.42 + Math.sin(time / 30) * 0.03 : -0.42 * Math.cos(Math.min(1, pump.swing * 3.6) * Math.PI * 2) * (pump.swing < 0.28 ? 1 : 0.55);
      (pump.hot.material as THREE.MeshBasicMaterial).opacity = jammed ? 0.85 : clamp((unit.heat - 0.35) * 1.15) * 0.8;
      if ((jammed || unit.heat > 0.85) && Math.random() < dt * 9) this.steam(id, side ? W - 0.4 : 0.4, 1.1 + lift, 1);
    });
    const closed = p.shutUntil > tick;
    valve.position.y = 1.25 + lift;
    valve.rotation.z += (closed ? 14 : 0) * dt;
    valve.scale.setScalar(closed ? 1.25 : 1);
    for (const plate of shut) plate.visible = closed;
    // Strzałki na prawej grodzi: czerwone, gdy woda idzie do gracza, złote, gdy od niego.
    const flow = this.flow[id]!;
    const rival = state.order[(state.order.indexOf(id) + 1) % Math.max(1, state.order.length)]!;
    const inward = (flow > 0 && rival === eye) || (flow < 0 && id === eye);
    const outward = (flow > 0 && id === eye) || (flow < 0 && rival === eye);
    arrows.forEach((arrow, i) => {
      const power = Math.abs(flow);
      arrow.visible = power > 0.12 && state.phase === 'flood' && state.order.length > 1 && !closed;
      const t = ((time / 620 + i / 3) % 1) - 0.5;
      const way = Math.sign(flow) || 1;
      arrow.position.set(W + t * 1.9 * way, 2.5, D / 2 + 0.25);
      arrow.scale.set(way * (0.55 + Math.min(1, power) * 0.55), 0.55 + Math.min(1, power) * 0.55, 1);
      const paint = arrow.material as THREE.MeshBasicMaterial;
      paint.side = THREE.DoubleSide;
      paint.color.set(inward ? '#ff4b3a' : outward ? LOOK.gold : LOOK.foam);
      paint.opacity = clamp(1 - Math.abs(t) * 2) * (inward || outward ? 1 : 0.7);
    });
  }

  private walk(cabin: Cabin, state: SubmarineState, tick: number, time: number, dt: number): void {
    const { id, figure, man, gear } = cabin;
    const p = state.players[id]!;
    const dazed = p.stun > tick && state.phase === 'flood';
    const speed = Math.abs(p.vx) * 60;
    const walking = speed > 0.5;
    const pumping = !walking && inRhythm(p, p.side, tick) && Math.abs(p.x - RULES.pumps[p.side]!) < RULES.reach;
    const patching = !walking && p.work > 0;
    const celebrate = state.phase === 'sunk' && p.rank === 1;
    // Przy łataniu stoi tyłem, przy pompie bokiem, a tak to zawsze trochę twarzą do widza.
    const yaw = patching ? Math.PI : pumping ? (p.side ? 1 : -1) * 1.25 : walking ? p.face * 1.15 : p.face * 0.35;
    cabin.yaw += (yaw - cabin.yaw) * soft(dt, 14);
    gear.helmet.visible = gear.drill.visible = false;
    man.visible = true;
    const lift = liftOf(cabin.wave.level);
    const bob = lift > 0.05 && !this.calm ? Math.sin(time / 420 + id) * 0.05 : 0;
    const since = pumping ? (tick - p.strokeAt) / 60 : 9;
    const dip = pumping ? Math.max(0, 1 - since * 3.4) : 0;
    const joy = celebrate ? Math.abs(Math.sin(time / 170)) * 0.3 : 0;
    man.position.set(cabin.root.position.x + standAt(p.x), lift + bob - dip * 0.1 + joy, 0.5);
    man.rotation.set(0, 0, 0);
    // Pompę dociska oburącz, a łatę przybija nad głową.
    const knock = this.calm ? 0 : Math.sin(time / 60) * 0.07;
    const hands = celebrate ? cheer(time / 1000, this.calm) : pumping ? pair(0.2, 1.3 - dip * 0.34, 0.78) : patching ? ([{ x: -0.26, y: 1.66 + knock, z: 0.56 }, { x: 0.28, y: 1.5, z: 0.6 }] as const) : undefined;
    figure.pose({ hands, mood: celebrate ? { kind: 'joy' } : cabin.wave.level > 1.05 ? { kind: 'fear' } : pumping ? { kind: 'anger', power: 0.7 } : undefined, loaded: false, calm: this.calm, stunLeft: dazed ? p.stun - tick : 0, speed: walking ? speed : 0, pace: speed * 0.9, sideSpeed: 0, forward: speed, slope: 0, charging: dip > 0.3, stunned: dazed, stack: [], time: time + id * 300, dt });
    figure.root.rotation.set(0, cabin.yaw, 0);
  }

  /** Skafander: najpierw wylot z wyrzutni, potem spacer po kadłubie. */
  private swim(cabin: Cabin, state: SubmarineState, tick: number, time: number, dt: number): void {
    const { id, figure, man, gear } = cabin;
    const p = state.players[id]!;
    const around = Math.max(1, state.order.length) * W;
    const x = wrap(p.x - this.middle, around);
    const shot = clamp(cabin.sunk / 1.5);
    const dazed = p.stun > tick;
    const speed = Math.abs(p.vx) * 60;
    const moving = speed > 0.6;
    const drilling = p.work > 0;
    gear.helmet.visible = true;
    gear.drill.visible = shot >= 1;
    man.visible = Math.abs(x) < this.wide / 2 + 2 && cabin.sunk < 90 && state.phase !== 'seats';
    cabin.sunk += cabin.root.visible ? 0 : dt;
    const from = cabin.fall.x + W / 2;
    // Nurkowie, którzy stanęli w jednym miejscu, nie wchodzą w siebie.
    const row = (id % 3) * 0.42;
    const arc = Math.sin(shot * Math.PI) * 1.3;
    const hover = moving ? 0.55 + Math.sin(time / 260 + id) * 0.1 : drilling ? 0.08 : 0.25 + Math.sin(time / 600 + id) * 0.08;
    man.position.set(from + (x - from) * shot * shot, (H * 0.5) * (1 - shot) + (DECK + hover) * shot + arc, 0.55 - row);
    cabin.tilt += ((moving && shot >= 1 ? -p.face * 0.75 : 0) - cabin.tilt) * soft(dt, 7);
    cabin.yaw += ((drilling ? 0 : p.face * (moving ? 1.3 : 0.4)) - cabin.yaw) * soft(dt, 9);
    man.rotation.set(0, 0, shot < 1 ? cabin.sunk * 9 : cabin.tilt + (dazed && !this.calm ? Math.sin(time / 90) * 0.3 : 0) + (drilling && !this.calm ? Math.sin(time / 22) * 0.025 : 0));
    const grip = drilling ? 0.62 : 0.95;
    figure.pose({ hands: pair(0.3, grip + 0.16, 0.74), loaded: false, calm: this.calm, speed: moving ? speed : 0, pace: 3, sideSpeed: 0, forward: speed, slope: 0, charging: false, stunned: dazed, bare: true, stack: [], time: time + id * 300, dt });
    figure.root.rotation.set(0, cabin.yaw, 0);
    gear.drill.position.y = grip;
    gear.bit.rotation.y += dt * (drilling ? 26 : 1);
    if (drilling && Math.random() < dt * 24) this.add({ x: man.position.x, y: DECK, z: man.position.z + 0.6, vx: (Math.random() - 0.5) * 4, vy: 1 + Math.random() * 2.5, vz: 0.5, life: 0.35, size: 0.04, rise: -8 }, LOOK.gold);
    if (man.visible && Math.random() < dt * 2.2) this.bubbles(man.position.x, man.position.y + 1.6, 1);
  }

  /** Beczka opada na tego, kto ma najsuszej. */
  private charge(state: SubmarineState, tick: number, dt: number): void {
    const barrel = this.models.charge;
    const left = toCharge(state) < 0 ? -1 : toCharge(state) - (tick - state.tick);
    barrel.visible = left >= 0 && left < 110 && state.order.length > 1;
    if (barrel.visible) {
      const at = this.cabins[driest(state)]!.root.position.x + W / 2;
      barrel.position.x += (at - barrel.position.x) * (barrel.position.y > 14 ? 1 : soft(dt, 6));
      barrel.position.y = DECK + 0.4 + left * 0.085;
      barrel.position.z = 0.1;
      barrel.rotation.z = Math.sin(left * 0.06) * 0.35;
      if (Math.random() < dt * 20) this.bubbles(barrel.position.x, barrel.position.y, 1);
    } else barrel.position.y = 99;
    this.bang += dt;
    this.flash.visible = this.bang < 0.34;
    if (!this.flash.visible) return;
    if (this.bang <= dt * 1.5) this.bubbles(this.cabins[this.bangAt]!.root.position.x + W / 2, DECK, 40);
    this.flash.position.set(this.cabins[this.bangAt]!.root.position.x + W / 2, DECK + 0.3, 0.4);
    this.flash.scale.setScalar(0.6 + this.bang * 6);
    (this.flash.material as THREE.MeshBasicMaterial).opacity = clamp(1 - this.bang * 3) * 0.9;
  }

  private fleck(dt: number): void {
    // Bąbelki uciekają z kadłuba przez cały czas.
    this.drip += dt;
    if (this.drip > 0.35) {
      this.drip = 0;
      this.bubbles((Math.random() - 0.5) * this.wide, DECK - 0.4, 1);
    }
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]!;
      b.life -= dt;
      if (b.life <= 0) {
        this.bits.splice(i, 1);
        continue;
      }
      b.vy += b.rise * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
    }
    for (let i = 0; i < BITS; i++) {
      const b = this.bits[i];
      dummy.position.set(b?.x ?? 0, b?.y ?? 0, b?.z ?? 0);
      dummy.scale.setScalar(b ? b.size * Math.min(1, b.life * 4) : 0);
      dummy.updateMatrix();
      this.bitMesh.setMatrixAt(i, dummy.matrix);
      if (b) this.bitMesh.setColorAt(i, b.color);
    }
    this.bitMesh.instanceMatrix.needsUpdate = true;
    if (this.bitMesh.instanceColor) this.bitMesh.instanceColor.needsUpdate = true;
  }

  private shoot(time: number, dt: number): void {
    const { width, height } = this.size;
    const aspect = width / height;
    this.quake = Math.max(0, this.quake - dt * 2.2);
    const { aim } = this;
    const tall = this.wide / aspect;
    const far = tall / 2 / Math.tan(((FOV / 2) * Math.PI) / 180) + D / 2;
    const jolt = this.calm ? 0 : this.quake * this.quake * 0.22;
    const sway = this.calm ? 0 : Math.sin(time / 2600) * 0.12;
    this.camera.aspect = aspect;
    this.camera.position.set(sway + Math.sin(time / 17) * jolt, aim + 1.5 + Math.cos(time / 13) * jolt, far);
    this.camera.lookAt(sway * 0.6, aim, 0);
    this.camera.updateProjectionMatrix();
    this.sea.position.x = -wrap(this.middle * 0.25, 40);
    this.scene.updateMatrixWorld();
  }
}
