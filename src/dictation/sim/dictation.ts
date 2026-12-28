import { nextRandom } from '../../sim/rng.ts';
import { RULES, type Task } from '../data/rules.ts';
import { ALPHABET, plainOf } from '../data/spelling.ts';
import { poolOf, WORDS, type Level } from '../data/words.ts';
import type { DictationState, Input, Player } from './types.ts';

export const IDLE_INPUT: Input = { sheet: -1, slot: 0, letters: 0, send: false, sum: 0, whom: 0, toss: false };

/** Kartka to najwyżej dziesięć kawałków po pięć liter. */
export const CHUNKS = 10;
const LETTERS = 5;
export const MAX_LENGTH = CHUNKS * LETTERS;
const BASE = 37;
export const MAX_CHUNK = 69_343_956;

/** Tekst w kawałkach, zawsze tylu samo. Znaki spoza alfabetu wypadają. */
export function encode(text: string): number[] {
  const letters = [...text].map((letter) => ALPHABET.indexOf(letter) + 1).filter((code) => code > 0);
  return Array.from({ length: CHUNKS }, (_, slot) => {
    let chunk = 0;
    for (let i = LETTERS - 1; i >= 0; i--) chunk = chunk * BASE + (letters[slot * LETTERS + i] ?? 0);
    return chunk;
  });
}

export function textOf({ chunks }: Pick<Player, 'chunks'>): string {
  let text = '';
  for (const chunk of chunks) {
    let rest = chunk;
    for (let i = 0; i < LETTERS; i++) {
      const code = rest % BASE;
      if (!code) return text;
      text += ALPHABET[code - 1];
      rest = Math.floor(rest / BASE);
    }
  }
  return text;
}

export function sumOf(chunks: readonly number[]): number {
  let hash = 0x811c9dc5;
  for (const chunk of chunks) hash = Math.imul(hash ^ chunk, 0x01000193);
  return (hash >>> 0) % 1_000_000_007;
}
export const MAX_SUM = 1_000_000_007;

/**
 * Kawałek, którego na kartce jeszcze brakuje, żeby był na niej `text`. Null, gdy już wszystko jest.
 * Pyta się go w każdym ticku, więc kawałek zgubiony w sieci sam wraca do kolejki.
 */
export function missing(player: Pick<Player, 'chunks'>, text: string): { slot: number; letters: number } | null {
  const wanted = encode(text);
  const slot = wanted.findIndex((chunk, i) => chunk !== player.chunks[i]);
  return slot < 0 ? null : { slot, letters: wanted[slot]! };
}

type Dice = { rng: number };
const below = (dice: Dice, count: number): number => Math.min(count - 1, Math.floor(nextRandom(dice) * count));

export function createDictation(players: number, seed: number): DictationState {
  const state: DictationState = {
    version: 1,
    tick: 0,
    phase: 'countdown',
    phaseAt: 0,
    phaseEndsAt: RULES.countdownTicks,
    round: 0,
    words: [],
    players: Array.from({ length: players }, () => ({ chunks: encode(''), sum: -1, doneAt: -1, gained: 0, points: 0, slips: 0, jamUntil: 0, ink: 0, blotUntil: 0, blotBy: -1, blots: 0, hits: 0, jams: 0, blotted: 0, spent: 0, away: false, crib: false })),
    rng: seed | 0,
    events: [],
  };
  // Pierwsze liczby z sąsiednich ziaren są do siebie podobne.
  for (let i = 0; i < 4; i++) nextRandom(state);
  state.words = wordsOf(below(state, PAGES));
  return state;
}

/** Zestawy słów. Te same słowa są zawsze w tym samym zestawie, więc dwa sąsiednie nie mają ze sobą nic wspólnego. */
export const PAGES = 240;
/** Słowa z każdego poziomu, raz na zawsze potasowane. */
const DECKS = Object.fromEntries((['medium', 'hard', 'sentence'] as const).map((level, i) => [level, shuffled(poolOf(level), 2027 + i)])) as Record<Level, number[]>;

