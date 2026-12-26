import { nextRandom } from '../../sim/rng.ts';
import { RULES, recruitsFor } from '../data/rules.ts';
import type { Input, ParadeState, Plan, Pose, Show } from './types.ts';

export const IDLE_INPUT: Input = { pose: 0, aim: -1, point: false };
export const NOWHERE = -1;

export function createParade(players: number, seed: number): ParadeState {
  const count = recruitsFor(players);
  const state: ParadeState = {
    version: 1,
    tick: 0,
    phase: 'countdown',
    phaseEndsAt: RULES.countdownTicks,
    order: { number: 0, pose: 0, trick: false, at: 0, right: 0 },
    recruits: Array.from({ length: count }, () => ({ pose: 0, before: 0, since: 0, hiccupUntil: 0, shownUntil: 0 })),
    players: Array.from({ length: players }, () => ({ points: 0, catches: 0, caught: 0, wrong: 0, readyAt: 0 })),
    events: [],
    hidden: { rng: seed | 0, seats: [], returnsAt: new Array<number>(players).fill(0), joinedAt: new Array<number>(players).fill(0), plans: [], nextOrderAt: 0, nextHiccupAt: 0 },
  };
  const { hidden } = state;
  const shuffled = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = below(state, i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  hidden.seats = shuffled.slice(0, players);
  const clumsy = new Set(shuffled.slice(players, players + Math.round(players * RULES.clumsyPerPlayer)));
  for (let i = 0; i < count; i++) hidden.plans.push({ pose: 0, at: -1, fixAt: -1, slow: below(state, 7), clumsy: clumsy.has(i) });
  return state;
}

const below = (state: ParadeState, limit: number): number => Math.floor(nextRandom(state.hidden) * limit);
const between = (state: ParadeState, from: number, to: number): number => from + below(state, to - from + 1);

/** Miejsca według punktów. Przy równych punktach lepszy jest ten, kto rzadziej dał się złapać, a pełny remis daje to samo miejsce. */
export function results({ players }: Pick<Show, 'players'>): { places: number[] } {
  return { places: players.map((p) => 1 + players.filter((o) => o.points > p.points || (o.points === p.points && o.caught < p.caught)).length) };
}

/** Zmienia postawę. Gracz i prawdziwy rekrut ruszają się tą samą drogą, więc wyglądają tak samo. */
function pose(state: ParadeState, recruit: number, next: Pose): void {
  const r = state.recruits[recruit]!;
  if (r.pose === next) return;
  r.before = r.pose;
  r.pose = next;
  r.since = state.tick;
}

/** Przesuwa grę o jeden tick. `inputs[gracz]` to jego rozkaz. */
export function step(state: ParadeState, inputs: readonly (Input | undefined)[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  const { hidden } = state;
  state.tick++;
  if (state.phase === 'countdown') {
    if (state.tick < state.phaseEndsAt) return;
    state.phase = 'march';
    state.phaseEndsAt = state.tick + RULES.marchTicks;
    hidden.nextOrderAt = state.tick + 30;
    hidden.nextHiccupAt = state.tick + RULES.ownHiccupEvery;
    state.events.push({ type: 'go' });
    return;
  }

  hidden.seats.forEach((seat, player) => {
    if (seat === NOWHERE && state.tick >= hidden.returnsAt[player]!) hideAgain(state, player);
  });
  if (state.tick >= hidden.nextOrderAt) giveOrder(state);
  if (state.tick >= hidden.nextHiccupAt) {
    hidden.nextHiccupAt = state.tick + between(state, RULES.ownHiccupEvery / 2, RULES.ownHiccupEvery * 1.5);
    hiccup(state, freeRecruit(state));
  }

  // Świeżo ukryty gracz nie odpowiada za komendę, której nie widział ze swojego nowego miejsca.
  const taken = new Set(hidden.seats.filter((_, player) => hidden.joinedAt[player] !== state.order.number));
  hidden.plans.forEach((plan, i) => {
    if (taken.has(i)) return;
    if (plan.at === state.tick) pose(state, i, plan.pose);
    if (plan.fixAt === state.tick) pose(state, i, state.order.right);
  });
  hidden.seats.forEach((seat, player) => {
    const want = inputs[player]?.pose;
    if (seat === NOWHERE || (want !== 1 && want !== 2 && want !== 3 && want !== 4)) return;
    pose(state, seat, want);
    hidden.joinedAt[player] = NOWHERE;
  });
  accuse(state, inputs);

  if (state.tick < state.phaseEndsAt) return;
  // Na koniec każdy gdzieś stoi, żeby było z czego wyskoczyć.
  hidden.seats.forEach((seat, player) => seat === NOWHERE && hideAgain(state, player));
  state.phase = 'over';
  state.events.push({ type: 'over' });
}

function giveOrder(state: ParadeState): void {
  const { hidden, order } = state;
  const gone = 1 - (state.phaseEndsAt - state.tick) / RULES.marchTicks;
  const trick = !order.trick && order.number > 0 && gone * RULES.marchTicks >= RULES.tricksFrom && nextRandom(hidden) < RULES.trickChance;
  // Zawsze coś innego niż to, w czym kolumna już stoi. Inaczej nie byłoby czego wykonać.
  const choices = ([1, 2, 3, 4] as const).filter((p) => p !== order.right);
  const next = choices[below(state, choices.length)]!;
  state.order = { number: order.number + 1, pose: next, trick, at: state.tick, right: trick ? order.right : next };
  hidden.nextOrderAt = state.tick + Math.round(RULES.gapFirst + (RULES.gapLast - RULES.gapFirst) * gone);
  // Ostatnia komenda ma się jeszcze zmieścić w czasie gry.
  if (hidden.nextOrderAt > state.phaseEndsAt - RULES.gapLast / 2) hidden.nextOrderAt = state.phaseEndsAt + 1;
  for (const [i, plan] of hidden.plans.entries()) planMove(state, plan, i);
  state.events.push({ type: 'order' });
}

/** Prawdziwy rekrut: zwykle robi, co trzeba, czasem myli kierunek, zaśpi albo nabiera się na zmyłkę. */
function planMove(state: ParadeState, plan: Plan, recruit: number): void {
  const { order } = state;
  const react = between(state, RULES.reactFrom, RULES.reactTo) + plan.slow;
  const slips = nextRandom(state.hidden) < (plan.clumsy ? RULES.clumsySlip : RULES.slip);
  const kind = nextRandom(state.hidden);
  const fix = between(state, RULES.fixFrom, RULES.fixTo);
  plan.at = state.tick + react;
  plan.fixAt = -1;
  if (order.trick) {
    plan.pose = slips ? order.pose : order.right;
    if (slips) plan.fixAt = plan.at + fix;
    // Kto jeszcze poprawia poprzedni błąd, ten i tak wraca do szeregu.
    else if (state.recruits[recruit]!.pose === order.right) plan.at = -1;
    return;
  }
  plan.pose = order.pose;
  if (!slips) return;
  if (kind < 0.55) {
    const others = ([1, 2, 3, 4] as const).filter((p) => p !== order.pose && p !== state.recruits[recruit]!.pose);
    plan.pose = others[Math.floor((kind / 0.55) * others.length)]!;
    plan.fixAt = plan.at + fix;
  } else plan.at += fix;
}

function freeRecruit(state: ParadeState): number {
  const free = state.recruits.map((_, i) => i).filter((i) => !state.hidden.seats.includes(i) && state.recruits[i]!.shownUntil <= state.tick);
  return free[below(state, free.length)]!;
}

function hiccup(state: ParadeState, recruit: number): void {
  state.recruits[recruit]!.hiccupUntil = state.tick + RULES.hiccupTicks;
  state.events.push({ type: 'hiccup', recruit });
}

function hideAgain(state: ParadeState, player: number): void {
  state.hidden.seats[player] = freeRecruit(state);
  state.hidden.joinedAt[player] = state.order.number;
}

function accuse(state: ParadeState, inputs: readonly (Input | undefined)[]): void {
  const { players, hidden } = state;
  const aimed = players.flatMap((p, player) => {
    const input = inputs[player];
    const recruit = input?.point ? input.aim : NOWHERE;
    const seat = hidden.seats[player]!;
    const target = Number.isInteger(recruit) ? state.recruits[recruit] : undefined;
    return target && target.shownUntil <= state.tick && seat !== NOWHERE && seat !== recruit && state.tick >= p.readyAt ? [{ player, recruit }] : [];
  });
  // Najpierw patrzymy, kto kogo trafił, a dopiero potem zmieniamy stan. Dwóch graczy może wskazać siebie nawzajem w tym samym ticku.
  const seats = [...hidden.seats];
  for (const { player, recruit } of aimed) {
    const me = players[player]!;
    const victim = seats.indexOf(recruit);
    if (victim === -1) {
      if (me.excused) {
        me.excused = false;
        me.readyAt = state.tick + RULES.againAfterCatch;
        state.events.push({ type: 'wrong', player, recruit, excused: true });
        continue;
      }
      me.points += RULES.wrongPoints;
      me.wrong++;
      me.readyAt = state.tick + RULES.againAfterWrong;
      state.events.push({ type: 'wrong', player, recruit });
      // Kto w tym samym ticku sam wpadł, ten nie ma już czego zdradzać.
      if (hidden.seats[player] !== NOWHERE) hiccup(state, seats[player]!);
      continue;
    }
    me.points += RULES.catchPoints;
    me.catches++;
    me.readyAt = state.tick + RULES.againAfterCatch;
    const known = state.events.find((e) => e.type === 'caught' && e.victim === victim);
    if (known?.type === 'caught') {
      known.by.push(player);
      continue;
    }
    players[victim]!.points += RULES.caughtPoints;
    players[victim]!.caught++;
    hidden.seats[victim] = NOWHERE;
    hidden.returnsAt[victim] = state.tick + RULES.unmaskedTicks;
    // Prawdziwy rekrut wraca na miejsce i od razu wie, co robić.
    Object.assign(hidden.plans[recruit]!, { at: state.tick + 1, pose: state.order.right, fixAt: -1 });
    Object.assign(state.recruits[recruit]!, { hiccupUntil: 0, shownUntil: state.tick + RULES.unmaskedTicks });
    state.events.push({ type: 'caught', by: [player], victim, recruit });
  }
}
