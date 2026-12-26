import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Art, photos } from '../../ui/figure.ts';
import { HEAD_TOP } from '../../ui/model.ts';
import { glow } from '../../ui/yard.ts';
import { CHASE, LOOK } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { VEHICLES } from '../data/vehicles.ts';
import { groundAt, pointAt } from '../sim/track.ts';
import type { GameEvent, Racer, RallyState, Track } from '../sim/types.ts';
import { buildScenery, RAMP, skyTexture, type Scenery } from './scenery.ts';
import { driverMesh, hookModel, rocketModel, soupModel, vehicleModel, type VehicleModel } from './vehicles.ts';

type Spot3 = { x: number; y: number; hx: number; hy: number; z: number };
export type Positions = { racers: Spot3[]; shells: Map<number, { x: number; y: number }> };
export const positionsOf = (state: RallyState): Positions => ({
  racers: state.racers.map(({ x, y, hx, hy, z }) => ({ x, y, hx, hy, z })),
  shells: new Map(state.shells.map((s) => [s.id, { x: s.x, y: s.y }])),
});

export type Frame = {
  state: RallyState;
  previous: Positions;
  alpha: number;
  time: number;
  dt: number;
  /** Czyimi oczami patrzymy. -1 w menu, wtedy kamera jedzie za prowadzącym. */
  human: number;
  /** Zwycięzca na ekranie wyników albo -1. */
  winner: number;
  /** Jaka część ekranu z lewej jest zasłonięta panelem. */
  covered: number;
};

/** Punkt na ekranie w pikselach CSS. `shown` mówi, czy jest przed kamerą. */
export type Spot = { x: number; y: number; shown: boolean };

type Car = {
  root: THREE.Group;
  /** Kadłub i kierowca. Bujają się na zawieszeniu. */
  sprung: THREE.Group;
  driver: THREE.Mesh;
  axles: { object: THREE.Object3D; r: number; turns: boolean }[];
  model: VehicleModel | null;
  vehicle: number;
  roll: number;
  pitch: number;
  bounce: number;
  bounceSpeed: number;
  wheel: number;
  lastSpeed: number;
  smoke: number;
  dust: number;
  /** O ile sekund temu zaczął bączka i w którą stronę się kręci. */
  spin: number;
};
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; total: number; size: number; grow: number; fall: number; color: THREE.Color };
type Tracer = { from: THREE.Vector3; to: THREE.Vector3; life: number };

const MAX_BITS = 420;
const MAX_TRACERS = 24;
const TRACER_LIFE = 0.09;
const SUN_FROM = new THREE.Vector3(-30, 24, 16);
/** Z tak dużego kwadratu dookoła kamery widać cienie. */
const SHADE = 34;
const DRIVER_SCALE = 0.92;
const UP = new THREE.Vector3(0, 1, 0);

export class World {
  readonly art = new Art();
  private readonly track: Track;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(CHASE.fov, 1, 0.3, 700);
  private readonly sun = new THREE.DirectionalLight(LOOK.sun, 3.4);
  private readonly scenery: Scenery;
  private readonly rockets: THREE.InstancedMesh;
  private readonly hooks: THREE.InstancedMesh;
  private readonly ropes: THREE.InstancedMesh;
  private readonly tracers: THREE.InstancedMesh;
  private readonly soup: THREE.InstancedMesh;
  private readonly dust: THREE.InstancedMesh;
  private readonly blast = glow('#ffb347', 13, 0);
  private cars: Car[] = [];
  private cast: number[] = [];
  private readonly models = new Map<string, VehicleModel>();
  private readonly bits: Bit[] = [];
  private shots: Tracer[] = [];
  private wild = 0;
  private yaw = NaN;
  private shake = 0;
  private covered = 0;
  private lift = 0;
  private readonly eye = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  private size = { width: 1, height: 1 };
  private pixelRatio = 1;
  private slowTime = 0;
  private readonly dummy = new THREE.Object3D();
  calm = false;

