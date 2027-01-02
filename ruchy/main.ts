import '../src/ui/fonts.css';
import * as T from 'three';
import { Art, Figure, studio } from '../src/ui/figure.ts';
import { GENERALS, OWN, setOwn } from '../src/data/generals.ts';
import { randomOwn } from '../src/wardrobe/data/own.ts';
import { BODY_SCALE, CENTRE, centreOf, fallMotion, RULES, TICKS_PER_SECOND, tiltOf, type Fall } from './fall.ts';
import type { Mood } from '../src/ui/face.ts';
import { blinkAt } from '../src/ui/gaze.ts';
import { batModel } from '../src/palant/ui/models.ts';
import { UNITS } from '../src/ui/yard.ts';
import { bake, box, group, put, tube } from '../src/ui/kit.ts';
import { HIT_TICKS, actLength, hitAt, stride, turnUp, DESPAIR, despairPose, plugPose, billPose, blowPose, innocentPose, lungePose, shooPose, singedPose, treatPose, crankPose, foldPose, joyPose, leapPose, loungePose, squatPose, WOBBLE, wobblePose, type Stand, batPose, bonkPose, flail, lobPose, SWING_TIME, type Bat, type Swing, peekPose, shovelPose, type Act, type Body, type Hands, type Motion } from '../src/ui/moves.ts';
import { dressFor, poseTrial, propOf, TRIALS } from './olimpiada.ts';
import { heldModel } from '../src/cyrk/ui/models.ts';
import { DUST, GUILT, throwerPose } from '../src/cyrk/ui/poses.ts';
import { bombPose, FUSE, GRAB, grabPose, liftOf, MISS, missPose, reachOf, waitPose } from '../src/palki/ui/poses.ts';
import { SPORTS, type SportKey } from '../src/olimpiada/ui/costumes.ts';

