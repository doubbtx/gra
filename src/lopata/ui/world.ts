import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import { Bits } from '../../scrap/ui/bits.ts';
import { FIELD_MOODS, fieldModel, fieldSky, lightField, waveFlag, type Field } from '../../ui/field.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Glances } from '../../ui/gaze.ts';
import { group } from '../../ui/kit.ts';
import { corners } from '../../ui/marks.ts';
import { cheer, type Hands } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { LOOK } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { canSwing, hasDecoy, isStunned, placesOf } from '../sim/lopata.ts';
import type { GameEvent, LopataState } from '../sim/types.ts';
import { decoyModel, holeModel, potModel, shovelModel, starsModel, wireModel } from './models.ts';

export type Spot = { x: number; y: number; on: boolean };
type Man = {
  root: THREE.Group;
  squash: THREE.Group;
  figure: Figure;
  shovel: ReturnType<typeof shovelModel>;
  decoy: THREE.Group;
  pan: THREE.Group;
  stars: THREE.Group;
  home: THREE.Vector3;
  yaw: number;
  /** Kiedy dostał w łeb. */
  hurt: number;
  /** Ostatni cios: kiedy spadł, gdzie i czy w coś trafił. */
  slam: { at: number; target: number; high: number };
  joy: number;
};

const V = new THREE.Vector3();
const W = new THREE.Vector3();
const FOV = 38;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const soft = (dt: number, speed: number) => 1 - Math.exp(-dt * speed);
const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };
/** Jak głęboko stoi schowany i jak wysoko ten, kto wygląda. */
const DEEP = -3.1;
const HIGH = -0.92;
const HEAD = 1.62;
const GRIP: Hands = [{ x: -0.42, y: 1.32, z: 0.56, pitch: 0 }, { x: 0.3, y: 1.24, z: 0.6, pitch: 0 }];
const LEAN: Hands = [{ x: -0.72, y: 1.2, z: 0.42, pitch: -0.1 }, { x: 0.72, y: 1.2, z: 0.42, pitch: -0.1 }];

