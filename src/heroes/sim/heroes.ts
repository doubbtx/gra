import { END } from '../data/ends.ts';
import { ARMS, BALL, GHOST, GIANT, KINDS, LASER, POWERS, REGROW, REWIND, SPEED, THIEF, TOSS, TWINS } from '../data/powers.ts';
import { RULES } from '../data/rules.ts';
import { CROWD, edgeOf, fullMask, LOT, townNumber, townOf } from '../data/town.ts';
import { carry, dangle, drift, finish, GRAB, isFinishing, isWeak, letGo, seize, stomp } from './grapple.ts';
import { drive, fly as flyThrown, powerStep, startPower, tug } from './powers.ts';
import { crush, long, look, touch, type Vec } from './town.ts';
import type { HeroesState, Input, Player } from './types.ts';

export const IDLE_INPUT: Input = { x: 0, y: 0, z: 0, go: 0, side: 0, hit: false, heavy: false, grab: false, dash: false, power: false, pick: 0 };
export const NOBODY = -1;

export const gap = (a: Vec, b: Vec): number => long(a.x - b.x, a.y - b.y, a.z - b.z);
/** Jak dokładnie `p` patrzy na to miejsce: jeden to prosto na nie. */
export const facing = (p: Player, spot: Vec, d = gap(p, spot)): number => (d < 0.01 ? 1 : (p.ax * (spot.x - p.x) + p.ay * (spot.y - p.y) + p.az * (spot.z - p.z)) / d);

/** Liczba od 0 do 1 z ziarna w stanie. */
export function random(state: HeroesState): number {
  state.rng = (Math.imul(state.rng, 1664525) + 1013904223) >>> 0;
  return state.rng / 4294967296;
}

/** Wyloty ulic: strona miasta i to, która ulica. Naprzeciwko siebie, żeby i przy trójce graczy nikt nie stał obok. */
const GATES: readonly (readonly [x: number, y: number, street: number])[] = [
  [0, 1, 0.5], [0, -1, 0.5], [1, 0, 0.5], [-1, 0, 0.5], [0, 1, -1.5], [0, -1, -1.5], [1, 0, -1.5], [-1, 0, -1.5],
];
/** W dużym mieście ulic jest więcej, więc w szesnaście osób każdy ma własną. */
const MORE_GATES: typeof GATES = [0.5, -2.5, -0.5, 2.5].flatMap((street) => [[0, 1, street], [0, -1, street], [1, 0, street], [-1, 0, street]] as const);

/** Moc, którą gracz ma teraz w rękach, albo -1, gdy ktoś mu ją ukradł. */
export const powerOf = (state: { tick: number }, p: Player): number => (state.tick < p.robbed ? -1 : state.tick < p.lentUntil ? p.lent : p.power);
export const isGhost = (state: { tick: number }, p: Player): boolean => state.tick < p.until && powerOf(state, p) === GHOST;
/** Czy właśnie działa ta moc, która trwa. */
export const has = (state: { tick: number }, p: Player, power: number): boolean => state.tick < p.until && powerOf(state, p) === power;
/** Pędzi i sam prawie nie steruje: moc prędkości albo żywa kula. */
export const isRunning = (state: { tick: number }, p: Player): boolean => has(state, p, SPEED) || has(state, p, BALL);
export const isBig = (state: { tick: number }, p: Player): boolean => has(state, p, GIANT);
export const isDashing = (state: { tick: number }, p: Player): boolean => state.tick - p.dashed < RULES.dash.ticks;
export const isSafe = (state: { tick: number }, p: Player): boolean => p.how === 'gone' || p.how === 'drop' || state.tick < p.safe || state.tick < p.mercy || isDashing(state, p);
/** Gatunek bohatera zależy od własnej mocy, także wtedy, gdy ktoś ją ukradł. */
export const kindOf = (p: Player): number => POWERS[p.power]!.group;
export const dashWait = (p: Player): number => RULES.dash.every * RULES.kinds[kindOf(p)]!.dash * (p.kit ? RULES.kit.dash : 1);
export const canDash = (state: { tick: number }, p: Player): boolean => state.tick - p.dashed >= dashWait(p);
/** Gdzie jest kopia numer 1 albo 2, a `null`, gdy już jej nie ma. Szereg jest zawsze trzyosobowy, a prawdziwy generał stoi w nim gdziekolwiek. */
export function twinAt(state: { tick: number }, p: Player, copy: number): Vec | null {
  if (!(p.twins & (1 << copy)) || !has(state, p, TWINS) || p.how === 'gone') return null;
  const place = Math.floor(p.twins / 8);
  const step = ((place + copy) % 3) - place;
  return { x: p.x + p.rowX * step * RULES.twins.far, y: p.y + p.rowY * step * RULES.twins.far, z: p.z };
}
/** Czy może teraz bić, ładować i używać mocy. */
export const isFree = (state: { tick: number }, p: Player): boolean => p.how === 'fly' && state.tick >= p.stun && state.tick >= p.lunge && p.hold < 0 && !isRunning(state, p) && !has(state, p, ARMS);
export const isPlaying = (state: { phase: string }): boolean => state.phase === 'play';
export const placesOf = (state: HeroesState): number[] => state.players.map((p) => 1 + state.players.filter((o) => o.points > p.points).length);

