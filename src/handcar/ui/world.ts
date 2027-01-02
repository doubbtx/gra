import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import { Bits } from '../../scrap/ui/bits.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { group } from '../../ui/kit.ts';
import { cheer, pair } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { LOOK, MOODS } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { beatOf, inRhythm, isDown, isDucking } from '../sim/handcar.ts';
import { bendAhead, bendAt } from '../sim/track.ts';
import type { GameEvent, HandcarState } from '../sim/types.ts';
import { ARM, arrowGeometry, carModel, coalGeometry, cowGeometry, DECK, hayGeometry, henGeometry, LEDGE, PIVOT, privateModel, shovelGeometry, sleeveGeometry, trainModel } from './models.ts';
import { aside, hash, LANE, Road } from './road.ts';
import { horizon, Scenery, skyOf } from './scenery.ts';

export type Spot = { x: number; y: number; on: boolean };
type Car = ReturnType<typeof carModel> & {
  root: THREE.Group;
  /** Wszystko, co przechyla się na zakręcie i podskakuje. */
  sprung: THREE.Group;
  figure: Figure;
  man: THREE.Group;
  mate: THREE.Group;
  arms: THREE.Mesh[];
  /** Ile metrów ubyło od ostatniej klatki, więc ile mają się obrócić koła. */
  seen: number;
  lean: number;
  fell: number;
  bounce: number;
  crouch: number;
  angle: number;
  smoke: number;
  /** Sekundy od zgarnięcia albo -1. Skąd leci na lokomotywę i gdzie na niej stanie. */
  gone: number;
  from: THREE.Vector3;
  seat: number;
  toss: number;
};