/** Ile osób stoi w kolejnych rzędach, licząc od najbliższego. */
export function rowsOf(others: number): number[] {
  if (others <= 4) return [others];
  if (others <= 9) return [Math.ceil(others / 2), Math.floor(others / 2)];
  const first = Math.ceil(others / 3);
  const second = Math.ceil((others - first) / 2);
  return [first, second, others - first - second];
}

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
  private readonly glances = new Glances();
  private readonly mark = corners(LOOK.gold);
  /** Czerwona obręcz wokół dziury, nad którą wisi łopata. */
  private readonly threat = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.78, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: LOOK.red, transparent: true, depthWrite: false }));
  private field: Field | null = null;
  private stage: THREE.Group | null = null;
  private men: Man[] = [];
  private me = 0;
  private far = 0;
  private wide = 0;
  private quake = 0;
  private size = { width: 1, height: 1 };
  /** Którą dziurę wskazuje mysz. */
  aim = -1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.quality = new Quality(this.renderer, [this.sun]);
    this.threat.renderOrder = 3;
    this.scene.add(this.sun, this.sun.target, this.sky, this.bits.mesh, this.mark, this.threat);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  reset(cast: readonly number[], state: LopataState, human: number): void {
    this.art.refresh();
    for (const man of this.men) this.scene.remove(man.root, man.shovel.root, man.decoy, man.stars);
    if (this.stage) this.scene.remove(this.stage);
    this.me = Math.max(0, human);
    const n = cast.length;
    const rows = rowsOf(n - 1);
    // Równe rzędy stoją na mijankę, żeby nazwiska z przodu nie zasłaniały twarzy z tyłu.
    const equal = rows.length > 1 && rows[0] === rows[1];
    const seats = rows.flatMap((count, row) => Array.from({ length: count }, (_, i) => ({ x: (i - (count - 1) / 2) * 3.15 + (equal ? (row % 2 ? 0.8 : -0.8) : 0), z: -1.1 - row * 3.25 })));
    this.far = 1.1 + (rows.length - 1) * 3.25;
    this.wide = Math.max(...rows) * 3.15;
    const stage = (this.stage = new THREE.Group());
    this.men = cast.map((general, id) => {
      const figure = new Figure(this.art, general, false);
      const own = id === this.me;
      const seat = own ? { x: 0, z: 2.9 } : seats[(id - this.me + n) % n - 1]!;
      const home = new THREE.Vector3(seat.x, 0, seat.z);
      const pan = potModel();
      pan.position.y = 2.28;
      const squash = group(figure.root, pan);
      const root = group(squash);
      const man: Man = { root, squash, figure, shovel: shovelModel(), decoy: decoyModel(general), pan, stars: starsModel(), home, yaw: own ? Math.PI : 0, hurt: -999, slam: { at: -999, target: -1, high: 0 }, joy: 0 };
      man.stars.position.copy(home).setY(1.15);
      const hole = holeModel(id + 1);
      hole.position.copy(home);
      if (own) hole.rotation.y = Math.PI;
      stage.add(hole);
      this.scene.add(root, man.shovel.root, man.decoy, man.stars);
      return man;
    });
    const back = wireModel(Math.max(13, this.wide + 5), n);
    back.position.z = -this.far - 2.5;
    stage.add(back);
    const moods = Object.values(FIELD_MOODS);
    const mood = moods[Math.abs(state.rng) % moods.length]!;
    const reach = Math.max(7, this.wide / 2 + 2.2);
    this.field = fieldModel(reach, mood, n, [-1, reach + 0.4]);
    this.field.root.position.z = -this.far / 2 + 0.6;
    stage.add(this.field.root);
    lightField(this.sun, this.sky, mood, reach + 5);
    this.scene.background = fieldSky(mood);
    this.scene.fog = new THREE.Fog(mood.haze, 40, 240);
    this.scene.add(stage);
    this.bits.clear();
    this.glances.reset();
    this.quake = 0;
    this.aim = -1;
    this.film(0, 0);
  }

  onEvents(events: readonly GameEvent[], state: LopataState, human: number): void {
    const { bits } = this;
    for (const e of events) {
      if (e.type === 'bank') {
        const man = this.men[e.player]!;
        man.joy = 0.5;
        bits.burst(V.copy(man.home).setY(0.5), Math.min(22, 4 + e.points), e.player === human ? 4 : 2.6, LOOK.coins, { from: 0.09, to: 0.03, life: 0.55, up: 1.5 });
      }
      if (e.type === 'bonk' || e.type === 'miss' || e.type === 'scoop' || e.type === 'fooled' || e.type === 'helmet') {
        const man = this.men[e.player]!;
        const goal = this.men[e.target]!;
        const near = e.player === human || e.target === human;
        man.slam = { at: state.tick, target: e.target, high: e.type === 'miss' || e.type === 'scoop' ? 0.25 : e.type === 'bonk' ? HEAD - 0.5 : HEAD };
        V.copy(goal.home).setY(man.slam.high);
        if (e.type === 'scoop') bits.burst(V, Math.min(26, 8 + e.points), 6, LOOK.coins, { from: 0.11, to: 0.04, life: 0.8, up: 1.7 });
        if (e.type === 'miss' || e.type === 'scoop') bits.burst(V, 16, 5, LOOK.dirt, { from: 0.17, to: 0.08, life: 0.7, up: 1.3 });
        else bits.burst(V, e.type === 'bonk' ? 24 : 12, 6, LOOK.stars, { from: 0.14, to: 0.03, life: 0.5, up: 0.9 });
        if (e.type === 'bonk') {
          goal.hurt = state.tick;
          man.joy = 1;
          this.glances.notice(e.target, 0.8);
        }
        if (e.type === 'fooled') {
          bits.burst(V, 14, 5, [LOOK.cloth, LOOK.wood], { from: 0.13, to: 0.07, life: 0.9, up: 1.5 });
          goal.joy = 1.2;
        }
        this.quake = Math.max(this.quake, near ? (e.type === 'bonk' ? (e.target === human ? 1.1 : 0.5) : 0.35) : e.type === 'bonk' ? 0.1 : 0);
      }
    }
  }

  private project(v: THREE.Vector3): Spot {
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height, on: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.1 };
  }
  /** Nad głową tego, kto wygląda. Nazwisko stoi w miejscu, także gdy dziura jest pusta. */
  crown(id: number): Spot {
    return this.project(W.copy(this.men[id]!.home).setY(1.95));
  }
  /** Dziura najbliżej myszy, bez własnej. */
  pick(x: number, y: number): number {
    let [best, near] = [-1, Infinity];
    this.men.forEach((man, id) => {
      if (id === this.me) return;
      const at = this.project(W.copy(man.home).setY(0.8));
      const far = Math.hypot(at.x - x, at.y - y);
      if (far < near) [near, best] = [far, id];
    });
    return best;
  }

  render({ state, alpha, time, dt, eye }: Look<LopataState>): void {
    if (!this.field) return;
    const moving = state.phase === 'play' || state.phase === 'end';
    const tick = state.tick + (moving ? alpha : 0);
    const places = state.phase === 'end' || state.phase === 'over' ? placesOf(state) : null;
    this.glances.update(this.men.map((man) => man.figure), dt, { range: 30 });
    this.men.forEach((man, id) => this.paint(man, state, id, tick, time, dt, places));
    const me = state.players[eye];
    this.mark.visible = Boolean(me && this.aim >= 0 && canSwing(state, me));
    if (this.mark.visible) {
      this.mark.position.copy(this.men[this.aim]!.home).setY(0.1);
      this.mark.scale.setScalar(1.75 + (this.calm ? 0 : Math.sin(time / 160) * 0.06));
    }
    // Widz nie ma swojej dziury, a −1 w `target` znaczy też „w nikogo nie bije”.
    const over = me && state.players.find((p) => p.target === eye);
    this.threat.visible = Boolean(over);
    if (over) {
      this.threat.position.copy(this.men[eye]!.home).setY(0.09);
      const k = clamp((tick - over.swingAt) / RULES.swing.fly);
      this.threat.scale.setScalar(1.5 - 0.5 * k);
      (this.threat.material as THREE.MeshBasicMaterial).opacity = 0.4 + 0.6 * k;
    }
    if (!this.calm) waveFlag(this.field.flag, time);
    this.film(time, dt);
    this.bits.draw(dt, this.camera.position);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private paint(man: Man, state: LopataState, id: number, tick: number, time: number, dt: number, places: number[] | null): void {
    const p = state.players[id]!;
    const { root, squash, figure, home } = man;
    const own = id === this.me;
    man.joy = Math.max(0, man.joy - dt);
    const since = tick - man.hurt;
    const flat = since >= 0 && since < 26;
    // Dostał w łeb: najpierw robi się płaski, a dopiero potem spada na dno.
    const won = places !== null && places[id]! <= Math.max(1, Math.round(places.length / 4));
    let out = won ? 1 : places ? 0.72 : ease(p.out);
    if (flat) out = 1 - ease((since - 12) / 14) * 0.95;
    root.position.copy(home).setY(DEEP + (HIGH - DEEP) * out);
    const press = flat ? clamp(since / 3) * (1 - 0.35 * clamp((since - 6) / 8)) : 0;
    squash.scale.set(1 + press * 0.45, 1 - press * 0.5, 1 + press * 0.45);
    if (won && !this.calm) root.position.y += Math.abs(Math.sin(time / 190 + id)) * 0.3;

    // W czasie ciosu patrzy na ofiarę, a poza tym w stronę gracza, czyli do kamery.
    const base = own ? Math.PI : 0;
    const swinging = p.target >= 0;
    const after = tick - man.slam.at;
    const whom = swinging ? p.target : after < 22 ? man.slam.target : -1;
    const goal = whom >= 0 ? this.men[whom]!.home : null;
    const want = goal ? Math.atan2(goal.x - home.x, goal.z - home.z) : base;
    man.yaw += Math.atan2(Math.sin(want - man.yaw), Math.cos(want - man.yaw)) * soft(dt, 15);
    root.rotation.y = man.yaw;
    root.visible = out > 0.03;
    const stuck = !swinging && tick < p.openUntil && p.openUntil - p.landAt > RULES.swing.after;
    const hands = won ? cheer(time / 1000 + id, this.calm) : goal ? GRIP : LEAN;
    figure.pose({
      loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: flat || stuck, stack: [], time: time + id * 370, dt, calm: this.calm,
      hands, act: figure.actAt(tick), mood: won || man.joy > 0 ? { kind: 'joy' } : flat || swinging || stuck ? { kind: 'anger', power: 0.9 } : undefined,
    });
    man.pan.visible = p.helmet;
    man.stars.visible = isStunned(state, p) && since > 20;
    if (man.stars.visible) man.stars.rotation.y = this.calm ? 0 : time / 260;

    const bait = hasDecoy(state, p) && state.phase === 'play';
    man.decoy.visible = bait;
    if (bait) {
      const k = Math.min(ease((tick - p.decoyAt) / 8), ease((p.decoyAt + RULES.decoy.lasts - tick) / 8));
      man.decoy.position.copy(home).setY(-2.6 + 1.72 * k + (this.calm ? 0 : Math.sin(time / 210 + id) * 0.05));
      man.decoy.rotation.set(0, base + (this.calm ? 0 : Math.sin(time / 340 + id) * 0.25), this.calm ? 0 : Math.sin(time / 270 + id) * 0.06);
    }
    this.shovel(man, p.swingAt, swinging, goal, tick, after);
  }

  /** Łopata wysuwa się nad dziurę, zawisa, a potem spada. Dzięki temu widać, na kogo i kiedy. */
  private shovel(man: Man, swingAt: number, swinging: boolean, goal: THREE.Vector3 | null, tick: number, after: number): void {
    const { root, pole, blade } = man.shovel;
    root.visible = goal !== null;
    if (!goal) return;
    const from = W.copy(man.home).setY(0.55);
    const t = clamp((tick - swingAt) / RULES.swing.fly);
    const above = 3.5;
    let k = 1;
    let y = above;
    let tilt = -0.5;
    if (swinging) {
      k = ease(t / 0.42);
      y = 0.8 + (above - 0.8) * k + 0.55 * ease((t - 0.42) / 0.3);
      const fall = clamp((t - 0.76) / 0.24) ** 2;
      y += (HEAD - 0.3 - y) * fall;
      tilt = -0.75 + 0.75 * fall;
    } else {
      const back = ease((after - 9) / 13);
      k = 1 - back;
      y = man.slam.high + Math.sin(back * Math.PI) * 1.2;
      tilt = 0;
    }
    const tip = V.set(from.x + (goal.x - from.x) * k, y, from.z + (goal.z - from.z) * k);
    const long = from.distanceTo(tip);
    root.visible = long > 0.6;
    root.position.copy(from);
    root.lookAt(tip);
    const reach = Math.max(0.2, long - 0.7);
    pole.scale.z = reach;
    blade.position.z = reach;
    // Płat ma leżeć płasko nad głową, bez względu na to, jak pochylony jest trzonek.
    const pitch = Math.asin(clamp((tip.y - from.y) / Math.max(0.01, long), -1, 1));
    blade.rotation.x = pitch + tilt;
  }

  private film(time: number, dt: number): void {
    const { camera, size } = this;
    this.quake *= Math.exp(-dt * 5.5);
    const shake = this.calm ? 0 : this.quake;
    camera.aspect = size.width / size.height;
    camera.fov = Math.min(62, Math.max(FOV, (FOV * 1.7) / camera.aspect));
    const extra = Math.max(0, this.far - 1.1);
    const side = Math.max(0, this.wide - 12);
    camera.position.set(Math.sin(time / 19) * shake * 0.15, 7.1 + extra * 0.44 + side * 0.25 + Math.sin(time / 15) * shake * 0.13, 9.6 + extra * 0.2 + side * 0.5);
    camera.rotation.set(-THREE.MathUtils.degToRad(33), 0, Math.sin(time / 23) * shake * 0.018, 'YXZ');
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}