  constructor(canvas: HTMLCanvasElement, track: Track) {
    this.track = track;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = skyTexture();
    this.scene.fog = new THREE.Fog(LOOK.haze, 70, 330);

    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.05;
    sun.shadow.bias = -0.0006;
    Object.assign(sun.shadow.camera, { left: -SHADE, right: SHADE, top: SHADE, bottom: -SHADE, near: 1, far: 110 });
    const disc = glow('#ffe0a8', 120, 0.9);
    disc.position.copy(SUN_FROM).normalize().multiplyScalar(420).setY(52);
    this.scene.add(sun, sun.target, new THREE.HemisphereLight('#ffe0c8', '#6b6a4a', 1.75), disc);

    this.scenery = buildScenery(track);
    this.scene.add(this.scenery.root, this.blast);

    const many = (source: THREE.Mesh, count: number) => {
      const mesh = new THREE.InstancedMesh(source.geometry as THREE.BufferGeometry, source.material as THREE.Material, count);
      mesh.castShadow = source.castShadow;
      mesh.receiveShadow = source.receiveShadow;
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.scene.add(mesh);
      return mesh;
    };
    this.rockets = many(rocketModel(), 16);
    this.hooks = many(hookModel(), 16);
    this.soup = many(soupModel(), 60);
    this.soup.castShadow = false;
    const rope = new THREE.CylinderGeometry(0.045, 0.045, 1, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    this.ropes = many(new THREE.Mesh(rope, new THREE.MeshLambertMaterial({ color: '#3a3431' })), 16);
    const streak = new THREE.BoxGeometry(0.07, 0.07, 1).translate(0, 0, 0.5);
    this.tracers = many(new THREE.Mesh(streak, new THREE.MeshBasicMaterial({ color: '#ffe9a0', fog: false })), MAX_TRACERS);
    this.dust = many(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.1, transparent: true, opacity: 0.62, depthWrite: false })), MAX_BITS);
    this.dust.setColorAt(0, new THREE.Color());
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

  /** Pojazd w barwach generała. Raz zbudowany zostaje w pamięci. */
  private modelOf(vehicle: number, general: number): VehicleModel {
    const { uniform, trim } = GENERALS[general]!;
    const { key } = VEHICLES[vehicle]!;
    const name = `${key} ${uniform} ${trim}`;
    let model = this.models.get(name);
    if (!model) this.models.set(name, (model = vehicleModel(key, uniform, trim)));
    return model;
  }

  /** Zdjęcia wszystkich pojazdów w barwach generała, do garażu i wyników. */
  portraits(general: number): string[] {
    return photos((shoot) => VEHICLES.map((_, vehicle) => {
      const root = new THREE.Group();
      this.dress(root, this.modelOf(vehicle, general), driverMesh(this.art, general));
      root.rotation.y = 0.72;
      return shoot(root, 260, 190, new THREE.Vector3(0, 3.6, 13), new THREE.Vector3(0, 1.45, 0));
    }));
  }

  private dress(root: THREE.Group, model: VehicleModel, driver: THREE.Mesh): Pick<Car, 'sprung' | 'axles'> {
    const sprung = new THREE.Group();
    driver.position.set(...model.seat);
    driver.scale.setScalar(DRIVER_SCALE);
    sprung.add(model.body.clone(), driver);
    const axles = model.axles.map(({ mesh, z, r, turns }) => {
      const object = mesh.clone();
      object.position.set(0, r, z);
      object.rotation.order = 'YXZ';
      return { object, r, turns };
    });
    root.add(sprung, ...axles.map((a) => a.object));
    return { sprung, axles };
  }

  reset(cast: readonly number[]): void {
    if (this.art.refresh()) this.models.clear();
    for (const car of this.cars) {
      this.scene.remove(car.root);
      car.driver.geometry.dispose();
    }
    this.cast = [...cast];
    this.cars = cast.map((general) => {
      const root = new THREE.Group();
      root.rotation.order = 'YXZ';
      this.scene.add(root);
      return { root, sprung: new THREE.Group(), driver: driverMesh(this.art, general), axles: [], model: null, vehicle: -1, roll: 0, pitch: 0, bounce: 0, bounceSpeed: 0, wheel: 0, lastSpeed: 0, smoke: 0, dust: 0, spin: 1 };
    });
    this.bits.length = 0;
    this.shots = [];
    this.yaw = NaN;
    this.shake = this.wild = this.lift = 0;
  }

  private change(car: Car, vehicle: number, player: number): void {
    car.vehicle = vehicle;
    car.model = this.modelOf(vehicle, this.cast[player]!);
    car.root.clear();
    Object.assign(car, this.dress(car.root, car.model, car.driver));
  }

  private project(p: THREE.Vector3): Spot {
    const shown = p.clone().sub(this.camera.position).dot(this.camera.getWorldDirection(new THREE.Vector3())) > 1;
    p.project(this.camera);
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height, shown };
  }

  /** Miejsce nad głową kierowcy i jego odległość od kamery. */
  overHead(player: number): Spot & { far: number } {
    const car = this.cars[player]!;
    const at = car.root.position.clone();
    at.y += (car.model?.seat[1] ?? 0) + (HEAD_TOP + 0.55) * DRIVER_SCALE;
    const far = at.distanceTo(this.camera.position);
    return { ...this.project(at), far };
  }

  /** Miejsce na pojeździe w układzie świata. */
  private on(player: number, offset: readonly [number, number, number]): THREE.Vector3 {
    return new THREE.Vector3(...offset).applyMatrix4(this.cars[player]!.root.matrixWorld);
  }

  onEvents(events: readonly GameEvent[], state: RallyState, human: number): void {
    for (const e of events) {
      if (e.type === 'shot') {
        const car = this.cars[e.player]!;
        if (!car.model) continue;
        const from = this.on(e.player, car.model.muzzle);
        const r = state.racers[e.player]!;
        const victim = state.racers[e.victim];
        const wide = () => (Math.random() - 0.5) * 0.7;
        const to = victim ? new THREE.Vector3(victim.x + wide(), 0.9 + wide(), victim.y + wide()) : new THREE.Vector3(r.x + r.hx * RULES.gun.range + wide() * 3, 0.5, r.y + r.hy * RULES.gun.range + wide() * 3);
        this.shots.push({ from, to, life: TRACER_LIFE });
        if (this.shots.length > MAX_TRACERS) this.shots.shift();
        this.puff(from, 1.4, '#ffd98a', 0.14, 0.2);
        for (let i = 0; i < (e.armour ? 4 : 2); i++) this.puff(to, e.armour ? 7 : 3, e.armour ? '#ffe9a0' : '#8f8a92', 0.3, 0.09);
        if (e.victim === human) this.shake = Math.max(this.shake, 0.06);
      }
      if (e.type === 'rocket') for (let i = 0; i < 12; i++) this.puff(this.on(e.player, this.cars[e.player]!.model!.muzzle), 4, i % 2 ? '#e8ddd0' : '#ffb347', 0.6, 0.35);
      if (e.type === 'boom') {
        const at = new THREE.Vector3(e.x, 0.8, e.y);
        const wide = () => (Math.random() - 0.5) * 2.4;
        // Najpierw ogień, a z niego dym, który jeszcze chwilę wisi nad drogą.
        for (let i = 0; i < 34; i++) this.puff(new THREE.Vector3(at.x + wide(), 0.9 + Math.random() * 1.2, at.z + wide()), 13, LOOK.fire[i % 3]!, 0.6, 0.5);
        for (let i = 0; i < 16; i++) this.puff(new THREE.Vector3(at.x + wide(), 1 + Math.random(), at.z + wide()), 5, i % 2 ? '#4a4048' : '#6b5f63', 1.3, 0.6, 0.9, -1.2);
        this.blast.position.copy(at).setY(1.6);
        this.blast.material.opacity = 1;
        this.shake = Math.max(this.shake, 0.55 * this.near(at));
      }
      if (e.type === 'spin') {
        const r = state.racers[e.player]!;
        this.cars[e.player]!.spin = 0;
        const paint = e.cause === 'soup' ? LOOK.soup : e.cause === 'gun' ? '#37333b' : '#d9c4a4';
        for (let i = 0; i < 18; i++) this.puff(new THREE.Vector3(r.x + (Math.random() - 0.5) * 2, 0.4, r.y + (Math.random() - 0.5) * 2), 6, i % 4 ? paint : '#fff4d6', 0.7, 0.3);
        if (e.player === human) this.shake = Math.max(this.shake, 0.35);
        this.wild = 1;
      }
      if (e.type === 'land') {
        const car = this.cars[e.player]!;
        car.bounceSpeed -= e.speed * 0.5;
        const r = state.racers[e.player]!;
        for (let i = 0; i < 10; i++) this.puff(new THREE.Vector3(r.x, 0.1, r.y), 4, '#c9a77c', 0.6, 0.3);
        if (e.player === human) this.shake = Math.max(this.shake, e.speed * 0.03);
      }
      if (e.type === 'jump') this.wild = 1;
      if (e.type === 'crash') {
        const r = state.racers[e.player]!;
        const m = this.track.marks[r.at]!;
        const s = Math.sign(r.side);
        for (let i = 0; i < 7; i++) this.puff(new THREE.Vector3(r.x - m.ty * s * 1.4, 0.5, r.y + m.tx * s * 1.4), 3 + e.speed * 0.3, i % 2 ? '#7a6340' : '#8b9448', 0.6, 0.22);
        if (e.player === human) this.shake = Math.max(this.shake, Math.min(0.3, e.speed * 0.03));
      }
      if (e.type === 'bump') {
        const [a, b] = [state.racers[e.player]!, state.racers[e.other]!];
        for (let i = 0; i < 5; i++) this.puff(new THREE.Vector3((a.x + b.x) / 2, 0.9, (a.y + b.y) / 2), 5, '#ffe9a0', 0.25, 0.08);
        if (e.player === human || e.other === human) this.shake = Math.max(this.shake, Math.min(0.25, e.speed * 0.03));
      }
      if (e.type === 'finish') this.confetti();
      if (e.type === 'lap') this.wild = 1;
    }
  }

  /** Od 0 z daleka do 1 z bliska. */
  private near(at: THREE.Vector3): number {
    return Math.max(0, 1 - at.distanceTo(this.camera.position) / 45);
  }

  private confetti(): void {
    const m = this.track.marks[0]!;
    for (let i = 0; i < 50; i++) {
      const side = (Math.random() - 0.5) * 2 * this.track.half;
      this.puff(new THREE.Vector3(m.x - m.ty * side, 5.5, m.y + m.tx * side), 4, ['#ffbf3a', '#c32633', '#f7eedf', '#2f8f50'][i % 4]!, 2.2, 0.13);
    }
  }

  private puff(at: THREE.Vector3, speed: number, color: string, life: number, size: number, grow = 0, fall = 5): void {
    if (this.bits.length >= MAX_BITS) return;
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    const total = life * (0.7 + Math.random() * 0.6);
    this.bits.push({ x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: Math.random() * speed * 0.8, life: total, total, size: size * (0.7 + Math.random() * 0.6), grow, fall, color: new THREE.Color(color) });
  }

  private moveBits(dt: number): void {
    const { dummy } = this;
    dummy.rotation.order = 'XYZ';
    let n = 0;
    for (const b of this.bits) {
      b.life -= dt;
      if (b.life <= 0) continue;
      const drag = Math.exp(-dt * 2.6);
      b.vx *= drag;
      b.vz *= drag;
      b.vy = b.vy * drag - dt * b.fall;
      b.x += b.vx * dt;
      b.y = Math.max(0.05, b.y + b.vy * dt);
      b.z += b.vz * dt;
      b.size += b.grow * dt;
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.total * 90 + b.life * 3, b.total * 50, 0);
      // Tuż przy kamerze obłok zasłoniłby drogę.
      const near = Math.min(1, Math.max(0, (dummy.position.distanceTo(this.camera.position) - 5) / 6));
      dummy.scale.setScalar(near * b.size * Math.sin(Math.min(1, (b.life / b.total) * 1.5) * Math.PI * 0.5));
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
    this.keepSmooth(frame.dt);
    frame.state.racers.forEach((r) => this.poseCar(frame, r, dt));
    this.poseShells(frame);
    this.posePuddles(frame);
    this.poseTracers(dt);
    this.moveBits(dt);
    this.wild *= Math.exp(-dt * 0.6);
    if (!this.calm && dt > 0) this.scenery.cheer(frame.time, Math.min(1, this.wild));
    this.blast.material.opacity *= Math.exp(-dt * 9);
    this.blast.visible = this.blast.material.opacity > 0.02;
    this.moveCamera(frame, dt);
    this.renderer.render(this.scene, this.camera);
  }

  private poseCar(frame: Frame, r: Racer, dt: number): void {
    const { state, alpha } = frame;
    const car = this.cars[r.id]!;
    if (car.vehicle !== r.vehicle || !car.model) this.change(car, r.vehicle, r.id);
    const from = frame.previous.racers[r.id] ?? r;
    const mix = (a: number, b: number) => a + (b - a) * alpha;
    let [x, y, hx, hy, z] = [mix(from.x, r.x), mix(from.y, r.y), mix(from.hx, r.hx), mix(from.hy, r.hy), mix(from.z, r.z)];
    const spun = state.tick < r.spunUntil;
    const speed = r.vx * r.hx + r.vy * r.hy;

    // Podjazd na hopkę widać, choć dla zasad droga jest płaska.
    let climb = 0;
    if (r.z === 0 && Math.abs(r.side) < this.track.half) {
      const lap = ((r.travel % this.track.length) + this.track.length) % this.track.length;
      for (const ramp of this.track.ramps) {
        const left = ramp - lap;
        if (left > 0 && left < RAMP.long) climb = 1 - left / RAMP.long;
      }
    }

    car.root.visible = true;
    if (frame.winner >= 0) {
      // Zwycięzca stoi na mecie, a reszta poszła do domu.
      car.root.visible = r.id === frame.winner;
      const p = pointAt(this.track, 1.5, 0);
      const m = this.track.marks[0]!;
      [x, y, hx, hy, z] = [p.x, p.y, m.tx, m.ty, 0];
      climb = 0;
    }
    car.spin += dt / 0.95;
    // Im dłużej trwa bączek, tym więcej obrotów. Kończy zawsze przodem tam, gdzie dla zasad jest maska.
    const twirl = car.spin < 1 && frame.winner < 0 ? (1 - (1 - car.spin) ** 2) * Math.PI * 4 * (r.id % 2 ? 1 : -1) : 0;
    car.root.position.set(x, z + climb * RAMP.high, y);
    car.root.rotation.set(-climb * 0.17 - Math.min(0.3, r.vz * 0.05) * (z > 0 ? 1 : 0), Math.atan2(hx, hy) + twirl, 0);

    const push = dt > 0 ? (speed - car.lastSpeed) / Math.max(dt, 0.008) : 0;
    car.lastSpeed = speed;
    const soft = 1 - Math.exp(-dt * 9);
    const moving = Math.min(1, Math.abs(speed) / 12);
    car.roll += (r.steer * moving * 0.13 - car.roll) * soft;
    car.pitch += (THREE.MathUtils.clamp(-push * 0.006, -0.09, 0.09) - car.pitch) * soft;
    car.bounceSpeed += (-car.bounce * 190 - car.bounceSpeed * 13) * dt;
    car.bounce = THREE.MathUtils.clamp(car.bounce + car.bounceSpeed * dt, -0.22, 0.25);
    const ground = z > 0 ? 'road' : groundAt(this.track, r, r.side);
    const rough = (ground === 'road' ? 0.012 : 0.045) * moving;
    const jolt = this.calm ? 0 : Math.sin(frame.time / 31 + r.id * 2) * rough + Math.sin(frame.time / 47 + r.id) * rough;
    car.sprung.position.y = car.bounce + jolt + Math.sin(frame.time / 38 + r.id) * 0.006;
    // Auto przechyla się na zewnątrz zakrętu, a motocykl kładzie się cały do środka.
    const bike = VEHICLES[r.vehicle]!.key === 'bike';
    car.sprung.rotation.set(car.pitch, 0, bike ? 0 : -car.roll);
    car.root.rotation.z = bike ? car.roll * 3 : 0;
    car.wheel += (speed * dt) / 0.46;
    for (const { object, r: radius, turns } of car.axles) {
      object.position.y = radius;
      object.rotation.set((car.wheel * 0.46) / radius, turns ? -r.steer * 0.42 : 0, 0);
    }
    if (frame.winner >= 0 || dt === 0) return;
    car.root.updateMatrixWorld(true);
    this.trail(car, r, ground, speed, spun, z > 0, dt);
  }

  /** Kurz spod kół, błoto, dym z rury i z przebitych opon. */
  private trail(car: Car, r: Racer, ground: 'road' | 'verge' | 'mud', speed: number, spun: boolean, flying: boolean, dt: number): void {
    // Z daleka i tak nie widać, a drobinek jest skończona liczba.
    if (car.root.position.distanceToSquared(this.camera.position) > 3600) return;
    const back = car.model!.axles.at(-1);
    const slide = Math.abs(-r.vx * r.hy + r.vy * r.hx);
    if (!flying && back) {
      car.dust += dt * (Math.abs(speed) * (ground === 'road' ? 0.5 : 1.3) + slide * 5 + (spun ? 40 : 0));
      while (car.dust > 1) {
        car.dust -= 1;
        const at = this.on(r.id, [Math.random() > 0.5 ? 0.85 : -0.85, 0.15, -1.3]);
        if (ground === 'mud') this.puff(at, 4.5, LOOK.mud, 0.5, 0.17);
        else this.puff(at, 1.3, ground === 'road' ? '#cfae86' : '#a9a662', 0.75, 0.16, 0.5, 0.4);
      }
    } else if (!flying && car.model) {
      car.dust += dt * Math.abs(speed) * 0.9;
      while (car.dust > 1) {
        car.dust -= 1;
        this.puff(this.on(r.id, [Math.random() > 0.5 ? 0.88 : -0.88, 0.15, -1.5]), 1.8, ground === 'mud' ? LOOK.mud : '#cfae86', 0.75, 0.2, 0.4, 0.8);
      }
    }
    const cook = VEHICLES[r.vehicle]!.key === 'kitchen';
    car.smoke += dt * (cook ? 7 : 3 + (r.holes > 0 ? r.holes * 2.5 : 0));
    while (car.smoke > 1) {
      car.smoke -= 1;
      this.puff(this.on(r.id, car.model!.exhaust), 0.6, r.holes > 3 ? '#3f3a42' : cook ? '#e9e2d6' : '#a79f9c', 0.9, 0.12, 0.35, -1.6);
    }
    if (this.isBoosted(r)) for (let i = 0; i < 2; i++) this.puff(this.on(r.id, [i ? 0.5 : -0.5, 0.6, -2]), 2, LOOK.fire[i]!, 0.3, 0.24);
  }

  private now = 0;
  private isBoosted(r: Racer): boolean {
    return this.now < r.boostUntil || r.hooked >= 0;
  }

  private poseShells(frame: Frame): void {
    const { state, alpha } = frame;
    this.now = state.tick;
    const { dummy } = this;
    dummy.rotation.order = 'YXZ';
    dummy.scale.setScalar(1);
    let [rockets, hooks, ropes] = [0, 0, 0];
    const rope = (player: number, to: THREE.Vector3) => {
      const from = this.on(player, this.cars[player]!.model!.muzzle);
      dummy.position.copy(from);
      dummy.scale.set(1, 1, from.distanceTo(to));
      dummy.lookAt(to);
      dummy.updateMatrix();
      this.ropes.setMatrixAt(ropes++, dummy.matrix);
      dummy.scale.setScalar(1);
    };
    for (const s of state.shells) {
      const from = frame.previous.shells.get(s.id) ?? s;
      const at = new THREE.Vector3(from.x + (s.x - from.x) * alpha, 1.05, from.y + (s.y - from.y) * alpha);
      dummy.position.copy(at);
      dummy.rotation.set(0, Math.atan2(s.hx, s.hy), 0);
      // Rakieta jest trochę większa niż na wyrzutni, żeby było ją widać z daleka.
      dummy.scale.setScalar(s.kind === 'rocket' ? 1.5 : 1);
      dummy.updateMatrix();
      dummy.scale.setScalar(1);
      if (s.kind === 'rocket') {
        if (rockets < 16) this.rockets.setMatrixAt(rockets++, dummy.matrix);
        if (frame.dt > 0) this.puff(at.clone().add(new THREE.Vector3(-s.hx * 1.2, 0, -s.hy * 1.2)), 0.8, Math.random() > 0.35 ? '#e8ddd0' : '#ffb347', 0.7, 0.22, 0.5, -0.4);
      } else if (hooks < 16) {
        this.hooks.setMatrixAt(hooks++, dummy.matrix);
        rope(s.by, at);
      }
    }
    for (const r of state.racers) {
      if (r.hooked < 0 || ropes >= 16 || hooks >= 16) continue;
      const at = this.on(r.hooked, [0, 1.0, -1.7]);
      dummy.position.copy(at);
      dummy.rotation.set(0, Math.atan2(at.x - this.cars[r.id]!.root.position.x, at.z - this.cars[r.id]!.root.position.z), 0);
      dummy.updateMatrix();
      this.hooks.setMatrixAt(hooks++, dummy.matrix);
      rope(r.id, at);
    }
    if (frame.winner >= 0) rockets = hooks = ropes = 0;
    for (const [mesh, count] of [[this.rockets, rockets], [this.hooks, hooks], [this.ropes, ropes]] as const) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private posePuddles(frame: Frame): void {
    const { state, alpha } = frame;
    const { dummy } = this;
    dummy.rotation.order = 'YXZ';
    let n = 0;
    for (const p of state.puddles) {
      if (n >= 60 || frame.winner >= 0) break;
      const age = state.tick + alpha - (p.armedAt - RULES.soup.armed);
      const size = RULES.soup.r * Math.min(1, age / RULES.soup.armed) * Math.min(1, (p.until - state.tick) / 40);
      dummy.position.set(p.x, 0.02 + (p.id % 5) * 0.004, p.y);
      dummy.rotation.set(0, p.id * 1.7, 0);
      dummy.scale.set(Math.max(0.01, size), 1, Math.max(0.01, size));
      dummy.updateMatrix();
      this.soup.setMatrixAt(n++, dummy.matrix);
    }
    this.soup.count = n;
    this.soup.instanceMatrix.needsUpdate = true;
  }

  private poseTracers(dt: number): void {
    const { dummy } = this;
    let n = 0;
    this.shots = this.shots.filter((s) => (s.life -= dt) > 0);
    for (const s of this.shots) {
      const t = 1 - s.life / TRACER_LIFE;
      const long = s.from.distanceTo(s.to);
      dummy.position.lerpVectors(s.from, s.to, t * 0.7);
      dummy.scale.set(1, 1, long * 0.3);
      dummy.lookAt(s.to);
      dummy.updateMatrix();
      this.tracers.setMatrixAt(n++, dummy.matrix);
    }
    dummy.scale.setScalar(1);
    this.tracers.count = n;
    this.tracers.instanceMatrix.needsUpdate = true;
  }

  private moveCamera(frame: Frame, dt: number): void {
    const { state, time } = frame;
    const { width, height } = this.size;
    const garage = state.phase === 'garage' && frame.human >= 0;
    const leader = state.racers.reduce((a, b) => (b.travel > a.travel ? b : a)).id;
    const player = frame.winner >= 0 ? frame.winner : frame.human >= 0 ? frame.human : leader;
    const r = state.racers[player]!;
    const car = this.cars[player]!;
    const at = car.root.position;
    const wantYaw = Math.atan2(r.hx, r.hy);
    let fov: number = CHASE.fov;
    let cut = false;
    const eye = new THREE.Vector3();
    const aim = new THREE.Vector3();
    if (frame.winner >= 0 || garage) {
      // Pojazd stoi, a kamera kołysze się przed nim.
      const m = this.track.marks[frame.winner >= 0 ? 0 : r.at]!;
      // W garażu patrzymy od strony pobocza, bo od środka drogi zasłaniałaby sąsiednia kolumna.
      const around = Math.atan2(m.tx, m.ty) + (garage ? -0.95 * Math.sign(r.side) : 0.35) + (this.calm ? 0 : Math.sin(time / 2600) * (garage ? 0.16 : 0.28));
      const far = garage ? 9.5 : 7.4;
      eye.set(at.x + Math.sin(around) * far, garage ? 2.7 : 2.3, at.z + Math.cos(around) * far);
      aim.set(at.x, garage ? 1.0 : 1.5, at.z);
      fov = 40;
      this.yaw = NaN;
      cut = this.eye.distanceTo(eye) > 14;
    } else if (r.finishedAt >= 0) {
      // Po mecie kamera stoi przy bramce i patrzy, kto jeszcze dojeżdża.
      const p = pointAt(this.track, 17, -this.track.half - 3.4);
      eye.set(p.x, 4.6, p.y);
      const gate = pointAt(this.track, -9, 0);
      aim.set(gate.x, 0.9, gate.y);
      fov = 46;
      this.yaw = NaN;
      cut = this.eye.distanceTo(eye) > 60;
    } else {
      if (Number.isNaN(this.yaw)) {
        this.yaw = wantYaw;
        cut = this.eye.distanceTo(at) > 30;
      }
      const turn = Math.atan2(Math.sin(wantYaw - this.yaw), Math.cos(wantYaw - this.yaw));
      this.yaw += turn * (1 - Math.exp(-dt * 6.5));
      const speed = Math.hypot(r.vx, r.vy);
      const [sx, sz] = [Math.sin(this.yaw), Math.cos(this.yaw)];
      this.lift += (at.y - this.lift) * (1 - Math.exp(-dt * 5));
      eye.set(at.x - sx * CHASE.back, CHASE.up + this.lift * 0.7, at.z - sz * CHASE.back);
      aim.set(at.x + sx * CHASE.ahead, CHASE.aim + this.lift * 0.6, at.z + sz * CHASE.ahead);
      fov += CHASE.fast * Math.min(1.25, speed / 24) * (this.calm ? 0 : 1);
    }
    // Za pojazdem kamera jest przyklejona, a między widokami przelatuje.
    const chasing = frame.winner < 0 && !garage && r.finishedAt < 0;
    const pace = cut || this.calm || dt === 0 ? 1 : chasing ? 1 - Math.exp(-dt * 16) : 1 - Math.exp(-dt * 3.2);
    this.eye.lerp(eye, pace);
    this.aim.lerp(aim, pace);
    this.camera.fov += (fov - this.camera.fov) * (cut ? 1 : 1 - Math.exp(-dt * 4));
    this.covered += (frame.covered - this.covered) * (cut ? 1 : 1 - Math.exp(-dt * 6));
    this.shake *= Math.exp(-dt * 7);
    this.camera.position.copy(this.eye);
    this.camera.up.copy(UP);
    this.camera.lookAt(this.aim);
    if (!this.calm) {
      this.camera.position.x += Math.sin(time / 17) * this.shake;
      this.camera.position.y += Math.sin(time / 13) * this.shake * 0.6;
    }
    // W garażu dół ekranu zajmują karty, więc pojazd stoi wyżej.
    const low = garage ? height * 0.07 : 0;
    this.camera.setViewOffset(width, height, (-this.covered * width) / 2, low, width, height);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();

    // Cienie idą za tym, na co patrzymy. Skok o cały piksel mapy, żeby krawędzie nie pływały.
    const texel = (SHADE * 2) / 2048;
    const focus = chasing ? this.aim : at;
    this.sun.target.position.set(Math.round(focus.x / texel) * texel, 0, Math.round(focus.z / texel) * texel);
    this.sun.position.copy(this.sun.target.position).add(SUN_FROM);
  }
}
