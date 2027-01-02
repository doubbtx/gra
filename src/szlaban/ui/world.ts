import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import { Bits } from '../../scrap/ui/bits.ts';
import { FIELD_MOODS, fieldModel, fieldSky, lightField, waveFlag, type Field } from '../../ui/field.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Glances } from '../../ui/gaze.ts';
import { group } from '../../ui/kit.ts';
import { crankPose, flail, foldPose, joyPose, leapPose, loungePose, squatPose, WOBBLE, wobblePose, type Motion, type Stand } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { LOOK } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { armNear, arrives, canCrank, isAir, paceOf } from '../sim/szlaban.ts';
import type { GameEvent, Player, SzlabanState } from '../sim/types.ts';
import { armModel, type Bar, CRANK, crankModel, DECK, drumModel, festoonModel, stageModel } from './models.ts';

export type Spot = { x: number; y: number; on: boolean };
type Man = {
  root: THREE.Group;
  spin: THREE.Group;
  figure: Figure;
  crank: ReturnType<typeof crankModel>;
  /** Kiedy oberwał, w którą stronę leci i skąd spadł. */
  hitAt: number;
  way: number;
  /** Które ramię go zabrało i skąd potem leci. */
  arm: number;
  from: THREE.Vector3;
  /** Od kiedy wraca na scenę. */
  back: number;
  /** Kiedy zaczął kręcić korbą. */
  turn: number;
  /** Kiedy uniknął szlabanu na styk i kiedy ostatnio skakał albo kucał. */
  close: number;
  busy: number;
  /** Ile jest schowany, od 0 do 1. */
  duck: number;
  joy: number;
};

