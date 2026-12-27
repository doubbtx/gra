import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Quality } from '../../ui/quality.ts';
import { UNITS } from '../../ui/yard.ts';
import { BODY_SCALE, CENTRE, centreOf, tiltOf, type Fall } from './fall.ts';
import { bake } from '../../ui/kit.ts';
import { bulletMesh } from '../../ui/model.ts';
import { AIM, BRAWL, CHASE, LEVER, LOOK, SUN, TIMES, TOUR } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { bulletOf, gunnerOf, LYING, sightOf } from '../sim/gun.ts';
import { results } from '../sim/race.ts';
import { blockOf, gapAt, middleOf, springsAt } from '../sim/track.ts';
import type { GameEvent, Player, RunState, Track } from '../sim/types.ts';
import { bulletFlag, gateArm, oldRifle, PODIUM, podiumModel, rifleRest, TOWER_HEIGHT, towerModel, trackModel } from './models.ts';
import { buildScenery, type Scenery } from './scenery.ts';
import { Snowfall } from './snowfall.ts';
import { loose, mineBlocks, TrapField } from './traps.ts';

const m = (units: number) => units / UNITS;

type Point = { x: number; y: number; z: number };
export type Positions = Point[];
export const positionsOf = (state: RunState): Positions => state.players.map((p) => ({ x: p.x, y: p.y, z: p.z }));

/** `chase` biegnie za graczem, `lever` patrzy z boku na podglądanego, `tower` na bójkę na wieży, `aim` znad karabinu na wieżę, a `finish` na podium. `tour` od 0 do 1 to przelot nad torem od wieży do startu, który kończy się w tym widoku. */
export type View = { kind: 'chase' | 'lever' | 'tower' | 'aim' | 'finish'; player: number; tour?: number };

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
  /** Pułapka pod kursorem, którą człowiek może teraz odpalić, albo -1. */
  pointed: number;
  /** Jaka część ekranu z lewej jest zasłonięta panelem. */
  covered: number;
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
/** Tak daleko od pola pułapki kursor jeszcze ją łapie, w jednostkach toru. */
const POINT_MARGIN = 130;
/** Tyle ticków spada się z wieży. */
const PLUNGE_TICKS = Math.round(Math.sqrt((2 * TOWER_HEIGHT * UNITS) / RULES.gravity));

/** Czapka, która spadła komuś z głowy. */
type Hat = { mesh: THREE.Mesh; vx: number; vy: number; vz: number; life: number };

export class World {
  readonly art = new Art();
  private track: Track;
  private ground: THREE.Object3D;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(CHASE.fov, 1, 0.3, 700);
  private readonly sun = new THREE.DirectionalLight();
  private readonly air = new THREE.HemisphereLight();
  private readonly fog = new THREE.Fog('#ffffff', 70, 260);
  private readonly field: TrapField;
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
  private hats: Hat[] = [];
  /** Naboje po kolei, każdy z chorągiewką w miejscu, w którym leży. */
  private readonly bullets = [0, 1, 2].map(() => ({ mesh: bulletMesh(), flag: bulletFlag() }));
  private readonly rest = rifleRest();
  /** Karabin przed kamerą, gdy to człowiek celuje, i celownik na wieży. */
  private readonly held = bake(oldRifle());
  private readonly cross = crosshair();
  /** Strzałka nad karabinem, gdy człowiek ma nabój. */
  private readonly hint: THREE.Mesh;
  private readonly eye = new THREE.Vector3(-10, 8, 9);
  private readonly look = new THREE.Vector3(5, 0, 9);
  private fov: number = CHASE.fov;
  private settled = false;
  /** Gracze na podium, od pierwszego miejsca. */
  private standing: number[] = [];
  private size = { width: 1, height: 1 };
  private smokeTime = 0;
  calm = false;

