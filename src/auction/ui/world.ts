import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import type { Mood } from '../../ui/face.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Glances } from '../../ui/gaze.ts';
import { cheer, despairPose, type Hands } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { LOOK } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { kindOf } from '../data/things.ts';
import { crateOf, isDucking, itemsOf, onTable } from '../sim/auction.ts';
import type { AuctionState, GameEvent } from '../sim/types.ts';
import { clerkModel, CRATE, crateModel, hallModel, lotModel, paddleModel, shoeModel, stageModel } from './models.ts';

export type Spot = { x: number; y: number };
type Man = { root: THREE.Group; figure: Figure; paddle: THREE.Object3D; seat: THREE.Vector3; raisedAt: number; low: number; daze: number; mood: Mood | null; speed: number; grief: number };
/** But, który już kogoś trafił albo minął i spada. */
type Loose = { mesh: THREE.Object3D; v: THREE.Vector3; life: number };
/** Rzecz wyłożona na ladę: lata z wieka na swoje miejsce. */
type Ware = { root: THREE.Group; item: number; at: number };

/** Skrzynia stoi na środku, sprzedawca za nią, a przed nią lada na sześć rzeczy. Licytujący siedzą po bokach w dwóch rzędach. */
const BIG = 1.45;
const BASE = { y: 0.5, z: -0.2 };
const STAND = { y: 1.5, z: -2.3 };
const DESK = { y: 0.6, z: 2.5, gap: 1.72 };
const ROWS = [{ y: 0.55, z: -0.3, x: 3.7 }, { y: 1.55, z: -2.3, x: 4.3 }] as const;
const SIDE = 1.36;
/** Miejsca po jednej stronie, od najlepszego: rząd i numer od środka. */
const SEATS = [[0, 0], [0, 1], [1, 0], [0, 2], [1, 1], [0, 3], [1, 2], [1, 3]] as const;
const TURN = 0.3;
const RAISED = 50;
/** Tyle sekund rzecz leci ze skrzyni na ladę, a skrzynia spada na stół. */
const FLIGHT = 0.42;
const DROP = 0.5;
const soft = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(34, 1, 0.5, 70);
  private readonly crate = crateModel();
  private readonly wares: Ware[];
  private readonly clerk = clerkModel();
  private men: Man[] = [];
  private human = 0;
  private stage = '';
  private bump = 0;
  private readonly shoes: THREE.Object3D[] = [];
  private readonly falling: Loose[] = [];
  private readonly eye = new THREE.Vector3(0, 5, 14);
  private readonly aim = new THREE.Vector3(0, 1.2, 0);
  private size = { width: 1, height: 1 };
  private knock = 0;
  private shake = 0;
  private readonly glances = new Glances();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(LOOK.sky);
    const sun = new THREE.DirectionalLight('#fff0d8', 2.9);
    sun.position.set(-4, 12, 11);
    sun.target.position.set(0, 0.5, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 32 });
    this.quality = new Quality(this.renderer, [sun]);
    this.clerk.root.scale.setScalar(0.82);
    this.clerk.root.position.set(2.35, 0, -0.6);
    this.clerk.root.rotation.y = -0.35;
    this.crate.root.scale.setScalar(BIG);
    this.crate.lid.scale.setScalar(BIG);
    this.wares = Array.from({ length: RULES.slots }, () => ({ root: new THREE.Group(), item: -1, at: -1 }));
    const wide = RULES.slots * DESK.gap + 0.3;
    const steps = [
      { x: 0, y: STAND.y, z: STAND.z, w: 3.6, d: 1.9, turn: 0 }, { x: 0, y: BASE.y, z: BASE.z, w: 3.1, d: 2.3, turn: 0 }, { x: 0, y: DESK.y, z: DESK.z, w: wide, d: 1.35, turn: 0 },
      ...[-1, 1].flatMap((side) => ROWS.map(({ x, y, z }) => ({ x: side * (x + 1.5 * SIDE), y, z, w: 4 * SIDE + 0.5, d: 1.9, turn: 0 }))),
    ];
    this.scene.add(sun, sun.target, new THREE.HemisphereLight('#cfd9ee', '#8a7658', 1.6), hallModel(), stageModel(steps), this.clerk.root, this.crate.root, this.crate.lid, ...this.wares.map((w) => w.root));
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  reset(cast: readonly number[], _state: AuctionState, human: number): void {
    this.art.refresh();
    for (const man of this.men) this.scene.remove(man.root);
    this.human = Math.max(0, human);
    // Własne miejsce jest zawsze pierwsze z lewej przy skrzyni.
    const order = cast.map((_, i) => (this.human + i) % cast.length);
    this.men = cast.map((general, id) => {
      const k = order.indexOf(id);
      const side = k % 2 ? 1 : -1;
      const [row, from] = SEATS[Math.floor(k / 2)]!;
      const { x, y, z } = ROWS[row];
      const root = new THREE.Group();
      const figure = new Figure(this.art, general, false);
      const paddle = paddleModel(general, id);
      figure.palms[0].add(paddle);
      root.add(figure.root);
      this.scene.add(root);
      const seat = new THREE.Vector3(side * (x + from * SIDE), y, z);
      root.position.copy(seat);
      return { root, figure, paddle, seat, raisedAt: -999, low: 0, daze: 0, mood: null, speed: 0, grief: 0 };
    });
    for (const loose of this.falling.splice(0)) this.scene.remove(loose.mesh);
    this.stage = '';
    this.glances.reset();
  }

  onEvents(events: readonly GameEvent[], state: AuctionState, human: number): void {
    for (const e of events) {
      if (e.type === 'sold' || e.type === 'going' || e.type === 'unsold') this.knock = 1;
      if (e.type === 'lot') {
        this.shake = 0.5;
        for (const man of this.men) man.mood = null;
      }
      if ((e.type === 'put' || e.type === 'take' || e.type === 'ready') && crateOf(state, human).owners.includes(e.player)) this.bump = 1;
      if (e.type === 'raise') this.men[e.player]!.raisedAt = state.tick;
      if (e.type === 'reveal') this.react(e.item, state);
      if (e.type === 'count') this.settle(state, e.buyer, e.worth - e.price);
      if (e.type === 'throw') {
        this.men[e.player]!.figure.act('throw', state.tick);
        this.men[e.player]!.figure.feel('anger', 0.8);
      }
      if (e.type !== 'hit' && e.type !== 'miss') continue;
      const target = this.men[e.to]!;
      const from = target.root.position;
      const way = Math.sign(from.x - this.men[e.player]!.root.position.x) || 1;
      const mesh = shoeModel();
      mesh.position.set(from.x, from.y + 1.8, from.z + 0.35);
      this.scene.add(mesh);
      if (e.type === 'hit') {
        target.daze = 1;
        this.glances.notice(e.to, 1.6);
        if (e.to === human) this.shake = 1;
        this.falling.push({ mesh, v: new THREE.Vector3(-way * 1.5, 4, 3), life: 1.4 });
      } else this.falling.push({ mesh, v: new THREE.Vector3(way * 5, 1, -2.5), life: 1.2 });
    }
  }

  /** Kto prowadzi, ten cieszy się ze skarbu i blednie na widok miny. Reszta odwrotnie. */
  private react(item: number, state: AuctionState): void {
    const kind = kindOf(item);
    if (kind !== 0 && kind !== 3) return;
    const good = kind === 0;
    this.men.forEach((man, id) => {
      if (onTable(state).owners.includes(id)) return;
      if (id === state.leader) man.figure.feel(good ? 'joy' : 'fear', 1.6);
      else if (state.leader >= 0) man.figure.feel(good ? 'anger' : 'joy', 1);
    });
  }

  private settle(state: AuctionState, buyer: number, gain: number): void {
    if (buyer < 0) return;
    for (const id of onTable(state).owners) this.men[id]!.mood = 'joy';
    this.men[buyer]!.mood = gain >= 0 ? 'joy' : 'anger';
    if (gain < -100) this.men.forEach((man, id) => id !== buyer && man.figure.feel('joy', 1.8));
  }

  private project(v: THREE.Vector3): Spot {
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height };
  }
  /** Przód lady pod rzeczą numer `slot`. Tam wisi kartka z ceną. */
  front(slot: number): Spot {
    return this.project(new THREE.Vector3((slot - (RULES.slots - 1) / 2) * DESK.gap, DESK.y - 0.12, DESK.z + 0.7));
  }
  /** Miejsce nad czapką tego gracza. */
  above(id: number): Spot {
    const { x, y, z } = this.men[id]!.root.position;
    return this.project(new THREE.Vector3(x, y + 2.75, z));
  }

  render({ state, alpha, time, dt, eye }: Look<AuctionState>): void {
    const now = state.tick + (state.phase === 'over' ? 0 : alpha);
    const stage = `${state.phase === 'pack' ? 'pack' : 'lot'}${state.round}.${state.lot}`;
    if (this.stage !== stage) {
      this.stage = stage;
      for (const ware of this.wares) Object.assign(ware, { item: -1, at: -1 });
    }
    this.people(state, now, time, dt);
    this.box(state, now, time, dt);
    this.goods(state, now, time);
    this.boots(state, now, time, dt);
    this.knock = Math.max(0, this.knock - dt * 3.2);
    this.clerk.arm.rotation.x = -1.1 * Math.abs(Math.sin(this.knock * Math.PI * 1.5)) + 0.15;
    this.shoot(state, eye, time, dt);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private people(state: AuctionState, now: number, time: number, dt: number): void {
    const { owners } = state.phase === 'pack' ? crateOf(state, this.human) : onTable(state);
    // Patrzą na zmianę na skrzynię i na tego, kto prowadzi.
    this.glances.update(this.men.map((man) => man.figure), dt, {
      range: 11,
      also: [{ x: 0, y: 1.6, z: BASE.z }, { x: 0, y: DESK.y + 0.5, z: DESK.z }],
      focus: (id) => (Math.floor(now / 110 + id * 0.37) % 3 === 1 && state.leader >= 0 && state.leader !== id ? state.leader : this.men.length + Number(state.seen > 0 && (Math.floor(now / 90) + id) % 2 === 0)),
    });
    state.players.forEach((p, id) => {
      const man = this.men[id]!;
      const { root } = man;
      const k = owners.indexOf(id);
      const goal = k < 0 ? man.seat : new THREE.Vector3((k - (owners.length - 1) / 2) * 1.5, STAND.y, STAND.z);
      const before = root.position.clone();
      root.position.lerp(goal, dt ? soft(dt, 6) : 1);
      const walked = dt ? before.distanceTo(root.position) / dt : 0;
      man.speed += (Math.min(6, walked) - man.speed) * soft(dt, 14);
      root.rotation.y = k >= 0 ? 0 : -Math.sign(man.seat.x) * TURN;
      const up = now - man.raisedAt < RAISED || (state.phase === 'lot' && state.leader === id);
      man.low += ((isDucking(state, p) ? 1 : 0) - man.low) * soft(dt, 22);
      man.daze = Math.max(0, man.daze - dt * 0.5);
      const happy = man.mood === 'joy' && state.phase !== 'pack';
      if (happy && !this.calm) root.position.y += Math.abs(Math.sin(time / 170 + id)) * 0.02;
      root.scale.set(1 + man.low * 0.12, 1 - man.low * 0.42, 1 + man.low * 0.12);
      root.rotation.z = man.daze > 0 ? Math.sin(time / 60) * 0.12 * man.daze : 0;
      const mood: Mood | null = man.daze > 0.1 ? 'hurt' : man.low > 0.4 ? 'fear' : man.mood;
      const sway = this.calm ? 0 : Math.sin(time / 90 + id) * 0.05;
      const cover = { y: 1.9, z: 0.14, weight: man.low };
      // Kto przepłacił, łapie się za czapkę i siada na ziemi. Przed butem i tak się schyla.
      man.grief = man.mood === 'anger' && k < 0 && cover.weight <= 0.05 ? man.grief + dt : Math.max(0, Math.min(1.3, man.grief) - dt * 4);
      const sad = man.grief > 0 && cover.weight <= 0.05 ? despairPose(man.grief, this.calm) : null;
      // Tabliczka w prawej, a przed butem obie ręce na czapkę.
      const hands: Hands = cover.weight > 0.05 ? [{ x: -0.4, ...cover }, { x: 0.4, ...cover }] : sad?.hands ? sad.hands : happy ? cheer(time / 1000 + id, this.calm) : up ? [{ x: -0.84, y: 1.62 + sway, z: 0.34, pitch: sway }, null] : [null, null];
      man.figure.pose({ act: man.figure.actAt(now), hands, body: sad?.body, legs: sad?.legs, mood: mood ? { kind: mood } : undefined, loaded: false, speed: man.speed, sideSpeed: 0, slope: 0, charging: false, stunned: man.daze > 0.25, stack: [], time: time + id * 370, dt });
      man.paddle.visible = up && !happy && !sad && cover.weight <= 0.05;
    });
  }

  /** Skrzynia spada na stół, a wieko odskakuje przy pierwszej rzeczy. Przy pakowaniu stoi otwarta, dopóki nie zabije się wieka. */
  private box(state: AuctionState, now: number, time: number, dt: number): void {
    const { root, lid } = this.crate;
    this.bump = Math.max(0, this.bump - dt * 3.4);
    const since = (now - state.phaseAt) / 60;
    const packing = state.phase === 'pack';
    const falls = state.phase === 'lot' && !this.calm ? Math.max(0, 1 - since / DROP) : 0;
    const y = BASE.y + falls * falls * 9 + (this.calm ? 0 : Math.sin(this.bump * Math.PI) * 0.1);
    // Zanim wyjdzie następna rzecz, skrzynia zaczyna się trząść.
    const first = RULES.firstTicks / 60;
    const wait = state.phase === 'lot' && state.seen < RULES.slots ? (since < first ? first - since : RULES.itemTicks / 60 - ((since - first) % (RULES.itemTicks / 60))) : 9;
    const nerves = this.calm || falls ? 0 : Math.max(0, 1 - wait / 0.7);
    root.position.set(Math.sin(time / 17) * 0.035 * nerves, y, BASE.z);
    root.rotation.z = Math.sin(time / 21) * 0.025 * nerves;
    const top = y + CRATE.h * BIG + 0.07;
    const open = packing ? !state.players[this.human]!.ready : state.seen > 0;
    lid.visible = true;
    if (!open) {
      lid.position.set(root.position.x, top + Math.abs(Math.sin(time / 29)) * 0.06 * nerves, BASE.z);
      lid.rotation.set(0, 0, 0);
    } else {
      // Wieko stoi oparte o skrzynię z lewej strony.
      lid.position.set(-1.75, BASE.y + 0.9, BASE.z + 0.25);
      lid.rotation.set(0, 0, -1.25);
    }
  }

  private goods(state: AuctionState, now: number, time: number): void {
    const packing = state.phase === 'pack';
    const items = itemsOf(packing ? crateOf(state, this.human) : onTable(state));
    const top = BASE.y + CRATE.h * BIG;
    const out = packing ? { y: top + 2.2, z: BASE.z + 1 } : { y: top, z: BASE.z };
    this.wares.forEach((ware, slot) => {
      const item = packing || slot < state.seen ? items[slot]! : -1;
      if (ware.item !== item) {
        // Przy wejściu w trakcie licytacji rzeczy od razu leżą na miejscu.
        ware.at = ware.item < 0 && item >= 0 ? now : -99999;
        ware.item = item;
        ware.root.clear();
        if (item >= 0) ware.root.add(lotModel(item));
      }
      ware.root.visible = item >= 0;
      if (item < 0) return;
      const t = this.calm ? 1 : Math.min(1, (now - ware.at) / 60 / FLIGHT);
      // Przy pakowaniu rzeczy lądują w skrzyni, w dwóch rzędach, a w licytacji na ladzie.
      const to = packing ? { x: ((slot % 3) - 1) * 0.68, y: top - 0.42, z: BASE.z + (slot < 3 ? -0.34 : 0.3) } : { x: (slot - (RULES.slots - 1) / 2) * DESK.gap, y: DESK.y, z: DESK.z };
      const from = packing ? to.x : 0;
      const arc = packing ? 0 : Math.sin(t * Math.PI) * 1.5;
      const size = packing ? 0.8 : 1.2 * (0.4 + 0.6 * t);
      const land = Math.max(0, 1 - Math.abs((now - ware.at) / 60 - FLIGHT - 0.1) * 7);
      ware.root.position.set(from + (to.x - from) * t, out.y + (to.y - out.y) * (packing ? t * t : t) + arc, out.z + (to.z - out.z) * t);
      ware.root.scale.set(size * (1 + land * 0.2), size * (1 - land * 0.22), size * (1 + land * 0.2));
      const kind = kindOf(item);
      const live = !this.calm && !packing && (kind === 0 || kind === 3);
      // Skarb obraca się w świetle, a kłopot drży.
      ware.root.rotation.set(0, kind === 0 && live ? time / 900 : -0.35 + (1 - t) * 5, kind === 3 && live ? Math.sin(time / 38) * 0.035 : 0);
    });
  }

  private boots(state: AuctionState, now: number, time: number, dt: number): void {
    state.shoes.forEach((shoe, i) => {
      const mesh = (this.shoes[i] ??= this.scene.add(shoeModel()).children.at(-1)!);
      const t = Math.min(1, Math.max(0, 1 - (shoe.landsAt - now) / RULES.flyTicks));
      const [a, b] = [this.men[shoe.from]!.root.position, this.men[shoe.to]!.root.position];
      mesh.visible = true;
      // Leci łukiem przed podestem, żeby było go widać nad głowami.
      mesh.position.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + 1.9 + Math.sin(t * Math.PI) * 1.3, a.z + (b.z - a.z) * t + 0.4 + Math.sin(t * Math.PI) * 1.4);
      mesh.rotation.set(time / 70, 0.5, time / 110);
      mesh.scale.setScalar(1.5);
    });
    for (let i = state.shoes.length; i < this.shoes.length; i++) this.shoes[i]!.visible = false;
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const { mesh, v } = this.falling[i]!;
      this.falling[i]!.life -= dt;
      v.y -= 13 * dt;
      mesh.position.addScaledVector(v, dt);
      if (mesh.position.y < 0.12) {
        mesh.position.y = 0.12;
        v.set(v.x * 0.4, Math.abs(v.y) * 0.3, v.z * 0.4);
      }
      mesh.rotation.x += dt * 9;
      mesh.scale.setScalar(1.35);
      if (this.falling[i]!.life > 0) continue;
      this.scene.remove(mesh);
      this.falling.splice(i, 1);
    }
  }

  private shoot(state: AuctionState, eye: number, time: number, dt: number): void {
    const { fov, aspect } = this.camera;
    const view = 2 * Math.tan((fov * Math.PI) / 360);
    // Cała lada i wszyscy licytujący mają się zmieścić na szerokość, a na dole zostaje miejsce na cenę.
    const rows = Math.ceil(state.players.length / 2);
    const wide = Math.max(RULES.slots * DESK.gap + 0.8, 2 * (ROWS[0].x + (rows > 5 ? 3.6 : rows > 3 ? 2.6 : 1.6) * SIDE));
    const far = Math.max(10.7, wide / (view * aspect));
    const from = new THREE.Vector3(0, 5.3, DESK.z + far);
    // Kartki na ladzie mają wisieć tuż nad panelem z ceną, obojętnie jak daleko stoi kamera i jak wysokie jest okno.
    const low = Math.max(0.25, 1 - (2 * 226) / this.size.height) * Math.tan((fov * Math.PI) / 360);
    const down = Math.atan((from.y - DESK.y + 0.12) / (far - 0.7)) - Math.atan(low);
    const to = new THREE.Vector3(0, from.y - Math.tan(down) * (far + 2), DESK.z - 2);
    if (state.phase === 'pack' && eye >= 0) {
      from.set(0, 5.9, Math.max(9, 11.5 / (view * aspect)));
      to.set(0, 1.35, BASE.z);
    } else if (eye < 0) from.x = Math.sin(time / 5000) * 1.6;
    const k = dt ? soft(dt, 3.4) : 1;
    this.eye.lerp(from, k);
    this.aim.lerp(to, k);
    this.camera.position.copy(this.eye);
    this.shake *= Math.exp(-dt * 6);
    if (!this.calm) this.camera.position.y += Math.sin(time / 17) * this.shake * 0.12;
    this.camera.lookAt(this.aim);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
}
