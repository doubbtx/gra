import * as THREE from 'three';
import { GENERALS, type General } from '../data/generals.ts';
import { stackHeight } from '../sim/match.ts';
import { bodyRadius, bulletMesh, generalModel, HEAD_TOP, HIP, hatMesh, type GeneralModel } from './model.ts';
import { bake, ball, group, limb, put, tube } from './kit.ts';
import { ANKLE, actLength, actPose, advance, armPose, elbowAt, shotPose, type Act, legPose, motionLeg, motionPose, still, trunk, type Motion, type MotionPose, hitAt, hitPose, HIT_TICKS, type Body, type Hands, type Hold, type Legs, type Hit, type Impact } from './moves.ts';
import { contact, trimmings } from './decorations.ts';
import { heads } from './heads.ts';
import { armPoints, NECK, SHOULDER, rig } from './rig.ts';
import { applyFace, calmFace, FACE, mixMoods, type Mood, type Moods } from './face.ts';
import { ahead, blinkAt, follow } from './gaze.ts';
import { TICKS_PER_SECOND } from '../data/rules.ts';
import { UNITS } from './yard.ts';

const MAX_HATS = 40;
const HAT_SCALE = 1.12;

/** Lot trafionego. Współrzędne to środek ciała, nie stopy. */
type Flight = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; tilt: number; spin: number; down: boolean };

export type Pose = {
  loaded: boolean;
  speed: number;
  /** Metry modelu na sekundę, gdy plansza ma własną skalę. */
  pace?: number;
  motion?: Motion;
  /** Od 0 do 1 po dotknięciu ziemi, także bez pełnej pozy lądowania. */
  landing?: number;
  hit?: Hit;
  /** Tylko faktyczne ogłuszenie na ziemi. Pole stunned służy też do innych reakcji. */
  stunLeft?: number;
  calm?: boolean;
  /** Minigra sama ustawia prawą rękę, np. przy niesieniu. */
  holdRight?: boolean;
  /** Zamach, rzut, pchnięcie, sięganie albo strzał. Zwykle z `Figure.actAt`. */
  act?: Act | undefined;
  /** Rzecz niesiona w obu rękach: środek i połowa szerokości, w metrach modelu. Kładzie się ją do `Figure.load`. */
  carry?: Load | null;
  /** Dłonie w danym miejscu, prawa i lewa. Tak się pracuje, trzyma karty i podnosi ręce na podium. */
  hands?: Hands | undefined;
  /** Nakładka na tułów i głowę, po kroku i czynności. Minigra podaje gotowe kąty, także przy `calm`. */
  body?: Body | undefined;
  /** Nogi ustawione ręcznie, prawa i lewa. Zwykle ze `stance`. */
  legs?: Legs | undefined;
  /** Zez po ciosie w głowę, od 0 do 1. */
  cross?: number;
  /** Przymknięte oko, tak się celuje: prawe na plusie, lewe na minusie, do 1. */
  wink?: number;
  /** Ruch w bok, w prawo dodatni. */
  sideSpeed: number;
  /** Ruch w stronę, w którą generał patrzy, ujemny to tyłem. Bez tego zakładamy, że idzie przodem. */
  forward?: number;
  slope: number;
  charging: boolean;
  stunned: boolean;
  /** Mina z siłą od 0 do 1. Ból po ciosie, oszołomienie i strach przy upadku figurka robi sama. */
  mood?: { kind: Mood; power?: number };
  /** Bez czapki na głowie. */
  bare?: boolean;
  stack: readonly number[];
  time: number;
  dt: number;
};

export type Load = { y: number; z: number; half: number };

/** Środek ciała nad podeszwami i grubość leżącego generała, w metrach. */
const CENTRE = 1;
const LYING = 0.6;
/** Środek twarzy nad szyją. */
const FACE_UP = 0.26;
const LAUNCH_SPEED = 9.5;
const HALF_TURN = Math.PI / 2;
const GAZE = new THREE.Quaternion();
const TILT = new THREE.Euler(0, 0, 0, 'YXZ');
const SPOT = new THREE.Vector3();
const TURN = new THREE.Quaternion();
const [BONE, AIM] = [new THREE.Vector3(), new THREE.Vector3()];
/** Dłoń jest trochę przed nadgarstkiem. */
const PALM = 0.08;
const GLOVE = 0.135;
/** Każda figurka mruga w innym momencie. */
let born = 0;

/** Generał ze stosem czapek. Ten sam kod rysuje rywali na placu i Twoją figurkę w rogu. */
export class Figure {
  readonly root = new THREE.Group();
  private readonly waist = new THREE.Group();
  private readonly model: GeneralModel;
  private readonly hats: THREE.Mesh[] = [];
  private readonly art: Models;
  private readonly gun: boolean;
  private readonly joints: ReturnType<typeof rig>;
  private readonly reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  private movement = still();
  private readonly legX: readonly number[];
  private foot: number | null = null;

  /** Miejsce kontaktu buta z ziemią w tej klatce, dla istniejących efektów pyłu. */
  footstep(): THREE.Vector3 | null {
    return this.foot === null ? null : this.joints.legs[this.foot]!.ankle.getWorldPosition(new THREE.Vector3());
  }
  private tumbleAt = 0;
  /** Wygładzone: rozmach kroku, skręt nóg i pochylenie tułowia. Dzięki temu nic nie przeskakuje z klatki na klatkę. */
  private direction = 1;
  private hips = 0;
  private leanX = 0;
  private leanZ = 0;
  private swayX = 0;
  private swayV = 0;
  private lastSide = 0;
  flight: Flight | null = null;

