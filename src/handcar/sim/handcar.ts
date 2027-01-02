import { nextRandom } from '../../sim/rng.ts';
import { catchesOf, RULES, waitOf } from '../data/rules.ts';
import { bendAt, createTrack, slopeAt } from './track.ts';
import type { HandcarState, Input, Player } from './types.ts';

export const IDLE_INPUT: Input = { act: false, gap: 0, brake: false, left: false, right: false, own: false };

const roll = (state: { rng: number }, n: number): number => Math.floor(nextRandom(state) * n);
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

/** Odstęp, w którym trzeba teraz pociągnąć pompę. */
export const beatOf = (v: number): number => Math.max(RULES.pump.least, RULES.pump.beat - RULES.pump.faster * v);
export const inRhythm = (p: Player, tick: number): boolean => p.strokeAt >= 0 && tick - p.strokeAt <= beatOf(p.v) + RULES.pump.lost;
export const isDown = (p: Player, tick: number): boolean => p.stun > tick;
export const isDucking = (p: Player, tick: number): boolean => p.brake || tick - p.brakeAt <= RULES.coal.duck;
export const ridersOf = (state: HandcarState): number[] => state.order.filter((id) => !state.players[id]!.out);

/** Najbliższy jadący sąsiad z lewej (-1) albo z prawej (1). W dwójkę to dwa razy ta sama osoba. */
export function beside(state: HandcarState, id: number, way: number): number {
  const { order, players } = state;
  const slot = order.indexOf(id);
  for (let i = 1; i < order.length; i++) {
    const other = order[(slot + way * i + order.length * 2) % order.length]!;
    if (!players[other]!.out) return other;
  }
  return -1;
}
/** Kto teraz jedzie ostatni, od ostatniego. */
export const fromLast = (state: HandcarState): number[] => ridersOf(state).sort((a, b) => state.players[a]!.x - state.players[b]!.x);
/** Ile osób pociąg weźmie następnym razem. */
export function countOf(state: HandcarState): number {
  const left = catchesOf(state.players.length) - state.catches;
  return left > 0 ? Math.ceil((ridersOf(state).length - 1) / left) : 0;
}
/** Ile metrów zostało do następnego rozjazdu. */
export const toFork = (state: HandcarState, p: Player): number => (state.track.forks[p.next]?.x ?? Infinity) - p.x;
/** Czy można teraz rzucić łopatą w czyjąś zwrotnicę. */
export function canFlip(state: HandcarState, by: number, on: number): boolean {
  const p = state.players[on];
  if (!p || p.out || state.phase !== 'ride') return false;
  const far = toFork(state, p);
  return far < RULES.fork.from && far > (by === on ? RULES.fork.own : RULES.fork.lock);
}
/** Co ile rzuca się z lokomotywy. Im więcej rzucających na jednego uciekającego, tym rzadziej. */
export const throwEvery = (state: HandcarState): number => {
  const left = Math.max(1, ridersOf(state).length);
  return Math.round(RULES.coal.again * Math.max(1, (state.players.length - left) / left));
};

const fresh = () => ({
  x: 0, y: 0, v: 0, strokeAt: -1, combo: 0, stroke: 1, brake: false, brakeAt: -99, tilt: 0, stun: 0, next: 0, turned: false, turnBy: -1, siding: -1, shovelAt: 0, aim: -1, hurtBy: -1, hurtAt: -9999, out: false, outAt: 0, rank: 0, gain: 0, by: -1,
});

/** Ustawia graczy tak, żeby co rundę jechali obok kogo innego. */
function planOf(players: number, rounds: number, dice: { rng: number }): number[][] {
  const shuffle = () => {
    const list = Array.from({ length: players }, (_, i) => i);
    for (let i = players - 1; i > 0; i--) {
      const j = roll(dice, i + 1);
      [list[i], list[j]] = [list[j]!, list[i]!];
    }
    return list;
  };
  const pairs = (list: number[]) => new Set(list.map((id, i) => [id, list[(i + 1) % players]!].sort((a, b) => a - b).join()));
  const plan = [shuffle()];
  while (plan.length < rounds) {
    const old = new Set(plan.flatMap((list) => [...pairs(list)]));
    let [best, same] = [shuffle(), 99];
    for (let tries = 0; tries < 60 && same > 0; tries++) {
      const list = shuffle();
      const shared = [...pairs(list)].filter((pair) => old.has(pair)).length;
      if (shared < same) [best, same] = [list, shared];
    }
    plan.push(best);
  }
  return plan;
}