const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
const who = $<HTMLSelectElement>('who');
const strip = $<HTMLCanvasElement>('strip');
const ctx = strip.getContext('2d')!;
const speed = 5;
const cycle = stride(speed) / speed;
const step = 1 / 120;
let mode = 'land';
const recoil = HIT_TICKS / TICKS_PER_SECOND;
const jumpTicks = 1 + 2 * RULES.jumpSpeed / RULES.gravity;
const fall: Fall = { how: 'ice', since: 0, air: 0, until: RULES.iceStunTicks };
const duration: Record<string, number> = {
  light: recoil, heavy: recoil, rear: recoil, sideHit: recoil, stun: 36 / TICKS_PER_SECOND,
  jump: jumpTicks / TICKS_PER_SECOND, land: RULES.landingTicks / TICKS_PER_SECOND,
  fall: 12 / TICKS_PER_SECOND, rise: 14 / TICKS_PER_SECOND, pushup: 22 / TICKS_PER_SECOND,
};
let time = 0;
/** Miny i spojrzenie ogląda się z bliska i od przodu. */
const FACES = ['blink', 'look', 'hurt', 'fear', 'joy', 'anger', 'tired'];
Object.assign(duration, { blink: 0.24, look: 2.8, hurt: 0.5, fear: 0.5, joy: 0.5, anger: 0.5, tired: 0.5 });
/** Czynności rąk. Zebranie się trwa `LEAD`, a uderzenie wypada na trzeciej klatce paska. */
const LEAD = 0.2;
const HANDS: Record<string, Act['kind']> = { swing: 'swing', throw: 'throw', heave: 'heave', shove: 'shove', snap: 'shove', reach: 'reach', lift: 'lift', shoot: 'shoot' };
const leadOf = (kind: string) => (kind === 'snap' || kind === 'shoot' || kind === 'lift' ? 0 : LEAD);
for (const [kind, act] of Object.entries(HANDS)) duration[kind] = leadOf(kind) + actLength(act);
/** Łopatą w łeb: 27 ticków do uderzenia i 16 powrotu, a zaklinowana łopata trzyma 80. */
Object.assign(duration, { shovel: 43 / TICKS_PER_SECOND, tug: 80 / TICKS_PER_SECOND, bonk: 66 / TICKS_PER_SECOND, peek: 1.4 });
/** Palant: najpierw składa się do uderzenia, a na trzeciej klatce kij trafia. */
const BATS: Record<string, Swing> = { bat: 'hit', batBest: 'perfect', batWeak: 'weak', batTap: 'tap', batMiss: 'miss' };
const WIND = 0.24;
for (const [name, swing] of Object.entries(BATS)) duration[name] = WIND + SWING_TIME[swing];
Object.assign(duration, { flail: 0.7, lob: 0.55 });
const batAt = (t: number, calm: boolean): Bat | undefined => BATS[mode] && batPose(t < WIND ? t / WIND : 0, t, t < WIND ? undefined : { kind: BATS[mode], since: t - WIND, at: [-0.42, 1.42, 1.02] }, calm);
/** Szlaban. Przysiad trwa 3 ticki, skok 32, a ściągnięcie zaczyna się w połowie skoku. */
Object.assign(duration, { squat: 0.05, leap: 42 / TICKS_PER_SECOND, pulled: 25 / TICKS_PER_SECOND, wobble: WOBBLE, fold: 0.1, crank: 1, lounge: 6, glad: 1.6 });
/** Poczta. Rzeczy trzymane w dłoniach widać dopiero w grze. */
Object.assign(duration, { lunge: 24 / TICKS_PER_SECOND, eat: 0.5, drink: 0.5, stash: 0.5, hug: 0.5, bill: 0.6, shoo: 0.7, blow: 1, innocent: 1, singed: 1, despair: DESPAIR + 0.6, plug: 1.1 });
/** Cyrk. Nóż wylatuje na drugiej klatce rzutu. */
Object.assign(duration, { aim: 2.1, toss: 0.56, tossLeft: 0.56, dust: DUST, guilt: GUILT });
const tossing = (t: number, calm: boolean) => {
  if (!['aim', 'toss', 'tossLeft', 'dust', 'guilt'].includes(mode)) return undefined;
  const thrown = mode.startsWith('toss') && t >= 0.08 ? t - 0.08 : -1;
  return { thrown, ...throwerPose({ ready: 1, thrown, dust: mode === 'dust' ? t : -1, guilt: mode === 'guilt' ? t : -1, side: mode === 'tossLeft' ? -0.5 : 0.5, seconds: mode === 'aim' ? t : 0 }, calm) };
};
/** Łap pałki: na jakiej wysokości łapie. Pałki i palce widać dopiero w grze. */
const GRABS: Record<string, number> = { grabHigh: 3, grabMid: 1.5, split: 0.7, knees: 0.7 };
for (const key of Object.keys(GRABS)) duration[key] = GRAB / TICKS_PER_SECOND;
Object.assign(duration, { ready: 2.6, missed: MISS / TICKS_PER_SECOND, proud: FUSE / TICKS_PER_SECOND });
function catching(t: number, calm: boolean): (Stand & { high?: number }) | undefined {
  const k = t * TICKS_PER_SECOND;
  const h = GRABS[mode];
  if (h) return { ...grabPose(h, k, -1, mode === 'split', calm), high: liftOf(h, k) };
  return mode === 'ready' ? waitPose(5, 1, t, calm) : mode === 'missed' ? missPose(k, -1) : mode === 'proud' ? bombPose(k, -1, calm) : undefined;
}
/** Olimpiada: sport wybiera się z listy, a strój idzie za nim albo jest osobno. */
for (const [key, { name, long }] of Object.entries(TRIALS)) {
  duration[key] = long;
  $('sport').append(new Option(name, key));
}
for (const key of SPORTS) $('suit').append(new Option(TRIALS[`o-${key}`]!.name, key));
const dressing = () => {
  const pick = $<HTMLSelectElement>('suit').value;
  return pick === 'auto' ? TRIALS[mode]?.sport ?? 'none' : pick as SportKey | 'none';
};
const CRANK = { y: 0.82, z: 0.69, r: 0.3 };
const leapHigh = (t: number) => (t > 0 && t < 32 ? 6 * (t / 32) * (1 - t / 32) : 0);
function standing(t: number, calm: boolean, i: number): (Stand & { high?: number; spin?: number }) | undefined {
  const ticks = t * TICKS_PER_SECOND;
  if (mode === 'squat') return squatPose(Math.min(1, ticks / 3));
  if (mode === 'leap') return { ...leapPose(ticks, 32, 6, 0, calm), high: leapHigh(ticks) };
  if (mode === 'pulled') return ticks < 21 ? { ...leapPose(ticks, 32, 6, Math.min(1, Math.max(0, (ticks - 16) / 1.5)), calm), high: ticks < 16 ? leapHigh(ticks) : 1.5 * (1 - (ticks - 16) / 5) } : squatPose(Math.min(1, (ticks - 21) / 3));
  if (mode === 'wobble') return wobblePose(t, 1, calm);
  if (mode === 'fold') return { ...foldPose(Math.min(1, t / 0.05)), high: 0.5 };
  if (mode === 'crank') { const { body, legs } = crankPose(t, CRANK, 1); return { body, legs }; }
  if (mode === 'lounge') return loungePose(t, 1.12, 0.96, calm);
  if (mode === 'glad') { const glad = joyPose(i, t, calm); return { ...glad, high: glad.hop }; }
  if (mode === 'lunge') return lungePose(ticks < 9 ? ticks / 9 : Math.max(0, 1 - (ticks - 9) / 15));
  if (mode === 'eat' || mode === 'drink' || mode === 'stash' || mode === 'hug') return treatPose(mode, t / 0.5);
  if (mode === 'bill') return billPose(t / 0.6);
  if (mode === 'shoo') return shooPose(t, calm);
  if (mode === 'blow') return blowPose(t, calm);
  if (mode === 'innocent') return innocentPose(t, calm);
  if (mode === 'despair') return despairPose(t, calm);
  // Huk jest w 0,4 s.
  if (mode === 'plug') return plugPose(Math.min(1, t / 0.25) * (1 - Math.max(0, (t - 0.85) / 0.25)), t - 0.4, calm);
  if (mode === 'singed') return singedPose(t, calm);
  return undefined;
}
const TOOLS = ['shovel', 'tug'];
const [along, tip] = [new T.Vector3(), new T.Vector3()];
/** Trzonek jak w grze: od prawej dłoni do płatu, który wisi i spada według zasad. */
function dig(person: Figure, t: number) {
  const pole = person.root.getObjectByName('pole');
  if (!pole) return;
  pole.visible = TOOLS.includes(mode);
  if (!pole.visible) return;
  const tick = t * TICKS_PER_SECOND;
  const stuck = mode === 'tug' ? Math.min(1, tick / 80) : -1;
  const heft = shovelPose(Math.min(1, tick / 27), mode === 'tug' ? tick : tick < 27 ? -1 : tick - 27, stuck);
  const fall = Math.min(1, Math.max(0, (tick / 27 - 0.76) / 0.24)) ** 2;
  const up = Math.min(1, tick / 11);
  tip.set(0, mode === 'tug' ? 1.3 : 1 + 2.6 * up * (1 - fall), 0.9 + 1.6 * (mode === 'tug' ? 1 : up));
  const at = person.grip(0, person.root.localToWorld(new T.Vector3(...heft.hand)));
  along.copy(person.root.localToWorld(tip)).sub(at).normalize();
  person.grip(1, at.clone().addScaledVector(along, 0.2));
  pole.position.copy(person.root.worldToLocal(at.clone().addScaledVector(along, -0.22)));
  pole.lookAt(at.addScaledVector(along, 9));
}
const CARRY = { y: 2.32, z: 0.1, half: 0.31 };
const pressed = (id: string) => $(id).getAttribute('aria-pressed') === 'true';
const set = (id: string, value: boolean) => $(id).setAttribute('aria-pressed', String(value));
set('calm', matchMedia('(prefers-reduced-motion: reduce)').matches);
setOwn({ ...randomOwn(() => 0.25), back: 'cape', gloves: '#f0c419', girth: 1.12, feet: 'boots', hat: 'garrison', build: 'closet' });
const art = new Art();
const scene = new T.Scene();
studio(scene);
const camera = new T.OrthographicCamera(-9.6, 9.6, 1.6, -1.6, 0.01, 50);
camera.position.set(0, 1.4, 8);
const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.45;
renderer.setSize(strip.width, strip.height, false);
$('stage').append(renderer.domElement);
const line: Figure[] = GENERALS.map((g, i) => {
  const name = i === OWN ? 'Peleryna i rękawice' : g.name;
  who.add(new Option(name, String(i)));
  if (i < 8) $('names').append(Object.assign(document.createElement('span'), { textContent: name }));
  const figure = new Figure(art, i, false);
  scene.add(figure.root);
  const crate = bake(group(put(box(0.62, 0.4, 0.44, '#a9743c'), 0, 0, 0), put(box(0.64, 0.07, 0.46, '#7d5228'), 0, 0.12, 0), put(box(0.64, 0.07, 0.46, '#7d5228'), 0, -0.12, 0)));
  figure.load.add(crate);
  const club = bake(group(put(tube(0.04, 0.05, 0.62, '#7d5228'), 0, 0.3, 0), put(box(0.16, 0.16, 0.3, '#8f97a6', 'shiny'), 0, 0.62, 0)));
  club.name = 'club';
  figure.palms[0].add(club);
  const pole = bake(group(put(tube(0.055, 0.065, 2, '#b98a4e'), 0, 0, 1, Math.PI / 2), put(box(0.6, 0.05, 0.7, '#c9d0d8', 'shiny'), 0, 0, 2.2)));
  pole.name = 'pole';
  const stick = batModel(false);
  stick.name = 'stick';
  const knife = heldModel(g.uniform);
  knife.name = 'knife';
  figure.root.add(pole, stick, knife);
  return figure;
});
// Ten sam moment kontaktu co na placu. W próbie postać biegnie w miejscu, więc ziemia odjeżdża.
const dust = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial({ color: '#cfbea4', transparent: true, opacity: 0.6, depthWrite: false }), 64);
dust.frustumCulled = false;
scene.add(dust);
const spots = new Map<Figure, { at: T.Vector3; age: number }>();
const grain = new T.Object3D();
function drawDust() {
  let n = 0;
  for (const [person, { at, age }] of spots) {
    if (!person.root.visible) continue;
    person.root.updateMatrixWorld();
    for (const s of [-1, 1]) {
      grain.position.set(at.x + s * age * 0.6, 0.07 + age * 0.52, at.z - age * (speed + s * 0.6)).applyMatrix4(person.root.matrixWorld);
      grain.scale.setScalar((0.135 + s * 0.025) * (1 - age / 0.23));
      grain.updateMatrix();
      dust.setMatrixAt(n++, grain.matrix);
    }
  }
  dust.count = n;
  dust.visible = n > 0;
  dust.instanceMatrix.needsUpdate = true;
}
const plain = [...line];
/** Z garłaczem w ręku. Powstają dopiero przy strzale. */
const armed: Figure[] = [];
function arm(on: boolean) {
  if (on && !armed.length) for (const i of GENERALS.keys()) scene.add((armed[i] = new Figure(art, i)).root);
  for (const figure of [...plain, ...armed]) figure.root.visible = false;
  line.splice(0, line.length, ...(on ? armed : plain));
}

