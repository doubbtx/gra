import * as THREE from 'three';
import { GENERALS } from '../../data/generals.ts';
import type { Look } from '../../game/shell.ts';
import { Bits } from '../../scrap/ui/bits.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Glances } from '../../ui/gaze.ts';
import { group } from '../../ui/kit.ts';
import { billPose, blowPose, cheer, type Hands, innocentPose, lickPose, lungePose, shooPose, singedPose, type Stand, type Treat, treatPose } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { LOOK } from '../data/look.ts';
import { KINDS, type Kind, RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { isFree, isOpen, lanesOf, placesOf } from '../sim/poczta.ts';
import type { GameEvent, Pack, PocztaState } from '../sim/types.ts';
import { armModel, beltModel, type Box, Boxes, faceOf, gateModel, HELD, labelModel, LANE, LONG, ribs, roomModel, sorePalm, stickerModel, TOP } from './models.ts';

export type Spot = { x: number; y: number; on: boolean };
type Man = {
  root: THREE.Group;
  figure: Figure;
  arm: ReturnType<typeof armModel>;
  home: THREE.Vector3;
  yaw: number;
  /** Kiedy oberwał i od czego: bomba odrzuca, gęś siedzi na głowie, rachunek wali w twarz. */
  hurt: number;
  by: Kind | null;
  pet: THREE.Object3D;
  joy: number;
  /** Od kiedy dmucha na przytrzaśniętą dłoń. */
  sore: number;
  /** Co wyjął z paczki, kiedy i jak długo się tym cieszy. */
  got: Kind | null;
  gotAt: number;
  gotFor: number;
  /** Kiedy przykleił serduszko. Tylko u siebie, żeby nikogo nie zdradzić. */
  sly: number;
  held: Partial<Record<Kind, THREE.Object3D>>;
  swell: THREE.Object3D;
  sticker: THREE.Object3D;
  /** O ile może się przysunąć do burty, jak wysoko przy tym podskoczyć i jak się pochylić. W drugim rzędzie burty nie ma. */
  lunge: { near: number; up: number; lean: number; edge: number | null };
};
/** Paczka, która już jedzie w łapie do generała. */
type Trip = { box: Box; by: number; from: THREE.Vector3; at: number };
type Live = { box: Box; pack: Pack; key: string; hop: number };

const V = new THREE.Vector3();
const W = new THREE.Vector3();
const FOV = 36;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const soft = (dt: number, speed: number) => 1 - Math.exp(-dt * speed);
const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };
/** Zabawa z tym, co było w paczce, trwa najwyżej pół sekundy, a przy szybszej taśmie krócej. Nowe sięgnięcie ją przerywa. */
const TREAT = 30;
const TREATS: Partial<Record<Kind, Treat>> = { sausage: 'eat', bottle: 'drink', cash: 'stash', mum: 'hug' };
/** Osmalona twarz i dym z rękawów po bombie, dmuchanie na dłoń i niewinna mina, w tickach. */
const SOOT = 150;
const SMOKE = 100;
const SORE = 75;
const SLY = 60;
/** Tyle ticków liże serduszko, zanim wyciągnie rękę. */
const LICK = 4;
/** Własny generał stoi tyłem, więc do zabawy z paczką odwraca się bokiem. */
const ASIDE = 1.85;
const REST: Hands = [{ x: -0.5, y: 1.08, z: 0.5, pitch: -0.3 }, { x: 0.5, y: 1.08, z: 0.5, pitch: -0.3 }];