function fresh(p: Player, tick: number): void {
  Object.assign(p, {
    vx: 0, vy: 0, vz: 0, since: tick, life: p.life + 1, hp: RULES.hp, mercy: 0, stun: 0, wait: 0, swung: -999, combo: 0, comboAt: -999, lunge: 0, target: NOBODY, blow: 0, charge: 0,
    dashed: -999, dx: 0, dy: 0, dz: 0, by: NOBODY, byAt: -9999, marks: p.marks.map(() => -9999), through: 0, tow: NOBODY, hold: NOBODY, grip: 0, end: -1, grab: 0, on: -999, until: 0, held: true, energy: RULES.laser.energy, melt: 0, reach: 0, ran: 0, bonus: 0, past: [], twins: 0, rowX: 1, rowY: 0,
  } satisfies Partial<Player>);
}

function deal(state: HeroesState): void {
  for (const p of state.players) {
    p.offer = KINDS.map((_, group) => {
      const own = POWERS.flatMap((power, i) => (power.group === group && !p.offer.includes(i) ? [i] : []));
      return own[Math.floor(random(state) * own.length)]!;
    });
    p.power = p.offer[0]!;
    p.picked = false;
    p.lent = -1;
    p.lentUntil = p.robbed = 0;
    p.ready = 0;
  }
}

function open(state: HeroesState): void {
  state.town = townNumber(state.players.length, Math.floor(random(state) * 1e6));
  state.masks = townOf(state.town).buildings.map(fullMask);
  state.soup = townOf(state.town).pots.map(() => 0);
  state.thrown = [];
  const gates = state.players.length >= CROWD ? MORE_GATES : GATES;
  const shift = Math.floor(random(state) * gates.length);
  const far = edgeOf(state.town).start;
  state.players.forEach((p, id) => {
    const [x, y, street] = gates[(id + shift) % gates.length]!;
    fresh(p, state.tick);
    Object.assign(p, { how: 'fly', x: x * far + y * street * LOT, y: y * far - x * street * LOT, z: RULES.start.height, ax: -x, ay: -y, az: 0, safe: 0 });
  });
  deal(state);
}

export function createHeroes(players: number, seed: number): HeroesState {
  const state: HeroesState = { tick: 0, phase: 'pick', phaseEndsAt: RULES.pickTicks, startedAt: Infinity, half: 0, rng: seed >>> 0, town: 0, masks: [], soup: [], thrown: [], players: [], events: [] };
  // `Infinity` nie przeżywa JSON-a, więc „jeszcze nie” to bardzo daleki tick.
  state.startedAt = 1e9;
  for (let id = 0; id < players; id++) {
    state.players.push({ life: 0, foe: NOBODY, marks: Array.from({ length: players }, () => -9999), offer: [], kit: false, points: 0, kos: 0, assists: 0, walls: 0, falls: 0 } as unknown as Player);
  }
  open(state);
  return state;
}

function turnPhase(state: HeroesState): void {
  if (state.phase === 'pick' && state.players.every((p) => p.picked)) state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + RULES.pickedTicks);
  if (state.tick < state.phaseEndsAt) return;
  const go = (phase: HeroesState['phase'], ticks: number) => {
    state.phase = phase;
    state.phaseEndsAt = state.tick + ticks;
  };
  if (state.phase === 'pick') {
    go('ready', RULES.readyTicks);
    state.events.push({ type: 'ready' });
  } else if (state.phase === 'ready') {
    go('play', RULES.playTicks);
    state.startedAt = Math.min(state.startedAt, state.tick);
    for (const p of state.players) {
      p.ready = state.tick + 60;
      p.safe = state.tick + RULES.safeTicks;
    }
    state.events.push({ type: 'start', half: state.half });
  } else if (state.phase === 'play') {
    const last = state.half + 1 >= RULES.halves;
    go(last ? 'over' : 'rest', RULES.restTicks);
    state.events.push({ type: last ? 'over' : 'half' });
  } else if (state.phase === 'rest') {
    state.half++;
    open(state);
    go('pick', RULES.pickTicks);
  }
}

