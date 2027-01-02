import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import type { Look } from '../../game/shell.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Glances } from '../../ui/gaze.ts';
import type { Mood } from '../../ui/face.ts';
import { Quality } from '../../ui/quality.ts';
import { CRATE, LOOK, NAIL } from '../data/look.ts';
import { type Kind, RULES } from '../data/rules.ts';
import { depthOf, leanOf, nailOf } from '../sim/nail.ts';
import type { GameEvent, NailState } from '../sim/types.ts';
import { crateModel, fistModel, gooseModel, gripModel, hammerModel, nailModel, openModel, privateModel, roomModel, screwModel, slipperModel, stencils } from './models.ts';

export type Spot = { x: number; y: number };
type Hand = { root: THREE.Group; grip: THREE.Object3D; open: THREE.Object3D; sore: THREE.Object3D; way: number; away: number; hurt: number };
type Peg = { root: THREE.Group; nail: THREE.Object3D; long: THREE.Object3D; screw: THREE.Object3D; hand: Hand; depth: number; hop: number };
/** Stanowisko: gwoździe, ręce, młotek i szeregowy. +z patrzy na generała, któremu to służy. */
type Post = {
  root: THREE.Group;
  pegs: [Peg, Peg];
  tool: THREE.Group;
  arm: THREE.Group;
  hammer: THREE.Object3D;
  slipper: THREE.Object3D;
  /** Rękaw od rękawicy do barku. */
  sleeve: THREE.Mesh;
  shoulder: THREE.Vector3;
  helper: ReturnType<typeof privateModel>;
  /** Sekundy od ostatniego uderzenia, w który gwóźdź i czy obuch odskoczył. */
  swing: number;
  side: number;
  bounce: number;
};
type Man = { root: THREE.Group; figure: Figure; angle: number; joy: number; grief: number; jolt: number; turn: number };
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; size: number; color: THREE.Color };

const FOV = 40;
/** Generałowie z boku stoją trochę przodem do kamery, żeby było im widać twarze. */
const FACE = 0.62;
const SPREAD = 2.25;
const BITS = 160;
const PAST = RULES.nails * RULES.maxPlayers;
const soft = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };
const V = new THREE.Vector3();
const FORWARD = new THREE.Vector3(0, 0, 1);
const dummy = new THREE.Object3D();
const TICK = 60 / 1000;

