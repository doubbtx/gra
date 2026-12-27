import { nextRandom } from '../../sim/rng.ts';
import { PARTS, RULES, THINGS, type Part } from '../data/rules.ts';
import type { Input, Look, Player, PortraitState } from './types.ts';

export const IDLE_INPUT: Input = { slot: 0, pick: 0, set: false, done: false, whom: 0, swap: false };

type Dice = { rng: number };
const below = (dice: Dice, count: number): number => Math.min(count - 1, Math.floor(nextRandom(dice) * count));
function shuffled<T>(dice: Dice, list: readonly T[]): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const k = below(dice, i + 1);
    [result[i], result[k]] = [result[k]!, result[i]!];
  }
  return result;
}

export function createPortrait(players: number, seed: number): PortraitState {
  const state: PortraitState = {
    version: 1,
    tick: 0,
    phase: 'countdown',
    phaseAt: 0,
    phaseEndsAt: RULES.countdownTicks,
    round: 0,
    spies: [],
    target: 0,
    parts: [],
    drawers: [],
    players: Array.from({ length: players }, () => ({ picks: [], doneAt: -1, swap: false, shieldUntil: 0, hurt: 0, right: 0, bonus: 0, gained: 0, points: 0, hits: 0, full: 0, spent: 0, swapped: 0, photo: false, given: -1 })),
    rng: seed | 0,
    events: [],
  };
  // Pierwsze liczby z sąsiednich ziaren są do siebie podobne.
  for (let i = 0; i < 4; i++) nextRandom(state);
  deal(state);
  return state;
}

/** Losuje szpiega, pytania i szuflady na rundę `state.round`. */
function deal(state: PortraitState): void {
  const { always, more, options, spies } = RULES.rounds[state.round]!;
  const rest = shuffled(state, PARTS.filter((part) => !always.includes(part)));
  const asked = PARTS.filter((part) => always.includes(part) || rest.indexOf(part) >= 0 && rest.indexOf(part) < more);
  state.parts = asked.map((part) => PARTS.indexOf(part));
  // Dwaj szpiedzy różnią się każdą rzeczą, o którą pytamy, bo inaczej któraś odpowiedź pasowałaby do obu.
  const bags = PARTS.map((part) => shuffled(state, THINGS[part].map((_, i) => i)));
  state.spies = Array.from({ length: spies }, (_, spy): Look => bags.map((bag) => bag[spy]!));
  state.target = below(state, spies);
  state.drawers = state.parts.map((part) => shuffled(state, bags[part]!.slice(0, options)));
  for (const p of state.players) {
    p.picks = state.parts.map(() => -1);
    p.doneAt = -1;
    p.swap = false;
    p.shieldUntil = p.hurt = 0;
    p.given = -1;
  }
  state.players.forEach((p, id) => p.photo && givePhoto(state, id));
}

/** Niewyraźne zdjęcie ze sklepu. Rzecz z pierwszej rundy trzeba dołożyć od razu, bo szuflady już leżą. */
export function givePhoto(state: PortraitState, player: number): void {
  const p = state.players[player]!;
  p.photo = true;
  p.given = below(state, state.parts.length);
  p.picks[p.given] = answerOf(state, p.given);
}

/** Numer dobrej rzeczy w szufladzie. */
export const answerOf = (state: Pick<PortraitState, 'spies' | 'target' | 'parts' | 'drawers'>, slot: number): number =>
  state.drawers[slot]!.indexOf(state.spies[state.target]![state.parts[slot]!]!);

/** Ile rzeczy na portrecie zgadza się ze szpiegiem. */
export const rightOf = (state: PortraitState, player: Player): number => player.picks.filter((pick, slot) => pick === answerOf(state, slot)).length;

/** Kiedy da się oddać portret: gdy wszystko jest wybrane, a zdjęcie ze sklepu już się wywołało. */
export const readyAt = (state: PortraitState, player: Player): number => (player.photo ? state.phaseAt + RULES.photoTicks : 0);
export const canHand = (state: PortraitState, player: Player): boolean => player.doneAt < 0 && !player.picks.includes(-1) && state.tick >= readyAt(state, player);

/** Szuflady, w których ktoś może mu coś podmienić. Pusta lista, gdy portret jest oddany, pusty, dopiero co ruszony albo ruszany już dość razy. */
export function openSlots(state: PortraitState, whom: number): number[] {
  const player = state.players[whom];
  if (!player || player.doneAt >= 0 || player.hurt >= RULES.swaps || state.tick < player.shieldUntil) return [];
  return player.picks.flatMap((pick, slot) => (pick >= 0 && slot !== player.given ? [slot] : []));
}

/** Miejsca według punktów. Przy równych lepszy jest ten, kto ma więcej kompletów, a potem ten, kto składał krócej. */
export const placesOf = ({ players }: Pick<PortraitState, 'players'>): number[] => {
  const beats = (a: Player, b: Player) => a.points - b.points || a.full - b.full || b.spent - a.spent;
  return players.map((p) => 1 + players.filter((o) => beats(o, p) > 0).length);
};

