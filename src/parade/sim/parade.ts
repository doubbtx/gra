import { nextRandom } from '../../sim/rng.ts';
import { RULES, recruitsFor } from '../data/rules.ts';
import type { Input, Kind, ParadeState, Plan, Pose, Show } from './types.ts';

export const IDLE_INPUT: Input = { pose: 0, aim: -1, point: false, chalk: 0, write: false };
export const NOWHERE = -1;
export const KINDS = 4;
export const [PLAIN, MIRROR, INSPECTION, PAIRS] = [0, 1, 2, 3] as const;
/** Ile razy liczą się teraz punkty. */
export const timesNow = ({ part, kinds }: Pick<Show, 'part' | 'kinds'>): number => (part > 0 && part === kinds.length - 1 ? RULES.lastTimes : 1);
/** Przy oficerze zdejmuje się czapkę. */
const HATS_OFF: Pose = 3;

/** Trzy defilady z tego ziarna. Jednej z czterech nie ma, a zwykła idzie na rozgrzewkę. */
export function kindsOf(seed: number): Kind[] {
  const from = { rng: seed ^ 0x51ed270b };
  const all: Kind[] = [PLAIN, MIRROR, INSPECTION, PAIRS];
  all.splice(Math.floor(nextRandom(from) * KINDS), 1);
  const kinds = all.splice(0, all[0] === PLAIN ? 1 : 0);
  while (all.length) kinds.push(all.splice(Math.floor(nextRandom(from) * all.length), 1)[0]!);
  return kinds;
}
/** Czwarta defilada, której w tej partii nie ma. */
export const skipped = ({ kinds }: Pick<Show, 'kinds'>): number => [PLAIN, MIRROR, INSPECTION, PAIRS].findIndex((kind) => !kinds.includes(kind));

/** Co znaczy rysunek na tablicy. W lustrze odwrotnie: lewo to prawo, a czapka to przysiad. */
export const meaning = (kind: Kind, shown: Pose): Pose => (kind === MIRROR && shown ? ([0, 2, 1, 4, 3] as const)[shown] : shown);

export const columnOf = (show: Pick<Show, 'recruits'>, recruit: number): number => recruit % (show.recruits.length / RULES.rows);

/** Jak ma teraz stać ten rekrut i od którego ticku to obowiązuje. */
export function dutyOf(show: Pick<Show, 'recruits' | 'order' | 'chalk' | 'officer' | 'tick'>, recruit: number): { right: Pose; since: number } {
  const { order, officer, chalk } = show;
  const column = columnOf(show, recruit);
  if (officer && officer.column === column && show.tick >= officer.at) return { right: HATS_OFF, since: officer.at };
  const freed = officer && officer.from === column ? officer.leftAt : 0;
  return { right: order.right, since: Math.max(order.at, chalk?.at ?? 0, freed) };
}

export function createParade(players: number, seed: number, kinds: readonly Kind[] = [PLAIN, PLAIN, PLAIN]): ParadeState {
  const count = recruitsFor(players);
  const state: ParadeState = {
    version: 2,
    tick: 0,
    phase: 'countdown',
    phaseEndsAt: RULES.countdownTicks,
    kinds: [...kinds],
    part: 0,
    kind: kinds[0]!,
    order: { ...SILENCE },
    chalk: null,
    officer: null,
    recruits: Array.from({ length: count }, () => ({ pose: 0, before: 0, since: 0, hiccupUntil: 0, shownUntil: 0 })),
    players: Array.from({ length: players }, () => ({ points: 0, catches: 0, caught: 0, wrong: 0, readyAt: 0, wrote: false })),
    events: [],
    hidden: { rng: seed | 0, seats: [], returnsAt: new Array<number>(players).fill(0), joinedAt: new Array<number>(players).fill(0), plans: [], nextOrderAt: 0, nextHiccupAt: 0, chalks: [], chalkedAt: 0 },
  };
  hideAll(state);
  return state;
}