export function step(state: HeroesState, inputs: readonly Input[]): void {
  if (state.phase === 'over') return;
  state.tick++;
  state.events = [];
  turnPhase(state);
  if ((state.phase as string) === 'over') return;
  if (state.phase === 'pick') {
    state.players.forEach((p, id) => {
      const choice = p.offer[(inputs[id]?.pick ?? 0) - 1];
      if (choice === undefined || p.picked) return;
      p.power = choice;
      p.picked = true;
      state.events.push({ type: 'pick', player: id });
    });
    return;
  }
  if (state.phase === 'rest') return;
  state.players.forEach((p, id) => {
    const input = inputs[id] ?? IDLE_INPUT;
    const size = long(input.x, input.y, input.z);
    if (size > 0.1 && !isFinishing(p)) [p.ax, p.ay, p.az] = [input.x / size, input.y / size, input.z / size];
    if (state.phase === 'ready') return;
    if (p.how === 'gone') return away(state, p);
    if (p.how === 'drop') return fallDown(state, p, id, input);
    if (p.how === 'held') return dangle(state, p, id, input);
    if (p.how === 'down' && state.tick - p.since >= RULES.flung.down) recover(state, p, id);
    act(state, p, id, input);
    // Kto sam atakuje, ten przestaje być nietykalny.
    if (p.charge || p.swung === state.tick || p.on >= state.tick) p.mercy = 0;
    move(state, p, id, input);
    if (state.tick - p.byAt > RULES.heal.after && p.hp < RULES.hp) p.hp = Math.min(RULES.hp, p.hp + RULES.heal.rate);
    eat(state, p, id);
  });
  flyThrown(state);
}

/** Zryw, zwykły cios, mocny cios i moc. */
function act(state: HeroesState, p: Player, id: number, input: Input): void {
  const pressed = input.power && !p.held;
  p.held = input.power;
  if (powerOf(state, p) === REWIND || p.power === REWIND) remember(state, p);
  if (carry(state, p, id, input)) return;
  if (input.dash) dash(state, p, id, input);
  if (pressed) startPower(state, p, id, input);
  powerStep(state, p, id, input);
  const beam = p.on === state.tick && powerOf(state, p) === LASER;
  if (!isFree(state, p) || state.tick < p.on || beam) {
    if (state.tick < p.stun) p.charge = 0;
    return;
  }
  const { heavy, jab, grab } = RULES;
  if (input.grab && state.tick >= p.grab && state.tick >= p.wait) {
    p.charge = 0;
    p.target = pickTarget(state, id, grab.reach, grab.cone, true);
    p.blow = GRAB;
    p.lunge = state.tick + grab.lunge;
    p.grab = state.tick + grab.every;
    p.wait = p.lunge + 8;
    p.swung = state.tick;
    state.events.push({ type: 'swing', player: id, heavy: false });
    return;
  }
  if (input.heavy && state.tick >= p.wait && !has(state, p, REGROW)) {
    p.charge = Math.min(heavy.most, p.charge + (p.kit ? RULES.kit.charge : 1));
    return;
  }
  if (p.charge) {
    const charge = p.charge;
    p.charge = 0;
    if (charge < heavy.least) return;
    const force = (charge - heavy.least) / (heavy.most - heavy.least);
    p.target = pickTarget(state, id, heavy.reach + force * 6, heavy.cone, true);
    p.blow = 0.001 + force;
    p.lunge = state.tick + Math.round(heavy.lunge + heavy.more * force);
    p.wait = p.lunge + heavy.wait;
    p.swung = state.tick;
    state.events.push({ type: 'swing', player: id, heavy: true });
    return;
  }
  if (!input.hit || state.tick < p.wait) return;
  p.target = pickTarget(state, id, jab.reach + (has(state, p, REGROW) ? RULES.regrow.more : 0), jab.cone, true);
  p.blow = 0;
  p.swung = state.tick;
  p.wait = state.tick + (p.target < 0 ? jab.miss : jab.every);
  if (p.target >= 0) p.lunge = state.tick + jab.lunge;
  state.events.push({ type: 'swing', player: id, heavy: false });
}

function remember(state: HeroesState, p: Player): void {
  if (state.tick % RULES.rewind.every) return;
  p.past.push(Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, Math.round(p.z * 10) / 10, Math.round(p.hp));
  if (p.past.length > RULES.rewind.keeps * 4) p.past.splice(0, 4);
}

/**
 * Rywal, na którego gracz patrzy: bliski albo dokładnie przed celownikiem. Kopia numer `k` gracza `i` ma numer
 * `i + k * liczba graczy`. Moce kopii nie łapią, więc wtedy `copies` jest wyłączone.
 */