export function createHandcar(players: number, seed: number): HandcarState {
  const dice = { rng: seed };
  const rounds = RULES.rounds(players);
  const plan = planOf(players, rounds, dice);
  const track = createTrack(dice);
  return {
    tick: 0,
    phase: 'ready',
    phaseAt: 0,
    phaseEndsAt: RULES.ready,
    round: 0,
    rounds,
    rng: dice.rng,
    track,
    order: [...plan[0]!],
    plan,
    catches: 0,
    catchAt: RULES.ready + waitOf(0),
    train: { x: -RULES.train.far, y: 0 },
    flights: [],
    players: Array.from({ length: players }, (): Player => ({ ...fresh(), points: 0, kills: 0, crashes: 0, flips: 0, hits: 0, ducks: 0, caught: 0, grease: false, sick: 0 })),
    events: [],
  };
}

const enter = (state: HandcarState, phase: HandcarState['phase'], ticks: number): void => {
  state.phase = phase;
  state.phaseAt = state.tick;
  state.phaseEndsAt = state.tick + ticks;
};
const stop = (state: HandcarState, p: Player, ticks: number): void => {
  p.stun = state.tick + ticks;
  p.combo = 0;
  p.strokeAt = -1;
};
const blame = (state: HandcarState, p: Player, by: number): void => {
  p.hurtBy = by;
  p.hurtAt = state.tick;
};

/** Jeden ruch pompą. `claim` to odstęp z ekranu gracza, więc słabsze łącze nie psuje rytmu. */
function pump(state: HandcarState, id: number, claim: number): void {
  const p = state.players[id]!;
  const { pump: rule } = RULES;
  const running = inRhythm(p, state.tick);
  const real = state.tick - p.strokeAt;
  const gap = clamp(claim, real - rule.late, real + rule.late);
  const off = Math.abs(gap - beatOf(p.v));
  const how = !running ? 1 : off <= rule.good ? 2 : off <= rule.near ? 1 : 0;
  p.combo = !running || how === 0 ? 0 : how === 2 ? Math.min(rule.combo, p.combo + 1) : Math.max(0, p.combo - 1);
  p.strokeAt = running ? p.strokeAt + gap : state.tick;
  p.stroke = how;
  // W piórach nic nie widać, więc pompuje się na pół gwizdka.
  const blind = p.siding >= 0 && state.track.forks[p.siding]!.kind === 'hens';
  p.v += how === 0 ? rule.bad : how === 1 || blind ? rule.weak : rule.push + rule.more * p.combo;
  state.events.push({ type: 'stroke', player: id, how, combo: p.combo });
}

function toss(state: HandcarState, by: number, on: number, what: 'shovel' | 'coal'): void {
  const p = state.players[by]!;
  const fly = what === 'coal' ? RULES.coal.fly : by === on ? RULES.shovel.own : RULES.shovel.fly;
  state.flights.push({ what, by, on, fork: state.players[on]!.next, from: state.tick, at: state.tick + fly });
  p.shovelAt = state.tick + (p.out ? throwEvery(state) : RULES.shovel.again);
  state.events.push({ type: 'throw', by, on, what });
}

/** Na lokomotywie: A i D wybierają, w kogo się celuje. */
function stoke(state: HandcarState, id: number, input: Input): void {
  const p = state.players[id]!;
  const list = ridersOf(state);
  if (!list.length) return;
  const at = list.indexOf(p.aim);
  const way = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (at < 0) p.aim = fromLast(state)[0]!;
  else if (way) p.aim = list[(at + way + list.length) % list.length]!;
  if (state.tick < p.shovelAt || state.tick < p.outAt + 90) return;
  if (input.act) toss(state, id, p.aim, 'coal');
  else if (input.own && canFlip(state, id, p.aim)) toss(state, id, p.aim, 'shovel');
}