/** Cisza przed pierwszą komendą. */
const SILENCE = { number: 0, pose: 0, trick: false, at: 0, right: 0, next: 0, done: 0 } as const;

/** Wszyscy chowają się za losowymi rekrutami, a wśród prawdziwych losują się ciamajdy. */
function hideAll(state: ParadeState): void {
  const { hidden } = state;
  const players = state.players.length;
  const count = state.recruits.length;
  const shuffled = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = below(state, i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  hidden.seats = shuffled.slice(0, players);
  const clumsy = new Set(shuffled.slice(players, players + Math.round(players * RULES.clumsyPerPlayer)));
  hidden.plans = state.recruits.map((_, i) => ({ pose: 0, at: -1, fixAt: -1, slow: below(state, 7), clumsy: clumsy.has(i) }));
}

/** Następna defilada: inna zasada, czysta tablica i nowe kryjówki. Punkty i kreda zostają. */
function nextParade(state: ParadeState): void {
  const { hidden } = state;
  state.part++;
  state.kind = state.kinds[state.part]!;
  state.phase = 'countdown';
  state.phaseEndsAt = state.tick + RULES.againTicks;
  state.order = { ...SILENCE };
  state.officer = null;
  state.recruits = state.recruits.map(() => ({ pose: 0, before: 0, since: 0, hiccupUntil: 0, shownUntil: 0 }));
  for (const p of state.players) p.readyAt = 0;
  hidden.returnsAt.fill(0);
  hidden.joinedAt.fill(0);
  hidden.chalkedAt = 0;
  hideAll(state);
  state.events.push({ type: 'next' });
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
  if (state.phase === 'unveil') {
    if (state.tick >= state.phaseEndsAt) nextParade(state);
    return;
  }
  if (state.phase === 'countdown') {
    if (state.tick < state.phaseEndsAt) return;
    state.phase = 'march';
    state.phaseEndsAt = state.tick + RULES.marchTicks;
    hidden.nextOrderAt = state.tick + 30;
    hidden.nextHiccupAt = state.tick + RULES.ownHiccupEvery;
    // Oficer wchodzi zza kadru.
    if (state.kind === INSPECTION) state.officer = { from: NOWHERE, column: NOWHERE, leftAt: 0, at: 0, until: state.tick + RULES.officerFrom };
    state.events.push({ type: 'go' });
    return;
  }

  hidden.seats.forEach((seat, player) => {
    if (seat === NOWHERE && state.tick >= hidden.returnsAt[player]!) hideAgain(state, player);
  });
  if (state.tick >= hidden.nextOrderAt) giveOrder(state);
  writeChalk(state, inputs);
  if (state.officer) inspect(state);
  if (state.tick >= hidden.nextHiccupAt) {
    hidden.nextHiccupAt = state.tick + between(state, RULES.ownHiccupEvery / 2, RULES.ownHiccupEvery * 1.5);
    hiccup(state, freeRecruit(state));
  }

  // Świeżo ukryty gracz nie odpowiada za komendę, której nie widział ze swojego nowego miejsca.
  const taken = new Set(hidden.seats.filter((_, player) => hidden.joinedAt[player] !== state.order.number));
  hidden.plans.forEach((plan, i) => {
    if (taken.has(i)) return;
    if (plan.at === state.tick) pose(state, i, plan.pose);
    if (plan.fixAt === state.tick) pose(state, i, dutyOf(state, i).right);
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
  if (state.part < state.kinds.length - 1) {
    state.phase = 'unveil';
    state.phaseEndsAt = state.tick + RULES.unveilTicks;
    state.chalk = null;
    return;
  }
  state.phase = 'over';
  state.events.push({ type: 'over' });
}

function giveOrder(state: ParadeState): void {
  const { hidden, order, kind } = state;
  const marched = RULES.marchTicks - (state.phaseEndsAt - state.tick);
  const gone = marched / RULES.marchTicks;
  const hurry = (gone + (state.part + gone) / state.kinds.length) / 2;
  const gap = Math.round(RULES.gapFirst + (RULES.gapLast - RULES.gapFirst) * hurry);
  // Zawsze coś innego niż to, w czym kolumna już stoi. Inaczej nie byłoby czego wykonać.
  // Na inspekcji czapkę zdejmuje się tylko przed oficerem, więc tablica o niej nie mówi.
  const other = (than: Pose): Pose => {
    const choices = ([1, 2, 3, 4] as const).filter((p) => p !== than && (kind !== INSPECTION || p !== HATS_OFF));
    return choices[below(state, choices.length)]!;
  };
  state.chalk = null;
  if (order.next) {
    // Druga z pary. Wszyscy widzieli ją już wcześniej.
    state.order = { number: order.number + 1, pose: order.next, trick: false, at: state.tick, right: order.next, next: 0, done: order.pose };
    hidden.nextOrderAt = state.tick + gap;
  } else {
    const trick = !order.trick && order.number > 0 && marched >= RULES.tricksFrom[state.part ? 1 : 0] && nextRandom(hidden) < RULES.trickChance;
    const next = other(order.right);
    const wait = Math.round(Math.max(RULES.pairLeast, gap * RULES.pairShare));
    const pair = kind === PAIRS && !trick && state.tick + wait < state.phaseEndsAt - RULES.gapLast / 2;
    state.order = { number: order.number + 1, pose: meaning(kind, next), trick, at: state.tick, right: trick ? order.right : next, next: pair ? other(next) : 0, done: 0 };
    hidden.nextOrderAt = state.tick + (pair ? wait : gap);
  }
  // Ostatnia komenda ma się jeszcze zmieścić w czasie gry.
  if (hidden.nextOrderAt > state.phaseEndsAt - RULES.gapLast / 2) hidden.nextOrderAt = state.phaseEndsAt + 1;
  for (const [i, plan] of hidden.plans.entries()) planMove(state, plan, i);
  state.events.push({ type: 'order' });
}

/** Czy ten gracz może teraz napisać coś kredą. */
export function canWrite(show: Pick<Show, 'phase' | 'phaseEndsAt' | 'tick' | 'players'>, player: number): boolean {
  const left = show.phaseEndsAt - show.tick;
  return show.phase === 'march' && !show.players[player]!.wrote && RULES.marchTicks - left >= RULES.chalkFrom && left >= RULES.chalkUntil;
}

/** Każdy raz na partię, w dowolnej defiladzie, pisze kredą własną komendę. Pojawia się w przerwie między prawdziwymi, a rekruci jej nie słuchają. */
function writeChalk(state: ParadeState, inputs: readonly (Input | undefined)[]): void {
  const { hidden, order, players } = state;
  players.forEach((p, player) => {
    const input = inputs[player];
    if (!input?.write || !canWrite(state, player)) return;
    const pose = ([1, 2, 3, 4] as const).find((known) => known === input.chalk);
    if (!pose) return;
    p.wrote = true;
    hidden.chalks.push(pose);
  });
  if (!hidden.chalks.length || !order.number || order.next || order.trick || hidden.chalkedAt === order.number || state.tick < order.at + RULES.chalkAfter) return;
  if (state.phaseEndsAt - state.tick < RULES.chalkStay) return;
  const wish = hidden.chalks.shift()!;
  hidden.chalkedAt = order.number;
  // Kto pisze to, w czym kolumna już stoi, ten nikogo by nie nabrał.
  const pose = meaning(state.kind, wish) !== order.right ? wish : ([1, 2, 3, 4] as const).find((p) => p !== wish)!;
  state.chalk = { pose, at: state.tick };
  if (hidden.nextOrderAt < state.tick + RULES.chalkStay) hidden.nextOrderAt = state.tick + RULES.chalkStay;
  state.events.push({ type: 'chalk' });
}

/** Oficer chodzi od kolumny do kolumny. Ta, przy której stanął, zdejmuje czapki, a potem wraca do komendy z tablicy. */
function inspect(state: ParadeState): void {
  const officer = state.officer!;
  const columns = state.recruits.length / RULES.rows;
  const move = (column: number) => state.hidden.plans.forEach((plan, i) => columnOf(state, i) === column && planMove(state, plan, i));
  if (state.tick === officer.at) {
    state.events.push({ type: 'stop', column: officer.column });
    move(officer.column);
  }
  if (state.tick < officer.until) return;
  const left = officer.column;
  let column = below(state, left === NOWHERE ? columns : columns - 1);
  if (left !== NOWHERE && column >= left) column++;
  const far = Math.abs(column - left);
  const at = state.tick + Math.min(RULES.officerLongest, 24 + far * RULES.officerPace);
  state.officer = { from: left, column, leftAt: state.tick, at, until: at + between(state, RULES.officerStay[0], RULES.officerStay[1]) };
  if (left !== NOWHERE) move(left);
}

/** Prawdziwy rekrut: zwykle robi, co trzeba, czasem myli kierunek, zaśpi albo nabiera się na zmyłkę. */
function planMove(state: ParadeState, plan: Plan, recruit: number): void {
  const { order, kind } = state;
  const { right } = dutyOf(state, recruit);
  const now = state.recruits[recruit]!.pose;
  const react = between(state, RULES.reactFrom, RULES.reactTo) + plan.slow;
  const slips = nextRandom(state.hidden) < (plan.clumsy ? RULES.clumsySlip : RULES.slip) * RULES.slipIn[kind];
  const chance = nextRandom(state.hidden);
  const fix = between(state, RULES.fixFrom, RULES.fixTo);
  plan.at = state.tick + react;
  plan.fixAt = -1;
  // Zmyłka albo komenda z tablicy, gdy obok stoi oficer: ma się nie ruszyć.
  const bait = meaning(kind, order.pose);
  if (order.trick || (right !== order.right && now === right)) {
    plan.pose = slips ? bait : right;
    if (slips) plan.fixAt = plan.at + fix;
    // Kto jeszcze poprawia poprzedni błąd, ten i tak wraca do szeregu.
    else if (now === right) plan.at = -1;
    return;
  }
  plan.pose = right;
  if (!slips) return;
  if (chance < 0.55) {
    const others = ([1, 2, 3, 4] as const).filter((p) => p !== right && p !== now);
    plan.pose = others[Math.floor((chance / 0.55) * others.length)]!;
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
  const times = timesNow(state);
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
      me.points += RULES.wrongPoints * times;
      me.wrong++;
      me.readyAt = state.tick + RULES.againAfterWrong;
      state.events.push({ type: 'wrong', player, recruit });
      // Kto w tym samym ticku sam wpadł, ten nie ma już czego zdradzać.
      if (hidden.seats[player] !== NOWHERE) hiccup(state, seats[player]!);
      continue;
    }
    me.points += RULES.catchPoints * times;
    me.catches++;
    me.readyAt = state.tick + RULES.againAfterCatch;
    const known = state.events.find((e) => e.type === 'caught' && e.victim === victim);
    if (known?.type === 'caught') {
      known.by.push(player);
      continue;
    }
    players[victim]!.points += RULES.caughtPoints * times;
    players[victim]!.caught++;
    hidden.seats[victim] = NOWHERE;
    hidden.returnsAt[victim] = state.tick + RULES.unmaskedTicks;
    // Prawdziwy rekrut wraca na miejsce i od razu wie, co robić.
    Object.assign(hidden.plans[recruit]!, { at: state.tick + 1, pose: dutyOf(state, recruit).right, fixAt: -1 });
    Object.assign(state.recruits[recruit]!, { hiccupUntil: 0, shownUntil: state.tick + RULES.unmaskedTicks });
    state.events.push({ type: 'caught', by: [player], victim, recruit });
  }
}