export function pickTarget(state: HeroesState, id: number, reach: number, cone: number, copies = false): number {
  const p = state.players[id]!;
  let best = NOBODY;
  let least = Infinity;
  // Nietykalny przegrywa z każdym, kogo da się uderzyć.
  const check = (spot: Vec, target: number, more: number, extra = 0) => {
    const d = gap(p, spot);
    if (d > reach + more) return;
    const look = facing(p, spot, d);
    if (look < (d < RULES.jab.near + more ? 0.7 : cone)) return;
    const cost = d * (2.2 - look) + extra;
    if (cost < least) [best, least] = [target, cost];
  };
  state.players.forEach((q, other) => {
    if (other === id || q.how === 'gone' || q.how === 'drop' || (isGhost(state, q) && gap(p, q) > RULES.ghost.seen)) return;
    check(q, other, isBig(state, q) ? RULES.giant.more : 0, isSafe(state, q) ? 9 : 0);
    if (!copies || !q.twins) return;
    for (const k of [1, 2]) {
      const twin = twinAt(state, q, k);
      if (twin) check(twin, other + k * state.players.length, 0);
    }
  });
  return best;
}

/** Dokąd gracz chce lecieć: przód to kierunek patrzenia, razem z górą i dołem. */
export function wishOf(p: Player, input: Input): Vec {
  const flat = long(p.ax, p.ay) || 1;
  const x = p.ax * input.go + (p.ay / flat) * input.side;
  const y = p.ay * input.go - (p.ax / flat) * input.side;
  const z = p.az * input.go;
  const size = long(x, y, z);
  return size > 1 ? { x: x / size, y: y / size, z: z / size } : { x, y, z };
}

function dash(state: HeroesState, p: Player, id: number, input: Input): void {
  if (!canDash(state, p)) return;
  if (p.how === 'flung') {
    // W locie hamuje. Kosztuje to dłuższe czekanie na następny zryw.
    if (state.tick - p.since < RULES.dash.from || p.tow >= 0) return;
    recover(state, p, id);
    p.dashed = state.tick + RULES.dash.recover - Math.round(dashWait(p));
    p.vx *= 0.25;
    p.vy *= 0.25;
    p.vz *= 0.25;
    return;
  }
  if (p.how !== 'fly' || p.hold >= 0 || state.tick < p.stun || state.tick < p.lunge || isRunning(state, p)) return;
  let way = wishOf(p, input);
  if (long(way.x, way.y, way.z) < 0.2) way = { x: p.ax, y: p.ay, z: p.az };
  const size = long(way.x, way.y, way.z);
  [p.dx, p.dy, p.dz] = [way.x / size, way.y / size, way.z / size];
  p.dashed = state.tick;
  p.charge = 0;
  state.events.push({ type: 'dash', player: id });
}

export function recover(state: HeroesState, p: Player, id: number): void {
  p.how = 'fly';
  p.since = state.tick;
  p.tow = NOBODY;
  p.mercy = state.tick + RULES.mercy;
  if (p.z < RULES.field.ground + 0.5) p.vz = 0.12;
  state.events.push({ type: 'recover', player: id });
}

/** Osobna funkcja, bo TypeScript nie wie, że cios może to zmienić w środku ruchu. */
const isGone = (p: Player): boolean => p.how === 'gone';

function move(state: HeroesState, p: Player, id: number, input: Input): void {
  const { fly, field } = RULES;
  if (p.how === 'fly') {
    if (isFinishing(p)) ({ x: p.vx, y: p.vy, z: p.vz } = drift(state, p));
    else if (isDashing(state, p)) [p.vx, p.vy, p.vz] = [p.dx * RULES.dash.speed, p.dy * RULES.dash.speed, p.dz * RULES.dash.speed];
    else if (state.tick < p.lunge) lunge(state, p, id);
    else if (!drive(state, p, id)) {
      const wish = wishOf(p, input);
      const pace = fly.speed * RULES.kinds[kindOf(p)]!.fly * (p.charge ? RULES.heavy.slow : 1) * slowBy(state, p) * (state.tick < p.stun ? 0.15 : 1);
      p.vx += (wish.x * pace - p.vx) * fly.pull;
      p.vy += (wish.y * pace - p.vy) * fly.pull;
      p.vz += (wish.z * pace - p.vz) * fly.pull;
    }
  } else if (p.how === 'flung') {
    if (p.tow >= 0) tug(state, p, id);
    else {
      p.vx *= RULES.flung.drag;
      p.vy *= RULES.flung.drag;
      p.vz = p.vz * RULES.flung.drag - RULES.flung.fall;
    }
  } else {
    p.vx *= 0.8;
    p.vy *= 0.8;
    p.vz = 0;
  }
  if (isGone(p)) return;
  p.x += p.vx;
  p.y += p.vy;
  p.z += p.vz;
  if (p.how === 'flung') fling(state, p, id);
  else slide(state, p, id);
  if (isGone(p)) return;
  if (isDashing(state, p) && p.how === 'fly') stomp(state, p, id);

  const far = long(p.x, p.y);
  const { radius, hard } = edgeOf(state.town);
  if (far > radius) {
    // Za miastem kończy się budżet, więc dalej nikt nie leci.
    const push = Math.min(1, (far - radius) / (hard - radius));
    p.x -= (p.x / far) * push * (far - radius) * 0.5;
    p.y -= (p.y / far) * push * (far - radius) * 0.5;
    const out = (p.vx * p.x + p.vy * p.y) / far;
    if (out > 0) {
      p.vx -= (p.x / far) * out * 1.3 * push;
      p.vy -= (p.y / far) * out * 1.3 * push;
    }
  }
  if (p.z > field.ceiling) {
    p.z = field.ceiling;
    p.vz = Math.min(0, p.vz);
  }
  if (p.z >= field.ground) return;
  p.z = field.ground;
  if (p.how !== 'flung') {
    p.vz = Math.max(0, p.vz);
    return;
  }
  const speed = long(p.vx, p.vy, p.vz);
  if (speed > RULES.flung.hard) {
    state.events.push({ type: 'crater', player: id, x: p.x, y: p.y });
    p.how = 'down';
    p.since = state.tick;
    p.tow = NOBODY;
    p.vx *= 0.4;
    p.vy *= 0.4;
    hurt(state, id, credit(state, p), RULES.flung.crater);
  }
  p.vz = 0;
}

