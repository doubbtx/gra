import { nextRandom } from '../../sim/rng.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { VEHICLES, type Vehicle } from '../data/vehicles.ts';
import { slipOf, steerTo } from './drive.ts';
import { driftFrom, flightOf, IDLE_INPUT, inRace, isDown, isSpun, pullOf, roadOf, speedOf, vehicleOf } from './race.ts';
import { edgeAt, isOpen, pointAt } from './track.ts';
import { cornerSpeed } from './tyres.ts';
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
  /** Widzi przepaść po wewnętrznej zakrętu i przerywa drift, zanim do niej wpadnie. */
  brink?: boolean;
  /** Na ilu zakrętach w ogóle idzie bokiem, jak głęboko (sinus kąta) i o ile się przy tym myli. */
  slide: number;
  deep: number;
  slip: number;
  /** Co ile ticków potrafi zmienić klawisz. */
  react: number;
  /** O jaką część odległości pudłuje. `blind` celuje zawsze przed maskę. */
  aim: number;
  blind?: true;
  /** Szansa na użycie sprzętu w każdym ticku, w którym warto. */
  trigger: number;
  /** Nie jeździ szybciej niż taka część prędkości swojego pojazdu. Tylko do sprawdzania, czy powolna jazda się nie opłaca. */
  lazy?: number;
  /** O ile metrów myli się przy dziale, zgadując, gdzie rywal będzie za dwie sekundy. */
  guess: number;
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
  /** W którą stronę chce iść bokiem, do kiedy odpuszcza i o tyle myli się co do kąta. */
  way: number;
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
    way: 0, skipUntil: 0, slipError: 0, key: 0, keyAt: 0, prey: -1, errorX: 0, errorY: 0,
  };
  // Pierwsze losowania po podobnych ziarnach też są podobne.
  for (let i = 0; i < 4; i++) nextRandom(mind);
  mind.pick = Math.floor(nextRandom(mind) * VEHICLES.length);
  mind.readyAt = Math.floor((1.5 + nextRandom(mind) * 5) * TICKS_PER_SECOND);
  return mind;
}

/** Taką część przyczepności ma na zakręt pojazd idący bokiem na gazie. */
const SIDEWAYS = 0.62;
/** Jak prowadzi poślizg: na ile sekund naprzód patrzy, jak mocno wraca do toru i jak to tłumi, najmniejsza część swojego kąta, jak goni kąt i od jakiego braku siły odejmuje gaz. */
const PLAN = { lead: 0.35, back: 0.8, damp: 1.8, least: 0.3, push: 4, calm: 0.9, lift: 1.3 };
/** Kiedy poślizg ciągnie za ciasno, a po wewnętrznej jest przepaść: ile sekund naprzód patrzy, od jakiej części drogi wraca na środek i na ile ticków daje sobie spokój z driftem. */
const BRINK = { ahead: 0.45, inside: 0.7, rest: 40 };
/** Bokiem zakręt przejeżdża się wolniej niż na przyczepnych oponach. */
const slideSpeed = (vehicle: Vehicle, bend: number): number => cornerSpeed(vehicle, bend / SIDEWAYS);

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
  if (me.post >= 0) return gunner(mind, state, me, track);
  if (!inRace(me) || isDown(me) || isSpun(state, me)) {
    mind.way = 0;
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
  // Bokiem trzyma się środka drogi, bo nie zdąży za każdym ruchem najlepszego toru.
  let side = (mind.way ? 0 : wide ? target.cut : target.line) * skill.line + mind.drift;
  if (mind.dodge) side = around(state, me, track, look, side, vehicle);
  // Nad przepaścią nikt nie zjeżdża na pobocze, bo go tam prawie nie ma.
  const spot = marks.indexOf(target);
  const most = (way: -1 | 1) => (wide ? Math.min(edgeAt(track, me.at, way), edgeAt(track, spot, way)) : track.half) - 1.4;
  side = Math.max(-most(-1), Math.min(most(1), side));
  // Bez koła albo z popsutą bronią zjeżdża do punktu naprawy, a po drodze nie idzie bokiem.
  const pit = me.part < 0 ? undefined : track.pits.find((p) => pitAhead(track, me, p.meters) < look + 16);
  if (pit) [side, mind.way, mind.skipUntil] = [pit.side, 0, state.tick + 10];
  const goal = pointAt(track, me.travel + look, side);
  const shot = aimed(mind, state, me, track);
  if (state.tick < mind.backUntil) return { ...IDLE_INPUT, ...shot, steer: -steerTo(me, goal), gas: -1 };

  const slides = skill.slide > 0 && state.tick >= mind.skipUntil;
  if (!mind.way && slides) enter(mind, state, me, track, speed);
  if (mind.way) {
    const slide = sideways(mind, state, me, track, goal, side);
    if (skill.lazy && speed > vehicle.top * skill.lazy) slide.gas = 0;
    return { ...IDLE_INPUT, ...shot, ...slide };
  }

  // Tył uciekł sam: kontra i bez gazu, aż koła złapią.
  const { sin } = slipOf(me);
  if (Math.abs(sin) > 0.2 && speed > RULES.crawl.speed) return { ...IDLE_INPUT, ...shot, steer: -Math.sign(sin), gas: 0 };
  const steer = Math.max(-1, Math.min(1, steerTo(me, goal) - pullOf(me)));
  let allowed = skill.lazy ? vehicle.top * skill.lazy : 60;
  for (let d = 0; d < 44; d += 4) {
    const m = mark(d);
    const bend = (wide ? m.cutBend : m.bend) * skill.line + bendOf(track, me.at + Math.round(d / step)) * (1 - skill.line);
    const corner = (slides ? slideSpeed(vehicle, bend) * 1.12 : cornerSpeed(vehicle, bend) * 0.9) * skill.nerve;
    allowed = Math.min(allowed, Math.sqrt(corner * corner + 2 * RULES.brake * 0.6 * d));
  }
  // Pełny gaz na skręconych kołach zrywa tył, a tu ma trzymać.
  const gas = speed > allowed + 1.5 ? -1 : speed > allowed ? 0 : skill.gas * (Math.abs(steer) > 0.45 ? 0.5 : 1);
  return { ...IDLE_INPUT, ...shot, steer, gas };
}