/** Tyle partii pod rząd może być bez ani jednego powtórzonego słowa. */
export const PAGES_APART = Math.min(...Object.entries(DECKS).map(([level, deck]) => Math.floor(deck.length / RULES.tasks.filter((task) => task.level === level).length)));

function shuffled(words: number[], rng: number): number[] {
  const dice = { rng };
  for (let i = words.length - 1; i > 0; i--) {
    const j = below(dice, i + 1);
    [words[i], words[j]] = [words[j]!, words[i]!];
  }
  return words;
}

export function wordsOf(page: number, decks: Readonly<Record<Level, readonly number[]>> = DECKS): number[] {
  const drawn = { medium: 0, hard: 0, sentence: 0 };
  return RULES.tasks.map(({ level }) => {
    const deck = decks[level];
    // Każdy zestaw ma własne słowa. Nadwyżka daje warianty tylko w obrębie tego zestawu.
    const count = RULES.tasks.filter((task) => task.level === level).length;
    const slot = (page % PAGES_APART) * count + drawn[level]++;
    const stride = PAGES_APART * count;
    const variants = 1 + Math.floor((deck.length - 1 - slot) / stride);
    return deck[slot + (Math.floor(page / PAGES_APART) % variants) * stride]!;
  });
}

export const taskOf = (state: Pick<DictationState, 'round'>): Task => RULES.tasks[state.round]!;
/** Słowo tak, jak się je pisze, i to, co z niego się liczy. */
export const wordOf = (state: Pick<DictationState, 'round' | 'words'>): string => WORDS[state.words[state.round]!]!;
export const answerOf = (state: Pick<DictationState, 'round' | 'words'>): string => plainOf(wordOf(state));

export const isJammed = (state: Pick<DictationState, 'tick'>, player: Player): boolean => state.tick < player.jamUntil;
export const isBlotted = (state: Pick<DictationState, 'tick'>, player: Player): boolean => state.tick < player.blotUntil;
/** Czy może teraz pisać: ma czas, nie oddał i maszyna działa. */
export const canType = (state: DictationState, player: Player): boolean => state.phase === 'write' && player.doneAt < 0 && player.sum < 0 && !player.away && !isJammed(state, player);
/** Czy ten kleks w ogóle by coś zasłonił. Dwa naraz się nie opłacają, a nikt nie obrywa w kółko. */
export function canBlot(state: DictationState, whom: number): boolean {
  const p = state.players[whom];
  return !!p && state.phase === 'write' && p.doneAt < 0 && p.blots < RULES.blots && state.tick >= p.blotUntil + (p.blots ? RULES.shieldTicks : 0);
}

/** Miejsca według punktów. Przy równych lepszy jest ten, kto napisał więcej słów, potem ten, kto zrobił mniej byków, a potem szybszy. */
export const placesOf = ({ players }: Pick<DictationState, 'players'>): number[] => {
  const beats = (a: Player, b: Player) => a.points - b.points || a.hits - b.hits || b.jams - a.jams || b.spent - a.spent;
  return players.map((p) => 1 + players.filter((o) => beats(o, p) > 0).length);
};

function enter(state: DictationState, phase: DictationState['phase'], ticks: number): void {
  state.phase = phase;
  state.phaseAt = state.tick;
  state.phaseEndsAt = state.tick + ticks;
}

function ready(state: DictationState): void {
  for (const p of state.players) {
    p.chunks = encode('');
    p.sum = p.doneAt = p.blotBy = -1;
    p.gained = p.slips = p.jamUntil = p.blotUntil = p.blots = 0;
  }
  enter(state, 'ready', RULES.readyTicks);
  state.events.push({ type: 'ready', round: state.round });
}

