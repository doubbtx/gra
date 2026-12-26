import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { UNITS } from '../../ui/yard.ts';
import { BODY_SCALE, CENTRE, centreOf, tiltOf, type Fall } from './fall.ts';
import { CHASE, LOOK, SUN } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { results } from '../sim/race.ts';
import { canBuild, footprint } from '../sim/track.ts';
import type { GameEvent, RunState, Track, TrapKind } from '../sim/types.ts';
import { gateArm, PODIUM, podiumModel, trackModel } from './models.ts';
import { buildScenery, type Scenery } from './scenery.ts';
import { Snowfall } from './snowfall.ts';
import { outlineShape, railsModel, TrapField } from './traps.ts';

type Point = { x: number; y: number; z: number };
export type Positions = Point[];
export const positionsOf = (state: RunState): Positions => state.players.map((p) => ({ x: p.x, y: p.y, z: p.z }));

/** `chase` biegnie za graczem, `plan` pokazuje cały tor z góry, `finish` patrzy na metę. */
export type View = { kind: 'chase'; player: number } | { kind: 'plan' } | { kind: 'finish'; player: number };

export type Frame = {
  state: RunState;
  previous: Positions;
  alpha: number;
  time: number;
  dt: number;
  cast: readonly number[];
  /** Nad kim wisi strzałka. -1, gdy nikt nie gra. */
  human: number;
  view: View;
  /** Pole pod kursorem, gdy człowiek stawia pułapkę. */
  aim: { kind: TrapKind; col: number; row: number } | null;
  /** Jaka część ekranu z lewej jest zasłonięta panelem. */
  covered: number;
  /** O ile pikseli podnieść widok z góry, żeby karta pułapki nie zasłaniała toru. */
  lift: number;
};

type Bit = Point & { vx: number; vy: number; vz: number; life: number; total: number; size: number; color: THREE.Color };
/** Zasady przestawiają gracza od razu, a na ekranie ma on tam dojść. `x`, `y`, `z` to brakująca droga w jednostkach toru. */
type Drift = Point & { since: number; ticks: number; hop: number };

const MAX_BITS = 320;
/** Śnieg i dym nie mogą zabrać miejsca wybuchom. */
const MAX_IDLE_BITS = 200;
const SPRAY = '#eef2f8';
/** Szlaban idzie w górę na końcu odliczania, więc przy starcie droga jest już wolna. */
const GATE_TICKS = 24;

