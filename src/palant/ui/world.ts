import * as THREE from 'three';
import type { Look } from '../../game/shell.ts';
import { Bits } from '../../scrap/ui/bits.ts';
import { FIELD_MOODS, fieldModel, fieldSky, lightField, sackWall, waveFlag, type Field } from '../../ui/field.ts';
import { Art, Figure } from '../../ui/figure.ts';
import { Glances } from '../../ui/gaze.ts';
import { bake, group } from '../../ui/kit.ts';
import { corners } from '../../ui/marks.ts';
import { batPose, cheer, flail, lobPose, stance, SWING_TIME, wayOf, type Body, type Hands, type Motion, type Swing } from '../../ui/moves.ts';
import { Quality } from '../../ui/quality.ts';
import { glow } from '../../ui/yard.ts';
import { LOOK } from '../data/look.ts';
import { RULES } from '../data/rules.ts';
import { ballsWanted, canThrow, FUSE, isIn, nextBall, targetOf } from '../sim/palant.ts';
import type { Ball, GameEvent, PalantState } from '../sim/types.ts';
import { batModel, grenadeModel, pitModel, posePit } from './models.ts';

export type Spot = { x: number; y: number; on: boolean };
type Man = {
  root: THREE.Group;
  /** Obrót w locie idzie wokół środka ciała, a nie wokół stóp. */
  spin: THREE.Group;
  figure: Figure;
  bat: THREE.Group;
  fat: THREE.Group;
  yaw: number;
  /** Kiedy wybuchł i czy wylatuje za worki. */
  blast: number;
  gone: boolean;
  /** Kiedy zaczął wracać do koła. */
  back: number;
  joy: number;
  /** Ostatni zamach: kiedy, jaki, który granat i gdzie się spotkali, w układzie generała. */
  swing: { at: number; kind: Swing; ball: number; spot: [number, number, number] };
  /** Kiedy rzucił zza worków i granat, który ma w dłoni. */
  lob: number;
  round: THREE.Group;
};
type Marker = { rim: THREE.Mesh; still: THREE.Mesh };

