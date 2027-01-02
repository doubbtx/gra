import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { bake, box, group, paintLast, put } from '../../ui/kit.ts';
import { Quality } from '../../ui/quality.ts';
import { GUNS } from '../data/guns.ts';
import { LOOK, SCOPES, VIEW } from '../data/look.ts';
import { RULES, TICKS_PER_SECOND, type Kind } from '../data/rules.ts';
import { cowAt, cowsWalk, groundAt, gunOf, heldBy, inSmoke, laneOf } from '../sim/flight.ts';
import type { Bullet, GameEvent, SniperState } from '../sim/types.ts';
import { at, clouds, dome, Grass, groundMesh, heightAt, hills, spread, trees } from './meadow.ts';
import { cartModel, cowModel, muzzleOf, poseCow, puffGeometry, railModel, rifleModel, Sock, targetModel } from './models.ts';
import { bornAt, extend, landed, type Point, reachOf, spotOf, startTracer, type Tracer } from './tracer.ts';

export type Frame = {
  state: SniperState;
  /** Jaka część następnego ticku już minęła. */
  alpha: number;
  time: number;
  dt: number;
  /** Gracz, którego oczami patrzymy, albo -1. */
  eye: number;
  /** Dokąd patrzy krzyż, razem z bujaniem. */
  aim: { x: number; z: number };
  scoped: boolean;
};
export type Spot = { x: number; y: number };
/** Smuga pocisku. Zostaje chwilę po trafieniu, żeby było widać, skąd się wzięło pudło. */
export type Trail = { tracer: Tracer; points: { spot: THREE.Vector3; far: number; at: number }[] };

type Bit = { p: THREE.Vector3; v: THREE.Vector3; fall: number; grow: number; life: number; total: number; size: number; color: THREE.Color };
type Stand = { kind: Kind; root: THREE.Object3D; shade: THREE.Mesh; wheels: THREE.Object3D[]; rail: THREE.Object3D | null };
type Fallen = { root: THREE.Object3D; from: THREE.Vector3; since: number; size: number; way: number };

const MAX_BITS = 320;
const PUFFS = 32;
/** Tyle świeci kawałek smugi. Ten tuż przed lufą gaśnie szybciej, bo zasłaniałby to, gdzie pocisk opadł. */
export const TRAIL_MS = 750;
export const glowOf = (far: number): number => TRAIL_MS * Math.min(1, 0.25 + far / 130);
/** Smuga rysuje się co tyle ticków, a nie co tick, więc jest gładka. */
const FINE = 0.34;
/** W lunecie lufy nie widać, więc pocisk wychodzi tuż pod jej szkłem, w tej odległości od oka. */
const UNDER = 3.2;
/** Po tylu sekundach odrzut jest największy. Nie szarpie od razu, bo pocisk uciekałby wtedy spod krzyża. */
const KICK_PEAK = 0.11;
const FALL_MS = 900;
const HALF = Math.PI / 2;
const RISE = 16;
/** Tak leży generał: prawie na brzuchu, z głową w stronę łąki. */
const PRONE = 1.27;

const dummy = new THREE.Object3D();
const color = new THREE.Color();

