import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import type { Look } from '../../game/shell.ts';
import { Bits } from '../../scrap/ui/bits.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Glances } from '../../ui/gaze.ts';
import { horizon, skyOf } from '../../ui/horizon.ts';
import { bake, put, tube } from '../../ui/kit.ts';
import { Quality } from '../../ui/quality.ts';
import { FIELD, HILL, INDOOR, LANE, LOOK, PIT, TOWER } from '../data/look.ts';
import { BIKE, DIVE, FENCE, HAMMER, HORSE, SKI, type SportKey, SWIM, VAULT, WALK, WAY } from '../data/rules.ts';
import { clockOf, sportOf } from '../sim/olimpiada.ts';
import { judgeOf } from '../sim/sports.ts';
import type { Body, GameEvent, OlimpiadaState, Player } from '../sim/types.ts';
import { bendPole, CHAIN, giveMedal, GRIP, type Hold, holdProp, POLE, suit, type Suit, trailRibbon } from './costumes.ts';
import { bikePose, divePose, faceOf, fencePose, fenceWay, type Look as Face, hammerPose, hammerSpin, HANG, horsePose, liftPose, lostPose, medalPose, type Move, ribbonPose, ribbonWay, skiPose, sprintPose, swimPose, vaultPose, walkPose } from './poses.ts';
import { dummyModel, hillAt, hillSlope, judgeModel, plaza, PODIUM, privateModel, RAIL, railModel, roadAt, roadSlope, type Scenery, scenery, seatsOf } from './sets.ts';

export type Spot = { x: number; y: number; on: boolean };
/** Jedna klatka jednej osoby: poza, mina, sprzęt i miejsce. `yaw` to dokąd patrzy, a `spin` obrót wokół środka ciała do przodu. */
type Loose = Partial<Move> & Pick<Move, 'up' | 'pitch' | 'roll'>;
type Shot = { move: Loose; face?: Face; hold?: Hold; x: number; y: number; z: number; yaw: number; spin?: number; gone?: boolean; tangled?: number; hidden?: boolean };
type Man = {
  figure: Figure;
  general: number;
  worn: Suit | null;
  medal: { off(): void } | null;
  /** Numer toru: własny to zero, najbliżej kamery. */
  lane: number;
  gait: number;
  tuck: number;
  rails: Set<number>;
  /** Kiedy stanęło się coś na widoku: lądowanie kotła, chlapnięcie. */
  splashed: number;
  /** Gdzie naprawdę jest teraz na obrazku. */
  at: THREE.Vector3;
  /** Kukły i szeregowi: po dwóch na zmianę, a pod każdym kij, na którym wyjeżdża. */
  dummies: THREE.Group[];
  poles: THREE.Mesh[];
  mark: THREE.Group;
};