  /** `gun: false` daje generała z pustymi rękami. */
  constructor(art: Models, general: number, gun = true) {
    this.art = art;
    this.gun = gun;
    const source = art.generals[general]!;
    const legs = source.legs.map((l) => l.clone()) as GeneralModel['legs'];
    // Tułów wisi na biodrach, więc przy pochyleniu nie odjeżdża od nóg.
    const upper = new THREE.Group();
    upper.position.y = -HIP;
    const armed = source.armed.clone();
    const empty = source.empty.clone();
    const free = source.free.clone();
    const arms: THREE.Object3D[] = [source.armed, source.empty, source.free];
    for (const child of source.upper.children) if (!arms.includes(child)) upper.add(child.clone());
    upper.add(armed, empty, free);
    const hat = source.hat.clone();
    upper.add(hat);
    this.model = { general: source.general, mounts: source.mounts, root: this.root, upper, legs, armed, empty, free, hat };
    this.model.hat.position.set(0, HEAD_TOP, 0);
    for (const leg of legs) leg.rotation.order = 'YXZ';
    this.waist.position.y = HIP;
    this.waist.add(upper);
    this.root.add(...legs, this.waist);
    this.joints = rig(this.model);
    upper.add(this.load);
    this.legX = this.joints.legs.map(({ leg }) => leg.position.x);
    this.joints.arms.forEach(({ wrist }, i) => {
      this.palms[i]!.position.z = PALM;
      wrist.add(this.palms[i]!);
    });
  }

  get general(): General {
    return this.model.general;
  }