/** Tyle punktów trasy przed sobą patrzy, czy pora wejść w poślizg. */
const leadOf = (track: Track, speed: number): number => Math.round((1 + speed * 0.34) / track.step);

/** Czy pora zerwać tył: tuż przed zakrętem, który jest wart poślizgu. */
function enter(mind: BotMind, state: RallyState, me: Racer, track: Track, speed: number): void {
  if (speed < driftFrom(me) + 1 || me.z > 0) return;
  const lead = leadOf(track, speed);
  const near = arc(track, me.at + lead, 9);
  if (Math.abs(near) < 0.2 || Math.abs(arc(track, me.at + lead, 24)) < 0.5) return;
  // Za szybko na poślizg: najpierw hamuje.
  const vehicle = vehicleOf(me);
  if (speed > slideSpeed(vehicle, bendOf(track, me.at + lead + 3)) * 1.45) return;
  if (nextRandom(mind) < mind.skill.slide) mind.way = Math.sign(near);
  // Ten zakręt przejedzie po staremu.
  else mind.skipUntil = state.tick + 110;
}

/** Jedzie bokiem: ręcznym zrywa tył, klawiszem pilnuje kąta, a gazem tego, jak ciasno idzie tor. Za zakrętem prostuje albo przerzuca się na drugą stronę. */
function sideways(mind: BotMind, state: RallyState, me: Racer, track: Track, goal: Point, side: number): Partial<Input> {
  const { skill } = mind;
  const { grip, rest } = vehicleOf(me).handling;
  const speed = speedOf(me);
  let d = mind.way;
  const ahead = arc(track, me.at + 1, 6 + speed * 0.5) * d;
  const coming = arc(track, me.at + leadOf(track, speed), 9) * d > 0.16;
  const over = ahead < 0.24 && !coming;
  if (over && arc(track, me.at + 1, 10 + speed * 0.7) * d < -0.3) {
    d = mind.way = -d;
    mind.keyAt = 0;
  }
  const deep = slipOf(me).sin * d;
  if (speed < driftFrom(me) * 0.85 || (over && Math.abs(deep) < 0.16)) {
    mind.way = 0;
    return { steer: steerTo(me, goal), gas: skill.gas };
  }
  // Ile z dostępnej siły trzeba na zakręt za chwilę i na powrót do swojego toru. Powyżej 1 pojazd wynosi na zewnątrz.
  const { marks, step } = track;
  const m = marks[me.at]!;
  const drifting = -me.vx * m.ty + me.vy * m.tx;
  // Za ciasno: poślizg ciągnie w przepaść po wewnętrznej. Prostuje i wraca na środek.
  const soon = me.side + drifting * BRINK.ahead;
  if (skill.brink && soon * d > track.half * BRINK.inside && isOpen(track, (me.at + 3) % marks.length, d)) {
    mind.way = 0;
    mind.skipUntil = state.tick + BRINK.rest;
    return { steer: steerTo(me, pointAt(track, me.travel + 5 + speed * 0.45, -d * 1.5)), gas: speed > 14 ? 0 : 0.6 };
  }
  const road = arc(track, me.at + Math.round((speed * PLAN.lead) / step), 8) / 8;
  const need = ((speed * speed * road + PLAN.back * (side - me.side) - PLAN.damp * drifting) * d) / (grip * SIDEWAYS);
  if (!over && deep < 0.3 && deep > -0.2 && need > 0.2) return { steer: d, gas: 1, hand: true };

  const base = Math.min(skill.deep, vehicleOf(me).handling.lock * 0.66);
  const want = over ? 0 : base * Math.max(PLAN.least, Math.min(1.15, PLAN.least + (1.1 - PLAN.least) * need)) + mind.slipError;
  if (state.tick >= mind.keyAt) {
    mind.keyAt = state.tick + skill.react;
    const rate = me.yaw * d - (grip * SIDEWAYS * Math.max(0, Math.min(1.1, need))) / Math.max(speed, 6);
    const push = (want - deep) * PLAN.push - rate * PLAN.calm + (over ? 0 : (want - rest) * 0.4);
    mind.key = push > 0.3 ? d : push < -0.3 ? -d : 0;
  }
  const gas = over ? skill.gas : need > 1.9 ? -0.5 : need > PLAN.lift ? 0 : skill.gas;
  return { steer: mind.key, gas, hand: need > 1.6 && deep < 0.5 };
}