const V = new THREE.Vector3();
const W = new THREE.Vector3();
const dummy = new THREE.Object3D();
const soft = (dt: number, speed: number) => 1 - Math.exp(-dt * speed);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t: number) => t * t * (3 - 2 * t);
const around = (v: number) => (Math.random() - 0.5) * 2 * v;
/** Kamera na drezynie i na lokomotywie: ile metrów z tyłu, jak wysoko i ile metrów przed siebie patrzy. */
const SEAT = { ride: { back: 9.2, high: 6.1, ahead: 11, aim: 1, fov: 52 }, loco: { back: 8.6, high: 7.4, ahead: 17, aim: 0.6, fov: 56 }, menu: { back: 13, high: 7.5, ahead: 8, aim: 1, fov: 46 } } as const;
const FEATHERS = ['#ffffff', '#f4ecdc', '#ffe9c4'];
const DUST = ['#c9bda8', '#b3a690', '#ddd2bd'];
const SPARKS = ['#ffe9a8', '#ffc14a', '#ff8a2c'];
const MOST = 110;

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(SEAT.ride.fov, 1, 0.3, 760);
  private readonly sun = new THREE.DirectionalLight('#ffffff', 2.6);
  private readonly sky = new THREE.HemisphereLight('#ffffff', '#888888', 1.4);
  private readonly fog = new THREE.Fog('#ffffff', 90, 250);
  private readonly bits = new Bits();
  private readonly privates = privateModel();
  private readonly sleeve = new THREE.Mesh(sleeveGeometry(), PAINT);
  private readonly shovels = many(shovelGeometry(), 24);
  private readonly coals = many(coalGeometry(), 24);
  private readonly cows = many(cowGeometry(), MOST);
  private readonly hens = many(henGeometry(), MOST * 3);
  private readonly hays = many(hayGeometry(), MOST);
  /** Lampa przy zwrotnicy i strzałka na torze: zielona prosto, czerwona w bok. */
  private readonly lamps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 18).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial(), 40);
  private readonly arrows = new THREE.InstancedMesh(arrowGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 90);
  /** Czerwone koło pod tym, w kogo leci węgiel, i złote pod tym, w kogo się celuje. */
  private readonly rings = [flat('#ff3b2a'), flat(LOOK.gold)] as const;
  private readonly pin: THREE.Group;
  private readonly back = new THREE.PerspectiveCamera(38, 3.5, 0.5, 300);
  private readonly mirror: THREE.WebGLRenderTarget;
  private readonly glass: THREE.Group;
  private train: ReturnType<typeof trainModel> | null = null;
  private cars: Car[] = [];
  private road: Road | null = null;
  private scenery: Scenery | null = null;
  private peaks: THREE.Group | null = null;
  private built = -1;
  private lanes = 0;
  private size = { width: 1, height: 1 };
  private seat = { s: 0, side: 0, back: 9, high: 6, fov: SEAT.ride.fov as number, turn: 0, fresh: true };
  private engine = -RULES.train.far;
  private quake = 0;
  private puff = 0;
  private frames = 0;
  private zoom = 1.45;
  private flinch = new Map<number, number>();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.06;
    Object.assign(this.sun.shadow.camera, { left: -32, right: 32, top: 44, bottom: -24, near: 1, far: 120 });
    this.quality = new Quality(this.renderer, [this.sun]);
    this.scene.fog = this.fog;
    this.bits.floor = -Infinity;
    for (const mesh of [this.lamps, this.arrows]) mesh.frustumCulled = false;
    // Znacznik nad celem z lokomotywy.
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.62, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: LOOK.gold }));
    this.pin = group(cone);

    this.mirror = new THREE.WebGLRenderTarget(560, 160, { colorSpace: THREE.SRGBColorSpace });
    const { texture } = this.mirror;
    texture.wrapS = THREE.RepeatWrapping;
    texture.repeat.x = -1;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.16), new THREE.MeshBasicMaterial({ map: texture, fog: false, toneMapped: false }));
    plane.position.z = 0.004;
    const rim = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.18), new THREE.MeshBasicMaterial({ color: LOOK.ink, fog: false }));
    this.glass = group(rim, plane);
    this.camera.add(this.glass);
    this.scene.add(this.camera, this.sun, this.sun.target, this.sky, this.bits.mesh, this.shovels, this.coals, this.cows, this.hens, this.hays, this.lamps, this.arrows, ...this.rings, this.pin);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  reset(cast: readonly number[], state: HandcarState): void {
    this.art.refresh();
    for (const car of this.cars) this.scene.remove(car.root, car.man);
    this.cars = cast.map((general) => this.car(general));
    this.bits.clear();
    this.flinch.clear();
    this.built = -1;
    this.setUp(state);
  }

  private car(general: number): Car {
    const { body, lever, axles } = carModel();
    const figure = new Figure(this.art, general);
    const man = group(figure.root);
    const mate = this.privates.clone();
    mate.position.set(0, DECK, ARM + 0.42);
    mate.rotation.y = Math.PI;
    const arms = [-1, 1].map(() => this.sleeve.clone());
    const sprung = group(body, lever, mate, ...arms);
    const root = group(sprung, ...axles);
    this.scene.add(root, man);
    return { root, sprung, body, lever, axles, figure, man, mate, arms, seen: 0, lean: 0, fell: 0, bounce: 0, crouch: 0, angle: 0.3, smoke: 0, gone: -1, from: new THREE.Vector3(), seat: 0, toss: 9 };
  }

  /** Nowa trasa na każdą rundę. */
  private setUp(state: HandcarState): void {
    if (this.built === state.round) return;
    this.built = state.round;
    if (this.scenery) {
      this.scene.remove(this.scenery.root, this.peaks!);
      this.scenery.dispose();
    }
    const lanes = state.order.length;
    if (!this.train || this.lanes !== lanes) {
      if (this.train) this.scene.remove(this.train.root);
      this.train = trainModel(lanes);
      this.scene.add(this.train.root);
      this.lanes = lanes;
    }
    const mood = MOODS[state.round % MOODS.length]!;
    this.road = new Road(state.track, lanes);
    this.scenery = new Scenery(this.road, lanes, state.round * 2 + (state.order[0] ?? 0));
    this.scenery.near(0, true);
    this.peaks = horizon(mood);
    this.scene.add(this.scenery.root, this.peaks);
    (this.scene.background as THREE.Texture | null)?.dispose?.();
    this.scene.background = skyOf(mood);
    this.fog.color.set(mood.haze);
    this.sun.color.set(mood.sun);
    this.sun.intensity = mood.power;
    this.sky.color.set(mood.above);
    this.sky.groundColor.set(mood.below);
    this.sky.intensity = mood.fill;
    this.engine = -RULES.train.far;
    this.seat.fresh = true;
    this.quake = 0;
    for (const car of this.cars) Object.assign(car, { seen: 0, lean: 0, fell: 0, bounce: 0, gone: -1, toss: 9 });
  }

  /** Jak daleko w bok od środka nasypu jest czyjś tor. */
  private lane(state: HandcarState, id: number): number {
    return (state.order.indexOf(id) - (state.order.length - 1) / 2) * LANE;
  }
  private where(state: HandcarState, id: number, high: number, out: THREE.Vector3): THREE.Vector3 {
    const p = state.players[id]!;
    if (p.out) return this.cars[id]!.man.getWorldPosition(out).setY(this.cars[id]!.man.position.y + high);
    return this.road!.at(p.x, this.lane(state, id) + aside(p.y), high, out);
  }

  onEvents(events: readonly GameEvent[], state: HandcarState, human: number): void {
    const { bits } = this;
    for (const e of events) {
      if (e.type === 'ready') this.setUp(state);
      if (e.type === 'stroke') {
        const car = this.cars[e.player]!;
        car.bounce = e.how === 2 ? 0.55 : e.how ? 0.3 : 0.9;
        if (!e.how) bits.burst(this.where(state, e.player, 1.4, V), 7, 3, SPARKS, { from: 0.08, life: 0.35, up: 1 });
      }
      if (e.type === 'throw') this.cars[e.by]!.toss = 0;
      if (e.type === 'flip') {
        const fork = state.track.forks[state.players[e.on]!.next];
        if (fork) bits.burst(this.road!.at(fork.x - 2, this.lane(state, e.on) - 1.4, 1.6, V), 18, 5, e.bad ? SPARKS : ['#dff7c8', '#8fd66a', '#ffffff'], { from: 0.16, life: 0.5, up: 1 });
      }
      if (e.type === 'siding' && e.player === human) this.quake = Math.max(this.quake, 0.35);
      if (e.type === 'siding' && e.kind === 'hens') bits.burst(this.where(state, e.player, 1, V), 46, 7, FEATHERS, { from: 0.16, to: 0.1, life: 1.5, fall: 1.4, drag: 1.5, up: 1 });
      if (e.type === 'cow') {
        this.flinch.set(state.players[e.player]!.siding * 100 + state.order.indexOf(e.player), performance.now());
        bits.burst(this.where(state, e.player, 1.2, V), 22, 6, DUST, { from: 0.25, to: 0.5, life: 0.6, up: 1 });
        if (e.player === human) this.quake = Math.max(this.quake, 0.8);
      }
      if (e.type === 'derail') {
        this.cars[e.player]!.fell = RULES.bend.down / 60;
        bits.burst(this.where(state, e.player, 0.6, V), 40, 9, DUST, { from: 0.3, to: 0.7, life: 0.9, up: 0.8, drag: 1.5 });
        bits.burst(V, 16, 8, SPARKS, { from: 0.12, life: 0.6, up: 1 });
        if (e.player === human) this.quake = 1;
      }
      if (e.type === 'hit' || e.type === 'duck') {
        const hit = e.type === 'hit';
        bits.burst(this.where(state, e.on, hit ? 2 : 0.7, V), hit ? 26 : 10, hit ? 7 : 5, [LOOK.coal, '#4a4552', '#15131a'], { from: hit ? 0.24 : 0.14, to: 0.05, life: 0.7, up: 1 });
        if (hit) bits.burst(V, 10, 3, ['#3a3540'], { from: 0.3, to: 0.9, fall: -1, life: 0.7, drag: 2 });
        if (hit && e.on === human) this.quake = Math.max(this.quake, 0.7);
      }
      if (e.type === 'caught') {
        const car = this.cars[e.on]!;
        car.gone = 0;
        car.seat = this.lane(state, e.on);
        this.where(state, e.on, 0, car.from);
        car.man.getWorldPosition(car.from);
        V.copy(car.root.position).y += 0.9;
        bits.burst(V, 54, 11, [...LOOK.wood, LOOK.red, LOOK.iron], { from: 0.32, to: 0.16, life: 1.1, up: 1.1 });
        bits.burst(V, 24, 6, DUST, { from: 0.4, to: 1, life: 1, fall: -0.5, drag: 2 });
        this.quake = Math.max(this.quake, e.on === human ? 1.2 : 0.4);
      }
    }
  }

  /** Punkt świata na ekranie. */
  private project(v: THREE.Vector3): Spot {
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height, on: v.z < 1 && Math.abs(v.x) < 1.05 && v.y < 1.1 && v.y > -1.05 };
  }
  /** Nad głową generała. Za lusterkiem nazwiska nie widać. */
  crown(id: number): Spot {
    const spot = this.project(W.copy(this.cars[id]!.man.position).setY(this.cars[id]!.man.position.y + 2.55));
    const { width, height } = this.size;
    const hidden = this.glass.visible && spot.y < height * 0.3 && Math.abs(spot.x - width / 2) < height * (0.145 * this.zoom) + 60;
    return { ...spot, on: spot.on && !hidden };
  }
  /** Przy zwrotnicy, do której ktoś dojeżdża. */
  post(state: HandcarState, id: number): Spot {
    const fork = state.track.forks[state.players[id]!.next];
    return fork ? this.project(this.road!.at(fork.x - 2, this.lane(state, id) - 1.42, 3.3, W)) : { x: 0, y: 0, on: false };
  }

  render({ state, alpha, time, dt, eye }: Look<HandcarState>): void {
    if (!this.road) return;
    const tick = state.tick + (state.phase === 'ride' ? alpha : 0);
    const ahead = state.phase === 'ride' ? alpha / 60 : 0;
    this.engine += (state.train.x - this.engine) * soft(dt, 14);
    this.cars.forEach((car, id) => this.paint(car, state, id, tick, ahead, time, dt));
    this.steam(state, time, dt);
    this.signals(state, time, eye);
    this.animals(state, time, eye);
    this.fly(state, tick, time);
    this.marks(state, time, eye);
    this.film(state, ahead, time, dt, eye);
    this.scenery!.near(this.seat.s);
    this.bits.draw(dt, this.camera.position);
    this.quality.frame();
    this.reflect(state, eye);
    this.renderer.render(this.scene, this.camera);
  }

  private paint(car: Car, state: HandcarState, id: number, tick: number, ahead: number, time: number, dt: number): void {
    const p = state.players[id]!;
    const road = this.road!;
    const still = this.calm;
    car.toss += dt;
    if (p.out) return this.aboard(car, state, id, time, dt);
    car.gone = -1;
    car.root.visible = true;
    const s = p.x + p.v * ahead;
    const side = this.lane(state, id) + aside(p.y);
    // Na bocznicę wjeżdża się ukosem.
    const drift = aside(clamp(p.y + 0.02)) - aside(p.y);
    const moving = p.siding >= 0 && p.y < 1 ? (p.x - state.track.forks[p.siding]!.x < RULES.fork.long / 2 ? 1 : -1) : 0;
    road.place(car.root, s, side, 0.3, -moving * (0.12 + drift * 2));
    const bend = bendAt(state.track, p.x);
    const out = bend ? Math.sign(bend.turn) : 0;
    car.lean += ((p.tilt > 0.02 ? -out * p.tilt * 0.62 * (1 + (still ? 0 : Math.sin(time / 45) * 0.08)) : 0) - car.lean) * soft(dt, 14);
    car.bounce *= Math.exp(-dt * 7);
    car.fell = Math.max(0, car.fell - dt);
    // Po wywrotce drezyna leży na boku, a pod koniec ktoś ją stawia.
    const whole = RULES.bend.down / 60;
    const down = car.fell ? Math.min(1, (whole - car.fell) / 0.28, car.fell / 0.35) : 0;
    const way = bendAhead(state.track, p.x - 2)?.turn ?? 1;
    const roll = car.lean - Math.sign(way) * ease(down) * 1.45;
    const rattle = still ? 0 : Math.sin(time / 23 + id) * 0.012 * Math.min(1, p.v / 8);
    car.sprung.rotation.set(Math.sin(time / 90) * car.bounce * 0.05, 0, roll);
    car.sprung.position.set(roll ? Math.sin(-roll) * 0.35 : 0, Math.abs(Math.sin(roll)) * 0.62 + rattle + Math.abs(Math.sin(time / 50)) * car.bounce * 0.05, 0);
    for (const axle of car.axles) axle.rotation.x += (s - car.seen) / 0.38;
    car.axles.forEach((axle) => (axle.position.y = 0.36 + Math.abs(Math.sin(roll)) * 0.42));
    car.seen = s;

    // Wajcha: po ruchu idzie w dół i wraca do góry dokładnie na następny takt.
    const running = inRhythm(p, state.tick) && !isDown(p, state.tick);
    const t = running ? Math.min(1, (tick - p.strokeAt) / beatOf(p.v)) : 1;
    const want = t < 0.32 ? 1 - 2 * ease(t / 0.32) : -1 + 2 * ease((t - 0.32) / 0.68);
    car.angle += (want * 0.4 - car.angle) * soft(dt, 40);
    car.lever.rotation.x = car.angle;
    const grip = (end: number) => PIVOT + 0.1 - Math.sin(car.angle) * ARM * end;
    const duck = p.brake || (isDucking(p, state.tick) && !isDown(p, state.tick)) ? 1 : 0;
    car.crouch += (duck - car.crouch) * soft(dt, 22);

    // Szeregowy pompuje z drugiej strony i kuca, gdy on ciągnie w dół.
    const low = Math.max(0, DECK + 0.75 - grip(1)) * 0.5 + car.crouch * 0.55;
    car.mate.position.y = DECK - low;
    car.mate.scale.set(1 + low * 0.15, 1 - car.crouch * 0.12, 1);
    car.arms.forEach((arm, i) => {
      const x = (i ? 1 : -1) * 0.34;
      V.set(x, DECK + 1.18 - low, ARM + 0.34);
      W.set(x * 0.95, grip(1), ARM * Math.cos(car.angle));
      arm.position.copy(V);
      arm.lookAt(0, 0, 0);
      arm.quaternion.setFromUnitVectors(Z, W.clone().sub(V).normalize());
      arm.scale.z = V.distanceTo(W);
    });

    // Generał stoi na drezynie i przechyla się razem z nią.
    car.root.updateMatrixWorld(true);
    const { man } = car;
    man.position.copy(car.sprung.localToWorld(V.set(0, DECK - car.crouch * 0.42, -ARM - 0.42)));
    car.sprung.getWorldQuaternion(man.quaternion);
    man.scale.setScalar(1);
    const hit = isDown(p, state.tick);
    const danger = state.phase === 'ride' && p.x - state.train.x < 12;
    const over = state.phase === 'rest' && p.rank === 1;
    const throwing = car.toss < 0.4;
    const reach = ease(clamp(car.toss / 0.3));
    const hands = over ? cheer(time / 1000, still) : hit ? undefined : throwing ? pair(0.3, 1.9 - reach * 0.7, 0.2 + reach * 0.6) : pair(0.36, grip(-1) - DECK + car.crouch * 0.42, 0.42 + 0.06 * Math.cos(car.angle));
    car.figure.pose({
      loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: car.crouch > 0.3, stunned: hit, stack: [], time, dt, calm: still, hands,
      mood: over ? { kind: 'joy', power: 1 } : p.tilt > 0.3 || danger ? { kind: 'fear', power: 0.9 } : { kind: 'anger', power: running ? 0.35 + p.combo * 0.1 : 0.1 },
    });

    // Iskry spod koła na zakręcie i słoma z siana.
    const live = state.phase === 'ride' && !still;
    if (live && p.tilt > 0.12 && Math.random() < dt * 50) this.bits.add(road.at(s, side + out * 0.66, 0.35, V), [around(1.5), 2 + Math.random() * 2, around(1.5)], SPARKS[Math.floor(Math.random() * 3)]!, { life: 0.4, from: 0.1 });
    const kind = p.siding >= 0 ? state.track.forks[p.siding]!.kind : null;
    if (live && kind === 'hay' && p.y > 0.6 && Math.random() < dt * 60) this.bits.add(road.at(s + 1, side + around(0.8), 1, V), [around(3), 3 + Math.random() * 3, around(3)], LOOK.hay[Math.random() < 0.5 ? 0 : 1], { life: 0.8, from: 0.2, to: 0.08 });
    if (live && kind === 'hens' && p.y > 0.5 && Math.random() < dt * 45) this.bits.add(road.at(s + 1.5, side + around(1), 1.2, V), [around(3), 2 + Math.random() * 2, around(3)], FEATHERS[Math.floor(Math.random() * 3)]!, { life: 1.3, from: 0.14, to: 0.1, fall: 1.2, drag: 1.5 });
    if (live && p.brake && p.v > 1 && Math.random() < dt * 60) this.bits.add(road.at(s - 1, side + (Math.random() < 0.5 ? 0.66 : -0.66), 0.35, V), [around(1), 1 + Math.random() * 1.6, around(1)], SPARKS[Math.floor(Math.random() * 3)]!, { life: 0.35, from: 0.09 });
  }

  /** Zgarnięty leci łukiem na półkę nad pługiem i stoi tam do końca rundy. */
  private aboard(car: Car, state: HandcarState, id: number, time: number, dt: number): void {
    car.root.visible = false;
    if (car.gone < 0) car.gone = 9;
    car.gone += dt;
    const p = state.players[id]!;
    const road = this.road!;
    const t = clamp(car.gone / 0.95);
    const s = this.engine - 2.1;
    road.place(car.man, s, this.lane(state, id), LEDGE + 0.28);
    const aim = state.players[p.aim];
    const throwing = car.toss < 0.5;
    if (t < 1) {
      const target = car.man.position.clone();
      car.man.position.lerpVectors(car.from, target, t);
      car.man.position.y += Math.sin(t * Math.PI) * 3.4;
      car.man.rotation.x -= t * Math.PI * 2;
    } else if (aim && !aim.out && state.phase === 'ride') {
      const to = this.where(state, p.aim, 0, V);
      const yaw = Math.atan2(to.x - car.man.position.x, to.z - car.man.position.z);
      car.man.rotation.set(0, yaw, 0);
    }
    const reach = ease(clamp(car.toss / 0.25));
    const ready = state.phase === 'ride' && state.tick >= p.shovelAt;
    car.figure.pose({
      loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time, dt, calm: this.calm,
      hands: throwing ? pair(0.25, 2 - reach * 0.9, -0.1 + reach * 0.9) : ready ? pair(0.2, 1.15, 0.45) : undefined,
      mood: { kind: 'anger', power: 0.7 },
      ...(t < 1 && !this.calm ? { motion: { kind: 'fall' as const, at: t * 0.5 } } : {}),
    });
  }

  private steam(state: HandcarState, time: number, dt: number): void {
    const train = this.train!;
    const s = this.engine;
    const shake = this.calm ? 0 : Math.sin(time / 31) * 0.03 + Math.sin(time / 47) * 0.02;
    this.road!.place(train.root, s, 0, 0.25 + shake);
    const close = state.phase === 'ride' ? clamp(1 - (state.catchAt - state.tick) / RULES.catch.warn) : 0;
    train.eyes.scale.setScalar(1);
    this.puff += dt * (4 + close * 6);
    train.root.updateMatrixWorld(true);
    while (this.puff > 1) {
      this.puff--;
      train.root.localToWorld(V.copy(train.chimney));
      this.bits.add(V, [around(1.2), 5 + Math.random() * 2, around(1.2)], LOOK.smoke[Math.floor(Math.random() * 3)]!, { life: 2.2, from: 0.7, to: 2.5, fall: -1, drag: 0.5 });
      // Para buchająca bokami spod pługa.
      const side = (Math.random() < 0.5 ? -1 : 1) * (this.road!.half - 0.6);
      this.bits.add(this.road!.at(s - 1, side, 0.7, V), [around(2), 1 + Math.random(), around(2)], LOOK.smoke[0], { life: 0.9, from: 0.3, to: 1.1, fall: -1, drag: 1.5 });
    }
  }

  /** Lampy przy zwrotnicach i strzałki na torach: przy najbliższym rozjeździe każdego, a dalej te przestawione od początku. */
  private signals(state: HandcarState, time: number, eye: number): void {
    const { lamps, arrows } = this;
    const road = this.road!;
    let [n, m] = [0, 0];
    const blink = this.calm || time % 500 < 300;
    const add = (fork: { x: number }, id: number, bad: boolean, own: boolean) => {
      const lane = this.lane(state, id);
      if (n < 40) {
        road.place(dummy, fork.x - 2, lane - 1.42, 2.35);
        dummy.scale.setScalar(own ? 1.35 : 1);
        dummy.updateMatrix();
        lamps.setMatrixAt(n, dummy.matrix);
        lamps.setColorAt(n++, bad ? (own && !blink ? DIM : RED) : GREEN);
      }
      // Trzy strzałki przed rozjazdem.
      for (let i = 0; i < 3 && m < 90; i++) {
        const s = fork.x - 9 + i * 3.2;
        road.place(dummy, s, lane + (bad ? i * 0.35 : 0), 0.34, bad ? -0.28 - i * 0.24 : 0);
        dummy.scale.setScalar(own ? 1.25 : 0.9);
        dummy.updateMatrix();
        arrows.setMatrixAt(m, dummy.matrix);
        arrows.setColorAt(m++, bad ? RED : GREEN);
      }
    };
    state.players.forEach((p, id) => {
      const fork = state.track.forks[p.next];
      if (p.out || !fork || fork.x - p.x > 110 || state.phase === 'rest') return;
      add(fork, id, p.turned, id === eye);
    });
    for (const mesh of [lamps, arrows]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    lamps.count = n;
    arrows.count = m;
  }

  /** Krowy, siano i kury na bocznicach w zasięgu wzroku. */
  private animals(state: HandcarState, time: number, eye: number): void {
    const road = this.road!;
    let [c, h, y] = [0, 0, 0];
    const still = this.calm;
    const center = eye >= 0 ? this.lane(state, eye) : 0;
    for (const [i, fork] of state.track.forks.entries()) {
      if (fork.x < this.seat.s - 40 || fork.x > this.seat.s + 130) continue;
      for (let slot = 0; slot < state.order.length; slot++) {
        const side = (slot - (state.order.length - 1) / 2) * LANE + aside(1);
        if (Math.abs(side - center) > 30) continue;
        const passed = state.players[state.order[slot]!]!.x - fork.x;
        const here = state.players[state.order[slot]!]!.siding === i;
        const set = (mesh: THREE.InstancedMesh, n: number, s: number, x: number, high: number, yaw: number, size = 1) => {
          road.place(dummy, s, x, high, yaw);
          dummy.scale.setScalar(size);
          dummy.updateMatrix();
          mesh.setMatrixAt(n, dummy.matrix);
        };
        if (fork.kind === 'cow' && c < MOST) {
          // Potrącona krowa wstaje i obrażona schodzi z toru.
          const hit = this.flinch.get(i * 100 + slot);
          const since = hit ? (performance.now() - hit) / 1000 : -1;
          const jump = since >= 0 && since < 0.5 ? Math.sin((since / 0.5) * Math.PI) * 0.8 : 0;
          set(this.cows, c++, fork.x + 11.5 + Math.min(1, Math.max(0, since) * 2) * 1.2, side + Math.max(0, since) * 0.9, 0.3 + jump + (still ? 0 : Math.sin(time / 300 + slot) * 0.02), Math.PI / 2 + hash(i * 7 + slot) * 0.7 - 0.3 + Math.max(0, since) * 0.4);
        }
        if (fork.kind === 'hay') {
          for (let k = 0; k < 3 && y < MOST; k++) {
            const s = fork.x + 9 + k * 5;
            const gone = here && passed > 9 + k * 5 - 1;
            set(this.hays, y++, s, side, 0.2, k * 2.1, gone ? 0.35 : 0.95);
          }
        }
        if (fork.kind === 'hens') {
          for (let k = 0; k < 5 && h < MOST * 3; k++) {
            const scared = here && passed > 3 ? clamp((passed - 3) / 6) : 0;
            const walk = still ? 0 : Math.sin(time / 700 + k * 2 + slot);
            set(this.hens, h++, fork.x + 8 + k * 3.4 + walk * 0.4, side + (hash(k + slot * 9) - 0.5) * 1.1 + scared * (k % 2 ? 1.1 : -1.1), 0.3 + (still ? 0 : Math.abs(Math.sin(time / (scared ? 60 : 160) + k * 3)) * (scared ? 0.9 : 0.08)), k * 2 + walk + time / (scared ? 200 : 1e9), 1);
          }
        }
      }
    }
    [this.cows.count, this.hays.count, this.hens.count] = [c, y, h];
    for (const mesh of [this.cows, this.hays, this.hens]) mesh.instanceMatrix.needsUpdate = true;
  }

  /** Łopaty i węgiel w locie. */
  private fly(state: HandcarState, tick: number, time: number): void {
    let [a, b] = [0, 0];
    for (const f of state.flights) {
      const t = clamp((tick - f.from) / (f.at - f.from));
      const from = this.where(state, f.by, 1.6, new THREE.Vector3());
      const fork = state.track.forks[f.fork];
      const to = f.what === 'coal' ? this.where(state, f.on, 1.7, W) : fork ? this.road!.at(fork.x - 2, this.lane(state, f.on) - 1.4, 1.3, W) : W.copy(from);
      dummy.position.lerpVectors(from, to, t);
      dummy.position.y += Math.sin(t * Math.PI) * (f.what === 'coal' ? 5.2 : 2.4);
      dummy.rotation.set(time / 60, time / 200, 0);
      dummy.scale.setScalar(f.what === 'coal' ? 1.25 : 1.2);
      dummy.updateMatrix();
      if (f.what === 'coal' && a < 24) this.coals.setMatrixAt(a++, dummy.matrix);
      if (f.what === 'shovel' && b < 24) this.shovels.setMatrixAt(b++, dummy.matrix);
      if (f.what === 'coal' && !this.calm && Math.random() < 0.5) this.bits.add(dummy.position, [0, 0, 0], '#4a4552', { life: 0.4, from: 0.16, to: 0.05, fall: 0 });
    }
    [this.coals.count, this.shovels.count] = [a, b];
    this.coals.instanceMatrix.needsUpdate = this.shovels.instanceMatrix.needsUpdate = true;
  }

  private marks(state: HandcarState, time: number, eye: number): void {
    const [danger, aim] = this.rings;
    const own = eye >= 0 ? state.players[eye]! : null;
    // Gracz widzi, że coś w niego leci, a z lokomotywy, w kogo celuje.
    const coal = own && !own.out ? state.flights.find((f) => f.what === 'coal' && f.on === eye) : undefined;
    danger.visible = Boolean(coal);
    if (coal) {
      const left = clamp((coal.at - state.tick) / RULES.coal.fly);
      this.road!.place(danger, own!.x, this.lane(state, eye) + aside(own!.y), 0.42);
      danger.scale.setScalar(0.9 + left * 1.5);
    }
    const target = own?.out && state.phase === 'ride' ? state.players[own.aim] : undefined;
    const on = Boolean(target && !target.out);
    aim.visible = this.pin.visible = on;
    if (!on) return;
    this.road!.place(aim, target!.x, this.lane(state, own!.aim) + aside(target!.y), 0.42);
    this.pin.position.copy(this.where(state, own!.aim, 3.9 + (this.calm ? 0 : Math.sin(time / 160) * 0.14), V));
    this.pin.rotation.y = this.calm ? 0 : time / 400;
  }

  private film(state: HandcarState, ahead: number, time: number, dt: number, eye: number): void {
    const road = this.road!;
    const { camera, seat, size } = this;
    const own = eye >= 0 ? state.players[eye]! : null;
    const fresh = seat.fresh;
    seat.fresh = false;
    const rate = (speed: number) => (fresh ? 1 : soft(dt, speed));
    const view = !own ? SEAT.menu : own.out && this.cars[eye]!.gone > 0.5 ? SEAT.loco : SEAT.ride;
    const lead = own ?? state.players.filter((p) => !p.out).sort((a, b) => b.x - a.x)[1] ?? state.players[0]!;
    const want = view === SEAT.loco ? this.engine : lead.out ? this.engine + 2 : lead.x + lead.v * ahead;
    // Gdy pociąg siedzi na karku, kamera podchodzi bliżej, żeby pług nie zasłonił gracza.
    seat.s += (want - seat.s) * rate(view === SEAT.ride ? 26 : 5);
    seat.back += (view.back - seat.back) * rate(3);
    seat.high += (view.high - seat.high) * rate(3);
    let side = own ? this.lane(state, eye) : 0;
    if (own?.out && view === SEAT.loco) {
      const aim = state.players[own.aim];
      if (aim && !aim.out) side += clamp(this.lane(state, own.aim) - side, -12, 12) * 0.55;
    } else if (own) side += aside(own.y) * 0.6;
    seat.side += (side - seat.side) * rate(4);
    const fast = own && !own.out ? clamp((own.v - 5) / 9) * 7 : 0;
    const aspect = size.width / size.height;
    const fov = (view.fov + (this.calm ? 0 : fast)) * (aspect < 1.5 ? (1.5 / aspect) ** 0.6 : 1);
    seat.fov += (fov - seat.fov) * rate(4);
    const sway = own ? 0 : Math.sin(time / 9000) * 0.5;
    road.at(seat.s - seat.back, seat.side + sway * 12, 0, camera.position);
    // Wysokość liczy się od toru pod generałem, więc na górce kamera nie wjeżdża w ziemię.
    camera.position.y = Math.max(camera.position.y, road.at(seat.s, 0, 0, V).y - 1) + seat.high;
    const target = road.at(seat.s + view.ahead, seat.side * 0.96 + sway * 4, view.aim, V);
    camera.lookAt(target);
    this.quake *= Math.exp(-dt * 3.4);
    if (!this.calm && this.quake > 0.01) {
      camera.rotateX(Math.sin(time / 21) * this.quake * 0.016);
      camera.rotateY(Math.sin(time / 17 + 2) * this.quake * 0.013);
      camera.rotateZ(Math.sin(time / 26 + 4) * this.quake * 0.014);
    }
    camera.aspect = aspect;
    camera.fov = seat.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    this.peaks!.position.copy(camera.position).setY(camera.position.y - 14);
    road.at(seat.s + 8, seat.side, 0, this.sun.target.position);
    const [x, y, z] = MOODS[state.round % MOODS.length]!.from;
    this.sun.position.copy(this.sun.target.position).add(W.set(x * 2.4, y * 2.4, z * 2.4));
  }

  /** Lusterko wsteczne: kto jest z tyłu i jak blisko jest pociąg. Rysuje się co drugą klatkę. */
  private reflect(state: HandcarState, eye: number): void {
    const own = eye >= 0 ? state.players[eye]! : null;
    const { glass, camera } = this;
    glass.visible = Boolean(own && !own.out && state.phase === 'ride');
    if (!glass.visible) return;
    const tall = Math.tan((camera.fov * Math.PI) / 360);
    // Im bliżej pociąg, tym większe lusterko.
    const close = clamp(1.25 - (own!.x - state.train.x) / 26);
    this.zoom += (1.45 + close * 0.45 - this.zoom) * 0.08;
    glass.position.set(0, tall * (0.69 - this.zoom * 0.09), -1);
    glass.scale.setScalar(tall * this.zoom);
    if (this.frames++ % 2 && state.tick > 2) return;
    const road = this.road!;
    const s = own!.x;
    const side = this.lane(state, eye);
    road.at(s - 2, side, 4.3, this.back.position);
    this.back.lookAt(road.at(s - 22, side * 0.8, 0.9, V));
    glass.visible = false;
    this.renderer.setRenderTarget(this.mirror);
    this.renderer.render(this.scene, this.back);
    this.renderer.setRenderTarget(null);
    glass.visible = true;
  }
}

const PAINT = new THREE.MeshLambertMaterial({ vertexColors: true });
const Z = new THREE.Vector3(0, 0, 1);
const RED = new THREE.Color('#ff3b2a');
const DIM = new THREE.Color('#7a1712');
const GREEN = new THREE.Color('#5fd24a');
function many(geometry: THREE.BufferGeometry, count: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, PAINT, count);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.count = 0;
  return mesh;
}
function flat(color: string): THREE.Mesh {
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.85, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, depthTest: false, transparent: true, opacity: 0.9 }));
  ring.visible = false;
  ring.renderOrder = 4;
  return ring;
}