const V = new THREE.Vector3();
const W = new THREE.Vector3();
const TURN = Math.PI * 2;
const FOV = 40;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const soft = (dt: number, speed: number) => 1 - Math.exp(-dt * speed);
const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };
const LOW = 0.34;
const HIGH = 1.66;
const LEAP = 1.5;
/** Lot po uderzeniu, ticki, i odległość korby od sceny. */
const FLY = 50;
const OUT = 2.7;
const HOP = 46;
/** Tyle ticków jedzie zgięty wpół na szlabanie, zanim poleci. */
const RIDE = 12;
/** Skrzynka korby stoi tyle przed generałem. Dwa obroty trwają sekundę. */
const BOX = 1.2;
const HANDLE = { y: CRANK.y, z: BOX - 0.38 - CRANK.handle * 0.45, r: CRANK.r } as const;
const SPIN = 60;
/** Tyle ticków naprzód pokazuje wachlarz na podłodze. Gdy dojdzie do stóp, pora skakać. */
const FAN = 19;
const STEPS = 10;

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.4, 900);
  private readonly sun = new THREE.DirectionalLight();
  private readonly sky = new THREE.HemisphereLight();
  private readonly bits = new Bits();
  private readonly drum = drumModel();
  private readonly flow: THREE.Mesh;
  private readonly glances = new Glances();
  private field: Field | null = null;
  private deck: THREE.Group | null = null;
  private bars: Bar[] = [];
  private heights: number[] = [];
  private men: Man[] = [];
  private me = 0;
  private n = 0;
  private r = 5;
  private quake = 0;
  private pull = 0;
  private flowAt = 0;
  private size = { width: 1, height: 1 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.quality = new Quality(this.renderer, [this.sun]);
    this.flow = new THREE.Mesh(new THREE.RingGeometry(1.35, 2.25, 48, 1), new THREE.MeshBasicMaterial({ map: chevrons(), transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    wrapRing(this.flow.geometry as THREE.RingGeometry);
    this.flow.rotation.x = -Math.PI / 2;
    this.flow.position.y = DECK + 0.02;
    this.flow.renderOrder = 2;
    this.drum.root.position.y = DECK;
    this.scene.add(this.sun, this.sun.target, this.sky, this.bits.mesh, this.drum.root, this.flow);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  /** Kąt na scenie z ułamka obrotu. Własny generał stoi najbliżej kamery. */
  private bend(fraction: number): number {
    return (fraction - this.me / this.n) * TURN;
  }
  private polar(a: number, far: number, out: THREE.Vector3): THREE.Vector3 {
    return out.set(Math.sin(a) * far, 0, Math.cos(a) * far);
  }

  reset(cast: readonly number[], state: SzlabanState, human: number): void {
    this.art.refresh();
    for (const man of this.men) this.scene.remove(man.root, man.crank.root);
    this.n = cast.length;
    this.me = Math.max(0, human);
    this.r = Math.max(4.4, this.n * 0.68);
    const { r } = this;
    this.men = cast.map((general, id) => {
      const figure = new Figure(this.art, general, false);
      figure.root.position.y = -1;
      const spin = group(figure.root);
      const root = group(spin);
      const crank = crankModel();
      this.polar(this.bend(id / this.n), r + OUT - BOX, crank.root.position);
      crank.root.rotation.y = this.bend(id / this.n) + Math.PI;
      crank.root.visible = false;
      this.scene.add(root, crank.root);
      return { root, spin, figure, crank, hitAt: 0, way: 1, arm: 0, from: new THREE.Vector3(), back: -999, turn: -999, close: -999, busy: -999, duck: 0, joy: 0 };
    });
    for (const bar of this.bars) this.scene.remove(bar.root, bar.fan);
    this.bars = Array.from({ length: 4 }, () => armModel(r + 0.35));
    this.heights = this.bars.map(() => -1);
    for (const bar of this.bars) this.scene.add(bar.root, bar.fan);
    if (this.deck) this.scene.remove(this.deck);
    this.deck = group(stageModel(r + 1.05), festoonModel(r + 5.2));
    if (this.field) this.scene.remove(this.field.root);
    const mood = Object.values(FIELD_MOODS)[(Math.abs(state.rng) + 1) % 3]!;
    this.field = fieldModel(r + 4, mood, this.n + 3, [r + 1, r + 3.9]);
    lightField(this.sun, this.sky, mood, r + 6);
    this.scene.background = fieldSky(mood);
    this.scene.fog = new THREE.Fog(mood.haze, 40, 240);
    this.scene.add(this.field.root, this.deck);
    this.bits.clear();
    this.glances.reset();
    this.quake = this.pull = 0;
  }

  onEvents(events: readonly GameEvent[], state: SzlabanState, human: number): void {
    const { bits, r } = this;
    for (const e of events) {
      if (e.type === 'round') {
        for (const man of this.men) {
          if (man.hitAt > 0) man.back = state.tick + 26;
          man.hitAt = 0;
        }
      }
      if (e.type === 'land' || e.type === 'jump') {
        this.polar(this.bend(e.player / this.n), r, V).setY(DECK + 0.1);
        bits.burst(V, e.type === 'land' ? 7 : 4, 2.4, LOOK.dust, { from: 0.14, to: 0.03, life: 0.35, up: 0.35 });
      }
      if (e.type === 'pass' && e.close) {
        this.men[e.player]!.close = state.tick;
        this.polar(this.bend(e.player / this.n), r, V).setY(DECK + (e.low ? 0.7 : 1.5));
        bits.burst(V, 10, 4.5, LOOK.spark, { from: 0.1, to: 0.02, life: 0.4 });
      }
      if (e.type === 'hit' || e.type === 'helmet') {
        const man = this.men[e.player]!;
        this.polar(this.bend(e.player / this.n), r, V).setY(DECK + 1);
        bits.burst(V, 26, 8, LOOK.splint, { from: 0.17, to: 0.05, life: 0.9, up: 1.2 });
        bits.burst(V, 12, 6, LOOK.spark, { from: 0.14, to: 0.02, life: 0.5 });
        this.quake = Math.max(this.quake, e.player === human ? 1.2 : 0.35);
        if (e.type === 'helmet') continue;
        Object.assign(man, { hitAt: state.tick, way: e.way, arm: e.arm });
        this.glances.notice(e.player, 1);
        if (e.by >= 0) {
          this.men[e.by]!.joy = 1.5;
          this.men[e.by]!.figure.feel('joy', 1.6);
        }
      }
      if (e.type === 'arm') this.heights[e.arm] = -1;
      if (e.type === 'warn' && e.by >= 0) this.men[e.by]!.turn = state.tick;
      if (e.type === 'score') this.men.forEach((man, id) => state.players[id]!.in && (man.joy = 3));
    }
  }

  private project(v: THREE.Vector3): Spot {
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height, on: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.1 };
  }
  /** Nad czapką. */
  crown(id: number): Spot {
    const man = this.men[id]!;
    return this.project(W.copy(man.root.position).setY(Math.min(5, man.root.position.y) + 2.55 - man.duck * 0.6));
  }
  /** Nad bębnem, gdzie pojawia się zapowiedź. */
  hub(): Spot {
    return this.project(W.set(0, DECK + 3.1, 0));
  }

  render({ state, alpha, time, dt, eye }: Look<SzlabanState>): void {
    if (!this.field) return;
    const tick = state.tick + (state.phase === 'over' ? 0 : alpha);
    const angle = state.angle + (state.phase === 'play' ? paceOf(state) * alpha : 0);
    this.rotor(state, angle, tick, time, dt, eye);
    this.glances.update(this.men.map((man) => man.figure), dt, {
      range: 40, also: this.bars.map((bar) => this.tip(bar)),
      // Kto stoi, patrzy na ramię, które dojdzie do niego pierwsze.
      focus: (id) => {
        if (!state.players[id]!.in || state.phase !== 'play') return -1;
        let [best, near] = [-1, 90];
        for (const arm of state.arms) {
          const wait = state.tick >= arm.from ? arrives(state, arm, id) : 999;
          if (wait < near) [near, best] = [wait, this.n + arm.id];
        }
        return best;
      },
    });
    this.men.forEach((man, id) => this.paint(man, state, state.players[id]!, id, tick, time, dt, angle));
    if (!this.calm) waveFlag(this.field.flag, time);
    this.film(state, time, dt, eye);
    this.bits.draw(dt, this.camera.position);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private tip(bar: Bar): THREE.Vector3 {
    return new THREE.Vector3(0, 0, this.r).applyAxisAngle(THREE.Object3D.DEFAULT_UP, bar.root.rotation.y).setY(bar.root.position.y);
  }

  private rotor(state: SzlabanState, angle: number, tick: number, time: number, dt: number, eye: number): void {
    const playing = state.phase === 'play';
    const warn = playing && (state.flipAt > 0 || state.jerkAt > 0);
    const blink = this.calm ? 1 : Math.floor(time / 75) % 2;
    this.drum.root.rotation.y = this.bend(angle);
    this.drum.halo.visible = warn && blink === 1;
    (this.drum.bulb.material as THREE.MeshBasicMaterial).color.set(warn && blink ? '#ff6a55' : '#7a2a26');
    // Strzałki na deskach pokazują kierunek, a przed zawróceniem już ten nowy.
    const way = state.flipAt ? -state.way : state.way;
    const pace = playing ? paceOf(state) * 60 : 0;
    if (!this.calm) this.flowAt += (state.flipAt ? way * 0.3 : pace || state.way * 0.06) * dt;
    this.flow.rotation.z = this.flowAt * TURN;
    this.flow.scale.y = way;
    (this.flow.material as THREE.MeshBasicMaterial).color.set(warn ? (blink ? LOOK.red : LOOK.white) : LOOK.white);
    (this.flow.material as THREE.MeshBasicMaterial).opacity = warn ? 1 : 0.55;
    const mine = eye >= 0 && !state.players[eye]!.in && canCrank(state, eye) ? armNear(state, eye) : null;
    this.bars.forEach((bar, i) => {
      const arm = state.arms[i];
      bar.root.visible = Boolean(arm) && state.phase !== 'over';
      bar.fan.visible = false;
      if (!arm) return;
      // Wysuwa się z podłogi, a przed zmianą wysokości drży i powoli rusza.
      const up = ease(1 - (arm.from - tick) / 34);
      const soon = arm.swapAt ? clamp(1 - (arm.swapAt - tick) / RULES.trick.warn) : 0;
      const [now, next] = arm.low ? [LOW, HIGH] : [HIGH, LOW];
      const aim = (now + (next - now) * soon * soon * 0.35) * up - (1 - up) * 0.7;
      const old = this.heights[i]! === -1 ? aim : this.heights[i]!;
      this.heights[i] = old + (aim - old) * soft(dt, 22);
      const shiver = arm.swapAt && !this.calm ? Math.sin(time / 14) * 0.05 * (0.4 + soon) : 0;
      bar.root.position.y = DECK + this.heights[i]! + shiver;
      bar.root.rotation.y = this.bend(angle + arm.at);
      // Przed samą zmianą pokazuje już ten drugi drąg, na zmianę z obecnym.
      const other = arm.swapAt > 0 && Math.floor((arm.swapAt - tick) / 5) % 2 === 1;
      bar.low.visible = arm.low !== other;
      bar.high.visible = !bar.low.visible;
      const lit = mine?.id === arm.id;
      if (!playing || state.tick < arm.from - 30) return;
      bar.fan.visible = true;
      this.fan(bar.fan, this.bend(angle + arm.at), (paceOf(state) * TURN), arm.swapAt ? LOOK.white : arm.low ? LOOK.red : LOOK.yellow, lit, up);
    });
  }

  /** Wachlarz przed ramieniem: dokąd dojdzie za chwilę. */
  private fan(mesh: THREE.Mesh, a: number, pace: number, color: string, lit: boolean, show: number): void {
    const [inner, outer] = [2.3, this.r + 1];
    const spread = pace * FAN;
    const tint = new THREE.Color(lit ? LOOK.gold : color);
    const [spots, paint, index]: [number[], number[], number[]] = [[], [], []];
    for (let i = 0; i <= STEPS; i++) {
      const at = a + (spread * i) / STEPS;
      for (const far of [inner, outer]) {
        spots.push(Math.sin(at) * far, DECK + 0.03, Math.cos(at) * far);
        paint.push(tint.r, tint.g, tint.b, (lit ? 0.7 : 0.5) * (1 - 0.75 * (i / STEPS)) * show);
      }
      if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    }
    const { geometry } = mesh;
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(paint, 4));
    geometry.setIndex(index);
    mesh.frustumCulled = false;
  }

  private paint(man: Man, state: SzlabanState, p: Player, id: number, tick: number, time: number, dt: number, angle: number): void {
    const { root, spin, figure, crank } = man;
    const { calm } = this;
    const a = this.bend(id / this.n);
    const { r } = this;
    man.joy = Math.max(0, man.joy - dt);
    spin.position.set(0, 1, 0);
    spin.rotation.set(0, 0, 0);
    let motion: Motion | undefined;
    let pose: Stand | undefined;
    let yaw = a + Math.PI;
    const since = tick - man.hitAt;
    const hop = tick - man.back;
    const off = man.hitAt > 0 && since >= 0;
    const working = off && since > FLY + 40;
    const flying = off && since >= RIDE && since < FLY;
    let air = false;
    crank.root.visible = off && since > FLY;
    if (off && since < RIDE) {
      // Zgięty wpół jedzie na ramieniu, które go trafiło, twarzą do niego.
      const on = ease(since / 3);
      const bar = state.arms[man.arm];
      const at = bar ? this.bend(angle + bar.at) : a;
      const ahead = 0.4 * man.way * on;
      this.polar(at, r, root.position).add(V.set(Math.cos(at) * ahead, 0, -Math.sin(at) * ahead));
      root.position.y = DECK + Math.max(0, (this.heights[man.arm] ?? LOW) - 0.45) * on;
      yaw = Math.atan2(-Math.cos(at) * man.way, Math.sin(at) * man.way);
      man.from.copy(root.position);
      pose = foldPose(on);
    } else if (flying) {
      // Dopiero teraz leci w bok, za szlabanem, i robi salto.
      const k = (since - RIDE) / (FLY - RIDE);
      this.polar(a, r + OUT, W);
      root.position.lerpVectors(man.from, W, ease(k)).setY(man.from.y * (1 - k) + 4 * 4 * k * (1 - k));
      spin.rotation.set(calm ? 0 : -ease(k) * TURN * 2, 0, calm ? 0 : man.way * Math.sin(Math.PI * k) * 0.9);
      motion = { kind: 'fall', at: 0.25 + k * 0.5 };
    } else if (off) {
      this.polar(a, r + OUT, root.position);
      if (since < FLY + 40) motion = { kind: 'rise', at: (since - FLY) / 40 };
    } else if (hop >= 0 && hop < HOP) {
      const k = hop / HOP;
      this.polar(a, r + OUT * (1 - ease(k)), root.position);
      root.position.y = DECK * k + 1.7 * 4 * k * (1 - k);
      motion = { kind: 'jump', at: k };
    } else if (hop < 0 && hop > -60) {
      this.polar(a, r + OUT, root.position);
    } else {
      this.polar(a, r, root.position).setY(DECK);
      const whole = p.landAt - p.jumpAt;
      const t = tick - p.jumpAt;
      // Ściągnięty na ziemię spada z miejsca, do którego zdążył dolecieć.
      const full = RULES.jump.air;
      const slam = whole < full;
      if (isAir(state, p) || tick < p.landAt) {
        air = true;
        const free = (t: number) => LEAP * 4 * (t / full) * (1 - t / full);
        const cut = whole - RULES.jump.slam;
        const pulled = slam ? clamp((t - cut) / 1.5) : 0;
        root.position.y += slam && t > cut ? free(cut) * (1 - (t - cut) / RULES.jump.slam) : Math.max(0, free(t));
        pose = leapPose(t, full, RULES.jump.low, pulled, calm);
      } else if (tick - p.landAt < 14 && !p.duck) {
        motion = { kind: 'land', at: (tick - p.landAt) / 14 };
        // Czapka dogania głowę dopiero po lądowaniu.
        if (!slam) pose = { body: { cap: leapPose(t, full, RULES.jump.low, 0, calm).body.cap ?? 0 } };
      }
    }
    // W dół schodzi dokładnie tak szybko jak w zasadach, a wstaje miękko.
    if (p.in && p.duck && !air && !motion) man.duck = Math.max(man.duck, clamp((tick - Math.max(p.duckAt, p.landAt)) / RULES.duck));
    else man.duck *= 1 - soft(dt, air ? 60 : 20);
    if (!air && man.duck > 0.02) pose = squatPose(man.duck);
    if (air || p.duck || motion) man.busy = tick;
    const won = !off && !motion && !air && (state.phase === 'show' || state.phase === 'over') && p.in;
    const glad = won ? joyPose(id, time / 1000 + id, calm) : null;
    const wobble = (tick - man.busy) / 60;
    if (glad) {
      yaw = glad.spin;
      pose = glad;
    } else if (!pose && !motion && p.in && state.phase === 'play' && man.busy - man.close < 40 && wobble < WOBBLE) pose = wobblePose(wobble, id % 2 ? 1 : -1, calm);

    const turning = (tick - man.turn) / SPIN;
    const ready = canCrank(state, id) && state.phase === 'play';
    const busy = working && turning >= 0 && turning < 1;
    const crankAt = busy && !calm ? crankPose(turning, HANDLE) : crankPose(0, HANDLE);
    if (working) {
      crank.wheel.rotation.z = -crankAt.angle;
      // Kto czeka na swoją kolej, opiera się o skrzynkę. Kto może kręcić, już trzyma rączkę.
      pose = busy || ready ? { body: crankAt.body, legs: crankAt.legs } : loungePose(time / 1000 + id * 2, CRANK.top, BOX - 0.24, calm);
      (crank.lamp.material as THREE.MeshBasicMaterial).color.set(ready ? LOOK.gold : '#5a4a3a');
    }
    const wild = flying && !calm ? flail(time / 1000 + id) : null;
    root.rotation.y = yaw;
    figure.pose({
      loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time: time + id * 370, dt, calm,
      ...(motion && !calm ? { motion } : {}), hands: pose?.hands, body: pose?.body, legs: wild?.legs ?? pose?.legs, act: figure.actAt(tick),
      mood: won || man.joy > 0 ? { kind: 'joy' } : off && since < FLY ? { kind: 'hurt' } : man.duck > 0.3 ? { kind: 'fear', power: 0.9 } : p.in && state.phase === 'play' ? { kind: 'anger', power: 0.5 } : undefined,
    });
    if (wild) for (const i of [0, 1] as const) figure.grip(i, figure.root.localToWorld(V.set(...wild.hands[i])));
    if (working && (busy || ready)) for (const i of [0, 1] as const) figure.grip(i, figure.root.localToWorld(V.set(...crankAt.hands[i])));
    if (glad) root.position.y += glad.hop;
  }

  private film(state: SzlabanState, time: number, dt: number, eye: number): void {
    const { camera, size, r } = this;
    const out = eye >= 0 && !state.players[eye]!.in;
    this.pull += ((out ? 1 : 0) - this.pull) * soft(dt, 2.2);
    this.quake *= Math.exp(-dt * 5);
    const shake = this.calm ? 0 : this.quake;
    const sway = eye < 0 && !this.calm ? Math.sin(time / 6000) * 0.5 : 0;
    camera.aspect = size.width / size.height;
    camera.fov = Math.min(64, Math.max(FOV, (FOV * 1.5) / camera.aspect));
    const high = 5.9 + r * 0.5 + this.pull * 1.3;
    const back = r + high - 0.4 + this.pull * 1.7;
    camera.position.set(Math.sin(sway) * back + Math.sin(time / 19) * shake * 0.16, high + Math.sin(time / 15) * shake * 0.14, Math.cos(sway) * back);
    camera.rotation.set(-THREE.MathUtils.degToRad(28.5 - this.pull * 1.5), sway, Math.sin(time / 23) * shake * 0.02, 'YXZ');
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}

/** Układa obrazek wzdłuż pierścienia, żeby strzałki szły jedna za drugą. */
function wrapRing(ring: THREE.RingGeometry): void {
  const at = ring.getAttribute('position');
  const uv = ring.getAttribute('uv');
  const half = at.count / 2;
  for (let i = 0; i < at.count; i++) uv.setXY(i, ((i % half) / (half - 1)) * 12, i < half ? 0 : 1);
}
function chevrons(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 12;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(20, 12);
  ctx.lineTo(44, 32);
  ctx.lineTo(20, 52);
  ctx.stroke();
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