export class World {
  readonly art = new Art();
  private readonly track: Track;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(CHASE.fov, 1, 0.3, 700);
  private readonly sun = new THREE.DirectionalLight(LOOK.sun, 3.7);
  private readonly field: TrapField;
  private readonly rails = railsModel();
  private readonly scenery: Scenery;
  private readonly snow = new Snowfall();
  private readonly arms: THREE.Group[] = [];
  private readonly steps = podiumModel();
  private figures: { figure: Figure; general: number }[] = [];
  private readonly falls = new Map<number, Fall>();
  private readonly drifts = new Map<number, Drift>();
  private readonly turns = new Map<number, number>();
  private last: Positions = [];
  private readonly rings: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; since: number }[] = [];
  private readonly bits: Bit[] = [];
  private readonly smoke: THREE.InstancedMesh;
  private readonly marker: THREE.Mesh;
  private readonly ghost = new THREE.Group();
  private ghostKind: TrapKind | null = null;
  private readonly cross: THREE.Group;
  private readonly eye = new THREE.Vector3(-10, 8, 9);
  private readonly look = new THREE.Vector3(5, 0, 9);
  private fov: number = CHASE.fov;
  private lift = 0;
  private settled = false;
  private above = false;
  /** Gracze na podium, od pierwszego miejsca. */
  private standing: number[] = [];
  private size = { width: 1, height: 1 };
  private pixelRatio = 1;
  private slowTime = 0;
  private smokeTime = 0;
  calm = false;

  constructor(canvas: HTMLCanvasElement, track: Track) {
    this.track = track;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.fog = new THREE.Fog(LOOK.haze, 70, 260);
    this.scenery = buildScenery(track);
    this.field = new TrapField(this.art, track);
    this.scene.add(this.scenery.root, trackModel(track), this.field.root, this.snow.root, new THREE.HemisphereLight('#a3bcff', '#8f8799', 2.05), this.sun, this.sun.target);
    const width = (track.rows * track.cell) / UNITS;
    for (const s of [-1, 1]) {
      const arm = gateArm(width / 2 + 0.7);
      arm.position.set(track.startX / UNITS + 0.75, 1.15, width / 2 + s * (width / 2 + 0.95));
      if (s > 0) arm.rotation.y = Math.PI;
      this.arms.push(arm);
    }
    this.steps.position.copy(this.podium());
    this.scene.add(...this.arms, this.steps);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.radius = 2.5;

    this.smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.12 }), MAX_BITS);
    this.smoke.frustumCulled = false;
    this.smoke.count = 0;
    this.smoke.setColorAt(0, new THREE.Color());

    this.marker = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.6, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: LOOK.gold, depthTest: false, toneMapped: false }));
    this.marker.renderOrder = 5;
    const bar = new THREE.BoxGeometry(2.4, 0.08, 0.34);
    const red = new THREE.MeshBasicMaterial({ color: '#c32633', depthTest: false });
    this.cross = new THREE.Group();
    for (const s of [-1, 1]) {
      const mesh = new THREE.Mesh(bar, red);
      mesh.rotation.y = (s * Math.PI) / 4;
      mesh.renderOrder = 6;
      this.cross.add(mesh);
    }
    this.scene.add(this.smoke, this.marker, this.ghost, this.cross);
    // Krąg pokazuje, jak daleko sięgnął wybuch.
    const reach = RULES.mineBlast / UNITS;
    for (let i = 0; i < 3; i++) {
      const mesh = new THREE.Mesh(new THREE.RingGeometry(reach * 0.9, reach, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff8a2a', transparent: true, depthWrite: false }));
      mesh.visible = false;
      this.rings.push({ mesh, since: -Infinity });
      this.scene.add(mesh);
    }
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.pixelRatio = ratio;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.snow.resize((height * ratio) / 2);
  }

  /** Na słabszym komputerze zmniejszamy rozdzielczość, bo płynność jest ważniejsza niż ostrość. */
  private keepSmooth(dt: number): void {
    this.slowTime = dt > 0.024 ? this.slowTime + dt : Math.max(0, this.slowTime - dt * 2);
    if (this.slowTime > 1.2 && this.pixelRatio > 0.75) {
      this.slowTime = 0;
      this.resize(this.size.width, this.size.height, Math.max(0.75, this.pixelRatio - 0.35));
    }
  }

  reset(): void {
    this.falls.clear();
    this.drifts.clear();
    this.turns.clear();
    this.last = [];
    // Następna partia może mieć mniej graczy.
    for (const { figure } of this.figures) this.scene.remove(figure.root);
    this.figures = [];
    if (this.art.refresh()) this.field.wear(this.art);
    this.bits.length = 0;
    this.settled = false;
  }

  /** Pole toru pod danym punktem ekranu. */
  cellAt(x: number, y: number): { col: number; row: number } | null {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2), this.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (!hit) return null;
    const col = Math.floor((hit.x * UNITS) / this.track.cell);
    const row = Math.floor((hit.z * UNITS) / this.track.cell);
    // Tuż poza torem też łapiemy, bo przy brzegu łatwo przestrzelić.
    if (row < -2 || row > this.track.rows + 1) return null;
    return { col: Math.max(0, Math.min(this.track.cols - 1, col)), row: Math.max(0, Math.min(this.track.rows - 1, row)) };
  }

  onEvents(events: readonly GameEvent[], state: RunState, time: number): void {
    for (const e of events) {
      if (e.type === 'go') this.falls.clear();
      if ((e.type === 'caught' && e.kind !== 'wire') || e.type === 'shoved') {
        const p = state.players[e.victim]!;
        this.falls.set(e.victim, { how: e.type === 'caught' ? e.kind : 'shove', since: state.tick, air: Math.max(0, (2 * p.vz) / RULES.gravity), until: p.stunnedUntil });
      }
      if (e.type === 'blast') {
        const ring = this.rings.reduce((a, b) => (b.since < a.since ? b : a));
        ring.since = time;
        ring.mesh.position.set(e.x / UNITS, 0.06, e.y / UNITS);
        for (let i = 0; i < 22; i++) this.puff(e.x, e.y, 20, 6.5, i % 3 ? '#4c4a52' : '#ffb347', 0.9, 0.55);
        for (let i = 0; i < 12; i++) this.puff(e.x, e.y, 10, 4, SPRAY, 0.8, 0.3);
      }
      if (e.type === 'ditch') {
        const p = state.players[e.player]!;
        for (let i = 0; i < 8; i++) this.puff(p.x, p.y, -10, 2.6, SPRAY, 0.6, 0.28);
      }
      if (e.type === 'shove' || e.type === 'built') {
        const at = e.type === 'shove' ? state.players[e.player]! : this.field.middle(state.traps.find((t) => t.id === e.trap)!);
        for (let i = 0; i < 5; i++) this.puff(at.x, at.y, 20, 1.8, SPRAY, 0.45, 0.2);
      }
    }
    for (const p of state.players) if (state.phase === 'race' && p.landedAt === state.tick) for (let i = 0; i < 4; i++) this.puff(p.x, p.y, 4, 1.6, SPRAY, 0.4, 0.17);
    this.trackJumps(state);
    if (this.calm || this.bits.length > MAX_IDLE_BITS) return;
    for (const p of state.players) {
      // Śnieg spod butów i para z ust
      const running = p.z === 0 && Math.hypot(p.vx, p.vy) > RULES.runSpeed * 0.6;
      if (running && (state.tick + p.id * 5) % 13 === 0) this.puff(p.x - p.faceX * 14, p.y - p.faceY * 14, 3, 0.8, SPRAY, 0.3, 0.075);
      if (!running && p.z === 0 && (state.tick + p.id * 23) % 100 === 0) this.puff(p.x + p.faceX * 24, p.y + p.faceY * 24, 72, 0.25, '#dfe6f2', 0.7, 0.085);
    }
  }

  /** Wyjście z rowu i miejsce za metą: gracz jest nagle gdzie indziej, więc pokazujemy, jak tam dochodzi. */
  private trackJumps(state: RunState): void {
    for (const p of state.players) {
      const before = this.last[p.id];
      if (!before || state.phase !== 'race' || Math.abs(before.x - p.x) + Math.abs(before.y - p.y) < 60) continue;
      const climbs = p.finishedAt < 0;
      this.drifts.set(p.id, { x: before.x - p.x, y: before.y - p.y, z: before.z - p.z, since: state.tick, ticks: climbs ? 15 : 34, hop: climbs ? 26 : 0 });
    }
    if (state.phase !== 'race') this.drifts.clear();
    this.last = positionsOf(state);
  }

  private puff(x: number, y: number, z: number, speed: number, color: string, life: number, size: number): void {
    if (this.bits.length >= MAX_BITS) return;
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    const total = life * (0.7 + Math.random() * 0.6);
    this.bits.push({ x: x / UNITS, y: y / UNITS, z: z / UNITS, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: Math.random() * speed, life: total, total, size: size * (0.7 + Math.random() * 0.6), color: new THREE.Color(color) });
  }

  private moveBits(dt: number): void {
    const dummy = new THREE.Object3D();
    let n = 0;
    for (const b of this.bits) {
      b.life -= dt;
      if (b.life <= 0) continue;
      const drag = Math.exp(-dt * 3.2);
      b.vx *= drag;
      b.vy *= drag;
      b.vz *= drag;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      const k = b.life / b.total;
      dummy.position.set(b.x, b.z, b.y);
      dummy.scale.setScalar(b.size * Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.5) * (1.7 - k * 0.7));
      dummy.updateMatrix();
      this.smoke.setMatrixAt(n, dummy.matrix);
      this.smoke.setColorAt(n, b.color);
      this.bits[n++] = b;
    }
    this.bits.length = this.smoke.count = n;
    this.smoke.instanceMatrix.needsUpdate = true;
    if (this.smoke.instanceColor) this.smoke.instanceColor.needsUpdate = true;
  }

  render(frame: Frame): void {
    const dt = Math.min(frame.dt, 0.05);
    this.keepSmooth(frame.dt);
    this.marker.visible = false;
    if (frame.view.kind === 'finish') this.standing = this.ranking(frame.state, frame.view.player);
    for (const p of frame.state.players) this.poseFigure(frame, p.id, dt);
    this.field.update(frame.state, frame.cast, frame.human, frame.alpha);
    this.poseGhost(frame);
    this.poseScenery(frame, dt);
    this.moveBits(dt);
    this.moveCamera(frame, dt);
    this.renderer.render(this.scene, this.camera);
  }

  private moveCamera(frame: Frame, dt: number): void {
    const { view, state } = frame;
    const width = (this.track.rows * this.track.cell) / UNITS;
    const length = (this.track.cols * this.track.cell) / UNITS;
    const eye = new THREE.Vector3();
    const look = new THREE.Vector3();
    let fov: number = CHASE.fov;
    let reach = 30;
    if (view.kind === 'plan') {
      // Cały tor ma się zmieścić w szerokości okna, więc w wąskim kamera odjeżdża.
      fov = 30;
      const half = Math.tan((fov * Math.PI) / 360) * this.camera.aspect;
      const far = (length / 2 + 2) / half;
      look.set(length / 2, 0, width / 2);
      eye.set(length / 2, far * 0.86, width / 2 + far * 0.51);
      reach = length / 2 + 4;
    } else {
      const p = state.players[view.player]!;
      const at = this.spot(frame, view.player);
      const x = at.x / UNITS;
      const z = at.y / UNITS;
      if (view.kind === 'finish') {
        const podium = this.podium();
        fov = 50;
        // Im mniej miejsca zostawia panel z wynikami, tym dalej staje kamera, żeby zmieściło się całe podium.
        const half = Math.tan((fov * Math.PI) / 360) * this.camera.aspect * (1 - frame.covered);
        eye.set(podium.x - Math.max(7.6, 3.3 / half), 2.5, podium.z + 1.5);
        look.set(podium.x, 1.95, podium.z);
      } else {
        // Kamera tylko trochę jeździ na boki, żeby zawsze było widać całą szerokość toru.
        const side = width / 2 + (z - width / 2) * 0.72;
        eye.set(x - CHASE.back, CHASE.up, side);
        look.set(x + CHASE.ahead, 0.4, width / 2 + (z - width / 2) * 0.8);
        if (p.finishedAt >= 0) look.x = x + CHASE.ahead / 2;
      }
    }
    const pace = !this.settled || (this.calm && view.kind === 'plan') ? 1 : 1 - Math.exp(-dt * (view.kind === 'chase' ? 9 : 5));
    this.settled = true;
    this.eye.lerp(eye, pace);
    this.look.lerp(look, pace);
    this.fov += (fov - this.fov) * pace;
    this.lift += ((view.kind === 'plan' ? frame.lift : 0) - this.lift) * pace;
    this.camera.position.copy(this.eye);
    this.camera.fov = this.fov;
    this.camera.lookAt(this.look);
    // Panel menu zasłania lewą stronę, więc przesuwamy środek obrazu w prawo.
    const { width: w, height: h } = this.size;
    this.camera.setViewOffset(w, h, (-frame.covered * w) / 2, this.lift, w, h);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();

    this.sun.target.position.set(this.look.x, 0, width / 2);
    this.sun.position.set(this.look.x + SUN.x, SUN.y, width / 2 + SUN.z);
    const box = this.sun.shadow.camera;
    if (box.right !== reach) {
      Object.assign(box, { left: -reach, right: reach, top: Math.min(reach, 34), bottom: -Math.min(reach, 34), near: 1, far: 90 });
      box.updateProjectionMatrix();
    }
  }

  private ranking(state: RunState, winner: number): number[] {
    const { places } = results(state);
    return places.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || Number(b === winner) - Number(a === winner) || a - b);
  }

  private poseScenery(frame: Frame, dt: number): void {
    const { state, view } = frame;
    this.above = view.kind === 'plan';
    this.steps.visible = view.kind === 'finish';
    // Pułapki tuż przed metą zasłaniałyby podium.
    this.field.root.visible = view.kind !== 'finish';
    const wait = state.phase === 'countdown' ? state.phaseEndsAt - state.tick - frame.alpha : 0;
    // Po ostatnim biegu i w przerwie szlaban jest podniesiony.
    const open = state.phase === 'countdown' ? 1 - Math.min(1, Math.max(0, wait / GATE_TICKS)) : 1;
    // Drugie ramię jest odwrócone, więc w górę idzie w przeciwną stronę.
    this.arms.forEach((arm, i) => (arm.rotation.x = (i ? 1 : -1) * open * 1.5));
    for (const { mesh, since } of this.rings) {
      const t = (frame.time - since) / 420;
      mesh.visible = t < 1;
      mesh.scale.setScalar(this.calm ? 1 : Math.min(1, 0.25 + t * 1.8));
      mesh.material.opacity = 1 - t * t;
    }
    if (!this.calm) this.scenery.turning.rotation.y += dt * 0.6;
    this.snow.root.visible = !this.calm && view.kind !== 'plan';
    this.snow.move(frame.time / 1000, this.look);
    this.smokeTime += dt;
    if (this.calm || this.smokeTime < 0.2 || this.bits.length > MAX_IDLE_BITS) return;
    this.smokeTime = 0;
    for (const at of this.field.chimneys) if (Math.abs(at.x - this.look.x) < 30) this.steam(at, '#cfd5e0', 0.17);
    const home = this.scenery.smoke[Math.floor(Math.random() * this.scenery.smoke.length)]!;
    this.steam(home, '#b9bccb', 0.36);
  }

  /** Dym albo para, która powoli idzie w górę. */
  private steam(at: THREE.Vector3, color: string, size: number): void {
    const total = 1.3 + Math.random() * 0.7;
    this.bits.push({ x: at.x, y: at.z, z: at.y, vx: 0.5 + Math.random() * 0.8, vy: (Math.random() - 0.5) * 0.5, vz: 2.6 + Math.random(), life: total, total, size: size * (0.7 + Math.random() * 0.6), color: new THREE.Color(color) });
  }

  /** Gdzie na ekranie jest głowa gracza i jak duży jest z daleka. Null, gdy go nie widać albo kamera patrzy z góry na cały tor. */
  headOf(player: number): { x: number; y: number; scale: number } | null {
    const figure = this.figures[player]?.figure.root;
    if (!figure?.visible || this.above) return null;
    const at = new THREE.Vector3(0, 1.9, 0).applyMatrix4(figure.matrixWorld);
    at.y = Math.max(at.y, 1.2);
    const far = at.distanceTo(this.eye);
    at.project(this.camera);
    if (at.z > 1 || Math.abs(at.x) > 1 || Math.abs(at.y) > 1) return null;
    return { x: ((at.x + 1) / 2) * this.size.width, y: ((1 - at.y) / 2) * this.size.height, scale: Math.min(1, Math.max(0.72, 13 / far)) };
  }

  /** Tu na koniec staje zwycięzca, nawet jeśli w ostatnim biegu utknął w połowie toru. */
  private podium(): THREE.Vector3 {
    return new THREE.Vector3((this.track.finishX + 90) / UNITS, 0, (this.track.rows * this.track.cell) / 2 / UNITS);
  }

  private between(frame: Frame, id: number): Point {
    const a = frame.previous[id]!;
    const b = frame.state.players[id]!;
    // Po powrocie na start albo z rowu gracz jest nagle gdzie indziej. Wtedy nie ciągniemy go przez tor.
    if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 60) return { x: b.x, y: b.y, z: b.z };
    const t = frame.alpha;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
  }

  /** Gdzie gracza widać. Prawie zawsze tam, gdzie jest naprawdę. */
  private spot(frame: Frame, id: number): Point {
    const at = this.between(frame, id);
    const { state } = frame;
    const p = state.players[id]!;
    if (state.tick < p.ditchUntil) {
      // W rowie stoi na dnie i między ścianami, a nie w desce, o którą zawadził.
      const { cell, ditches } = this.track;
      const col = ditches.find((c) => p.x > c * cell && p.x < (c + 1) * cell);
      const deep = Math.min(1, -at.z / 45);
      if (col !== undefined && deep > 0) at.x += (Math.min((col + 1) * cell - 32, Math.max(col * cell + 32, at.x)) - at.x) * deep;
      at.z = Math.max(at.z, -78);
      return at;
    }
    const drift = this.drifts.get(id);
    if (!drift) return at;
    const t = (state.tick + frame.alpha - drift.since) / drift.ticks;
    if (t >= 1) {
      this.drifts.delete(id);
      return at;
    }
    const left = 1 - t * t * (3 - 2 * t);
    return { x: at.x + drift.x * left, y: at.y + drift.y * left, z: at.z + drift.z * left ** 2 + Math.sin(t * Math.PI) * drift.hop };
  }

  /** Obraca się szybko, ale nie w jednej klatce. */
  private turn(id: number, to: number, dt: number): number {
    const from = this.turns.get(id);
    let next = to;
    if (from !== undefined) {
      const way = Math.atan2(Math.sin(to - from), Math.cos(to - from));
      next = from + way * (1 - Math.exp(-dt * 15));
    }
    this.turns.set(id, next);
    return next;
  }

  private poseFigure(frame: Frame, id: number, dt: number): void {
    const { state, time } = frame;
    const general = frame.cast[id]!;
    let slot = this.figures[id];
    if (!slot || slot.general !== general) {
      if (slot) this.scene.remove(slot.figure.root);
      slot = this.figures[id] = { figure: new Figure(this.art, general, false), general };
      slot.figure.root.scale.setScalar(BODY_SCALE);
      // Najpierw w którą stronę patrzy, potem przechył. W zwykłej kolejności biegnący do mety przewracałby się na bok.
      slot.figure.root.rotation.order = 'YXZ';
      this.scene.add(slot.figure.root);
    }
    const p = state.players[id]!;
    const { root } = slot.figure;
    if (frame.view.kind === 'finish') {
      const step = PODIUM[this.standing.indexOf(id)];
      root.visible = step !== undefined;
      if (!step) return;
      root.position.copy(this.podium()).add(new THREE.Vector3(0, step.y, step.z));
      root.rotation.set(0, -Math.PI / 2, 0);
      slot.figure.pose({ loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time, dt });
      return;
    }
    root.visible = true;
    const at = this.spot(frame, id);
    const drift = this.drifts.get(id);
    const stunned = state.tick < p.stunnedUntil;
    const stuck = state.tick < p.stuckUntil;
    const speed = drift ? 5 : Math.hypot(p.vx, p.vy);
    // Kto dochodzi na swoje miejsce, patrzy tam, dokąd idzie.
    const face = drift && p.finishedAt >= 0 ? Math.atan2(-drift.x, -drift.y) : Math.atan2(p.faceX, p.faceY);
    const yaw = this.turn(id, face, dt);
    const fall = this.falls.get(id);
    const tilt = fall && stunned ? tiltOf(fall, state.tick + frame.alpha, this.calm) : 0;
    // Przewraca się wokół środka ciała, a nie wokół stóp, i zawsze leży na śniegu.
    const centre = tilt ? centreOf(tilt, at.z / UNITS) : at.z / UNITS + CENTRE;
    const back = CENTRE * Math.sin(tilt);
    root.position.set(at.x / UNITS - back * Math.sin(yaw), centre - CENTRE * Math.cos(tilt), at.y / UNITS - back * Math.cos(yaw));
    root.rotation.set(tilt, yaw, 0);
    slot.figure.pose({
      loaded: false,
      // W powietrzu nogi stoją w rozkroku, a w zasiekach przebierają w miejscu.
      speed: stuck ? 4 : p.z > 0 || tilt ? 0 : speed,
      sideSpeed: drift ? 0 : -p.vx * p.faceY + p.vy * p.faceX,
      ...(drift || stuck ? {} : { forward: p.vx * p.faceX + p.vy * p.faceY }),
      slope: 0,
      charging: state.tick > 0 && p.shoveReadyAt - state.tick > RULES.shoveCooldownTicks - 14,
      stunned: stuck || (stunned && Math.abs(tilt) > 1.2),
      stack: [],
      time: time + id * 300,
      dt,
    });
    if (id !== frame.human) return;
    this.marker.visible = true;
    this.marker.position.set(at.x / UNITS, Math.max(0, at.z / UNITS) + 2.85 + Math.sin(time / 220) * 0.08, at.y / UNITS);
    this.marker.scale.setScalar(frame.view.kind === 'plan' ? 2.4 : 1);
  }

  private poseGhost(frame: Frame): void {
    const { aim, state } = frame;
    this.ghost.visible = aim !== null;
    this.cross.visible = false;
    if (!aim) return;
    if (this.ghostKind !== aim.kind) {
      this.ghostKind = aim.kind;
      this.ghost.clear();
      this.ghost.add(this.field.models[aim.kind].root.clone(), new THREE.Mesh(outlineShape(aim.kind, this.track.cell), new THREE.MeshBasicMaterial({ color: LOOK.gold })));
      if (aim.kind === 'kettle') this.ghost.add(this.rails.clone());
    }
    const block = footprint(this.track, aim.kind, aim.col, aim.row);
    const { cell } = this.track;
    const lift = 0.06 + (this.calm ? 0 : Math.abs(Math.sin(frame.time / 200)) * 0.25);
    this.ghost.position.set(((block.col + block.cols / 2) * cell) / UNITS, lift, ((block.row + block.rows / 2) * cell) / UNITS);
    this.cross.visible = !canBuild(this.track, state.traps, block);
    this.cross.position.set(this.ghost.position.x, 2.2, this.ghost.position.z);
  }
}

export const generalOf = (cast: readonly number[], player: number) => GENERALS[cast[player]!]!;
