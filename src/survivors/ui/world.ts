import * as THREE from 'three';
import { Art, Figure } from '../../ui/figure.ts';
import { HEAD_TOP } from '../../ui/model.ts';
import { C } from '../../ui/palette.ts';
import { glow, UNITS } from '../../ui/yard.ts';
import { GNAT, HORN, MOOSE, RULES, SENT, SOUP, TINS } from '../data/rules.ts';
import type { GameEvent, Player, SurvivorsState } from '../sim/types.ts';
import { isBeast, SPINS } from '../sim/watch.ts';
import { boarParts, campModel, D, FIRE, flameModel, gnatParts, LAMPS, messTinModel, mooseModel, PODIUM, slipperModel, tinModel, W } from './models.ts';
import { Swarm, trackOf, type Track } from './swarm.ts';

type Point = { x: number; y: number };
export type Before = { players: Point[]; foes: Track; tins: Track; slippers: Track; spin: Point };
export const beforeOf = (s: SurvivorsState): Before => ({
  players: s.players.map(({ x, y }) => ({ x, y })), foes: trackOf(s.foes), tins: trackOf(s.tins), slippers: trackOf(s.slippers), spin: { x: s.spinX, y: s.spinY },
});

export type Frame = {
  state: SurvivorsState;
  before: Before;
  alpha: number;
  time: number;
  dt: number;
  cast: readonly number[];
  /** Kto ma złotą obwódkę. -1, gdy nikt nie gra. */
  human: number;
  /** Zwycięzca, który na koniec staje na skrzyniach, albo -1. */
  winner: number;
  /** Jaka część ekranu z lewej jest zasłonięta panelem. */
  covered: number;
  /** Wysokość dolnego paska z kartami w pikselach. */
  foot: number;
};

/** Punkt na ekranie w pikselach CSS. */
export type Spot = { x: number; y: number };
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; total: number; size: number; color: THREE.Color };
type Actor = { figure: Figure; hat: THREE.Mesh; shield: THREE.Mesh; soup: THREE.Mesh; horn: THREE.Mesh; turn: number; splashAt: number; hornAt: number; hornTurn: number };

const MAX_BITS = 320;
/** Wysokość paska z wynikami. */
const BAR = 60;
const TILT = new THREE.Vector3(0, 0.8, 0.6).normalize();
const UP = new THREE.Vector3(0, TILT.z, -TILT.y);
/** Tak kamera patrzy na zwycięzcę. */
const LOW = new THREE.Vector3(0, 0.2, 1).normalize();
const FOV = 30;
const BUBBLE = new THREE.SphereGeometry(1.35, 20, 14);
const MOST_FOES = RULES.foesPerPlayer * RULES.maxPlayers + 80;
const MOST_BOARS = MOST_FOES + RULES.maxPlayers;
/** Dzik, którym biega padnięty generał, jest większy od zwykłego. */
const BEAST_SIZE = 1.35;
const SPLASH_MS = 420;
const HORN_MS = 340;
const PLAIN = new THREE.Color(1, 1, 1);
/** Jaśniejszy od zwykłych, żeby w stadzie było widać, który dzik to generał. */
const BEAST = new THREE.Color(2, 1.55, 1.35);