const FOV = 38;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };
/** Środek ciała nad podeszwami. Wokół niego kręcą się salta i upadki. */
const CENTRE = 0.95;
const FRONT = Math.PI / 2;
/** Biegnący jest lekko zwrócony do kamery, żeby było widać, jak się męczy. */
const TURNED = FRONT - 0.42;
const TAU = Math.PI * 2;
const [V, W, ONE] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(1, 1, 1)];
const [E3, Q, M] = [new THREE.Euler(), new THREE.Quaternion(), new THREE.Matrix4()];
const STILL: Loose = { up: 0, pitch: 0, roll: 0 };
const ON_STAGE: ReadonlySet<SportKey> = new Set(['lift', 'ribbon', 'fence']);
/** Ile ticków po fakcie coś jeszcze widać, od 1 do 0. */
const fresh = (t: number, at: number, long: number): number => clamp(1 - (t - at) / long);
const bump = (t: number, at: number, long: number): number => (t < at || t > at + long ? 0 : Math.sin((Math.PI * (t - at)) / long));
const seconds = (ticks: number): number => ticks / 60;
/** Gdzie ląduje kocioł: metry z zasad są na obrazku ściśnięte. */
const thrownTo = (metres: number): number => metres * FIELD;
/** Długość lotu narciarza według tego, co już wiadomo. */
const jumpOf = (body: Body, since: number): number => (SKI.low + SKI.kick * body.v + SKI.calm * (1 - clamp(body.x / Math.max(1, since)))) * HILL.scale;

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 900);
  private readonly sun = new THREE.DirectionalLight('#fff3d8', 2.9);
  private readonly sky = new THREE.HemisphereLight('#cfe6ff', '#8a9a5c', 1.5);
  private readonly far = horizon(LOOK.sky);
  private readonly bits = new Bits();
  private readonly glances = new Glances();
  private readonly plaza = plaza();
  private readonly judge = judgeModel();
  private readonly rails: THREE.InstancedMesh;
  private readonly sand: THREE.BufferGeometry;
  private readonly stick = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1, 8).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: LOOK.steelDark }));
  /** Gdzie na obrazku są teraz własne kukły i szeregowi. */
  /** Pokaz przed konkurencją: rysuje się to, a nie prawdziwy stan. */
  private demo: OlimpiadaState | null = null;
  private marks: { spot: number; x: number; y: number; r: number }[] = [];
  private place: { key: string; set: Scenery } | null = null;
  private men: Man[] = [];
  private seats: ReturnType<typeof seatsOf> = [];
  private me = 0;
  private dressed = '';
  private cheer = 0;
  private quake = 0;
  private gaze = { at: new THREE.Vector3(), fresh: true };
  size = { width: 1, height: 1 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.05;
    Object.assign(this.sun.shadow.camera, { left: -15, right: 15, top: 13, bottom: -9, near: 1, far: 70 });
    this.quality = new Quality(this.renderer, [this.sun]);
    this.scene.background = skyOf(LOOK.sky);
    this.scene.fog = new THREE.Fog(LOOK.sky.haze, 90, 380);
    const rail = railModel();
    this.rails = new THREE.InstancedMesh(rail.geometry, rail.material as THREE.Material, 16 * HORSE.rails * 2);
    this.rails.castShadow = true;
    this.rails.frustumCulled = false;
    this.sand = bake(put(tube(0.09, 0.02, 0.5, LOOK.red, 'matte', 6), 0, 0.25, 0), { only: 'matte' }).children.map((c) => (c as THREE.Mesh).geometry)[0]!;
    this.scene.add(this.sun, this.sun.target, this.sky, this.far, this.bits.mesh, this.plaza.root, this.judge.root, this.rails);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  reset(cast: readonly number[], _state: OlimpiadaState, human: number): void {
    this.art.refresh();
    for (const man of this.men) this.strip(man, true);
    this.me = Math.max(0, human);
    this.seats = seatsOf(cast.length, this.me);
    let lane = 1;
    this.men = cast.map((general, id) => {
      const figure = new Figure(this.art, general, false);
      const mark = new THREE.Group();
      mark.add(new THREE.Mesh(this.sand, new THREE.MeshLambertMaterial({ color: GENERALS[general]!.uniform })));
      mark.scale.setScalar(1.8);
      mark.visible = false;
      this.scene.add(figure.root, mark);
      return { figure, general, worn: null, medal: null, lane: id === this.me ? 0 : lane++, gait: id * 0.37, tuck: 0, rails: new Set(), splashed: -1, at: new THREE.Vector3(), dummies: [], poles: [], mark };
    });
    this.dressed = '';
    this.gaze.fresh = true;
    this.cheer = this.quake = 0;
    this.bits.clear();
    this.glances.reset();
  }
  private strip(man: Man, whole = false): void {
    man.medal?.off();
    man.worn?.prop?.removeFromParent();
    man.worn?.off();
    for (const one of [...man.dummies, ...man.poles]) one.removeFromParent();
    Object.assign(man, { medal: null, worn: null, dummies: [], poles: [] });
    if (whole) this.scene.remove(man.figure.root, man.mark);
  }

  /** Nowa konkurencja: wszyscy się przebierają, a tor buduje się, zanim ktoś na nim stanie. */
  private dress(state: OlimpiadaState): void {
    const sport = sportOf(state);
    const key = `${state.round} ${sport} ${state.course.length} ${state.course[0] ?? ''}`;
    if (key === this.dressed) return;
    this.dressed = key;
    this.men.forEach((man, id) => {
      this.strip(man);
      man.worn = suit(man.figure, man.general, sport, id);
      if (man.worn.prop) this.scene.add(man.worn.prop);
      man.rails.clear();
      man.splashed = -1;
      man.mark.visible = false;
      if (sport === 'fence') {
        man.dummies = [dummyModel(), dummyModel(), privateModel(-1), privateModel(1)];
        man.poles = man.dummies.map(() => new THREE.Mesh(this.stick.geometry, this.stick.material));
        this.scene.add(...man.dummies, ...man.poles);
      }
    });
    if (this.place) this.scene.remove(this.place.set.root);
    this.place = null;
    if (!ON_STAGE.has(sport)) {
      const set = scenery(sport, this.men.length, state.course);
      this.place = { key, set };
      this.scene.add(set.root);
    }
  }

  onEvents(events: readonly GameEvent[], state: OlimpiadaState, human: number): void {
    const { bits } = this;
    for (const e of events) {
      if (e.type === 'round' || e.type === 'go' || e.type === 'score') this.gaze.fresh = true;
      if (e.type === 'score') {
        this.cheer = 1;
        this.men.forEach((man, id) => {
          const place = state.players[id]!.places.at(-1)!;
          if (place <= 3 && state.players[id]!.gain) man.medal = giveMedal(man.figure, man.general, place as 1 | 2 | 3);
        });
        for (let i = 0; i < 90; i++) bits.add(V.set((Math.random() - 0.5) * 14, 7 + Math.random() * 4, (Math.random() - 0.5) * 6), [(Math.random() - 0.5) * 2, -0.5, (Math.random() - 0.5) * 2], LOOK.paper[i % 5]!, { life: 3.4, from: 0.07, to: 0.05, fall: 1.1, drag: 0.8 });
      }
      if (!('player' in e)) continue;
      const man = this.men[e.player];
      if (!man) continue;
      const own = e.player === human;
      const sport = sportOf(state);
      if (e.type === 'slip') {
        if (e.why === 'rail') man.rails.add(state.players[e.player]!.body.n - 1);
        if (e.why === 'trip' || e.why === 'dig' || e.why === 'chain' || e.why === 'rail') bits.burst(W.copy(man.at).setY(man.at.y + 0.15), own ? 12 : 5, 2, LOOK.dust, { from: 0.13, to: 0.02, life: 0.5, up: 0.6 });
        if (e.why === 'drop') {
          bits.burst(W.copy(man.at).setY(man.at.y + 0.15), own ? 26 : 9, 3, LOOK.dust, { from: 0.16, to: 0.03, life: 0.6, up: 0.5 });
          if (own) this.quake = 1;
        }
        if (e.why === 'crash') bits.burst(W.copy(man.at), own ? 40 : 12, 4, LOOK.snowdust, { from: 0.25, to: 0.04, life: 0.9, up: 0.9 });
        if (e.why === 'splash') bits.burst(W.copy(man.at).setY(0.1), own ? 14 : 5, 2.4, LOOK.splash, { from: 0.1, to: 0.02, life: 0.5, up: 1.2 });
      }
      if (e.type === 'good' && sport === 'fence') bits.burst(own ? this.spotOf(state, e.player) : W.copy(man.at).add(V.set(state.players[e.player]!.body.side * 1.15, 1.2, 0.5)), own ? 20 : 6, 3, [LOOK.straw, LOOK.strawDark, LOOK.gold], { from: 0.07, to: 0.02, life: 0.7, up: 1 });
      if (e.type === 'good' && sport === 'swim') bits.burst(W.copy(man.at).add(V.set(0.9, 0.1, 0)).setY(0.1), own ? 6 : 2, 1.6, LOOK.splash, { from: 0.08, to: 0.02, life: 0.4, up: 1.1 });
      if (e.type === 'try' && sport === 'hammer') {
        const x = e.value > 0 ? thrownTo(e.value) : -2.1;
        bits.burst(W.set(x, 0.2, -man.lane * LANE.hammer), own ? 34 : 12, 4, ['#7c8f3a', '#98a84c', ...LOOK.dust], { from: 0.18, to: 0.03, life: 0.8, up: 1 });
        if (e.value > 0) man.mark.position.set(x, 0, -man.lane * LANE.hammer);
        if (e.value > 0) man.mark.visible = true;
        if (own) this.quake = 0.7;
      }
      if (e.type === 'done' && own) this.cheer = Math.max(this.cheer, 0.8);
      if (e.type === 'touch' && own) this.cheer = Math.max(this.cheer, 0.4);
    }
  }

  private project(v: THREE.Vector3): Spot {
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height, on: v.z < 1 && Math.abs(v.x) < 1.02 && v.y < 1.05 && v.y > -1 };
  }
  /** Nad głową. */
  crown(id: number): Spot {
    const man = this.men[id]!;
    return this.project(V.copy(man.at).setY(man.at.y + 2.55 * man.figure.root.scale.y));
  }

  /** Zaczyna albo kończy pokaz. */
  stage(demo: OlimpiadaState | null): void {
    if (!demo !== !this.demo) {
      this.gaze.fresh = true;
      for (const man of this.men) {
        man.rails.clear();
        man.splashed = -1;
        man.mark.visible = false;
      }
    }
    this.demo = demo;
  }
  /** Punkt na scenie obok zawodnika, na ekranie. */
  over(id: number, x: number, y: number): Spot {
    const seat = this.seats[id]!;
    return this.project(V.set(seat.x + x, seat.y + y, seat.z + 0.55));
  }

  /** Środek własnego generała, czyli środek kółek w rzucie kotłem. */
  belly(): Spot {
    const man = this.men[this.me];
    return man ? this.project(V.copy(man.at).setY(man.at.y + 1.05)) : { x: this.size.width / 2, y: this.size.height / 2, on: false };
  }
  targets(): readonly { spot: number; x: number; y: number; r: number }[] {
    return this.marks;
  }
  /** Które miejsce kliknięto. Kto trafia między dwa, bierze bliższe, a obok wszystkiego jest -1. */
  pick(x: number, y: number): number {
    const near = this.marks.map(({ spot, r, ...at }) => ({ spot, off: Math.hypot(at.x - x, at.y - y) / r })).sort((a, b) => a.off - b.off)[0];
    return near && near.off < 1.1 ? near.spot : -1;
  }
  /** Gdzie na scenie stoi ostatnia cięta kukła. */
  private spotOf(state: OlimpiadaState, id: number): THREE.Vector3 {
    const spot = state.course[(state.players[id]!.body.n - 1) * 3 + 1] ?? -1;
    const [x, y] = FENCE.spots[spot] ?? [0, 0];
    const seat = this.seats[id]!;
    return W.set(seat.x + x, seat.y + y + 1, seat.z + 0.7);
  }

  render({ state: real, alpha, time, dt, eye }: Look<OlimpiadaState>): void {
    if (!this.men.length) return;
    this.dress(real);
    const state = this.demo ?? real;
    const sport = sportOf(state);
    const onStage = state.phase === 'dress' || state.phase === 'show' || state.phase === 'over' || ON_STAGE.has(sport);
    const t = state.phase === 'play' ? clockOf(state) + alpha : 0;
    const indoor = !onStage && INDOOR(sport);
    this.plaza.root.visible = onStage;
    if (this.place) this.place.set.root.visible = !onStage;
    this.far.visible = !indoor;
    this.sky.intensity = indoor ? 2.1 : 1.5;
    this.sun.intensity = indoor ? 1.7 : 2.9;
    this.plaza.podium.visible = state.phase === 'show' || state.phase === 'over';
    this.judge.root.visible = !onStage && sport === 'walk';
    this.rails.visible = !onStage && sport === 'horse';

    const shots = state.players.map((p, id) => this.shotOf(state, p, id, t, time, dt, onStage));
    this.glances.update(this.men.map((man) => man.figure), dt, { range: 0.1, also: [this.camera.position], focus: () => (onStage && state.phase !== 'play' ? this.men.length : -1) });
    this.men.forEach((man, id) => this.paint(state, man, id, shots[id]!, time, dt));
    if (this.rails.visible) this.layRails(state);
    if (this.judge.root.visible) this.seatJudge(state, t, time);
    if (sport === 'fence') this.popDummies(state, t);
    else if (this.marks.length) this.marks = [];
    this.men.forEach((man) => (man.mark.visible &&= sport === 'hammer'));
    if (this.place?.set.tape) this.place.set.tape.visible = !state.players.some((p) => p.body.done);
    this.wave(time, indoor);
    this.applaud(time, dt, onStage);
    this.film(state, sport, onStage, time, dt, eye);
    this.bits.draw(dt, this.camera.position);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  /** Co robi ta osoba w tej chwili. */
  private shotOf(state: OlimpiadaState, p: Player, id: number, t: number, time: number, dt: number, onStage: boolean): Shot {
    const man = this.men[id]!;
    const sport = sportOf(state);
    const { calm } = this;
    const s = time / 1000 + id * 1.3;
    if (state.phase === 'show' || state.phase === 'over') return this.ceremony(state, p, id, seconds(state.tick - state.phaseAt) + (state.phase === 'over' ? 9 : 0));
    if (state.phase === 'dress') {
      const { x, y, z } = this.seats[id]!;
      const turn = -x * 0.045;
      return { x, y, z, yaw: turn, ...this.showOff(sport, s, id) };
    }
    // W pokazie gra tylko własny generał. Reszta stoi na scenie, a poza nią jej nie ma.
    if (this.demo && id !== this.me) return { ...this.seats[id]!, yaw: 0, ...this.showOff(sport, s, id), hidden: !onStage };
    const shot = onStage ? { ...this.seats[id]!, ...this.onStage(sport, p.body, t, s) } : this.onTrack(sport, state, p.body, man, t, s, dt);
    return calm && shot.spin === undefined ? { ...shot } : shot;
  }

  /** W szeregu każdy pokazuje, co umie, zanim zacznie się konkurencja. */
  private showOff(sport: SportKey, s: number, id: number): Omit<Shot, 'x' | 'y' | 'z' | 'yaw'> & Partial<Pick<Shot, 'yaw'>> {
    const { calm } = this;
    const side = Math.floor(s / 0.9) % 2 ? 1 : -1;
    if (sport === 'sprint') return { move: sprintPose(s * 1.5, 0.55, 0, calm), face: faceOf({ sport }) };
    if (sport === 'walk') return { move: walkPose(s * 0.9, 0.3, calm), face: faceOf({ sport }) };
    if (sport === 'horse') return { move: horsePose(s * 1.2, -1, 0, calm), face: faceOf({ sport }), yaw: 0.55 };
    if (sport === 'vault') return { move: vaultPose('run', 0, calm), face: faceOf({ sport }), hold: {}, yaw: 1.1 };
    if (sport === 'hammer') return { move: hammerPose(0, -1, calm), face: faceOf({ sport }) };
    if (sport === 'lift') return { move: liftPose(0.5 + 0.5 * Math.sin(s * 1.4), 0, 0.3, calm, s), face: faceOf({ sport, force: 0.7 }) };
    if (sport === 'bike') return { move: bikePose(s * 0.9, 0.4, calm), hold: { turn: s * 0.9 }, face: faceOf({ sport }), yaw: 0.6 };
    if (sport === 'ski') return { move: skiPose('crouch', s * 0.4, 0, calm), face: faceOf({ sport }), yaw: 0.6 };
    if (sport === 'dive') return { move: divePose('stand', 0.5 + 0.5 * Math.sin(s * 1.5), calm), face: faceOf({ sport, stage: 'stand' }) };
    if (sport === 'ribbon') return { move: ribbonPose(side, s % 0.9, 0, calm), hold: { way: ribbonWay(side, s % 0.9) }, face: faceOf({ sport }) };
    if (sport === 'fence') return { move: fencePose('guard', s, calm), hold: { way: fenceWay('guard', s) }, face: faceOf({ sport }) };
    return { move: STILL, face: id % 2 ? faceOf({ sport }) : {} };
  }

  private ceremony(state: OlimpiadaState, p: Player, id: number, since: number): Shot {
    const places = state.players.map((one) => one.places.at(-1) ?? 99);
    const place = places[id]!;
    const medal = place <= 3 && p.gain > 0 ? (place as 1 | 2 | 3) : 0;
    // Przy remisie dwie osoby tłoczą się na jednym stopniu.
    const same = places.map((one, i) => ({ one, i })).filter(({ one }) => one === place).map(({ i }) => i);
    if (medal) {
      const { x, y } = PODIUM[place - 1]!;
      return { move: medalPose(medal, since + id * 0.2, this.calm), face: faceOf({ sport: 'sprint', place: medal }), x: x + (same.indexOf(id) - (same.length - 1) / 2) * 0.95, y, z: 0.6, yaw: 0, gone: true };
    }
    const rest = places.map((one, i) => ({ one, i })).filter(({ one, i }) => one > 3 || !state.players[i]!.gain).sort((a, b) => a.one - b.one || a.i - b.i).map(({ i }) => i);
    const order = rest.indexOf(id);
    const row = Math.floor(order / 6);
    const spot = Math.floor((order % 6) / 2);
    const sideways = order % 2 ? 1 : -1;
    return { move: lostPose(since + id * 0.7, this.calm), face: faceOf({ sport: 'sprint', place: 0 }), x: sideways * (3.9 + spot * 1.75 + (row % 2) * 0.8), y: 0.02 + Math.max(0, row - 1) * 0, z: 0.9 - row * 1.7 - spot * 0.25, yaw: sideways * -0.3, gone: true };
  }

  private onStage(sport: SportKey, body: Body, t: number, s: number): Omit<Shot, 'x' | 'y' | 'z'> {
    const { calm } = this;
    const since = t - body.since;
    if (sport === 'lift') {
      if (body.stage === 2) {
        const k = clamp(since / 12);
        return { move: liftPose(1 - k, -body.a * (1 - k), 0.4, calm, s), face: faceOf({ sport, force: 0.3 }), yaw: 0 };
      }
      const strain = body.stage ? clamp(0.35 + since / 500) : clamp(body.x * 1.2);
      return { move: liftPose(body.stage ? 1 : body.x * 0.9, body.stage ? -body.a : 0, strain, calm, s), face: faceOf({ sport, force: strain }), yaw: 0 };
    }
    if (sport === 'ribbon') {
      const tangled = body.slipAt > body.goodAt ? fresh(t, body.slipAt, 45) : 0;
      const ago = seconds(t - body.pressAt);
      const tall = body.b === WAY.up ? 1 : body.b === WAY.down ? -1 : 0;
      return { move: ribbonPose(body.side, ago, tangled, calm, tall), hold: { way: ribbonWay(body.side, ago, tangled, tall) }, tangled, face: faceOf({ sport, force: tangled }), yaw: 0 };
    }
    // Szermierka: cięcie, oberwanie w durszlak albo garda. Lewa strona ekranu to prawa ręka generała.
    const hurt = body.slipAt > body.pressAt && t - body.slipAt < 50;
    if (hurt) return { move: fencePose('hit', seconds(t - body.slipAt), calm), hold: { way: fenceWay('hit', 0) }, face: faceOf({ sport, stage: 'hit', k: seconds(t - body.slipAt) }), yaw: 0 };
    const stage = body.side && t - body.pressAt < 36 ? (body.side < 0 ? 'right' : 'left') : 'guard';
    const ago = stage === 'guard' ? s : seconds(t - body.pressAt);
    return { move: fencePose(stage, ago, calm), hold: { way: fenceWay(stage, ago) }, face: faceOf({ sport }), yaw: 0 };
  }

  private onTrack(sport: SportKey, state: OlimpiadaState, body: Body, man: Man, t: number, s: number, dt: number): Shot {
    const { calm } = this;
    const z = -man.lane * LANE[sport];
    const since = t - body.since;
    const play = state.phase === 'play';
    // Za metą jeszcze się toczy i zwalnia.
    const after = body.done ? seconds(t - body.done) : 0;
    const glide = body.done ? body.v * 60 * 0.9 * (1 - Math.exp(-after / 0.9)) : play ? body.v * (t - Math.floor(t)) : 0;
    const v = body.v * (body.done ? Math.exp(-after / 0.9) : 1);
    const walk = (stride: number) => (man.gait += (v * 60 * dt) / stride);

    if (sport === 'sprint' || sport === 'walk') {
      const x = body.x + glide;
      const trip = body.slipAt > 0 && body.lock > body.slipAt ? bump(t, body.slipAt, 34) : 0;
      if (sport === 'walk') {
        if (t < body.lock && body.slipAt > 0 && t - body.slipAt > 10 && trip === 0) return { move: lostPose(seconds(t - body.slipAt), calm), face: faceOf({ sport, force: 1 }), x, y: 0.02, z, yaw: TURNED };
        if (v < 0.13) return { move: walkPose(walk(1.25), clamp(v / WALK.legal), calm), face: faceOf({ sport, force: clamp(v / WALK.legal) }), x, y: 0.02, z, yaw: TURNED };
      }
      return { move: sprintPose(walk(2.7), clamp(v / 0.15), trip, calm), face: faceOf({ sport: 'sprint', force: trip }), x, y: 0.02, z, yaw: TURNED };
    }
    if (sport === 'horse') {
      // Długi skok zaczyna się jak krótki, a potem leci dalej, więc droga w powietrzu jest z dwóch kawałków.
      const turn = HORSE.swap / HORSE.hops[0]!;
      const air = !body.stage ? -1 : body.stage === 1 ? clamp(since / HORSE.hops[0]!) : clamp(turn + ((1 - turn) * (since - HORSE.swap)) / (HORSE.hops[1]! - HORSE.swap));
      const hit = bump(t, body.slipAt, 26);
      return { move: horsePose(walk(2.3), air, hit, calm), face: faceOf({ sport, force: hit }), x: body.x + glide, y: 0.02, z, yaw: FRONT - 0.3 };
    }
    if (sport === 'bike') {
      const x = body.x + glide;
      const off = bump(t, body.slipAt, BIKE.off);
      man.gait += (v * 60 * dt) / 2.4;
      return { move: bikePose(man.gait, clamp(v / 0.2), calm), hold: { turn: man.gait }, face: off ? faceOf({ sport: 'sprint', force: 1 }) : faceOf({ sport }), x, y: roadAt(state.course, x) + 0.02, z, yaw: FRONT - 0.34, spin: -Math.atan(roadSlope(state.course, x)) };
    }
    if (sport === 'swim') {
      man.gait += (body.b / 2 + clamp((t - body.pressAt) / 30) * 0.35 - man.gait) * (1 - Math.exp(-dt * 9));
      const bad = body.slipAt > body.goodAt ? fresh(t, body.slipAt, 34) : 0;
      // Oddech: przewraca się na bok i wystawia głowę.
      const inhaled = play && body.n > 0 && state.course[(body.n - 1) * 2 + 1] === WAY.up && !bad ? bump(t, body.goodAt, 30) : 0;
      const pose = swimPose(play ? man.gait : s * 0.25, bad, calm);
      return { move: { ...pose, roll: pose.roll + (calm ? 0 : 0.75 * inhaled), up: pose.up + 0.2 * inhaled }, face: faceOf({ sport, force: bad }), x: Math.min(SWIM.length + 0.2, body.x + glide), y: -0.98 + (calm ? 0 : Math.sin(s * 2.1) * 0.04), z, yaw: FRONT - 0.22 };
    }
    if (sport === 'dive') return this.diver(body, man, t, z, play);
    if (sport === 'hammer') {
      const turn = body.a * TAU;
      const thrown = body.stage ? seconds(since) : -1;
      const force = clamp(Math.abs(body.v) / HAMMER.fast);
      if (body.stage === 2 && since > 20) return { move: STILL, x: 0, y: 0.05, z, yaw: FRONT - 0.5, gone: since < 24, face: {} };
      return { move: hammerPose(force, thrown, calm), face: faceOf({ sport, force: body.stage ? 0 : force }), x: 0, y: 0.05, z, yaw: FRONT + turn + (play && !body.stage ? body.v * TAU * (t - Math.floor(t)) : 0) + (body.stage ? hammerSpin(thrown) : 0), gone: body.stage > 0 };
    }
    if (sport === 'vault') return this.vaulter(body, man, t, z, dt);
    return this.skier(body, t, z, play);
  }

  private vaulter(body: Body, man: Man, t: number, z: number, dt: number): Shot {
    const { calm } = this;
    const since = t - body.since;
    const x0 = VAULT.runway + PIT.box;
    // Wysokość z wyniku to miejsce, do którego wyleciał brzuch.
    const high = Math.max(0.6, body.b - 0.7);
    if (body.stage === 0) {
      const v = Math.max(body.v, body.x ? VAULT.crawl : 0);
      man.gait += (v * 60 * dt) / 2.5 / 6;
      const trip = bump(t, body.slipAt, 28);
      return { move: body.x ? vaultPose('run', man.gait, calm) : vaultPose('run', 0, calm), face: faceOf({ sport: 'vault', stage: 'run', k: trip }), hold: {}, x: body.x, y: 0.02, z, yaw: FRONT - 0.28 };
    }
    if (body.stage === 1) return { move: { ...vaultPose('bend', clamp(body.a), calm) }, face: faceOf({ sport: 'vault', stage: 'bend' }), hold: { bend: bendOf(body.a) }, x: x0 - 1, y: 0.4, z, yaw: FRONT };
    if (body.stage === 2) {
      const k = clamp(since / VAULT.fly);
      const from = lifted(body.pressAt > body.since - 2 ? body.a : 1);
      return { move: vaultPose('fly', k, calm), face: faceOf({ sport: 'vault', stage: 'fly', k }), x: mix(x0 + from.x, x0 + 1.7, k), y: mix(from.y, high, 1 - (1 - k) ** 2), z, yaw: FRONT, gone: true };
    }
    if (body.stage === 3) {
      const k = clamp(since / VAULT.fall);
      const drop = clamp((k - HANG) / (1 - HANG));
      return { move: vaultPose('fall', k, calm), face: faceOf({ sport: 'vault', stage: 'fall', k }), x: x0 + 1.7 + 0.9 * k, y: mix(high, PIT.mat, drop * drop), z, yaw: FRONT, gone: true };
    }
    return { move: vaultPose('lie', clamp(since / VAULT.lie), calm), face: faceOf({ sport: 'vault', stage: 'lie' }), x: x0 + 2.6, y: PIT.mat, z, yaw: FRONT, gone: true };
  }

  private skier(body: Body, t: number, z: number, play: boolean): Shot {
    const { calm } = this;
    const since = t - body.since;
    const sport = 'ski';
    if (body.stage === 0) {
      // Rozpęd rośnie, więc drogę liczymy do kwadratu. Wybicie jest dokładnie na progu.
      const k = play ? clamp(since / SKI.inrun, 0, 1.06) : 0;
      const x = HILL.start * (1 - (0.25 * k + 0.75 * k * k));
      return { move: skiPose('crouch', s60(t), 0, calm), face: faceOf({ sport, stage: 'crouch' }), x, y: hillAt(Math.min(0, x)) + 0.1, z, yaw: FRONT, spin: -Math.atan(hillSlope(Math.min(-0.5, x))) };
    }
    const k = clamp(since / SKI.flight);
    const long = jumpOf(body, since);
    if (body.stage === 1) {
      const x = long * k;
      const y = Math.max(hillAt(Math.max(0.01, x)), hillAt(Math.max(0.01, x)) + HILL.lip * (1 - k) + HILL.bump * 4 * k * (1 - k) * (0.55 + 0.45 * body.v));
      const jump = since < 22;
      return { move: skiPose(jump ? 'jump' : 'fly', jump ? since / 22 : k, body.a, calm), face: faceOf({ sport, stage: jump ? 'jump' : 'fly' }), x, y: y + 0.1, z, yaw: FRONT, spin: jump ? 0 : mix(0.1, -0.35, ease((k - 0.75) * 4)) };
    }
    const landed = ((body.tries.at(-1) ?? 100) / (body.stage === 3 ? SKI.crash : 1)) * HILL.scale;
    const x = Math.min(HILL.flat + 30, landed + 34 * (1 - Math.exp(-seconds(since) / 0.9)));
    const slope = -Math.atan(hillSlope(x));
    if (body.stage === 3) return { move: skiPose('crash', clamp(since / 62), 0, calm), face: faceOf({ sport, stage: 'crash' }), x, y: hillAt(x) + 0.1, z, yaw: FRONT, spin: slope };
    return { move: skiPose('land', clamp(since / 60), 0, calm), face: faceOf({ sport, stage: 'land', k: clamp(since / 60) }), x, y: hillAt(x) + 0.1, z, yaw: FRONT, spin: slope };
  }

  private diver(body: Body, man: Man, t: number, z: number, play: boolean): Shot {
    const { calm } = this;
    const since = t - body.since;
    const sport = 'dive';
    if (body.stage === 0 || !play) return { move: divePose('stand', clamp(since / DIVE.stand), calm), face: faceOf({ sport, stage: 'stand' }), x: -0.34, y: TOWER + 0.02, z, yaw: FRONT - 0.15 };
    const k = clamp(since / DIVE.fall);
    const tucked = body.v > (DIVE.open + DIVE.tuck) * 0.45;
    man.tuck = clamp(man.tuck + (tucked ? 0.14 : -0.1));
    if (body.stage === 2) {
      if (man.splashed !== body.tries.length) {
        man.splashed = body.tries.length;
        const own = man.lane === 0;
        const clean = body.slipAt < body.since - 1;
        this.bits.burst(W.set(2.5, 0.15, z), (clean ? 16 : 54) * (own ? 1 : 0.35), clean ? 3.4 : 6, LOOK.splash, { from: clean ? 0.13 : 0.26, to: 0.03, life: 0.9, up: clean ? 2.4 : 1.1 });
        if (own && !clean) this.quake = 0.8;
      }
      // Po chwili wypływa.
      const up = ease((since - 22) / 26);
      return { move: divePose('open', 1, calm), face: {}, x: 2.5 + up * 0.5, y: mix(-3.4, -1.15, up), z, yaw: FRONT - 0.5, hidden: since < 20 };
    }
    return { move: tucked ? divePose('tuck', man.tuck, calm) : divePose('open', 1 - man.tuck, calm), face: faceOf({ sport, stage: 'tuck' }), x: -0.34 + 2.84 * k, y: TOWER + 2.4 * k - (TOWER + 2.4) * k * k - 0.9 * k, z, yaw: FRONT, spin: (body.a + (t - Math.floor(t)) * body.v) * TAU };
  }

  /** Stawia postać. Obroty idą wokół środka ciała, nie wokół butów. */
  private paint(state: OlimpiadaState, man: Man, id: number, shot: Shot, time: number, dt: number): void {
    const { figure, worn } = man;
    const { root } = figure;
    const { move } = shot;
    const sport = sportOf(state);
    const size = state.phase === 'dress' || (ON_STAGE.has(sport) && state.phase !== 'show' && state.phase !== 'over') ? this.seats[id]!.size : 1;
    // Przebieranie: przez chwilę każdy się wciska w strój.
    const squeeze = state.phase === 'dress' && !this.calm ? bump(state.tick - state.phaseAt, 4 + id * 5, 22) * 0.12 : 0;
    root.scale.set(size * (1 + squeeze), size * (1 - squeeze), size * (1 + squeeze));
    root.visible = !shot.hidden;
    root.rotation.set(move.pitch + (shot.spin ?? 0), shot.yaw, move.roll, 'YXZ');
    V.set(0, -CENTRE * size, 0).applyEuler(root.rotation);
    root.position.set(shot.x + V.x, shot.y + CENTRE * size + move.up * size + V.y, shot.z + V.z);
    figure.pose({ hands: move.hands, body: move.body, legs: move.legs, ...shot.face, speed: 0, sideSpeed: 0, loaded: false, slope: 0, charging: false, stunned: false, stack: [], calm: this.calm, time: time + id * 370, dt });
    man.at.set(shot.x, shot.y + move.up * size, shot.z);
    const prop = worn?.prop;
    if (!prop) return;
    prop.visible = !shot.gone && root.visible;
    const body = state.players[id]!.body;
    if (sport === 'vault' && state.phase === 'play' && body.stage) this.plant(man, prop, body, state);
    else if (sport === 'hammer' && state.phase === 'play' && body.stage) this.throwPot(man, prop, body, clockOf(state) - body.since);
    else if (prop.visible) {
      holdProp(figure, sport, prop, shot.hold ?? {});
      prop.updateMatrixWorld(true);
      if (sport === 'ribbon') trailRibbon(prop, dt, root, shot.tangled ?? 0);
    }
  }

  /** Antena stoi w dołku, a generał wisi na niej tam, gdzie akurat jest jej koniec. */
  private plant(man: Man, prop: THREE.Object3D, body: Body, state: OlimpiadaState): void {
    const { root } = man.figure;
    const x0 = VAULT.runway + PIT.box;
    prop.visible = true;
    prop.scale.setScalar(1);
    const since = clockOf(state) - body.since;
    const bend = body.stage === 1 ? bendOf(body.a) : 0;
    bendPole(prop, bend);
    prop.position.set(x0 - 0.05, 0.02, root.position.z);
    // Po odbiciu pusta antena przewraca się z powrotem na rozbieg.
    const fallen = body.stage === 1 ? 0 : ease((body.stage === 2 ? since : since + VAULT.fly) / 75);
    prop.quaternion.setFromEuler(E3.set(0, -FRONT, 0, 'YXZ'));
    if (fallen) prop.quaternion.premultiply(Q.setFromAxisAngle(V.set(0, 0, 1), fallen * 1.5));
    if (body.stage !== 1) return;
    const grip = lifted(body.a);
    root.updateWorldMatrix(true, true);
    const palm = man.figure.palms[0]!.getWorldPosition(V);
    root.position.x += x0 + grip.px - palm.x;
    root.position.y += grip.py - palm.y;
    root.position.y = Math.max(0.02, root.position.y);
    man.at.copy(root.position);
  }

  private throwPot(man: Man, prop: THREE.Object3D, body: Body, since: number): void {
    const z = -man.lane * LANE.hammer;
    const caged = body.b <= HAMMER.net;
    const flying = body.stage === 1;
    prop.visible = true;
    prop.scale.setScalar(1);
    const k = flying ? clamp(since / HAMMER.flight) : 1;
    const long = thrownTo(body.b);
    const a = body.a * TAU;
    if (caged) {
      // W siatkę: leci tam, gdzie akurat patrzył, i spada.
      const stop = Math.min(1, k * 3.2);
      prop.position.set(Math.cos(a) * 2 * stop, 0.4 + Math.max(0, 1.2 - 3.6 * Math.max(0, k - 0.3)), z - Math.sin(a) * 1.5 * stop);
      if (!flying || k > 0.6) prop.position.y = 0.4;
    } else prop.position.set(1.4 + (long - 1.4 - CHAIN) * k, 0.4 + 1 * (1 - k) + 4 * k * (1 - k) * (2 + long * 0.16), z);
    prop.quaternion.setFromEuler(E3.set(flying ? -0.5 + k * 1.1 : 0.05, caged ? a + FRONT : FRONT, flying ? k * 9 : 0.6, 'YXZ'));
    if (flying && !caged && !this.calm) this.bits.add(W.copy(prop.position), [0, 0, 0], '#8fa04a', { life: 0.5, from: 0.09, to: 0.02, fall: 5 });
  }

  private layRails(state: OlimpiadaState): void {
    let count = 0;
    for (const man of this.men) {
      const z = -man.lane * LANE.horse;
      for (let i = 0; i < state.course.length; i += 2) {
        const [x, wide] = [state.course[i]!, state.course[i + 1]!];
        const down = man.rails.has(i / 2);
        for (const at of wide ? [0, HORSE.wide] : [0]) {
          if (down && at === 0) M.compose(V.set(x + 0.9, 0.08, z + 0.1), Q.setFromEuler(E3.set(0, 0.5 + i, 0, 'YXZ')), ONE);
          else M.compose(V.set(x + at, RAIL.high, z), Q.identity(), ONE);
          this.rails.setMatrixAt(count++, M);
        }
      }
    }
    this.rails.count = count;
    this.rails.instanceMatrix.needsUpdate = true;
  }

  /** Sędzia od chodu jedzie na krześle obok kamery i czyta. Gazeta opada, zanim spojrzy. */
  private seatJudge(state: OlimpiadaState, t: number, time: number): void {
    const { root, paper, whistle } = this.judge;
    const { left, warn } = judgeOf(state.course, t);
    const looks = left <= 0;
    const down = looks ? 1 : ease(1 - left / warn);
    // Siedzi po stronie kamery, duży i z prawej, bo to na niego trzeba patrzeć.
    root.position.set(this.camera.position.x + 1.35, 0, 1.9);
    root.rotation.y = -0.75;
    paper.rotation.x = down * 1.75;
    paper.position.y = 2.25 - down * 0.3;
    paper.position.z = down * 0.1;
    whistle.visible = looks;
    root.position.y = looks && !this.calm ? Math.abs(Math.sin(time / 70)) * 0.04 : 0;
  }

  private popDummies(state: OlimpiadaState, t: number): void {
    const play = state.phase === 'play' && sportOf(state) === 'fence';
    const { course } = state;
    this.marks = [];
    this.men.forEach((man, id) => {
      const { n, pressAt, goodAt, done } = state.players[id]!.body;
      const own = id === this.me;
      const { x, y, z, size } = this.seats[id]!;
      man.dummies.forEach((one, slot) => {
        one.visible = man.poles[slot]!.visible = false;
        // Białe flagi reszty tylko by myliły.
        if (!play || done || (!own && (slot > 1 || this.demo))) return;
        // Ten i poprzedni sygnał: poprzednia kukła jeszcze się chowa.
        for (let i = Math.max(0, n - 1); i <= n && i * 3 < course.length; i++) {
          const spot = course[i * 3 + (slot < 2 ? 1 : 2)]!;
          const at = course[i * 3]!;
          if (spot < 0 || slot % 2 !== i % 2 || t < at || t > at + FENCE.window + 16) continue;
          // Kto już odpowiedział, temu chowa się od razu, a trafiona kukła jeszcze się przewraca.
          const ended = i < n ? Math.min(at + FENCE.window, pressAt >= at ? pressAt : at + FENCE.window) : Infinity;
          const up = ease((t - at + 1) / 5) * (1 - ease((t - ended - 6) / 10));
          if (up <= 0.01) continue;
          const [dx, dy] = FENCE.spots[spot]!;
          const s = dx < 0 ? -1 : 1;
          // U reszty wszystko dzieje się z boku, żeby scena nie zarosła kukłami.
          const high = own ? dy : 0;
          const tip = slot < 2 && goodAt >= at && t >= ended ? ease((t - ended) / 8) : 0;
          one.visible = true;
          one.position.set(x + (own ? dx : s * 1.22 * size), y + high - (2.3 * size + high) * (1 - up), z + 0.55);
          one.rotation.set(0, -s * 0.25, -s * 1.1 * tip);
          one.scale.setScalar(size * (own ? 0.86 : 1));
          const pole = man.poles[slot]!;
          pole.visible = high > 0 && one.position.y > y;
          pole.position.set(one.position.x, y - 0.05, one.position.z);
          pole.scale.set(1, Math.max(0.01, one.position.y - y + 0.1), 1);
          if (!own || ended < Infinity || up < 0.35) continue;
          const middle = this.project(V.copy(one.position).setY(one.position.y + 1));
          const edge = this.project(W.copy(one.position).add(V.set(0.72, 1, 0)));
          this.marks.push({ spot, x: middle.x, y: middle.y, r: Math.max(42, edge.x - middle.x) });
        }
      });
    });
  }

  private wave(time: number, indoor: boolean): void {
    const water = this.place?.set.water;
    if (!water || !indoor) return;
    const at = (water.geometry as THREE.BufferGeometry).getAttribute('position') as THREE.BufferAttribute;
    const s = this.calm ? 0 : time / 1000;
    for (let i = 0; i < at.count; i++) at.setY(i, Math.sin(at.getX(i) * 0.9 + s * 1.7) * 0.05 + Math.sin(at.getZ(i) * 1.7 - s * 2.3 + at.getX(i) * 0.4) * 0.045);
    at.needsUpdate = true;
  }
  /** Trzy grupy na trybunach podskakują na zmianę, gdy jest z czego się cieszyć. */
  private applaud(time: number, dt: number, onStage: boolean): void {
    this.cheer = Math.max(0, this.cheer - dt * 0.35);
    const crowd = onStage ? this.plaza.crowd : (this.place?.set.crowd ?? []);
    crowd.forEach((mesh, i) => (mesh.position.y = this.calm ? 0 : Math.abs(Math.sin(time / 130 + i * 1.1)) * 0.28 * Math.min(1, this.cheer * 2) + Math.sin(time / 700 + i * 2) * 0.02));
  }

  private film(state: OlimpiadaState, sport: SportKey, onStage: boolean, time: number, dt: number, eye: number): void {
    const { camera, size, gaze } = this;
    this.quake *= Math.exp(-dt * 6);
    camera.aspect = size.width / size.height;
    camera.fov = Math.min(58, Math.max(FOV, (FOV * 1.6) / camera.aspect));
    const man = this.men[this.me]!;
    const body = state.players[this.me]!.body;
    const many = this.men.length;
    const target = W;
    const from = V;
    if (onStage) {
      const show = state.phase === 'show' || state.phase === 'over';
      const back = many > 5 ? 11.4 : 10.2;
      // Na karcie i na podium scena jest wyżej, bo na dole są napisy.
      if (state.phase === 'dress') {
        target.set(0, many > 11 ? 1.5 : 0.95, 0);
        from.set(0, 3.2, back);
      } else if (show) {
        target.set(-1.4, 1.5, 0);
        from.set(-1.4, 2.5, 9.7);
      } else if (sport === 'fence') {
        // Bliżej, bo klika się w to, co wyskakuje wokół własnego generała.
        target.set(-0.55, 1.6, 0);
        from.set(-0.55, 2.5, 9);
      } else {
        // Z lewej jest tabela, więc scena przesuwa się w prawo.
        target.set(-1.1, many > 11 ? 1.4 : 0.95, 0);
        from.set(-1.1, 2.9, back - 0.3);
      }
    } else {
      const { x, y } = man.at;
      const deep = Math.min(6, many * LANE[sport] * 0.3);
      if (sport === 'dive') {
        const low = Math.max(1.4, y + 0.6);
        target.set(1.2, low - 0.3, -deep * 0.5);
        from.set(2.6, low + 1.9, 10.5);
      } else if (sport === 'hammer') {
        const pot = body.stage && state.phase === 'play' ? (body.b > HAMMER.net ? man.worn!.prop!.position.x : 0) : 0;
        target.set(pot + 0.9, 0.35 + Math.max(0, (body.stage === 1 ? man.worn!.prop!.position.y : 0) * 0.5), -deep * 0.45);
        from.set(pot + 1.2, 4.3, 9.6);
      } else if (sport === 'ski') {
        target.set(x + 1.6, y + 0.5, -deep * 0.4);
        from.set(x - 1.2, y + 2.7, 11);
      } else if (sport === 'vault') {
        const pit = body.stage ? VAULT.runway + 1.6 : Math.min(x + 1.4, VAULT.runway + 1.6);
        target.set(pit, 1.3 + Math.max(0, y) * 0.55, -deep * 0.4);
        from.set(pit + 1, 3.1 + Math.max(0, y) * 0.55, 10.4);
      } else {
        const low = sport === 'bike' ? y : 0;
        const lead = body.done ? 0.2 : 1.5;
        target.set(x + lead, low + 0.45, -deep * 0.5);
        from.set(x + lead + 2.6, low + 5.1, 9.2);
      }
    }
    // Kamera dogania miękko, ale po cięciu stoi od razu na miejscu.
    const rate = gaze.fresh ? 1 : 1 - Math.exp(-dt * (sport === 'ski' || sport === 'dive' ? 16 : sport === 'hammer' ? 9 : 7));
    gaze.at.lerp(target, rate);
    const off = from.sub(target);
    camera.position.copy(gaze.at).add(off);
    const shake = this.calm ? 0 : this.quake * 0.12;
    camera.position.x += Math.sin(time / 17) * shake + (eye < 0 && !this.calm ? Math.sin(time / 4200) * 0.9 : 0);
    camera.position.y += Math.sin(time / 13) * shake;
    camera.lookAt(gaze.at.x, gaze.at.y, gaze.at.z);
    gaze.fresh = false;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.far.position.set(camera.position.x, 0, camera.position.z);
    if (sport === 'ski' && !onStage) this.far.position.y = hillAt(HILL.flat + 40);
    this.sun.position.set(gaze.at.x - 9, gaze.at.y + 20, 15);
    this.sun.target.position.set(gaze.at.x + 1, gaze.at.y - 1, -3);
  }
}

const s60 = (t: number): number => seconds(t) * 0.5;
/** Jak bardzo gnie się antena: na początku najmocniej, a prostuje się akurat wtedy, gdy trzeba nacisnąć. */
function bendOf(a: number): number {
  const k = clamp(a / VAULT.late);
  return 0.98 * (1 - ease(k * 1.25));
}
/** Gdzie jest dłoń na wygiętej antenie, względem dołka, i gdzie mniej więcej są wtedy buty. */
function lifted(a: number): { px: number; py: number; x: number; y: number } {
  const arc = Math.max(0.0001, bendOf(a)) * 2.6;
  const r = POLE / arc;
  const angle = (arc * GRIP) / POLE;
  const [px, py] = [-(r - Math.cos(angle) * r), Math.sin(angle) * r];
  return { px, py, x: px - 0.3, y: Math.max(0.02, py - 1.75) };
}
