import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import type { Look } from '../../game/shell.ts';
import { Beams, Bits } from '../../scrap/ui/bits.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Glances } from '../../ui/gaze.ts';
import { group } from '../../ui/kit.ts';
import { joyPose } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { LOOK, SIZE } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { appleIs, margin, wheelsFor } from '../sim/cyrk.ts';
import type { CyrkState, GameEvent } from '../sim/types.ts';
import { aimModel, balloonModel, boardModel, EYE, fingerModel, heldModel, knifeModel, onWheel, plasterModel, standModel, STEP, tentModel, type Victim, victimModel } from './models.ts';
import { dreadPose, DUST, GUILT, throwerPose } from './poses.ts';

export type Spot = { x: number; y: number; on: boolean };
type Stage = {
  root: THREE.Group;
  /** To, co się kręci. */
  disc: THREE.Group;
  victim: Victim;
  knives: Map<number, THREE.Object3D>;
  /** Noże wbite w szeregowego i plastry po nich. */
  hurt: THREE.Object3D[];
  plasters: THREE.Object3D[];
  balloons: THREE.Object3D[];
  aim: ReturnType<typeof aimModel>;
  /** Kiedy szeregowy się przestraszył i kiedy oberwał. */
  scare: number;
  /** Gdzie wbił się nóż, który go przestraszył: od -180 do 180 stopni od głowy. */
  scaredAt: number;
  pain: number;
};
type Man = { figure: Figure; held: THREE.Group; spot: THREE.Vector3; joy: number; finger: THREE.Group; /** Jak wysoko jest ręka z nożem, od 0 do 1. */ ready: number; /** Kiedy rzucił, wbił w punkt i trafił szeregowego. */ threw: number; proud: number; guilty: number };
type Landing = Extract<GameEvent, { type: 'stick' | 'split' | 'clash' | 'ouch' }>;
/** Nóż w locie. `end` pojawia się, gdy wiadomo, co z tego wyszło. */
type Flying = { mesh: THREE.Object3D; from: THREE.Vector3; stage: number; at: number; since: number; by: number; end: (() => void) | null };
/** Odbity albo wybity, spada na trociny. */
type Loose = { mesh: THREE.Object3D; speed: THREE.Vector3; spin: number; left: number };

