import { nextRandom } from '../../sim/rng.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { VEHICLES, type Vehicle } from '../data/vehicles.ts';
import { slipOf, steerTo } from './drive.ts';
import { IDLE_INPUT, isSpun, speedOf, turnAt, vehicleOf } from './race.ts';
import { pointAt } from './track.ts';
import type { Input, Point, Racer, RallyState, Track } from './types.ts';

export type BotSkill = {
  /** Jaką część mocy wykorzystuje. */
  gas: number;
  /** Jak dokładnie trzyma się najlepszego toru jazdy: 0 to środek drogi. */
  line: number;
  /** Z jaką częścią możliwej prędkości wchodzi w zakręt. */
  nerve: number;
  /** O ile metrów zbacza. */
  wander: number;
  /** Jak często zauważa kałuże i błoto. */
  care: number;
  /** Na ilu zakrętach w ogóle próbuje poślizgu i o ile myli się co do kąta. */
  slide: number;
  slip: number;
  /** Co ile ticków potrafi zmienić klawisz. */
  react: number;
  /** O jaką część odległości pudłuje. `blind` celuje zawsze przed maskę. */
  aim: number;
  blind?: true;
  /** Szansa na użycie sprzętu w każdym ticku, w którym warto. */
  trigger: number;
};

/** Pamięć bota. Leży poza stanem gry, bo tak samo poza nim leży głowa człowieka. */
export type BotMind = {
  skill: BotSkill;
  rng: number;
  pick: number;
  readyAt: number;
  drift: number;
  driftAt: number;
  /** O ile metrów w bok omija przeszkodę. */
  dodge: number;
  stuck: number;
  backUntil: number;
  /** Trzyma klawisz poślizgu, ten zakręt odpuszcza i o tyle myli się co do kąta. */
  sliding: boolean;
  skipUntil: number;
  slipError: number;
  key: number;
  keyAt: number;
  /** W kogo mierzy i o ile obok. */
  prey: number;
  errorX: number;
  errorY: number;
};

export function createBot(skill: BotSkill, seed: number): BotMind {
  const mind: BotMind = {
    skill, rng: seed | 0, pick: 0, readyAt: 0, drift: 0, driftAt: 0, dodge: 0, stuck: 0, backUntil: 0,
    sliding: false, skipUntil: 0, slipError: 0, key: 0, keyAt: 0, prey: -1, errorX: 0, errorY: 0,
  };
  // Pierwsze losowania po podobnych ziarnach też są podobne.
  for (let i = 0; i < 4; i++) nextRandom(mind);
  mind.pick = Math.floor(nextRandom(mind) * VEHICLES.length);
  mind.readyAt = Math.floor((1.5 + nextRandom(mind) * 5) * TICKS_PER_SECOND);
  return mind;
}

/** Największa prędkość, z jaką pojazd zmieści się w zakręcie o tej krzywiźnie. */
function cornerSpeed(vehicle: Vehicle, bend: number): number {
  let slow = 5;
  let fast = 34;
  for (let i = 0; i < 9; i++) {
    const v = (slow + fast) / 2;
    if (turnAt(vehicle, v) > v * bend) slow = v;
    else fast = v;
  }
  return slow;
}

/** O ile radianów skręca droga na tym kawałku. W prawo dodatnie. */
function arc(track: Track, from: number, meters: number): number {
  const { marks, step } = track;
  const n = marks.length;
  let sum = 0;
  for (let k = 0; k < Math.round(meters / step); k++) {
    const [a, b] = [marks[(from + k) % n]!, marks[(from + k + 1) % n]!];
    sum += a.tx * b.ty - a.ty * b.tx;
  }
  return sum;
}

const wobble = (mind: BotMind) => (nextRandom(mind) - 0.5) * 2;

