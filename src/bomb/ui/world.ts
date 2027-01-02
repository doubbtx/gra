import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { HEAD_TOP } from '../../ui/model.ts';
import { Glances } from '../../ui/gaze.ts';
import type { Mood } from '../../ui/face.ts';
import { cheer, type Hands } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { BOX, LOOK } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { bombAt, secondsOf, solvedOf } from '../sim/bomb.ts';
import { answerTo } from '../sim/make.ts';
import type { BombState, GameEvent } from '../sim/types.ts';
import { BombModel, type Grip, pliersModel, type Touch } from './case.ts';
import { benchModel, bunkerModel, deskModel, flashModel, smallBomb, smokeModel, sparksModel, turntableModel } from './models.ts';

export type Spot = { x: number; y: number };
type Man = { root: THREE.Group; figure: Figure; bomb: ReturnType<typeof smallBomb>; puff: Puff; x: number; lean: number; joy: number; jolt: number; bang: number };
type Puff = { flash: THREE.Group; smoke: THREE.Group };

/** Odległość bomby od kamery i pasa rywali, w metrach. */
const NEAR = 5.6;
const FAR = 9.6;
const FLOOR = -BOX.h / 2 - 0.11;
const BAR = 60;
/** Wysokość czapki nad głową i blatu ławy, w metrach generała. */
const HAT = 0.34;
const BENCH = 0.8;
/** Miejsce na interfejs, w pikselach: kartka z psikusami po lewej, a instrukcja po prawej. Te same liczby ma `style.css`. */
export const frame = (width: number, height: number) => {
  const small = width < 1100 || height < 640;
  const big = width >= 1600 && height >= 860;
  const left = small ? 196 : big ? 322 : 262;
  const right = small ? 330 : big ? 530 : 424;
  const crowd = height * 0.245 + (small ? 14 : 0);
  return { left, right, crowd };
};
const soft = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
const V = new THREE.Vector3();
const FORWARD = new THREE.Vector3();