export class World {
  readonly art = new Art();
  calm = false;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 120);
  private readonly sun = new THREE.DirectionalLight('#fff0d8', 2.7);
  private readonly bits = new Bits();
  private readonly glances = new Glances();
  private readonly boxes = new Boxes();
  private readonly pool: Box[] = [];
  private readonly live = new Map<number, Live>();
  private readonly map = ribs();
  private readonly aimMark: THREE.Mesh;
  private trips: Trip[] = [];
  /** Skutki, które czekają, aż paczka doleci do generała. */
  private later: { at: number; run: () => void }[] = [];
  private stage: THREE.Group | null = null;
  private gate: ReturnType<typeof gateModel> | null = null;
  private labels: { dark: THREE.Mesh; seen: THREE.Mesh } | null = null;
  private men: Man[] = [];
  private me = 0;
  private lanes = 3;
  private flash = 0;
  private quake = 0;
  /** Chwila, którą widać na ekranie. */
  private now = 0;
  private size = { width: 1, height: 1 };
  /** Paczka pod myszą. */
  aim = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(LOOK.back);
    const { sun } = this;
    sun.position.set(-6, 15, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 10, bottom: -10, near: 1, far: 40 });
    this.quality = new Quality(this.renderer, [sun]);
    this.aimMark = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: LOOK.gold, transparent: true, depthTest: false }));
    this.aimMark.scale.set(1.02, 1, 0.9);
    this.aimMark.renderOrder = 6;
    this.scene.add(sun, sun.target, new THREE.HemisphereLight('#d3dcee', '#8a7658', 1.55), this.bits.mesh, this.aimMark);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  private get deep(): number {
    return this.lanes * LANE;
  }
  private spot(x: number, lane: number, out: THREE.Vector3): THREE.Vector3 {
    return out.set((x - 0.5) * LONG, TOP, (lane - (this.lanes - 1) / 2) * LANE);
  }

  reset(cast: readonly number[], _state: PocztaState, human: number): void {
    this.art.refresh();
    for (const man of this.men) this.scene.remove(man.root, man.arm.root);
    if (this.stage) this.scene.remove(this.stage);
    const n = cast.length;
    this.me = Math.max(0, human);
    this.lanes = lanesOf(n);
    const far = -this.deep / 2;
    const others = n - 1;
    const first = Math.min(8, others);
    const back = others > 8 ? far - 3.3 : null;
    /** Nikt nie stoi na wprost bramki, bo by go zasłaniała. */
    const row = (i: number, count: number, gap: number) => {
      const left = Math.ceil(count / 2);
      const pitch = Math.min(2.15, 6.9 / Math.max(1, left - 0.5));
      return i < left ? -(gap + i * pitch) : gap + (i - left) * pitch;
    };
    let seat = 0;
    this.men = cast.map((general, id) => {
      const figure = new Figure(this.art, general, false);
      const arm = armModel(GENERALS[general]!.uniform);
      const home = new THREE.Vector3(0, -0.62, -far + 1.55);
      if (id !== this.me) {
        const i = seat++;
        if (i < first) home.set(row(i, first, 1.35), 0, far - 1.15);
        else home.set(row(i - first, others - first, 2.1), 0.93, back!);
      }
      const pet = this.boxes.make();
      this.boxes.show(pet, 'plain', 'goose', true, true);
      const bird = pet.inside.goose!;
      bird.position.set(0, 2.35, 0);
      bird.visible = false;
      const [swell, sticker] = [sorePalm(), stickerModel()];
      swell.visible = sticker.visible = false;
      const root = group(figure.root, bird, swell, sticker);
      const lunge = id === this.me ? { near: 0.72, up: 0.42, lean: 0.8, edge: -far + 0.1 } : home.y ? { near: 0.2, up: 0, lean: 0.75, edge: null } : { near: 0.36, up: 0.04, lean: 0.95, edge: far - 0.1 };
      root.position.copy(home);
      this.scene.add(root, arm.root);
      return { root, figure, arm, home, yaw: id === this.me ? Math.PI : 0, hurt: -999, by: null, pet: bird, joy: 0, sore: -999, got: null, gotAt: -999, gotFor: 1, sly: -999, held: {}, swell, sticker, lunge };
    });
    const surface = new THREE.Mesh(new THREE.PlaneGeometry(LONG + 2, this.deep).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: this.map }));
    surface.position.y = TOP + 0.001;
    surface.receiveShadow = true;
    this.map.repeat.set((LONG + 2) / 0.55, 1);
    this.gate = gateModel(this.deep);
    this.labels = { dark: labelModel(TEXTS.dark, LOOK.gold, LOOK.ink), seen: labelModel(TEXTS.seen, LOOK.hood, LOOK.white) };
    for (const label of Object.values(this.labels)) {
      label.position.set(0, TOP - 0.14, this.deep / 2 + 0.42);
      label.rotation.x = -0.72;
    }
    this.stage = group(roomModel(this.deep, back), beltModel(this.deep), surface, this.gate.root, this.labels.dark, this.labels.seen);
    this.scene.add(this.stage);
    for (const it of [...this.live.values(), ...this.trips]) this.drop(it.box);
    this.live.clear();
    this.trips = [];
    this.later = [];
    this.bits.clear();
    this.glances.reset();
    this.quake = this.flash = this.aim = 0;
    this.film(0, 0);
  }

  private take(): Box {
    const box = this.pool.pop() ?? this.boxes.make();
    box.root.visible = true;
    box.root.scale.setScalar(1);
    box.root.rotation.set(0, 0, 0);
    box.body.position.y = 0;
    box.body.rotation.set(0, 0, 0);
    box.plate.visible = false;
    this.scene.add(box.root);
    return box;
  }
  private drop(box: Box): void {
    this.scene.remove(box.root);
    this.pool.push(box);
  }

  onEvents(events: readonly GameEvent[], state: PocztaState, human: number): void {
    const { bits } = this;
    for (const e of events) {
      if (e.type === 'scan') this.flash = Math.max(this.flash, e.good ? 0.5 : 1);
      if (e.type === 'stamp') {
        if (e.player === human) this.men[human]!.sly = state.tick;
        const pack = state.packs.find((it) => it.id === e.pack);
        if (pack) bits.burst(this.spot(pack.x, pack.lane, V).setY(TOP + 0.9), 9, 2.4, LOOK.love, { from: 0.08, to: 0.02, life: 0.5, up: 1 });
      }
      if (e.type === 'late') {
        this.men[e.player]!.sore = state.tick;
        this.later.push({ at: state.tick + RULES.grab.fly, run: () => {
          const reach = this.men[e.player]!.arm.glove.getWorldPosition(new THREE.Vector3());
          bits.burst(reach, 7, 4, [LOOK.white, LOOK.gold], { from: 0.09, to: 0.02, life: 0.4, up: 0.9 });
          if (e.player === human) this.quake = Math.max(this.quake, 0.35);
        } });
      }
      if (e.type === 'take') {
        const man = this.men[e.player]!;
        const mine = e.player === human;
        this.later.push({ at: state.tick + RULES.grab.back - 1, run: () => {
          const chest = W.copy(man.home).add(V.set(0, 1.5, mine ? -0.6 : 0.6));
          if (KINDS[e.kind].good) {
            man.joy = 0.7;
            man.figure.feel('joy', 0.9);
            Object.assign(man, { got: e.kind, gotAt: this.now, gotFor: TREAT / Math.sqrt(Math.max(1, state.pace)) });
            bits.burst(chest, mine ? 14 : 6, 3.6, e.kind === 'mum' ? LOOK.love : LOOK.coins, { from: 0.09, to: 0.03, life: 0.6, up: 1.3 });
            return;
          }
          Object.assign(man, { hurt: this.now, by: e.kind });
          if (e.kind === 'bomb') {
            bits.burst(chest, 34, 7.5, LOOK.fire, { from: 0.4, to: 0.04, life: 0.6, up: 1.1 });
            bits.burst(chest, 14, 3.4, LOOK.smoke, { from: 0.24, to: 0.5, life: 0.9, fall: -2, drag: 2 });
            this.quake = Math.max(this.quake, mine ? 1 : 0.22);
            this.glances.notice(e.player, 0.9);
          } else if (e.kind === 'goose') bits.burst(chest, 16, 3.5, [LOOK.feather, '#e9e6dc'], { from: 0.11, to: 0.05, life: 0.9, fall: 3, drag: 2 });
          else bits.burst(chest, 12, 3, [LOOK.envelope, LOOK.red], { from: 0.1, to: 0.06, life: 0.8, fall: 4, drag: 1.5 });
          if (e.fake >= 0) this.men[e.fake]!.joy = 1.2;
        } });
      }
    }
  }

  private project(v: THREE.Vector3): Spot {
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height, on: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.1 };
  }
  /** Nad czapką. */
  crown(id: number): Spot {
    return this.project(W.copy(this.men[id]!.home).add(V.set(0, 2.55, 0)));
  }
  /** Paczka najbliżej myszy, o ile mysz jest blisko którejś. */
  pick(state: PocztaState, x: number, y: number): number {
    let [best, near] = [0, this.size.height * 0.085];
    for (const pack of state.packs) {
      if (!isOpen(pack)) continue;
      const at = this.project(this.spot(pack.x, pack.lane, W).setY(TOP + 0.42));
      const far = Math.hypot(at.x - x, at.y - y) + (pack.by >= 0 ? 6 : 0);
      if (far < near) [near, best] = [far, pack.id];
    }
    return best;
  }

  render({ state, alpha, time, dt, eye }: Look<PocztaState>): void {
    if (!this.stage) return;
    const moving = state.phase === 'play' || state.phase === 'end';
    const tick = (this.now = state.tick + (moving ? alpha : 0));
    const ahead = (state.phase === 'play' ? alpha * state.way * state.pace : 0) / RULES.belt.cross;
    this.map.offset.x = -((state.rolled + ahead) * LONG) / 0.55;
    for (const it of this.later.filter((one) => one.at <= tick)) it.run();
    this.later = this.later.filter((one) => one.at > tick);
    this.packs(state, tick, ahead, time, dt);
    this.glances.update(this.men.map((man) => man.figure), dt, { range: 30 });
    const places = state.phase === 'end' || state.phase === 'over' ? placesOf(state) : null;
    this.men.forEach((man, id) => this.paint(man, state, id, tick, time, dt, ahead, places));
    this.carry(tick);
    this.flash *= Math.exp(-dt * 6);
    (this.gate!.light.material as THREE.MeshBasicMaterial).opacity = 0.16 + this.flash * 0.5;
    const side = state.way > 0 ? -1 : 1;
    this.labels!.dark.position.x = side * LONG * 0.27;
    this.labels!.seen.position.x = -side * LONG * 0.27;
    this.marker(state, eye, ahead, time);
    this.film(time, dt);
    this.bits.draw(dt, this.camera.position);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private packs(state: PocztaState, tick: number, ahead: number, time: number, dt: number): void {
    const here = new Set<number>();
    for (const pack of state.packs) {
      here.add(pack.id);
      let it = this.live.get(pack.id);
      if (!it) this.live.set(pack.id, (it = { box: this.take(), pack, key: '', hop: Math.random() * 9 }));
      it.pack = pack;
      const opened = pack.seenAt > 0;
      const face = faceOf(pack);
      const key = `${face}${opened}`;
      if (key !== it.key) this.boxes.show(it.box, face, pack.kind, opened, KINDS[pack.kind].good);
      it.key = key;
      const { root, body } = it.box;
      this.spot(pack.x + ahead, pack.lane, root.position);
      const pop = opened ? clamp((tick - pack.seenAt) / 9) : 1;
      root.scale.setScalar(opened ? 1 + Math.sin(pop * Math.PI) * 0.28 : 1);
      // Bomba i budzik drżą, a gęś podskakuje. Widać to także pod fałszywym serduszkiem.
      const t = time / 1000 + it.hop;
      const ticks = pack.kind === 'bomb' && !this.calm;
      body.rotation.z = ticks ? Math.sin(t * 38) * 0.028 * (Math.sin(t * 5) > 0 ? 1 : 0.15) : 0;
      body.position.y = pack.kind === 'goose' && !this.calm ? Math.max(0, Math.sin(t * 4.3)) ** 6 * 0.28 : 0;
      if (opened || this.calm) continue;
      if (face === 'dynamite' && Math.random() < dt * 26) this.bits.add(V.copy(root.position).add(W.set(0.3, 1.14, 0.16)), [(Math.random() - 0.5) * 1.5, 1 + Math.random(), (Math.random() - 0.5) * 1.5], LOOK.fire[Math.floor(Math.random() * 3)]!, { life: 0.28, from: 0.06, fall: 2 });
      if (face === 'bottle' && Math.random() < dt * 3) this.bits.add(V.copy(root.position).add(W.set(0.22, 0.1, 0.45)), [0, 0, 0.3], '#8a6232', { life: 0.35, from: 0.055, to: 0.03, fall: 5 });
    }
    for (const [id, it] of this.live) {
      if (here.has(id)) continue;
      this.live.delete(id);
      // Zniknęła z taśmy, bo ktoś ją złapał: jedzie w łapie do niego, już otwarta.
      if (it.pack.by >= 0 && state.phase === 'play') {
        this.boxes.show(it.box, 'plain', it.pack.kind, true, KINDS[it.pack.kind].good);
        it.box.plate.visible = false;
        this.trips.push({ box: it.box, by: it.pack.by, from: it.box.root.position.clone(), at: tick });
      } else this.drop(it.box);
    }
  }

  private carry(tick: number): void {
    this.trips = this.trips.filter((trip) => {
      const k = (tick - trip.at) / RULES.grab.back;
      if (k >= 1) {
        this.drop(trip.box);
        return false;
      }
      const man = this.men[trip.by]!;
      const to = W.copy(man.home).add(V.set(0, 1.35, trip.by === this.me ? -0.7 : 0.7));
      trip.box.root.position.lerpVectors(trip.from, to, ease(k));
      trip.box.root.position.y += Math.sin(Math.PI * clamp(k)) * 0.9;
      trip.box.root.scale.setScalar(1 - 0.45 * clamp(k) ** 3);
      return true;
    });
  }

  private paint(man: Man, state: PocztaState, id: number, tick: number, time: number, dt: number, ahead: number, places: number[] | null): void {
    const p = state.players[id]!;
    const { root, figure, arm, home } = man;
    const own = id === this.me;
    man.joy = Math.max(0, man.joy - dt);
    const since = tick - man.hurt;
    const hurting = since >= 0 && since < RULES.stun.bomb && tick < p.stunUntil + 6;
    const { reach } = p;
    // Gdzie teraz ma być rękawica: tam, gdzie paczka, a w drodze powrotnej coraz bliżej.
    let out = 0;
    let licking = false;
    const goal = new THREE.Vector3();
    if (reach && state.phase === 'play') {
      const go = tick - reach.at;
      const pack = state.packs.find((it) => it.id === reach.pack);
      const fly = reach.way === 'stamp' ? RULES.stamp.fly : RULES.grab.fly;
      const back = reach.way === 'late' ? 14 : reach.way === 'stamp' ? RULES.stamp.fly : RULES.grab.back;
      const hold = reach.way === 'late' ? 12 : 0;
      const wind = reach.way === 'stamp' ? LICK : 0;
      licking = go < wind;
      out = go < fly ? clamp((go - wind) / (fly - wind)) ** 0.7 : 1 - ease((go - fly - hold) / back);
      this.spot(reach.way === 'late' || !pack ? reach.x : pack.x + ahead, reach.lane, goal).y += 0.95;
      if (reach.way === 'late' && go >= fly && go < fly + hold && !this.calm) goal.y += Math.abs(Math.sin(go * 1.3)) * 0.12;
    }
    const { calm } = this;
    const over = state.phase === 'end' || state.phase === 'over';
    const won = over && places !== null && places[id]! <= Math.max(1, Math.round(places.length / 4));
    // Nowe sięgnięcie przerywa wszystko, co generał robił z poprzednią paczką.
    const idle = !won && !reach && !hurting;
    const treat = man.got ? TREATS[man.got] : undefined;
    const fun = (tick - man.gotAt) / man.gotFor;
    const treating = idle && treat !== undefined && fun >= 0 && fun < 1;
    const sore = !won && !hurting && (!reach || reach.way === 'late') && tick - man.sore >= RULES.grab.fly && tick - man.sore < SORE && out < 0.3;
    const slyAt = (tick - man.sly) / SLY;
    const sly = idle && !treating && !sore && slyAt >= 0 && slyAt < 1;
    const bill = hurting && man.by === 'bill';

    const base = own ? Math.PI : 0;
    const want = out > 0.02 ? Math.atan2(goal.x - home.x, goal.z - home.z) : base - (own && (treating || sore || bill || licking) ? ASIDE : 0);
    const turn = Math.atan2(Math.sin(want - base), Math.cos(want - base));
    const to = base + clamp(turn, -ASIDE, out > 0.02 ? 0.8 : ASIDE);
    man.yaw += Math.atan2(Math.sin(to - man.yaw), Math.cos(to - man.yaw)) * soft(dt, 16);
    // Rzuca się na burtę razem z łapą i razem z nią wraca.
    const dive = Math.sqrt(clamp(out));
    const { lunge } = man;
    root.position.copy(home);
    root.position.z += (own ? -1 : 1) * lunge.near * dive;
    root.position.y += lunge.up * dive;
    root.rotation.set(0, man.yaw, 0);
    const joy = won || man.joy > 0;
    let pose: Stand = { hands: REST, body: {} };
    let size = 1;
    let tilt = 0;
    if (won) pose.hands = cheer(time / 1000 + id, calm);
    else if (hurting && man.by === 'goose') pose = shooPose(time / 1000 + id, calm);
    else if (bill) {
      const read = billPose(since / RULES.stun.bill);
      [pose, size] = [read, read.long];
    } else if (hurting) pose = singedPose(time / 1000 + id, calm);
    else if (licking) pose = lickPose();
    else if (out > 0.02) pose = { hands: REST, ...lungePose(dive, lunge.lean) };
    else if (sore) pose = blowPose((tick - man.sore) / 60, calm);
    else if (treating) {
      const play = treatPose(treat, fun);
      [pose, size, tilt] = [play, play.size, play.tilt];
    } else if (sly) pose = innocentPose(slyAt, calm);
    const sooty = man.by === 'bomb' && since >= 0 && since < SOOT;
    figure.sooty = sooty;
    // Czapka zostaje na bakier, póki twarz jest czarna.
    if (sooty && !hurting) pose = { ...pose, body: { ...pose.body, askew: 0.42 } };
    if (hurting && man.by === 'bomb' && !calm) {
      const k = clamp(since / 26);
      root.position.y += Math.sin(Math.PI * k) * 0.9;
      root.rotation.x = -Math.sin(Math.PI * clamp(since / 40)) * 0.35;
    }
    man.pet.visible = hurting && man.by === 'goose';
    if (man.pet.visible) {
      man.pet.rotation.y = Math.sin(time / 160) * 0.7;
      man.pet.rotation.x = calm ? 0 : Math.abs(Math.sin(time / 90)) * 0.6;
    }
    if (won && !calm) root.position.y += Math.abs(Math.sin(time / 190 + id)) * 0.16;
    figure.pose({
      loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time: time + id * 370, dt, calm,
      hands: pose.hands, body: pose.body, legs: pose.legs, act: figure.actAt(tick),
      mood: joy ? { kind: 'joy' } : bill ? { kind: 'tired' } : hurting ? { kind: 'fear' } : sore ? { kind: 'hurt' } : undefined,
    });
    root.updateMatrixWorld(true);
    if (out > 0.02) {
      // Prawa ręka celuje w paczkę, a lewa trzyma się burty.
      figure.grip(0, W.copy(figure.palms[0].getWorldPosition(W)).lerp(goal, clamp(out * 3)));
      if (lunge.edge !== null && dive > 0.3) figure.grip(1, W.set(root.position.x + (own ? -0.55 : 0.55), TOP + 0.2, lunge.edge));
      root.updateMatrixWorld(true);
    }
    const thing = bill ? 'bill' : treating ? man.got : null;
    for (const [kind, it] of Object.entries(man.held)) it.visible = kind === thing;
    const palm = (i: 0 | 1, to: THREE.Vector3) => root.worldToLocal(figure.palms[i].getWorldPosition(to));
    if (thing) {
      const it = (man.held[thing] ??= HELD[thing]!());
      if (!it.parent) root.add(it);
      it.visible = true;
      palm(0, it.position);
      if (thing === 'bill') it.position.lerp(palm(1, V), 0.5).setZ(it.position.z + 0.05);
      else if (thing === 'cash' || thing === 'mum') it.position.lerp(palm(1, V), 0.5).setZ(it.position.z + 0.06);
      // Rachunek sięga podłogi, a reszta leży w dłoni.
      if (thing === 'bill') it.scale.set(1, Math.max(0.05, (it.position.y - 0.05) * size), 1);
      else it.scale.setScalar(size);
      it.rotation.set(thing === 'bottle' ? -tilt : 0, thing === 'sausage' ? 0.9 : 0, 0);
    }
    if (sooty && since > 26 && since < SMOKE && !calm && Math.random() < dt * 22) {
      figure.palms[Math.random() < 0.5 ? 0 : 1].getWorldPosition(V);
      this.bits.add(V, [(Math.random() - 0.5) * 0.3, 1, (Math.random() - 0.5) * 0.3], LOOK.smoke[Math.floor(Math.random() * 3)]!, { life: 0.9, from: 0.09, to: 0.24, fall: -0.6, drag: 1 });
    }
    man.swell.visible = sore;
    if (sore) {
      const t = (tick - man.sore - RULES.grab.fly) / (SORE - RULES.grab.fly);
      palm(0, man.swell.position);
      man.swell.scale.setScalar(Math.min(1, 0.5 + t * 4) * (1 - 0.4 * ease((t - 0.7) / 0.3)) * (calm ? 1 : 1 + 0.08 * Math.sin(time / 60)));
      if (!calm && blowPose((tick - man.sore) / 60).puff > 0.5 && Math.random() < dt * 24) this.bits.add(root.localToWorld(V.copy(man.swell.position)), [(Math.random() - 0.5) * 0.8, 0.5, own ? -1 : 1], LOOK.white, { life: 0.35, from: 0.03, to: 0.09, fall: 0 });
    }

    man.sticker.visible = licking || (reach?.way === 'stamp' && tick - reach.at < RULES.stamp.fly);
    if (licking) palm(0, man.sticker.position).setZ(man.sticker.position.z + 0.14);
    arm.root.visible = out > 0.03;
    if (!arm.root.visible) return;
    const hand = figure.palms[0].getWorldPosition(W);
    const long = hand.distanceTo(goal) * out;
    arm.root.position.copy(hand);
    arm.root.lookAt(goal);
    arm.pole.scale.z = Math.max(0.05, long);
    arm.glove.position.z = long;
    // Przy stemplu rękawica klepie płasko, a przy łapaniu zaciska się na paczce.
    arm.glove.rotation.x = reach?.way === 'stamp' ? 0.9 : 0.45;
    if (man.sticker.visible) root.worldToLocal(man.sticker.position.copy(arm.root.localToWorld(V.set(0, -0.2, long + 0.15))));
  }

  /** Złota ramka wokół paczki pod myszą. */
  private marker(state: PocztaState, eye: number, ahead: number, time: number): void {
    const me = state.players[eye];
    const pack = state.packs.find((it) => it.id === this.aim);
    this.aimMark.visible = Boolean(me && pack && state.phase === 'play' && isOpen(pack) && isFree(state, me));
    if (!this.aimMark.visible) return;
    this.spot(pack!.x + ahead, pack!.lane, this.aimMark.position).y += 0.03;
    const beat = this.calm ? 0 : Math.sin(time / 110) * 0.03;
    this.aimMark.scale.set(1.04 + beat, 1, 0.88 + beat);
  }

  private film(time: number, dt: number): void {
    const { camera, size, deep } = this;
    this.quake *= Math.exp(-dt * 6);
    const shake = this.calm ? 0 : this.quake;
    camera.aspect = size.width / size.height;
    camera.fov = Math.min(60, Math.max(FOV, (FOV * 1.72) / camera.aspect));
    // Im więcej rzędów paczek i generałów, tym kamera stoi dalej i patrzy bardziej w głąb.
    const extra = (this.lanes - 3) * 0.95;
    const rows = this.men.length > 9 ? 1 : 0;
    camera.position.set(Math.sin(time / 19) * shake * 0.14, 10 + extra + rows * 0.3 + Math.sin(time / 15) * shake * 0.12, deep / 2 + 9.9 + extra * 0.8 + rows * 0.6);
    camera.rotation.set(-THREE.MathUtils.degToRad(37 - rows * 2.4), 0, Math.sin(time / 23) * shake * 0.016, 'YXZ');
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}