const RAD = Math.PI / 180;
const FOV = 40;
const FLY = 3;
/** Przód deski i pochylenie wbitego noża w stronę widza. */
const [FACE, LEAN] = [0.02, 0.5];
const V = new THREE.Vector3();
/** Kąt od głowy szeregowego: od -180 do 180, a dodatni to jego lewa strona na obrazie z prawej. */
const turned = (at: number) => ((((at + 180) % 360) + 360) % 360) - 180;
/** Gdzie stoją kolejne osoby przy kole. Pierwsze miejsce jest dla własnego generała, drugi rząd stoi na podeście. */
const PLACES: readonly (readonly [x: number, y: number, z: number])[] = [
  [-2.75, 0, 3], [2.75, 0, 2.9], [-4.1, 0, 2.15], [4.1, 0, 2.15], [-3.3, STEP, 0.62], [3.3, STEP, 0.62], [-4.85, STEP, 0.62], [4.85, STEP, 0.62],
];

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 120);
  private readonly sun = new THREE.DirectionalLight('#ffe2b8', 2.5);
  private readonly sky = new THREE.HemisphereLight('#ffe8d0', '#7a5040', 1.5);
  private readonly bits = new Bits();
  private readonly beams = new Beams();
  private readonly glances = new Glances();
  private readonly tent = tentModel();
  private readonly models = new Map<string, THREE.Group>();
  private stages: Stage[] = [];
  private men: Man[] = [];
  private flying: Flying[] = [];
  private loose: Loose[] = [];
  private cast: readonly number[] = [];
  private me = 0;
  private mine = 0;
  private round = -1;
  /** Punkty przed tym numerem. */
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
    Object.assign(this.sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -3, near: 1, far: 34 });
    this.sun.position.set(-3.5, 11, 12);
    this.sun.target.position.set(0, 1.5, 0);
    this.quality = new Quality(this.renderer, [this.sun]);
    this.scene.background = new THREE.Color('#2a1512');
    this.scene.add(this.sun, this.sun.target, this.sky, this.bits.mesh, this.beams.root, this.tent.root, ...this.tent.crowd, this.tent.lamps);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  private knife(player: number): THREE.Group {
    const color = GENERALS[this.cast[player]!]!.uniform;
    const own = player === this.me;
    const key = `${color}${own}`;
    if (!this.models.has(key)) this.models.set(key, knifeModel(color, own));
    return this.models.get(key)!.clone();
  }

  reset(cast: readonly number[], state: CyrkState, human: number): void {
    this.art.refresh();
    for (const man of this.men) this.scene.remove(man.figure.root);
    for (const stage of this.stages) this.scene.remove(stage.root);
    for (const one of [...this.flying, ...this.loose]) this.scene.remove(one.mesh);
    this.flying = [];
    this.loose = [];
    this.models.clear();
    this.cast = cast;
    this.me = human;
    this.men = cast.map((general) => {
      const figure = new Figure(this.art, general, false);
      const held = heldModel(GENERALS[general]!.uniform);
      figure.root.add(held);
      const finger = fingerModel(GENERALS[general]!.gloves ?? '#f3eadb');
      figure.palms[0].add(finger);
      this.scene.add(figure.root);
      return { figure, held, finger, spot: new THREE.Vector3(), joy: 0, ready: 1, threw: -999, proud: -999, guilty: -999 };
    });
    this.stages = Array.from({ length: wheelsFor(cast.length) }, () => {
      const victim = victimModel();
      const disc = group(boardModel(), victim.root);
      disc.position.y = SIZE.hub;
      const aim = aimModel();
      aim.root.position.y += SIZE.hub;
      const root = group(standModel(), disc, aim.root);
      this.scene.add(root);
      return { root, disc, victim, knives: new Map(), hurt: [], plasters: [], balloons: [], aim, scare: -999, scaredAt: 0, pain: -999 };
    });
    this.round = -1;
    this.was = [];
    this.quake = 0;
    this.bits.clear();
    this.glances.reset();
    this.arrange(state);
  }

  /** Nowy numer: czyste deski, a przy dwóch kołach inni ludzie przy każdym. Własne koło jest zawsze na środku. */
  private arrange(state: CyrkState): void {
    this.round = state.round;
    this.mine = state.players[Math.max(0, this.me)]!.wheel;
    for (const one of this.flying) this.scene.remove(one.mesh);
    this.flying = [];
    this.stages.forEach((stage, w) => {
      for (const o of [...stage.knives.values(), ...stage.hurt, ...stage.balloons]) o.removeFromParent();
      stage.knives.clear();
      stage.hurt = [];
      stage.balloons = state.wheels[w]!.balloons.map((b, i) => {
        const mesh = balloonModel(LOOK.balloons[i % LOOK.balloons.length]!);
        mesh.position.set(...onWheel(b.at, SIZE.knife + 0.1, FACE));
        mesh.rotation.z = -b.at * RAD;
        stage.disc.add(mesh);
        return mesh;
      });
      const own = w === this.mine;
      stage.root.position.set(own ? 0 : 6.6, own ? 0 : 1.7, own ? 0 : -5.4);
      stage.aim.root.visible = own && this.me >= 0;
      const ids = state.players.flatMap((p, id) => (p.wheel === w ? [id] : []));
      ids.sort((a, b) => Number(b === this.me) - Number(a === this.me) || a - b);
      ids.forEach((id, i) => this.men[id]!.spot.set(...PLACES[i]!).add(stage.root.position));
    });
  }

  /** Miejsce na desce, tam gdzie jest teraz. */
  private where(stage: Stage, at: number, r: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    return stage.disc.localToWorld(out.set(...onWheel(at, r, z)));
  }
  private stickIn(mesh: THREE.Object3D, at: number, lean = LEAN, z = FACE): THREE.Object3D {
    mesh.rotation.set(lean, 0, -at * RAD, 'ZXY');
    mesh.position.set(...onWheel(at, SIZE.knife, z));
    return mesh;
  }

  onEvents(events: readonly GameEvent[], state: CyrkState, human: number): void {
    if (state.round !== this.round) this.arrange(state);
    for (const e of events) {
      if (e.type === 'score') {
        // Cieszy się ta połowa, której numer wyszedł lepiej.
        const gains = state.players.map((p, id) => p.points - (this.was[id] ?? 0));
        const good = Math.max(1, [...gains].sort((a, b) => b - a)[gains.length >> 1]!);
        gains.forEach((gain, id) => (this.men[id]!.joy = gain >= good ? 2.6 : 0));
        this.was = state.players.map((p) => p.points);
      }
      if (!('at' in e)) continue;
      if (e.type === 'toss') {
        const man = this.men[e.player]!;
        man.threw = state.tick;
        man.proud = man.guilty = -999;
        const mesh = this.knife(e.player);
        this.scene.add(mesh);
        this.flying.push({ mesh, from: man.spot.clone().add(V.set(0, 1.8, 0.1)), stage: e.wheel, at: e.at, since: state.tick, by: e.player, end: null });
        continue;
      }
      // W sieci skutek przychodzi chwilę po rzucie, czasem już po tym, jak nóż doleciał.
      const flying = this.flying.find((one) => one.by === e.player && !one.end);
      const end = () => this.land(e, state, human);
      if (flying) flying.end = end;
      else end();
    }
  }

  /** Nóż doleciał: co się stało na desce. */
  private land(e: Landing, state: CyrkState, human: number): void {
    const { bits } = this;
    const stage = this.stages[e.wheel]!;
    const man = this.men[e.player]!;
    const { figure } = man;
    const loud = e.wheel === this.mine ? 1 : 0.5;
    const goal = this.where(stage, e.at, SIZE.knife, 0.15, V);
    if (e.type === 'ouch') {
      const at = margin(e.at);
      const knife = this.stickIn(this.knife(e.player), e.at, 0.9, at.part === 'head' ? 0.42 : 0.34);
      stage.disc.add(knife);
      stage.hurt.push(knife);
      const plaster = plasterModel();
      plaster.position.set(...onWheel(e.at, SIZE.knife - 0.16, at.part === 'head' ? 0.5 : 0.39));
      stage.disc.add(plaster);
      stage.plasters.push(plaster);
      if (stage.plasters.length > 12) stage.plasters.shift()!.removeFromParent();
      stage.pain = state.tick;
      bits.burst(goal, 20 * loud, 4, LOOK.blood, { from: 0.11, to: 0.03, life: 0.7, up: 1 });
      if (e.player === human) this.quake = 1;
      man.guilty = state.tick;
      figure.feel('fear', 0.35);
      return;
    }
    if (e.type === 'clash') {
      bits.burst(goal, 12 * loud, 5, LOOK.spark, { from: 0.08, to: 0.01, life: 0.35 });
      figure.feel('anger', 1);
      this.drop(this.knife(e.player), goal);
      return;
    }
    bits.burst(goal, 7 * loud, 2.6, LOOK.chips, { from: 0.07, to: 0.02, life: 0.45, up: 0.9 });
    if (margin(e.at).far < RULES.near[1].within) {
      stage.scare = state.tick;
      stage.scaredAt = turned(e.at);
    }
    if (e.points >= 5) {
      figure.feel('joy', 1.2);
      man.proud = state.tick;
    }
    if (e.type === 'split') {
      bits.burst(goal, 16 * loud, 6, LOOK.spark, { from: 0.1, to: 0.01, life: 0.4 });
      bits.burst(goal, 10 * loud, 4, LOOK.chips, { from: 0.09, to: 0.02, life: 0.6, up: 1 });
      this.men[e.victim]!.figure.feel('anger', 1.3);
      this.drop(this.knife(e.victim), goal);
    } else if (e.what === 'apple') {
      this.drop(this.knife(e.player), goal);
      bits.burst(this.where(stage, 0, SIZE.knife, 0.5, V), 22, 4.5, ['#fff3d0', LOOK.apple, '#fff3d0'], { from: 0.11, to: 0.03, life: 0.7, up: 1 });
    } else if (e.what === 'balloon') {
      const i = state.wheels[e.wheel]!.balloons.findIndex((b) => b.by === e.player && Math.abs(b.at - e.at) <= RULES.balloons.half);
      bits.burst(goal, 18, 5, [LOOK.balloons[Math.max(0, i) % LOOK.balloons.length]!, LOOK.white], { from: 0.1, to: 0.02, life: 0.5, up: 0.8 });
    }
  }

  /** Nóż, który nie siedzi w desce, leci w bok i spada na trociny. */
  private drop(mesh: THREE.Object3D, from: THREE.Vector3): void {
    mesh.position.copy(from);
    this.scene.add(mesh);
    this.loose.push({ mesh, speed: new THREE.Vector3((Math.random() - 0.5) * 5, 2.5 + Math.random() * 2, 2.2 + Math.random() * 1.5), spin: 14 * (Math.random() < 0.5 ? -1 : 1), left: 1.5 });
    if (this.loose.length > 14) this.scene.remove(this.loose.shift()!.mesh);
  }

  private project(v: THREE.Vector3): Spot {
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height, on: v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.05 };
  }
  /** Nad czapką. */
  crown(id: number): Spot {
    return this.project(V.copy(this.men[id]!.spot).add({ x: 0, y: 2.5, z: 0 }));
  }
  /** Przy złotej strzałce, po prawej: tu wyskakują punkty. */
  mark(): Spot {
    return this.project(V.set(0.42, SIZE.hub - SIZE.knife - 0.35, 0.5));
  }
  /** Z której strony ekranu stoi ta osoba, dla dźwięku. */
  side(id: number): number {
    return Math.max(-0.8, Math.min(0.8, (this.men[id]?.spot.x ?? 0) / 6));
  }

  render({ state, alpha, time, dt, eye }: Look<CyrkState>): void {
    if (!this.stages.length) return;
    if (state.round !== this.round) this.arrange(state);
    const tick = state.tick + (state.phase === 'over' ? 0 : alpha);
    this.stages.forEach((stage, w) => this.spin(stage, state, w, tick, alpha, time));
    for (const stage of this.stages) stage.root.updateWorldMatrix(true, true);
    this.beams.start(this.camera.position);
    this.fly(tick, dt);
    this.beams.end();
    this.glances.update(this.men.map((man) => man.figure), dt, {
      range: 30, also: [...this.stages.map((stage) => new THREE.Vector3(0, SIZE.hub, 0).add(stage.root.position)), this.camera.position],
      focus: (id) => this.men.length + (state.phase === 'throw' || state.phase === 'intro' ? state.players[id]!.wheel : this.stages.length),
    });
    // Winny nie patrzy na koło, tylko w sufit.
    for (const man of this.men) if (tick - man.guilty < GUILT * 60) man.figure.look = null;
    this.men.forEach((_, id) => this.paint(state, id, tick, time, dt));
    // Widownia podskakuje, gdy jest na co patrzeć.
    const hot = state.phase === 'show' ? 1 : 0.25;
    this.tent.crowd.forEach((row, i) => (row.position.y = this.calm ? 0 : Math.abs(Math.sin(time / 190 + i * 2.1)) * 0.11 * hot));
    this.film(time, dt, eye);
    this.bits.draw(dt, this.camera.position);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private spin(stage: Stage, state: CyrkState, w: number, tick: number, alpha: number, time: number): void {
    const wheel = state.wheels[w]!;
    const { victim } = stage;
    stage.disc.rotation.z = -(wheel.angle + (state.phase === 'over' ? 0 : wheel.speed * alpha)) * RAD;
    // Noże na desce biorą się ze stanu gry, a nie ze zdarzeń, więc po utracie pakietu i tak się zgadzają.
    const seen = new Set<number>();
    wheel.knives.forEach((knife) => {
      const key = knife.tick * 32 + knife.by;
      seen.add(key);
      if (stage.knives.has(key)) return;
      const mesh = this.stickIn(this.knife(knife.by), knife.at);
      mesh.visible = false;
      stage.disc.add(mesh);
      stage.knives.set(key, mesh);
    });
    for (const [key, mesh] of stage.knives) {
      if (!seen.has(key)) {
        mesh.removeFromParent();
        stage.knives.delete(key);
      } else {
        const since = tick - Math.floor(key / 32);
        mesh.visible = since >= FLY;
        mesh.rotation.x = LEAN + (this.calm || since > 24 ? 0 : Math.sin(since * 1.9) * 0.16 * Math.max(0, 1 - (since - FLY) / 20));
      }
    }
    stage.balloons.forEach((mesh, i) => (mesh.visible = (wheel.balloons[i]?.by ?? 0) < 0));
    victim.apple.visible = appleIs(state, wheel);

    const [scare, pain] = [tick - stage.scare, tick - stage.pain];
    const hurting = pain >= FLY && pain < 46;
    const scared = scare >= 0 && scare < 26;
    victim.shut.visible = hurting || (scared && scare < 8) || (time % 3100 < 110);
    victim.open.visible = !victim.shut.visible;
    victim.yell.visible = !victim.apple.visible && (hurting || scared);
    victim.grin.visible = !victim.apple.visible && !victim.yell.visible;
    const shake = this.calm ? 0 : hurting ? 1 - pain / 46 : scared ? 0.5 * (1 - scare / 26) : 0;
    victim.head.rotation.z = Math.sin(time / 21) * 0.22 * shake;
    victim.helmet.position.y = Math.abs(Math.sin(time / 33)) * 0.07 * shake;

    const beside = wheel.knives.map((knife) => ({ at: turned(knife.at), since: tick - knife.tick - FLY })).filter((k) => Math.abs(k.at) < 32 && k.since >= 0);
    const dread = dreadPose(beside, { since: scare < 999 ? scare : -1, at: stage.scaredAt }, victim.apple.visible, time / 1000, this.calm);
    victim.pupils.forEach((pupil, i) => pupil.position.set((i ? 1 : -1) * EYE.x + dread.eyes[i]![0] * 0.055, EYE.y + dread.eyes[i]![1] * 0.05, EYE.z));
    victim.open.scale.x = dread.bulge;
    victim.hungry.visible = victim.apple.visible;
    victim.tongue.scale.setScalar(0.8 + 0.7 * dread.lick);
    victim.tongue.rotation.x = 0.5 - 0.9 * dread.lick;
    victim.toes.forEach((toes, i) => (toes.rotation.x = -1.5 * dread.toes[i]!));
    // Ślina kapie na ziemię, a nie w stronę stóp, więc nie kręci się z kołem.
    victim.drool.visible = dread.drool >= 0;
    const fall = 0.75 * dread.drool ** 2;
    const down = -stage.disc.rotation.z - victim.head.rotation.z;
    victim.drool.position.set(0.12 + Math.sin(down) * fall, -0.27 - Math.cos(down) * fall, 0.38);
    victim.drool.rotation.z = down;
    victim.drool.scale.setScalar(0.5 + 0.7 * Math.min(1, dread.drool * 3));

    const me = state.players[this.me];
    if (w !== this.mine || !me) return;
    const ready = me.left > 0 && state.tick >= me.readyAt && state.phase === 'throw';
    (stage.aim.arrow.material as THREE.MeshBasicMaterial).color.set(ready ? LOOK.gold : '#8c8378');
    (stage.aim.line.material as THREE.MeshBasicMaterial).opacity = ready ? 0.85 : 0.3;
    stage.aim.root.visible = state.phase === 'throw' || state.phase === 'intro';
    stage.aim.arrow.scale.setScalar(ready && !this.calm ? 1 + Math.sin(time / 130) * 0.05 : 1);
  }

  private fly(tick: number, dt: number): void {
    this.flying = this.flying.filter((one) => {
      const k = (tick - one.since) / FLY;
      const stage = this.stages[one.stage]!;
      const goal = this.where(stage, one.at, SIZE.knife, FACE, new THREE.Vector3());
      const now = one.from.clone().lerp(goal, Math.max(0, Math.min(1, k)));
      one.mesh.position.copy(now);
      if (k < 1) {
        one.mesh.lookAt(goal);
        one.mesh.rotateX(-Math.PI / 2);
        this.beams.line(one.from.clone().lerp(goal, Math.max(0, k - 0.5)), now, 0.03, LOOK.white);
        return true;
      }
      if (!one.end && k < 12) return true;
      this.scene.remove(one.mesh);
      one.end?.();
      return false;
    });
    this.loose = this.loose.filter((one) => {
      one.left -= dt;
      const { mesh, speed } = one;
      if (mesh.position.y > 0.08) {
        speed.y -= 13 * dt;
        mesh.position.addScaledVector(speed, dt);
        mesh.rotation.x += one.spin * dt;
      } else {
        mesh.position.y = 0.07;
        mesh.rotation.x = Math.PI / 2;
      }
      if (one.left > 0) return true;
      this.scene.remove(mesh);
      return false;
    });
  }

  private paint(state: CyrkState, id: number, tick: number, time: number, dt: number): void {
    const man = this.men[id]!;
    const p = state.players[id]!;
    const { figure, held, spot } = man;
    const stage = this.stages[p.wheel]!;
    man.joy = Math.max(0, man.joy - dt);
    const showing = state.phase === 'show' || state.phase === 'over';
    const best = Math.max(...state.players.map((one) => one.points + one.round));
    const glad = (state.phase === 'over' && p.points + p.round === best) || (state.phase === 'show' && man.joy > 0);
    const joy = glad ? joyPose(id, time / 1000 + id, this.calm) : null;
    const armed = !showing && p.left > 0 && tick >= p.readyAt - 8;
    const turn = Math.atan2(stage.root.position.x - spot.x, stage.root.position.z - spot.z);
    figure.root.position.copy(spot);
    // W przerwie wszyscy odwracają się do widowni, a przy rzucaniu stoją bokiem, żeby było widać twarze.
    const face = showing ? turn * 0.25 : turn > 0 ? turn - 0.5 : turn + 0.5;
    figure.root.rotation.y = joy ? joy.spin : face;
    man.ready += ((!showing && p.left > 0 ? 1 : 0) - man.ready) * (1 - Math.exp(-dt * 12));
    const past = (from: number, long: number) => (tick >= from && tick - from < long * 60 ? (tick - from) / 60 : -1);
    const guilt = past(man.guilty, GUILT);
    const act = throwerPose({ ready: man.ready, thrown: past(man.threw, 0.5), dust: past(man.proud, DUST), guilt, side: turn - face, seconds: time / 1000 + id * 0.7 }, this.calm);
    const pose = joy ?? act;
    figure.pose({
      loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time: time + id * 370, dt, calm: this.calm,
      hands: pose.hands, body: pose.body, legs: pose.legs, wink: joy || showing ? 0 : act.wink,
      mood: glad ? { kind: 'joy' } : armed ? { kind: 'anger', power: 0.45 } : undefined,
    });
    // Nóż chowa razem z ręką za plecami.
    held.visible = armed && guilt < 0;
    if (held.visible) figure.wield(held, act.way, undefined, null, act.hand);
    man.finger.visible = !joy && act.point > 0;
    figure.palms[act.hand].add(man.finger);
    man.finger.rotation.y = turn - face;
    if (joy) figure.root.position.y += joy.hop;
  }

  private film(time: number, dt: number, eye: number): void {
    const { camera, size } = this;
    this.quake *= Math.exp(-dt * 6);
    const shake = this.calm ? 0 : this.quake;
    const sway = eye < 0 && !this.calm ? Math.sin(time / 5000) * 0.35 : 0;
    camera.aspect = size.width / size.height;
    camera.fov = Math.min(62, Math.max(FOV, (FOV * 1.62) / camera.aspect));
    const far = 9.5;
    camera.position.set(Math.sin(sway) * far + Math.sin(time / 17) * shake * 0.1, 2.5 + Math.sin(time / 13) * shake * 0.1, Math.cos(sway) * far);
    camera.rotation.set(-0.012, sway, 0, 'YXZ');
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}
