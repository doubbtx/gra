import { nextRandom, randomDirection } from '../../sim/rng.ts';
import { MARKS, RULES, sizeOf, type MarkKind } from '../data/rules.ts';
import type { FogState, Input, Mark, Phase, Player, Point } from './types.ts';

export const IDLE_INPUT: Input = { moveX: 0, moveY: 0, dirX: 0, dirY: 0, reach: 0, act: false, trick: false, soft: false };

export const far = (a: Point, b: Point): number => {
  const [x, y] = [a.x - b.x, a.y - b.y];
  return Math.sqrt(x * x + y * y);
};
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

/** Ile ticków leci pocisk na tyle kratek i po ilu dochodzi huk. */
export const flightOf = (cells: number): number => Math.round(RULES.shell.fly + cells * RULES.shell.cell);
export const soundOf = (cells: number): number => Math.round(cells * 60);
/** Najdalszy cel, jaki ma sens na tej mapie. */
export const mostOf = (state: { w: number; h: number }): number => Math.sqrt(state.w * state.w + state.h * state.h);
/** Miejsce, w które wycelowane jest działo. Nie wychodzi poza mapę. */
export const aimOf = (state: { w: number; h: number }, p: Player): { x: number; y: number } => ({ x: clamp(p.x + p.dx * p.reach, 0, state.w), y: clamp(p.y + p.dy * p.reach, 0, state.h) });
export const isUp = (p: Player): boolean => !p.backAt;

export const nearestSpot = (spots: readonly Point[], at: Point, skip = -1): number => {
  let [best, near] = [-1, Infinity];
  spots.forEach((spot, i) => {
    const d = far(spot, at);
    if (i !== skip && d < near) [best, near] = [i, d];
  });
  return best;
};
/** Sąsiednie stanowiska: na te da się pchnąć działo. */
export const nextTo = (spots: readonly Point[], spot: number): number[] => spots.flatMap((other, i) => (i !== spot && far(other, spots[spot]!) <= RULES.push.far ? [i] : []));
/** Stanowisko, które najlepiej pasuje do wybranej strony mapy. -1, gdy w tę stronę nic nie ma. */
export function towards(spots: readonly Point[], at: Point, near: readonly number[], x: number, y: number): number {
  const size = Math.sqrt(x * x + y * y);
  if (size < 0.3) return -1;
  let [best, top] = [-1, 0.5];
  for (const i of near) {
    const spot = spots[i]!;
    const d = far(spot, at);
    if (d < 0.01) continue;
    const match = ((spot.x - at.x) * x + (spot.y - at.y) * y) / (d * size);
    if (match > top) [best, top] = [i, match];
  }
  return best;
}

/** Losuje `count` punktów równo rozrzuconych: z kilkudziesięciu prób bierze tę najdalej od reszty. */
function scatter(holder: { rng: number }, w: number, h: number, count: number, edge: number, others: readonly Point[] = []): { x: number; y: number }[] {
  const list: { x: number; y: number }[] = [];
  while (list.length < count) {
    let best = { x: w / 2, y: h / 2 };
    let top = -1;
    for (let i = 0; i < 40; i++) {
      const at = { x: edge + nextRandom(holder) * (w - 2 * edge), y: edge + nextRandom(holder) * (h - 2 * edge) };
      const d = Math.min(9, ...list.map((p) => far(p, at)), ...others.map((p) => far(p, at)));
      if (d > top) [best, top] = [at, d];
    }
    list.push(best);
  }
  return list;
}

