import { nextRandom } from '../../sim/rng.ts';
import { BOTTLES, CASE, firstRound, RULES, SEE_THROUGH, TURNS } from '../data/rules.ts';
import { BOOZE, HEAP, THINGS, type Thing } from '../data/things.ts';
import type { Input, Place, Player, SmuggleState } from './types.ts';

export const NOBODY = -1;
export const IDLE_INPUT: Input = { turn: 0, slot: 0, x: 0, y: 0, angle: 0, inside: false, place: false, ready: false, show: 0, hit: false };
const HEAPED = HEAP.reduce((all, { take }) => all + take, 0);
/** Tyle rzeczy ma przed sobą każdy: butelki i stos. */
export const SLOTS = BOTTLES + HEAPED;

function shuffle(holder: { rng: number }, list: readonly number[]): number[] {
  const mixed = [...list];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(holder) * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j]!, mixed[i]!];
  }
  return mixed;
}

const empty = (): Place[] => Array.from({ length: SLOTS }, () => ({ inside: false, x: 0, y: 0, angle: 0 }));

export function createSmuggle(players: number, seed: number): SmuggleState {
  const holder = { rng: seed | 0 };
  // Rzeczy z każdej grupy idą po kolei, więc wracają dopiero, gdy grupa się skończy.
  const groups = HEAP.map(({ from, take }) => ({ mixed: shuffle(holder, from), take }));
  const piles = Array.from({ length: RULES.rounds }, (_, round) => groups.flatMap(({ mixed, take }) => Array.from({ length: take }, (_, i) => mixed[(round * take + i) % mixed.length]!)));
  return {
    version: 2,
    tick: 0,
    phase: 'countdown',
    phaseAt: 0,
    phaseEndsAt: RULES.countdownTicks,
    round: firstRound(players),
    piles,
    queue: [],
    at: 0,
    by: NOBODY,
    kickAt: -1,
    players: Array.from({ length: players }, () => ({ places: empty(), ready: false, checks: 0, money: 0, bottles: 0, runs: 0, found: 0, fooled: 0, sick: 0, lined: false })),
    rng: holder.rng,
    events: [],
  };
}

/** Numer chwili w rozkazie: osobny dla każdego pakowania i każdej walizki. Zero to rozkaz pusty. */
export const turnOf = ({ round, phase, at, players }: Pick<SmuggleState, 'round' | 'phase' | 'at' | 'players'>): number => 1 + round * (players.length + 1) + (phase === 'pack' || phase === 'countdown' ? 0 : at + 1);
/** Co leży na tym miejscu: butelka albo rzecz ze stosu. */
export const thingOf = (state: Pick<SmuggleState, 'piles' | 'round'>, slot: number): Thing => THINGS[slot < BOTTLES ? BOOZE : state.piles[state.round]![slot - BOTTLES]!]!;
export const isBottle = (slot: number): boolean => slot < BOTTLES;
export const roomOf = (p: Pick<Player, 'lined'>): number => RULES.room - (p.lined ? RULES.lined.room : 0);
export const packedOf = (p: Pick<Player, 'places'>): number => p.places.filter((place) => place.inside).length;
export const bottlesOf = (p: Pick<Player, 'places'>): number => p.places.filter((place, slot) => place.inside && isBottle(slot)).length;
/** Czyja walizka jest pod rentgenem albo właśnie z niego zjechała. */
export const ownerOf = (state: Pick<SmuggleState, 'queue' | 'at'>): number => state.queue[state.at] ?? NOBODY;
export const bottlePay = ({ round }: Pick<SmuggleState, 'round'>): number => RULES.bottle[round]!;
export const findPay = ({ round }: Pick<SmuggleState, 'round'>): number => RULES.find[round]!;
export const fineOf = ({ round }: Pick<SmuggleState, 'round'>): number => RULES.fine[round]!;
/** Czy zepsuta grochówka męczy go jeszcze w tej rundzie. */
export const isSick = (state: Pick<SmuggleState, 'round' | 'players'>, p: Pick<Player, 'sick'>): boolean => state.round - firstRound(state.players.length) < p.sick;
/** Czy może już pakować. */
export const canPack = (state: SmuggleState, player: number): boolean => state.phase === 'pack' && (!isSick(state, state.players[player]!) || state.tick >= state.phaseAt + RULES.sickTicks);
/** Czy może teraz zrobić kontrolę tej walizki. */
export const canCheck = (state: SmuggleState, player: number): boolean => state.phase === 'scan' && player !== ownerOf(state) && state.players[player]!.checks > 0 && state.tick < state.phaseEndsAt - RULES.leaveTicks;
/** Czy może teraz kopnąć w maszynę. */
export const canKick = (state: SmuggleState, player: number): boolean => state.phase === 'scan' && player === ownerOf(state) && state.kickAt < 0;
/** Czy ekran śnieży po kopniaku. */
export const isSnowy = (state: SmuggleState): boolean => state.phase === 'scan' && state.kickAt >= 0 && state.tick < state.kickAt + RULES.kickTicks;
/** Jaka część walizki wjechała już pod rentgen. Najpierw widać jej prawy bok. */
export const shownPart = (state: SmuggleState): number => (state.phase === 'scan' ? Math.min(1, Math.max(0, (state.tick - state.phaseAt) / RULES.enterTicks)) : 1);