export function botInput(mind: BotMind, state: RallyState, id: number, track: Track): Input {
  if (state.phase === 'garage') return { ...IDLE_INPUT, pick: mind.pick, use: state.tick >= mind.readyAt };
  if (state.phase !== 'race') return IDLE_INPUT;
  const me = state.racers[id]!;
  if (me.finishedAt >= 0 || isSpun(state, me)) {
    mind.sliding = false;
    return IDLE_INPUT;
  }
  const { skill } = mind;
  const vehicle = vehicleOf(me);
  const speed = speedOf(me);

  if (state.tick >= mind.driftAt) {
    mind.driftAt = state.tick + 50 + Math.floor(nextRandom(mind) * 60);
    mind.drift = wobble(mind) * skill.wander;
    mind.dodge = nextRandom(mind) < skill.care ? 1 : 0;
    mind.slipError = wobble(mind) * skill.slip;
    mind.errorX = wobble(mind) * skill.aim;
    mind.errorY = wobble(mind) * skill.aim;
  }

  // Po czołowym spotkaniu z wałem cofa i próbuje jeszcze raz.
  mind.stuck = speed < 1.2 && state.tick > state.startedAt + 40 ? mind.stuck + 1 : 0;
  if (mind.stuck > 45) {
    mind.stuck = 0;
    mind.backUntil = state.tick + 45;
  }

  const wide = vehicle.verge > 0.9;
  const { marks, step } = track;
  const look = 6 + speed * 0.5;
  const mark = (meters: number) => marks[(me.at + Math.round(meters / step)) % marks.length]!;
  const target = mark(look);
  let side = (wide ? target.cut : target.line) * skill.line + mind.drift;
  if (mind.dodge) side = around(state, me, track, look, side, vehicle);
  const most = track.half + (wide ? track.verge : 0) - 1.4;
  side = Math.max(-most, Math.min(most, side));
  const goal = pointAt(track, me.travel + look, side);
  const shot = aimed(mind, state, me, track);
  if (state.tick < mind.backUntil) return { ...IDLE_INPUT, ...shot, steer: -steerTo(me, goal), gas: -1 };

  if (me.drift) return { ...IDLE_INPUT, ...shot, ...hold(mind, state, me, track, goal, look) };
  if (mind.sliding && speed < RULES.drift.least) mind.sliding = false;
  const start = enter(mind, state, me, track, speed);
  if (start) return { ...IDLE_INPUT, ...shot, steer: start, gas: skill.gas, drift: true };

  const steer = steerTo(me, goal);
  let allowed = 60;
  for (let d = 0; d < 34; d += 4) {
    const m = mark(d);
    const bend = (wide ? m.cutBend : m.bend) * skill.line + bendOf(track, me.at + Math.round(d / step)) * (1 - skill.line);
    // Bokiem zmieści się w ciaśniejszym zakręcie, więc nie musi tak hamować.
    const slow = state.tick < mind.skipUntil || skill.slide === 0;
    const corner = (slow ? cornerSpeed(vehicle, bend) : Math.sqrt((vehicle.slide.hold * 0.85) / Math.max(bend, 0.01))) * skill.nerve;
    allowed = Math.min(allowed, Math.sqrt(corner * corner + 2 * RULES.brake * 0.6 * d));
  }
  const gas = speed > allowed + 1.5 ? -1 : speed > allowed ? 0 : skill.gas;
  return { ...IDLE_INPUT, ...shot, steer, gas };
}

/** Tyle punktów trasy przed sobą patrzy, czy pora wejść w poślizg. */
const leadOf = (track: Track, speed: number): number => Math.round((2 + speed * 0.32) / track.step);

/** Czy pora zerwać tył: przed zakrętem, w którym zwykłe skręcanie nie wystarczy. Zwraca stronę albo 0. */
function enter(mind: BotMind, state: RallyState, me: Racer, track: Track, speed: number): number {
  if (state.tick < mind.skipUntil || speed < RULES.drift.least + 1 || me.z > 0) return 0;
  const lead = leadOf(track, speed);
  const near = arc(track, me.at + lead, 10);
  const whole = arc(track, me.at + lead, 24);
  if (Math.abs(near) < 0.2 || Math.abs(whole) < 0.5) {
    mind.sliding = false;
    return 0;
  }
  if (!mind.sliding && nextRandom(mind) >= mind.skill.slide) {
    // Ten zakręt przejedzie po staremu.
    mind.skipUntil = state.tick + 110;
    return 0;
  }
  mind.sliding = true;
  return Math.sign(near);
}

/** Prowadzi poślizg: kątem trafia w tor jazdy, kontruje klawiszem, a za zakrętem prostuje i puszcza. */
function hold(mind: BotMind, state: RallyState, me: Racer, track: Track, goal: Point, look: number): Partial<Input> {
  const { skill } = mind;
  const { hold: tight, swing, rest, settle, limit } = vehicleOf(me).slide;
  const speed = speedOf(me);
  const d = me.drift;
  const deep = slipOf(me).sin * d;
  const [dx, dy] = [goal.x - me.x, goal.y - me.y];
  const cross = (me.vx * dy - me.vy * dx) / (speed * look || 1);
  // Ile musi skręcać tor, żeby trafić w cel, i jaki kąt to daje.
  const need = (2 * speed * speed * cross * d) / look / tight;
  const [base, more] = RULES.drift.bend;
  let want = Math.min(limit - 0.14, (need - base!) / more!) + mind.slipError;
  const ahead = arc(track, me.at + 1, 6 + speed * 0.45) * d;
  // Zakręt, przed którym właśnie zerwał tył, jeszcze się nie zaczął.
  const coming = arc(track, me.at + leadOf(track, speed), 10) * d > 0.16;
  const over = ahead < 0.22 && cross * d < 0.12 && !coming;
  // Tuż za zakrętem jest następny, w drugą stronę: nie puszcza, tylko przerzuca tył.
  const flip = over && arc(track, me.at + 1, 10 + speed * 0.6) * d < -0.3;
  if (flip) want = -0.4;
  else if (over) want = 0.1;
  if (state.tick >= mind.keyAt) {
    mind.keyAt = state.tick + skill.react;
    const push = ((want - deep) * 5 - settle * (rest - deep)) / swing;
    mind.key = push > 0.45 ? d : push < -0.45 ? -d : 0;
  }
  const release = over && !flip && deep < 0.36 + mind.slipError * 0.5;
  if (release) mind.sliding = false;
  // Za szybko na ten zakręt: odpuszcza gaz, a gdy to nie wystarcza, hamuje.
  const gas = need > 1.3 ? -0.6 : need > 1.08 ? 0 : skill.gas;
  return { steer: mind.key, gas, drift: !release };
}