export function createFog(players: number, seed: number): FogState {
  const holder = { rng: seed | 0 };
  const { w, h, spots: count } = sizeOf(players);
  const spots = scatter(holder, w, h, count, 0.42);
  const marks: Mark[] = scatter(holder, w, h, MARKS.length, 0.15, spots).map((at, i) => ({ ...at, kind: MARKS[i]! as MarkKind }));
  // Pierwsze stanowiska z `scatter` są najdalej od siebie, więc wystarczy je potasować między graczy.
  const order = Array.from({ length: players }, (_, i) => i);
  for (let i = players - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(holder) * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const state: FogState = {
    tick: 0, phase: 'ready', phaseAt: 0, phaseEndsAt: RULES.ready, rng: 0, w, h, fightAt: RULES.ready, spots, marks,
    players: order.map((spot) => {
      const at = spots[spot]!;
      const middle = far(at, { x: w / 2, y: h / 2 }) || 1;
      return {
        x: at.x, y: at.y, from: spot, to: -1, dx: middle > 0.05 ? (w / 2 - at.x) / middle : 0, dy: middle > 0.05 ? (h / 2 - at.y) / middle : -1, reach: 2, load: 0, crackers: RULES.cracker.start, crackAt: RULES.ready + RULES.cracker.every,
        sneezeAt: RULES.ready + RULES.sneeze.after, rolled: 0, felt: false, sick: 0, backAt: 0, points: 0, kills: 0, downs: 0, shots: 0, fooled: 0, sneezes: 0,
      };
    }),
    flights: [], flashes: [], serial: 0, shots: [], steps: [], lures: [], events: [{ type: 'ready' }],
  };
  state.players.forEach((p) => {
    const size = Math.sqrt(p.dx * p.dx + p.dy * p.dy);
    Object.assign(p, size > 0.5 ? { dx: p.dx / size, dy: p.dy / size } : { dx: 0, dy: -1 });
  });
  state.steps = state.players.map((p, id) => ({ id, at: 0, x: p.x, y: p.y, up: true }));
  state.rng = holder.rng;
  return state;
}

export function step(state: FogState, inputs: readonly Input[]): void {
  state.tick++;
  state.events = [];
  if (state.phase === 'over') return;
  if (state.tick >= state.phaseEndsAt) advance(state);
  if (state.phase === 'files') {
    if (state.tick === state.phaseAt + RULES.replay) state.events.push({ type: 'verdict' });
    return;
  }
  state.players.forEach((p, id) => act(state, p, id, inputs[id] ?? IDLE_INPUT));
  for (const flight of state.flights) if (state.tick >= flight.land) land(state, flight);
  state.flights = state.flights.filter((flight) => state.tick < flight.land);
  if (state.flashes.length && state.tick - state.flashes[0]!.at > RULES.flash.keep) state.flashes = state.flashes.slice(1);
}

function advance(state: FogState): void {
  const next: Record<Exclude<Phase, 'over'>, readonly [Phase, number, 'go' | 'calm' | 'files' | 'over']> = {
    ready: ['fight', RULES.fight, 'go'],
    fight: ['calm', RULES.calm, 'calm'],
    calm: ['files', RULES.replay + RULES.verdict, 'files'],
    files: ['over', 0, 'over'],
  };
  const [phase, long, type] = next[state.phase as Exclude<Phase, 'over'>];
  Object.assign(state, { phase, phaseAt: state.tick, phaseEndsAt: state.tick + long });
  state.events.push({ type });
}

function act(state: FogState, p: Player, id: number, input: Input): void {
  const { tick } = state;
  const fight = state.phase === 'fight';
  if (p.backAt) {
    if (tick < p.backAt || !fight) return;
    comeBack(state, p, id);
  }
  aim(state, p, input);
  if (!fight) return;
  drive(state, p, id, input);
  const stands = p.to < 0;
  if (p.load) p.load--;
  if (p.crackers < RULES.cracker.most && tick >= p.crackAt) {
    p.crackers++;
    p.crackAt = tick + RULES.cracker.every;
  }
  if (input.trick && p.crackers) lure(state, p, id);
  if (input.act && stands && !p.load) fire(state, p, id);
  else if (tick >= p.sneezeAt) {
    p.sneezes++;
    p.sneezeAt = tick + RULES.sneeze.again;
    state.events.push({ type: 'sneeze', by: id });
    flash(state, id, 'sneeze', p);
  }
}

/** Korby: lufa i odległość gonią to, co wskazuje gracz, ale nie od razu. */
function aim(state: FogState, p: Player, input: Input): void {
  const { sin, reach, least } = RULES.crank;
  const size = Math.sqrt(input.dirX * input.dirX + input.dirY * input.dirY);
  if (size > 0.5) {
    const [x, y] = [input.dirX / size, input.dirY / size];
    const cross = p.dx * y - p.dy * x;
    if (p.dx * x + p.dy * y > 0 && Math.abs(cross) <= sin) Object.assign(p, { dx: x, dy: y });
    else {
      const turn = cross >= 0 ? sin : -sin;
      const keep = Math.sqrt(1 - sin * sin);
      Object.assign(p, { dx: p.dx * keep - p.dy * turn, dy: p.dx * turn + p.dy * keep });
      const now = Math.sqrt(p.dx * p.dx + p.dy * p.dy);
      Object.assign(p, { dx: p.dx / now, dy: p.dy / now });
    }
  }
  if (input.reach) p.reach += clamp(clamp(input.reach, least, mostOf(state)) - p.reach, -reach, reach);
}

/** Pchanie na sąsiednie stanowisko. W połowie drogi można zawrócić. */
function drive(state: FogState, p: Player, id: number, input: Input): void {
  const { spots, events } = state;
  const { push, squeak } = RULES;
  if (p.to < 0) {
    if (p.load) return;
    const to = towards(spots, p, nextTo(spots, p.from), input.moveX, input.moveY);
    if (to < 0) return;
    p.to = to;
    mark(state, p, id);
    events.push({ type: 'push', by: id });
  } else if (towards(spots, p, [p.from, p.to], input.moveX, input.moveY) === p.from) {
    [p.from, p.to] = [p.to, p.from];
    mark(state, p, id);
  }
  const goal = spots[p.to]!;
  const left = far(goal, p);
  const speed = (input.soft ? (p.felt ? push.felt : push.soft) : push.fast) * (p.sick ? push.sick : 1);
  if (left <= speed) {
    Object.assign(p, { x: goal.x, y: goal.y, from: p.to, to: -1 });
    mark(state, p, id);
    return void events.push({ type: 'stop', by: id });
  }
  p.x += ((goal.x - p.x) / left) * speed;
  p.y += ((goal.y - p.y) / left) * speed;
  if (input.soft) return;
  p.rolled += speed;
  if (p.rolled < squeak.every) return;
  p.rolled = 0;
  events.push({ type: 'squeak', by: id, x: p.x, y: p.y });
}

const mark = (state: FogState, p: Player, id: number, up = true): void => void (state.steps = [...state.steps, { id, at: state.tick, x: p.x, y: p.y, up }]);

function flash(state: FogState, by: number, kind: 'shot' | 'cracker' | 'sneeze', { x, y }: Point): void {
  const way = randomDirection(state);
  const off = kind === 'sneeze' ? 0 : nextRandom(state) * RULES.flash.blur;
  const id = ++state.serial;
  state.flashes = [...state.flashes, { id, by, kind, x, y, glowX: x + way.x * off, glowY: y + way.y * off, at: state.tick }];
  state.events.push({ type: 'flash', id, by, kind });
}

function fire(state: FogState, p: Player, id: number): void {
  const { tick } = state;
  const to = aimOf(state, p);
  p.shots++;
  p.load = RULES.shell.load;
  p.sneezeAt = tick + RULES.sneeze.after;
  state.events.push({ type: 'shot', by: id });
  flash(state, id, 'shot', p);
  // Kto strzela w miejsce świeżej petardy, ten dał się nabrać. Każdy najwyżej raz na jedną.
  const { trick, near, worth } = RULES.cracker;
  const bait = state.lures.findIndex((lure) => lure.by !== id && tick - lure.at < trick && lure.fooled.length < worth && !lure.fooled.includes(id) && far(lure, to) <= near);
  if (bait >= 0) {
    const one = state.lures[bait]!;
    state.lures = state.lures.map((lure, i) => (i === bait ? { ...lure, fooled: [...lure.fooled, id] } : lure));
    const owner = state.players[one.by]!;
    owner.fooled++;
    owner.points += RULES.points.fooled;
  }
  state.flights.push({ id: ++state.serial, by: id, what: 'shell', x: p.x, y: p.y, toX: to.x, toY: to.y, at: tick, land: tick + flightOf(far(p, to)), lure: bait >= 0 ? state.lures[bait]!.by : -1 });
}

/** Petarda leci na stanowisko najbliżej celownika, ale nie dalej niż `reach`. */
function lure(state: FogState, p: Player, id: number): void {
  const { reach, fly, every, most } = RULES.cracker;
  const long = Math.min(p.reach, reach);
  const spot = state.spots[nearestSpot(state.spots, { x: p.x + p.dx * long, y: p.y + p.dy * long }, p.to < 0 ? p.from : -1)]!;
  if (p.crackers === most) p.crackAt = state.tick + every;
  p.crackers--;
  state.events.push({ type: 'throw', by: id });
  state.flights.push({ id: ++state.serial, by: id, what: 'cracker', x: p.x, y: p.y, toX: spot.x, toY: spot.y, at: state.tick, land: state.tick + fly, lure: -1 });
}

function land(state: FogState, flight: FogState['flights'][number]): void {
  const { by, x, y, toX, toY, at } = flight;
  const spot = { x: toX, y: toY };
  if (flight.what === 'cracker') {
    state.lures = [...state.lures, { by, ...spot, at: state.tick, fooled: [] }];
    return flash(state, by, 'cracker', spot);
  }
  state.events.push({ type: 'land', by, x: toX, y: toY });
  let [on, near]: [number, number] = [-1, RULES.blast.kill];
  state.players.forEach((p, id) => {
    const d = far(p, spot);
    if (isUp(p) && d <= near) [on, near] = [id, d];
  });
  const hit = on < 0 ? null : state.players[on]!;
  state.shots = [...state.shots, { by, x, y, toX, toY, at, land: state.tick, on, onX: hit?.x ?? 0, onY: hit?.y ?? 0, lure: flight.lure }];
  if (!hit) return;
  mark(state, hit, on, false);
  hit.downs++;
  hit.points += RULES.points.lost;
  hit.backAt = state.tick + RULES.back;
  if (by !== on) {
    state.players[by]!.kills++;
    state.players[by]!.points += RULES.points.kill;
  }
  state.events.push({ type: 'silent', on, by });
}

/** Nowe działo stoi na wolnym stanowisku, możliwie daleko od innych. */
function comeBack(state: FogState, p: Player, id: number): void {
  const others = state.players.filter((other) => other !== p && isUp(other));
  const list = state.spots.map((spot, i) => ({ i, d: Math.min(3, ...others.map((other) => far(other, spot))) + nextRandom(state) * 1.2 - (i === p.from ? 2 : 0) }));
  const { i } = list.reduce((a, b) => (b.d > a.d ? b : a));
  Object.assign(p, { x: state.spots[i]!.x, y: state.spots[i]!.y, from: i, to: -1, load: 0, backAt: 0, sneezeAt: state.tick + RULES.sneeze.after, rolled: 0 });
  mark(state, p, id);
  state.events.push({ type: 'back', player: id });
}

export const placesOf = (state: FogState): number[] => {
  const score = state.players.map((p) => p.points * 100 - p.downs);
  return score.map((own) => 1 + score.filter((other) => other > own).length);
};

// Akta: to samo, co się działo, ale z drugiej strony i z nazwiskami.

/** Który tick walki pokazuje teraz powtórka. Po jej końcu stoi na ostatnim. */
export const replayAt = (state: FogState, alpha = 0): number => {
  const from = Math.max(state.fightAt, (state.shots[0]?.at ?? state.fightAt) - 90);
  const to = state.fightAt + RULES.fight + RULES.calm;
  return from + (to - from) * clamp((state.tick + alpha - state.phaseAt) / RULES.replay, 0, 1);
};
/** Gdzie stało działo gracza w danym ticku. Null, gdy akurat go nie było. */
export function whereAt(state: FogState, id: number, tick: number): { x: number; y: number } | null {
  let [last, next]: (FogState['steps'][number] | null)[] = [null, null];
  for (const one of state.steps) {
    if (one.id !== id) continue;
    if (one.at <= tick) last = one;
    else {
      next = one;
      break;
    }
  }
  if (!last?.up) return null;
  if (!next) return { x: last.x, y: last.y };
  const k = (tick - last.at) / (next.at - last.at);
  return { x: last.x + (next.x - last.x) * k, y: last.y + (next.y - last.y) * k };
}
/** Punkty zebrane do danego ticku. Na końcu powtórki to samo co w `players`. */
export function pointsAt(state: FogState, tick: number): number[] {
  const points = state.players.map(() => 0);
  for (const shot of state.shots) {
    if (shot.lure >= 0 && shot.at <= tick) points[shot.lure]! += RULES.points.fooled;
    if (shot.on < 0 || shot.land > tick) continue;
    points[shot.on]! += RULES.points.lost;
    if (shot.by !== shot.on) points[shot.by]! += RULES.points.kill;
  }
  return points;
}