function pose(person: Figure, t: number, dt: number) {
  const root = person.root;
  root.rotation.order = 'YXZ';
  root.rotation.x = root.position.y = root.position.z = 0;
  dressFor(person, line.indexOf(person), dressing(), mode, scene);
  if (TRIALS[mode]) {
    poseTrial(person, mode, t, dt, pressed('calm'), pressed('side') ? Math.PI / 2 : 0, line.indexOf(person));
    return;
  }
  const idle = propOf(person);
  if (idle) idle.visible = false;
  let motion: Motion | undefined;
  const length = duration[mode];
  const at = length ? Math.min(1, t / length) : 0;
  const calm = pressed('calm');
  if (mode === 'jump' || mode === 'land') {
    const ticks = at * jumpTicks;
    if (mode === 'jump') root.position.y = ticks * (RULES.jumpSpeed - (ticks - 1) * RULES.gravity / 2) / (UNITS * BODY_SCALE);
    motion = mode === 'jump' && at === 1 ? { kind: 'land', at: (t - length!) / duration.land! } : { kind: mode, at };
  } else if (mode === 'rise' || mode === 'fall') {
    const tick = mode === 'rise' ? fall.until - (1 - at) * 14 : at * 12;
    const angle = tiltOf(fall, tick, calm);
    motion = fallMotion(fall, tick);
    root.rotation.x = angle;
    root.position.y = (centreOf(angle, 0) - CENTRE * Math.cos(angle)) / BODY_SCALE;
    root.position.z = -CENTRE * Math.sin(angle) / BODY_SCALE;
  } else if (mode === 'pushup') {
    const lie = 1 - turnUp(at);
    root.rotation.x = 1.4 * lie;
    root.position.y = 0.6 * lie;
    root.position.z = -0.75 * lie;
    motion = { kind: 'pushup', at };
  }
  const v = length ? 0 : mode === 'idle' ? 0 : mode === 'carry' ? 0.6 : mode === 'start' ? Math.min(1, t / 0.19) : mode === 'stop' ? Math.min(1, Math.max(0, (0.25 - t) / 0.19)) : 1;
  const tick = t * TICKS_PER_SECOND;
  const hit = ['light', 'heavy', 'rear', 'sideHit', 'stun'].includes(mode) ? hitAt({
    x: mode === 'sideHit' ? 1 : 0, z: mode === 'sideHit' ? 0 : mode === 'rear' ? 1 : -1,
    force: mode === 'light' ? 0.44 : mode === 'stun' ? 0.75 : 1, tick: 0,
  }, tick, 0) : undefined;
  const face = FACES.includes(mode) && mode !== 'look' && mode !== 'blink';
  // Cel przeskakuje z lewej na prawo, a potem za plecy, tak jak przy zmianie rywala w grze.
  root.updateWorldMatrix(true, false);
  person.look = mode === 'look' && t > 0.1 && t < 2.3 ? root.localToWorld(new T.Vector3(t < 0.9 ? 3 : -3, t < 0.9 ? 2.4 : 1.2, t < 0.9 ? 2 : t < 1.6 ? 1.6 : -0.4)) : null;
  const action = HANDS[mode];
  const act = action && t <= length! ? { kind: action, since: t - leadOf(mode), lead: leadOf(mode) } : undefined;
  const carry = mode === 'carry' || (mode === 'lift' && t > 0) || (mode === 'heave' && t < LEAD) ? CARRY : null;
  const club = person.palms[0].getObjectByName('club');
  if (club) club.visible = mode === 'swing' || (mode === 'throw' && t < LEAD);
  const stunLeft = mode === 'stun' ? Math.max(0, 36 - tick) : 0;
  const ticks = t * TICKS_PER_SECOND;
  const bonk = mode === 'bonk' ? bonkPose(ticks) : undefined;
  const bat = batAt(t, calm);
  const wild = mode === 'flail' ? flail(t) : undefined;
  const lob = mode === 'lob' ? lobPose(t) : undefined;
  const toss = tossing(t, calm);
  const stand = toss ?? catching(t, calm) ?? standing(t, calm, line.indexOf(person));
  if (stand && 'high' in stand && stand.high) root.position.y = stand.high;
  // Obrót całej postaci przy pudle i przy radości.
  root.userData.spin = bat?.spin ?? (stand && 'spin' in stand ? stand.spin : undefined) ?? 0;
  root.rotation.y = (pressed('side') ? Math.PI / 2 : 0) + root.userData.spin;
  const body: Body | undefined = stand?.body ?? bat?.body ?? lob?.body ?? bonk?.body ?? (mode === 'shovel' ? shovelPose(Math.min(1, ticks / 27), ticks < 27 ? -1 : ticks - 27).body : mode === 'tug' ? shovelPose(1, ticks, Math.min(1, ticks / 80)).body : mode === 'peek' ? peekPose(ticks, Math.max(0, t - 0.7) / 0.7, t, calm).body : undefined);
  const rim: Hands | undefined = mode === 'peek' ? [{ x: -0.9, y: 1.35, z: 0.62 }, { x: 0.9, y: 1.35, z: 0.62 }] : undefined;
  person.pose({ wink: toss?.wink, motion, hit, act, carry, hands: stand?.hands ?? rim, legs: stand?.legs ?? bat?.legs ?? wild?.legs, body: calm && TOOLS.includes(mode) ? undefined : body, cross: bonk?.cross ?? 0, mood: face ? { kind: mode as Mood, power: t < length! + 0.25 ? 1 : 0 } : undefined, stunLeft, speed: speed * v, sideSpeed: 0, loaded: mode === 'shoot' && t <= 0, slope: 0, charging: false, stunned: stunLeft > 0, stack: [], calm, time: t * 1000, dt });
  dig(person, t);
  const stick = root.getObjectByName('stick')!;
  stick.visible = Boolean(bat || wild);
  if (bat) person.wield(stick, bat.way, bat.hand, bat.free);
  if (wild) person.wield(stick, [-0.7, 0.5, 0.5], wild.hands[0], wild.hands[1]);
  if (mode === 'crank') crankPose(t, CRANK, 1).hands.forEach((at, i) => person.grip(i as 0 | 1, root.localToWorld(new T.Vector3(...at))));
  if (lob) person.grip(0, root.localToWorld(new T.Vector3(...lob.hand)));
  const knife = root.getObjectByName('knife')!;
  knife.visible = Boolean(toss && mode !== 'guilt' && (toss.thrown < 0 || toss.thrown > 0.37));
  if (toss) person.wield(knife, toss.way, undefined, null, toss.hand);
  if (GRABS[mode]) {
    const k = t * TICKS_PER_SECOND;
    const palm = person.palms[0].getWorldPosition(new T.Vector3());
    person.grip(0, palm.lerp(root.localToWorld(new T.Vector3(-0.42, Math.min(1.95, GRABS[mode]! - liftOf(GRABS[mode]!, k)), 0.5)), reachOf(k, true)));
  }
  person.sooty = Boolean(wild);
  if (mode === 'run') {
    const old = spots.get(person);
    if (old && (old.age += dt) >= 0.23) spots.delete(person);
    const foot = person.footstep();
    if (foot) spots.set(person, { at: root.worldToLocal(foot), age: 0 });
  }
}