export class World {
  readonly art = new Art();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 250);
  private actors: Actor[] = [];
  private readonly foes = new Swarm(300);
  private readonly tins = new Swarm(620);
  private readonly slippers = new Swarm(700);
  private readonly many: Record<'gnat' | 'wing' | 'boar' | 'leg' | 'paper' | 'tin' | 'slipper' | 'pot', THREE.InstancedMesh>;
  private readonly moose: { root: THREE.Group; legs: THREE.Object3D[] }[];
  private readonly flame = flameModel();
  private readonly fire = new THREE.PointLight('#ff9a4a', 150, 24, 1.7);
  /** Zapala się dopiero nad zwycięzcą. */
  private readonly spotlight = new THREE.PointLight('#ffc98a', 0, 14, 1.6);
  private readonly bits: Bit[] = [];
  private readonly dust: THREE.InstancedMesh;
  private readonly mine: THREE.Group;
  private readonly dummy = new THREE.Object3D();
  private readonly look = new THREE.Vector3(W / 2, 0, D / 2);
  private readonly tilt = TILT.clone();
  private readonly tint = new THREE.Color();
  private distance = 0;
  private covered = 0;
  private foot = 0;
  private size = { width: 1, height: 1 };
  private pixelRatio = 1;
  private slowTime = 0;
  private shake = 0;
  calm = false;

  constructor(canvas: HTMLCanvasElement) {
    this.dummy.rotation.order = 'YXZ';
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color('#132033');
    // Księżyc świeci z prawej i to on rzuca cienie. Ciepło idzie od ogniska i latarni po lewej.
    const moon = new THREE.DirectionalLight('#a9c4ff', 2.5);
    moon.position.set(W / 2 + 13, 20, D / 2 - 7);
    moon.target.position.set(W / 2, 0, D / 2);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    moon.shadow.normalBias = 0.05;
    moon.shadow.bias = -0.0005;
    Object.assign(moon.shadow.camera, { left: -20, right: 20, top: 16, bottom: -16, near: 1, far: 50 });
    this.fire.position.set(FIRE.x, 2.3, FIRE.z);
    this.flame.position.set(FIRE.x, FIRE.y - 0.55, FIRE.z);
    this.flame.castShadow = false;
    const halo = glow('#ff9a4a', 5.5, 0.5);
    halo.position.set(FIRE.x, 1, FIRE.z);
    this.scene.add(campModel(), moon, moon.target, this.fire, this.flame, halo, new THREE.HemisphereLight('#9fb6ff', '#3f5a52', 1.75));
    this.spotlight.position.set(PODIUM.x - 2.6, PODIUM.y + 3.2, PODIUM.z + 3.4);
    this.scene.add(this.spotlight);
    for (const at of LAMPS) {
      const lamp = new THREE.PointLight('#ffb45e', 46, 15, 1.8);
      lamp.position.set(at.x, at.y, at.z + 0.9);
      const shine = glow('#ffc46b', 2.6, 0.55);
      shine.position.set(at.x, at.y, at.z + 0.4);
      this.scene.add(lamp, shine);
    }
    const copies = (mesh: THREE.Mesh, count: number, shadow = true): THREE.InstancedMesh => {
      const result = new THREE.InstancedMesh(mesh.geometry, mesh.material, count);
      result.castShadow = shadow;
      result.receiveShadow = shadow;
      result.frustumCulled = false;
      result.count = 0;
      result.setColorAt(0, PLAIN);
      this.scene.add(result);
      return result;
    };
    const gnat = gnatParts();
    const boar = boarParts();
    this.many = {
      gnat: copies(gnat.body, MOST_FOES), wing: copies(gnat.wing, MOST_FOES, false),
      boar: copies(boar.body, MOST_BOARS), leg: copies(boar.legs, MOST_BOARS * 2), paper: copies(boar.paper, MOST_BOARS, false),
      tin: copies(tinModel(), RULES.mostTins, false), slipper: copies(slipperModel(), 240), pot: copies(messTinModel(), RULES.maxPlayers * 5),
    };
    this.moose = RULES.mooseAt.map(() => {
      const one = mooseModel();
      one.root.visible = false;
      this.scene.add(one.root);
      return one;
    });
    this.dust = copies(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.22 })), MAX_BITS, false);
    this.mine = ring();
    this.scene.add(this.mine);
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
    for (const { figure, hat, soup, horn } of this.actors) this.scene.remove(figure.root, hat, soup, horn);
    for (const swarm of [this.foes, this.tins, this.slippers]) swarm.clear();
    this.bits.length = 0;
    this.distance = this.shake = 0;
    this.art.refresh();
    this.actors = cast.map((general) => {
      const figure = new Figure(this.art, general, false);
      const hat = new THREE.Mesh(this.art.hats[general]!.geometry, this.art.hats[general]!.material);
      hat.castShadow = true;
      this.scene.add(hat);
      const shield = new THREE.Mesh(BUBBLE, new THREE.MeshBasicMaterial({ color: '#7fc8ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      shield.position.y = 1.15;
      figure.root.add(shield);
      const paint = (color: string) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide });
      const soup = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 30).rotateX(-Math.PI / 2), paint('#ffc94d'));
      const horn = new THREE.Mesh(hornShape(), paint('#fff0b8'));
      soup.visible = horn.visible = false;
      this.scene.add(figure.root, soup, horn);
      return { figure, hat, shield, soup, horn, turn: 0, splashAt: -Infinity, hornAt: -Infinity, hornTurn: 0 };
    });
  }

  private project(p: THREE.Vector3): Spot {
    p.project(this.camera);
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height };
  }

  /** Miejsce na polanie, `up` metrów nad ziemią. */
  spot(x: number, y: number, up: number): Spot {
    return this.project(new THREE.Vector3(x / UNITS, up, y / UNITS));
  }

  /** Czubek czapki gracza, także na dziku. */
  overHead(player: number): Spot {
    const { hat, figure } = this.actors[player]!;
    if (hat.visible) return this.project(hat.position.clone().add(new THREE.Vector3(0, 0.62, 0)));
    const { x, y, z } = figure.root.position;
    return this.project(new THREE.Vector3(x, y + HEAD_TOP + 0.62, z));
  }

  /** Środek gracza i metr na ekranie. */
  middle(player: number): Spot & { r: number } {
    const { x, z } = this.actors[player]!.figure.root.position;
    const a = this.project(new THREE.Vector3(x, 1, z));
    return { ...a, r: this.project(new THREE.Vector3(x + 1, 1, z)).x - a.x };
  }

  onEvents(events: readonly GameEvent[], state: SurvivorsState, human: number, time: number): void {
    for (const e of events) {
      if (e.type === 'hit') for (let i = 0; i < 2; i++) this.puff(e.x, e.y, 34, 2.4, '#fff4d6', 0.24, 0.1);
      if (e.type === 'kill') {
        const big = e.kind === MOOSE ? 34 : e.kind === GNAT ? 5 : 9;
        for (let i = 0; i < big; i++) this.puff(e.x, e.y, e.kind === MOOSE ? 70 : 34, e.kind === MOOSE ? 6 : 3, e.kind === GNAT ? (i % 2 ? '#d6584f' : '#cfc6ea') : i % 3 ? '#a87a5b' : '#ffd166', 0.45, e.kind === MOOSE ? 0.28 : 0.15);
        if (e.kind === MOOSE) this.shake = 0.18;
      }
      if (e.type === 'moose') this.shake = 0.12;
      if (!('player' in e)) continue;
      const p = state.players[e.player]!;
      const actor = this.actors[e.player]!;
      if (e.type === 'soup') {
        actor.splashAt = time;
        for (let i = 0; i < (e.player === human ? 9 : 5); i++) this.puff(p.x, p.y, 40, 6, i % 3 ? '#d9a13a' : '#8fae4b', 0.5, 0.13);
      }
      if (e.type === 'horn') {
        actor.hornAt = time;
        actor.hornTurn = Math.atan2(p.faceX, p.faceY);
      }
      if (e.type === 'level') for (let i = 0; i < 10; i++) this.puff(p.x, p.y, 90, 3, i % 2 ? '#ffd166' : '#ffffff', 0.7, 0.12);
      if (e.type === 'hurt') {
        for (let i = 0; i < 6; i++) this.puff(p.x, p.y, 60, 3.4, i % 2 ? '#ff5a68' : '#ffffff', 0.35, 0.14);
        if (e.player === human) this.shake = 0.12;
      }
      if (e.type === 'fall' || e.type === 'back') for (let i = 0; i < 16; i++) this.puff(p.x, p.y, 44, 4, i % 3 ? '#efe6d2' : '#b9a98f', 0.6, 0.3);
      if (e.type === 'ram') {
        const v = state.players[e.victim]!;
        for (let i = 0; i < 8; i++) this.puff(v.x, v.y, 50, 4.4, i % 2 ? '#ffd166' : '#fff4d6', 0.45, 0.17);
        if (e.player === human || e.victim === human) this.shake = 0.14;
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

  private put(mesh: THREE.InstancedMesh, index: number, color?: THREE.Color): void {
    this.dummy.updateMatrix();
    mesh.setMatrixAt(index, this.dummy.matrix);
    if (color) mesh.setColorAt(index, color);
  }

  private static done(mesh: THREE.InstancedMesh, count: number): void {
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  private moveBits(dt: number): void {
    const { dummy } = this;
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
      this.put(this.dust, n, b.color);
      this.bits[n++] = b;
    }
    this.bits.length = n;
    World.done(this.dust, n);
  }

  render(frame: Frame): void {
    const dt = Math.min(frame.dt, 0.05);
    const { state, before, alpha } = frame;
    this.keepSmooth(frame.dt);
    this.foes.update(state.foes, before.foes, alpha, dt, state.foes.health);
    this.tins.update(state.tins, before.tins, alpha, dt);
    this.slippers.update(state.slippers, before.slippers, alpha, dt);
    for (const p of state.players) this.posePlayer(frame, p, dt);
    this.poseFoes(frame);
    this.poseThings(frame);
    this.moveBits(dt);
    const flicker = this.calm ? 1 : 1 + Math.sin(frame.time / 71) * 0.07 + Math.sin(frame.time / 173) * 0.09;
    this.fire.intensity = 150 * flicker;
    this.spotlight.intensity = frame.winner < 0 ? 0 : 58;
    this.flame.scale.set(2 - flicker, flicker * 1.15, 2 - flicker);
    this.flame.rotation.y = this.calm ? 0 : frame.time / 900;
    this.moveCamera(frame, dt);
    this.renderer.render(this.scene, this.camera);
  }

  /** Kamera stoi w miejscu i widzi całą polanę, więc wróg zawsze wchodzi na oczach. */
  private moveCamera(frame: Frame, dt: number): void {
    const { width, height } = this.size;
    const wins = frame.winner >= 0;
    const wantLook = new THREE.Vector3(W / 2, 0.35, D / 2 - 0.4);
    const tall = Math.tan((FOV * Math.PI) / 360);
    let want = 0;
    if (wins) {
      wantLook.set(PODIUM.x, PODIUM.y + 1.45, PODIUM.z);
      want = 10.5;
    } else {
      const sideRoom = tall * this.camera.aspect * (1 - frame.covered) * 0.99;
      const upRoom = tall * ((height - BAR - frame.foot) / height) * 0.99;
      for (const x of [-0.5, W + 0.5]) for (const [y, z] of [[0, D + 0.5], [2.2, 0]] as const) {
        const q = new THREE.Vector3(x, y, z).sub(wantLook);
        want = Math.max(want, q.dot(TILT) + Math.abs(q.x) / sideRoom, q.dot(TILT) + Math.abs(q.dot(UP)) / upRoom);
      }
    }
    const pace = !this.distance || this.calm ? 1 : 1 - Math.exp(-dt * 5);
    this.distance += (want - this.distance) * pace;
    this.look.lerp(wantLook, pace);
    this.tilt.lerp(wins ? LOW : TILT, pace).normalize();
    this.covered += (frame.covered - this.covered) * pace;
    this.foot += ((wins ? BAR : frame.foot) - this.foot) * pace;
    this.shake *= Math.exp(-dt * 9);
    this.camera.position.copy(this.look).addScaledVector(this.tilt, this.distance);
    this.camera.lookAt(this.look);
    if (!this.calm) this.camera.position.x += Math.sin(frame.time / 17) * this.shake;
    this.camera.setViewOffset(width, height, (-this.covered * width) / 2, (this.foot - BAR) / 2, width, height);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  private poseFoes(frame: Frame): void {
    const { state, time, winner } = frame;
    const { dummy, many, foes: view, calm, tint } = this;
    let gnats = 0;
    let boars = 0;
    let papers = 0;
    let moose = 0;
    if (winner < 0) for (let i = 0; i < view.id.length; i++) {
      const kind = state.foes.kind[i]!;
      const id = view.id[i]!;
      const x = view.x[i]! / UNITS;
      const z = view.y[i]! / UNITS;
      const lit = 1 + view.flash[i]! * 1.6;
      tint.setRGB(lit, lit, lit);
      if (kind === GNAT) {
        const bob = calm ? 0 : Math.sin(time / 130 + id * 1.7) * 0.11;
        dummy.position.set(x + (calm ? 0 : Math.sin(time / 170 + id * 2.3) * 0.08), 0.85 + bob, z);
        dummy.rotation.set(0.12, view.turn[i]!, 0);
        dummy.scale.setScalar(1.12);
        this.put(many.gnat, gnats, tint);
        dummy.position.y += 0.15;
        dummy.rotation.set(calm ? 0.1 : Math.sin(time / 21 + id) * 0.5, view.turn[i]!, 0);
        dummy.scale.set(1.12, 1.12, calm ? 1 : 0.75 + Math.abs(Math.sin(time / 19 + id)) * 0.5);
        this.put(many.wing, gnats++);
      } else if (kind === MOOSE) {
        const one = this.moose[moose++];
        if (!one) continue;
        one.root.visible = true;
        one.root.position.set(x, calm ? 0 : Math.abs(Math.sin(time / 190)) * 0.08, z);
        one.root.rotation.set(0, view.turn[i]!, view.flash[i]! * 0.06);
        one.root.scale.setScalar(1.15);
        one.legs.forEach((leg, k) => (leg.rotation.x = calm ? 0 : Math.sin(time / 190 + (k === 0 || k === 3 ? 0 : Math.PI)) * 0.42));
      } else {
        const speed = kind === SENT ? 62 : 105;
        this.boar(boars++, x, z, view.turn[i]!, time / speed + id, kind === SENT ? 1.08 : 1, tint);
        if (kind !== SENT) continue;
        this.put(many.paper, papers++);
      }
    }
    for (; moose < this.moose.length; moose++) this.moose[moose]!.root.visible = false;
    if (winner < 0) for (const p of state.players) {
      if (!isBeast(state, p)) continue;
      const { root } = this.actors[p.id]!.figure;
      const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      this.boar(boars++, root.position.x, root.position.z, this.actors[p.id]!.turn, speed > 0.5 ? time / 52 : 0, BEAST_SIZE, BEAST);
    }
    World.done(many.gnat, gnats);
    World.done(many.wing, gnats);
    World.done(many.boar, boars);
    World.done(many.leg, boars * 2);
    World.done(many.paper, papers);
  }

  /** Dzik w galopie: przednie i tylne nogi na zmianę, a cały kołysze się jak łódka. Zostawia ustawiony tułów. */
  private boar(index: number, x: number, z: number, turn: number, run: number, size: number, tint: THREE.Color): void {
    const { dummy, many, calm } = this;
    const swing = calm ? 0 : Math.sin(run);
    for (const front of [0, 1]) {
      const ahead = front ? 0.32 : -0.42;
      dummy.position.set(x + Math.sin(turn) * ahead * size, 0.42 * size, z + Math.cos(turn) * ahead * size);
      dummy.rotation.set(swing * (front ? 0.75 : -0.75), turn, 0);
      dummy.scale.setScalar(size);
      this.put(many.leg, index * 2 + front, tint);
    }
    dummy.position.set(x, (calm ? 0 : Math.abs(Math.cos(run)) * 0.09) * size, z);
    dummy.rotation.set(swing * 0.09, turn, 0);
    this.put(many.boar, index, tint);
  }

  private posePlayer(frame: Frame, p: Player, dt: number): void {
    const { state, before, alpha, time, winner } = frame;
    const actor = this.actors[p.id]!;
    const { figure, hat, shield } = actor;
    const { root } = figure;
    const from = before.players[p.id] ?? p;
    const beast = isBeast(state, p);
    const still = state.phase === 'over';
    root.position.set((from.x + (p.x - from.x) * alpha) / UNITS, 0, (from.y + (p.y - from.y) * alpha) / UNITS);
    const want = Math.atan2(p.faceX, p.faceY);
    actor.turn += Math.atan2(Math.sin(want - actor.turn), Math.cos(want - actor.turn)) * (1 - Math.exp(-dt * 16));
    root.rotation.y = actor.turn;
    root.visible = winner < 0 && !beast;
    const speed = still || state.phase === 'countdown' ? 0 : Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    figure.pose({ loaded: false, speed, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time: time + p.id * 300, dt });
    if (winner === p.id) {
      root.visible = true;
      root.position.set(PODIUM.x, PODIUM.y, PODIUM.z);
      root.rotation.y = 0;
    }
    // Po trafieniu i po powrocie przez chwilę nic go nie rusza. Ten sam znak co w innych minigrach.
    shield.visible = !still && !beast && p.safeUntil > state.tick;
    (shield.material as THREE.MeshBasicMaterial).opacity = p.safeUntil - state.tick > RULES.safeTicks || p.id === frame.human ? 0.2 : 0.07;
    // Dzika poznaje się po czapce generała.
    hat.visible = beast && winner < 0;
    if (hat.visible) {
      const forward = 0.42 * BEAST_SIZE;
      hat.position.set(root.position.x + Math.sin(actor.turn) * forward, 1.02 * BEAST_SIZE, root.position.z + Math.cos(actor.turn) * forward);
      hat.rotation.set(0, actor.turn, 0);
      hat.scale.setScalar(1.35);
    }

    const splash = (time - actor.splashAt) / SPLASH_MS;
    actor.soup.visible = splash >= 0 && splash < 1 && winner < 0;
    if (actor.soup.visible) {
      const reach = (RULES.soupRadius[p.gear[SOUP]!] || RULES.soupRadius[1]!) / UNITS;
      actor.soup.position.set(root.position.x, 0.12, root.position.z);
      actor.soup.scale.setScalar(reach * (this.calm ? 1 : 1 - (1 - splash) ** 3));
      (actor.soup.material as THREE.MeshBasicMaterial).opacity = (1 - splash) * (p.id === frame.human ? 0.8 : 0.4);
    }
    const blow = (time - actor.hornAt) / HORN_MS;
    actor.horn.visible = blow >= 0 && blow < 1 && winner < 0;
    if (actor.horn.visible) {
      const reach = (RULES.hornLength[p.gear[HORN]!] || RULES.hornLength[1]!) / UNITS;
      actor.horn.position.set(root.position.x, 0.5, root.position.z);
      actor.horn.rotation.y = actor.hornTurn;
      actor.horn.scale.set(RULES.hornWidth / UNITS, 1, reach * (this.calm ? 1 : 0.35 + 0.65 * blow));
      (actor.horn.material as THREE.MeshBasicMaterial).opacity = (1 - blow) * (p.id === frame.human ? 0.75 : 0.35);
    }
    if (p.id !== frame.human) return;
    this.mine.visible = winner < 0;
    this.mine.position.set(root.position.x, 0.06, root.position.z);
    this.mine.rotation.y = actor.turn;
    this.mine.scale.setScalar(beast ? 1.3 : 1);
  }

  private poseThings(frame: Frame): void {
    const { state, before, alpha, time, winner } = frame;
    const { dummy, many, calm, tins, slippers } = this;
    if (frame.human < 0) this.mine.visible = false;
    let n = 0;
    if (winner < 0) for (let i = 0; i < tins.id.length; i++) {
      const id = tins.id[i]!;
      dummy.position.set(tins.x[i]! / UNITS, 0.36 + (calm ? 0 : Math.sin(time / 260 + id) * 0.07), tins.y[i]! / UNITS);
      dummy.rotation.set(0.35, calm ? id : time / 500 + id, 0);
      // Konserwy warte więcej są większe.
      dummy.scale.setScalar(0.95 + Math.min(0.75, (state.tins.value[i]! - 1) * 0.16));
      this.put(many.tin, n++);
    }
    World.done(many.tin, n);
    n = 0;
    if (winner < 0) for (let i = 0; i < Math.min(240, slippers.id.length); i++) {
      dummy.position.set(slippers.x[i]! / UNITS, 0.95, slippers.y[i]! / UNITS);
      dummy.rotation.set(calm ? 0 : time / 55 + slippers.id[i]!, slippers.turn[i]!, 0);
      dummy.scale.setScalar(1.15);
      this.put(many.slipper, n++);
    }
    World.done(many.slipper, n);
    n = 0;
    const sx = before.spin.x + (state.spinX - before.spin.x) * alpha;
    const sy = before.spin.y + (state.spinY - before.spin.y) * alpha;
    if (winner < 0) for (const p of state.players) {
      if (isBeast(state, p)) continue;
      const { x, z } = this.actors[p.id]!.figure.root.position;
      for (const [ox, oy] of SPINS[p.gear[TINS]!]!) {
        const px = sx * ox - sy * oy;
        const pz = sx * oy + sy * ox;
        dummy.position.set(x + (px * RULES.spinRadius) / UNITS, 0.85, z + (pz * RULES.spinRadius) / UNITS);
        dummy.rotation.set(0.25, Math.atan2(px, pz), 0);
        dummy.scale.setScalar(1.05);
        this.put(many.pot, n++);
      }
    }
    World.done(many.pot, n);
  }

  /** Gdzie widać danego wroga, `up` metrów nad ziemią. Do napisów nad łosiem i dzikami z donosu. */
  foeSpot(index: number, up: number): Spot | null {
    const x = this.foes.x[index];
    return x === undefined ? null : this.spot(x, this.foes.y[index]!, up);
  }
}

/** Złota obwódka na trawie ze strzałką w stronę, w którą trąbi trąbka. */
function ring(): THREE.Group {
  const root = new THREE.Group();
  const paint = new THREE.MeshBasicMaterial({ color: C.gold, toneMapped: false });
  const edge = new THREE.MeshBasicMaterial({ color: C.ink });
  const add = (shape: THREE.BufferGeometry, material: THREE.Material, y: number) => {
    const mesh = new THREE.Mesh(shape.rotateX(-Math.PI / 2), material);
    mesh.position.y = y;
    root.add(mesh);
  };
  add(new THREE.RingGeometry(0.84, 1.14, 40), edge, 0);
  add(new THREE.RingGeometry(0.89, 1.09, 40), paint, 0.012);
  const arrow = (grow: number) => new THREE.ShapeGeometry(new THREE.Shape().moveTo(-0.34 - grow, -1.04).lineTo(0.34 + grow, -1.04).lineTo(0, -1.62 - grow * 1.6).closePath());
  add(arrow(0.08), edge, 0.004);
  add(arrow(0), paint, 0.016);
  return root;
}

/** Trzy łuki dźwięku lecące z trąbki, w skali: szerokość 1, długość 1, w stronę +z. */
function hornShape(): THREE.BufferGeometry {
  const shape: THREE.Shape[] = [];
  for (const [near, far] of [[0.28, 0.4], [0.54, 0.68], [0.82, 1]] as const) {
    const s = new THREE.Shape();
    const wide = 0.35 + far * 0.65;
    s.moveTo(-wide, -near + 0.08).quadraticCurveTo(0, -near - 0.1, wide, -near + 0.08).lineTo(wide, -far + 0.1).quadraticCurveTo(0, -far - 0.1, -wide, -far + 0.1).closePath();
    shape.push(s);
  }
  return new THREE.ShapeGeometry(shape, 8).rotateX(-Math.PI / 2);
}