export class World {
  readonly art = new Art();
  calm = false;
  readonly grip: Grip = { turn: 0, pull: 0, page: 0, dial: 0, crank: 0, levers: 0, held: false, over: null, bomb: 0 };
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 0.5, 40);
  private readonly sun = new THREE.DirectionalLight('#ffe6c0', 2.7);
  private readonly sky = new THREE.HemisphereLight('#dfe4ea', '#6b5a48', 1.5);
  private readonly bomb = new BombModel();
  private readonly pliers = pliersModel();
  private readonly backdrop = bunkerModel();
  private readonly bench = benchModel();
  private readonly sparks = sparksModel();
  private readonly puff: Puff = { flash: flashModel(), smoke: smokeModel() };
  private men: (Man | null)[] = [];
  private human = 0;
  private size = { width: 1, height: 1 };
  private loaded = -1;
  private snip = 0;
  private quake = 0;
  private bang = 9;
  private slide = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(LOOK.dark);
    const { sun } = this;
    sun.position.set(-2.6, 5, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 5, bottom: -4, near: 1, far: 20 });
    this.quality = new Quality(this.renderer, [sun]);
    const desk = deskModel();
    const table = turntableModel();
    desk.position.y = table.position.y = FLOOR;
    this.scene.add(sun, sun.target, this.sky, desk, table, this.bomb.root, this.pliers.root, this.backdrop, this.bench, this.sparks, this.puff.flash, this.puff.smoke);
    this.puff.flash.visible = this.puff.smoke.visible = this.pliers.root.visible = false;
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
    this.aim();
    this.seat();
  }

  /** Kamera stoi tak, żeby bomba wypełniała miejsce między kartką z psikusami a instrukcją. */
  private aim(): void {
    const { width, height } = this.size;
    const { left, right, crowd } = frame(width, height);
    const room = { w: width - left - right, h: height - BAR - crowd };
    const f = Math.min(room.h / 2.5, room.w / 2.55) * NEAR * 0.94;
    const { camera } = this;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(height / 2 / f));
    camera.aspect = width / height;
    camera.setViewOffset(width, height, width / 2 - (left + room.w / 2), height / 2 - (BAR + crowd + room.h * 0.535), width, height);
    camera.position.set(0, 1.35, NEAR + 0.55);
    camera.lookAt(0, 0.08, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** Punkt świata, który widać w tym miejscu ekranu, w tej odległości od kamery. */
  private under(x: number, y: number, far: number): THREE.Vector3 {
    const { width, height } = this.size;
    const at = new THREE.Vector3((x / width) * 2 - 1, 1 - (y / height) * 2, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    return at.multiplyScalar(far / at.dot(this.camera.getWorldDirection(FORWARD))).add(this.camera.position);
  }

  /** Rywale siedzą w pasie pod górną belką, od brzegu do brzegu ekranu, jaki by on nie był. */
  private seat(): void {
    const { width, height } = this.size;
    const { crowd } = frame(width, height);
    const top = this.under(width / 2, BAR + crowd * 0.07, FAR);
    const low = this.under(width / 2, BAR + crowd, FAR);
    // Metr na tej głębokości w pikselach.
    const scale = crowd / (top.y - low.y);
    // Od czubka czapki do blatu ma się zmieścić cały pas nad tabliczkami.
    const size = Math.max(0.5, (crowd * 0.72) / scale / (HEAD_TOP + HAT - BENCH));
    const y = top.y - (HEAD_TOP + HAT) * size;
    const others = this.men.filter(Boolean).length;
    let k = 0;
    for (const man of this.men) {
      if (!man) continue;
      const part = others === 1 ? 0.5 : (k++ + 0.5) / others;
      const at = this.under(width * (0.012 + part * 0.976), BAR + crowd * 0.5, FAR);
      man.x = at.x;
      man.root.position.set(at.x, y, at.z);
      man.root.scale.setScalar(size);
      man.bomb.root.position.set(at.x, y + (BENCH + 0.06) * size, at.z + 0.72 * size);
      man.bomb.root.scale.setScalar(size * 0.95);
    }
    this.bench.position.set(top.x, y + BENCH * size, top.z + 0.78 * size);
    this.bench.scale.setScalar(size);
    this.backdrop.position.set(top.x, y + 0.4, top.z - 1.7);
  }

  reset(cast: readonly number[], state: BombState, human: number): void {
    this.art.refresh();
    this.human = human;
    for (const man of this.men) if (man) this.scene.remove(man.root, man.bomb.root, man.puff.flash, man.puff.smoke);
    this.men = cast.map((general, id) => {
      if (id === human) return null;
      const figure = new Figure(this.art, general, false);
      const root = new THREE.Group();
      root.add(figure.root);
      const bomb = smallBomb();
      const puff = { flash: flashModel(), smoke: smokeModel() };
      puff.flash.visible = puff.smoke.visible = false;
      this.scene.add(root, bomb.root, puff.flash, puff.smoke);
      return { root, figure, bomb, puff, x: 0, lean: 0, joy: 0, jolt: 0, bang: 9 };
    });
    this.seat();
    this.loaded = -1;
    this.quake = this.snip = this.slide = 0;
    this.bang = 9;
    Object.assign(this.grip, { turn: 0, pull: 0, page: 0, held: false, over: null });
    this.fresh(state.players[human]!.bomb);
  }

  /** Nowa bomba na biurku: wszystkie wajchy w dole, pokrętło na zerze. */
  private fresh(bomb: number): void {
    Object.assign(this.grip, { dial: 0, crank: 0, levers: 0, bomb });
  }

  onEvents(events: readonly GameEvent[], _state: BombState, human: number): void {
    for (const e of events) {
      if (e.type === 'prank') {
        if (this.men[e.on]) this.men[e.on]!.jolt = 1;
        if (this.men[e.player]) this.men[e.player]!.joy = 0.6;
        if (e.on === human) this.quake = 0.5;
      }
      if (!('player' in e) || e.type === 'prank') continue;
      const man = this.men[e.player];
      if (e.type === 'boom') {
        if (man) man.bang = 0;
        else [this.bang, this.quake] = [0, 1.6];
      }
      if (e.type === 'defused' && man) man.joy = 1;
      if (man) continue;
      if (e.type === 'cut') this.snip = 1;
      if (e.type === 'next') this.slide = 1;
      if (e.type !== 'wrong') continue;
      this.quake = 0.7;
      // Zła próba z korbą zaczyna się od nowa.
      this.grip.crank = 0;
    }
  }

  private project(v: THREE.Vector3): Spot {
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height };
  }
  private ndc(x: number, y: number): THREE.Vector2 {
    return new THREE.Vector2((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2);
  }

  /** Środek pokrętła albo korby na ekranie, bo kręci się wokół niego. */
  hub(what: 'dial' | 'crank'): Spot {
    return this.project(this.bomb.centre(what));
  }
  touch(x: number, y: number): Touch | null {
    return this.bomb.root.visible ? this.bomb.pick(this.ndc(x, y), this.camera, this.grip.turn) : null;
  }

  /** Miejsce na tabliczkę: na desce ławy przed generałem. */
  plate(player: number): Spot {
    const man = this.men[player];
    if (!man) return { x: 0, y: 0 };
    return this.project(V.copy(this.bench.position).setX(man.x).add(new THREE.Vector3(0, -0.12 * this.bench.scale.y, 0.45 * this.bench.scale.z)));
  }
  whoAt(x: number, y: number): number {
    const { width, height } = this.size;
    if (y < BAR || y > BAR + frame(width, height).crowd + 34) return -1;
    let best = -1;
    let near = width * 0.075;
    this.men.forEach((man, id) => {
      if (!man) return;
      const far = Math.abs(this.plate(id).x - x);
      if (far < near) [near, best] = [far, id];
    });
    return best;
  }

  render({ state, alpha, time, dt, eye }: Look<BombState>): void {
    const now = state.tick + (state.phase === 'over' ? 0 : alpha);
    this.people(state, time, dt);
    this.own(state, now, time, dt, eye);
    this.quake *= Math.exp(-dt * 5);
    const shake = this.calm ? 0 : this.quake * 0.05;
    this.camera.position.set(Math.sin(time / 19) * shake, 1.35 + Math.sin(time / 15) * shake, NEAR + 0.55);
    this.camera.updateMatrixWorld();
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private readonly glances = new Glances();
  private people(state: BombState, time: number, dt: number): void {
    // Przeważnie patrzą na własną bombę, a czasem zerkają, jak idzie sąsiadowi.
    this.glances.update(this.men.map((man) => man?.figure), dt, {
      range: 6, also: this.men.map((man) => man?.bomb.root.position ?? V), focus: (id) => (state.players[id]!.wait || (time / 1000 + id * 1.37) % 5 < 1.3 ? -1 : this.men.length + id),
    });
    this.men.forEach((man, id) => {
      if (!man) return;
      const p = state.players[id]!;
      const working = !p.wait && state.phase === 'play';
      man.joy = Math.max(0, man.joy - dt * 0.9);
      man.jolt = Math.max(0, man.jolt - dt * 2.2);
      man.bang += dt;
      man.lean += ((working ? 0.24 : 0) - man.lean) * soft(dt, 6);
      const late = working && p.fuse < 600 ? 1 : 0;
      const cough = p.sooty && man.bang > 0.5 ? Math.max(0, Math.sin(time / 90)) * 0.16 : 0;
      const joy = Math.abs(Math.sin(man.joy * Math.PI * 3)) * Math.min(1, man.joy * 2);
      const size = man.root.scale.x;
      const nerves = this.calm ? 0 : late * Math.sin(time / 26 + id) * 0.025;
      man.figure.root.position.set(nerves, joy * 0.16 + Math.sin(man.jolt * Math.PI) * 0.22 + (man.bang < 0.5 ? Math.sin((man.bang / 0.5) * Math.PI) * 0.4 : 0), 0);
      man.root.rotation.set(man.lean + cough, -man.x * 0.045, Math.sin(time / 760 + id * 1.9) * 0.02 + man.jolt * Math.sin(time / 40) * 0.08, 'YXZ');
      const mood: Mood | null = man.jolt > 0.1 || man.bang < 0.6 ? 'hurt' : man.joy > 0.05 ? 'joy' : late ? 'fear' : p.sooty ? 'tired' : null;
      // Obie dłonie dłubią w bombie, każda w swoim tempie.
      const fiddle = this.calm ? 0 : 0.05;
      const hands: Hands | undefined = joy > 0.1 ? cheer(time / 1000 + id, this.calm) : working ? [{ x: -0.24 + Math.sin(time / 190 + id) * fiddle, y: 1.06 + Math.sin(time / (150 + id * 11) + id) * fiddle, z: 0.78 }, { x: 0.26, y: 1.02 + Math.sin(time / 230 + id * 2) * fiddle, z: 0.78 }] : undefined;
      man.figure.pose({ hands, mood: mood ? { kind: mood } : undefined, loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: man.jolt > 0.4 || (p.sooty && man.bang < 2), bare: false, stack: [], time: time + id * 370, dt });
      man.bomb.root.visible = !p.wait || (p.solved > 0 && !p.sooty);
      const done = solvedOf(p);
      const parts = bombAt(state, id).sides.filter(Boolean).length;
      man.bomb.lamps.forEach((lamp, i) => {
        lamp.visible = i < parts;
        lamp.material.color.set(i < done ? LOOK.green : LOOK.off);
      });
      this.blow(man.puff, man.bang, V.copy(man.bomb.root.position).add(new THREE.Vector3(0, 0.35 * size, 0.25)), 0.85 * size);
    });
  }

  private blow({ flash, smoke }: Puff, t: number, at: THREE.Vector3, size: number): void {
    flash.visible = t < 0.13;
    smoke.visible = t < 2.2;
    if (!smoke.visible) return;
    flash.position.copy(at);
    flash.scale.setScalar(size * (0.7 + t * 6));
    smoke.position.set(at.x, at.y + t * 0.35 * size, at.z + 0.1);
    smoke.rotation.y = t * 0.6;
    smoke.scale.setScalar(size * (0.7 + Math.sqrt(t) * 1.1) * Math.sqrt(Math.max(0, 1 - t / 2.2)));
  }

  private own(state: BombState, now: number, time: number, dt: number, eye: number): void {
    const p = state.players[this.human]!;
    const { grip, bomb } = this;
    // W menu bomba sama się obraca, bo gra za nas bot.
    if (eye < 0 && p.side !== ((grip.turn % 4) + 4) % 4) grip.turn = p.side;
    if (this.loaded !== p.bomb) {
      this.loaded = p.bomb;
      const front = grip.turn;
      bomb.load(bombAt(state, this.human), p.solved, front);
      this.fresh(p.bomb);
    }
    const sick = p.wait > 0 && !p.sooty && !p.solved;
    bomb.root.visible = !p.sooty && !sick;
    const since = p.wait ? now - (p.wait - RULES.next) : 0;
    this.slide = Math.max(0, this.slide - dt * 1.9);
    // Rozbrojona odjeżdża w bok, a następna spada z góry.
    const off = p.wait && p.solved ? Math.max(0, since - RULES.next * 0.62) / (RULES.next * 0.38) : 0;
    const fall = this.slide > 0 ? Math.max(0, this.slide - 0.42) / 0.58 : 0;
    const bounce = this.slide > 0 && this.slide < 0.42 ? Math.sin((this.slide / 0.42) * Math.PI) * 0.09 : 0;
    bomb.root.position.set(-off * off * 6, fall * fall * 4.2 + bounce, 0);
    const front = ((grip.turn % 4) + 4) % 4;
    const part = bombAt(state, this.human).sides.find((one) => one?.kind === 'signs');
    const answer = part ? (answerTo(state.seed, bombAt(state, this.human).box, part) as number[]) : [];
    bomb.update({ cut: p.cut, pressed: p.pressed, answer, time, dt, grip }, p.solved, secondsOf(p.fuse), grip.turn);

    this.snip = Math.max(0, this.snip - dt * 5);
    const { over } = grip;
    const at = over?.what === 'wire' || this.snip > 0 ? bomb.wire(over?.what === 'wire' ? over.i : 0, front) : null;
    this.pliers.root.visible = !!at && over?.what === 'wire' && bomb.root.visible;
    if (at) {
      const mouse = this.under(this.pointer.x, this.pointer.y, V.copy(at).sub(this.camera.position).dot(this.camera.getWorldDirection(FORWARD)));
      this.pliers.root.position.set(Math.max(-0.5, Math.min(0.5, mouse.x)), at.y - 0.17, at.z + 0.07);
      this.pliers.root.rotation.z = -0.12;
      this.pliers.open(this.snip > 0 ? 0 : 1);
    }

    this.bang += dt;
    this.blow(this.puff, this.bang, V.set(0, 0, 1.1), 1.55);
    // Dopóki bomba iskrzy, nic przy niej nie działa.
    const flick = Math.floor(time / 70);
    this.sparks.visible = bomb.root.visible && !p.wait && now < p.lock && flick % 3 !== 0;
    this.sparks.position.set(0, BOX.window.y, BOX.w / 2 + 0.12);
    this.sparks.rotation.z = flick * 2.1;
  }

  /** Mysz, żeby obcążki szły za nią wzdłuż kabla. */
  readonly pointer: Spot = { x: -1, y: -1 };
}