function ride(state: HandcarState, id: number, input: Input, middle: number): void {
  const p = state.players[id]!;
  const { track, tick } = state;
  const down = isDown(p, tick);
  if (p.stun === tick && p.v < RULES.bend.start) {
    p.v = RULES.bend.start;
    state.events.push({ type: 'back', player: id });
  }
  p.brake = input.brake && !down;
  if (p.brake) {
    p.brakeAt = tick;
    p.v = Math.max(0, p.v - RULES.brake);
  }
  if (!down && !p.brake && input.act) pump(state, id, input.gap);
  if (!down && tick >= p.shovelAt) {
    const on = input.own ? id : input.left ? beside(state, id, -1) : input.right ? beside(state, id, 1) : -1;
    if (on >= 0 && canFlip(state, id, on)) toss(state, id, on, 'shovel');
  }

  const wind = 1 + RULES.drag.wind * clamp((p.x - middle) / RULES.drag.over, -1, 1);
  const drag = (RULES.drag.roll * p.v + RULES.drag.air * p.v * p.v) * wind * (p.grease ? RULES.grease : 1);
  p.v = Math.max(0, p.v - drag - (p.v > 0.5 ? slopeAt(track, p.x) * RULES.hill.pull * 60 : 0));
  if (down) p.v = 0;
  if (p.siding >= 0 && track.forks[p.siding]!.kind === 'hay') p.v = Math.min(p.v, Math.max(RULES.siding.hay, p.v - 0.35));
  p.x += p.v / 60;

  const bend = bendAt(track, p.x);
  const over = bend ? p.v - bend.limit : -1;
  p.tilt = clamp(p.tilt + (over > 0 ? over * RULES.bend.tip : -RULES.bend.back), 0, 1);
  if (p.tilt >= 1) {
    p.tilt = 0;
    p.v = 0;
    p.crashes++;
    stop(state, p, RULES.bend.down);
    state.events.push({ type: 'derail', player: id });
  }

  // Bocznica: wjazd, środek i powrót na swój tor.
  const fork = track.forks[p.next];
  if (fork && p.x >= fork.x) {
    if (p.turned) {
      p.siding = p.next;
      if (p.turnBy >= 0) blame(state, p, p.turnBy);
      state.events.push({ type: 'siding', player: id, kind: fork.kind, by: p.turnBy });
    }
    p.next++;
    p.turned = track.forks[p.next]?.bad ?? false;
    p.turnBy = -1;
  }
  const on = track.forks[p.siding];
  if (!on) return;
  const before = p.y;
  p.y = Math.min(1, (p.x - on.x) / 7, (on.x + RULES.fork.long - p.x) / 7);
  if (on.kind === 'cow' && before < 1 && p.y >= 1 && p.v > RULES.siding.cow) {
    p.v = RULES.siding.cow / 2;
    stop(state, p, RULES.siding.stun);
    state.events.push({ type: 'cow', player: id });
  }
  if (p.x >= on.x + RULES.fork.long) [p.siding, p.y] = [-1, 0];
}

/** Dolatują łopaty i węgiel. */
function land(state: HandcarState): void {
  const { tick, players } = state;
  for (const f of state.flights) {
    if (f.at !== tick) continue;
    const p = players[f.on]!;
    if (p.out) continue;
    if (f.what === 'shovel') {
      // Zwrotnicy nie przestawia się komuś, kto już na niej jest.
      if (p.next !== f.fork || toFork(state, p) < (f.by === f.on ? 0 : RULES.fork.lock * 0.55)) {
        state.events.push({ type: 'wasted', by: f.by, on: f.on });
        continue;
      }
      p.turned = !p.turned;
      p.turnBy = p.turned ? f.by : -1;
      if (p.turned && f.by !== f.on) players[f.by]!.flips++;
      state.events.push({ type: 'flip', by: f.by, on: f.on, bad: p.turned });
    } else if (isDucking(p, tick)) {
      p.ducks++;
      state.events.push({ type: 'duck', by: f.by, on: f.on });
    } else {
      p.v *= RULES.coal.keep;
      stop(state, p, Math.max(RULES.coal.stun, p.stun - tick));
      blame(state, p, f.by);
      players[f.by]!.hits++;
      state.events.push({ type: 'hit', by: f.by, on: f.on });
    }
  }
  state.flights = state.flights.filter((f) => f.at > tick);
}