const slowBy = (state: HeroesState, p: Player): number => {
  const power = powerOf(state, p);
  if (state.tick === p.on && power === LASER) return RULES.laser.slow;
  if (state.tick < p.on) return power === TOSS ? RULES.toss.slow : RULES.fist.slow;
  if (p.hold >= 0) return RULES.grab.slow;
  if (isBig(state, p)) return RULES.giant.slow;
  if (has(state, p, ARMS)) return RULES.arms.slow;
  return 1;
};

/** Zwykły lot: o ściany się ślizga. */
function slide(state: HeroesState, p: Player, id: number): void {
  for (let i = 0; i < 3; i++) {
    const big = isBig(state, p);
    const hit = touch(state, p.x, p.y, p.z, big ? RULES.giant.body : RULES.body);
    if (!hit) return;
    if (has(state, p, SPEED)) {
      // Prędkość kończy się na pierwszej ścianie, i to boleśnie.
      crush(state, hit.b, hit.bit, { x: p.vx, y: p.vy, z: p.vz });
      p.until = state.tick;
      p.stun = state.tick + RULES.speed.dazed;
      p.vx *= -0.3;
      p.vy *= -0.3;
      p.vz *= -0.3;
      state.events.push({ type: 'crash', player: id });
      hurt(state, id, credit(state, p), RULES.speed.self);
      return;
    }
    const ball = has(state, p, BALL);
    if (big || ball || isDashing(state, p) || (state.tick < p.lunge && p.blow > 0)) {
      // Ziemia jest twardsza niż ściany, więc wbija się tylko w domy. Samemu nie da się tak zginąć.
      crush(state, hit.b, hit.bit, { x: p.vx, y: p.vy, z: p.vz });
      if (!big) p.hp = Math.max(1, p.hp - (ball ? RULES.ball.self : RULES.ram.hurt));
      if (ball) return;
      p.x -= p.vx * (1 - RULES.ram.keeps);
      p.y -= p.vy * (1 - RULES.ram.keeps);
      p.z -= p.vz * (1 - RULES.ram.keeps);
      return;
    }
    p.x += hit.nx * hit.deep;
    p.y += hit.ny * hit.deep;
    p.z += hit.nz * hit.deep;
    const into = p.vx * hit.nx + p.vy * hit.ny + p.vz * hit.nz;
    if (into >= 0) continue;
    p.vx -= hit.nx * into;
    p.vy -= hit.ny * into;
    p.vz -= hit.nz * into;
  }
}

/** Lot po ciosie: przebija ściany i zbija innych jak kręgle. */
function fling(state: HeroesState, p: Player, id: number): void {
  const { flung, points } = RULES;
  const by = credit(state, p);
  const hit = touch(state, p.x, p.y, p.z, RULES.body * 0.8);
  if (hit) {
    crush(state, hit.b, hit.bit, { x: p.vx, y: p.vy, z: p.vz });
    p.vx *= flung.wall;
    p.vy *= flung.wall;
    p.vz *= flung.wall;
    if (!(p.through & (1 << hit.b))) {
      p.through |= 1 << hit.b;
      if (by >= 0) {
        const q = state.players[by]!;
        q.points += points.wall;
        q.walls++;
        state.events.push({ type: 'through', player: id, by });
      }
    }
    hurt(state, id, by, flung.hurt * (p.tow >= 0 ? RULES.arms.wall : 1));
    if (isGone(p)) return;
  }
  const speed = long(p.vx, p.vy, p.vz);
  if (p.tow < 0 && speed > 0.7) {
    const other = state.players.findIndex((q, i) => i !== id && i !== by && q.how === 'fly' && !isSafe(state, q) && gap(p, q) < 2.6);
    if (other >= 0) {
      const q = state.players[other]!;
      state.events.push({ type: 'bowl', player: other, by });
      throwOff(state, q, by, { x: p.vx / speed, y: p.vy / speed, z: p.vz / speed }, speed * 0.8);
      hurt(state, other, by, flung.bowl);
      p.vx *= 0.55;
      p.vy *= 0.55;
      p.vz *= 0.55;
    }
  }
  if (p.tow < 0 && speed < flung.end) recover(state, p, id);
}

