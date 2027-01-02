import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import type { Look } from '../../game/shell.ts';
import { Bits } from '../../scrap/ui/bits.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Glances } from '../../ui/gaze.ts';
import { bake, group } from '../../ui/kit.ts';
import { joyPose, singedPose } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { DECK, FRONT, LOOK, OTHER_RIG, OWN_RIG, type Rig } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { fallen, has, isBomb, seriesOf, under } from '../sim/palki.ts';
import type { GameEvent, PalkiState } from '../sim/types.ts';
import { aimModel, barrelModel, fingerModel, grenadeModel, heightAt, hookX, rigModel, stepModel, stickModel, yardModel } from './models.ts';
import { bombPose, dumpPose, fingerAt, FUSE, GRAB, grabPose, liftOf, MISS, missPose, reachOf, type Story, TUCK, TUCKED, tuckedAt, waitPose } from './poses.ts';

export type Spot = { x: number; y: number; on: boolean };
/** Kiedy, gdzie i na jakiej wysokości złapał. `from` i `off` mówią, skąd i od kiedy pałka leci pod pachę. */
type Grip = { tick: number; x: number; y: number; from?: THREE.Vector3; off?: number };
type Man = {
  root: THREE.Group;
  rig: Rig;
  figure: Figure;
  barrel: THREE.Group;
  lamps: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];
  grips: (Grip | undefined)[];
  /** Ostatnie sięgnięcie. `held` to rzecz, którą trzyma, albo -1. */
  reach: Grip & { held: number; hook: number };
  x: number;
  joy: number;
  /** Pod którą pachą trzyma: -1 prawa, 1 lewa. Przekłada płynnie. */
  side: number;
  /** Kiedy zacisnął dłoń na powietrzu. */
  miss: number;
  /** Granat w ręce. Wybucha dopiero po chwili. */
  bomb: { item: number; tick: number; done: boolean } | null;
  /** Jak mocno dłonie są zaciśnięte, od 0 do 1. */
  fists: [number, number];
  crown: THREE.Vector3;
};