// Rozbieg przed pierwszą klatką biegu i hamowania. Startujemy z tego samego miejsca w cyklu.
function reset(person: Figure) {
  person.pose({ speed: 0, sideSpeed: 0, loaded: false, slope: 0, charging: false, stunned: false, stack: [], time: 0, dt: 2 });
  pose(person, 0, TRIALS[mode] || tossing(0, true) || catching(0, true) ? 2 : 0);
  if (mode === 'run' || mode === 'stop' || mode === 'carry') for (let i = 0; i < 120; i++) pose(person, -1, 2 * cycle / 120);
}
function row() {
  const last = Math.max(7, +who.value);
  line.forEach((person, i) => {
    const { root } = person;
    const x = root.position.x;
    root.visible = i < 7 || i === last;
    if (!TRIALS[mode]) root.rotation.y = (pressed('side') ? Math.PI / 2 : 0) + (root.userData.spin ?? 0);
    root.position.x = (Math.min(i, 7) - 3.5) * (camera.right / 4) + (pressed('side') ? root.position.z : 0);
    // Sprzęt jest osobno na scenie, więc jedzie razem z właścicielem.
    const prop = propOf(person);
    if (prop) { prop.position.x += root.position.x - x; if (!root.visible) prop.visible = false; }
  });
  $('names').lastElementChild!.textContent = last === OWN ? 'Przebieralnia' : GENERALS[last]!.name;
  drawDust();
  renderer.render(scene, camera);
  $('calls').textContent = 'Osiem postaci · ' + renderer.info.render.calls + ' wywołań rysowania na klatkę';
}

