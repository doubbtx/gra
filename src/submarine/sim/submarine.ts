import { nextRandom } from '../../sim/rng.ts';
import { ITEMS, RULES } from '../data/rules.ts';
import type { Hole, Input, Player, SubmarineState, Target } from './types.ts';

export const IDLE_INPUT: Input = { move: 0, act: false, hold: false, gap: 0 };
const { room: ROOM, spots: SPOTS } = RULES;

const roll = (state: { rng: number }, n: number): number => Math.floor(nextRandom(state) * n);
const whole = (): Hole => ({ state: 0, item: 0, until: 0, by: -1 });

/** Sąsiad z lewej (0) albo z prawej (1). W dwójkę to dwa razy ta sama osoba. */
export function beside(state: SubmarineState, id: number, side: number): number {
  const { order } = state;
  const slot = order.indexOf(id);
  return slot < 0 || order.length < 2 ? -1 : order[(slot + (side ? 1 : order.length - 1)) % order.length]!;
}
/** Sekunda rundy. */
export const secondsIn = (state: SubmarineState): number => (state.phase === 'flood' ? (state.tick - state.phaseAt) / 60 : 0);
/** Ile wody na tick wpuszcza jedna dziura. */
export const flowOf = (state: SubmarineState): number => RULES.leak.flow * (1 + (RULES.leak.deeper * (state.tick - state.phaseAt)) / RULES.flood);
export const openHoles = (p: Player): number => p.holes.filter((h) => h.state === 1).length;
export const isLoose = (h: Hole, tick: number): boolean => h.state === 2 && h.until - tick < RULES.patch.loose;
/** Odstęp, w którym trzeba teraz pociągnąć pompę. */
export const beatOf = (p: Player): number => RULES.pump.beat - RULES.pump.faster * p.combo;
/** Czy rytm jeszcze trwa. Po przerwie pierwszy ruch nie musi w nic trafiać. */
export const inRhythm = (p: Player, side: number, tick: number): boolean => p.side === side && p.strokeAt >= 0 && tick - p.strokeAt <= RULES.pump.lost;
/** Kto ma najsuszej, czyli na kogo spadnie bomba. */
export const driest = (state: SubmarineState): number => state.order.reduce((best, id) => (state.players[id]!.water < state.players[best]!.water ? id : best), state.order[0]!);
/** Ile ticków do najbliższej bomby albo -1. */
export function toCharge(state: SubmarineState): number {
  if (state.phase !== 'flood') return -1;
  const next = RULES.charge.at.find((at) => state.phaseAt + at * 60 >= state.tick);
  return next === undefined ? -1 : state.phaseAt + next * 60 - state.tick;
}
/** Nad czyim przedziałem płynie utopiony i nad którym miejscem. */
export function under(state: SubmarineState, diver: Player): { on: number; spot: number } {
  const slot = Math.min(state.order.length - 1, Math.max(0, Math.floor(diver.x / ROOM)));
  const x = diver.x - slot * ROOM;
  let spot = 0;
  SPOTS.forEach((at, i) => { if (Math.abs(at - x) < Math.abs(SPOTS[spot]! - x)) spot = i; });
  return { on: state.order[slot] ?? -1, spot };
}

/** Do czego gracz ma najbliżej. */
export function targetOf(state: SubmarineState, id: number): Target | null {
  const p = state.players[id]!;
  if (p.out || state.phase !== 'flood') return null;
  let best: Target | null = null;
  let near: number = RULES.reach;
  const offer = (at: number, target: Target) => {
    const far = Math.abs(at - p.x);
    if (far < near) [near, best] = [far, target];
  };
  RULES.pumps.forEach((at, side) => offer(at, { kind: 'pump', side }));
  offer(RULES.valve, { kind: 'valve' });
  p.holes.forEach((h, spot) => {
    if (h.state === 1) offer(SPOTS[spot]!, { kind: 'hole', spot });
    else if (isLoose(h, state.tick)) offer(SPOTS[spot]!, { kind: 'loose', spot });
  });
  state.players.forEach((diver, who) => {
    if (!diver.out || diver.work < 6) return;
    const { on, spot } = under(state, diver);
    if (on === id) offer(SPOTS[spot]!, { kind: 'drill', spot, who });
  });
  return best;
}