const FOV = 40;
const FAR = 10.6;
/** Po serii wyrzuca pałki do beczki: pierwszą po `DUMP` tickach, następne co `EACH`, a każda leci `THROW`. */
const [DUMP, EACH, THROW] = [8, 5, 13];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };
const [V, W, Q, Q2, E3, ONE] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3()];
const M = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);
const N = new THREE.Matrix4();
const TINT = new THREE.Color();
/** Gdzie w beczce stoi pałka o tym numerze. */
const SLOTS = Array.from({ length: RULES.sticks }, (_, i) => ({ x: Math.sin(i * 2.4) * 0.19, z: Math.cos(i * 2.4) * 0.19, tilt: [Math.cos(i * 2.4) * 0.22, -Math.sin(i * 2.4) * 0.22] as const }));

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 90);
  private readonly sun = new THREE.DirectionalLight('#fff0d4', 2.7);
  private readonly sky = new THREE.HemisphereLight('#b9c8ff', '#3b3f63', 1.5);
  private readonly flash = new THREE.PointLight(LOOK.blue, 0, 30, 1.4);
  private readonly bits = new Bits();
  private readonly glances = new Glances();
  private readonly yard = yardModel();
  /** Wszystkie pałki i granaty na wszystkich stojakach to trzy bryły. */
  private readonly things: Record<'stick' | 'gold' | 'grenade' | 'extra', THREE.InstancedMesh>;
  /** Palce wszystkich dłoni to też jedna bryła. */
  private readonly fingers: THREE.InstancedMesh;
  private readonly aim = aimModel(OWN_RIG);
  private men: Man[] = [];
  private steps: THREE.Object3D[] = [];
  private me = 0;
  /** Nad którym hakiem stoi kursor. */
  private hook = 3;
  private layout = '';
  /** Punkty przed tą serią. */
  private was: number[] = [];
  private quake = 0;
  private size = { width: 1, height: 1 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.castShadow = true;
    this.sun.shadow.normalBias = 0.04;
    Object.assign(this.sun.shadow.camera, { left: -10, right: 10, top: 9, bottom: -4, near: 1, far: 36 });
    this.sun.position.set(-4, 11, 13);
    this.sun.target.position.set(0, 1.5, -1);
    this.flash.position.set(0, 8, -6);
    this.quality = new Quality(this.renderer, [this.sun]);
    this.scene.background = new THREE.Color('#141b33');
    const instanced = (model: THREE.Group, count: number) => {
      const { geometry, material } = bake(model, { vary: 0.02, only: 'shiny' }).children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      return mesh;
    };
    const most = RULES.maxPlayers;
    this.things = { stick: instanced(stickModel(), most * RULES.sticks), gold: instanced(stickModel(true), most), grenade: instanced(grenadeModel(), most), extra: instanced(grenadeModel(true), most) };
    this.fingers = instanced(fingerModel(), most * 8);
    this.scene.add(this.sun, this.sun.target, this.sky, this.flash, this.bits.mesh, this.yard.root);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  reset(cast: readonly number[], _state: PalkiState, human: number): void {
    this.art.refresh();
    for (const man of this.men) this.scene.remove(man.root);
    this.me = Math.max(0, human);
    this.men = cast.map((general, id) => {
      const own = id === this.me;
      const rig = own ? OWN_RIG : OTHER_RIG;
      const figure = new Figure(this.art, general, false);
      const barrel = barrelModel();
      barrel.position.set(own ? -2.35 : 0, own ? 0 : DECK, own ? 2.15 : 1.05);
      if (!own) barrel.scale.setScalar(0.8);
      const lamps = Array.from({ length: RULES.hooks }, (_, i) => {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(own ? 0.05 : 0.06, 8, 6), new THREE.MeshBasicMaterial({ color: LOOK.lampOff }));
        lamp.position.set(hookX(rig, i), rig.rail - 0.02, FRONT + 0.14);
        return lamp;
      });
      const root = group(rigModel(rig, GENERALS[general]!.uniform, own), barrel, ...lamps, figure.root);
      this.scene.add(root);
      return { root, rig, figure, barrel, lamps, grips: [], reach: { tick: -999, x: 0, y: 2, held: -1, hook: 0 }, x: 0, joy: 0, side: 1, miss: -999, bomb: null, fists: [0, 0], crown: new THREE.Vector3() };
    });
    this.men.forEach((man, id) => { for (let i = 0; i < 8; i++) this.fingers.setColorAt(id * 8 + i, TINT.set(man.figure.general.gloves ?? '#f3eadb')); });
    if (this.fingers.instanceColor) this.fingers.instanceColor.needsUpdate = true;
    this.aim.root.removeFromParent();
    if (human >= 0) this.men[this.me]!.root.add(this.aim.root);
    this.layout = '';
    this.was = [];
    this.quake = 0;
    this.bits.clear();
    this.glances.reset();
  }

  /** Cudze stojaki po bokach, rzędami coraz dalej i wyżej. Przelicza się tylko, gdy zmieni się okno. */
  private arrange(): void {
    const aspect = clamp(this.size.width / this.size.height, 1.5, 2);
    const key = `${this.men.length} ${aspect.toFixed(2)}`;
    if (key === this.layout) return;
    this.layout = key;
    for (const step of this.steps) this.scene.remove(step);
    this.steps = [];
    const others = this.men.map((_, id) => id).filter((id) => id !== this.me);
    const side = Math.ceil(others.length / 2);
    const cols = side <= 1 ? 1 : side <= 4 ? 2 : 3;
    const rows = Math.ceil(side / cols);
    const reach = (depth: number) => depth * Math.tan((this.fov(aspect) * Math.PI) / 360) * aspect;
    const inner = (OWN_RIG.half + 0.22) / reach(FAR + 0.55);
    others.forEach((id, i) => {
      const k = Math.floor(i / 2);
      const [row, col] = [Math.floor(k / cols), k % cols];
      const z = -1.3 - row * 2.4;
      const wide = (reach(FAR - z) * (0.985 - inner)) / cols;
      const scale = Math.min(0.78, wide / (OTHER_RIG.half * 2 + 0.66));
      const y = row * 1.75 * (rows > 2 ? 0.86 : 1);
      const x = (reach(FAR - z) * inner + (col + 0.5) * wide) * (i % 2 ? 1 : -1);
      const { root } = this.men[id]!;
      root.position.set(x, y, z);
      this.men[id]!.barrel.position.x = (i % 2 ? -1 : 1) * (OTHER_RIG.half - 0.15);
      root.scale.setScalar(scale);
      if (row) {
        const step = stepModel(wide, y, 1.9 * scale + 0.3);
        step.position.set(x, 0, z + 0.2);
        this.scene.add(step);
        this.steps.push(step);
      }
    });
  }

  onEvents(events: readonly GameEvent[], state: PalkiState, human: number): void {
    const { bits } = this;
    for (const e of events) {
      if (e.type === 'round') {
        for (const man of this.men) {
          man.grips = [];
          man.reach.held = -1;
          man.bomb = null;
          man.miss = -999;
        }
        this.was = state.players.map((p) => p.points);
      }
      if (e.type === 'score') {
        // Cieszy się ta połowa, której seria wyszła lepiej.
        const gains = state.players.map((p, id) => p.points - (this.was[id] ?? 0));
        const good = Math.max(1, [...gains].sort((a, b) => b - a)[gains.length >> 1]!);
        gains.forEach((gain, id) => (this.men[id]!.joy = gain >= good ? 2.4 : 0));
      }
      if (!('player' in e)) continue;
      const man = this.men[e.player]!;
      const own = e.player === human;
      if (e.type === 'reach') {
        // W sieci wiadomo już, co leci pod tym hakiem, a wynik przyjdzie za chwilę.
        const i = under(state, state.players[e.player]!, e.hook);
        const y = i < 0 ? 2.2 : this.heightOf(man, state, i, state.tick);
        man.reach = { tick: state.tick, x: hookX(man.rig, e.hook), y, held: i, hook: e.hook };
        man.miss = i < 0 ? state.tick : -999;
        man.bomb = i >= 0 && isBomb(state.items[i]!.kind) ? { item: i, tick: state.tick, done: false } : null;
        if (i >= 0 && !man.bomb) man.grips[i] = { tick: state.tick, x: hookX(man.rig, e.hook), y };
      }
      if (e.type === 'catch') {
        const y = Math.max(man.rig.floor, heightAt(man.rig, Math.min(1, e.ticks / seriesOf(state).fall)));
        const late = man.reach.hook === e.hook && state.tick - man.reach.tick < 40 ? man.reach.tick : state.tick;
        man.miss = -999;
        man.grips[e.item] = { ...man.grips[e.item], tick: late, x: hookX(man.rig, e.hook), y };
        Object.assign(man.reach, { tick: late, x: hookX(man.rig, e.hook), y, held: e.item, hook: e.hook });
        const at = man.root.localToWorld(V.set(hookX(man.rig, e.hook), y, FRONT + 0.1));
        bits.burst(at, own ? 6 + e.high * 4 : 4, 2 + e.high, e.first ? [LOOK.gold, LOOK.white] : LOOK.spark, { from: own ? 0.08 : 0.05, to: 0.01, life: 0.35, up: 0.8 });
        if (e.high === 3 || e.first) man.figure.feel('joy', 0.9);
      }
      if (e.type === 'empty' && state.tick - man.miss > 40) {
        man.miss = state.tick;
        man.reach.held = -1;
      }
      if (e.type === 'full') man.figure.feel('joy', 2);
      if (e.type === 'lost') {
        man.figure.feel('fear', 0.7);
        if (own) bits.burst(man.root.localToWorld(V.set(hookX(man.rig, e.hook), DECK + 0.05, FRONT)), 7, 1.6, LOOK.dust, { from: 0.09, to: 0.02, life: 0.4, up: 0.4 });
      }
      if (e.type === 'boom') {
        // Sam wybuch robi `explode`, po chwili dumy.
        man.grips[e.item] = undefined;
        man.miss = -999;
        if (man.bomb?.item !== e.item) man.bomb = { item: e.item, tick: state.tick, done: false };
        man.reach.held = e.item;
      }
    }
  }

  /** Granat w dłoni wybucha. */
  private explode(man: Man, own: boolean, tick: number): void {
    man.bomb!.done = true;
    man.reach.held = -1;
    this.palm(man, V);
    this.bits.burst(man.root.localToWorld(V), own ? 40 : 14, own ? 6 : 3.5, LOOK.soot, { from: own ? 0.22 : 0.12, to: 0.04, life: 0.8, up: 0.9, fall: 4 });
    if (own) this.quake = 1;
    man.figure.receiveHit(tick, 0, -1, 0.9);
  }

  private heightOf(man: Man, state: PalkiState, i: number, tick: number): number {
    return Math.max(man.rig.floor, heightAt(man.rig, clamp(fallen(state, state.items[i]!, tick))));
  }

  /** Pod którym hakiem jest kursor. Gdy tuż obok coś leci, pomaga i wybiera to. */
  pick(cursorX: number, state: PalkiState, human: number): number {
    const p = state.players[human];
    const man = this.men[human];
    if (!p || !man) return this.hook;
    const xs = Array.from({ length: RULES.hooks }, (_, i) => this.project(man.root.localToWorld(V.set(hookX(man.rig, i), 2.4, FRONT))).x);
    const step = Math.abs(xs[1]! - xs[0]!) || 1;
    let [best, cost] = [this.hook, Infinity];
    xs.forEach((x, i) => {
      const far = Math.abs(x - cursorX) / step;
      const flying = far < 0.85 && state.items.some((item, k) => item.hook === i && !isBomb(item.kind) && under(state, p, i) === k);
      const price = flying ? far * 0.3 : far;
      if (price < cost) [best, cost] = [i, price];
    });
    return (this.hook = best);
  }

  private project(v: THREE.Vector3): Spot {
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height, on: v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.05 };
  }
  /** Nad czapką i pod podestem. */
  crown(id: number): Spot {
    return this.project(V.copy(this.men[id]!.crown));
  }
  foot(id: number): Spot {
    return this.project(this.men[id]!.root.localToWorld(V.set(0, DECK / 2, 1.5)));
  }
  /** Obok miejsca, w którym gracz ostatnio łapał. */
  mark(id: number): Spot {
    const man = this.men[id]!;
    return this.project(man.root.localToWorld(V.set(man.reach.x + 0.28, man.reach.y + 0.2, FRONT + 0.2)));
  }

  render({ state, alpha, time, dt, eye }: Look<PalkiState>): void {
    if (!this.men.length) return;
    this.film(time, dt, eye);
    this.arrange();
    const tick = state.tick + (state.phase === 'over' ? 0 : alpha);
    const counts = { stick: 0, gold: 0, grenade: 0, extra: 0 };
    for (const man of this.men) man.root.updateWorldMatrix(true, false);
    // Oczy idą za tym, co leci, a gdy nic nie leci, błądzą po łuku.
    const spots = this.men.map((man, id) => {
      const p = state.players[id]!;
      const flying = state.items.findIndex((item, i) => p.fates[i] === 'none' && has(p, item) && tick >= item.at && fallen(state, item, tick) < 1);
      // Skacze po tym, co jeszcze wisi, raz dłużej, raz krócej.
      const left = state.items.filter((item) => has(p, item) && tick < item.at);
      const beat = Math.floor(time / 430 + id * 1.7 + Math.sin(time / 900 + id));
      const wander = left.length ? left[(beat * 5 + id) % left.length]!.hook : beat % RULES.hooks;
      return man.root.localToWorld(flying < 0 ? new THREE.Vector3(hookX(man.rig, wander), man.rig.top, FRONT + 0.8) : new THREE.Vector3(hookX(man.rig, state.items[flying]!.hook), this.heightOf(man, state, flying, tick), FRONT + 0.4));
    });
    const showing = state.phase === 'show' || state.phase === 'over';
    this.glances.update(this.men.map((man) => man.figure), dt, { range: 0.1, also: [...spots, this.camera.position], focus: (id) => this.men.length + (showing ? spots.length : id) });
    this.men.forEach((man, id) => {
      const story = this.story(man, tick, state);
      if (story?.gaze === 'hand') man.figure.look = man.figure.palms[man.reach.x > 0 ? 1 : 0]!.getWorldPosition(new THREE.Vector3());
      if (story?.gaze === 'floor') man.figure.look = man.root.localToWorld(new THREE.Vector3(man.reach.x, DECK, FRONT + 0.3));
      this.paint(state, id, tick, time, dt);
      man.figure.root.updateWorldMatrix(true, false);
      this.hang(state, id, tick, time, counts);
      this.curl(man, id, time);
    });
    this.fingers.count = this.men.length * 8;
    this.fingers.instanceMatrix.needsUpdate = true;
    for (const key of ['stick', 'gold', 'grenade', 'extra'] as const) {
      this.things[key].count = counts[key];
      this.things[key].instanceMatrix.needsUpdate = true;
    }
    this.mark3d(state, time);
    const turn = this.calm ? 0.5 : Math.max(0, Math.sin(time / 260));
    this.flash.intensity = 10 + turn * 26;
    this.yard.beacons.forEach((lamp, i) => lamp.scale.setScalar(this.calm ? 1 : 0.85 + 0.35 * Math.max(0, Math.sin(time / 260 + i * Math.PI))));
    this.bits.draw(dt, this.camera.position);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private mark3d(state: PalkiState, time: number): void {
    const p = state.players[this.me]!;
    const { root, arrow, beam } = this.aim;
    root.visible = state.phase === 'play' || state.phase === 'intro';
    root.position.x = hookX(OWN_RIG, this.hook);
    const ready = state.tick >= p.lockUntil;
    (arrow.material as THREE.MeshBasicMaterial).color.set(ready ? LOOK.gold : '#77717c');
    (beam.material as THREE.MeshBasicMaterial).opacity = ready ? 0.34 : 0.1;
    arrow.scale.setScalar(ready && !this.calm ? 1 + Math.sin(time / 150) * 0.05 : 1);
  }

  /** Wszystko, co u tej osoby wisi, leci, jest w ręce albo już w beczce. */
  private hang(state: PalkiState, id: number, tick: number, time: number, counts: Record<keyof World['things'], number>): void {
    const man = this.men[id]!;
    const p = state.players[id]!;
    const { rig } = man;
    const shelf = tick - state.phaseAt;
    const showing = state.phase === 'show' || state.phase === 'over';
    const load = p.fates.filter((fate) => fate === 'got').length;
    const { girth } = man.figure.general;
    let slot = 0;
    state.items.forEach((item, i) => {
      const lit = has(p, item) && tick < item.at && (state.phase !== 'intro' || shelf > 24 + item.hook * 7);
      man.lamps[item.hook]!.material.color.set(lit ? LOOK.lampOn : LOOK.lampOff);
      if (!has(p, item)) return;
      const fate = p.fates[i]!;
      const x = hookX(rig, item.hook);
      E3.set(0, 0, 0);
      let size = id === this.me ? 1 : 1.12;
      V.set(x, rig.top, FRONT);
      const since = tick - item.at;
      const grip = man.grips[i];
      const caught = grip && (fate === 'got' || (fate === 'none' && tick - grip.tick < 40));
      const order = fate === 'got' ? slot++ : slot;
      if (caught || fate === 'got') {
        const k = grip ? tick - grip.tick : 999;
        if (grip && man.reach.held === i && k < TUCK + 4) {
          // W ręce. Gdy sięga po następną, ta leci pod pachę z miejsca, w którym była.
          if (k < 1) V.set(grip.x, grip.y, FRONT);
          else this.palm(man, V);
          grip.from = (grip.from ?? new THREE.Vector3()).copy(V);
          grip.off = tick;
          Q.setFromEuler(E3.set(0, 0, 0.5 * ease((k - 4) / 6)));
        } else {
          const tuck = tuckedAt(order, Math.max(1, load), man.side, girth, time / 1000 + id, this.calm);
          man.root.worldToLocal(man.figure.root.localToWorld(V.set(...tuck.at)));
          Q.setFromUnitVectors(UP, W.set(...tuck.way)).premultiply(man.figure.root.quaternion);
          const t = grip?.from ? ease((tick - grip.off!) / TUCKED) : 1;
          if (t < 1) {
            V.lerpVectors(grip!.from!, W.copy(V), t);
            V.y += Math.sin(Math.PI * t) * 0.16;
          }
          const gone = showing ? clamp((shelf - DUMP - order * EACH) / THROW) : 0;
          if (gone > 0) {
            const s = SLOTS[order % SLOTS.length]!;
            V.lerp(W.set(s.x, 0.52, s.z).multiplyScalar(man.barrel.scale.x).add(man.barrel.position), gone);
            V.y += Math.sin(Math.PI * gone) * 0.9;
            Q.slerp(Q2.setFromEuler(E3.set(s.tilt[0], 0, s.tilt[1])), gone);
            if (gone < 1) Q.multiply(Q2.setFromEuler(E3.set(Math.PI * 2 * gone, 0, 0)));
          }
        }
        this.lay(item.kind, man, size, counts);
        return;
      } else if (man.bomb?.item === i && (fate === 'boom' || tick - man.bomb.tick < 40)) {
        if (man.bomb.done) return;
        if (tick - man.bomb.tick < 1) V.set(man.reach.x, man.reach.y, FRONT);
        else this.palm(man, V);
      } else if (fate === 'boom') {
        return;
      } else if (since < 0) {
        // Przed serią pałki wskakują na magnesy jedna po drugiej.
        const put = state.phase === 'intro' ? ease((shelf - 16 - item.hook * 7) / 9) : 1;
        if (put <= 0) return;
        V.y += (1 - put) * 0.9;
        size *= 0.4 + 0.6 * put;
        const twitch = state.twitches.find((one) => one.hook === item.hook && tick >= one.at && tick < one.at + 18);
        if (twitch) {
          const t = (tick - twitch.at) / 18;
          V.y -= Math.sin(Math.PI * Math.min(1, t * 2.2)) * 0.07;
          E3.z = Math.sin(t * 26) * 0.2 * (1 - t);
        } else if (!this.calm) E3.z = Math.sin(time / 620 + item.hook * 1.3) * 0.02;
      } else {
        const part = since / seriesOf(state).fall;
        if (part <= 1) {
          V.y = heightAt(rig, part);
          E3.z = 0.16 * part * (item.hook % 2 ? 1 : -1);
        } else {
          // Spadła: odbija się, kładzie i toczy w stronę widza.
          const t = since - seriesOf(state).fall;
          if (t > 64) return;
          const flat = ease(t / 15);
          V.y = DECK + 0.08 + (rig.floor - DECK - 0.08) * (1 - flat) + Math.abs(Math.cos(t / 7.2)) * 0.34 * Math.max(0, 1 - t / 30) * Math.min(1, t / 5);
          V.z += Math.min(0.6, t * 0.014);
          V.x += (item.hook % 2 ? 1 : -1) * Math.min(0.25, t * 0.009);
          E3.set(t * 0.02, 0, (Math.PI / 2) * flat * (item.hook % 2 ? 1 : -1));
          size *= 1 - ease((t - 50) / 14);
        }
      }
      Q.setFromEuler(E3);
      this.lay(item.kind, man, size, counts);
    });
  }
  /** Kładzie jedną rzecz tam, gdzie są `V` i `Q`, w układzie stojaka. */
  private lay(key: keyof World['things'], man: Man, size: number, counts: Record<keyof World['things'], number>): void {
    M.compose(V, Q, ONE.setScalar(size)).premultiply(man.root.matrixWorld);
    this.things[key].setMatrixAt(counts[key]++, M);
  }

  /** Cztery palce na każdej dłoni. Gdy czeka, przebierają, a przy chwycie się zaciskają. */
  private curl(man: Man, id: number, time: number): void {
    man.figure.palms.forEach((palm, hand) => {
      palm.updateWorldMatrix(true, false);
      for (let i = 0; i < 4; i++) {
        const fist = man.fists[hand as 0 | 1];
        const { out, curl } = fingerAt(i, fist, this.calm ? 0 : 1, time / 1000 + id + hand * 0.4);
        const a = (hand ? -1 : 1) * out;
        N.makeRotationFromEuler(E3.set(1.9 * curl, 0, a, 'ZXY'));
        E3.order = 'XYZ';
        N.setPosition(-Math.sin(a) * (0.105 - 0.02 * curl), Math.cos(a) * (0.105 - 0.02 * curl), 0.03 + 0.05 * curl);
        this.fingers.setMatrixAt(id * 8 + hand * 4 + i, N.premultiply(palm.matrixWorld));
      }
    });
  }

  /** Co się z nim dzieje po złym chwycie: granat albo powietrze. */
  private story(man: Man, tick: number, state: PalkiState): Story | null {
    const s = man.reach.x > 0 ? 1 : -1;
    if (man.bomb && !man.bomb.done && tick >= man.bomb.tick) return bombPose(Math.min(FUSE, tick - man.bomb.tick), s, this.calm);
    const k = tick - man.miss;
    return state.phase === 'play' && k >= 0 && k < MISS ? missPose(k, s) : null;
  }

  /** Gdzie jest dłoń, w której coś trzyma. */
  private palm(man: Man, out: THREE.Vector3): THREE.Vector3 {
    return man.root.worldToLocal(out.copy(man.figure.palms[man.reach.x > 0 ? 1 : 0]!.getWorldPosition(out)));
  }

  private paint(state: PalkiState, id: number, tick: number, time: number, dt: number): void {
    const man = this.men[id]!;
    const p = state.players[id]!;
    const { figure, rig, reach } = man;
    man.joy = Math.max(0, man.joy - dt);
    const showing = state.phase === 'show' || state.phase === 'over';
    const best = Math.max(...state.players.map((one) => one.points + one.round));
    const glad = (state.phase === 'over' && p.points + p.round === best) || (state.phase === 'show' && man.joy > 0);
    const joy = glad ? joyPose(id, time / 1000 + id, this.calm) : null;
    const k = tick - reach.tick;
    const hand = reach.x > 0 ? 1 : 0;
    const s = hand ? 1 : -1;
    const grabbing = k >= 0 && k < GRAB && !showing;
    if (man.bomb && !man.bomb.done) {
      // Serwer mógł uznać, że granatu w ręce nie było.
      if (p.fates[man.bomb.item] === 'boom' && tick - man.bomb.tick >= FUSE) this.explode(man, id === this.me, state.tick);
      else if (p.fates[man.bomb.item] !== 'boom' && tick - man.bomb.tick >= 40) man.bomb = null;
    }
    const story = this.story(man, tick, state);
    const singed = Boolean(man.bomb?.done) && p.stunned && tick < p.lockUntil;

    // Pałki trzyma zawsze wolną ręką, więc przy chwycie drugą dłonią przekłada cały pęk.
    const load = p.fates.filter((fate) => fate === 'got').length;
    const before = man.side;
    if (k < 60) man.side += (-s - man.side) * (1 - Math.exp(-dt * 14));
    if (Math.abs(man.side - before) < 1e-4) man.side = Math.sign(man.side) || 1;

    // Gdzie stoi: pod własnym kursorem albo tam, gdzie ostatnio łapał.
    const stays = grabbing || story !== null;
    const hook = id === this.me && !stays ? hookX(rig, this.hook) : reach.x;
    const home = showing || (id !== this.me && !stays && k > 50) ? 0 : clamp(hook + (hook > 0 ? -0.42 : 0.42), -rig.half + 0.75, rig.half - 0.75);
    const was = man.x;
    man.x += (home - man.x) * (1 - Math.exp(-dt * (grabbing ? 60 : 9)));
    const speed = dt > 0 ? (man.x - was) / dt : 0;

    const h = reach.y - DECK;
    const lift = grabbing ? liftOf(h, k) : 0;
    const out = grabbing ? reachOf(k, reach.held >= 0 && !man.bomb) * (man.bomb ? 1 - ease(k / 4) : 1) : 0;
    const shelf = tick - state.phaseAt;
    const dumping = showing && load > 0 && shelf < DUMP + load * EACH + 8;
    const dump = dumping ? dumpPose(shelf / (DUMP + load * EACH + 8), Math.sign(man.barrel.position.x - man.x)) : null;
    const party = dumping ? null : joy;
    const wait = waitPose(load, man.side, time / 1000 + id, this.calm);
    const grab = grabbing && !(story && k > 8) ? grabPose(h, k, s, (reach.hook + id) % 2 === 0, this.calm) : null;
    const pose = singed ? singedPose(time / 1000, this.calm) : dump ?? party ?? grab ?? story ?? (showing ? undefined : wait);
    // Wolna ręka nie puszcza pałek, nawet w skoku.
    const hands = grab && load > (reach.held >= 0 ? 1 : 0) ? ([0, 1] as const).map((i) => (i === hand ? grab : wait).hands![i]!) as unknown as typeof grab.hands : story && !grab && load ? ([0, 1] as const).map((i) => (i === hand ? story : wait).hands![i]!) as unknown as typeof story.hands : pose?.hands;
    figure.root.position.set(man.x, DECK + lift + (party?.hop ?? 0), 0.02 + 0.2 * out);
    figure.root.rotation.y = party ? party.spin : clamp(speed * 0.12, -0.5, 0.5) * (grabbing ? 0 : 1) + (hand ? 0.16 : -0.16) * out;
    // Sadza zostaje dłużej niż ogłuszenie.
    figure.sooty = Boolean(man.bomb?.done) && tick - man.bomb!.tick < FUSE + 90;
    const walking = Math.abs(speed) > 0.8 && !grabbing && !story;
    figure.pose({
      loaded: false, speed: 0, sideSpeed: walking ? clamp(speed, -5, 5) : 0, slope: 0, charging: false, stunned: false, stack: [], time: time + id * 370, dt, calm: this.calm,
      hands, body: pose?.body, legs: walking ? undefined : pose?.legs, act: figure.actAt(tick), hit: figure.hitAt(tick),
      mood: singed ? { kind: 'fear' } : story ? { kind: story.mood } : glad ? { kind: 'joy' } : showing ? undefined : { kind: 'anger', power: 0.3 },
    });
    if (out > 0.02) {
      // Dłoń jest dokładnie tam, gdzie rzecz, a potem niesie ją pod pachę.
      const palm = this.palm(man, W);
      V.set(reach.x, Math.min(reach.y, figure.root.position.y + 1.95), FRONT - 0.04);
      V.lerpVectors(palm, V, out);
      figure.grip(hand, man.root.localToWorld(V));
    }
    for (const i of [0, 1] as const) {
      const full = (load > 0 && !showing && i === (man.side > 0 ? 1 : 0)) || (grabbing && i === hand && (k >= 1 || reach.held >= 0));
      man.fists[i] += ((singed ? 0 : story && i === hand ? story.fist : full ? 1 : 0) - man.fists[i]) * (1 - Math.exp(-dt * (full ? 60 : 14)));
    }
    man.root.localToWorld(man.crown.set(man.x, DECK + 2.5, 0));
  }

  private fov = (aspect: number): number => Math.min(62, Math.max(FOV, (FOV * 1.6) / aspect));

  private film(time: number, dt: number, eye: number): void {
    const { camera, size } = this;
    this.quake *= Math.exp(-dt * 6);
    const shake = this.calm ? 0 : this.quake;
    const sway = eye < 0 && !this.calm ? Math.sin(time / 5000) * 0.3 : 0;
    camera.aspect = size.width / size.height;
    camera.fov = this.fov(camera.aspect);
    camera.position.set(Math.sin(sway) * FAR + Math.sin(time / 17) * shake * 0.1, 2.75 + Math.sin(time / 13) * shake * 0.1, Math.cos(sway) * FAR);
    camera.rotation.set(-0.005, sway, 0, 'YXZ');
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}
