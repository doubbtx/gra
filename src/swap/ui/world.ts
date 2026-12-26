import * as THREE from 'three';
import { Art, Figure } from '../../ui/figure.ts';
import { HEAD_TOP } from '../../ui/model.ts';
import { C } from '../../ui/palette.ts';
import { UNITS } from '../../ui/yard.ts';
import { RULES } from '../data/rules.ts';
import { chairOf, isDown } from '../sim/brawl.ts';
import type { GameEvent, Hall, SwapState } from '../sim/types.ts';
import { bandage, bustModel, CHAIR_REST, chairModel, hallModel } from './models.ts';

type Point = { x: number; y: number };
export type Positions = { bodies: Point[]; chairs: Point[] };
const at = ({ x, y }: Point): Point => ({ x, y });
export const positionsOf = (state: SwapState): Positions => ({ bodies: state.bodies.map(at), chairs: state.chairs.map(at) });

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
type Actor = { figure: Figure; hat: THREE.Mesh; arm: THREE.Object3D; wounds: THREE.Object3D[]; shield: THREE.Mesh };
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; total: number; size: number; color: THREE.Color };

const MAX_BITS = 240;
/** Wysokość paska z wynikami. */
const BAR = 60;
const TILT = new THREE.Vector3(0, 0.78, 0.63).normalize();
const UP = new THREE.Vector3(0, TILT.z, -TILT.y);
/** Tak kamera patrzy na zwycięzcę. */
const LOW = new THREE.Vector3(0, 0.2, 1).normalize();
const PODIUM = { x: 6.5, y: 0.58, z: -1.4 };
const FOV = 30;
/** Środek stojącego i leżącego generała nad parkietem, w metrach. Wokół niego pada. */
const CENTRE = 1;
const LYING = 0.6;
/** Bańka nietykalnego. Ten sam znak co w Jednym naboju. */
const BUBBLE = new THREE.SphereGeometry(1.35, 20, 14);