/** Ustawia graczy tak, żeby co rundę siedzieli obok kogo innego. */
function planOf(players: number, dice: { rng: number }): number[][] {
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
  while (plan.length < RULES.rounds) {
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

const fresh = (players: number) => ({
  x: ROOM / 2, y: 0, vx: 0, face: 1, water: 0.06, holes: SPOTS.map(whole), pumps: [{ heat: 0, jam: 0 }, { heat: 0, jam: 0 }],
  side: 0, strokeAt: -1, combo: 0, stroke: 0, spot: -1, work: 0, shutUntil: 0, valveAt: 0, stun: 0, out: false, rank: 0, gain: 0, by: -1, wet: Array.from({ length: players }, () => 0),
});

export function createSubmarine(players: number, seed: number): SubmarineState {
  const dice = { rng: seed };
  const plan = planOf(players, dice);
  return {
    tick: 0,
    phase: 'seats',
    phaseAt: 0,
    phaseEndsAt: RULES.seats,
    round: 0,
    rng: dice.rng,
    order: [...plan[0]!],
    plan,
    players: Array.from({ length: players }, (): Player => ({ ...fresh(players), points: 0, kills: 0, sunk: 0, patches: 0, moved: 0, returned: 0, drills: 0, bonks: 0, oil: false, sick: 0 })),
    events: [],
  };
}

const enter = (state: SubmarineState, phase: SubmarineState['phase'], ticks: number): void => {
  state.phase = phase;
  state.phaseAt = state.tick;
  state.phaseEndsAt = state.tick + ticks;
};

/** Robi dziurę w cudzym kadłubie. Bez wskazanego miejsca w losowym, a gdy wszystkie zajęte, wybija łatę. */
function crack(state: SubmarineState, on: number, why: 'crack' | 'bomb' | 'drill', by = -1, spot = -1): void {
  const { holes } = state.players[on]!;
  let at = spot;
  if (at < 0) {
    const free = holes.flatMap((h, i) => (h.state === 0 ? [i] : []));
    const list = free.length ? free : holes.flatMap((h, i) => (h.state === 2 ? [i] : []));
    if (!list.length) return;
    at = list[roll(state, list.length)]!;
  }
  holes[at] = { state: 1, item: 0, until: 0, by };
  state.events.push({ type: 'leak', on, spot: at, why });
}

/** Jeden ruch pompą. `claim` to odstęp z ekranu gracza, więc słabsze łącze nie psuje rytmu. */
function pump(state: SubmarineState, id: number, side: number, claim: number): void {
  const p = state.players[id]!;
  const unit = p.pumps[side]!;
  const on = beside(state, id, side);
  if (unit.jam > state.tick || on < 0 || p.shutUntil > state.tick) return;
  const { pump: rule, heat } = RULES;
  const running = inRhythm(p, side, state.tick);
  const real = state.tick - p.strokeAt;
  const gap = Math.max(real - rule.late, Math.min(real + rule.late, claim));
  const off = Math.abs(gap - beatOf(p));
  const how = !running ? 1 : off <= rule.good ? 2 : off <= rule.near ? 1 : 0;
  p.combo = !running || how === 0 ? 0 : how === 2 ? Math.min(rule.combo, p.combo + 1) : Math.max(0, p.combo - 1);
  p.strokeAt = running ? p.strokeAt + gap : state.tick;
  p.side = side;
  p.stroke = how;
  unit.heat += (how === 0 ? heat.bad : heat.good) * (p.oil ? RULES.oil.heat : 1);
  const rival = state.players[on]!;
  const power = rule.water * (how === 0 ? rule.weak : 1 + rule.more * p.combo) * (p.oil ? RULES.oil.more : 1);
  const dry = p.water < 0.01;
  state.events.push({ type: 'stroke', player: id, on, side, how, combo: p.combo, dry });
  if (rival.shutUntil > state.tick && !dry) {
    // Zakręcona rura oddaje wszystko temu, kto pompował.
    p.water += power * RULES.shut.back;
    p.wet[on]! += power * RULES.shut.back;
    p.stun = state.tick + RULES.shut.stun;
    p.combo = 0;
    p.strokeAt = -1;
    unit.heat += RULES.shut.heat;
    rival.returned++;
    state.events.push({ type: 'return', player: on, on: id, side });
  } else if (!dry) {
    const water = Math.min(p.water, power);
    p.water -= water;
    rival.water += water;
    rival.wet[id]! += water;
    p.moved += water;
  }
  if (unit.heat < 1) return;
  unit.heat = 1;
  unit.jam = state.tick + RULES.heat.jam;
  p.combo = 0;
  p.strokeAt = -1;
  state.events.push({ type: 'jam', player: id, side });
}

function work(state: SubmarineState, id: number, input: Input): void {
  const p = state.players[id]!;
  const target = targetOf(state, id);
  const busy = target && (target.kind === 'hole' || target.kind === 'loose') ? target.spot : -1;
  if (busy < 0 || !input.hold || p.spot !== busy) p.work = 0;
  p.spot = busy;
  if (!target) return;
  if (busy >= 0) {
    if (!input.hold) return;
    const hole = p.holes[busy]!;
    p.work++;
    if (target.kind === 'loose') {
      if (p.work < RULES.patch.press) return;
      hole.until = state.tick + RULES.patch.more + RULES.patch.loose;
      state.events.push({ type: 'tight', player: id, spot: busy });
    } else {
      if (p.work < RULES.patch.ticks) return;
      const item = roll(state, ITEMS.length);
      p.holes[busy] = { state: 2, item, until: state.tick + ITEMS[item]!.holds * 60, by: -1 };
      p.patches++;
      state.events.push({ type: 'patch', player: id, spot: busy, item });
    }
    p.work = 0;
    return;
  }
  if (!input.act) return;
  if (target.kind === 'pump') pump(state, id, target.side, input.gap);
  if (target.kind === 'valve' && state.tick >= p.valveAt) {
    p.shutUntil = state.tick + RULES.shut.ticks;
    p.valveAt = state.tick + RULES.shut.again;
    state.events.push({ type: 'shut', player: id });
  }
  if (target.kind === 'drill') {
    const diver = state.players[target.who]!;
    Object.assign(diver, { work: 0, stun: state.tick + RULES.diver.stun });
    p.bonks++;
    state.events.push({ type: 'bonk', player: id, on: target.who });
  }
}

function sail(state: SubmarineState, id: number, input: Input): void {
  const p = state.players[id]!;
  const dazed = p.stun > state.tick;
  const around = state.order.length * ROOM;
  const want = dazed ? 0 : Math.sign(input.move);
  // Kto wierci, ten stoi, bo wiertło trzyma się blachy.
  const drilling = !dazed && input.hold && !want && state.tick >= p.valveAt;
  p.vx += (want * RULES.diver.swim - p.vx) * 0.14;
  if (want) p.face = want;
  p.x += p.vx;
  if (p.x < 0) p.x += around;
  if (p.x >= around) p.x -= around;
  const { on, spot } = under(state, p);
  if (!drilling || on < 0 || state.players[on]!.holes[spot]!.state === 1) {
    p.work = 0;
    return;
  }
  p.work++;
  p.spot = spot;
  if (p.work < RULES.diver.ticks) return;
  p.work = 0;
  p.valveAt = state.tick + RULES.diver.again;
  p.drills++;
  state.events.push({ type: 'drill', player: id, on, spot });
  crack(state, on, 'drill', id, spot);
}

function walk(state: SubmarineState, id: number, input: Input): void {
  const p = state.players[id]!;
  const want = p.stun > state.tick ? 0 : Math.sign(input.move);
  const speed = RULES.run * (1 - RULES.wade * Math.min(1, p.water));
  p.vx += (want * speed - p.vx) * (p.oil ? RULES.oil.grip : RULES.grip);
  if (want) p.face = want;
  p.x = Math.min(ROOM - RULES.wall, Math.max(RULES.wall, p.x + p.vx));
}

/** Kto ma wodę po sufit, ten wylatuje, a jego przedział odpada. */
function drown(state: SubmarineState): void {
  const gone = state.order.filter((id) => state.players[id]!.water >= 1);
  if (!gone.length) return;
  for (const id of gone) {
    const p = state.players[id]!;
    const by = p.wet.reduce((best, water, other) => (other !== id && water > (p.wet[best] ?? 0) ? other : best), -1);
    p.by = by >= 0 && p.wet[by]! >= RULES.kill.least ? by : -1;
    if (p.by >= 0) state.players[p.by]!.kills++;
    const slot = state.order.indexOf(id);
    Object.assign(p, { water: 1, out: true, rank: state.players.length, sunk: p.sunk + 1, work: 0, spot: -1, vx: 0, combo: 0, strokeAt: -1, stun: state.tick + 70, valveAt: state.tick + 120, shutUntil: 0 });
    state.events.push({ type: 'drown', on: id, by: p.by, slot });
    state.order.splice(slot, 1);
    p.x = slot * ROOM;
    // Okręt się skraca, więc kto pływał dalej, przesuwa się razem z nim.
    for (const other of state.players) if (other !== p && other.out && other.x > slot * ROOM) other.x = Math.max(slot * ROOM, other.x - ROOM);
  }
  for (const id of gone) state.players[id]!.rank = state.order.length + 1;
  const around = Math.max(1, state.order.length * ROOM);
  for (const p of state.players) if (p.out && p.x >= around) p.x -= around;
}

function score(state: SubmarineState): void {
  const { players, order } = state;
  // Kto dotrwał, ten jest tym wyżej, im ma suszej.
  for (const id of order) players[id]!.rank = 1 + order.filter((other) => players[other]!.water < players[id]!.water).length;
  players.forEach((p, id) => {
    const kills = players.filter((other) => other.by === id).length;
    p.gain = players.length - p.rank + kills * RULES.kill.points;
    p.points += p.gain;
  });
  enter(state, 'sunk', RULES.sunk);
  state.events.push({ type: 'score' });
}

function setUp(state: SubmarineState, round: number): void {
  state.round = round;
  state.order = [...state.plan[round]!];
  for (const p of state.players) Object.assign(p, fresh(state.players.length));
  enter(state, 'seats', RULES.seats);
  state.events.push({ type: 'seats', round });
}

export function step(state: SubmarineState, inputs: readonly Input[]): void {
  state.tick++;
  state.events = [];
  if (state.phase === 'over') return;
  if (state.tick === 1) state.events.push({ type: 'seats', round: 0 });
  if (state.tick >= state.phaseEndsAt) {
    if (state.phase === 'seats') {
      enter(state, 'flood', RULES.flood);
      for (const p of state.players) p.water += RULES.sick * p.sick;
      state.events.push({ type: 'go' });
    } else if (state.phase === 'flood') return score(state);
    else if (state.round < RULES.rounds - 1) return setUp(state, state.round + 1);
    else {
      state.phase = 'over';
      state.events.push({ type: 'over' });
      return;
    }
  }
  if (state.phase !== 'flood') return;

  const since = state.tick - state.phaseAt;
  if (RULES.cracks.some((at) => at * 60 === since)) for (const id of state.order) crack(state, id, 'crack');
  const fuse = toCharge(state);
  if (fuse === RULES.charge.warn) state.events.push({ type: 'warn' });
  if (fuse === 0) {
    const on = driest(state);
    state.events.push({ type: 'boom', on });
    for (let i = 0; i < RULES.charge.holes; i++) crack(state, on, 'bomb');
    state.players[on]!.stun = Math.max(state.players[on]!.stun, state.tick + RULES.charge.stun);
  }

  const flow = flowOf(state);
  state.players.forEach((p, id) => {
    const input = inputs[id] ?? IDLE_INPUT;
    if (p.out) return sail(state, id, input);
    walk(state, id, input);
    if (p.stun <= state.tick) work(state, id, input);
    else p.work = 0;
    p.pumps.forEach((unit, side) => {
      if (state.tick - (p.side === side ? p.strokeAt : -999) > RULES.heat.rest) unit.heat = Math.max(0, unit.heat - RULES.heat.cool * (unit.jam > state.tick ? 1.7 : 1));
    });
    p.holes.forEach((h, spot) => {
      if (h.state === 2 && state.tick >= h.until) {
        h.state = 1;
        state.events.push({ type: 'leak', on: id, spot, why: 'pop' });
      }
      if (h.state !== 1) return;
      p.water += flow;
      if (h.by >= 0) p.wet[h.by]! += flow;
    });
    for (let i = 0; i < p.wet.length; i++) p.wet[i]! *= RULES.kill.fade;
  });
  drown(state);
  if (state.order.length < 2) score(state);
}

export function placesOf(state: SubmarineState): number[] {
  const better = (a: Player, b: Player) => a.points - b.points || a.kills - b.kills || b.sunk - a.sunk;
  return state.players.map((p) => 1 + state.players.filter((other) => better(other, p) > 0).length);
}
