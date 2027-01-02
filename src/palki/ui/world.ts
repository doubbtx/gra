import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import type { Look } from '../../game/shell.ts';
import { Bits } from '../../scrap/ui/bits.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Glances } from '../../ui/gaze.ts';
import { bake, group } from '../../ui/kit.ts';
import { joyPose, pair, singedPose, stance, type Stand } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { DECK, FRONT, LOOK, OTHER_RIG, OWN_RIG, type Rig } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { fallen, has, isBomb, seriesOf, under } from '../sim/palki.ts';
import type { GameEvent, PalkiState } from '../sim/types.ts';
import { aimModel, barrelModel, grenadeModel, heightAt, hookX, rigModel, stepModel, stickModel, yardModel } from './models.ts';

export type Spot = { x: number; y: number; on: boolean };
/** Kiedy, gdzie i na jakiej wysokości złapał. */
type Grip = { tick: number; x: number; y: number };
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
  crown: THREE.Vector3;
};

const FOV = 40;
const FAR = 10.6;
const RISE = 4;
/** Tyle ticków trzyma złapaną, zanim wrzuci ją do beczki, i tyle ona tam leci. */
const [HOLD, THROW] = [16, 13];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };
const [V, W, Q, E3, ONE] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3()];
const M = new THREE.Matrix4();
const UP = new THREE.Vector3();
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
      return { root, rig, figure, barrel, lamps, grips: [], reach: { tick: -999, x: 0, y: 2, held: -1, hook: 0 }, x: 0, joy: 0, crown: new THREE.Vector3() };
    });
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
        if (i >= 0 && !isBomb(state.items[i]!.kind)) man.grips[i] = { tick: state.tick, x: hookX(man.rig, e.hook), y };
      }
      if (e.type === 'catch') {
        const y = Math.max(man.rig.floor, heightAt(man.rig, Math.min(1, e.ticks / seriesOf(state).fall)));
        const late = man.reach.hook === e.hook && state.tick - man.reach.tick < 40 ? man.reach.tick : state.tick;
        man.grips[e.item] = { tick: late, x: hookX(man.rig, e.hook), y };
        Object.assign(man.reach, { tick: late, x: hookX(man.rig, e.hook), y, held: e.item, hook: e.hook });
        const at = man.root.localToWorld(V.set(hookX(man.rig, e.hook), y, FRONT + 0.1));
        bits.burst(at, own ? 6 + e.high * 4 : 4, 2 + e.high, e.first ? [LOOK.gold, LOOK.white] : LOOK.spark, { from: own ? 0.08 : 0.05, to: 0.01, life: 0.35, up: 0.8 });
        if (e.high === 3 || e.first) man.figure.feel('joy', 0.9);
      }
      if (e.type === 'empty') man.figure.feel('anger', 0.8);
      if (e.type === 'full') man.figure.feel('joy', 2);
      if (e.type === 'lost') {
        man.figure.feel('fear', 0.7);
        if (own) bits.burst(man.root.localToWorld(V.set(hookX(man.rig, e.hook), DECK + 0.05, FRONT)), 7, 1.6, LOOK.dust, { from: 0.09, to: 0.02, life: 0.4, up: 0.4 });
      }
      if (e.type === 'boom') {
        man.reach.held = -1;
        man.grips[e.item] = undefined;
        const at = man.root.localToWorld(V.set(man.reach.x, Math.min(2, man.reach.y), FRONT));
        bits.burst(at, own ? 40 : 14, own ? 6 : 3.5, LOOK.soot, { from: own ? 0.22 : 0.12, to: 0.04, life: 0.8, up: 0.9, fall: 4 });
        if (own) this.quake = 1;
        man.figure.receiveHit(state.tick, 0, -1, 0.9);
      }
    }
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
      const wander = Math.floor(time / 900 + id * 1.7) % RULES.hooks;
      return man.root.localToWorld(flying < 0 ? new THREE.Vector3(hookX(man.rig, wander), man.rig.top, FRONT + 0.8) : new THREE.Vector3(hookX(man.rig, state.items[flying]!.hook), this.heightOf(man, state, flying, tick), FRONT + 0.4));
    });
    const showing = state.phase === 'show' || state.phase === 'over';
    this.glances.update(this.men.map((man) => man.figure), dt, { range: 0.1, also: [...spots, this.camera.position], focus: (id) => this.men.length + (showing ? spots.length : id) });
    this.men.forEach((_, id) => {
      this.paint(state, id, tick, time, dt);
      this.hang(state, id, tick, time, counts);
    });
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
        const s = SLOTS[order % SLOTS.length]!;
        W.set(s.x, 0.52, s.z).multiplyScalar(man.barrel.scale.x).add(man.barrel.position);
        if (k < HOLD) {
          if (k < RISE || man.reach.held !== i) V.set(grip!.x, grip!.y, FRONT);
          else this.palm(man, V);
          E3.set(0, 0, 0.5 * ease((k - RISE) / 6));
        } else {
          const t = ease((k - HOLD) / THROW);
          if (t < 1) this.palm(man, V);
          V.lerp(W, t);
          V.y += Math.sin(Math.PI * t) * 0.9;
          E3.set(s.tilt[0] + Math.PI * t, 0, s.tilt[1] + 0.5 * (1 - t) + Math.PI * 2 * (1 - t));
        }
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
      const key: keyof World['things'] = item.kind;
      M.compose(V, Q.setFromEuler(E3), ONE.setScalar(size)).premultiply(man.root.matrixWorld);
      this.things[key].setMatrixAt(counts[key]++, M);
    });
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
    const grabbing = k >= 0 && k < 26 && !showing;
    const singed = p.stunned && tick < p.lockUntil;

    // Gdzie stoi: pod własnym kursorem albo tam, gdzie ostatnio łapał.
    const hook = id === this.me && !grabbing ? hookX(rig, this.hook) : reach.x;
    const home = showing || (id !== this.me && !grabbing && k > 50) ? 0 : clamp(hook + (hook > 0 ? -0.42 : 0.42), -rig.half + 0.75, rig.half - 0.75);
    const before = man.x;
    man.x += (home - man.x) * (1 - Math.exp(-dt * (grabbing ? 38 : 9)));
    const speed = dt > 0 ? (man.x - before) / dt : 0;

    // Skok po to, co wysoko, i przysiad po to, co nisko.
    const up = grabbing ? ease(k / RISE) * (1 - ease((k - 9) / 15)) : 0;
    const lift = Math.max(0, reach.y - DECK - 1.78) * up;
    const duck = Math.max(0, DECK + 1.05 - reach.y) * 0.55 * up;
    const out = grabbing ? ease(k / RISE) * (1 - ease((k - HOLD + 2) / 9)) : 0;
    const wait = this.calm ? 0 : Math.sin(time / 300 + id * 1.9) * 0.05;
    const low = 0.05 + duck;
    const ready: Stand = { hands: pair(0.62, 1.5 + wait, 0.42), body: { sink: low, lean: 0.08 + duck * 0.5 }, legs: stance(low, 0, 0.35) };
    const pose = joy ?? (singed ? singedPose(time / 1000, this.calm) : showing ? undefined : ready);
    figure.root.position.set(man.x, DECK + lift + (joy?.hop ?? 0), 0.02 + 0.2 * out);
    figure.root.rotation.y = joy ? joy.spin : clamp(speed * 0.12, -0.5, 0.5) + (hand ? 0.16 : -0.16) * out;
    figure.sooty = singed;
    figure.pose({
      loaded: false, speed: 0, sideSpeed: lift > 0.1 ? 0 : clamp(speed, -5, 5), slope: 0, charging: false, stunned: false, stack: [], time: time + id * 370, dt, calm: this.calm,
      hands: pose?.hands, body: pose?.body, legs: Math.abs(speed) > 0.8 && lift < 0.1 ? undefined : pose?.legs, act: figure.actAt(tick), hit: figure.hitAt(tick),
      mood: glad ? { kind: 'joy' } : singed ? { kind: 'fear' } : showing ? undefined : { kind: 'anger', power: 0.3 },
    });
    if (out > 0.02 && !joy) {
      // Dłoń idzie dokładnie tam, gdzie była rzecz, a potem unosi zdobycz nad głowę.
      const keep = ease((k - 7) / 8);
      const palm = this.palm(man, W);
      V.set(reach.x, Math.min(reach.y, figure.root.position.y + 1.8), FRONT - 0.04);
      if (reach.held >= 0) V.lerp(UP.set(man.x + (hand ? 0.6 : -0.6), figure.root.position.y + 1.95, 0.34), keep);
      V.lerpVectors(palm, V, out);
      figure.grip(hand, man.root.localToWorld(V));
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