  /** Rzecz niesiona w obu rękach. Idzie razem z dłońmi. */
  readonly load = new THREE.Group();
  /** Środek prawej i lewej dłoni. Co tu leży, tego generał naprawdę się trzyma. */
  readonly palms: readonly [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  /** Jak mocno ręka trzyma się miejsca z `hands` albo `carry`, od 0 do 1. */
  private readonly grasp = [0, 0];
  private readonly held: Hold[] = [{ x: -0.6, y: 0.8, z: 0.4 }, { x: 0.6, y: 0.8, z: 0.4 }];
  private done?: { kind: Act['kind']; tick: number; lead: number; far?: number | undefined };

  /** Czynność, która dzieje się w tym ticku, a z `lead` dopiero za tyle ticków. */
  act(kind: Act['kind'], tick: number, lead = 0, far?: number): void {
    this.done = { kind, tick: tick + lead, lead, far };
  }

  actAt(now: number): Act | undefined {
    if (!this.done) return undefined;
    const { kind, tick, lead, far } = this.done;
    const since = (now - tick) / TICKS_PER_SECOND;
    // Pierwsza klatka bywa ułamek ticku przed zdarzeniem, a nowa partia zaczyna liczyć od zera.
    if (since >= actLength(kind) || since < -(lead + 2) / TICKS_PER_SECOND) return (this.done = undefined);
    return { kind, since: lead ? since : Math.max(0, since), lead: lead / TICKS_PER_SECOND, far };
  }

  private boots: THREE.Object3D[] | null = null;
  /** Złote buty ze sklepu, żeby reszta widziała, kto biega szybciej. */
  set shod(on: boolean) {
    if (on && !this.boots) {
      this.boots = this.joints.legs.map(({ ankle }) => {
        const boot = bake(group(put(ball(0.18, '#ffbf3a', 'shiny', [0.95, 0.68, 1.6], 1), 0, -HIP + 0.1, 0.09), put(tube(0.17, 0.15, 0.3, '#ffbf3a', 'shiny', 8), 0, -HIP + 0.27, 0)));
        boot.position.y = HIP - ANKLE;
        ankle.add(boot);
        return boot;
      });
    }
    this.boots?.forEach((boot) => (boot.visible = on));
  }

  private horseshoe: THREE.Object3D | null = null;
  /** Magnes ze sklepu, dyndający przy pasie. */
  set magnet(on: boolean) {
    if (on && !this.horseshoe) {
      const points = [[-0.13, -0.3], [-0.14, -0.14], [-0.07, -0.04], [0.07, -0.04], [0.14, -0.14], [0.13, -0.3]] as const;
      const parts = group(limb([0, 0.16, 0], [0, -0.04, 0], 0.02, '#2b2430'));
      points.slice(1).forEach(([x, y], i) => parts.add(limb([points[i]![0], points[i]![1], 0], [x, y, 0], 0.055, '#d8303c', 'shiny')));
      for (const [x, y] of [points[0], points[5]]) parts.add(limb([x, y, 0], [x, y - 0.09, 0], 0.058, '#eef0f4', 'shiny'));
      this.horseshoe = put(bake(parts), 0.33, 0.76 - HIP, 0.56, 0, 0.35, 0);
      this.horseshoe.scale.setScalar(1.25);
      this.waist.add(this.horseshoe);
    }
    if (this.horseshoe) this.horseshoe.visible = on;
  }

  /** Na co patrzy, w układzie sceny. Zwykle ustawia to `Glances` z gaze.ts. */
  look: { x: number; y: number; z: number } | null = null;
  private gaze = ahead();
  private readonly moods = calmFace();
  readonly seed = born++;
  /** Sekundy tej figurki, stoją razem z pauzą. */
  clock = 0;
  /** Ile już biegnie bez odpoczynku, od 0 do 1. */
  private effort = 0;
  private wince = 0;

  private felt: { kind: Mood; left: number } | null = null;
  /** Mina po czymś, co właśnie się stało. Mija sama. Stała mina z `pose` ma pierwszeństwo. */
  feel(kind: Mood, seconds = 1.2): void {
    this.felt = { kind, left: seconds };
  }

  /** Ostatni cios. Po zmianie tego obiektu widać, że ktoś właśnie oberwał. */
  get struck(): object | undefined {
    return this.impact;
  }

  /** Zakłada na głowę coś, co ma miejsce podane w układzie modelu, od podeszew. */
  wear(thing: THREE.Object3D): void {
    thing.position.y -= NECK;
    this.joints.head.add(thing);
  }

  get shown(): boolean {
    for (let o: THREE.Object3D | null = this.root; o; o = o.parent) if (!o.visible) return false;
    return true;
  }

  headAt(): THREE.Vector3 {
    return new THREE.Vector3(0, FACE_UP, 0).applyMatrix4(this.joints.head.matrixWorld);
  }

  /** 1, gdy to miejsce jest na wprost, a -1, gdy za plecami. */
  facing(spot: { x: number; z: number }): number {
    const e = this.root.matrixWorld.elements;
    const [x, z] = [spot.x - e[12]!, spot.z - e[14]!];
    return (x * e[8]! + z * e[10]!) / ((Math.hypot(x, z) || 1) * (Math.hypot(e[8]!, e[10]!) || 1));
  }

  /** Spojrzenie i mina, na wierzchu tego, co z głową zrobił krok, skok albo cios. */
  private liven(p: Pose, hurt: number): void {
    const { dt } = p;
    this.clock += dt;
    const kind = p.motion?.kind;
    const down = (kind !== undefined && kind !== 'jump' && kind !== 'land') || Boolean(this.flight);
    const dazed = p.stunned || Boolean(p.stunLeft);
    let at = null;
    if (this.look && !down && !dazed) {
      at = this.root.worldToLocal(SPOT.set(this.look.x, this.look.y, this.look.z));
      at.y -= NECK + FACE_UP;
    }
    this.gaze = follow(this.gaze, at, dt);
    const { yaw, pitch, eyeX, eyeY } = this.gaze;
    // Gdy tułów się pochyla, wzrok zostaje na celu.
    const level = at ? this.waist.rotation.x * 0.55 : 0;
    this.joints.head.quaternion.multiply(GAZE.setFromEuler(TILT.set(-pitch - level, yaw, 0)));

    const soft = 1 - Math.exp(-dt * 11);
    this.effort = THREE.MathUtils.clamp(this.effort + (this.movement.power > 0.8 ? dt / 7 : -dt / 2.5), 0, 1);
    this.wince = Math.max(hurt, this.wince * Math.exp(-dt * 5));
    const want: Moods = calmFace();
    if (this.felt && (this.felt.left -= dt) <= 0) this.felt = null;
    if (p.mood) want[p.mood.kind] = p.mood.power ?? 1;
    else if (this.felt) want[this.felt.kind] = 1;
    if (kind === 'fall') want.fear = 1;
    if (p.charging) want.anger = 1;
    if (dazed) want.tired = Math.max(want.tired, 1);
    want.tired = Math.max(want.tired, 0.75 * Math.max(0, this.effort * 2 - 1) * (1 - Math.max(want.anger, want.fear, want.joy)));
    for (const mood of Object.keys(want) as Mood[]) this.moods[mood] += (want[mood] - this.moods[mood]) * soft;
    const rest = 1 - this.wince;
    const { hurt: sore, fear, joy, anger, tired } = this.moods;
    const face = mixMoods({ hurt: Math.max(sore, this.wince), fear: fear * rest, joy: joy * rest, anger: anger * rest, tired: tired * rest });
    // Śmieje się falami: co chwilę zamyka oczy, a w przerwach patrzy, czy inni widzą.
    const laugh = joy * rest * THREE.MathUtils.clamp(0.5 + 2.2 * Math.sin(this.clock * 2.6 + this.seed), 0, 1);
    face.shut = Math.max(face.shut, laugh);
    applyFace(this.joints.face, { ...face, cross: p.cross ?? 0, wink: p.wink || face.wink, blink: blinkAt(this.clock, this.seed), lookX: eyeX, lookY: eyeY });
  }

  private impact?: Impact;

  receiveHit(tick: number, x: number, z: number, force: number): void {
    this.impact = { tick, x, z, force };
  }

  hitAt(now: number, yaw = this.root.rotation.y): Hit | undefined {
    if (this.impact && (now >= this.impact.tick + HIT_TICKS || now < this.impact.tick - 1)) this.impact = undefined;
    return hitAt(this.impact, now, yaw);
  }

  pose(p: Pose): void {
    const { armed, empty, free, hat } = this.model;
    this.model.hat.visible = !p.bare;
    armed.visible = this.gun && p.loaded;
    empty.visible = this.gun && !p.loaded;
    free.visible = !this.gun;
    const shot = shotPose(p.act);
    armed.rotation.x = -Math.atan(p.slope) * 0.8 - 0.5 * shot.kick;

    const calm = p.calm ?? this.reduced?.matches ?? false;
    const forward = p.forward ?? p.speed;
    const speed = p.stunned || !p.speed ? 0 : p.pace ?? p.speed;
    const soft = 1 - Math.exp(-p.dt * 16);
    const moving = speed > 0.05;
    const previous = this.movement;
    this.movement = advance(previous, moving ? speed : 0, p.dt);
    this.foot = calm || p.motion ? null : contact(previous, this.movement, speed);
    const { phase, power } = this.movement;
    const body = trunk(this.movement, calm);

    // Krok w bok i cofanie nie odwracają całej postaci od celownika.
    if (moving) this.direction = forward < -0.3 * p.speed ? -1 : 1;
    const back = this.direction;
    const turn = moving ? Math.atan2(-p.sideSpeed * back, Math.max(0.01, forward * back)) : 0;
    this.hips += (THREE.MathUtils.clamp(turn, -1.5, 1.5) - this.hips) * soft;
    // Upadek i skok prowadzą własne nogi. Odrzut wciąż jest widoczny nad pasem.
    const hit = p.hit || p.stunLeft ? hitPose(p.hit, p.motion ? 0 : p.stunLeft ?? 0, calm) : undefined;
    const slump = hit?.slump ?? 0;
    const hip = body.hip * (1 - slump) + (hit?.hip ?? 0);
    const feet = this.model.general.feet;
    const sole = this.boots?.[0]?.visible ? 0.023 : feet === 'sandals' ? 0.014 : 0.0105;
    for (const [i, joint] of this.joints.legs.entries()) {
      const t = (phase + i * 0.5) % 1;
      const angles = legPose(t, speed, power * (1 - slump), hip, back, sole, slump);
      joint.leg.position.setY(HIP + hip).setZ(0);
      joint.leg.rotation.set(angles.thigh, this.hips, 0);
      joint.knee.rotation.x = angles.knee;
      // Długie płetwy i klapki potrzebują mniejszego pochylenia przy wybiciu.
      const toe = angles.ankle + angles.thigh + angles.knee;
      const flat = feet === 'flippers' ? 0.68 : feet === 'sandals' || feet === 'barefoot' ? 0.32 : 0;
      joint.ankle.rotation.x = angles.ankle - toe * flat;

      const { shoulder, elbow, wrist, s } = this.joints.arms[i]!;
      const held = !i && (this.gun || (p.holdRight ?? free.rotation.x !== 0));
      const arm = armPose(t, held ? 0 : power, back);
      shoulder.rotation.set(arm.shoulder, 0, s * arm.out, 'ZXY');
      elbow.rotation.set(arm.elbow, s * arm.out, 0);
      wrist.rotation.x = arm.wrist;
      // Po strzale broń jest już pusta, ale przez chwilę jeszcze celuje.
      if (!i) empty.rotation.x = armPose(t, power, back).shoulder * 0.38 * (1 - shot.aim) - 1.2 * shot.aim - 0.5 * shot.kick;
    }

    // Przy nagłym zatrzymaniu zachowaj kierunek rozpędu.
    if (moving) {
      this.leanX += (forward / p.speed - this.leanX) * soft;
      this.leanZ += (p.sideSpeed / p.speed - this.leanZ) * soft;
    }
    const lean = p.charging && !calm ? 0.5 : body.lean;
    const breath = calm ? 0 : Math.sin(p.time / 420) * 0.008 * (1 - power);
    this.waist.position.set(0, HIP + body.belly + breath, 0);
    this.waist.rotation.set(lean * this.leanX, body.twist * back, lean * this.leanZ + (p.stunned && p.stunLeft === undefined && !p.hit && !calm ? Math.sin(p.time / 90) * 0.16 : body.roll));
    const head = this.joints.head;
    head.rotation.set(body.nod - 0.45 * this.movement.pitch * (calm ? 0 : 1), -body.twist * back * 0.68, -body.roll * 0.7);
    this.waist.scale.setScalar(1);
    this.joints.arms[0]!.shoulder.position.y = 0;
    const holdRight = p.holdRight ?? free.rotation.x !== 0;
    if (p.motion && !calm) this.applyMotion(motionPose(p.motion), sole, holdRight);
    if (hit) {
      if (slump) this.slump(slump, hip, holdRight);
      this.waist.rotation.x += hit.pitch;
      this.waist.rotation.z += hit.roll;
      head.rotation.x += hit.nod;
      head.rotation.z += hit.tilt;
    }
    if (!calm) this.waist.rotation.x -= 0.2 * shot.kick;
    const { body: extra } = p;
    if (extra) {
      this.waist.rotation.x += extra.lean ?? 0;
      this.waist.rotation.y += extra.twist ?? 0;
      this.waist.rotation.z += extra.roll ?? 0;
      head.rotation.x += extra.nod ?? 0;
      head.rotation.y += extra.turn ?? 0;
      head.rotation.z += extra.tilt ?? 0;
    }
    const sink = extra?.sink ?? 0;
    this.waist.position.y -= sink;
    if (extra?.squash) this.waist.scale.multiply(SPOT.set(1 / Math.sqrt(1 - extra.squash), 1 - extra.squash, 1 / Math.sqrt(1 - extra.squash)));
    this.joints.legs.forEach(({ leg }, i) => (leg.position.x = this.legX[i]! + this.joints.arms[i]!.s * (p.legs?.[i]!.wide ?? 0)));
    p.legs?.forEach(({ thigh, knee, ankle, out, fore }, i) => {
      const joint = this.joints.legs[i]!;
      joint.leg.position.z += fore ?? 0;
      joint.leg.position.y -= sink;
      joint.leg.rotation.set(thigh, this.joints.arms[i]!.s * out, 0);
      joint.knee.rotation.x = knee;
      joint.ankle.rotation.x = ankle;
    });
    const neck = extra?.neck ?? 0;
    head.position.y = NECK + neck;
    this.reach(p, calm, holdRight);
    // Grymas wyskakuje z uderzeniem, a puszcza później niż sam odrzut.
    this.liven(p, p.hit ? Math.min(1, 0.45 + p.hit.force * 0.6) * (1 - p.hit.at * 0.4) : 0);
    // Zachowaj rodzica i lokalne współrzędne czapki używane m.in. przez Zamianę.
    const landed = p.landing ?? (p.motion?.kind === 'land' ? p.motion.at : 1);
    const trim = trimmings(this.movement, landed, calm);
    for (const { kind, bone, side } of this.joints.decorations) {
      bone.rotation.x = kind === 'medal' ? -trim.out : trim.flex + side * trim.sway * 0.4;
      bone.rotation.z = kind === 'medal' ? trim.swing : trim.sway;
    }
    hat.quaternion.copy(head.quaternion);
    if (trim.tip) hat.rotateX(trim.tip);
    head.scale.setScalar(heads.size);
    hat.scale.setScalar(heads.size);
    // Po ciosie z góry czapka zjeżdża na nos.
    const brim = extra?.brim ?? 0;
    hat.position.set(0, (HEAD_TOP - NECK + trim.lift - 0.11 * brim) * heads.size, 0.1 * brim).applyQuaternion(head.quaternion).y += NECK + neck + (extra?.cap ?? 0);
    if (brim) hat.rotateX(0.42 * brim);
    if (extra?.askew) hat.rotateZ(extra.askew);

    // Stos buja się z opóźnieniem względem nóg.
    this.swayV += (p.sideSpeed - this.lastSide) * -1.0 + (-this.swayX * 90 - this.swayV * 6) * p.dt;
    this.lastSide = p.sideSpeed;
    this.swayX = THREE.MathUtils.clamp(this.swayX + this.swayV * p.dt, -1, 1);
    if (calm) this.swayX = this.swayV = 0;
    const count = Math.min(MAX_HATS, p.stack.length);
    const step = count ? stackHeight(count) / UNITS / count : 0;
    while (this.hats.length < count) {
      const hat = new THREE.Mesh();
      hat.castShadow = hat.receiveShadow = true;
      hat.scale.setScalar(HAT_SCALE);
      this.hats.push(hat);
      this.joints.head.add(hat);
    }
    this.hats.forEach((hat, i) => {
      hat.visible = i < count;
      if (!hat.visible) return;
      const source = this.art.hats[p.stack[i]!]!;
      hat.geometry = source.geometry;
      hat.material = source.material;
      const k = (i + 1) / Math.max(5, count);
      // Każda czapka leży trochę inaczej, ale zawsze tak samo dla tego samego miejsca w stosie.
      hat.position.set(this.swayX * k * (1 + k) * 0.55 + Math.sin(i * 2.7) * 0.05, HEAD_TOP - NECK + trim.lift + 0.08 + (i + 1) * step, Math.cos(i * 1.9) * 0.04);
      hat.rotation.set(Math.sin(i * 2.1) * 0.07, Math.sin(i * 3.7) * 0.5, -this.swayX * k * 0.35 + Math.sin(i * 1.7) * 0.08);
    });
  }

  /** Dłonie idą tam, gdzie coś trzymają albo robią, a łokcie same się zginają. */
  private reach(p: Pose, calm: boolean, holdRight: boolean): void {
    const limp = Boolean(p.motion && p.motion.kind !== 'jump' && p.motion.kind !== 'land') || p.stunned || Boolean(p.stunLeft);
    const act = p.act && !limp ? actPose(p.act) : null;
    const { carry } = p;
    if (act && !calm) {
      this.waist.rotation.x += act.lean;
      this.waist.rotation.y += act.twist;
      this.joints.head.rotation.y -= act.twist * 0.7;
      this.joints.head.rotation.x -= act.lean * 0.6;
    }
    const soft = 1 - Math.exp(-p.dt * 20);
    for (const [i, { s }] of this.joints.arms.entries()) {
      const want = limp ? null : carry ? { x: s * (carry.half + GLOVE * 0.75), y: carry.y, z: carry.z } : p.hands?.[i] ?? null;
      const at = this.held[i]!;
      // Po podniesieniu rzecz jest w rękach od razu, bo tak mówią zasady. Dopiero potem jedzie w górę.
      const quick = carry && p.act?.kind === 'lift' ? 1 : soft;
      if (want) {
        const go = this.grasp[i]! < 0.02 ? 1 : soft;
        for (const axis of ['x', 'y', 'z'] as const) at[axis] += (want[axis] - at[axis]) * go;
        at.pitch = (at.pitch ?? 0) + ((want.pitch ?? 0) - (at.pitch ?? 0)) * go;
      }
      this.grasp[i] = this.grasp[i]! + ((want ? want.weight ?? 1 : 0) - this.grasp[i]!) * quick;
      this.joints.arms[i]!.shoulder.scale.setScalar(1);
      if (!i && (this.gun || holdRight)) continue;
      // Gdy prawa trzyma broń, sięga lewa.
      const mine = act && (act.both || i === (this.gun ? 1 : 0)) ? act : null;
      const power = mine?.weight ?? 0;
      const grasp = this.grasp[i]! < 0.01 ? 0 : this.grasp[i]!;
      const weight = 1 - (1 - grasp) * (1 - power);
      if (weight) this.place(i, [
        // Dłonie na bokach skrzyni nie ściskają jej w trakcie ruchu.
        at.x + (carry && mine?.both ? 0 : s * (mine?.hand[0] ?? 0) - at.x) * (power / weight),
        at.y + ((mine?.hand[1] ?? 0) - at.y) * (power / weight),
        at.z + ((mine?.hand[2] ?? 0) + PALM - at.z) * (power / weight),
      ], weight, (at.pitch ?? 0) * grasp * (1 - power) + (mine?.pitch ?? 0), Boolean(mine && p.act?.far));
    }
    // Rzecz leży między dłońmi, więc przy podnoszeniu jedzie razem z nimi.
    this.load.visible = Boolean(carry);
    if (carry) {
      const from = act?.both ? act : null;
      const k = from?.weight ?? 0;
      this.load.position.set(0, carry.y + ((from?.hand[1] ?? 0) - carry.y) * k, carry.z + ((from?.hand[2] ?? 0) + PALM - carry.z) * k);
    }
  }

  /**
   * Dłoń dokładnie w tym miejscu sceny, bez wygładzania. Wołać po `pose`, gdy ręka ma trzymać coś, czego położenie
   * wynika z zasad: trzonek łopaty, kij albo krawędź. Oddaje miejsce, w którym dłoń naprawdę jest.
   */
  grip(i: 0 | 1, spot: THREE.Vector3): THREE.Vector3 {
    const upper = this.load.parent!;
    upper.updateWorldMatrix(true, false);
    const { x, y, z } = upper.worldToLocal(SPOT.copy(spot));
    Object.assign(this.held[i]!, { x, y, z, pitch: 0 });
    this.grasp[i] = 1;
    this.joints.arms[i]!.shoulder.scale.setScalar(1);
    this.place(i, [x, y, z], 1, 0, false);
    return this.palms[i]!.getWorldPosition(new THREE.Vector3());
  }

  /**
   * Kij oburącz. Rzecz ma uchwyt w początku układu, biegnie w górę i wisi na `root`. Prawa dłoń trafia w `hand`, lewa
   * chwyta niżej albo idzie w `free`. Bez `hand` kij idzie za dłonią `palm` tam, gdzie ją postawiła poza.
   */
  wield(stick: THREE.Object3D, way: readonly [number, number, number], hand?: readonly [number, number, number], free?: readonly [number, number, number] | null, palm: 0 | 1 = 0): void {
    this.root.updateWorldMatrix(true, false);
    const spot = new THREE.Vector3();
    const at = hand ? this.grip(0, this.root.localToWorld(spot.set(...hand))) : this.palms[palm].getWorldPosition(new THREE.Vector3());
    this.root.worldToLocal(at);
    AIM.set(...way);
    stick.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, AIM);
    stick.position.copy(at).addScaledVector(AIM, -0.11);
    if (!hand) return;
    if (free) spot.set(...free);
    else spot.copy(at).addScaledVector(AIM, -0.2);
    this.grip(1, this.root.localToWorld(spot));
  }