/** Ile rzeczy okazanie już pokazało. */
export function checkedOf(state: PortraitState): number {
  if (state.phase === 'over') return state.parts.length;
  if (state.phase !== 'reveal') return 0;
  const { open, each } = RULES.reveal;
  return Math.max(0, Math.min(state.parts.length, Math.floor((state.tick - state.phaseAt - open) / each) + 1));
}

function enter(state: PortraitState, phase: PortraitState['phase'], ticks: number): void {
  state.phase = phase;
  state.phaseAt = state.tick;
  state.phaseEndsAt = state.tick + ticks;
}

function show(state: PortraitState): void {
  enter(state, 'show', RULES.readyTicks + RULES.rounds[state.round]!.showTicks);
  state.events.push({ type: 'show', round: state.round });
}

/** Przesuwa grę o jeden tick. `inputs[gracz]` to jego rozkaz. */
export function step(state: PortraitState, inputs: readonly (Input | undefined)[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  const due = state.tick >= state.phaseEndsAt;
  if (state.phase === 'countdown' && due) {
    state.events.push({ type: 'go' });
    show(state);
  } else if (state.phase === 'show' && due) {
    enter(state, 'build', RULES.rounds[state.round]!.buildTicks);
    state.events.push({ type: 'build' });
  } else if (state.phase === 'build') {
    build(state, inputs);
    if (state.players.every((p) => p.doneAt >= 0) || due) judge(state);
  } else if (state.phase === 'reveal') reveal(state, due);
}

function build(state: PortraitState, inputs: readonly (Input | undefined)[]): void {
  state.players.forEach((player, id) => {
    const input = inputs[id];
    if (!input) return;
    const { slot, pick } = input;
    if (input.set && player.doneAt < 0 && slot in player.picks && slot !== player.given && pick in state.drawers[slot]! && player.picks[slot] !== pick) {
      player.picks[slot] = pick;
      state.events.push({ type: 'pick', player: id, slot });
    }
    if (input.done && canHand(state, player)) {
      player.doneAt = state.tick;
      player.swap = true;
      state.events.push({ type: 'done', player: id });
    }
  });
  // Podmiany na końcu, żeby kolejność graczy nie decydowała o tym, kto zdążył oddać.
  state.players.forEach((player, id) => {
    const input = inputs[id];
    if (!input?.swap || !player.swap || player.doneAt === state.tick) return;
    const slots = openSlots(state, input.whom);
    if (!slots.length) return;
    const slot = slots[below(state, slots.length)]!;
    const victim = state.players[input.whom]!;
    const others = state.drawers[slot]!.length - 1;
    // Każda inna rzecz z szuflady jest tak samo możliwa.
    victim.picks[slot] = (victim.picks[slot]! + 1 + below(state, others)) % (others + 1);
    victim.shieldUntil = state.tick + RULES.shieldTicks;
    victim.hurt++;
    victim.swapped++;
    player.swap = false;
    state.events.push({ type: 'swap', by: id, whom: input.whom, slot });
  });
}

/** Koniec składania: liczy wynik i zaczyna okazanie. */
function judge(state: PortraitState): void {
  const { open, each, after } = RULES.reveal;
  const all = state.parts.length;
  for (const p of state.players) {
    p.spent += (p.doneAt >= 0 ? p.doneAt : state.tick) - state.phaseAt;
    p.right = rightOf(state, p);
  }
  for (const p of state.players) {
    // Premia jest za oddanie na czas, więc kto nie oddał, ma same punkty za rzeczy.
    const full = p.right === all && p.doneAt >= 0;
    const before = state.players.filter((o) => o.right === all && o.doneAt >= 0 && o.doneAt < p.doneAt).length;
    p.bonus = full ? (RULES.bonus[before] ?? 0) : 0;
    p.gained = (p.right + p.bonus) * RULES.rounds[state.round]!.worth;
    p.hits += p.right;
    if (p.right === all) p.full++;
  }
  enter(state, 'reveal', open + each * all + after);
  state.events.push({ type: 'reveal' });
}

function reveal(state: PortraitState, due: boolean): void {
  const { open, each } = RULES.reveal;
  const gone = state.tick - state.phaseAt - open;
  if (gone >= 0 && gone % each === 0) {
    const slot = gone / each;
    if (slot < state.parts.length) state.events.push({ type: 'check', slot });
    if (slot === state.parts.length) {
      for (const p of state.players) p.points += p.gained;
      state.events.push({ type: 'scored' });
    }
  }
  if (!due) return;
  if (state.round + 1 < RULES.rounds.length) {
    state.round++;
    deal(state);
    show(state);
    return;
  }
  state.phase = 'over';
  state.events.push({ type: 'over' });
}

export const partOf = (state: Pick<PortraitState, 'parts'>, slot: number): Part => PARTS[state.parts[slot]!]!;