/** Kto ostatnio trafił i jeszcze może na tym zarobić, albo -1. */
export const credit = (state: HeroesState, p: Player): number => (state.tick - p.byAt < RULES.assistTicks ? p.by : NOBODY);

/** Wyrzuca gracza w tę stronę. Od teraz leci i nic nie może. */
export function throwOff(state: HeroesState, p: Player, by: number, way: Vec, speed: number): void {
  p.how = 'flung';
  p.since = state.tick;
  p.tow = NOBODY;
  p.through = 0;
  p.charge = 0;
  p.lunge = 0;
  if (p.hold >= 0) letGo(state, p);
  p.on = Math.min(p.on, state.tick);
  if (isRunning(state, p)) p.until = state.tick;
  const pace = speed * (isBig(state, p) ? RULES.giant.firm : 1);
  [p.vx, p.vy, p.vz] = [way.x * pace, way.y * pace, way.z * pace];
  if (by >= 0) mark(state, p, by);
}

function mark(state: HeroesState, p: Player, by: number): void {
  p.by = by;
  p.byAt = state.tick;
  p.marks[by] = state.tick;
}

/** Zabiera siły, a gdy ich zabraknie, wysyła za horyzont. `end` to numer wykończenia. */
export function hurt(state: HeroesState, id: number, by: number, damage: number, end = -1): void {
  const p = state.players[id]!;
  if (p.how === 'gone' || p.how === 'drop') return;
  if (by >= 0) mark(state, p, by);
  // Kto sam dostanie, ten puszcza.
  if (p.hold >= 0) letGo(state, p);
  p.hp -= damage;
  if (p.hp > 0) return;
  p.hp = 0;
  p.falls++;
  if (by >= 0) {
    const q = state.players[by]!;
    q.points += RULES.points.ko;
    q.kos++;
    if (q.foe === id) {
      q.points += RULES.points.revenge;
      q.foe = NOBODY;
      state.events.push({ type: 'revenge', player: by, whom: id });
    }
    p.foe = by;
  }
  // Za pomoc płaci się tylko ostatniemu, kto bił przed zwycięzcą.
  let helper = NOBODY;
  p.marks.forEach((at, whom) => {
    if (whom !== by && whom !== id && state.tick - at < RULES.assistTicks && at > (p.marks[helper] ?? -9999)) helper = whom;
  });
  if (helper >= 0) {
    state.players[helper]!.points += RULES.points.assist;
    state.players[helper]!.assists++;
    state.events.push({ type: 'assist', player: helper, whom: id });
  }
  const size = long(p.vx, p.vy, p.vz) || 1;
  state.events.push({ type: 'ko', player: id, by, end, vx: p.vx / size, vy: p.vy / size, vz: p.vz / size });
  p.how = 'gone';
  p.since = state.tick;
  p.tow = NOBODY;
  p.charge = p.lunge = 0;
  p.until = Math.min(p.until, state.tick);
}

/** Doskok do rywala. Bez rywala mocny cios leci tam, gdzie patrzy. */
function lunge(state: HeroesState, p: Player, id: number): void {
  const { jab, heavy, grab } = RULES;
  const other = p.target < 0 ? NOBODY : p.target % state.players.length;
  const copy = p.target < 0 ? 0 : Math.floor(p.target / state.players.length);
  const q = state.players[other];
  const strong = p.blow > 0;
  const grabs = p.blow === GRAB;
  const speed = strong ? heavy.speed : grabs ? grab.speed : jab.speed;
  const spot = !q || q.how === 'gone' || q.how === 'drop' ? null : copy ? twinAt(state, q, copy) : q;
  if (!spot) p.target = NOBODY;
  let way: Vec = { x: p.ax, y: p.ay, z: p.az };
  if (q && spot) {
    const d = gap(p, spot) || 1;
    const more = (isBig(state, p) ? RULES.giant.more : 0) + (isBig(state, q) ? RULES.giant.more : 0) + (has(state, p, REGROW) ? RULES.regrow.more * 0.6 : 0);
    if (d < (strong ? heavy.touch : jab.touch) + more) return copy ? pop(state, p, id, q, other, copy) : strike(state, p, id, q, other);
    way = { x: (spot.x - p.x) / d, y: (spot.y - p.y) / d, z: (spot.z - p.z) / d };
  }
  [p.vx, p.vy, p.vz] = [way.x * speed, way.y * speed, way.z * speed];
  if (state.tick < p.lunge - 1) return;
  // Pudło z rozpędu zostawia na chwilę bezbronnego.
  if (strong || grabs) p.stun = state.tick + (strong ? heavy : grab).miss;
  p.vx *= 0.4;
  p.vy *= 0.4;
  p.vz *= 0.4;
  p.blow = 0;
}