  private soot: THREE.Object3D | null = null;
  /** Osmalona twarz po wybuchu. Białe zostają tylko oczy. */
  set sooty(on: boolean) {
    if (on && !this.soot) {
      const black = '#2c2728';
      this.soot = bake(group(ball(0.322, black, 'matte', [1, 1.04, 0.96]), put(ball(0.281, black, 'matte', [1.17, 0.72, 1.04]), 0, -0.15, 0.03)));
      this.soot.position.set(0, FACE.y, FACE.z);
      this.wear(this.soot);
    }
    if (this.soot) this.soot.visible = on;
  }

  /** Jedna ręka od barku do dłoni w danym miejscu. Dłoń nigdy nie wchodzi w brzuch. */
  private place(i: number, [x, y, z]: [number, number, number], weight: number, pitch: number, stretch: boolean): void {
    const { shoulder, elbow, wrist, s } = this.joints.arms[i]!;
    const { general } = this.model;
    const fat = general.girth;
    // Fartuch odstaje od brzucha, więc liczy się do niego.
    const wide = (h: number) => Math.max(bodyRadius(general, h), general.front === 'apron' && h < 1.15 ? 0.64 : 0) * fat;
    const room = wide(y) + GLOVE + 0.02;
    const out = Math.hypot(x, z);
    if (y < NECK && out < room) [x, z] = [(x / (out || 1)) * room, (z / (out || 1)) * room];
    const rest = armPoints(s, fat);
    const from = [s * 0.41 * fat, SHOULDER, 0] as const;
    BONE.set(rest.elbow[0] - from[0], rest.elbow[1] - from[1], rest.elbow[2]);
    const upper = BONE.length();
    const lower = Math.hypot(rest.hand[0] - rest.elbow[0], rest.hand[1] - rest.elbow[1], rest.hand[2] - rest.elbow[2]);
    const reach = Math.hypot(x - from[0], y - from[1], z - PALM - from[2]);
    const grow = stretch ? Math.max(1, reach / ((upper + lower) * 0.995)) : 1;
    // Gdy dłoń idzie na drugą stronę, łokieć się podnosi, żeby przedramię przeszło nad brzuchem, a nie przez niego.
    const pole = -0.35 + 1.6 * Math.min(1, Math.max(0, (0.34 - s * x) / 0.3));
    const bent = elbowAt(from, [from[0] + (x - from[0]) / grow, from[1] + (y - from[1]) / grow, (z - PALM) / grow], upper, lower, [s, pole, -0.25]);
    shoulder.scale.setScalar(grow);
    const first = new THREE.Quaternion().setFromUnitVectors(BONE.normalize(), AIM.set(bent.elbow[0] - from[0], bent.elbow[1] - from[1], bent.elbow[2] - from[2]).normalize());
    BONE.set(rest.hand[0] - rest.elbow[0], rest.hand[1] - rest.elbow[1], rest.hand[2] - rest.elbow[2]).normalize();
    AIM.set(bent.hand[0] - bent.elbow[0], bent.hand[1] - bent.elbow[1], bent.hand[2] - bent.elbow[2]).normalize();
    const both = new THREE.Quaternion().setFromUnitVectors(BONE, AIM);
    shoulder.quaternion.slerp(first, weight);
    elbow.quaternion.slerp(TURN.copy(first).invert().multiply(both), weight);
    wrist.quaternion.slerp(both.invert().multiply(GAZE.setFromEuler(TILT.set(pitch, 0, 0))), weight);
  }

