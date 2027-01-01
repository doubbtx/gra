import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import { driverMesh } from '../../rally/ui/vehicles.ts';
import { Art, Figure } from '../../ui/figure.ts';
import type { Motion } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { CHASE, LOOK } from '../data/look.ts';
import { CARTS, RULES } from '../data/rules.ts';
import { cowAt, floorAt, ranking, targetOf, trackIn, trainAt, truckAt } from '../sim/downhill.ts';
import type { Thing } from '../sim/track.ts';
import type { Cart, DownhillState, GameEvent, Player } from '../sim/types.ts';
import { cartModel, type CartModel, cowModel, flameModel, helmetModel, rocketModel, trainModel, truckModel, wheelGeometry } from './models.ts';
import { Road } from './road.ts';
import { horizon, moodOf, Scenery, skyOf } from './scenery.ts';

export type Spot = { x: number; y: number; on: boolean };
type CartView = { root: THREE.Group; sprung: THREE.Group; kind: number; body: THREE.Group | null; model: CartModel | null; rocket: THREE.Mesh; flame: THREE.Mesh; ring: THREE.Mesh; yaw: number; roll: number; bounce: number; speed: number; spin: number; grit: number };
type Man = { driver: THREE.Mesh; pivot: THREE.Group; figure: Figure; arm: THREE.Object3D; helmet: THREE.Mesh; tilt: number; yaw: number; grit: number; cart: number };
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; size: number; fall: number; grow: number; color: THREE.Color };

const BITS = 420;
const SIZE = 0.92;
const TICK = 1 / 60;
const ARC = 11;
const V = new THREE.Vector3();
const W = new THREE.Vector3();
const dummy = new THREE.Object3D();
const local = new THREE.Matrix4();
const soft = (dt: number, speed: number) => 1 - Math.exp(-dt * speed);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const glow = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1, side: THREE.DoubleSide });