/** Ile metrów zostało do punktu naprawy. */
const pitAhead = (track: Track, me: Racer, meters: number): number => (((meters + 2 - me.travel) % track.length) + track.length) % track.length;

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
  // Pocisk z działa omija tylko wtedy, gdy spadnie mniej więcej w chwili, w której by tam był.
  for (const s of state.shells) {
    if (s.kind !== 'mortar') continue;
    const left = (s.until - state.tick) / TICKS_PER_SECOND;
    const [x, y] = [s.x + s.hx * s.speed * left, s.y + s.hy * s.speed * left];
    const far = Math.sqrt((x - me.x) * (x - me.x) + (y - me.y) * (y - me.y));
    if (Math.abs(far - speedOf(me) * left) < 9) aside(x, y, RULES.mortar.blast + 1.6);
  }
  if (vehicle.mud < 0.9) for (const m of track.mud) aside(m.x, m.y, m.r + 0.7);
  for (const other of state.racers) if (other !== me && inRace(other) && speedOf(other) < speedOf(me) - 0.5) aside(other.x, other.y, vehicle.radius + vehicleOf(other).radius + 0.3);
  return result;
}

/** Przy dziale: wybiera kogoś, kto zaraz przejedzie w zasięgu, ustawia lufę przed nim i czeka. Gdy nikogo nie ma, idzie na stanowisko bliżej prowadzących. */
function gunner(mind: BotMind, state: RallyState, me: Racer, track: Track): Input {
  const { mortar } = RULES;
  const { skill } = mind;
  if (state.tick >= mind.driftAt) {
    mind.driftAt = state.tick + 90 + Math.floor(nextRandom(mind) * 90);
    mind.slipError = wobble(mind) * skill.guess;
    mind.drift = wobble(mind) * skill.guess * 0.35;
    mind.prey = -1;
  }
  const from = track.posts[me.post]!;
  const farOf = (p: Point) => Math.sqrt((p.x - from.x) * (p.x - from.x) + (p.y - from.y) * (p.y - from.y));
  // Gdzie ktoś będzie, gdy pocisk doleci. Lot zależy od odległości, więc liczy dwa razy.
  const meet = (r: Racer): Point => {
    let at = pointAt(track, r.travel, r.side);
    for (let i = 0; i < 2; i++) at = pointAt(track, r.travel + (speedOf(r) * flightOf(farOf(at))) / TICKS_PER_SECOND + mind.slipError, r.side * 0.6 + mind.drift);
    return at;
  };
  const fits = (r: Racer) => {
    const far = farOf(meet(r));
    return far < mortar.reach && far > mortar.near;
  };
  const road = roadOf(state);
  const alive = state.racers.filter((r) => inRace(r) && state.tick >= r.mercyUntil).sort((a, b) => road[a.id]! - road[b.id]!);
  let prey = alive.find((r) => r.id === mind.prey && fits(r));
  if (!prey) {
    const near = alive.filter(fits);
    prey = near[Math.floor(nextRandom(mind) * Math.min(3, near.length))];
    mind.prey = prey?.id ?? -1;
  }
  if (!prey) {
    // Klawisz trzeba puścić i wcisnąć znowu, więc bot próbuje co jakiś czas.
    const [leader] = alive;
    if (!leader || state.tick % 60 >= 30) return IDLE_INPUT;
    const n = track.posts.length;
    const at = meet(leader);
    const best = track.posts.reduce((b, p, i) => ((p.x - at.x) * (p.x - at.x) + (p.y - at.y) * (p.y - at.y) < (track.posts[b]!.x - at.x) * (track.posts[b]!.x - at.x) + (track.posts[b]!.y - at.y) * (track.posts[b]!.y - at.y) ? i : b), 0);
    const ahead = (best - me.post + n) % n;
    return { ...IDLE_INPUT, steer: ahead === 0 ? 0 : ahead <= n / 2 ? 1 : -1 };
  }
  const at = meet(prey);
  const [aimX, aimY] = [at.x - me.x, at.y - me.y];
  const off = Math.sqrt((aimX - me.aimX) * (aimX - me.aimX) + (aimY - me.aimY) * (aimY - me.aimY));
  return { ...IDLE_INPUT, aimX, aimY, use: me.charge >= 1 && off < 1.5 + skill.guess * 0.3 && nextRandom(mind) < skill.trigger * 2 };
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
    if (other === me || !inRace(other) || isDown(other) || state.tick < other.mercyUntil) continue;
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