  private slump(amount: number, hip: number, holdRight: boolean): void {
    const mix = (a: number, b: number) => a + (b - a) * amount;
    this.waist.position.y = mix(this.waist.position.y, HIP + hip);
    this.waist.rotation.x = mix(this.waist.rotation.x, 0.13);
    this.joints.head.rotation.x = mix(this.joints.head.rotation.x, 0.23);
    for (const [i, arm] of this.joints.arms.entries()) {
      if (!i && (this.gun || holdRight)) continue;
      const { shoulder, elbow, wrist, s } = arm;
      shoulder.rotation.x = mix(shoulder.rotation.x, 0.54);
      shoulder.rotation.z = mix(shoulder.rotation.z, s * 0.20);
      elbow.rotation.x = mix(elbow.rotation.x, 0.24);
      wrist.rotation.x = mix(wrist.rotation.x, 0.36);
    }
  }

  /** Nakładka na krok. Nie dotyka pozycji, obrotu ani skali nadanych przez minigrę. */
  private applyMotion(m: MotionPose, sole: number, holdRight: boolean): void {
    const mix = (a: number, b: number) => a + (b - a) * m.weight;
    const waist = this.waist;
    // Peleryna wystaje za plecy. Fartuch sięga do kolan, więc kucharz schyla się płycej.
    const { general } = this.model;
    const apron = general.front === 'apron' ? m.kneel : 0;
    const cape = general.back === 'cape' ? (0.63 * general.girth - 0.49) * Math.min(1, m.flat * 1.8) * m.weight : 0;
    waist.position.z = cape;
    waist.position.y = mix(waist.position.y, HIP + m.hip + 0.045 * m.kneel);
    const stretch = mix(1, m.scale);
    const width = 1 / Math.sqrt(stretch);
    waist.scale.set(width, stretch, width);
    waist.rotation.set(mix(waist.rotation.x, m.lean - 0.24 * apron), mix(waist.rotation.y, 0), mix(waist.rotation.z, m.roll));
    const head = this.joints.head.rotation;
    head.set(mix(head.x, m.nod), mix(head.y, 0), mix(head.z, -m.roll * 0.6));
    for (const [i, { shoulder, elbow, wrist, s }] of this.joints.arms.entries()) {
      const { leg, knee, ankle } = this.joints.legs[i]!;
      const target = motionLeg(m, s, sole);
      // Mieszanie kątów w połowie wyprostu na moment wydłuża zasięg nogi.
      leg.position.z = cape;
      leg.position.y = mix(leg.position.y, HIP + m.hip) + 0.05 * m.weight * (1 - m.weight);
      leg.rotation.set(mix(leg.rotation.x, target.thigh), mix(leg.rotation.y, 0), 0);
      knee.rotation.x = mix(knee.rotation.x, target.knee);
      ankle.rotation.x = mix(ankle.rotation.x, target.ankle);
      if (!i && (this.gun || holdRight)) continue;
      // Jedna dłoń podpiera generała, druga wyciąga się dla równowagi.
      const support = i ? 0 : m.brace;
      if (!i) shoulder.position.y = -(0.059 + 0.06 * apron + 0.35 * (1.12 - general.girth)) * support * m.weight;
      shoulder.rotation.set(mix(shoulder.rotation.x, m.shoulder + s * (0.60 * m.split - 0.80 * m.brace)), 0, mix(shoulder.rotation.z, s * m.out + 0.46 * support), 'ZXY');
      elbow.rotation.set(mix(elbow.rotation.x, m.elbow + s * 0.24 * m.brace), 0, mix(elbow.rotation.z, s * 0.23));
      wrist.rotation.x = mix(wrist.rotation.x, -0.5 * m.brace);
    }
  }