export class World {
  readonly art = new Art();
  calm = false;
  /** Tick, który ostatnio pokazał ekran, i kiedy to było. Z tego liczy się czas uderzenia. */
  shown = 0;
  shownAt = 0;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 40);
  private readonly lid = new THREE.Group();
  private readonly goose = gooseModel();
  private readonly models = { nail: nailModel(), long: nailModel(true), screw: screwModel(), grip: gripModel(), open: openModel(), sore: openModel(true), hammer: hammerModel(), slipper: slipperModel(), fist: fistModel() };
  private readonly cuff = new THREE.CylinderGeometry(0.15, 0.12, 1, 10).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  private readonly past: THREE.InstancedMesh;
  private readonly bitMesh: THREE.InstancedMesh;
  private readonly bits: Bit[] = [];
  private men: (Man | null)[] = [];
  private posts: Post[] = [];
  private size = { width: 1, height: 1 };
  private quake = 0;
  private thump = 0;
  private peek = 0;
  private peekFor = 0;
  private lastTick = -1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(LOOK.wallDark);
    const sun = new THREE.DirectionalLight('#fff0d2', 2.9);
    sun.position.set(3.2, 8.5, 4.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -5.8, right: 5.8, top: 5.8, bottom: -5.8, near: 1, far: 18 });
    this.quality = new Quality(this.renderer, [sun]);
    this.past = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.03, 1, 8), new THREE.MeshLambertMaterial({ color: LOOK.steel, flatShading: true }), PAST);
    this.bitMesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshLambertMaterial({ flatShading: true }), BITS);
    this.past.frustumCulled = this.bitMesh.frustumCulled = false;
    this.past.castShadow = true;
    this.lid.add(crateModel(), ...stencils(), this.past, this.goose);
    this.scene.add(sun, sun.target, new THREE.HemisphereLight('#dcecf2', '#8a6a48', 1.45), roomModel(), this.lid, this.bitMesh);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  private place(angle: number, far: number): [number, number] {
    return [Math.sin(angle) * far * CRATE.wide, -Math.cos(angle) * far];
  }

  reset(cast: readonly number[], state: NailState, human: number): void {
    this.art.refresh();
    for (const man of this.men) if (man) this.scene.remove(man.root);
    for (const post of this.posts) this.lid.remove(post.root);
    const others = cast.length - 1;
    this.men = cast.map((general, id) => {
      if (id === human) return null;
      const k = ((id - human + cast.length) % cast.length) - 1;
      const angle = others === 1 ? 0 : (k / (others - 1) - 0.5) * SPREAD * Math.min(1, 0.45 + others * 0.09);
      const root = new THREE.Group();
      const figure = new Figure(this.art, general, false);
      root.add(figure.root);
      // Prawą rękę z młotkiem rysuje stanowisko, bo musi trafić w gwóźdź.
      figure.root.getObjectByName('arm')!.visible = false;
      const [x, z] = this.place(angle, CRATE.ring);
      root.position.set(x, 0, z);
      this.scene.add(root);
      return { root, figure, angle, joy: 0, grief: 0, jolt: 0, turn: 0 };
    });
    this.posts = cast.map((general, id) => this.post(this.men[id]?.angle ?? null, GENERALS[general]!.uniform));
    this.bits.length = 0;
    this.quake = this.thump = this.peek = this.peekFor = 0;
    this.lastTick = -1;
    this.setUp(state);
  }

  /** Robi stanowisko. Bez kąta to własne: większe i przed samą kamerą. */
  private post(angle: number | null, uniform: string): Post {
    const { models } = this;
    const root = new THREE.Group();
    if (angle === null) {
      root.position.set(0, CRATE.top, CRATE.own);
      root.scale.setScalar(NAIL.own);
    } else {
      const [x, z] = this.place(angle, CRATE.spot);
      root.position.set(x, CRATE.top, z);
      const [ox, oz] = this.place(angle, 1);
      root.rotation.y = Math.atan2(ox, oz);
    }
    const peg = (way: number): Peg => {
      const parts = { nail: models.nail.clone(), long: models.long.clone(), screw: models.screw.clone() };
      const hand: Hand = { root: new THREE.Group(), grip: models.grip.clone(), open: models.open.clone(), sore: models.sore.clone(), way, away: 0, hurt: 0 };
      // Rękaw wychodzi zza krawędzi: u lewego szeregowego z lewej, u prawego z prawej.
      hand.root.rotation.y = way < 0 ? 0.62 : Math.PI - 0.62;
      hand.root.scale.z = -way;
      hand.root.add(hand.grip, hand.open, hand.sore);
      const all = new THREE.Group();
      all.add(...Object.values(parts), hand.root);
      root.add(all);
      return { root: all, ...parts, hand, depth: 0, hop: 0 };
    };
    const tool = new THREE.Group();
    const arm = new THREE.Group();
    const [hammer, slipper] = [models.hammer.clone(), models.slipper.clone()];
    arm.add(hammer, slipper, models.fist.clone());
    tool.add(arm);
    const sleeve = new THREE.Mesh(this.cuff, new THREE.MeshLambertMaterial({ color: uniform, flatShading: true }));
    sleeve.castShadow = true;
    tool.rotation.order = 'YXZ';
    root.add(tool, sleeve);
    const helper = privateModel();
    helper.root.position.set(angle === null ? -0.74 : -1.02, 0, 0.72);
    // Własny szeregowy zerka na gracza spod hełmu, a cudzy na gwóźdź.
    helper.root.rotation.set(angle === null ? -0.62 : 0, angle === null ? 0.5 : 2.1, 0, 'YXZ');
    if (angle === null) helper.root.scale.setScalar(0.62);
    root.add(helper.root);
    this.lid.add(root);
    return { root, pegs: [peg(-1), peg(1)], tool, arm, hammer, slipper, sleeve, shoulder: angle === null ? new THREE.Vector3(1.15, -0.55, 1.9) : new THREE.Vector3(0.5, 0.62, 1.22), helper, swing: 9, side: 0, bounce: 0 };
  }

  /** Nowy gwóźdź na każdym stanowisku. */
  private setUp(state: NailState): void {
    const { kind } = nailOf(state);
    for (const post of this.posts)
      post.pegs.forEach((peg, side) => {
        const on = kind === 'pair' || side === 0;
        peg.root.visible = on;
        peg.nail.visible = kind !== 'long' && kind !== 'screw';
        peg.long.visible = kind === 'long';
        peg.screw.visible = kind === 'screw';
        Object.assign(peg, { depth: 0, hop: 1 });
        Object.assign(peg.hand, { away: 0, hurt: 0 });
        peg.root.position.x = kind === 'pair' ? (side ? 0.3 : -0.3) : 0;
      });
  }

  onEvents(events: readonly GameEvent[], state: NailState, human: number): void {
    for (const e of events) {
      if (e.type === 'show') {
        this.setUp(state);
        this.bank(state);
      }
      if (e.type === 'fake' && e.what === 2) this.peekFor = 0.75;
      if (e.type === 'knock') {
        this.thump = 1;
        if (e.n < 3) this.peekFor = 0.16;
      }
      if (e.type === 'score' && state.nail === RULES.nails - 1) this.peekFor = 3;
      if (e.type === 'fist') {
        this.quake = Math.max(this.quake, 0.8);
        for (const post of this.posts) for (const peg of post.pegs) peg.hop = 1;
        const man = this.men[e.player];
        if (man) man.jolt = 1;
      }
      if (e.type === 'pick' && this.men[e.player]) this.men[e.player]!.jolt = 1;
      if (e.type === 'score') state.players.forEach((p, id) => { if (p.place === 1 && this.men[id]) this.men[id]!.joy = 1; });
      if (!('player' in e)) continue;
      const post = this.posts[e.player];
      const man = this.men[e.player];
      if (!post) continue;
      const mine = e.player === human;
      if (e.type === 'strike' || e.type === 'fingers') {
        post.swing = 0;
        post.side = e.side;
        post.bounce = e.type === 'strike' && e.good ? 0 : 1;
        const peg = post.pegs[nailOf(state).kind === 'pair' ? e.side : 0]!;
        peg.root.getWorldPosition(V).setY(CRATE.top + 0.1);
        if (e.type === 'strike') this.spray(V, e.good ? LOOK.woodLight : LOOK.steel, e.good ? 9 : 5, mine ? 1.2 : 0.7);
        if (mine) this.quake = Math.max(this.quake, e.type === 'fingers' ? 1 : 0.55);
        if (e.type === 'fingers') {
          peg.hand.hurt = 1;
          this.spray(V.setY(CRATE.top + 0.4), LOOK.sore, 14, mine ? 1.2 : 0.7);
          if (man) man.grief = 1;
        }
      }
      if (e.type === 'screw') {
        this.root(post, V).setY(CRATE.top + 0.6);
        this.spray(V, LOOK.brass, 12, mine ? 1.2 : 0.7);
        if (man) man.grief = 1;
        if (mine) this.quake = 1;
      }
    }
  }

  private root(post: Post, to: THREE.Vector3): THREE.Vector3 {
    return post.root.getWorldPosition(to);
  }

  /** Wbite gwoździe zostają na wieku w rządku, tak głęboko, jak weszły. */
  private bank(state: NailState): void {
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    if (state.nail === 0) for (let i = 0; i < PAST; i++) this.past.setMatrixAt(i, dummy.matrix);
    this.past.instanceMatrix.needsUpdate = true;
  }
  private keep(state: NailState): void {
    const n = state.nail;
    const { kind } = nailOf(state);
    state.players.forEach((p, id) => {
      const post = this.posts[id]!;
      const s = post.root.scale.x;
      const tall = NAIL.flush + (1 - depthOf(kind, p)) * 0.26;
      dummy.position.set((n - (RULES.nails - 1) / 2) * 0.115, tall / 2 - 0.02, -0.5).multiplyScalar(s).applyAxisAngle(THREE.Object3D.DEFAULT_UP, post.root.rotation.y).add(post.root.position);
      dummy.rotation.set(p.done === 1 ? 0 : 0.5, n, p.done === 1 ? 0 : 0.35);
      dummy.scale.set(s, kind === 'screw' && p.done === 5 ? 0 : (tall + 0.04) * s, s);
      dummy.updateMatrix();
      this.past.setMatrixAt(n * RULES.maxPlayers + id, dummy.matrix);
    });
    this.past.instanceMatrix.needsUpdate = true;
  }

  private spray(at: THREE.Vector3, color: string, count: number, size: number): void {
    for (let i = 0; i < count; i++) {
      if (this.bits.length >= BITS) this.bits.shift();
      const a = Math.random() * Math.PI * 2;
      const v = 1 + Math.random() * 2.2;
      this.bits.push({ x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * v, vy: 2 + Math.random() * 3, vz: Math.sin(a) * v, life: 0.5 + Math.random() * 0.4, size: (0.035 + Math.random() * 0.05) * size, color: new THREE.Color(color) });
    }
  }

  private project(v: THREE.Vector3): Spot {
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height };
  }
  /** Miejsce na tabliczkę nad czapką. */
  crown(player: number): Spot {
    const man = this.men[player];
    if (!man) return { x: this.size.width / 2, y: this.size.height };
    const [x, z] = this.place(man.angle, CRATE.ring);
    return this.project(V.set(x, 2.42, z));
  }
  /** Własny gwóźdź na ekranie. */
  own(): Spot {
    return this.project(V.set(0, CRATE.top + 0.45, CRATE.own));
  }
  /** Generał pod myszą albo -1. */
  whoAt(x: number, y: number): number {
    let best = -1;
    let near = this.size.height * 0.17;
    this.men.forEach((man, id) => {
      if (!man) return;
      const [mx, mz] = this.place(man.angle, CRATE.ring);
      const spot = this.project(V.set(mx, 1.5, mz));
      const far = Math.hypot(spot.x - x, (spot.y - y) * 0.6);
      if (far < near) [near, best] = [far, id];
    });
    return best;
  }

  render({ state, alpha, time, dt, eye }: Look<NailState>): void {
    const now = state.tick + (state.phase === 'over' ? 0 : alpha);
    this.shown = now;
    this.shownAt = time;
    if (state.phase === 'score' && this.lastTick < state.phaseAt) this.keep(state);
    this.lastTick = state.tick;
    this.thump = Math.max(0, this.thump - dt * 5);
    this.lid.position.y = Math.sin(this.thump * Math.PI) * 0.06;
    this.people(state, time, dt);
    this.posts.forEach((post, id) => this.work(state, post, id, now, time, dt));
    this.animal(state, time, dt);
    this.dust(dt);
    this.shoot(eye, time, dt);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private readonly glances = new Glances();
  private people(state: NailState, time: number, dt: number): void {
    // Przed uderzeniem każdy pilnuje własnego gwoździa, a potem patrzy, komu się nie udało.
    const wait = state.phase === 'wait' || state.phase === 'go';
    const { x: ex, y: ey, z: ez } = this.camera.position;
    const hurt = this.men.findIndex((man) => man && man.grief > 0.3);
    this.glances.update(this.men.map((man) => man?.figure), dt, {
      range: 6, also: this.men.map((man) => ({ x: (man?.root.position.x ?? 0) * 0.6, y: 0.9, z: (man?.root.position.z ?? 0) * 0.6 })),
      eye: { id: this.men.findIndex((man) => !man), x: ex, y: ey, z: ez }, focus: (id) => (wait && !state.players[id]!.done ? this.men.length + id : hurt),
    });
    this.men.forEach((man, id) => {
      if (!man) return;
      const p = state.players[id]!;
      const post = this.posts[id]!;
      for (const key of ['joy', 'grief', 'jolt'] as const) man[key] = Math.max(0, man[key] - dt * { joy: 0.8, grief: 0.9, jolt: 3 }[key]);
      const ready = (state.phase === 'wait' || state.phase === 'go') && !p.done;
      const joy = Math.abs(Math.sin(man.joy * Math.PI * 3)) * Math.min(1, man.joy * 2);
      const blow = Math.exp(-post.swing * 7);
      const [x, z] = this.place(man.angle, CRATE.ring);
      man.root.position.set(x, joy * 0.22 + Math.sin(man.jolt * Math.PI) * 0.12, z);
      man.root.rotation.set((ready ? 0.16 : 0.04) + blow * 0.16 - Math.sin(man.grief * Math.PI) * 0.1, -man.angle * FACE, Math.sin(time / 740 + id * 1.9) * 0.02 + Math.sin(man.grief * 26) * man.grief * 0.09, 'YXZ');
      const mood: Mood | null = man.grief > 0.05 ? 'hurt' : man.joy > 0.05 ? 'joy' : ready ? 'anger' : null;
      man.figure.pose({ mood: mood ? { kind: mood, power: mood === 'anger' ? 0.6 : 1 } : undefined, loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: man.grief > 0.5, stack: [], time: time + id * 370, dt });
    });
  }

  /** Gwoździe, ręce i młotek jednej osoby. */
  private work(state: NailState, post: Post, id: number, now: number, time: number, dt: number): void {
    const p = state.players[id]!;
    const nail = nailOf(state);
    const { kind } = nail;
    const since = now - state.phaseAt;
    const go = state.phase === 'go' || state.phase === 'score';
    const ms = (state.phase === 'score' ? 1e6 : since / TICK);
    const sitting = p.done === 4 && state.phase !== 'score' && state.phase !== 'go';
    post.swing += dt;
    post.pegs.forEach((peg, side) => {
      if (!peg.root.visible) return;
      const mine = kind !== 'pair' || side === nail.side;
      peg.hop = Math.max(0, peg.hop - dt * 5);
      const target = mine && go ? depthOf(kind, p) : 0;
      peg.depth += (target - peg.depth) * (target > peg.depth ? soft(dt, 34) : 1);
      const tall = kind === 'long' ? NAIL.long : NAIL.tall;
      const show = state.phase === 'show' ? ease(since / 18) : 1;
      const y = -(tall - NAIL.flush) * peg.depth + (1 - show) * 0.8;
      const shake = this.thump * 0.05;
      for (const it of [peg.nail, peg.long, peg.screw]) {
        it.position.y = y + Math.sin(peg.hop * Math.PI) * 0.07 + shake;
        // Skrzywiony kiwa się po pierwszym uderzeniu, aż ktoś go dobije.
        const bent = kind === 'bent' && p.hits > 0 && p.done !== 1;
        it.rotation.z = bent ? leanOf(Math.max(0, ms - p.first)) * 0.95 : p.done === 2 && mine ? 0.3 : 0;
      }
      this.hand(state, peg, kind, mine, id, now, ms, dt, tall, y);
    });
    // Szeregowy zamyka oczy, kiedy leci młotek.
    const shut = post.swing < 0.25 || p.done === 2;
    post.helper.shut.visible = shut;
    post.helper.open.visible = !shut;
    post.helper.root.position.y = (this.men[id] ? -0.02 : 0.1) + Math.sin(time / 500 + id) * 0.012 - (p.done === 2 ? 0.06 : 0) - (sitting ? 0.3 : 0);
    // Młotek czeka w górze, spada w trzy klatki i wraca.
    post.hammer.visible = p.trouble !== 1 && !sitting;
    post.slipper.visible = p.trouble === 1 && !sitting;
    const at = kind === 'pair' ? (post.side ? 0.3 : -0.3) : 0;
    const tall = kind === 'long' ? NAIL.long : NAIL.tall;
    const top = NAIL.flush + (tall - NAIL.flush) * (1 - (post.pegs[kind === 'pair' ? post.side : 0]!.depth));
    const t = post.swing;
    const down = t < 0.045 ? t / 0.045 : t < 0.1 ? 1 : 1 - ease((t - 0.1) / 0.24);
    const back = post.bounce && t > 0.045 ? Math.exp(-(t - 0.045) * 7) * 0.9 : 0;
    const idle = state.phase === 'show' ? 1 - ease(since / 30) : p.done || state.phase === 'score' ? 1 : 0;
    const mine = !this.men[id];
    const [px, pz] = mine ? [0.62, 0.7] : [0.4, 0.78];
    const aim = Math.atan2(at * down - px, -pz);
    post.tool.position.set(px, top * down + (1 - down) * ((mine ? -0.05 : 0.18) + (tall - 0.5) * 0.4) + 0.02, pz);
    post.tool.rotation.y = aim * down + (1 - down) * -2.95;
    post.arm.rotation.x = down * (Math.PI / 2 - back) + (1 - down) * (-0.12 + Math.sin(time / 420 + id) * 0.03 - idle * 0.35);
    const reach = post.hammer.visible || post.slipper.visible;
    post.tool.visible = reach;
    // Kto siedzi na zwolnieniu, trzyma rękę przy sobie.
    const { sleeve, shoulder } = post;
    sleeve.position.copy(post.tool.position);
    if (!reach) sleeve.position.lerp(shoulder, 0.6);
    V.copy(shoulder).sub(sleeve.position);
    sleeve.scale.z = V.length();
    sleeve.quaternion.setFromUnitVectors(FORWARD, V.normalize());
  }

  /** Ręka szeregowego: trzyma, udaje, puszcza, a przy długim gwoździu wraca. */
  private hand(state: NailState, peg: Peg, kind: Kind, mine: boolean, id: number, now: number, ms: number, dt: number, tall: number, y: number): void {
    const { hand } = peg;
    const nail = nailOf(state);
    const p = state.players[id]!;
    const since = now - state.phaseAt;
    let away = 0;
    let open = false;
    let slide = 0;
    if (state.phase === 'wait') {
      for (const [at, what] of nail.fakes) {
        const t = since - at;
        // Poprawia chwyt albo zsuwa się po gwoździu, ale dłoń zostaje zamknięta. Otwarta znaczy zawsze: bij.
        if (what === 0 && t >= 0 && t < 14) away = Math.sin((t / 14) * Math.PI) * 0.09;
        if (what === 1 && t >= 0 && t < 16) slide = Math.sin((t / 16) * Math.PI) * -0.12;
      }
    }
    if (state.phase === 'go' || state.phase === 'score') {
      if (mine) {
        away = clamp(ms / 110) * 1.05;
        open = ms > 12;
        for (const [from, to] of nail.backs) {
          const near = ease((ms - from + RULES.long.reach) / RULES.long.reach) * (1 - clamp((ms - to) / 110));
          if (ms < to + 110 && near > 0) [away, open] = [1.05 * (1 - near), near < 0.86];
        }
      } else if (p.done && state.phase === 'score') [away, open] = [ease(since / 30) * 1.05, true];
    }
    hand.hurt = Math.max(0, hand.hurt - dt * 0.55);
    const sore = p.done === 2 ? Math.max(hand.hurt, 0.01) : hand.hurt > 0.25 ? hand.hurt : 0;
    if (sore) [away, open] = [0.42 + Math.sin(hand.hurt * 40) * 0.08 * hand.hurt, true];
    hand.away += (away - hand.away) * (dt ? Math.min(1, soft(dt, 70)) : 1);
    hand.grip.visible = !open && !sore;
    hand.open.visible = open && !sore;
    hand.sore.visible = sore > 0;
    hand.sore.scale.setScalar(1 + Math.max(0, Math.sin(now / 5)) * 0.14 * Math.min(1, hand.hurt * 2) + 0.12);
    const turn = hand.root.rotation.y;
    const lift = Math.max(tall - 0.27, 0.2) + slide + (sore ? 0.28 : 0) + (kind === 'long' ? -0.1 : 0);
    hand.root.position.set(-Math.cos(turn) * hand.away * 0.75, Math.max(0.2, lift + Math.min(0, y)) + (y > 0 ? y : 0) + hand.away * 0.12 + Math.sin(peg.hop * Math.PI) * 0.07, Math.sin(turn) * hand.away * 0.75);
    hand.root.rotation.z = Math.sin(now / 31 + id) * 0.012 + hand.away * 0.1;
  }

  /** Gęś: wygląda z dziury, puka dziobem, a po ostatnim gwoździu wystawia głowę i się drze. */
  private animal(state: NailState, time: number, dt: number): void {
    this.peekFor = Math.max(0, this.peekFor - dt);
    this.peek += ((this.peekFor > 0 ? 1 : 0) - this.peek) * soft(dt, 16);
    const idle = state.phase === 'show' ? 0.2 : 0;
    this.goose.position.set(0, CRATE.top - 0.95 + Math.max(this.peek, idle) * 0.86, -0.25);
    this.goose.rotation.set(Math.sin(time / 90) * 0.06 * this.peek, Math.sin(time / 600) * 0.7, Math.sin(time / 130) * 0.09 * this.peek);
    this.goose.visible = this.peek > 0.02 || idle > 0;
    // Po ostatnim gwoździu wychodzi cała i drze się na wszystkich.
    const free = state.nail === RULES.nails - 1 && (state.phase === 'score' || state.phase === 'over') ? this.peek : 0;
    this.goose.scale.setScalar(1 + free * 0.42);
    this.goose.position.y += free * 0.12 + Math.abs(Math.sin(time / 110)) * free * 0.12;
    this.goose.rotation.y += Math.sin(time / 260) * free * 0.8;
  }

  private dust(dt: number): void {
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]!;
      b.life -= dt;
      b.vy -= 13 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (b.life <= 0) this.bits.splice(i, 1);
    }
    this.bits.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.x * 9, b.y * 9, b.z * 9);
      dummy.scale.setScalar(b.size * Math.min(1, b.life * 4));
      dummy.updateMatrix();
      this.bitMesh.setMatrixAt(i, dummy.matrix);
      this.bitMesh.setColorAt(i, b.color);
    });
    this.bitMesh.count = this.bits.length;
    this.bitMesh.instanceMatrix.needsUpdate = true;
    if (this.bitMesh.instanceColor) this.bitMesh.instanceColor.needsUpdate = true;
  }

  private shoot(eye: number, time: number, dt: number): void {
    const { camera } = this;
    const { width, height } = this.size;
    this.quake *= Math.exp(-dt * 7);
    const shake = this.calm ? this.quake * 0.25 : this.quake;
    camera.fov = Math.min(62, Math.max(FOV, (FOV * 1.62) / (width / height)));
    camera.aspect = width / height;
    camera.clearViewOffset();
    const sway = eye < 0 ? Math.sin(time / 5000) * 0.6 : 0;
    camera.position.set(sway + Math.sin(time / 19) * shake * 0.09, 3.0 + Math.sin(time / 15) * shake * 0.09, 5.3);
    camera.lookAt(sway * 0.3, 1.2, -0.35);
    camera.rotateZ(Math.sin(time / 23) * shake * 0.035);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}