export class World {
  readonly art = new Art();
  trails: Trail[] = [];
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(VIEW.bare, 1, 0.25, 2600);
  private readonly grass = new Grass();
  private readonly sky = clouds();
  private readonly cows = Array.from({ length: RULES.cows.count }, cowModel);
  private readonly bits: Bit[] = [];
  private readonly dust: THREE.InstancedMesh;
  private readonly smoke: THREE.InstancedMesh;
  /** Od 0 do 1: jak gęsty dym widzi teraz gracz. */
  private haze = 0;
  private plume: { from: THREE.Vector3; size: number; until: number } | null = null;
  private lying: { figure: Figure; rifle: THREE.Group }[] = [];
  private stands: Stand[] = [];
  private fallen: Fallen[] = [];
  /** Rękawy stoją przy rzędach, więc w każdej partii gdzie indziej. */
  private readonly marks = new THREE.Group();
  private socks: Sock[] = [];
  private rifle: THREE.Group | null = null;
  private cast: readonly number[] = [];
  private human = 0;
  /** Którą z dwóch broni wszyscy mają w rękach. */
  private slot = -1;
  private readonly hand = new THREE.Group();
  /** 0 to gołe oko, 1 to luneta. */
  zoom = 0;
  /** Od 0 do 1: błysk z własnej lufy. */
  flash = 0;
  /** Ile sekund temu gracz strzelił. */
  private fired = 9;
  private bolt = 0;
  private size = { width: 1, height: 1 };
  private clock = 0;
  calm = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.fog = new THREE.Fog(LOOK.haze, 260, 2300);
    const sun = new THREE.DirectionalLight(LOOK.sun, 3.1);
    sun.position.set(-16, 22, 14);
    sun.target.position.set(0, 0, -2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.04;
    sun.shadow.bias = -0.0005;
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 13, bottom: -13, near: 1, far: 60 });
    this.quality = new Quality(this.renderer, [sun]);
    this.dust = new THREE.InstancedMesh(puffGeometry(), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.12 }), MAX_BITS);
    this.dust.setColorAt(0, color);
    this.dust.count = 0;
    this.smoke = new THREE.InstancedMesh(puffGeometry(), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.25 }), PUFFS);
    for (let i = 0; i < PUFFS; i++) this.smoke.setColorAt(i, color.set(LOOK.smoke[i % 3]!));
    this.dust.frustumCulled = this.smoke.frustumCulled = false;
    for (const cow of this.cows) {
      cow.root.visible = false;
      cow.root.traverse((o) => (o.castShadow = true));
      this.scene.add(cow.root);
    }
    this.camera.add(this.hand);
    this.scene.add(
      sun, sun.target, new THREE.HemisphereLight('#e2f1ff', '#8f9a5a', 1.7), this.camera,
      paintLast(groundMesh()), paintLast(hills(), 2), paintLast(this.sky, 3), paintLast(dome(), 4),
      trees(), this.grass.mesh, this.dust, this.smoke, this.marks,
    );
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.camera.aspect = width / height;
  }

  reset(cast: readonly number[], state: SniperState, human: number): void {
    this.art.refresh();
    for (const { figure, rifle } of this.lying) this.scene.remove(figure.root, rifle);
    this.lying = cast.map((general) => {
      const figure = new Figure(this.art, general, false);
      this.scene.add(figure.root);
      return { figure, rifle: new THREE.Group() };
    });
    this.cast = cast;
    this.human = human;
    this.arm(state);

    for (const { root, shade, rail } of this.stands) this.scene.remove(root, shade, ...(rail ? [rail] : []));
    for (const { root } of this.fallen) this.scene.remove(root);
    this.fallen = [];
    this.stands = state.targets.map(({ kind, cart }, i) => {
      const shade = new THREE.Mesh(shadeGeometry, shadeMaterial);
      const root = this.targetFor(kind, cast[i % cast.length]!);
      this.scene.add(root, shade);
      if (!cart) return { kind, root, shade, wheels: [], rail: null };
      const { root: wagon, wheels } = cartModel(RULES.size[kind].w);
      const rail = railModel();
      root.add(wagon);
      this.scene.add(rail);
      return { kind, root, shade, wheels, rail };
    });

    this.marks.clear();
    this.socks = [];
    const mats = group(...cast.map((_, id) => put(box(1.5, 0.05, 2.5, id % 2 ? '#7a6a48' : '#6a7048'), laneOf(id, cast.length), 0.02, 0.95)));
    this.marks.add(bake(mats));
    [36, ...state.rows].forEach((far, i) => {
      const side = i % 2 ? -1 : 1;
      const wide = spread(far) + 2.5 + far * 0.012;
      const sock = new Sock(2.4 + far * 0.0125);
      sock.root.position.copy(at(side * wide, far, heightAt(side * wide, far)));
      this.socks.push(sock);
      this.marks.add(sock.root);
    });
    this.grass.sow(state.rows);
    this.trails = [];
    this.bits.length = 0;
    this.plume = null;
    this.haze = this.zoom = this.flash = 0;
    this.fired = 9;
  }

  /** Rozdaje broń, którą teraz mają wszyscy. */
  private arm(state: SniperState): void {
    this.slot = state.slot;
    const { gun, bend } = heldBy(state);
    const make = (general: number) => rifleModel(GENERALS[general]!.uniform, GUNS[gun]!.key, bend.x < 0 ? -1 : 1);
    this.lying.forEach((lying, id) => {
      this.scene.remove(lying.rifle);
      lying.rifle = make(this.cast[id]!);
      this.scene.add(lying.rifle);
    });
    if (this.rifle) this.hand.remove(this.rifle);
    this.rifle = make(this.cast[this.human] ?? 0);
    this.rifle.traverse((o) => (o.castShadow = o.receiveShadow = false));
    this.hand.add(this.rifle);
  }

  private targetFor(kind: Kind, general: number): THREE.Object3D {
    const root = new THREE.Group();
    root.add(targetModel(kind));
    if (kind === 'dummy') {
      // Kukła nosi czapkę kogoś z grających.
      const hat = this.art.hats[general]!.clone();
      hat.scale.setScalar(1.05);
      root.add(put(hat, 0, RULES.size.dummy.up + 0.92, 0));
    }
    return root;
  }

  /** Skąd wylatuje pocisk tego gracza: z wylotu lufy, a gdy gracz patrzy przez lunetę, spod jej dolnej krawędzi. */
  private muzzleAt(player: number, state: SniperState, eye: number): Point {
    if (player === eye && this.zoom > 0.6) {
      const way = this.camera.getWorldDirection(new THREE.Vector3());
      const under = ((this.size.height - VIEW.bar) * VIEW.lens) / 2 / this.mil / 1000;
      return { x: laneOf(player, state.players.length) + (way.x / -way.z) * UNDER, y: UNDER, z: RULES.eye + (way.y / -way.z - under) * UNDER };
    }
    const { gun, bend } = heldBy(state);
    const rifle = player === eye && this.hand.visible ? this.rifle! : this.lying[player]!.rifle;
    const { x, y, z } = rifle.localToWorld(new THREE.Vector3(...muzzleOf(GUNS[gun]!.key, bend.x < 0 ? -1 : 1)));
    return { x, y: -z, z: y };
  }

  /** Wołać po każdym ticku: dopisuje drogę pocisków. */
  track(state: SniperState, eye: number): void {
    const flying = new Set<Trail>();
    // Numery pocisków z sieci potrafią się przesunąć, więc pocisk poznaje się po tym, kto i kiedy strzelił.
    const same = (b: Bullet) => ({ tracer }: Trail) => tracer.player === b.player && Math.abs(tracer.born - bornAt(b, state.tick)) < 12;
    for (const b of state.bullets) {
      let trail = this.trails.find(same(b));
      if (!trail) this.trails.push((trail = { tracer: startTracer(b, state.players.length, state.tick, this.muzzleAt(b.player, state, eye)), points: [] }));
      extend(trail.tracer, b);
      trail.tracer.over = false;
      flying.add(trail);
    }
    for (const trail of this.trails) if (!flying.has(trail)) trail.tracer.over = true;
  }

  /** Pocisk tego gracza uderzył w tej odległości, więc jego droga kończy się dokładnie tam. */
  private finish(player: number, far: number, spot?: Point): void {
    const ended = this.trails.filter(({ tracer }) => tracer.player === player && tracer.over);
    const gap = ({ tracer }: Trail) => Math.abs(far - tracer.path.at(-1)!.y);
    const trail = ended.sort((a, b) => gap(a) - gap(b))[0];
    if (!trail || gap(trail) > 25) return;
    const [a, b] = trail.tracer.path.slice(-2) as [Point, Point];
    const t = (far - b.y) / (b.y - a.y || 1);
    extend(trail.tracer, spot ?? { x: b.x + (b.x - a.x) * t, y: far, z: b.z + (b.z - a.z) * t });
  }

  /** Przesuwa narysowane pociski do tej chwili. */
  private fly(tick: number, now: number): void {
    for (const { tracer, points } of this.trails) {
      const from = tracer.drawn;
      const steps = Math.min(40, Math.ceil((tick - from) / FINE));
      for (let i = 1; i <= steps && !landed(tracer); i++) {
        const at60 = from + ((tick - from) * i) / steps;
        tracer.reach = Math.max(tracer.reach, reachOf(tracer, at60));
        const { x, y, z } = spotOf(tracer, tracer.reach);
        points.push({ spot: at(x, y, z), far: y, at: now - ((tick - at60) * 1000) / TICKS_PER_SECOND });
      }
      tracer.drawn = Math.max(from, tick);
    }
    this.trails = this.trails.filter(({ tracer, points }) => !landed(tracer) || now - (points.at(-1)?.at ?? 0) < TRAIL_MS);
  }

  onEvents(events: readonly GameEvent[], state: SniperState, eye: number, now: number): void {
    for (const e of events) {
      if (e.type === 'shot') {
        if (e.player === eye) {
          this.fired = 0;
          this.bolt = this.flash = 1;
        }
        // Własny dym zasłoniłby lunetę, a strzela się tylko przez nią. Zamiast niego jest błysk.
        if (e.player === eye) continue;
        const { x, y, z } = this.muzzleAt(e.player, state, eye);
        for (let i = 0; i < 7; i++) this.puff(at(x, y, z), 0.13, LOOK.smoke[i % 3]!, 1.4, 0, 0.55);
      }
      if (e.type === 'ground') {
        this.finish(e.player, e.y, e);
        const from = at(e.x, e.y, e.z);
        const big = 0.13 + e.y * 0.0007;
        for (let i = 0; i < 7; i++) this.puff(from, big, LOOK.dust[i % 3]!, 3.2 * big * 5, 6 * big * 4, 0.75);
      }
      if (e.type === 'cow') {
        this.finish(e.player, RULES.cows.far, { x: e.x, y: RULES.cows.far, z: e.z });
        for (let i = 0; i < 5; i++) this.puff(at(e.x, RULES.cows.far - 0.6, e.z), 0.05, LOOK.white, 1, 2, 0.4);
      }
      if (e.type === 'hit') {
        this.finish(e.player, e.y);
        this.knock(e, now);
      }
    }
  }

  private knock({ target, kind, x, y, z }: Extract<GameEvent, { type: 'hit' }>, now: number): void {
    const stand = this.stands[target]!;
    const size = 0.1 + y * 0.0007;
    const colors: Record<Kind, readonly string[]> = {
      pot: [LOOK.enamel[1], LOOK.white], gnome: [LOOK.red, '#3f78b8', '#fbf6ea', LOOK.skin], plate: [LOOK.gold, LOOK.white], dummy: LOOK.straw, board: [LOOK.straw[0], LOOK.white, LOOK.red],
      gold: [LOOK.gold, '#ffe08a'], barrel: LOOK.smoke, bell: [LOOK.gold, LOOK.white],
    };
    const spot = at(x, y, z);
    for (let i = 0; i < (kind === 'gold' ? 40 : 18); i++) this.puff(spot, size * 0.75, colors[kind][i % colors[kind].length]!, 26 * size, 42 * size, 0.95, 24 * size);
    if (kind === 'barrel') this.plume = { from: at(x, y, z + 0.6), size: 0.5 + y * 0.004, until: now + 5200 };
    // Nowy cel stanie gdzie indziej, więc ten, który stał, może spokojnie upaść.
    const root = stand.root.clone();
    root.visible = kind !== 'gnome';
    root.rotation.set(0, stand.root.rotation.y, 0);
    const foot = at(x, y, z - RULES.size[kind].up);
    root.position.copy(foot);
    this.scene.add(root);
    this.fallen.push({ root, from: foot, since: now, size: kind === 'pot' || kind === 'gold' ? 1 : 0, way: Math.random() < 0.5 ? -1 : 1 });
  }

  private puff(from: THREE.Vector3, size: number, paint: string, side: number, up: number, life: number, fall = 0): void {
    if (this.bits.length >= MAX_BITS) this.bits.shift();
    const v = new THREE.Vector3((Math.random() - 0.5) * side, up * (0.35 + Math.random() * 0.65), (Math.random() - 0.3) * side);
    const total = life * (0.7 + Math.random() * 0.6);
    this.bits.push({ p: from.clone(), v, fall, grow: fall ? 0 : 1.6, life: total, total, size: size * (0.6 + Math.random() * 0.8), color: new THREE.Color(paint) });
  }

  /** Punkt świata na ekranie. Null, gdy jest za plecami. */
  project(p: THREE.Vector3): Spot | null {
    const v = p.clone().project(this.camera);
    return v.z > 1 || v.z < -1 ? null : { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height };
  }

  /** Ile pikseli ma jedna tysięczna, czyli metr na kilometrze. */
  get mil(): number {
    return this.size.height / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) / 1000;
  }

  render(f: Frame): void {
    const { state, dt } = f;
    const tick = state.tick - 1 + f.alpha;
    this.clock += dt;
    if (this.slot !== state.slot) this.arm(state);
    const wind = state.wind.now;
    this.grass.blow(wind, this.clock);
    this.socks.forEach((sock, i) => sock.blow(wind, this.clock, i * 2.1));
    if (!this.calm) this.sky.position.x = Math.max(-260, Math.min(260, this.sky.position.x + wind * dt * 1.6));

    this.placeTargets(state, tick, f.time);
    this.placeShooters(f);
    const walking = cowsWalk(state) && (f.eye < 0 || state.cows.by !== f.eye);
    this.cows.forEach((cow, i) => {
      const { root } = cow;
      root.visible = walking;
      if (!walking) return;
      const x = cowAt({ tick, cows: state.cows }, i);
      root.position.copy(at(x, RULES.cows.far + (i % 2) * 0.25, 0));
      root.rotation.y = state.cows.way > 0 ? 0 : Math.PI;
      poseCow(cow, x * state.cows.way + i * 0.39, this.calm);
    });
    this.moveBits(dt, wind, f.time);
    this.blind(f, wind, dt);
    this.look(f, tick);
    this.fly(tick, f.time);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private placeTargets(state: SniperState, tick: number, now: number): void {
    state.targets.forEach((t, i) => {
      const { root, shade, kind, wheels, rail } = this.stands[i]!;
      const up = tick - t.upAt;
      root.visible = shade.visible = up >= 0;
      if (rail) rail.visible = up >= 0;
      if (up < 0) return;
      const ease = 1 - Math.max(0, 1 - up / RISE) ** 3;
      const foot = t.z - RULES.size[kind].up;
      root.position.copy(at(t.x, t.y, foot));
      root.rotation.set(-(1 - ease) * HALF, 0, 0);
      if (rail) {
        rail.position.copy(at(t.mid, t.y, foot));
        rail.scale.set(2 * (t.roam + RULES.size[kind].w + 0.9), 1, 1);
        for (const wheel of wheels) wheel.rotation.z = -t.x / 0.26;
      } else if (t.vx) {
        root.position.y += Math.abs(Math.sin(tick * 0.13)) * 0.28;
        root.rotation.set(0, Math.sign(t.vx) * 0.75, Math.sin(tick * 0.13) * 0.09);
      }
      shade.position.copy(at(t.x, t.y - 0.05, foot + 0.06));
      shade.rotation.x = -HALF + Math.atan((groundAt(t.y + 2) - groundAt(t.y - 2)) / 4);
      shade.scale.setScalar(RULES.size[kind].w * 1.5 + 0.2);
    });
    this.fallen = this.fallen.filter((f) => {
      const t = (now - f.since) / FALL_MS;
      if (t >= 1) {
        this.scene.remove(f.root);
        return false;
      }
      if (f.size) {
        const s = t * 1.1;
        f.root.position.set(f.from.x + f.way * s * 2.4, f.from.y + s * 9 - s * s * 11, f.from.z - s * 3);
        f.root.rotation.set(-s * 5, 0, f.way * s * 9);
      } else {
        const fall = Math.min(1, t * 2.4);
        f.root.rotation.x = -HALF * fall * fall;
        if (t > 0.7) f.root.position.y = f.from.y - (t - 0.7) * 2.2;
      }
      return true;
    });
  }

  private placeShooters(f: Frame): void {
    const { state } = f;
    this.lying.forEach(({ figure, rifle }, id) => {
      const p = state.players[id]!;
      const lane = laneOf(id, state.players.length);
      // Swojego brzucha przez lunetę nie widać.
      figure.root.visible = rifle.visible = id !== f.eye || this.zoom + this.near < 0.6;
      figure.pose({ loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time: f.time + id * 340, dt: f.dt });
      rifle.position.set(lane, 0.92, -0.55);
      rifle.rotation.set(p.z, -p.x, 0, 'YXZ');
      figure.root.position.set(lane + 0.1, 0.42, 1.72);
      figure.root.rotation.set(-PRONE, Math.PI - p.x, Math.sin(f.time / 700 + id) * 0.02, 'XYZ');
    });
  }

  private moveBits(dt: number, wind: number, now: number): void {
    if (this.plume) {
      if (now > this.plume.until) this.plume = null;
      else if (Math.random() < dt * 26) this.puff(this.plume.from, this.plume.size, LOOK.smoke[Math.floor(Math.random() * 3)]!, this.plume.size, this.plume.size * 3.4, 2.4);
    }
    let n = 0;
    for (const b of this.bits) {
      b.life -= dt;
      if (b.life <= 0) continue;
      b.v.y -= b.fall * dt;
      if (!b.fall) {
        b.v.multiplyScalar(Math.exp(-dt * 1.6));
        b.p.x += wind * dt * 0.7;
      }
      b.p.addScaledVector(b.v, dt);
      const t = b.life / b.total;
      dummy.position.copy(b.p);
      dummy.rotation.set(b.life * 5, b.life * 3, 0);
      dummy.scale.setScalar(b.size * (1 + b.grow * (1 - t)) * Math.min(1, t * 2.6));
      dummy.updateMatrix();
      this.dust.setMatrixAt(n, dummy.matrix);
      this.dust.setColorAt(n, b.color);
      this.bits[n++] = b;
    }
    this.bits.length = this.dust.count = n;
    this.dust.instanceMatrix.needsUpdate = true;
    if (this.dust.instanceColor) this.dust.instanceColor.needsUpdate = true;
  }

  /** Dym tuż przed lufą. Płynie z wiatrem i ma dziury, przez które czasem coś widać. */
  private blind({ state, eye }: Frame, wind: number, dt: number): void {
    const want = eye >= 0 && inSmoke(state, eye) ? 1 : 0;
    this.haze = eye < 0 ? 0 : this.haze + (want - this.haze) * Math.min(1, dt * 3.2);
    this.smoke.visible = this.haze > 0.02;
    if (!this.smoke.visible) return;
    const lane = laneOf(eye, state.players.length);
    const drift = this.clock * (0.5 + Math.abs(wind) * 0.16) * (wind < 0 ? -1 : 1);
    for (let i = 0; i < PUFFS; i++) {
      const far = 9 + (i % 5) * 1.1;
      const wide = far * 0.95;
      const x = ((((i * 2.63 + drift * (0.8 + (i % 3) * 0.2)) % wide) + wide) % wide) - wide / 2;
      dummy.position.copy(at(lane + x, far, RULES.eye + ((i % 7) / 6 - 0.5) * far * 0.24 + Math.sin(this.clock * 0.8 + i) * 0.1));
      dummy.rotation.set(i, this.clock * 0.2 + i, 0);
      dummy.scale.setScalar((0.5 + (i % 4) * 0.12) * this.haze);
      dummy.updateMatrix();
      this.smoke.setMatrixAt(i, dummy.matrix);
    }
    this.smoke.instanceMatrix.needsUpdate = true;
  }

  /** 0 to kamera za plecami, 1 to oko strzelca. */
  private near = 0;

  private look(f: Frame, tick: number): void {
    const { state, dt, eye } = f;
    const { camera } = this;
    const players = state.players.length;
    const ease = (speed: number) => 1 - Math.exp(-dt * speed);
    const counting = state.phase === 'countdown';
    const left = (state.phaseEndsAt - tick) / 60;
    this.near = eye < 0 ? 0 : counting ? THREE.MathUtils.smoothstep(1.3 - left, 0, 1) : 1;
    this.zoom += ((f.scoped && this.near > 0.99 ? 1 : 0) - this.zoom) * ease(16);
    if (f.scoped && this.zoom > 0.995) this.zoom = 1;
    this.fired += dt;
    this.flash *= Math.exp(-dt * 16);
    const since = this.fired / KICK_PEAK;
    /** Od 0 do 1: rośnie i opada łagodnie, więc widok nie przeskakuje. */
    const kick = since * since * Math.exp(2 - 2 * since);
    this.bolt = Math.max(0, this.bolt - dt * 0.8);

    const lane = laneOf(Math.max(0, eye), players);
    const { x, z } = f.aim;
    const gun = gunOf(state);
    const from = new THREE.Vector3(lane, RULES.eye, 0);
    const to = at(lane + x * 100, 100, RULES.eye + (z + kick * (this.calm ? 0 : 0.0004 + gun.kick * 0.0002)) * 100);
    let fov: number = VIEW.bare * (SCOPES[gun.key].fov / VIEW.bare) ** this.zoom;
    // Resztę odrzutu widać jako cofnięcie całego obrazu. Krzyż zostaje wtedy tam, gdzie leci pocisk.
    if (!this.calm) fov *= 1 + kick * (0.012 + gun.kick * 0.006) * this.zoom;
    if (this.near < 1) {
      const slow = this.calm ? 0 : Math.sin(f.time / 5200);
      const [camFrom, camTo, camFov] = eye >= 0
        ? [new THREE.Vector3(lane + 1.6, 2.6, 6.2), new THREE.Vector3(lane, 1.05, -6), 42]
        : [new THREE.Vector3(-4.5 + slow, 3.3, 8.4), new THREE.Vector3(2.2, 0.35, -9), 40];
      from.lerpVectors(camFrom, from, this.near);
      to.lerpVectors(camTo, at(to.x, 6, RULES.eye + z * 6), this.near);
      fov = camFov + (fov - camFov) * this.near;
    }
    camera.position.copy(from);
    camera.up.set(0, 1, 0);
    camera.lookAt(to);
    camera.fov = fov;
    const { width, height } = this.size;
    // Krzyż jest w środku tego, co widać pod paskiem z punktami.
    camera.setViewOffset(width, height, 0, eye >= 0 ? -VIEW.bar / 2 : 0, width, height);
    camera.updateMatrixWorld();

    // Przed startem i przy zmianie broni widać ją najpierw z boku, w całości. Potem wędruje w ręce.
    const smooth = THREE.MathUtils.smoothstep;
    const wait = (state.armedAt - tick) / 60;
    const show = eye < 0 ? 0 : counting ? smooth(left, 1.2, 1.8) : wait > 0 ? smooth(wait, 0.4, 1.2) : 0;
    this.hand.visible = show > 0 || (this.near > 0.98 && this.zoom < 0.6);
    if (!this.rifle) return;
    // Karabin w rękach: opada, gdy oko idzie do lunety, i cofa się po strzale.
    const reload = Math.sin(Math.min(1, this.bolt * 1.25) * Math.PI);
    this.rifle.position.set(0.32 * (1 - this.zoom), -0.56 + 0.28 * this.zoom - reload * 0.04, -2.7 + kick * (0.1 + gun.kick * 0.03));
    this.rifle.rotation.set(0.06 + kick * (0.03 + gun.kick * 0.012), 0.07, reload * 0.14);
    this.rifle.scale.setScalar(1);
    if (!show) return;
    const far = 2.7;
    const half = far * Math.tan(THREE.MathUtils.degToRad(fov) / 2);
    const size = half * Math.min(0.62, camera.aspect * 0.36);
    // Nowa broń wjeżdża z dołu.
    const rise = counting ? 1 : smooth(RULES.rearm.ticks / 60 - wait, 0.1, 0.7);
    this.rifle.position.lerp(new THREE.Vector3(0.62 * size, -half * (0.14 + (1 - rise) * 1.6), -far), show);
    this.rifle.rotation.set(this.rifle.rotation.x * (1 - show) + 0.12 * show, 0.07 + (HALF - 0.3 + (this.calm ? 0 : Math.sin(f.time / 900) * 0.12)) * show, 0);
    this.rifle.scale.setScalar(1 + (size - 1) * show);
  }
}

const shadeGeometry = new THREE.CircleGeometry(1, 16);
const shadeMaterial = new THREE.MeshBasicMaterial({ color: '#1d2410', transparent: true, opacity: 0.3, depthWrite: false });