  /** Wyrzuca trafionego w powietrze. Czapkę ma już strzelec, więc leci z gołą głową. */
  launch(x: number, y: number, vx: number, vy: number): void {
    this.tumbleAt = 0;
    this.flight = { x, y, z: CENTRE + 0.1, vx, vy, vz: LAUNCH_SPEED, life: 2.4, tilt: 0, spin: 9, down: false };
    this.model.hat.visible = false;
    this.root.rotation.order = 'YXZ';
    // Leci plecami naprzód, więc przodem do tego, kto trafił.
    this.root.rotation.set(0, Math.atan2(-vx, -vy), 0);
  }

  /** Lot, upadek na plecy i leżenie. `wall` wypycha ciało z murów. Zwraca, czy jest jeszcze co rysować. */
  tumble(dt: number, wall?: (body: { x: number; y: number; z: number }) => void, calm?: boolean, hit?: Hit): boolean {
    const f = this.flight;
    if (!f) return false;
    f.life -= dt;
    if (f.life <= 0) {
      this.flight = null;
      return false;
    }
    if (f.down) {
      const stop = Math.exp(-dt * 5);
      f.vx *= stop;
      f.vy *= stop;
    } else {
      f.vz -= 15 * dt;
      f.tilt += f.spin * dt;
    }
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.z += f.vz * dt;
    wall?.(f);
    // Im bardziej leży, tym bliżej ziemi może być środek ciała.
    const lowest = LYING + (CENTRE - LYING) * Math.abs(Math.cos(f.tilt));
    if (calm !== undefined) this.tumbleAt = Math.max(this.tumbleAt, (1 - f.vz / LAUNCH_SPEED) / 2);
    if (f.z < lowest && f.vz < 0) {
      this.tumbleAt = 1;
      f.z = lowest;
      if (f.vz < -4) {
        f.vz *= -0.35;
        f.vx *= 0.6;
        f.vy *= 0.6;
        f.spin *= 0.35;
      } else {
        f.vz = 0;
        f.down = true;
      }
    }
    if (f.down) {
      // Dociąga do najbliższego leżenia na plecach.
      const flat = Math.round((f.tilt - HALF_TURN) / (Math.PI * 2)) * Math.PI * 2 + HALF_TURN;
      f.tilt += (flat - f.tilt) * (1 - Math.exp(-dt * 10));
      f.z = LYING + (CENTRE - LYING) * Math.abs(Math.cos(f.tilt));
    }
    // Jeden nabój przekazuje ustawienie ruchu. Pozostałe widoki mają własne pozy lotu.
    if (calm !== undefined) {
      const at = this.tumbleAt;
      this.pose({ speed: 0, sideSpeed: 0, slope: 0, loaded: this.model.armed.visible, bare: true, stunned: false,
        charging: false, stack: [], time: 0, dt, calm, hit, motion: { kind: 'fall', at } });
    }
    this.root.rotation.x = -f.tilt;
    // Obrót jest wokół środka ciała, a punkt zaczepienia modelu to stopy.
    this.root.position.set(0, -CENTRE, 0).applyEuler(this.root.rotation).add(new THREE.Vector3(f.x, f.z, f.y));
    return true;
  }
}