/** Trafiona kopia pęka jak balon, a mocny cios w nią to zmarnowany cios. */
function pop(state: HeroesState, p: Player, id: number, q: Player, other: number, copy: number): void {
  const spot = twinAt(state, q, copy)!;
  q.twins &= ~(1 << copy);
  p.lunge = state.tick;
  if (p.blow > 0) p.stun = state.tick + RULES.heavy.miss;
  if (p.blow === GRAB) p.stun = state.tick + RULES.grab.miss;
  p.blow = 0;
  [p.vx, p.vy, p.vz] = [0, 0, 0];
  state.events.push({ type: 'pop', player: other, by: id, ...spot });
}

function strike(state: HeroesState, p: Player, id: number, q: Player, other: number): void {
  const { jab, heavy } = RULES;
  const { blow } = p;
  p.lunge = state.tick;
  p.blow = 0;
  [p.vx, p.vy, p.vz] = [q.vx * 0.5, q.vy * 0.5, q.vz * 0.5];
  if (isSafe(state, q)) {
    if (blow > 0 || blow === GRAB) p.stun = state.tick + (blow > 0 ? heavy : RULES.grab).miss;
    return;
  }
  if (blow === GRAB) return seize(state, p, id, q, other);
  if (blow < 0) return steal(state, p, id, q, other);
  const end = endOf(state, p, q, blow);
  if (end >= 0) {
    p.combo = p.bonus = 0;
    if (isGhost(state, p)) endPower(state, p);
    return finish(state, p, id, other, end);
  }
  const kind = RULES.kinds[kindOf(p)]!;
  const nature = (blow > 0 ? kind.heavy : kind.jab) * (facing(q, p) < -0.25 ? kind.back : 1);
  const bonus = nature * (state.tick < p.bonus ? RULES.blink.bonus : isGhost(state, p) ? RULES.ghost.bonus : isBig(state, p) ? RULES.giant.damage : has(state, p, REGROW) ? RULES.regrow.damage : 1);
  p.bonus = 0;
  const big = isBig(state, p);
  if (isGhost(state, p)) endPower(state, p);
  const way = { x: p.ax, y: p.ay, z: p.az };
  if (blow > 0) {
    // Dwa mocne ciosy naraz odrzucają obu.
    if (state.tick < q.lunge && q.blow > 0 && facing(q, p) > 0.5) {
      state.events.push({ type: 'clash', player: other, by: id });
      throwOff(state, q, id, way, heavy.clash);
      throwOff(state, p, other, { x: -way.x, y: -way.y, z: -way.z }, heavy.clash);
      return;
    }
    state.events.push({ type: 'hit', player: other, by: id, power: blow, heavy: true });
    throwOff(state, q, id, way, (heavy.throws + heavy.further * blow) * (big ? RULES.giant.throws : 1));
    hurt(state, other, id, (heavy.damage + heavy.extra * blow) * bonus);
    return;
  }
  p.combo = state.tick - p.comboAt < jab.chain ? p.combo + 1 : 1;
  p.comboAt = state.tick;
  const last = p.combo >= 3;
  state.events.push({ type: 'hit', player: other, by: id, power: last ? 0.4 : 0.1, heavy: false });
  if (last) {
    p.combo = 0;
    p.wait = state.tick + jab.miss;
    throwOff(state, q, id, way, jab.throws * (big ? RULES.giant.throws : 1));
  } else if (q.how === 'fly') {
    q.vx += way.x * jab.push;
    q.vy += way.y * jab.push;
    q.vz += way.z * jab.push;
    // Kto już leci z mocnym ciosem, tego zwykły nie zatrzyma.
    if (!(state.tick < q.lunge && q.blow > 0) && !isBig(state, q)) {
      if (q.blow === GRAB) q.lunge = Math.min(q.lunge, state.tick);
      q.stun = Math.max(q.stun, state.tick + jab.stun);
      q.charge = 0;
      if (state.tick < q.on) {
        q.on = -999;
        q.ready = state.tick + 180;
      }
    }
  }
  // Kopie biją razem z generałem, tylko lekko.
  const helpers = [1, 2].filter((k) => twinAt(state, p, k)).length;
  hurt(state, other, id, (last ? jab.last : jab.damage) * bonus + helpers * RULES.twins.damage);
}