/** Pociąg zgarnia ostatnich. */
function grab(state: HandcarState): void {
  const { players, tick } = state;
  const count = countOf(state);
  const order = fromLast(state);
  for (const id of order.slice(0, count)) {
    const p = players[id]!;
    const by = tick - p.hurtAt <= RULES.kill.within && p.hurtBy !== id ? p.hurtBy : -1;
    if (by >= 0) players[by]!.kills++;
    Object.assign(p, { out: true, outAt: tick, rank: ridersOf(state).length, by, caught: p.caught + 1, v: 0, combo: 0, strokeAt: -1, stun: 0, tilt: 0, brake: false, siding: -1, y: 0, shovelAt: tick + 120 });
    state.events.push({ type: 'caught', on: id, by });
  }
  for (const p of players) if (p.out && players[p.aim]?.out) p.aim = -1;
  state.catches++;
  state.catchAt = tick + waitOf(state.catches);
}

function score(state: HandcarState): void {
  const { players } = state;
  players.forEach((p, id) => {
    if (!p.out) p.rank = 1;
    p.gain = players.length - p.rank + players.filter((other) => other.by === id).length * RULES.kill.points;
    p.points += p.gain;
  });
  state.flights = [];
  enter(state, 'rest', RULES.rest);
  state.events.push({ type: 'score' });
}

function setUp(state: HandcarState, round: number): void {
  state.round = round;
  state.order = [...state.plan[round]!];
  state.track = createTrack(state);
  state.catches = 0;
  state.train = { x: -RULES.train.far, y: 0 };
  state.flights = [];
  for (const p of state.players) Object.assign(p, fresh());
  enter(state, 'ready', RULES.ready);
  state.events.push({ type: 'ready', round });
}

export function step(state: HandcarState, inputs: readonly Input[]): void {
  state.tick++;
  state.events = [];
  if (state.phase === 'over') return;
  if (state.tick === 1) {
    for (const p of state.players) p.x = -RULES.sick * p.sick;
    state.events.push({ type: 'ready', round: 0 });
  }
  if (state.phase !== 'ride' && state.tick >= state.phaseEndsAt) {
    if (state.phase === 'ready') {
      // Ile potrwa runda, wiadomo z góry, bo pociąg łapie o stałych porach.
      const all = Array.from({ length: catchesOf(state.players.length) }, (_, i) => waitOf(i)).reduce((a, b) => a + b, 0);
      enter(state, 'ride', all);
      state.catchAt = state.tick + waitOf(0);
      state.events.push({ type: 'go' });
    } else if (state.round < state.rounds - 1) return setUp(state, state.round + 1);
    else {
      state.phase = 'over';
      state.events.push({ type: 'over' });
      return;
    }
  }
  if (state.phase !== 'ride') return;

  const riders = ridersOf(state);
  const middle = riders.reduce((sum, id) => sum + state.players[id]!.x, 0) / Math.max(1, riders.length);
  state.players.forEach((p, id) => {
    const input = inputs[id] ?? IDLE_INPUT;
    if (p.out) stoke(state, id, input);
    else ride(state, id, input, middle);
  });
  land(state);

  const left = state.catchAt - state.tick;
  const last = state.players[fromLast(state)[0]!]!;
  const { far, near, fast } = RULES.train;
  const want = last.x - near - (far - near) * clamp(left / waitOf(state.catches), 0, 1);
  state.train.x += clamp(want - state.train.x, 0, fast / 60);
  if (left === RULES.catch.warn) state.events.push({ type: 'whistle' });
  if (left <= 0) grab(state);
  if (ridersOf(state).length < 2) score(state);
}

export function placesOf(state: HandcarState): number[] {
  const better = (a: Player, b: Player) => a.points - b.points || a.kills - b.kills || a.hits + a.flips - b.hits - b.flips;
  return state.players.map((p) => 1 + state.players.filter((other) => better(other, p) > 0).length);
}