export class World {
  readonly art = new Art();
  calm = false;
  /** W którą stronę gracz trzyma klawisze. Z tego rysuje się cel skoku. */
  aim = { side: 0, lean: 0 };
  /** Wózek w złotej ramce albo -1. */
  target = -1;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(CHASE.fov, 1, 0.5, 700);
  private readonly sun = new THREE.DirectionalLight('#ffffff', 2.6);
  private readonly sky = new THREE.HemisphereLight('#ffffff', '#888888', 1.4);
  private readonly models = CARTS.map(({ key }) => cartModel(key));
  private readonly rocket = rocketModel();
  private readonly flame = flameModel();
  private readonly helmet = helmetModel();
  private readonly cow = cowModel();
  private readonly train = trainModel();
  private readonly trucks = [truckModel(false), truckModel(true)];
  private readonly wheels: THREE.InstancedMesh;
  private readonly bitMesh: THREE.InstancedMesh;
  private readonly arcMesh: THREE.InstancedMesh;
  private readonly frame = new THREE.Group();
  private readonly alarm: THREE.Mesh;
  private readonly lights: THREE.Mesh[] = [];
  private readonly bits: Bit[] = [];
  private carts: CartView[] = [];
  private men: Man[] = [];
  private road: Road | null = null;
  private scenery: Scenery | null = null;
  private peaks: THREE.Group | null = null;
  /** Krowy, ciężarówki i pociągi, po numerach rzeczy. */
  private readonly movers = new Map<number, THREE.Object3D>();
  private built = '';
  private gone = -1;
  private size = { width: 1, height: 1 };
  private seat = { x: 0, z: 0, y: 0, fov: CHASE.fov as number };
  private quake = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.06;
    Object.assign(this.sun.shadow.camera, { left: -38, right: 38, top: 46, bottom: -26, near: 1, far: 120 });
    this.quality = new Quality(this.renderer, [this.sun]);
    this.wheels = new THREE.InstancedMesh(wheelGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }), 22 * 4);
    this.wheels.castShadow = true;
    this.bitMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ emissive: '#4a4038', emissiveIntensity: 0.6 }), BITS);
    this.arcMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.13, 1), glow(LOOK.gold), ARC);
    for (const mesh of [this.wheels, this.bitMesh, this.arcMesh]) mesh.frustumCulled = false;
    // Ramka wokół fotela, w którym wyląduje gracz: cztery narożniki i strzałka z góry.
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const corner = new THREE.Mesh(CORNER, glow(LOOK.gold));
      corner.position.set(x * 1.15, 0.18, z * 1.5);
      corner.scale.set(-x, 1, -z);
      this.frame.add(corner);
    }
    this.alarm = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.9, 28).rotateX(-Math.PI / 2), glow('#ff3b2a', 0.9));
    this.scene.add(this.sun, this.sun.target, this.sky, this.wheels, this.bitMesh, this.arcMesh, this.frame, this.alarm);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  reset(cast: readonly number[], state: DownhillState): void {
    this.art.refresh();
    for (const view of this.carts) this.scene.remove(view.root);
    for (const man of this.men) {
      this.scene.remove(man.pivot);
      (man.driver.geometry as THREE.BufferGeometry).dispose();
    }
    this.carts = state.carts.map(() => this.cartView());
    this.men = cast.map((general, id) => this.man(general, id));
    this.bits.length = 0;
    this.quake = 0;
    this.built = '';
    this.setUp(state);
  }

  /** Nowa góra na każdy bieg. */
  private setUp(state: DownhillState): void {
    const key = `${state.seed}:${state.race}`;
    if (key === this.built) return;
    this.built = key;
    this.gone = -1;
    if (this.scenery) {
      this.scene.remove(this.scenery.root, this.peaks!);
      this.scenery.dispose();
    }
    for (const object of this.movers.values()) this.scene.remove(object);
    this.movers.clear();
    this.lights.forEach((light) => this.scene.remove(light));
    this.lights.length = 0;
    const mood = moodOf(state.race);
    this.road = new Road(trackIn(state));
    this.scenery = new Scenery(this.road);
    this.scenery.near(0, true);
    this.peaks = horizon(mood);
    this.scene.add(this.scenery.root, this.peaks);
    this.scene.background = skyOf(mood);
    this.scene.fog = new THREE.Fog(mood.haze, 95, 285);
    this.sun.color.set(mood.sun);
    this.sun.intensity = mood.power;
    this.sun.userData.from = mood.from;
    this.sky.color.set(mood.above);
    this.sky.groundColor.set(mood.below);
    this.sky.intensity = mood.fill;
    for (const it of this.road.track.things) {
      const object = it.kind === 'cow' ? this.cow.clone() : it.kind === 'truck' ? this.trucks[it.up ? 1 : 0]!.clone() : it.kind === 'train' ? this.train.clone() : null;
      if (!object) continue;
      object.visible = false;
      this.movers.set(it.id, object);
      this.scene.add(object);
      if (it.kind !== 'train') continue;
      for (const side of [-1, 1]) for (const k of [0, 1]) {
        const light = new THREE.Mesh(BULB, glow('#ff3b2a'));
        this.road.at(it.y - 3.4, side * (this.road.half(it.y) + 0.9) + (k - 0.5) * 0.7, 2.7, light.position);
        this.lights.push(light);
        this.scene.add(light);
      }
    }
    this.seat = { x: 0, z: 0, y: state.players[0]?.y ?? 0, fov: CHASE.fov };
  }

  private cartView(): CartView {
    const root = new THREE.Group();
    const sprung = new THREE.Group();
    const rocket = this.rocket.clone();
    const flame = this.flame.clone();
    const ring = new THREE.Mesh(RING, glow(LOOK.white, 0.85));
    ring.position.y = 0.07;
    rocket.add(flame);
    flame.position.z = -0.1;
    sprung.add(rocket);
    root.add(sprung, ring);
    root.visible = false;
    this.scene.add(root);
    return { root, sprung, kind: -1, body: null, model: null, rocket, flame, ring, yaw: 0, roll: 0, bounce: 0, speed: 0, spin: 0, grit: 0 };
  }
  private man(general: number, id: number): Man {
    const driver = driverMesh(this.art, general);
    driver.scale.setScalar(SIZE);
    const pivot = new THREE.Group();
    const figure = new Figure(this.art, general, false);
    figure.root.scale.setScalar(SIZE);
    figure.root.position.y = -0.95;
    const helmet = this.helmet.clone();
    pivot.add(figure.root);
    pivot.visible = helmet.visible = false;
    pivot.rotation.order = 'YXZ';
    this.scene.add(pivot, helmet);
    return { driver, pivot, figure, arm: figure.root.getObjectByName('arm')!, helmet, tilt: 0, yaw: id, grit: 0, cart: -1 };
  }

  onEvents(events: readonly GameEvent[], state: DownhillState, human: number): void {
    const { road } = this;
    for (const e of events) {
      if (e.type === 'grid') this.setUp(state);
      if (!road) continue;
      const shake = (id: number, power: number) => id === human && (this.quake = Math.max(this.quake, power));
      const at = (id: number) => road.at(state.players[id]!.y, state.players[id]!.x, state.players[id]!.z + 0.6).clone();
      if (e.type === 'hit' && e.what === 'bale') {
        const it = road.track.things[e.thing]!;
        this.burst(road.at(it.y, it.x, 0.9).clone(), 26, LOOK.hay, 5, 0.17, e.player >= 0 ? state.players[e.player]!.v * 0.6 : 8);
      } else if (e.type === 'hit') {
        if (e.player >= 0) shake(e.player, 0.75);
        const c = e.cart >= 0 ? state.carts[e.cart]! : state.players[e.player]!;
        this.burst(road.at(c.y + 1, c.x, 0.7).clone(), 12, e.what === 'rock' || e.what === 'wall' ? LOOK.rock : LOOK.wood, 4.5, 0.12, c.v * 0.5);
      }
      if (e.type === 'wreck') {
        const c = state.carts[e.cart]!;
        this.burst(road.at(c.y, c.x, Math.max(0.6, c.z + 0.6)).clone(), 30, [...LOOK.wood, LOOK.red, LOOK.ink], 8, 0.2, c.v * 0.5);
        if (e.player >= 0) shake(e.player, 1);
      }
      if (e.type === 'seat') {
        this.burst(at(e.player), 9, LOOK.smoke, 3, 0.16, state.players[e.player]!.v * 0.9);
        shake(e.player, 0.35);
        if (e.on >= 0) {
          // Wyrzucony z fotela dostaje prędkość w bok. Oś X drogi biegnie przeciwnie do lokalnej osi X kierowcy.
          this.men[e.on]!.figure.receiveHit(state.tick, -state.players[e.on]!.vx, 0, 0.8);
          shake(e.on, 0.8);
        }
      }
      if (e.type === 'bar') {
        this.men[e.player]!.figure.receiveHit(state.tick, 0, -1, 1);
        shake(e.player, 0.9);
        this.burst(at(e.player).add(V.set(0, 1, 0)), 10, [LOOK.gold, LOOK.white], 5, 0.1, 4);
      }
      if (e.type === 'fire') {
        shake(e.player, 0.5);
        this.burst(at(e.player), 16, LOOK.fire, 5, 0.2, 0);
      }
      if (e.type === 'load') this.burst(at(e.player), 12, [LOOK.gold, LOOK.red], 5, 0.11, state.players[e.player]!.v * 0.9);
      if (e.type === 'land') {
        const c = state.carts[e.cart]!;
        this.carts[e.cart]!.bounce = -Math.min(0.5, e.power * 0.05);
        this.burst(road.at(c.y, c.x, c.z + 0.2).clone(), 8, LOOK.smoke, 3, 0.2, c.v * 0.7);
        if (e.player >= 0) shake(e.player, Math.min(0.7, e.power * 0.07));
      }
      if (e.type === 'bump') {
        const [a, b] = [state.carts[e.cart]!, state.carts[e.on]!];
        this.burst(road.at((a.y + b.y) / 2, (a.x + b.x) / 2, 0.7).clone(), 5, [LOOK.gold, LOOK.white], 3.5, 0.07, a.v);
        for (const c of [a, b]) if (c.driver >= 0) shake(c.driver, Math.min(0.5, e.power * 0.08));
      }
      if (e.type === 'helmet') this.burst(at(e.player).add(V.set(0, -0.5, 0)), 9, [LOOK.gold, '#fff6cf'], 5, 0.06, state.players[e.player]!.v * 0.8);
      if (e.type === 'home' && e.place <= 3) for (const s of [-1, 1]) this.burst(road.at(road.track.length, s * 7, 4).clone(), 26, [LOOK.gold, LOOK.red, LOOK.white, '#58b4d8'], 7, 0.13, 0);
    }
  }

  /** Odpryski lecą na boki i trochę z tym, od czego odpadły. */
  private burst(at: THREE.Vector3, count: number, colors: readonly string[], power: number, size: number, along: number): void {
    const turn = this.road ? this.road.yaw(this.seat.y) : 0;
    for (let i = 0; i < count; i++) {
      if (this.bits.length >= BITS) this.bits.shift();
      const s = () => (Math.random() - 0.5) * power;
      this.bits.push({ x: at.x + s() * 0.08, y: at.y + Math.random() * 0.3, z: at.z + s() * 0.08, vx: s() + Math.sin(turn) * along, vy: Math.random() * power * 0.8, vz: s() + Math.cos(turn) * along, life: 0.5 + Math.random() * 0.6, size: size * (0.6 + Math.random() * 0.8), fall: 11, grow: 0, color: new THREE.Color(colors[i % colors.length]) });
    }
  }
  private puff(at: THREE.Vector3, color: string, size: number, rise: number, life: number): void {
    if (this.bits.length >= BITS) this.bits.shift();
    this.bits.push({ x: at.x, y: at.y, z: at.z, vx: (Math.random() - 0.5) * 0.9, vy: rise, vz: (Math.random() - 0.5) * 0.9, life, size, fall: -0.4, grow: 1.2, color: new THREE.Color(color) });
  }

  private project(v: THREE.Vector3): Spot {
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height, on: v.z < 1 && Math.abs(v.x) < 1.05 && v.y > -1 && v.y < 1 };
  }
  /** Nad głową generała. Daleko za kamerą i przed nią podpisów nie ma. */
  crown(state: DownhillState, id: number, high = 2.7): Spot {
    const p = state.players[id]!;
    const far = p.y - this.seat.y;
    const spot = this.project(this.road!.at(p.y, p.x, p.z + high, V));
    return { ...spot, on: spot.on && p.how !== 'down' && far > -4 && far < 42 };
  }
  cartSpot(state: DownhillState, at: number, high = 2.7): Spot {
    const c = state.carts[at]!;
    return this.project(this.road!.at(c.y, c.x, c.z + high, V));
  }

  render({ state, alpha, time, dt, eye }: Look<DownhillState>): void {
    this.setUp(state);
    const { road } = this;
    if (!road) return;
    const ahead = state.phase === 'over' || state.phase === 'grid' ? 0 : alpha * TICK;
    const me = eye >= 0 ? state.players[eye]! : null;
    const lead = me ?? state.players[ranking(state)[0]!]!;
    this.chase(lead, ahead, dt, !me);
    this.scenery!.near(this.seat.y);
    if (this.gone !== state.gone.length) {
      this.gone = state.gone.length;
      this.scenery!.sync(state.gone);
    }
    state.carts.forEach((cart, i) => this.paintCart(this.carts[i]!, cart, state, ahead, time, dt));
    state.players.forEach((p, id) => this.paintMan(this.men[id]!, p, id, state, ahead, time, dt));
    this.paintWheels(state);
    this.traffic(state, state.tick + alpha, time);
    this.marks(state, eye, time);
    this.fleck(dt);
    this.shoot(time, dt);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private chase(p: Player, ahead: number, dt: number, free: boolean): void {
    const { seat } = this;
    const y = p.y + p.v * ahead;
    const k = Math.abs(y - seat.y) > 40 ? 1 : soft(dt, free ? 3 : 22);
    seat.y += (y - seat.y) * k + (k < 1 ? p.v * dt * (1 - k) : 0);
    seat.x += (p.x * 0.84 - seat.x) * soft(dt, 7);
    seat.z += (Math.max(0, p.z) * 0.55 - seat.z) * soft(dt, 5);
    seat.fov += (CHASE.fov + clamp((p.v - 20) / 15) * CHASE.fast - seat.fov) * soft(dt, 4);
  }

  private paintCart(view: CartView, cart: Cart, state: DownhillState, ahead: number, time: number, dt: number): void {
    const road = this.road!;
    view.root.visible = cart.kind >= 0 && cart.y > this.seat.y - 24 && cart.y < this.seat.y + 250;
    if (!view.root.visible) return;
    if (view.kind !== cart.kind) {
      if (view.body) view.sprung.remove(view.body);
      view.kind = cart.kind;
      view.model = this.models[cart.kind]!;
      view.body = view.model.body.clone();
      view.sprung.add(view.body);
      view.rocket.position.set(...view.model.rocket);
    }
    const y = cart.y + cart.v * ahead;
    const fast = Math.max(6, cart.v);
    view.yaw += (-Math.atan2(cart.vx, fast) * 0.95 - view.yaw) * soft(dt, 14);
    view.roll += (clamp(cart.vx * 0.02, -0.16, 0.16) - view.roll) * soft(dt, 8);
    view.speed += (-view.bounce * 190 - view.speed * 13) * dt;
    view.bounce += view.speed * dt;
    const flying = cart.z > 0.08 && floorAt(state, road.track, cart.y, cart.x, cart.z) < cart.z - 0.06;
    road.place(view.root, y, cart.x + cart.vx * ahead, Math.max(-9, cart.z + (flying ? cart.vz * ahead : 0)), view.yaw);
    if (flying) view.root.rotation.x -= clamp(cart.vz * 0.045, -0.35, 0.35);
    else if (cart.vz > 0.6) view.root.rotation.x -= clamp(cart.vz / fast, 0, 0.5);
    const hurt = CARTS[cart.kind]!.hp - cart.hp;
    const last = cart.hp === 1 && hurt > 0;
    const rattle = this.calm || flying ? 0 : (cart.v / 26) * (0.012 + hurt * 0.008);
    view.sprung.position.y = view.bounce + Math.sin(time / 23 + cart.y) * rattle;
    view.sprung.rotation.set(Math.sin(time / 31 + cart.y * 0.3) * rattle * 0.7, 0, view.roll + (last ? -0.13 : 0) + Math.sin(time / 27) * rattle);
    view.spin += (cart.v * dt) / 0.3;
    const hot = cart.hot > state.tick;
    view.rocket.visible = cart.fuse || hot;
    view.flame.visible = hot;
    if (hot) view.flame.scale.set(1.35, 1.35, 1.15 + Math.sin(time / 19) * 0.35);
    const rider = cart.driver >= 0 ? state.players[cart.driver]! : null;
    view.ring.visible = !!rider && state.phase === 'race' && state.tick - rider.seated < RULES.grace && rider.seated > 0;
    if (view.ring.visible) view.ring.rotation.y = time / 300;
    view.grit -= dt;
    if (view.grit > 0 || cart.v < 8 || flying || cart.y > this.seat.y + 90) return;
    view.grit = hot ? 0.022 : 0.055;
    if (hot) this.puff(road.at(y - 1.2 - Math.random() * 1.2, cart.x - (view.model!.rocket[0] ?? 0) + (Math.random() - 0.5) * 0.7, cart.z + 0.5 + Math.random() * 0.6, V), LOOK.smoke[Math.floor(Math.random() * 3)]!, 0.13 + Math.random() * 0.2, 0.5 + Math.random() * 1.6, 0.35 + Math.random() * 0.4);
    else this.puff(road.at(y - 1, cart.x + (Math.random() - 0.5) * 1.5, cart.z + 0.12, V), road.places[Math.floor(clamp(y, 0, road.places.length - 1))]!.road[0], 0.12 + Math.random() * 0.1, 0.6, 0.42);
    if (last) this.puff(road.at(y, cart.x, cart.z + 1.1, V), LOOK.iron, 0.2, 1.4, 0.8);
  }

  private paintWheels(state: DownhillState): void {
    let n = 0;
    this.carts.forEach((view, i) => {
      if (!view.root.visible || !view.model) return;
      const cart = state.carts[i]!;
      view.root.updateMatrixWorld();
      const lost = cart.hp === 1 && CARTS[cart.kind]!.hp > 1;
      view.model.wheels.forEach(([x, z, r], k) => {
        // Przy ostatnim życiu z przodu nie ma już koła.
        if (lost && k === 1) return;
        dummy.position.set(x, r, z);
        dummy.rotation.set(view.spin * (0.3 / r), 0, 0);
        dummy.scale.setScalar(r);
        dummy.updateMatrix();
        this.wheels.setMatrixAt(n++, local.multiplyMatrices(view.root.matrixWorld, dummy.matrix));
      });
    });
    this.wheels.count = n;
    this.wheels.instanceMatrix.needsUpdate = true;
  }

  private paintMan(man: Man, p: Player, id: number, state: DownhillState, ahead: number, time: number, dt: number): void {
    const road = this.road!;
    const cart = p.how === 'ride' ? p.cart : -1;
    if (man.cart !== cart) {
      man.cart = cart;
      man.driver.removeFromParent();
      if (cart >= 0) this.carts[cart]!.sprung.add(man.driver);
    }
    if (cart >= 0) {
      const { model } = this.carts[cart]!;
      if (model) man.driver.position.set(0, model.seat[1] + (this.calm ? 0 : Math.sin(time / 90 + id) * 0.015), model.seat[0]);
      // Przechyla się w zakręcie i ogląda na rywala, który na niego leci.
      man.driver.rotation.set(0, 0, clamp(-p.vx * 0.028, -0.25, 0.25));
    }
    const out = p.how === 'air' || p.how === 'slide';
    man.pivot.visible = out && p.y > this.seat.y - 20 && p.y < this.seat.y + 220;
    man.helmet.visible = man.pivot.visible && p.how === 'slide';
    if (!man.pivot.visible) return;
    const flying = p.how === 'air';
    const thrown = flying && p.numb > state.tick;
    const hop = flying && !thrown && p.aim === p.cart;
    const since = (state.tick - p.since) / 60 + ahead;
    const y = p.y + p.v * ahead;
    const x = p.x + p.vx * ahead;
    const z = p.z + p.vz * ahead;
    const want = thrown ? -since * 9 : flying ? (hop ? -0.25 : 1.15) : -1.3;
    man.tilt = thrown ? want : man.tilt + (want - man.tilt) * soft(dt, 13);
    // Na hełmie kręci się powoli w kółko.
    man.yaw = flying ? man.yaw + (-Math.atan2(p.vx * 1.6, 14) - man.yaw) * soft(dt, 9) : this.calm ? 0 : man.yaw + dt * (2.1 + Math.abs(p.vx) * 0.4) * (id % 2 ? 1 : -1);
    const bump = flying || this.calm ? 0 : Math.abs(Math.sin(time / 70 + id)) * 0.05;
    road.at(y, x, z + (flying ? 0.95 * SIZE : 0.72) + bump, man.pivot.position);
    man.pivot.rotation.set(man.tilt, road.yaw(y) + man.yaw, 0);
    // W locie podciąga nogi, a wyrzucony i na hełmie macha nimi, jak w pozostałych grach.
    const air = (2 * RULES.leap.up) / RULES.gravity;
    const motion: Motion = flying && !thrown ? { kind: 'jump', at: clamp(0.08 + since / air, 0.08, 0.9) }
      : { kind: 'fall', at: thrown ? clamp(since * 1.6, 0.2, 0.8) : 0.5 + 0.28 * Math.sin(time / 150 + id * 2) };
    const hit = thrown ? man.figure.hitAt(state.tick + ahead / TICK, man.yaw) : undefined;
    man.figure.pose({ motion, hit, loaded: false, calm: this.calm, holdRight: true, speed: flying && !thrown ? 2.4 : 0, sideSpeed: 0, slope: 0, charging: false, stunned: thrown || !flying, stack: [], time: time + id * 300, dt });
    man.arm.rotation.x = flying ? (hop ? -2.7 : -2.9) : -2.5 + Math.sin(time / 110 + id) * 0.5;
    if (!man.helmet.visible) return;
    road.place(man.helmet, y, x, z + 0.02 + bump, man.yaw);
    man.grit -= dt;
    if (man.grit > 0 || p.v < 5 || p.z > 0.3) return;
    man.grit = 0.035;
    this.burst(road.at(y - 0.6, x + (Math.random() - 0.5) * 0.7, z + 0.08, V).clone(), 1, [LOOK.gold, '#fff6cf'], 2.6, 0.05, p.v * 0.35);
  }

  /** Ciężarówki, krowy i pociągi stoją tam, gdzie widzą je zasady. */
  private traffic(state: DownhillState, tick: number, time: number): void {
    const road = this.road!;
    let lamp = 0;
    for (const it of road.track.things) {
      const object = this.movers.get(it.id);
      if (!object) continue;
      const near = it.y > this.seat.y - 150 && it.y < this.seat.y + 260;
      if (it.kind === 'truck') {
        const y = truckAt(state, it, tick);
        object.visible = near && y > this.seat.y - 30;
        if (object.visible) road.place(object, y, it.x, this.calm ? 0 : Math.abs(Math.sin(time / 60 + it.id)) * 0.02);
      } else if (it.kind === 'cow') {
        const cow = cowAt(it, tick);
        object.visible = near;
        // Głową w stronę, w którą idzie.
        road.place(object, it.y, cow.x, this.calm ? 0 : Math.abs(Math.sin(time / 190 + it.id)) * 0.05, -cow.way * 1.45);
      } else {
        const left = trainAt(it, tick);
        const since = left > 0 ? it.long - left : left;
        const half = road.half(it.y);
        const speed = (41 + half * 2) / (it.long / 60);
        const front = -half + (since * speed) / 60;
        object.visible = near && front > -150 && front < 150;
        if (object.visible) this.cross(object, it, front - 20);
        const soon = left > 0 || left > -100;
        for (let k = 0; k < 4; k++) this.lights[lamp + k]!.visible = near && soon && Math.floor(time / 260) % 2 === k % 2;
        lamp += 4;
      }
    }
  }
  /** Pociąg jedzie w poprzek, poziomo, od lewej do prawej. */
  private cross(object: THREE.Object3D, it: Thing, x: number): void {
    const road = this.road!;
    road.at(it.y, x, 0.1, object.position);
    object.rotation.set(0, road.yaw(it.y) - Math.PI / 2, 0);
  }

  private marks(state: DownhillState, eye: number, time: number): void {
    const road = this.road!;
    const me = eye >= 0 ? state.players[eye]! : null;
    const live = !!me && state.phase === 'race' && !me.place;
    const ready = live && (me.how === 'slide' ? state.tick - me.since >= RULES.slide.wait : me.how === 'ride' && state.tick >= me.wound && me.numb <= state.tick);
    const { side, lean } = this.aim;
    this.target = live && me.how === 'air' && me.aim !== me.cart && me.numb <= state.tick ? me.aim : ready && (side || lean) ? targetOf(state, eye, side, lean) : -1;
    const cart = this.target >= 0 ? state.carts[this.target]! : null;
    this.frame.visible = this.arcMesh.visible = !!cart && cart.kind >= 0;
    if (cart && this.frame.visible) {
      const view = this.carts[this.target]!.root;
      this.frame.position.copy(view.position);
      this.frame.rotation.copy(view.rotation);
      this.frame.scale.setScalar(this.calm ? 1 : 1 + Math.sin(time / 90) * 0.06);
      // Kropki pokazują tor skoku.
      road.at(me!.y, me!.x, me!.z + 1.4, V);
      road.at(cart.y, cart.x, cart.z + 1.3, W);
      const high = me!.how === 'air' ? 0 : 1.7;
      for (let i = 0; i < ARC; i++) {
        const t = ((i + (this.calm ? 0.5 : (time / 130) % 1)) / ARC) * 0.92 + 0.04;
        dummy.position.lerpVectors(V, W, t);
        dummy.position.y += Math.sin(t * Math.PI) * high;
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(me!.how === 'air' ? 0.6 : 1);
        dummy.updateMatrix();
        this.arcMesh.setMatrixAt(i, dummy.matrix);
      }
      this.arcMesh.instanceMatrix.needsUpdate = true;
    }
    // Ktoś leci na fotel gracza.
    const foe = live && me.how === 'ride' ? state.players.some((o, i) => i !== eye && o.how === 'air' && o.aim === me.cart && o.numb <= state.tick) : false;
    this.alarm.visible = foe;
    if (!foe) return;
    road.place(this.alarm, me!.y, me!.x, me!.z + 0.1);
    this.alarm.scale.setScalar(1 + (this.calm ? 0 : (time / 400) % 0.35));
  }

  private fleck(dt: number): void {
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]!;
      b.life -= dt;
      if (b.life <= 0) {
        this.bits.splice(i, 1);
        continue;
      }
      b.vy -= b.fall * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.size += b.grow * b.size * dt;
    }
    this.bits.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.life * 7, b.life * 5, 0);
      dummy.scale.setScalar(b.size * Math.min(1, b.life * 4));
      dummy.updateMatrix();
      this.bitMesh.setMatrixAt(i, dummy.matrix);
      this.bitMesh.setColorAt(i, b.color);
    });
    this.bitMesh.count = this.bits.length;
    this.bitMesh.instanceMatrix.needsUpdate = true;
    if (this.bitMesh.instanceColor) this.bitMesh.instanceColor.needsUpdate = true;
  }

  private shoot(time: number, dt: number): void {
    const road = this.road!;
    const { seat, camera } = this;
    this.quake = Math.max(0, this.quake - dt * 2.6);
    const jolt = this.calm ? 0 : this.quake * this.quake * 0.3;
    camera.aspect = this.size.width / this.size.height;
    camera.fov = this.calm ? CHASE.fov : seat.fov;
    road.at(seat.y - CHASE.back, seat.x, seat.z + CHASE.up, camera.position);
    camera.position.x += Math.sin(time / 17) * jolt;
    camera.position.y += Math.cos(time / 13) * jolt;
    camera.lookAt(road.at(seat.y + CHASE.ahead, seat.x * 0.94, seat.z * 0.6 + CHASE.aim, V));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const centre = road.at(seat.y + 16, 0, 0, V);
    const [x, y, z] = this.sun.userData.from as [number, number, number];
    // Cień przesuwa się skokami, żeby krawędzie nie migotały.
    centre.set(Math.round(centre.x), Math.round(centre.y), Math.round(centre.z));
    this.sun.target.position.copy(centre);
    this.sun.position.set(centre.x + x * 3, centre.y + y * 3, centre.z + z * 3);
    this.peaks!.position.set(camera.position.x, camera.position.y - 30, camera.position.z);
    this.scene.updateMatrixWorld();
  }
}
const BULB = new THREE.SphereGeometry(0.24, 10, 8);
const RING = new THREE.RingGeometry(1.35, 1.55, 6, 1).rotateX(-Math.PI / 2);
const CORNER = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.75, 0);
  shape.lineTo(0.75, 0.2);
  shape.lineTo(0.2, 0.2);
  shape.lineTo(0.2, 0.75);
  shape.lineTo(0, 0.75);
  return new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2);
})();