/** Którym wykończeniem kończy się ten cios, albo -1, gdy to zwykły cios. */
function endOf(state: HeroesState, p: Player, q: Player, blow: number): number {
  if (!isWeak(q) || (state.tick < q.lunge && q.blow > 0)) return -1;
  // Pierwszy cios niewidzialnego i pierwszy po cofnięciu kończą od razu, czymkolwiek się uderzy.
  if (isGhost(state, p)) return END.neck;
  if (state.tick < p.bonus && powerOf(state, p) === REWIND) return END.again;
  const third = blow <= 0 && p.combo >= 2 && state.tick - p.comboAt < RULES.jab.chain;
  if (blow < RULES.finish.charge && !third) return -1;
  if (isBig(state, p)) return END.crush;
  if (has(state, p, TWINS) && (twinAt(state, p, 1) || twinAt(state, p, 2))) return END.twins;
  if (has(state, p, REGROW)) return END.arm;
  if (third) return END.upper;
  const way = { x: p.ax, y: p.ay, z: p.az };
  return Math.abs(p.az) < 0.5 && look(state, q, way, RULES.finish.wall) ? END.wall : END.gut;
}

function steal(state: HeroesState, p: Player, id: number, q: Player, other: number): void {
  const power = powerOf(state, q);
  // Komu ledwo bije serce, ten traci serce.
  if (isWeak(q)) return finish(state, p, id, other, END.heart);
  hurt(state, other, id, RULES.thief.damage);
  state.events.push({ type: 'steal', player: other, by: id, power });
  if (power < 0 || power === THIEF) return;
  endPower(state, q);
  q.robbed = state.tick + RULES.thief.ticks;
  p.lent = power;
  p.lentUntil = state.tick + RULES.thief.ticks;
  p.ready = state.tick + 20;
  p.energy = RULES.laser.energy;
}

export function endPower(state: HeroesState, p: Player): void {
  const power = powerOf(state, p);
  p.twins = 0;
  if (state.tick < p.until && power >= 0) {
    p.until = state.tick;
    p.ready = state.tick + POWERS[power]!.wait;
  }
}

function eat(state: HeroesState, p: Player, id: number): void {
  if (p.how !== 'fly' || p.hp > RULES.hp - 5) return;
  townOf(state.town).pots.forEach((pot, i) => {
    if (state.tick < state.soup[i]! || gap(p, { ...pot, z: 1.5 }) > RULES.soup.reach) return;
    state.soup[i] = state.tick + RULES.soup.again;
    p.hp = Math.min(RULES.hp, p.hp + RULES.soup.heals);
    state.events.push({ type: 'soup', player: id, pot: i });
  });
}

/** Za horyzontem: po chwili wraca, prosto z nieba. */
function away(state: HeroesState, p: Player): void {
  if (state.tick - p.since < RULES.goneTicks) return;
  fresh(p, state.tick);
  p.how = 'drop';
  const { drop } = edgeOf(state.town);
  p.x = (random(state) * 2 - 1) * drop;
  p.y = (random(state) * 2 - 1) * drop;
  p.z = RULES.drop.height;
}

function fallDown(state: HeroesState, p: Player, id: number, input: Input): void {
  const { drop } = RULES;
  const flat = long(p.ax, p.ay) || 1;
  const [x, y] = [(p.ax * input.go + p.ay * input.side) / flat, (p.ay * input.go - p.ax * input.side) / flat];
  const size = Math.max(1, long(x, y));
  p.vx += ((x / size) * drop.steer - p.vx) * 0.12;
  p.vy += ((y / size) * drop.steer - p.vy) * 0.12;
  p.vz = -drop.speed;
  p.x += p.vx;
  p.y += p.vy;
  p.z += p.vz;
  const far = long(p.x, p.y);
  const { radius } = edgeOf(state.town);
  if (far > radius) [p.x, p.y] = [(p.x / far) * radius, (p.y / far) * radius];
  const roof = touch(state, p.x, p.y, p.z, RULES.body);
  if (!roof && p.z > RULES.field.ground) return;
  if (roof) crush(state, roof.b, roof.bit, { x: 0, y: 0, z: -1 });
  p.z = Math.max(p.z, RULES.field.ground);
  p.how = 'fly';
  p.since = state.tick;
  p.safe = state.tick + RULES.safeTicks;
  p.vx = p.vy = p.vz = 0;
  let hits = 0;
  state.players.forEach((q, other) => {
    const d = gap(p, q);
    if (other === id || isSafe(state, q) || d > drop.reach) return;
    hits++;
    p.points += RULES.points.drop;
    throwOff(state, q, id, { x: (q.x - p.x) / (d || 1), y: (q.y - p.y) / (d || 1), z: Math.max(0.25, (q.z - p.z) / (d || 1)) }, drop.throws);
    hurt(state, other, id, drop.damage);
  });
  state.events.push({ type: 'land', player: id, hits });
}