/** Bryły, z których składa się figurka. Numer w obu listach to numer generała. */
export type Models = { readonly generals: readonly GeneralModel[]; readonly hats: readonly THREE.Mesh[] };

/** Gotowe bryły, wspólne dla świata, ręki i portretów w menu. */
export class Art implements Models {
  readonly generals: GeneralModel[] = [];
  readonly hats: THREE.Mesh[] = [];
  readonly bullet = bulletMesh();
  /** Opisy, z których powstały te bryły. */
  private made: General[] = [];

  constructor() {
    this.refresh();
  }

  /**
   * Własny generał może się przebrać między partiami, a minigry zostają w pamięci. Wołać przed każdą partią:
   * robi od nowa tylko to, co się zmieniło, i mówi, czy coś się zmieniło. Kto trzyma kopie tych brył, musi je wtedy wymienić.
   */
  refresh(): boolean {
    const old = this.made;
    if (old.length === GENERALS.length && GENERALS.every((g, i) => g === old[i])) return false;
    this.generals.length = this.hats.length = Math.min(old.length, GENERALS.length);
    GENERALS.forEach((general, i) => {
      if (general === old[i]) return;
      this.generals[i] = generalModel(general);
      this.hats[i] = hatMesh(general);
    });
    this.made = [...GENERALS];
    return true;
  }
}