  constructor(canvas: HTMLCanvasElement, track: Track) {
    this.track = track;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.fog = this.fog;
    this.scenery = buildScenery(track);
    this.field = new TrapField(this.art, track);
    this.ground = trackModel(track);
    this.scene.add(this.scenery.root, this.ground, towerModel(track), this.field.root, this.snow.root, this.air, this.sun, this.sun.target);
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
    this.quality = new Quality(this.renderer, [this.sun]);
    this.shine(0);

    this.smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.12 }), MAX_BITS);
    this.smoke.frustumCulled = false;
    this.smoke.count = 0;
    this.smoke.setColorAt(0, new THREE.Color());

    this.marker = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.6, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: LOOK.gold, depthTest: false, toneMapped: false }));
    this.marker.renderOrder = 5;
    this.hint = this.marker.clone();
    this.scene.add(this.smoke, this.marker, this.hint, this.rest, this.held, this.cross);
    for (const { mesh, flag } of this.bullets) this.scene.add(mesh, flag);
    this.placeGun();
    const reach = 3;
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(new THREE.RingGeometry(reach * 0.9, reach, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff8a2a', transparent: true, depthWrite: false }));
      mesh.visible = false;
      this.rings.push({ mesh, since: -Infinity });
      this.scene.add(mesh);
    }
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
    this.snow.resize((height * this.quality.ratio) / 2);
  }

  /** Pora dnia w tym biegu. */
  private shine(round: number): void {
    const time = TIMES[round % TIMES.length]!;
    this.sun.color.set(time.sun);
    this.sun.intensity = time.power;
    this.air.color.set(time.air);
    this.air.groundColor.set(time.ground);
    this.air.intensity = time.fill;
    this.fog.color.set(time.haze);
    this.scenery.dye(time);
  }

  /** Układa tor na ten bieg. Co bieg jest inny, więc podłogę trzeba wtedy zrobić od nowa. */
  lay(track: Track, round: number): void {
    this.shine(round);
    if (track !== this.track) {
      this.track = track;
      this.scene.remove(this.ground);
      this.ground.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
      this.ground = trackModel(track);
      this.scene.add(this.ground);
      this.field.lay(track);
      this.placeGun();
    }
  }

  private placeGun(): void {
    const { gun } = this.track;
    this.rest.position.set(m(gun.x), 0, m(gun.y));
    this.hint.position.set(m(gun.x), 2.6, m(gun.y));
  }

  /** W którym miejscu płaszczyzny, w której siedzą sterujący, jest ten punkt ekranu. `z` liczy się od podłogi wieży. */
  aimAt(x: number, y: number): { y: number; z: number } | null {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2), this.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(-1, 0, 0), this.seats), new THREE.Vector3());
    return hit && { y: hit.z * UNITS, z: (hit.y - TOWER_HEIGHT) * UNITS };
  }

  /** Jak daleko stoją krzesła sterujących, w metrach. */
  private get seats(): number {
    return m(this.track.tower.x + RULES.gun.seat);
  }

  /** Zaczyna nową partię na danym torze. */
  reset(track: Track): void {
    this.lay(track, 0);
    this.falls.clear();
    this.drifts.clear();
    this.turns.clear();
    this.last = [];
    // Następna partia może mieć mniej graczy.
    for (const { figure } of this.figures) this.scene.remove(figure.root);
    this.figures = [];
    for (const { mesh } of this.hats) this.scene.remove(mesh);
    this.hats = [];
    if (this.art.refresh()) this.field.wear(this.art);
    this.bits.length = 0;
    this.settled = false;
  }

  /** Numer pułapki pod danym punktem ekranu albo -1. Tuż obok pola też się liczy, bo w biegu trudno trafić co do piksela. */
  trapAt(x: number, y: number): number {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2), this.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (!hit) return -1;
    let best = -1;
    let nearest = POINT_MARGIN;
    this.track.traps.forEach((trap, id) => {
      const { col, row, cols, rows } = blockOf(trap);
      const { cell } = this.track;
      const [px, py] = [hit.x * UNITS, hit.z * UNITS];
      const away = Math.hypot(Math.max(col * cell - px, px - (col + cols) * cell, 0), Math.max(row * cell - py, py - (row + rows) * cell, 0));
      if (away >= nearest) return;
      best = id;
      nearest = away;
    });
    return best;
  }

  onEvents(events: readonly GameEvent[], state: RunState, time: number): void {
    for (const e of events) {
      if (e.type === 'go' || e.type === 'back') e.type === 'go' ? this.falls.clear() : this.falls.delete(e.player);
      if (e.type === 'caught') {
        const p = state.players[e.victim]!;
        this.dropHat(state, e.victim);
        if (p.z >= 0) this.falls.set(e.victim, { how: e.kind, since: state.tick, air: Math.max(0, (2 * p.vz) / RULES.gravity), until: p.downUntil });
      }
      if (e.type === 'slip' || e.type === 'shoved') {
        const id = e.type === 'slip' ? e.player : e.victim;
        const p = state.players[id]!;
        if (p.downUntil === 0) this.falls.set(id, { how: e.type === 'slip' ? 'ice' : 'shove', since: state.tick, air: 0, until: p.stunnedUntil });
      }
      if (e.type === 'thrown') this.falls.set(e.victim, { how: 'mine', since: state.tick, air: PLUNGE_TICKS, until: state.tick + 1e6 });
      if (e.type === 'sprung') this.burst(state, e.trap, time);
      if (e.type === 'ditch') {
        const p = state.players[e.player]!;
        for (let i = 0; i < 8; i++) this.puff(p.x, p.y, -10, 2.6, SPRAY, 0.6, 0.28);
      }
      if (e.type === 'shove') {
        const at = state.players[e.player]!;
        for (let i = 0; i < 5; i++) this.puff(at.x, at.y, 20 + this.under(at), 1.8, SPRAY, 0.45, 0.2);
      }
      if (e.type === 'back') {
        const at = state.players[e.player]!;
        for (let i = 0; i < 14; i++) this.puff(at.x, at.y, 40, 2.6, i % 3 ? SPRAY : LOOK.gold, 0.6, 0.26);
      }
      if (e.type === 'jump' && e.flow) {
        // Skok w rytmie: im dłuższa seria, tym więcej złota spod butów.
        const at = state.players[e.player]!;
        for (let i = 0; i < 3 + e.flow * 3; i++) this.puff(at.x, at.y, 6 + this.under(at), 1.6 + e.flow * 0.5, i % 3 ? LOOK.gold : SPRAY, 0.5, 0.12 + e.flow * 0.03);
      }
      if (e.type === 'picked') {
        const at = state.players[e.player]!;
        for (let i = 0; i < 12; i++) this.puff(at.x, at.y, 60, 2.6, i % 3 ? LOOK.gold : '#fff3c4', 0.6, 0.16);
      }
      if (e.type === 'shot') {
        // Dym przy lufie i drzazgi tam, gdzie poszła kula.
        const { gun, tower } = this.track;
        for (let i = 0; i < 12; i++) this.puff(gun.x + 90, gun.y, 40, 2.4, i % 3 ? '#cfd2da' : LOOK.gold, 0.7, 0.2);
        for (let i = 0; i < 16; i++) this.puff(tower.x + RULES.gun.seat, e.y, TOWER_HEIGHT * UNITS + e.z, 3.6, i % 3 ? LOOK.wood[i % 4]! : LOOK.gold, 0.6, 0.24);
      }
      if (e.type === 'downed') {
        this.dropHat(state, e.victim);
        const p = state.players[e.victim]!;
        const from = this.last[e.victim];
        this.falls.set(e.victim, { how: 'mine', since: state.tick, air: PLUNGE_TICKS, until: state.tick + 1e6 });
        if (from) this.drifts.set(e.victim, { x: 0, y: from.y - p.y, z: 0, since: state.tick, ticks: PLUNGE_TICKS, hop: 120 });
      }
      if (e.type === 'storm') for (let i = 0; i < 26; i++) this.puff(this.track.tower.x + this.track.tower.w * 0.7, this.track.tower.y + this.track.tower.h / 2, TOWER_HEIGHT * UNITS, 5, i % 2 ? '#8a6848' : SPRAY, 0.8, 0.3);
    }
    for (const p of state.players) {
      if (state.phase === 'race' && p.landedAt === state.tick) for (let i = 0; i < 4; i++) this.puff(p.x, p.y, 4 + this.under(p), 1.6, SPRAY, 0.4, 0.17);
      // Kto dostał z karabinu, wskakuje z powrotem na wieżę.
      const before = this.last[p.id];
      if (state.stormAt === state.tick && p.side === 'tower' && before && Math.abs(before.y - p.y) > 60) {
        this.falls.delete(p.id);
        this.drifts.set(p.id, { x: before.x - p.x, y: before.y - p.y, z: -TOWER_HEIGHT * UNITS, since: state.tick, ticks: 32, hop: 150 });
      }
      const fall = p.place === 'below' ? this.falls.get(p.id) : undefined;
      if (fall && state.tick - fall.since === PLUNGE_TICKS) for (let i = 0; i < 22; i++) this.puff(p.x, p.y, 10, 4.5, SPRAY, 0.9, 0.4);
    }
    this.trackJumps(state);
    if (this.calm || this.bits.length > MAX_IDLE_BITS) return;
    for (const p of state.players) {
      if (p.downUntil || p.place === 'below') continue;
      // Śnieg spod butów i para z ust
      const running = p.z === 0 && Math.hypot(p.vx, p.vy) > RULES.runSpeed * 0.4;
      if (running && p.place === 'track' && (state.tick + p.id * 5) % 13 === 0) this.puff(p.x - p.faceX * 14, p.y - p.faceY * 14, 3, 0.8, SPRAY, 0.3, 0.075);
      if (!running && p.z === 0 && (state.tick + p.id * 23) % 100 === 0) this.puff(p.x + p.faceX * 24, p.y + p.faceY * 24, 72 + this.under(p), 0.25, '#dfe6f2', 0.7, 0.085);
    }
  }

  /** Na jakiej wysokości stoi gracz, w jednostkach toru. Zasady nie wiedzą, że wieża jest wyżej niż tor. */
  private under(p: Player): number {
    return p.place === 'track' ? 0 : TOWER_HEIGHT * UNITS;
  }

  /** Pułapka zadziałała: dym, śnieg i błysk. */
  private burst(state: RunState, id: number, time: number): void {
    const trap = state.traps[id]!;
    if (trap.kind === 'mine') {
      const wave = state.tick - springsAt(trap) < RULES.mineGapTicks ? 0 : 1;
      for (const block of mineBlocks(this.track, trap)) {
        if (block.wave !== wave) continue;
        const ring = this.rings.reduce((a, b) => (b.since < a.since ? b : a));
        ring.since = time;
        ring.mesh.position.set(block.x, 0.07, block.z);
        const [x, y] = [block.x * UNITS, block.z * UNITS];
        for (let i = 0; i < 12; i++) this.puff(x, y, 20, 6.5, i % 3 ? '#4c4a52' : '#ffb347', 0.9, 0.55);
        for (let i = 0; i < 5; i++) this.puff(x, y, 10, 4, SPRAY, 0.8, 0.3);
      }
      return;
    }
    if (trap.kind === 'ball' || trap.kind === 'logs') return;
    if (trap.kind === 'stones') {
      for (const s of loose(this.track, trap)) for (let i = 0; i < 9; i++) this.puff((s.col + Math.random()) * 100, (s.row + Math.random() * 2) * 100, 0, 2.4, '#8a6848', 0.6, 0.24);
      return;
    }
    const at = middleOf(this.track, trap);
    const { cols, rows } = blockOf(trap);
    for (let i = 0; i < 18; i++) this.puff(at.x + (Math.random() - 0.5) * cols * 100, at.y + (Math.random() - 0.5) * rows * 100, 10, 2.4, trap.kind === 'bridge' ? '#8a6848' : SPRAY, 0.6, 0.26);
  }

  /** Kto dobiegł, jest nagle na wieży, więc pokazujemy, jak tam wskakuje. */
  private trackJumps(state: RunState): void {
    for (const p of state.players) {
      const before = this.last[p.id];
      if (state.phase === 'race' && before && p.finishedAt === state.tick) this.drifts.set(p.id, { x: before.x - p.x, y: before.y - p.y, z: -TOWER_HEIGHT * UNITS, since: state.tick, ticks: 32, hop: 150 });
    }
    if (state.phase === 'countdown') this.drifts.clear();
    this.last = positionsOf(state);
  }

  private puff(x: number, y: number, z: number, speed: number, color: string, life: number, size: number): void {
    if (this.bits.length >= MAX_BITS) return;
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    const total = life * (0.7 + Math.random() * 0.6);
    this.bits.push({ x: x / UNITS, y: y / UNITS, z: z / UNITS, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: Math.random() * speed, life: total, total, size: size * (0.7 + Math.random() * 0.6), color: new THREE.Color(color) });
  }

  private dropHat(state: RunState, player: number): void {
    const general = this.figures[player]?.general;
    if (general === undefined) return;
    const p = state.players[player]!;
    const mesh = this.art.hats[general]!.clone();
    mesh.position.set(p.x / UNITS, Math.max(0, p.z / UNITS) + 1.7, p.y / UNITS);
    this.scene.add(mesh);
    this.hats.push({ mesh, vx: -1.5 - Math.random() * 2, vy: 7 + Math.random() * 2, vz: (Math.random() - 0.5) * 5, life: 2.6 });
  }

  /** Czapki lecą, spadają na śnieg i po chwili znikają. */
  private moveHats(dt: number): void {
    this.hats = this.hats.filter((hat) => {
      hat.life -= dt;
      const { mesh } = hat;
      if (hat.life <= 0) {
        this.scene.remove(mesh);
        return false;
      }
      if (mesh.position.y > 0.05 || hat.vy > 0) {
        hat.vy -= 17 * dt;
        mesh.position.add(new THREE.Vector3(hat.vx * dt, hat.vy * dt, hat.vz * dt));
        mesh.position.y = Math.max(0.05, mesh.position.y);
        if (!this.calm) mesh.rotation.set(mesh.rotation.x + dt * 5, mesh.rotation.y + dt * 7, 0);
      } else mesh.rotation.x = mesh.rotation.z = 0;
      mesh.scale.setScalar(Math.min(1, hat.life * 3));
      return true;
    });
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
    if (this.quality.frame()) this.snow.resize((this.size.height * this.quality.ratio) / 2);
    this.marker.visible = false;
    if (frame.view.kind === 'finish') this.standing = this.ranking(frame.state, frame.view.player);
    for (const p of frame.state.players) this.poseFigure(frame, p.id, dt);
    this.field.update(frame.state, frame.cast, frame.pointed, frame.alpha, this.calm);
    this.moveHats(dt);
    this.poseBullets(frame);
    this.poseScenery(frame, dt);
    this.moveBits(dt);
    this.moveCamera(frame, dt);
    this.renderer.render(this.scene, this.camera);
  }

  private moveCamera(frame: Frame, dt: number): void {
    const { view } = frame;
    const width = (this.track.rows * this.track.cell) / UNITS;
    const eye = new THREE.Vector3();
    const look = new THREE.Vector3();
    let fov: number = CHASE.fov;
    let reach = 30;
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
    } else if (view.kind === 'lever') {
      const along = Math.min(m(this.track.finishX) - 4, Math.max(9, x + LEVER.ahead));
      fov = LEVER.fov;
      eye.set(along, LEVER.up, width + LEVER.aside);
      look.set(along, 0, width / 2 - 0.4);
      reach = 34;
    } else if (view.kind === 'aim') {
      // Przybliżenie zależy od odległości, więc wieża jest zawsze tej samej wielkości i z każdego miejsca celuje się tak samo trudno.
      const { gun, tower } = this.track;
      const middle = m(tower.y + tower.h / 2);
      eye.set(m(gun.x) - AIM.back, AIM.up, (m(gun.y) + middle) / 2);
      look.set(this.seats, TOWER_HEIGHT + AIM.middle, middle);
      const wide = Math.max(AIM.high, (m(tower.h) + 3) / this.camera.aspect);
      fov = (Math.atan(wide / 2 / eye.distanceTo(look)) * 360) / Math.PI;
    } else if (view.kind === 'tower') {
      const { tower } = this.track;
      const middle = m(tower.y + tower.h / 2);
      fov = BRAWL.fov;
      eye.set(m(tower.x) - BRAWL.back, TOWER_HEIGHT + BRAWL.up, middle);
      look.set(m(tower.x + tower.w * 0.47), TOWER_HEIGHT, middle);
    } else {
      // Kamera tylko trochę jeździ na boki, żeby zawsze było widać całą szerokość toru.
      const side = width / 2 + (z - width / 2) * 0.72;
      eye.set(x - CHASE.back, CHASE.up, side);
      look.set(x + CHASE.ahead, 0.4, width / 2 + (z - width / 2) * 0.8);
    }
    if (view.tour !== undefined && view.tour < 1 && !this.calm) {
      const start = m(this.track.startX);
      const from = m(this.track.finishX);
      const ease = (t: number) => t * t * (3 - 2 * t);
      const along = from + (start - from) * ease(Math.min(1, view.tour / TOUR.land));
      const land = ease(Math.max(0, (view.tour - TOUR.land) / (1 - TOUR.land)));
      if (view.kind === 'lever') {
        // Kto siedzi w wieży, ogląda tor od razu z boku, tak jak będzie go widział przy dźwigniach.
        eye.x += (along - start) * (1 - land);
        look.x += (along - start) * (1 - land);
      } else {
        eye.lerp(new THREE.Vector3(along - TOUR.back, TOUR.up, width / 2), 1 - land);
        look.lerp(new THREE.Vector3(along + TOUR.ahead, 0, width / 2), 1 - land);
        fov += (TOUR.fov - fov) * (1 - land);
      }
      this.settled = false;
    }
    // Na drugi koniec toru kamera przeskakuje, zamiast lecieć przez cały poligon.
    const pace = !this.settled || this.eye.distanceTo(eye) > 45 || (this.calm && view.kind !== 'chase') ? 1 : 1 - Math.exp(-dt * (view.kind === 'chase' || view.kind === 'aim' ? 9 : 4));
    this.settled = true;
    this.eye.lerp(eye, pace);
    this.look.lerp(look, pace);
    this.fov += (fov - this.fov) * pace;
    this.camera.position.copy(this.eye);
    this.camera.fov = this.fov;
    this.camera.lookAt(this.look);
    // Panel menu zasłania lewą stronę, więc przesuwamy środek obrazu w prawo.
    const { width: w, height: h } = this.size;
    this.camera.setViewOffset(w, h, (-frame.covered * w) / 2, 0, w, h);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.poseAim(frame);

    this.sun.target.position.set(this.look.x, 0, width / 2);
    this.sun.position.set(this.look.x + SUN.x, SUN.y, width / 2 + SUN.z);
    const box = this.sun.shadow.camera;
    if (box.right !== reach) {
      Object.assign(box, { left: -reach, right: reach, top: Math.min(reach, 34), bottom: -Math.min(reach, 34), near: 1, far: 90 });
      box.updateProjectionMatrix();
    }
  }

  /** Naboje leżą, kręcąc się nad swoim miejscem, albo jadą na plecach tego, kto je niesie. */
  private poseBullets(frame: Frame): void {
    const { state, time } = frame;
    this.bullets.forEach(({ mesh, flag }, i) => {
      const at = this.track.bullets[i];
      const owner = state.bullets[i];
      const lying = at !== undefined && owner === LYING;
      flag.visible = lying && frame.view.kind !== 'finish';
      if (lying) {
        flag.position.set(m(at.x), 0, m(at.y));
        mesh.position.set(m(at.x), 0.75 + (this.calm ? 0 : Math.sin(time / 300 + i) * 0.1), m(at.y));
        mesh.rotation.set(-Math.PI / 2, 0, this.calm ? 0 : time / 700);
        mesh.scale.setScalar(2.1);
      }
      const root = owner !== undefined && owner >= 0 ? this.figures[owner]?.figure.root : undefined;
      if (root) {
        mesh.position.set(0, 1.3, -0.62).applyEuler(root.rotation).multiplyScalar(BODY_SCALE).add(root.position);
        mesh.rotation.set(-Math.PI / 2 + 0.5, root.rotation.y, 0, 'YXZ');
        mesh.scale.setScalar(1.9);
      }
      mesh.visible = frame.view.kind !== 'finish' && (lying || (root?.visible ?? false));
    });
    const me = state.players[frame.human];
    const gunner = gunnerOf(state);
    this.hint.visible = frame.view.kind !== 'aim' && me !== undefined && bulletOf(state, me) >= 0 && state.stormAt < 0 && me.x < this.track.gun.x + 150 && !gunner;
    if (!this.calm) this.hint.position.y = 2.6 + Math.sin(time / 180) * 0.16;
    this.hint.scale.setScalar(1.5);
    this.rest.visible = frame.view.kind !== 'aim' && frame.view.kind !== 'finish';
    this.rest.rotation.y = gunner ? Math.sin(time / 260) * 0.02 : 0;
  }

  /** Celownik na wieży i karabin przed kamerą, który na niego patrzy. */
  private poseAim(frame: Frame): void {
    const on = frame.view.kind === 'aim';
    this.held.visible = on;
    this.cross.visible = on && frame.state.players[frame.view.player]!.kneelAt >= 0;
    const top = this.ground.getObjectByName('szyld');
    if (top) top.visible = !on;
    if (!on) return;
    const { state } = frame;
    const sight = sightOf({ tick: state.tick + frame.alpha }, state.players[frame.view.player]!);
    const at = new THREE.Vector3(this.seats, TOWER_HEIGHT + m(sight.z), m(sight.y));
    this.cross.position.copy(at);
    // Karabin ma na ekranie stałą wielkość, choć przybliżenie jest za każdym razem inne.
    const size = Math.tan((this.camera.fov * Math.PI) / 360) * 1.5;
    this.held.scale.setScalar(size);
    this.held.position.set(0.26 * size, -0.62 * size, -1.6).applyMatrix4(this.camera.matrixWorld);
    this.held.lookAt(at);
    this.held.rotateY(-Math.PI / 2);
  }

  private ranking(state: RunState, winner: number): number[] {
    const { places } = results(state);
    return places.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || Number(b === winner) - Number(a === winner) || a - b);
  }

  private poseScenery(frame: Frame, dt: number): void {
    const { state, view } = frame;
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
    this.snow.root.visible = !this.calm;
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

  /** Tu na koniec staje zwycięzca, nawet jeśli w ostatnim biegu utknął w połowie toru. */
  private podium(): THREE.Vector3 {
    return new THREE.Vector3((this.track.finishX + 90) / UNITS, 0, (this.track.rows * this.track.cell) / 2 / UNITS);
  }

  private between(frame: Frame, id: number): Point {
    const a = frame.previous[id]!;
    const b = frame.state.players[id]!;
    // Pod chorągiewką, na wieży i na starcie gracz jest nagle gdzie indziej. Wtedy nie ciągniemy go przez tor.
    if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 60) return { x: b.x, y: b.y, z: b.z };
    const t = frame.alpha;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
  }

  /** Gdzie gracza widać. `z` liczy się tu od ziemi, a nie od podłogi wieży. */
  private spot(frame: Frame, id: number): Point {
    const at = this.between(frame, id);
    const { state } = frame;
    const p = state.players[id]!;
    if (p.place === 'below') {
      const slide = this.drifts.get(id);
      const t = slide ? Math.min(1, (state.tick + frame.alpha - slide.since) / slide.ticks) : 1;
      return { x: at.x, y: at.y + (slide?.y ?? 0) * (1 - t), z: Math.max(0, at.z + TOWER_HEIGHT * UNITS + Math.sin(t * Math.PI) * (slide?.hop ?? 0)) };
    }
    at.z += this.under(p);
    if (p.downUntil && at.z < 0) {
      // W dziurze stoi na dnie i między ścianami, a nie w desce, o którą zawadził.
      const { cell } = this.track;
      const col = Math.floor(p.x / cell);
      const gap = gapAt(this.track, p.x);
      // Między klockami jest tyle miejsca, co jedno pole.
      const wide = gap && (!gap.hop || gap.cols === 3);
      const [from, to] = wide ? [gap.col * cell, (gap.col + gap.cols) * cell] : [col * cell, (col + 1) * cell];
      const deep = Math.min(1, -at.z / 45);
      at.x += (Math.min(to - 32, Math.max(from + 32, at.x)) - at.x) * deep;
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
    return { x: at.x + drift.x * left, y: at.y + drift.y * left, z: at.z + drift.z * left + Math.sin(t * Math.PI) * drift.hop };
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
    slot.figure.shod = Boolean(p.shod);
    const { root } = slot.figure;
    if (frame.view.kind === 'finish') {
      const step = PODIUM[this.standing.indexOf(id)];
      root.visible = step !== undefined;
      if (!step) return;
      root.position.copy(this.podium()).add(new THREE.Vector3(0, step.y, step.z));
      root.rotation.set(0, -Math.PI / 2, 0);
      root.scale.setScalar(BODY_SCALE);
      slot.figure.pose({ loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time, dt });
      return;
    }
    // Znad karabinu nie widać tego, kto celuje, bo zasłaniałby wieżę.
    root.visible = frame.view.kind !== 'aim' || id !== frame.view.player;
    const at = this.spot(frame, id);
    const drift = this.drifts.get(id);
    const stunned = state.tick < p.stunnedUntil;
    const below = p.place === 'below';
    const speed = drift ? 5 : Math.hypot(p.vx, p.vy);
    // Kto wskakuje na wieżę, patrzy tam, dokąd leci.
    const face = drift ? Math.atan2(-drift.x, -drift.y) : Math.atan2(p.faceX, p.faceY);
    const yaw = this.turn(id, face, dt);
    const fall = this.falls.get(id);
    const tilt = fall && (stunned || below) ? tiltOf(fall, state.tick + frame.alpha, this.calm) : 0;
    // Przewraca się wokół środka ciała, a nie wokół stóp, i zawsze leży na śniegu.
    const floor = m(p.place === 'tower' ? TOWER_HEIGHT * UNITS : 0);
    // Kto kuca za pulpitem albo leży przy karabinie, jest o połowę niższy.
    const low = p.kneelAt >= 0 ? 0.55 : 1 - 0.5 * Math.min(1, p.duck / RULES.duck.hidden);
    root.scale.set(BODY_SCALE * (2 - low) ** 0.3, BODY_SCALE * low, BODY_SCALE * (2 - low) ** 0.3);
    const centre = tilt ? floor + centreOf(tilt, m(at.z) - floor) : m(at.z) + CENTRE;
    const back = CENTRE * Math.sin(tilt);
    root.position.set(m(at.x) - back * Math.sin(yaw), centre - CENTRE * Math.cos(tilt), m(at.y) - back * Math.cos(yaw));
    root.rotation.set(tilt, yaw, 0);
    // Sterujący, dopóki nikt nie wpadł do wieży, stoi przy dźwigni.
    const steers = p.side === 'tower' && p.place === 'tower' && state.stormAt < 0;
    slot.figure.pose({
      loaded: false,
      // W powietrzu nogi stoją w rozkroku.
      speed: p.z > 0 || tilt || below ? 0 : speed,
      sideSpeed: drift ? 0 : -p.vx * p.faceY + p.vy * p.faceX,
      ...(drift ? {} : { forward: p.vx * p.faceX + p.vy * p.faceY }),
      slope: 0,
      charging: (state.tick > 0 && p.shoveReadyAt - state.tick > (p.place === 'tower' ? RULES.towerShoveTicks : RULES.shoveCooldownTicks) - 14) || (steers && p.triggerReadyAt - state.tick > RULES.triggerTicks - 14),
      stunned: below || (stunned && (Math.abs(tilt) > 1.2 || p.downUntil > 0 || (p.side === 'tower' && p.place === 'tower' && !fall))),
      bare: p.downUntil > 0 || below,
      stack: [],
      time: time + id * 300,
      dt,
    });
    // Strzałka wisi nad własnym generałem, a z wieży nad tym, na kogo się patrzy.
    if (id !== (frame.view.kind === 'lever' ? frame.view.player : frame.human)) return;
    this.marker.visible = true;
    this.marker.position.set(m(at.x), Math.max(0, m(at.z)) + 2.85 + Math.sin(time / 220) * 0.08, m(at.y));
    this.marker.scale.setScalar(frame.view.kind === 'lever' ? 1.6 : 1);
  }
}

export const generalOf = (cast: readonly number[], player: number) => GENERALS[cast[player]!]!;

/** Celownik: kółko z krzyżem. Leży w płaszczyźnie wieży, więc jest zawsze tam, gdzie poleci kula. */
function crosshair(): THREE.Group {
  const material = (color: string) => new THREE.MeshBasicMaterial({ color, depthTest: false, toneMapped: false, fog: false, side: THREE.DoubleSide, transparent: true });
  const root = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, color: string, order: number) => {
    const mesh = new THREE.Mesh(geometry, material(color));
    mesh.renderOrder = order;
    root.add(mesh);
  };
  for (const [color, more, order] of [[LOOK.ink, 0.05, 8], [LOOK.white, 0, 9]] as const) {
    add(new THREE.RingGeometry(0.72 - more, 0.8 + more, 40), color, order);
    for (const turn of [0, 1, 2, 3]) add(new THREE.PlaneGeometry(0.34 + more * 2, 0.07 + more * 2).translate(0.47, 0, 0).rotateZ((turn * Math.PI) / 2), color, order);
  }
  add(new THREE.CircleGeometry(0.07, 12), LOOK.red, 10);
  root.rotation.y = -Math.PI / 2;
  return root;
}