/** Miejsca 1, 2, 3… Kto ma tyle samo pieniędzy, dzieli miejsce. */
export const placesOf = ({ players }: SmuggleState): number[] => players.map((p) => 1 + players.filter((other) => other.money > p.money).length);

/** Kosinusy kolejnych obrotów o 15 stopni. Wpisane, bo każda przeglądarka ma liczyć tak samo. */
const QUARTER = [1, 0.9659258262890683, 0.8660254037844386, 0.7071067811865476, 0.5, 0.25881904510252074, 0];
const cosOf = (angle: number): number => {
  const a = ((angle % TURNS) + TURNS) % TURNS;
  return a <= 6 ? QUARTER[a]! : a <= 12 ? -QUARTER[12 - a]! : a <= 18 ? -QUARTER[a - 12]! : QUARTER[24 - a]!;
};
/** Punkt rzeczy po obróceniu i ułożeniu w walizce. */
export function spotOf({ x, y, angle }: Pick<Place, 'x' | 'y' | 'angle'>, dx: number, dy: number): { x: number; y: number } {
  const [cos, sin] = [cosOf(angle), cosOf(angle - 6)];
  return { x: x + dx * cos - dy * sin, y: y + dx * sin + dy * cos };
}

/** Dosuwa rzecz tak, żeby cała leżała w walizce. */
export function settle(thing: Thing, x: number, y: number, angle: number): { x: number; y: number } {
  let [left, right, top, bottom] = [0, 0, 0, 0];
  for (const [dx, dy, r] of thing.dots) {
    const spot = spotOf({ x: 0, y: 0, angle }, dx, dy);
    left = Math.min(left, spot.x - r);
    right = Math.max(right, spot.x + r);
    top = Math.min(top, spot.y - r);
    bottom = Math.max(bottom, spot.y + r);
  }
  const fit = (value: number, low: number, high: number) => Math.round(Math.max(Math.ceil(low), Math.min(Math.floor(high), value)));
  return { x: fit(x, -left, CASE.w - right), y: fit(y, -top, CASE.h - bottom) };
}

/** Jak dobrze widać rzecz na prześwietleniu, od 0 do 1: ile z niej wystaje spod reszty. */
export function clarityOf(state: Pick<SmuggleState, 'piles' | 'round'>, places: readonly Place[], slot: number): number {
  let seen = 0;
  const { dots } = thingOf(state, slot);
  for (const [dx, dy] of dots) {
    const spot = spotOf(places[slot]!, dx, dy);
    let light = 1;
    places.forEach((other, i) => {
      if (!other.inside || i === slot) return;
      const { dots: cover, stuff } = thingOf(state, i);
      for (const [cx, cy, r] of cover) {
        const c = spotOf(other, cx, cy);
        if ((c.x - spot.x) * (c.x - spot.x) + (c.y - spot.y) * (c.y - spot.y) > r * r) continue;
        light *= SEE_THROUGH[stuff];
        return;
      }
    });
    seen += light;
  }
  return seen / dots.length;
}

function enter(state: SmuggleState, phase: SmuggleState['phase'], ticks: number): void {
  state.phase = phase;
  state.phaseAt = state.tick;
  state.phaseEndsAt = state.tick + ticks;
}

/** Skraca czas, gdy nie ma już na co czekać. */
const hurry = (state: SmuggleState, ticks: number): void => {
  state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + ticks);
};