/** Światło do zdjęć i do ręki z bronią. Zwraca słońce, żeby dało się je obracać. */
export function studio(scene: THREE.Scene): THREE.DirectionalLight {
  const sun = new THREE.DirectionalLight('#ffb27a', 3.2);
  const back = new THREE.DirectionalLight('#7f8dff', 1.6);
  sun.position.set(-3, 3, 4);
  back.position.set(4, 2, -3);
  scene.add(sun, back, new THREE.HemisphereLight('#aab4ff', '#7a4a4a', 1.5));
  return sun;
}

type Shoot = (object: THREE.Object3D, width: number, height: number, from: THREE.Vector3, at: THREE.Vector3) => string;

/** Robi zdjęcia brył na przezroczystym tle, a potem oddaje kartę graficzną. */
export function photos<T>(session: (shoot: Shoot) => T): T {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.45;
  const scene = new THREE.Scene();
  studio(scene);
  const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 50);
  try {
    return session((object, width, height, from, at) => {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.copy(from);
      camera.lookAt(at);
      camera.updateProjectionMatrix();
      scene.add(object);
      renderer.render(scene, camera);
      scene.remove(object);
      return renderer.domElement.toDataURL();
    });
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
}

/** Czapka do ikony. */
export function hatPhoto(shoot: Shoot, hat: THREE.Mesh): string {
  const copy = hat.clone();
  copy.rotation.y = 0.35;
  return shoot(copy, 144, 108, new THREE.Vector3(0, 0.75, 2.85), new THREE.Vector3(0, 0.15, 0));
}

/** Sama głowa w czapce. Kadr zależy od czapki, bo jedni noszą beret, a inni kucharską wieżę. */
function headPhoto(shoot: Shoot, figure: THREE.Object3D, hat: THREE.Mesh): string {
  if (!hat.geometry.boundingBox) hat.geometry.computeBoundingBox();
  const chin = 1.33;
  const size = Math.min(1.7, Math.max(1.12, HEAD_TOP + hat.geometry.boundingBox!.max.y + 0.03 - chin));
  // Kąt kamery z `photos` to 20 stopni.
  return shoot(figure, 160, 160, new THREE.Vector3(0, chin + size / 2 + 0.12, size * 2.84), new THREE.Vector3(0, chin + size / 2, 0));
}

export type Portraits = { generals: string[]; hats: string[]; heads: string[] };
const taken: Portraits = { generals: [], hats: [], heads: [] };
let posed: readonly General[] = [];

/**
 * Portrety do menu, same głowy do rankingu na mapie i ikony czapek do paska z wynikami. Robione raz na całą grę, z tych samych brył.
 * Wszyscy dostają te same listy. Gdy generał się przebierze, następne wywołanie podmienia w nich jego zdjęcia.
 */
export function portraits(art: Art): Portraits {
  const before = posed;
  posed = [...GENERALS];
  taken.generals.length = taken.hats.length = taken.heads.length = Math.min(before.length, posed.length);
  const fresh = [...posed.keys()].filter((i) => posed[i] !== before[i]);
  if (!fresh.length) return taken;
  photos((shoot) => fresh.forEach((i) => {
    const figure = new Figure(art, i);
    figure.pose({ loaded: true, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [], time: 0, dt: 0 });
    figure.root.rotation.y = 0.22;
    taken.generals[i] = shoot(figure.root, 170, 232, new THREE.Vector3(0, 1.7, 7.6), new THREE.Vector3(0, 1.26, 0));
    taken.heads[i] = headPhoto(shoot, figure.root, art.hats[i]!);
    taken.hats[i] = hatPhoto(shoot, art.hats[i]!);
  }));
  return taken;
}