function firstBlink(actor: Figure) {
  let t = 0;
  while (!blinkAt(actor.clock + step, actor.seed)) {
    t += step;
    pose(actor, t, step);
  }
  return t;
}
function frames() {
  spots.clear();
  const actor = line[+who.value]!;
  line.forEach(f => f.root.visible = f === actor);
  const side = pressed('side');
  actor.root.rotation.y = side ? Math.PI / 2 : 0;
  actor.root.position.x = 0;
  const near = pressed('near');
  const size = near ? 0.42 : TRIALS[mode] ? (TRIALS[mode]!.sport === 'vault' || TRIALS[mode]!.sport === 'hammer' ? 1.9 : 1.58) : mode === 'jump' || mode === 'carry' || mode === 'lift' || mode === 'heave' || TOOLS.includes(mode) || BATS[mode] || ['leap', 'pulled', 'fold'].includes(mode) ? 1.58 : duration[mode] ? 1.28 : 1;
  camera.top = 1.6 * size;
  camera.bottom = -camera.top;
  camera.position.y = near ? 1.78 : 1.4 * size;
  camera.left = -1.2 * size;
  camera.right = 1.2 * size;
  camera.updateProjectionMatrix();
  renderer.setSize(240, 320, false);
  ctx.fillStyle = '#30364e';
  ctx.fillRect(0, 0, strip.width, strip.height);
  ctx.fillStyle = '#8991aa';
  ctx.fillRect(0, 300, strip.width, 2);
  reset(actor);
  // Mrugnięcie wypada co kilka sekund, więc pasek zaczyna się tuż przed nim.
  let t = mode === 'blink' ? firstBlink(actor) : 0;
  const from = t;
  for (let i = 0; i < 8; i++) {
    const until = from + (duration[mode] ? i * duration[mode]! / 7 : mode === 'run' || mode === 'carry' ? i * cycle / 8 : i * 0.085);
    while (t < until) {
      const dt = Math.min(step, until - t);
      t += dt;
      pose(actor, t, dt);
    }
    if (side && !TRIALS[mode]) actor.root.position.x = actor.root.position.z;
    drawDust();
    renderer.render(scene, camera);
    ctx.drawImage(renderer.domElement, i * 240, 0);
    ctx.fillStyle = '#626c88';
    ctx.fillRect(i * 240, 0, 1, strip.height);
    ctx.fillStyle = '#f9eedb';
    ctx.font = 'bold 16px system-ui';
    ctx.fillText(String(i + 1), i * 240 + 12, 24);
  }
  $<HTMLAnchorElement>('save').href = strip.toDataURL();
  $<HTMLAnchorElement>('save').download = mode + '.png';
  camera.left = -9.6 * size;
  camera.right = 9.6 * size;
  camera.updateProjectionMatrix();
  renderer.setSize(strip.width, strip.height, false);
  if (near) {
    // Cały rząd zostaje w zwykłej skali, z bliska jest tylko pasek.
    camera.left = -9.6;
    camera.right = 9.6;
    camera.top = 1.6;
    camera.bottom = -1.6;
    camera.position.y = 1.4;
    camera.updateProjectionMatrix();
  }
  time = 0;
  line.forEach(reset);
  row();
}
for (const button of document.querySelectorAll<HTMLButtonElement>('#mode button')) {
  button.onclick = () => {
    const front = (kind: string) => kind === 'sideHit' || FACES.includes(kind);
    if (front(button.value)) set('side', false);
    else if (front(mode)) set('side', true);
    set('near', FACES.includes(button.value));
    if ((mode === 'shoot') !== (button.value === 'shoot')) arm(button.value === 'shoot');
    mode = button.value;
    $<HTMLSelectElement>('sport').value = '';
    for (const other of document.querySelectorAll('#mode button')) other.setAttribute('aria-pressed', String(other === button));
    frames();
  };
}
for (const id of ['side', 'near', 'calm', 'slow', 'pause']) $(id).onclick = () => {
  set(id, !pressed(id));
  $('pause').textContent = pressed('pause') ? 'Wznów' : 'Pauza';
  if (id !== 'slow' && id !== 'pause') frames();
  else row();
};
$('sport').onchange = () => {
  const pick = $<HTMLSelectElement>('sport').value;
  if (!pick) return;
  if (mode === 'shoot') arm(false);
  mode = pick;
  set('near', false);
  for (const other of document.querySelectorAll('#mode button')) other.setAttribute('aria-pressed', 'false');
  frames();
};
$('suit').onchange = frames;
who.onchange = frames;
frames();
let prev = performance.now();
function draw(now: number) {
  const dt = Math.max(0, Math.min(0.06, (now - prev) / 1000)) * (pressed('slow') ? 0.25 : 1);
  prev = now;
  if (!pressed('pause')) {
    time += dt;
    if (mode !== 'run' && time > (duration[mode] ? duration[mode]! + 0.32 : 1.35)) {
      time = 0;
      line.forEach(reset);
    }
    line.forEach(person => pose(person, time, dt));
    row();
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