function startPacking(state: SmuggleState): void {
  for (const p of state.players) Object.assign(p, { places: empty(), ready: false, checks: isSick(state, p) ? 0 : RULES.checks });
  state.queue = [];
  state.at = 0;
  state.by = NOBODY;
  // W pierwszej rundzie jest więcej czasu, bo wszystko jest nowe.
  const first = state.round === firstRound(state.players.length);
  enter(state, 'pack', RULES.packTicks[first ? 0 : state.round]!);
  state.events.push({ type: 'pack', round: state.round });
}

function startScan(state: SmuggleState): void {
  state.by = NOBODY;
  state.kickAt = -1;
  enter(state, 'scan', RULES.scanTicks[state.round]!);
  state.events.push({ type: 'scan', player: ownerOf(state) });
}

function pack(state: SmuggleState, inputs: readonly Input[]): void {
  state.players.forEach((p, id) => {
    const input = inputs[id];
    if (!input || input.turn !== turnOf(state) || !canPack(state, id)) return;
    const place = p.places[input.slot];
    if (input.place && place) {
      const inside = input.inside && (place.inside || packedOf(p) < roomOf(p));
      if (inside !== place.inside) state.events.push({ type: 'put', player: id, slot: input.slot, inside });
      const angle = ((input.angle % TURNS) + TURNS) % TURNS;
      Object.assign(place, inside ? { inside, angle, ...settle(thingOf(state, input.slot), input.x, input.y, angle) } : { inside, x: 0, y: 0, angle: 0 });
    }
    if (input.ready && !p.ready) {
      p.ready = true;
      state.events.push({ type: 'ready', player: id });
    }
  });
  if (state.players.every((p) => p.ready)) hurry(state, RULES.settleTicks);
}

function scan(state: SmuggleState, inputs: readonly Input[]): void {
  const owner = ownerOf(state);
  const eager: number[] = [];
  state.players.forEach((_, id) => {
    const input = inputs[id];
    if (!input?.hit || input.show !== turnOf(state)) return;
    if (canKick(state, id)) {
      state.kickAt = state.tick;
      state.events.push({ type: 'kick', player: id });
    } else if (canCheck(state, id)) eager.push(id);
  });
  if (!eager.length) {
    if (state.players.every((p, id) => id === owner || p.checks < 1)) hurry(state, RULES.hurryTicks);
    return;
  }
  // Kto wcisnął w tej samej chwili, ten losuje.
  state.by = eager[Math.floor(nextRandom(state) * eager.length)]!;
  const p = state.players[owner]!;
  const officer = state.players[state.by]!;
  const bottles = bottlesOf(p);
  officer.checks--;
  if (bottles) {
    const kept = p.lined ? RULES.lined.keeps : 0;
    p.money += kept * bottlePay(state);
    officer.money += findPay(state);
    officer.found++;
  } else {
    p.money += fineOf(state);
    officer.money -= fineOf(state);
    officer.fooled++;
  }
  enter(state, 'verdict', RULES.openTicks);
  state.events.push({ type: 'check', player: state.by, whom: owner, bottles });
}

function pass(state: SmuggleState): void {
  const owner = ownerOf(state);
  const p = state.players[owner]!;
  const bottles = bottlesOf(p);
  p.money += bottles * bottlePay(state);
  p.bottles += bottles;
  if (bottles) p.runs++;
  enter(state, 'verdict', RULES.passTicks);
  state.events.push({ type: 'pass', player: owner, bottles });
}

/** Przesuwa partię o jeden tick. */
export function step(state: SmuggleState, inputs: readonly Input[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  if (state.phase === 'pack') pack(state, inputs);
  else if (state.phase === 'scan') scan(state, inputs);
  if (state.tick < state.phaseEndsAt) return;
  if (state.phase === 'countdown') {
    state.events.push({ type: 'go' });
    startPacking(state);
  } else if (state.phase === 'pack') {
    state.queue = shuffle(state, state.players.map((_, id) => id));
    state.at = 0;
    startScan(state);
  } else if (state.phase === 'scan') pass(state);
  else if (state.at + 1 < state.queue.length) {
    state.at++;
    startScan(state);
  } else if (state.round + 1 < RULES.rounds) {
    state.round++;
    startPacking(state);
  } else {
    enter(state, 'over', 0);
    state.events.push({ type: 'over' });
  }
}