/** Krzywizna środka drogi. */
function bendOf(track: Track, at: number): number {
  const n = track.marks.length;
  const a = track.marks[(at + n - 3) % n]!;
  const b = track.marks[(at + 3) % n]!;
  return Math.abs(a.tx * b.ty - a.ty * b.tx) / (6 * track.step);
}

/** Omija kałuże i błoto przed maską, a wolniejszego rywala bierze bokiem. */
function around(state: RallyState, me: Racer, track: Track, look: number, side: number, vehicle: Vehicle): number {
  let result = side;
  const aside = (x: number, y: number, need: number) => {
    const dx = x - me.x;
    const dy = y - me.y;
    const along = dx * me.hx + dy * me.hy;
    if (along < 0 || along > look + 12) return;
    const m = track.marks[(me.at + Math.round(along / track.step)) % track.marks.length]!;
    const there = -(x - m.x) * m.ty + (y - m.y) * m.tx;
    if (Math.abs(there - result) >= need) return;
    // Zjeżdża na tę stronę, po której jest bliżej, chyba że nie ma tam drogi.
    let to = result >= there ? there + need : there - need;
    if (Math.abs(to) > track.half - 0.8) to = result >= there ? there - need : there + need;
    result = to;
  };
  for (const p of state.puddles) aside(p.x, p.y, RULES.soup.r + 1.5);
  if (vehicle.mud < 0.9) for (const m of track.mud) aside(m.x, m.y, m.r + 0.7);
  for (const other of state.racers) if (other !== me && other.finishedAt < 0 && speedOf(other) < speedOf(me) - 0.5) aside(other.x, other.y, vehicle.radius + vehicleOf(other).radius + 0.3);
  return result;
}

/** Kogo warto trafić, gdzie on będzie, gdy to doleci, i czy już strzelać. */
function aimed(mind: BotMind, state: RallyState, me: Racer, track: Track): Partial<Input> {
  const { skill } = mind;
  const { gadget } = vehicleOf(me);
  const reach = RULES.reach[gadget];
  const range = reach * (gadget === 'gun' || gadget === 'soup' ? 0.85 : 0.7);
  let prey: Racer | null = null;
  let least = Infinity;
  for (const other of state.racers) {
    if (other === me || other.finishedAt >= 0 || state.tick < other.mercyUntil) continue;
    if ((gadget === 'gun' || gadget === 'potato') && vehicleOf(other).armour) continue;
    const [dx, dy] = [other.x - me.x, other.y - me.y];
    const far = Math.sqrt(dx * dx + dy * dy);
    const front = dx * me.vx + dy * me.vy > 0;
    // Wyciąg ma sens tylko do przodu, i to z daleka.
    if (far > range || (gadget === 'hook' && (!front || far < 8))) continue;
    // Pociski nie przelatują nad wałem na inną część trasy.
    if (Math.abs(other.travel - me.travel) > range + 12) continue;
    // Woli tego, w kogo już mierzy, i tych z przodu.
    const score = far + (front ? 0 : 9) - (other.id === mind.prey ? 6 : 0);
    if (score >= least) continue;
    least = score;
    prey = other;
  }
  mind.prey = prey?.id ?? -1;
  const fire = me.charge >= 1 && nextRandom(mind) < skill.trigger;
  if (!prey) {
    // Komu nie ma do kogo strzelać, ten strzela za siebie: odrzut czołgu pcha go do przodu.
    const straight = Math.abs(arc(track, me.at, 30)) < 0.15;
    if (gadget !== 'cannon' || skill.aim > 0.1 || !straight) return {};
    return { aimX: -me.hx * 30, aimY: -me.hy * 30, use: fire };
  }
  const [dx, dy] = [prey.x - me.x, prey.y - me.y];
  const far = Math.sqrt(dx * dx + dy * dy);
  const wait = gadget === 'gun' ? 0 : gadget === 'soup' ? Math.max(RULES.soup.least / TICKS_PER_SECOND, far / RULES.soup.speed) + 0.1 : far / RULES[gadget].speed;
  if (skill.blind) return { aimX: me.hx * 22, aimY: me.hy * 22, use: fire };
  return { aimX: dx + prey.vx * wait + mind.errorX * far, aimY: dy + prey.vy * wait + mind.errorY * far, use: fire };
}