const V = new THREE.Vector3();
const W = new THREE.Vector3();
const FOV = 40;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const soft = (dt: number, speed: number) => 1 - Math.exp(-dt * speed);
const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };
/** Tu kij spotyka granat: przed generałem, po jego prawej. */
const STRIKE = { far: 1.02, side: 0.42, high: 1.42 };
/** Obręcz kurczy się zawsze tak samo szybko, więc chwila uderzenia wygląda co raz tak samo. */
const RING = { size: 0.92, grow: 0.052, seen: 62 };
const GRAVITY = 9.5;
const AIR = 46;
/** Tak daleko za kołem stoi ten, kto odpadł: brzuchem przy workach. */
const OUT = 2.95;
/** Lewa dłoń na workach. */
const SACK = { x: 0.44, y: 0.84, z: 0.7 } as const;
const SOOT = 120;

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
  private readonly pit = pitModel();
  private readonly shell = grenadeModel();
  private readonly models = { bat: batModel(false), fat: batModel(true) };
  private readonly shells: THREE.Group[] = [];
  private readonly markers: Marker[] = [];
  private readonly craters = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 11).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#80623e' }), 48);
  /** Komu teraz gracz pośle granat: cztery groty wokół nóg i pas strzałek. */
  private readonly mark = corners(LOOK.gold);
  private readonly way: THREE.Mesh;
  private readonly glances = new Glances();
  private field: Field | null = null;
  private men: Man[] = [];
  private me = 0;
  private n = 0;
  private r = 6;
  private digs = 0;
  private quake = 0;
  /** Ile sekund temu szeregowy podał granat. */
  private gave = 9;
  private duck = 0;
  private size = { width: 1, height: 1 };
  private pull = 0;
  /** Kogo wskazuje mysz. */
  aim = -1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.quality = new Quality(this.renderer, [this.sun]);
    this.craters.frustumCulled = false;
    this.craters.receiveShadow = true;
    this.way = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ map: arrows(), transparent: true, depthWrite: false, opacity: 0.85 }));
    this.way.renderOrder = 3;
    this.scene.add(this.sun, this.sun.target, this.sky, this.bits.mesh, this.pit.root, this.craters, this.mark, this.way);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height };
    this.quality.resize(width, height, ratio);
  }

  /** Własny stoi najbliżej kamery, a reszta dookoła. */
  private angle(id: number): number {
    return (((id - this.me + this.n) % this.n) / this.n) * Math.PI * 2;
  }
  private stand(id: number, far: number, out: THREE.Vector3): THREE.Vector3 {
    const a = this.angle(id);
    return out.set(Math.sin(a) * far, 0, Math.cos(a) * far);
  }
  private strike(id: number, out: THREE.Vector3): THREE.Vector3 {
    const a = this.angle(id);
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const far = this.r - STRIKE.far;
    // Twarzą do środka prawa ręka jest po stronie (-cos, sin).
    return out.set(s * far + c * STRIKE.side, STRIKE.high, c * far - s * STRIKE.side);
  }

  reset(cast: readonly number[], state: PalantState, human: number): void {
    this.art.refresh();
    for (const man of this.men) this.scene.remove(man.root);
    this.n = cast.length;
    this.me = Math.max(0, human);
    this.r = Math.max(4.7, this.n * 0.74);
    this.men = cast.map((general, id) => {
      const figure = new Figure(this.art, general, false);
      const [bat, fat] = [this.models.bat.clone(), this.models.fat.clone()];
      const round = this.shell.clone();
      round.scale.setScalar(0.95);
      figure.root.add(bat, fat, round);
      const spin = group(figure.root);
      figure.root.position.y = -1;
      const root = group(spin);
      this.scene.add(root);
      return { root, spin, figure, bat, fat, yaw: this.angle(id) + Math.PI, blast: -999, gone: false, back: -999, joy: 0, swing: { at: -999, kind: 'hit', ball: -1, spot: [0, 0, 0] }, lob: -999, round };
    });
    if (this.field) this.scene.remove(this.field.root);
    const moods = Object.values(FIELD_MOODS);
    const mood = moods[Math.abs(state.rng) % moods.length]!;
    this.field = fieldModel(this.r + 1.5, mood, this.n, [this.r - 1.35, this.r + 1.15]);
    this.field.root.add(bake(sackWall(this.r + 2.1, 0.42, Math.PI * 2 - 0.42, 2), { vary: 0.08 }));
    lightField(this.sun, this.sky, mood, this.r + 5);
    this.scene.background = fieldSky(mood);
    this.scene.fog = new THREE.Fog(mood.haze, 40, 240);
    this.scene.add(this.field.root);
    this.craters.count = this.digs = 0;
    this.bits.clear();
    this.glances.reset();
    this.quake = this.pull = 0;
    this.aim = -1;
  }

  onEvents(events: readonly GameEvent[], state: PalantState, human: number): void {
    const { bits } = this;
    for (const e of events) {
      if (e.type === 'hit' || e.type === 'tap') {
        const man = this.men[e.player]!;
        man.swing = { at: state.tick, kind: e.type === 'tap' ? 'tap' : e.how === 'good' ? 'hit' : e.how, ball: e.ball, spot: this.local(man, e.player) };
        this.strike(e.player, V);
        const best = e.type === 'hit' && e.how === 'perfect';
        bits.burst(V, best ? 20 : 8, best ? 7 : 4, best ? LOOK.spark : [LOOK.white, LOOK.wood], { from: best ? 0.13 : 0.09, to: 0.02, life: best ? 0.45 : 0.3, up: 0.9 });
        if (e.player === human) this.quake = Math.max(this.quake, best ? 0.28 : 0.14);
      }
      if (e.type === 'whiff') {
        const man = this.men[e.player]!;
        man.swing = { at: state.tick, kind: 'miss', ball: -1, spot: this.local(man, e.player) };
      }
      if (e.type === 'serve') this.gave = 0;
      if (e.type === 'throw') this.men[e.player]!.lob = state.tick;
      if (e.type === 'back') this.men[e.player]!.back = state.tick;
      if (e.type === 'blast') {
        const man = this.men[e.player]!;
        Object.assign(man, { blast: state.tick, gone: e.lives === 0 });
        this.stand(e.player, this.r - 0.5, V).setY(0.9);
        bits.burst(V, 44, 10, LOOK.fire, { from: 0.55, to: 0.05, life: 0.7, up: 1.2 });
        bits.burst(V, 16, 5, LOOK.smoke, { from: 0.32, to: 0.62, life: 0.8, fall: -2.5, drag: 2, up: 1.1 });
        bits.burst(V, 30, 11, LOOK.dirt, { from: 0.22, to: 0.12, life: 1.2, up: 1.5 });
        this.crater(V.x, V.z);
        this.quake = Math.max(this.quake, e.player === human ? 1.3 : 0.4);
        this.glances.notice(e.player, 1.2);
        if (e.by >= 0) this.men[e.by]!.joy = 1.3;
        if (e.by >= 0) this.men[e.by]!.figure.feel('joy', 1.6);
      }
    }
  }

  /** Miejsce spotkania z granatem w układzie generała, czyli tam, gdzie jest naprawdę, także gdy patrzy w bok. */
  private local(man: Man, id: number): [number, number, number] {
    const at = this.strike(id, V).sub(this.stand(id, this.r, W)).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -man.yaw);
    return [at.x, at.y, at.z];
  }

  private crater(x: number, z: number): void {
    V.set(x, 0.02 + (this.digs % 8) * 0.004, z);
    const m = new THREE.Matrix4().makeRotationY(this.digs * 2.1).scale(W.set(0.78, 1, 0.78)).setPosition(V);
    this.craters.setMatrixAt(this.digs++ % 48, m);
    this.craters.count = Math.min(48, this.digs);
    this.craters.instanceMatrix.needsUpdate = true;
  }

  private project(v: THREE.Vector3): Spot {
    v.project(this.camera);
    return { x: ((v.x + 1) / 2) * this.size.width, y: ((1 - v.y) / 2) * this.size.height, on: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.1 };
  }
  /** Nad czapką. */
  crown(id: number): Spot {
    const man = this.men[id]!;
    return this.project(W.copy(man.root.position).setY(Math.min(4.5, man.root.position.y) + 2.5));
  }
  /** Żywy generał najbliżej myszy, bez gracza `own`. */
  pick(state: PalantState, x: number, y: number, own: number): number {
    let [best, near] = [-1, Infinity];
    state.players.forEach((p, id) => {
      if (id === own || !isIn(p)) return;
      const spot = this.project(this.stand(id, this.r, W).setY(1.2));
      const far = Math.hypot(spot.x - x, spot.y - y);
      if (far < near) [near, best] = [far, id];
    });
    return best;
  }

  render({ state, alpha, time, dt, eye }: Look<PalantState>): void {
    if (!this.field) return;
    const moving = state.phase === 'play' || state.phase === 'end';
    const tick = state.tick + (moving ? alpha : 0);
    this.people(state, tick, dt);
    this.men.forEach((man, id) => this.paint(man, state, id, tick, time, dt));
    this.balls(state, tick, time, eye);
    this.target(state, time, eye);
    this.gave += dt;
    // Wynurza się chwilę przed podaniem. Granat oddaje dokładnie wtedy, gdy ten zaczyna lecieć.
    const short = state.phase !== 'end' && state.phase !== 'over' && state.balls.filter((ball) => ball.crowd < 0).length < ballsWanted(state);
    const soon = short ? ease(1 - (state.serveAt - tick) / 20) : 0;
    const give = Math.max(soon, 1 - ease((this.gave - 0.1) / 0.14));
    const dive = ease((this.gave - 0.12) / 0.14) * (1 - ease((this.gave - 0.8) / 0.25));
    const over = state.balls.some((ball) => Math.abs((tick - ball.at) / (ball.land - ball.at) - 0.5) < 0.16);
    this.duck += ((over ? 1 : 0) - this.duck) * soft(dt, 14);
    posePit(this.pit, give, give > 0.5 ? 0 : Math.max(this.duck, dive), soon > 0.05, this.calm);
    this.pit.helper.root.rotation.y = Math.sin(time / 1900) * 2.4;
    if (!this.calm) waveFlag(this.field.flag, time);
    this.film(state, time, dt, eye);
    this.bits.draw(dt, this.camera.position);
    this.quality.frame();
    this.renderer.render(this.scene, this.camera);
  }

  private people(state: PalantState, tick: number, dt: number): void {
    const also = state.balls.map((ball) => this.where(ball, tick, new THREE.Vector3()));
    // Każdy patrzy na granat, który do niego leci, a reszta na najszybszy.
    const first = state.balls.reduce((best, ball, i) => (best < 0 || ball.land < state.balls[best]!.land ? i : best), -1);
    this.glances.update(this.men.map((man) => man.figure), dt, {
      range: 30, also,
      focus: (id) => {
        const mine = state.balls.indexOf(nextBall(state, id)!);
        // Po uderzeniu w punkt odprowadza granat wzrokiem.
        const { at, kind, ball: sent } = this.men[id]!.swing;
        const gone = kind === 'perfect' && tick - at < 45 ? state.balls.findIndex((ball) => ball.id === sent) : -1;
        if (gone >= 0) return this.n + gone;
        return mine >= 0 ? this.n + mine : first >= 0 ? this.n + first : -1;
      },
    });
  }

  private paint(man: Man, state: PalantState, id: number, tick: number, time: number, dt: number): void {
    const p = state.players[id]!;
    const { root, spin, figure } = man;
    man.joy = Math.max(0, man.joy - dt);
    const ball = nextBall(state, id);
    const inside = isIn(p);
    const home = this.stand(id, inside ? this.r : this.r + OUT, W);
    root.position.set(home.x, 0, home.z);
    spin.position.set(0, 1, 0);
    spin.rotation.set(0, 0, 0);
    const a = this.angle(id);
    const since = tick - man.blast;
    let motion: Motion | undefined;
    if (since >= 0 && since < RULES.down) {
      // Najpierw lot z saltem, potem leżenie i wstawanie.
      const k = clamp(since / AIR);
      const far = this.r + (man.gone ? OUT * k : 0) + (man.gone ? 0 : Math.sin(Math.PI * k) * 0.25);
      this.stand(id, far, root.position);
      root.position.y = (man.gone ? 6.6 : 3.7) * 4 * k * (1 - k);
      if (k < 1) {
        spin.rotation.x = this.calm ? 0 : -Math.PI * 2 * (man.gone ? 2 : 1) * ease(k);
        motion = { kind: 'fall', at: 0.25 + k * 0.5 };
      } else motion = { kind: 'rise', at: (since - AIR) / (RULES.down - AIR) };
    } else if (tick - man.back >= 0 && tick - man.back < 50) {
      // Wraca zza worków jednym susem.
      const k = (tick - man.back) / 50;
      this.stand(id, this.r + OUT * (1 - ease(k)), root.position);
      root.position.y = 2.1 * 4 * k * (1 - k);
      motion = { kind: 'jump', at: k };
    }

    // Patrzy tam, skąd leci granat, a bez niego w stronę wybranej osoby.
    const calmDown = state.phase === 'end' || state.phase === 'over';
    const from = ball && ball.from >= 0 && ball.from !== id ? ball.from : -1;
    const whom = ball ? from : targetOf(state, id, p.aim);
    let want = a + Math.PI;
    if (calmDown) want = a + Math.PI + (Math.atan2(Math.sin(-a - Math.PI), Math.cos(-a - Math.PI)));
    else if (whom >= 0) {
      this.stand(whom, this.r, V);
      const turn = Math.atan2(V.x - home.x, V.z - home.z) - (a + Math.PI);
      want = a + Math.PI + clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -0.85, 0.85) * 0.75;
    }
    man.yaw += Math.atan2(Math.sin(want - man.yaw), Math.cos(want - man.yaw)) * soft(dt, 12);
    root.rotation.y = man.yaw;
    const won = calmDown && (inside || man.joy > 0);
    const left = ball ? ball.land - tick : 99;
    const flying = since >= 0 && since < AIR && !this.calm;
    const ready = inside && !motion && !won;
    const out = !inside && !motion && !won;
    // Im bliżej granat, tym mocniej się składa. Kto jeszcze kończy poprzedni ruch, przed następnym granatem i tak zdąży.
    const went = (tick - man.swing.at) / 60;
    const { kind, spot } = man.swing;
    const long = (p.lockUntil - p.swingAt) / 60;
    const late = went < 0.12 || kind === 'miss' ? 0 : ease((16 - left) / 12);
    const swing = went >= 0 && late < 1 ? { kind, since: kind === 'miss' ? went : went + late * (SWING_TIME[kind] - went), at: spot, ...(kind === 'miss' ? { long } : {}) } : undefined;
    const bat = ready ? batPose(1 - left / 48, time / 1000 + id, swing, this.calm) : null;
    const armed = canThrow(state, id);
    const lob = out ? lobPose((tick - man.lob) / 60) : null;
    const wild = flying ? flail(time / 1000 + id) : null;
    const body: Body | undefined = bat?.body ?? lob?.body;
    const hands: Hands | undefined = won ? cheer(time / 1000 + id, this.calm) : lob ? [null, SACK] : undefined;
    const sooty = since >= 0 && since < SOOT;
    figure.sooty = sooty;
    figure.root.rotation.y = bat?.spin ?? 0;
    figure.pose({
      loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time: time + id * 370, dt, calm: this.calm,
      ...(motion && !this.calm ? { motion } : {}), hands, body, legs: bat?.legs ?? wild?.legs ?? (out ? stance(0.03, 0.1) : undefined),
      mood: won || man.joy > 0 ? { kind: 'joy' } : sooty ? { kind: 'hurt' } : ball && left < 60 ? { kind: 'anger', power: 0.9 } : !inside ? { kind: 'anger', power: 0.4 } : undefined,
    });
    const stick = p.gear ? man.fat : man.bat;
    man.bat.visible = !p.gear;
    man.fat.visible = p.gear;
    man.round.visible = out && armed;
    if (bat) figure.wield(stick, bat.way, bat.hand, bat.free);
    else if (wild) {
      figure.wield(stick, wayOf(-1.5, 0.5), wild.hands[0], wild.hands[1]);
    } else if (out && lob) {
      // Kij stoi oparty o worki, a w dłoni jest granat na następny rzut.
      stick.position.set(-0.95, 0.22, 0.42);
      stick.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, V.set(0.06, 0.95, 0.3).normalize());
      const beat = ((time / 1000 + id * 0.37) % 1.7) / 0.62;
      const toss = !armed || this.calm || beat > 1 ? 0 : 4 * beat * (1 - beat);
      const [x, y, z] = lob.hand;
      const at = figure.root.worldToLocal(figure.grip(0, figure.root.localToWorld(V.set(x, y + toss * 0.07, z))));
      man.round.position.copy(at).y += 0.27 + toss * 0.62;
      man.round.rotation.set(toss ? beat * Math.PI * 2 : 0, 0, 0);
    } else figure.wield(stick, won ? wayOf(-0.5, 1.2) : wayOf(-1.1, 0.06));
    if (won && !this.calm) root.position.y += Math.abs(Math.sin(time / 190 + id)) * 0.16;
  }

  /** Gdzie jest granat. Po czasie leci dalej, prosto w brzuch. */
  private where(ball: Ball, tick: number, out: THREE.Vector3): THREE.Vector3 {
    const from = ball.from < 0 ? W.set(0, 0.9, 0) : ball.at === ball.land ? this.strike(ball.to, W) : this.origin(ball);
    const [fx, fy, fz] = [from.x, from.y, from.z];
    const to = this.strike(ball.to, V);
    const long = (ball.land - ball.at) / 60;
    const t = clamp((tick - ball.at) / (ball.land - ball.at));
    const arc = Math.min(5.4, (GRAVITY * long * long) / 8 + 0.15);
    out.set(fx + (to.x - fx) * t, fy + (to.y - fy) * t + 4 * arc * t * (1 - t), fz + (to.z - fz) * t);
    const late = clamp((tick - ball.land) / FUSE);
    if (late) out.lerp(this.stand(ball.to, this.r - 0.35, W).setY(1.1), late);
    return out;
  }
  private origin(ball: Ball): THREE.Vector3 {
    return ball.crowd >= 0 ? this.stand(ball.from, this.r + 2.9, W).setY(1.9) : this.strike(ball.from, W);
  }

  private balls(state: PalantState, tick: number, time: number, eye: number): void {
    while (this.shells.length < state.balls.length) {
      const halo = glow('#ff9a3d', 1.5, 0.9);
      const model = group(this.shell.clone(), halo);
      model.scale.setScalar(1.12);
      const still = ring(RING.size - 0.07, RING.size + 0.07, LOOK.white, 48);
      const rim = ring(0.93, 1.05, LOOK.white, 48);
      this.shells.push(model);
      this.markers.push({ rim, still });
      this.scene.add(model, rim, still);
    }
    this.shells.forEach((model, i) => {
      const ball = state.balls[i];
      const { rim, still } = this.markers[i]!;
      model.visible = Boolean(ball);
      rim.visible = still.visible = false;
      if (!ball) return;
      this.where(ball, tick, model.position);
      const mine = ball.to === eye;
      if (!this.calm) model.rotation.set(time / 130 + ball.id, time / 310, ball.id);
      const hot = ball.fly < 44;
      if (!this.calm || Math.floor(time / 50) % 3 === 0) this.bits.add(model.position, [(Math.random() - 0.5) * 0.8, 0.6, (Math.random() - 0.5) * 0.8], hot ? LOOK.fire[1 + Math.floor(Math.random() * 3)]! : mine ? LOOK.gold : '#ffffff', { life: hot ? 0.42 : 0.3, from: hot ? 0.16 : 0.1, fall: 0 });
      const left = ball.land - tick;
      if (left > RING.seen + 20) return;
      const at = this.stand(ball.to, this.r, V);
      const show = clamp((RING.seen + 20 - left) / 20);
      const now = Math.abs(left) <= RULES.swing.perfect + 1;
      for (const [mesh, size] of [[rim, RING.size + Math.max(-0.35, left * RING.grow)], [still, RING.size]] as const) {
        mesh.visible = true;
        mesh.position.set(at.x, mesh === rim ? 0.075 : 0.06, at.z);
        mesh.scale.setScalar(mesh === rim ? size : 1);
        const paint = mesh.material as THREE.MeshBasicMaterial;
        paint.color.set(mine ? (now ? LOOK.green : LOOK.gold) : LOOK.white);
        paint.opacity = (mine ? (mesh === rim ? 1 : 0.95) : 0.42) * show;
      }
    });
  }

  /** Strzałki od gracza do wybranej osoby. */
  private target(state: PalantState, time: number, eye: number): void {
    const me = state.players[eye];
    const can = Boolean(me) && state.phase !== 'end' && state.phase !== 'over' && (isIn(me!) || canThrow(state, eye));
    const whom = can ? targetOf(state, eye, this.aim) : -1;
    this.mark.visible = this.way.visible = whom >= 0;
    if (whom < 0) return;
    const from = this.stand(eye, isIn(me!) ? this.r - 1.2 : this.r + 1.6, new THREE.Vector3());
    const to = this.stand(whom, this.r, V);
    this.mark.position.set(to.x, 0.09, to.z);
    this.mark.scale.setScalar(1.05 + (this.calm ? 0 : Math.sin(time / 160) * 0.05));
    const long = from.distanceTo(to) - 1.3;
    this.way.visible = long > 0.5;
    this.way.position.set(from.x, 0.05, from.z);
    this.way.rotation.y = Math.atan2(from.x - to.x, from.z - to.z);
    this.way.scale.set(0.62, 1, long);
    const { map } = this.way.material as THREE.MeshBasicMaterial;
    map!.repeat.set(1, long / 0.9);
    map!.offset.y = this.calm ? 0 : -(time / 900) % 1;
  }

  private film(state: PalantState, time: number, dt: number, eye: number): void {
    const { camera, size, r } = this;
    const out = eye >= 0 && !isIn(state.players[eye]!);
    this.pull += ((out ? 1 : 0) - this.pull) * soft(dt, 2.2);
    this.quake *= Math.exp(-dt * 5);
    const shake = this.calm ? 0 : this.quake;
    const sway = eye < 0 && !this.calm ? Math.sin(time / 6000) * 0.5 : 0;
    camera.aspect = size.width / size.height;
    camera.fov = Math.min(64, Math.max(FOV, (FOV * 1.5) / camera.aspect));
    // Tak wysoko i daleko, żeby własne nogi i najdalsze nazwisko zmieściły się w kadrze przy każdej liczbie osób.
    const high = 5.1 + r * 0.5 + this.pull * 1.2;
    const back = r + high + this.pull * 1.9;
    camera.position.set(Math.sin(sway) * back + Math.sin(time / 19) * shake * 0.16, high + Math.sin(time / 15) * shake * 0.14, Math.cos(sway) * back);
    camera.rotation.set(-THREE.MathUtils.degToRad(28.3 - this.pull * 1.5), sway, 0, 'YXZ');
    camera.rotateZ(Math.sin(time / 23) * shake * 0.02);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}

function ring(inner: number, outer: number, color: string, sides: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, sides).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
  mesh.renderOrder = 4;
  return mesh;
}

/** Złote groty jeden za drugim. */
function arrows(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.strokeStyle = LOOK.gold;
  ctx.lineWidth = 13;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(12, 44);
  ctx.lineTo(32, 22);
  ctx.lineTo(52, 44);
  ctx.stroke();
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