export class World {
  readonly art = new Art();
  private readonly hall: Hall;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 200);
  private actors: Actor[] = [];
  private readonly chairs: THREE.Object3D[] = [];
  private readonly flying: THREE.Mesh[] = [];
  private from: number[] = [];
  private readonly bits: Bit[] = [];
  private readonly dust: THREE.InstancedMesh;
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
  calm = false;

  constructor(canvas: HTMLCanvasElement, hall: Hall) {
    this.hall = hall;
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
    const chair = chairModel();
    for (let i = 0; i < hall.chairs.length; i++) {
      const copy = chair.clone();
      copy.rotation.order = 'YXZ';
      this.chairs.push(copy);
      this.scene.add(copy);
    }
    // Czapka i ręka muszą dać się znaleźć w gotowej figurce, bo tu się zmieniają.
    for (const general of this.art.generals) {
      general.hat.name = 'hat';
      general.free.name = 'arm';
    }
    this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.1 }), MAX_BITS);
    this.dust.frustumCulled = false;
    this.dust.count = 0;
    this.dust.setColorAt(0, new THREE.Color());
    this.mine = ring(C.gold, false);
    this.next = ring('#ffffff', true);
    this.scene.add(this.dust, this.mine, this.next);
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
    for (const { figure } of this.actors) this.scene.remove(figure.root);
    for (const hat of this.flying) this.scene.remove(hat);
    this.flying.length = this.bits.length = 0;
    this.distance = this.shake = 0;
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
      return { figure, hat, arm: figure.root.getObjectByName('arm')!, wounds, shield };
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

  /** Czubek czapki na głowie danego ciała. */
  overHead(body: number): Spot {
    const { root } = this.actors[body]!.figure;
    // Nad leżącym podpis wisi nad brzuchem, bo głowa leży daleko od obwódki.
    const lies = Math.min(1, -root.rotation.x / 1.5);
    return this.project(new THREE.Vector3(root.position.x, root.position.y + HEAD_TOP + 0.62 - lies * 1.6, root.position.z));
  }

  /** Czapka gracza, także w locie. */
  hatOf(player: number, body: number): Spot {
    const hat = this.flying[player]!;
    return hat.visible ? this.project(hat.position.clone()) : this.overHead(body);
  }

  /** Środek ciała i jego promień na ekranie. */
  middle(body: number): Spot & { r: number } {
    const { x, z } = this.actors[body]!.figure.root.position;
    const a = this.project(new THREE.Vector3(x, 1, z));
    return { ...a, r: this.project(new THREE.Vector3(x + 1, 1, z)).x - a.x };
  }

  onEvents(events: readonly GameEvent[], state: SwapState): void {
    for (const e of events) {
      if (e.type === 'swap') this.from = e.from;
      if (e.type === 'hit') {
        const b = state.bodies[e.body]!;
        this.shake = Math.max(this.shake, e.chair ? 0.16 : 0.07);
        for (let i = 0; i < 7; i++) this.puff(b.x - e.dirX * 20, b.y - e.dirY * 20, 62, 3.4, i % 2 ? '#fff4d6' : C.gold, 0.35, 0.17);
      }
      if (e.type === 'block') {
        // Cios odbity od nietykalnego: widać, że doszedł, choć nic nie zabrał.
        const b = state.bodies[e.body]!;
        for (let i = 0; i < 6; i++) this.puff(b.x, b.y, 74, 3, '#a9dcff', 0.3, 0.13);
      }
      if (e.type === 'crash') for (let i = 0; i < 12; i++) this.puff(e.x, e.y, 40, 4.6, i % 3 ? '#d9a441' : '#8b2231', 0.7, 0.2);
      if (e.type === 'knockout' || e.type === 'dash' || e.type === 'stand') {
        const b = state.bodies[e.body]!;
        for (let i = 0; i < (e.type === 'dash' ? 5 : 9); i++) this.puff(b.x, b.y, 8, 2.6, '#e9d9c4', 0.5, 0.26);
      }
      if (e.type === 'chair') {
        const c = state.chairs[e.chair]!;
        for (let i = 0; i < 5; i++) this.puff(c.x, c.y, 8, 1.8, '#e9d9c4', 0.4, 0.2);
      }
    }
  }

  private puff(x: number, y: number, z: number, speed: number, color: string, life: number, size: number): void {
    if (this.bits.length >= MAX_BITS) return;
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    const total = life * (0.7 + Math.random() * 0.6);
    this.bits.push({ x: x / UNITS, y: z / UNITS, z: y / UNITS, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: Math.random() * speed, life: total, total, size: size * (0.7 + Math.random() * 0.6), color: new THREE.Color(color) });
  }

  private moveBits(dt: number): void {
    const dummy = new THREE.Object3D();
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
    if (this.dust.instanceColor) this.dust.instanceColor.needsUpdate = true;
  }

  render(frame: Frame): void {
    const dt = Math.min(frame.dt, 0.05);
    this.keepSmooth(frame.dt);
    for (const body of frame.state.bodies) this.poseBody(frame, body.id, dt);
    this.poseHats(frame);
    this.poseChairs(frame);
    this.poseRings(frame);
    this.moveBits(dt);
    this.moveCamera(frame, dt);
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
      for (const x of [-0.3, W + 0.3]) for (const [y, z] of [[0, D + 0.3], [2.9, 0]] as const) {
        const q = new THREE.Vector3(x, y, z).sub(wantLook);
        want = Math.max(want, q.dot(TILT) + Math.abs(q.x) / sideRoom, q.dot(TILT) + Math.abs(q.dot(UP)) / upRoom);
      }
    }
    const pace = !this.distance || this.calm ? 1 : 1 - Math.exp(-dt * 5);
    this.distance += (want - this.distance) * pace;
    this.look.lerp(wantLook, pace);
    this.tilt.lerp(frame.winner >= 0 ? LOW : TILT, pace).normalize();
    this.covered += (frame.covered - this.covered) * pace;
    this.shake *= Math.exp(-dt * 9);
    this.camera.position.copy(this.look).addScaledVector(this.tilt, this.distance);
    this.camera.lookAt(this.look);
    if (!this.calm) this.camera.position.x += Math.sin(frame.time / 17) * this.shake;
    this.camera.setViewOffset(width, height, (-this.covered * width) / 2, frame.winner >= 0 ? 0 : -BAR / 2, width, height);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  private static between(a: Point | undefined, b: Point, t: number): Point {
    // Nowe krzesło pojawia się na swoim miejscu, a nie jedzie przez salę.
    if (!a || Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 60) return b;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  private poseBody(frame: Frame, id: number, dt: number): void {
    const { state, time, alpha } = frame;
    const b = state.bodies[id]!;
    const { figure, hat, arm, wounds, shield } = this.actors[id]!;
    const { root } = figure;
    const still = state.phase === 'swap' || state.phase === 'over';
    const p = World.between(frame.previous.bodies[id], b, alpha);
    const now = state.tick + alpha;
    const down = isDown(state, b);
    root.position.set(p.x / UNITS, 0, p.y / UNITS);
    root.rotation.set(0, Math.atan2(b.aimX, b.aimY), 0);
    // `pose` liczy prędkość w jednostkach na tick.
    const speed = still || down ? 0 : Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    figure.pose({ loaded: false, speed, sideSpeed: still ? 0 : -b.vx * b.aimY + b.vy * b.aimX, forward: still ? 0 : b.vx * b.aimX + b.vy * b.aimY, slope: 0, charging: now < b.dashUntil, stunned: b.stunnedUntil > state.tick && !down, stack: [], time: time + id * 300, dt });

    // Ręce wydłużają się jak w kreskówce i schodzą razem. Pięści sięgają dokładnie tam, gdzie symulacja szuka trafionych.
    const swing = b.punchAt < 0 || down ? 1 : (now - b.punchAt + RULES.punchWindup) / (RULES.punchWindup * 3);
    const out = swing < 0 || swing >= 1 ? 0 : swing < 1 / 3 ? swing * 3 : (1 - swing) * 1.5;
    const chair = chairOf(state, id);
    arm.rotation.x = chair ? -0.9 : -1.05 * out;
    arm.scale.set(1 - out * 0.4, 1 + out * 1.1, 1 + out * 1.1);

    if (down) {
      const since = b.downUntil - RULES.downTicks;
      const fall = Math.min(1, (now - since) / 14);
      const rise = Math.min(1, Math.max(0, b.downUntil - now) / 14);
      const lie = Math.min(fall, rise);
      // Pada na plecy wokół środka ciała, a nie stóp, więc nie wpada pod parkiet i nie ucieka z obwódki.
      root.rotation.x = (-lie * Math.PI) / 2;
      const middle = LYING + (CENTRE - LYING) * Math.cos(root.rotation.x) + (fall < 1 && !this.calm ? Math.sin(fall * Math.PI) * 0.7 : 0);
      root.position.set(0, -CENTRE, 0).applyEuler(root.rotation).add(new THREE.Vector3(p.x / UNITS, middle, p.y / UNITS));
    }
    root.visible = true;
    // Nietykalny stoi w bańce, a tuż po trafieniu w ledwo widocznej.
    const stood = b.downUntil > 0 && state.tick < b.downUntil + RULES.standTicks;
    shield.visible = !still && !down && frame.winner < 0 && b.safeUntil > state.tick;
    (shield.material as THREE.MeshBasicMaterial).opacity = stood ? 0.2 : 0.09;
    if (frame.winner >= 0) {
      root.visible = id === frame.winner;
      root.position.set(PODIUM.x, PODIUM.y, PODIUM.z);
      root.rotation.set(0, 0, 0);
    }
    wounds[0]!.visible = b.health <= 4;
    wounds[1]!.visible = b.health <= 2;

    const owner = state.players.find((q) => q.body === id)!.id;
    const source = this.art.hats[frame.cast[owner]!]!;
    hat.geometry = source.geometry;
    hat.material = source.material;
    hat.visible = state.phase !== 'swap';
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

  private poseChairs(frame: Frame): void {
    const { state, alpha, time } = frame;
    this.chairs.forEach((view, i) => {
      const chair = state.chairs[i];
      view.visible = !!chair && chair.goneUntil <= state.tick && frame.winner < 0;
      if (!chair || !view.visible) return;
      if (chair.holder >= 0) {
        // Trzyma krzesło przed sobą nogami do przodu, jak pogromca lwów.
        const { root } = this.actors[chair.holder]!.figure;
        view.position.copy(root.localToWorld(new THREE.Vector3(-0.25, 1.05, 1.05)));
        view.rotation.set(-1.25, root.rotation.y, 0);
        return;
      }
      const p = World.between(frame.previous.chairs[i], chair, alpha);
      const flies = chair.thrower >= 0;
      view.position.set(p.x / UNITS, flies ? 1.1 : CHAIR_REST, p.y / UNITS);
      view.rotation.set(flies ? time / 70 : 0, flies ? Math.atan2(chair.vx, chair.vy) : i * 1.3, 0);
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
      // Leżący zakryłby zwykłą obwódkę brzuchem.
      view.scale.setScalar(isDown(state, state.bodies[body]!) ? 1.45 : 1);
    };
    const mine = state.bodies[me.body]!;
    place(this.mine, me.body);
    this.mine.rotation.y = Math.atan2(mine.aimX, mine.aimY);
    if (me.next < 0) return;
    place(this.next, me.next);
    this.next.rotation.y = this.calm ? 0 : time / 900;
  }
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
