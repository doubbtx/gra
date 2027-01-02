import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import { Bits } from '../../scrap/ui/bits.ts';
import { FIELD_MOODS, fieldModel, fieldSky, lightField, waveFlag, type Field } from '../../ui/field.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Glances } from '../../ui/gaze.ts';
import { group } from '../../ui/kit.ts';
import { corners } from '../../ui/marks.ts';
import { bonkPose, cheer, peekPose, shovelPose, type Body, type Hands } from '../../ui/moves.ts';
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
  /** Ile wystawał w poprzedniej klatce, żeby wiedzieć, czy się chowa. */
  out: number;
  /** Na czyj hełm ktoś się nabrał. */
  mock: { at: number; whom: number };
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
/** Wierzch worków i miejsce na nich, gdzie leżą dłonie, licząc od środka dziury. */
const RIM = { x: 0.9, y: 0.44, z: 0.62 } as const;
/** Chowa się: obie ręce trzymają czapkę. */
const DUCK: Hands = [{ x: -0.34, y: 2.02, z: 0.1 }, { x: 0.34, y: 2.02, z: 0.1 }];
/** Odstęp dłoni na trzonku, kawałek trzonka za prawą dłonią i miejsce, z którego łopata wyjeżdża. */
const GRIP = { gap: 0.2, tail: 0.22, from: 0.85 } as const;
const MOCK = 62;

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
      figure.wear(pan);
      const squash = group(figure.root);
      const root = group(squash);
      const man: Man = { root, squash, figure, shovel: shovelModel(), decoy: decoyModel(general), pan, stars: starsModel(), home, yaw: own ? Math.PI : 0, hurt: -999, slam: { at: -999, target: -1, high: 0 }, joy: 0, out: 0, mock: { at: -999, whom: -1 } };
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
          goal.mock = { at: state.tick, whom: e.player };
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
    const { calm } = this;
    const own = id === this.me;
    man.joy = Math.max(0, man.joy - dt);
    const won = places !== null && places[id]! <= Math.max(1, Math.round(places.length / 4));
    const since = tick - man.hurt;
    const hurt = since >= 0 && since < 66 && !places && isStunned(state, p) ? bonkPose(since) : null;
    const swinging = p.target >= 0;
    const after = tick - man.slam.at;
    const stuckFor = p.openUntil - p.landAt;
    const stuck = !swinging && tick < p.openUntil && stuckFor > RULES.swing.after ? clamp(after / stuckFor) : -1;
    const whom = swinging ? p.target : (after < 17 || stuck >= 0) && !hurt ? man.slam.target : -1;
    const goal = whom >= 0 ? this.men[whom]!.home : null;
    const heft = goal ? shovelPose(clamp((tick - p.swingAt) / RULES.swing.fly), swinging ? -1 : after, stuck) : null;
    const bait = hasDecoy(state, p) && state.phase === 'play';
    // Własny hełm trzyma się za kij. Cudzych dłoni nie widać, bo zdradziłyby przynętę.
    const stick = bait && own && p.out === 0;
    const laugh = tick - man.mock.at;
    const mocking = laugh >= 0 && laugh < MOCK && !heft && !hurt && !places;
    const hiding = !places && !heft && !hurt && (p.out < man.out || p.out === 0);
    man.out = p.out;

    const greed = clamp(p.pot / 30);
    const peek = !heft && !hurt && !places && !hiding ? peekPose(p.ripe, greed, time / 1000 + id, calm) : null;
    const out = won ? 1 : places ? 0.72 : ease(p.out);
    let y = DEEP + (HIGH + (peek?.rise ?? 0) + (heft && !calm ? heft.lift : 0) - DEEP) * out;
    // Oberwał: osuwa się, ale wisi jeszcze na jednej ręce, zanim zniknie na dnie.
    if (hurt) y = HIGH + (-1.92 - HIGH) * hurt.sink + (DEEP + 1.92) * (1 - hurt.hang) * ease((since - 54) / 10);
    if (mocking) y = Math.max(y, DEEP + (HIGH - 0.42 - DEEP) * Math.min(ease(laugh / 7), ease((MOCK - laugh) / 8)));
    if (stick) y = -1.98;
    root.position.copy(home).setY(y);
    const press = hurt && !calm ? hurt.press : 0;
    squash.scale.set(1 + press * 0.16, 1 - press * 0.16, 1 + press * 0.16);
    if (won && !calm) root.position.y += Math.abs(Math.sin(time / 190 + id)) * 0.3;

    // W czasie ciosu patrzy na ofiarę, a poza tym w stronę gracza, czyli do kamery.
    const base = own ? Math.PI : 0;
    const fool = mocking ? this.men[man.mock.whom] : undefined;
    const face = goal ?? fool?.home;
    const want = face ? Math.atan2(face.x - home.x, face.z - home.z) : base;
    man.yaw += Math.atan2(Math.sin(want - man.yaw), Math.cos(want - man.yaw)) * soft(dt, 15);
    root.rotation.y = man.yaw;
    // Przy szarpaniu zapiera się całym ciałem.
    if (heft?.pull && !calm) root.position.addScaledVector(V.set(Math.sin(man.yaw), 0, Math.cos(man.yaw)), -0.2 * heft.pull);
    root.visible = y > DEEP + 0.06;

    const still: Body | undefined = heft && calm ? undefined : heft?.body ?? hurt?.body ?? (mocking ? { lean: 0.16, tilt: calm ? 0 : Math.sin(time / 90) * 0.1 } : peek ? peek.body : hiding && !calm ? { lean: 0.2, nod: 0.3, neck: -0.12 } : undefined);
    // Dłonie leżą na workach, więc gdy ciało się podnosi, one zostają.
    const rest = clamp(RIM.y - root.position.y, 0.95, 2);
    const rim: Hands = [{ x: -RIM.x, y: rest, z: RIM.z }, { x: RIM.x, y: rest, z: RIM.z }];
    const wag = calm ? 0 : Math.sin(time / 80) * 0.05;
    const hands: Hands | undefined = won ? cheer(time / 1000 + id, calm) : hurt ? [null, null] : mocking ? [{ x: -0.2 + wag, y: 1.5 + wag, z: 0.9 }, rim[1]] : hiding ? DUCK : rim;
    // Kto uderzył w hełm, nie wierzy własnej łopacie.
    if (stuck >= 0 && man.slam.high === HEAD) figure.look = { x: goal!.x, y: 0.6, z: goal!.z };
    figure.pose({
      loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time: time + id * 370, dt, calm,
      hands, body: still, cross: hurt?.cross ?? 0,
      mood: hurt ? { kind: since < 26 ? 'hurt' : 'tired' } : won || mocking || man.joy > 0 || p.pot >= 20 ? { kind: 'joy' } : heft ? { kind: 'anger', power: 0.9 } : greed > 0.3 ? { kind: 'fear', power: greed } : undefined,
    });
    if (hurt && hurt.hang > 0.3) figure.grip(0, this.onRim(man, -1));
    man.pan.visible = p.helmet;
    man.stars.visible = isStunned(state, p) && since > 20;
    if (man.stars.visible) man.stars.rotation.y = calm ? 0 : time / 260;

    man.decoy.visible = bait;
    if (bait) {
      const k = Math.min(ease((tick - p.decoyAt) / 8), ease((p.decoyAt + RULES.decoy.lasts - tick) / 8));
      man.decoy.position.copy(home).setY(-2.6 + 1.72 * k + (calm ? 0 : Math.sin(time / 210 + id) * 0.05));
      man.decoy.rotation.set(0, base + (calm ? 0 : Math.sin(time / 340 + id) * 0.25), calm ? 0 : Math.sin(time / 270 + id) * 0.06);
      if (stick) for (const i of [0, 1] as const) figure.grip(i, man.decoy.localToWorld(W.set(0, 1.0 + i * 0.24, 0)));
    }
    man.shovel.root.visible = Boolean(goal && heft && root.visible);
    if (goal && heft) this.shovel(man, heft, clamp((tick - p.swingAt) / RULES.swing.fly), swinging, goal, after, stuck);
  }

  /** Miejsce na workach po prawej (-1) albo po lewej stronie generała. */
  private onRim(man: Man, s: number): THREE.Vector3 {
    return W.set(s * RIM.x, 0, RIM.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, man.yaw).add(man.home).setY(RIM.y);
  }

  /** Łopata wysuwa się nad dziurę, zawisa, a potem spada. Dzięki temu widać, na kogo i kiedy. Trzonek zawsze wychodzi z dłoni. */
  private shovel(man: Man, heft: ReturnType<typeof shovelPose>, t: number, swinging: boolean, goal: THREE.Vector3, after: number, stuck: number): void {
    const { root, pole, blade } = man.shovel;
    const { home, figure } = man;
    const above = 3.5;
    const far = Math.hypot(goal.x - home.x, goal.z - home.z);
    const start = GRIP.from / far;
    let k: number;
    let y: number;
    let tilt: number;
    if (swinging) {
      // Wyjeżdża z własnej dziury, a od 0,42 drogi wisi dokładnie nad cudzą.
      const go = ease(t / 0.42);
      k = start + (1 - start) * go;
      y = 0.8 + (above - 0.8) * go + 0.55 * ease((t - 0.42) / 0.3);
      const fall = clamp((t - 0.76) / 0.24) ** 2;
      y += (HEAD - 0.3 - y) * fall;
      tilt = -0.75 + 0.75 * fall;
    } else if (stuck >= 0) {
      // Spada z celu na worki przed cudzą dziurą i tam grzęźnie.
      const edge = 1 - 1.2 / far;
      const down = ease((after - 5) / 6);
      const loose = ease((stuck - 0.72) / 0.28);
      const jerk = this.calm ? 0 : heft.pull * 0.24;
      k = 1 + (edge - 1) * down;
      k += (start - k) * loose - (jerk / far) * (1 - loose);
      y = man.slam.high + (0.42 - man.slam.high) * down + jerk + Math.sin(loose * Math.PI) * 1.1 - loose * 0.5;
      tilt = 0.45 * down * (1 - loose);
    } else {
      const back = ease((after - 5) / 11);
      k = 1 + (start - 1) * back;
      y = man.slam.high + Math.sin(back * Math.PI) * 1.2 - back * (man.slam.high + 0.2);
      tilt = 0;
    }
    const tip = V.set(home.x + (goal.x - home.x) * k, y, home.z + (goal.z - home.z) * k);
    // Prawa dłoń trzyma koniec trzonka, a lewa tam, gdzie trzonek akurat biegnie.
    const [hx, hy, hz] = heft.hand;
    const right = figure.grip(0, W.set(hx, hy, hz).applyAxisAngle(THREE.Object3D.DEFAULT_UP, man.yaw).add(man.root.position));
    const along = tip.clone().sub(right);
    const long = along.length();
    along.divideScalar(long || 1);
    figure.grip(1, W.copy(right).addScaledVector(along, GRIP.gap));
    root.position.copy(right).addScaledVector(along, -GRIP.tail);
    root.lookAt(tip);
    const reach = Math.max(0.2, long + GRIP.tail - 0.7);
    pole.scale.z = reach;
    blade.position.z = reach;
    // Płat ma leżeć płasko nad głową, bez względu na to, jak pochylony jest trzonek.
    blade.rotation.x = Math.asin(clamp(along.y, -1, 1)) + tilt;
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