/** Przesuwa grę o jeden tick. `inputs[gracz]` to jego rozkaz. */
export function step(state: DictationState, inputs: readonly (Input | undefined)[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  const due = state.tick >= state.phaseEndsAt;
  if (state.phase === 'countdown' && due) {
    state.events.push({ type: 'go' });
    ready(state);
  } else if (state.phase === 'ready' && due) {
    enter(state, 'write', taskOf(state).ticks);
    state.events.push({ type: 'write' });
  } else if (state.phase === 'write') write(state, inputs, due);
  else if (state.phase === 'reveal' && due) {
    if (state.round + 1 < RULES.tasks.length) {
      state.round++;
      ready(state);
    } else {
      state.phase = 'over';
      state.events.push({ type: 'over' });
    }
  }
}

function write(state: DictationState, inputs: readonly (Input | undefined)[], due: boolean): void {
  const answer = answerOf(state);
  const { rushTicks } = taskOf(state);
  const right: Player[] = [];
  state.players.forEach((p, id) => {
    if (p.doneAt >= 0) return;
    if (p.jamUntil === state.tick) state.events.push({ type: 'fixed', player: id });
    const input = inputs[id];
    p.away = input?.sheet !== state.round;
    if (input && !p.away && !isJammed(state, p)) {
      if (input.slot >= 0 && input.slot < CHUNKS && input.letters >= 0) p.chunks[input.slot] = input.letters;
      // Pustej kartki nie da się oddać, więc Enter wciśnięty za wcześnie niczego nie zacina.
      if (input.send && input.sum !== sumOf(encode(''))) p.sum = input.sum;
    }
    const sent = p.sum >= 0 && p.sum === sumOf(p.chunks);
    // Kto nie zdążył z Enterem, temu liczy się to, co ma na kartce.
    if (!sent && !due) return;
    p.sum = -1;
    if (plainOf(textOf(p)) === answer) {
      p.doneAt = state.tick;
      right.push(p);
    } else if (sent && !due) {
      p.jams++;
      p.slips++;
      p.jamUntil = state.tick + (p.crib ? RULES.cribJamTicks : RULES.jamTicks);
      state.events.push({ type: 'wrong', player: id });
    }
  });

  // Kto skończył w tym samym ticku, ten ma to samo miejsce.
  const before = state.players.filter((p) => p.doneAt >= 0).length - right.length;
  for (const p of right) {
    p.gained = (RULES.right + (p.slips ? 0 : RULES.clean) + (due ? 0 : RULES.fast[before] ?? 0)) * taskOf(state).worth;
    p.points += p.gained;
    p.hits++;
    if (!before && !due) p.ink = Math.min(RULES.ink, p.ink + 1);
    state.events.push({ type: 'right', player: state.players.indexOf(p), gained: p.gained });
  }
  if (right.length && !before) state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + rushTicks);

  // Kleksy na końcu, żeby kolejność graczy nie decydowała o tym, kto zdążył napisać.
  state.players.forEach((p, id) => {
    const input = inputs[id];
    if (!input?.toss || !p.ink || input.whom === id || !canBlot(state, input.whom)) return;
    const victim = state.players[input.whom]!;
    p.ink--;
    victim.blotUntil = state.tick + RULES.blotTicks;
    victim.blotBy = id;
    victim.blots++;
    victim.blotted++;
    state.events.push({ type: 'toss', by: id, whom: input.whom });
  });

  if (!due && state.players.some((p) => p.doneAt < 0)) return;
  const places = placesOf(state);
  state.players.forEach((p, id) => {
    if (places[id] === Math.max(...places)) p.ink = Math.min(RULES.ink, p.ink + 1);
  });
  for (const p of state.players) p.spent += (p.doneAt >= 0 ? p.doneAt : state.tick) - state.phaseAt;
  enter(state, 'reveal', taskOf(state).revealTicks);
  state.events.push({ type: 'reveal' });
}
