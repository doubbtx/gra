import { encode, sumOf, textOf } from '../../dictation/sim/dictation.ts';
import { nextRandom } from '../../sim/rng.ts';
import { CHOICES } from '../data/choices.ts';
import { LIES } from '../data/lies.ts';
import { NUMBERS } from '../data/numbers.ts';
import { RULES, type Task } from '../data/rules.ts';
import type { ExamState, Input, Option, Player } from './types.ts';

export const IDLE_INPUT: Input = { turn: -1, value: 0, send: false, slot: 0, letters: 0, sum: 0, show: 0, hold: false };
/** Zmyślona odpowiedź ma najwyżej tyle kawałków po pięć liter. */
const CHUNKS = RULES.letters / 5;
export const MAX_VALUE = 1_000_000;

type Dice = { rng: number };
const below = (dice: Dice, count: number): number => Math.min(count - 1, Math.floor(nextRandom(dice) * count));
function shuffle<T>(dice: Dice, list: readonly T[]): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = below(dice, i + 1);
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

const LISTS = { choice: CHOICES, number: NUMBERS, lie: LIES } as const;

export function createExam(players: number, seed: number): ExamState {
  const state: ExamState = {
    version: 1,
    tick: 0,
    phase: 'countdown',
    phaseAt: 0,
    phaseEndsAt: RULES.countdownTicks,
    round: 0,
    asked: [],
    orders: [],
    options: [],
    players: Array.from({ length: players }, () => ({ chunks: encode(''), sum: -1, answer: -1, doneAt: -1, card: -1, cardAt: -1, tooTrue: false, gained: 0, points: 0, good: false, hits: 0, misses: 0, fooled: 0, spent: 0, away: false, gift: false })),
    rng: seed | 0,
    events: [],
  };
  // Pierwsze liczby z sąsiednich ziaren są do siebie podobne.
  for (let i = 0; i < 4; i++) nextRandom(state);
  RULES.tasks.forEach(({ kind }, round) => {
    const { length } = LISTS[kind];
    let id = below(state, length);
    while (state.asked.some((other, i) => other === id && RULES.tasks[i]!.kind === kind)) id = (id + 1) % length;
    state.asked.push(id);
    state.orders[round] = shuffle(state, [0, 1, 2, 3]);
  });
  return state;
}

export const taskOf = (state: Pick<ExamState, 'round'>): Task => RULES.tasks[state.round]!;
type Asked = Pick<ExamState, 'round' | 'asked' | 'orders'>;
export const choiceOf = (state: Asked) => CHOICES[state.asked[state.round]!]!;
export const numberOf = (state: Asked) => NUMBERS[state.asked[state.round]!]!;
export const lieOf = (state: Asked) => LIES[state.asked[state.round]!]!;
export const questionOf = (state: Asked): string => {
  const { kind } = taskOf(state);
  return kind === 'choice' ? choiceOf(state)[0] : kind === 'number' ? numberOf(state)[0] : lieOf(state).q;
};
/** Cztery odpowiedzi w kolejności z ekranu i numer dobrej. */
export const answersOf = (state: Asked): string[] => state.orders[state.round]!.map((i) => choiceOf(state)[(i + 1) as 1 | 2 | 3 | 4]);
export const rightOf = (state: Asked): number => state.orders[state.round]!.indexOf(0);
/** Która to odpowiedź z kolei. Przy fałszywce każdy odpowiada dwa razy: pisze i wybiera. */
export const turnOf = (state: Pick<ExamState, 'round' | 'phase'>): number => state.round * 2 + (state.phase === 'vote' ? 1 : 0);
export const isOpen = (state: Pick<ExamState, 'phase'>): boolean => state.phase === 'ask' || state.phase === 'vote';

/** Ta sama odpowiedź bez ogonków i spacji, żeby „Jednorozec” też był prawdą. */
const TAILLESS: Readonly<Record<string, string>> = { ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z', ' ': '' };
export const bare = (text: string): string => [...text].map((letter) => TAILLESS[letter] ?? letter).join('');
export const isTruth = (state: Asked, text: string): boolean => {
  const { truth, also = [] } = lieOf(state);
  return [truth, ...also].some((right) => bare(right) === bare(text));
};
export const writtenBy = (player: Pick<Player, 'chunks'>): string => textOf(player).trim().replace(/ +/g, ' ');

/** Złe odpowiedzi, które komisja skreśla za kopertę. Każdy, kto dał, ma swoje. */
export function crossedOf(state: ExamState, player: number): number[] {
  if (!state.players[player]!.gift) return [];
  const { kind } = taskOf(state);
  const wrong =
    kind === 'choice' ? [0, 1, 2, 3].filter((i) => i !== rightOf(state)) : kind === 'lie' && state.phase === 'vote' ? state.options.flatMap((o, i) => (o.truth || o.by.includes(player) ? [] : [i])) : [];
  const first = state.asked[state.round]! + player;
  return wrong.filter((_, i) => (i - (first % wrong.length) + wrong.length) % wrong.length < RULES.crossed);
}

/** Czy ten gracz może teraz wybrać tę odpowiedź. */
export const canPick = (state: ExamState, player: number, option: number): boolean =>
  state.phase === 'vote' ? Boolean(state.options[option] && !state.options[option].by.includes(player)) : [0, 1, 2, 3].includes(option);
/** Kto już odpowiedział, może podnieść kartkę, raz na pytanie. */
export const canShow = (state: ExamState, player: number): boolean => {
  const p = state.players[player]!;
  return state.phase === 'ask' && taskOf(state).kind === 'choice' && p.doneAt >= 0 && p.card < 0 && state.players.some((o) => o.doneAt < 0);
};

/** Miejsca: punkty, przy remisie dobre odpowiedzi, a potem krótszy czas. */
export const placesOf = ({ players }: Pick<ExamState, 'players'>): number[] => {
  const beats = (a: Player, b: Player) => a.points - b.points || a.hits - b.hits || b.spent - a.spent;
  return players.map((p) => 1 + players.filter((o) => beats(o, p) > 0).length);
};

function enter(state: ExamState, phase: ExamState['phase'], ticks: number): void {
  state.phase = phase;
  state.phaseAt = state.tick;
  state.phaseEndsAt = state.tick + ticks;
}

function ready(state: ExamState): void {
  state.options = [];
  for (const p of state.players) {
    p.chunks = encode('');
    p.sum = p.answer = p.doneAt = p.card = p.cardAt = -1;
    p.gained = 0;
    p.tooTrue = p.good = false;
  }
  enter(state, 'ready', RULES.readyTicks);
  state.events.push({ type: 'ready', round: state.round });
}

/** Przesuwa grę o jeden tick. `inputs[gracz]` to jego rozkaz. */
export function step(state: ExamState, inputs: readonly (Input | undefined)[]): void {
  state.events = [];
  if (state.phase === 'over') return;
  state.tick++;
  const due = state.tick >= state.phaseEndsAt;
  if (state.phase === 'countdown' && due) {
    state.events.push({ type: 'go' });
    ready(state);
  } else if (state.phase === 'ready' && due) {
    enter(state, 'ask', RULES.askTicks[taskOf(state).kind]);
    state.events.push({ type: 'ask' });
  } else if (isOpen(state)) answer(state, inputs, due);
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

function answer(state: ExamState, inputs: readonly (Input | undefined)[], due: boolean): void {
  const { kind } = taskOf(state);
  const writing = kind === 'lie' && state.phase === 'ask';
  const turn = turnOf(state);
  const before = state.players.filter((p) => p.doneAt >= 0).length;
  state.players.forEach((p, id) => {
    const input = inputs[id];
    p.away = input?.turn !== turn;
    const here = input && !p.away ? input : undefined;
    if (p.doneAt >= 0) {
      if (here?.hold && here.show >= 0 && here.show < 4 && p.doneAt < state.tick && canShow(state, id)) {
        p.card = here.show;
        p.cardAt = state.tick;
        state.events.push({ type: 'card', player: id });
      }
      return;
    }
    if (writing) {
      if (here && here.slot >= 0 && here.slot < CHUNKS && here.letters >= 0 && p.chunks[here.slot] !== here.letters) {
        p.chunks[here.slot] = here.letters;
        p.tooTrue = false;
      }
      if (here?.send) p.sum = here.sum;
      const sent = p.sum >= 0 && p.sum === sumOf(p.chunks);
      // Kto nie zdążył z Enterem, temu liczy się to, co już wpisał.
      if (!sent && !due) return;
      p.sum = -1;
      const text = writtenBy(p);
      p.tooTrue = isTruth(state, text);
      if (p.tooTrue && sent) state.events.push({ type: 'truth', player: id });
      if (p.tooTrue || !text) return;
      p.answer = 0;
    } else {
      if (!here?.send) return;
      if (kind === 'number') {
        const [, , , from, to] = numberOf(state);
        p.answer = Math.max(from, Math.min(to, Math.round(here.value)));
      } else if (canPick(state, id, here.value)) p.answer = here.value;
      else return;
    }
    p.doneAt = state.tick;
    state.events.push({ type: 'done', player: id });
  });
  const now = state.players.filter((p) => p.doneAt >= 0).length;
  // Gdy odpowiedziała połowa, reszta ma się pospieszyć.
  if (before * 2 < state.players.length && now * 2 >= state.players.length) state.phaseEndsAt = Math.min(state.phaseEndsAt, state.tick + (state.phase === 'vote' ? RULES.voteRushTicks : RULES.rushTicks[kind]));
  if (!due && now < state.players.length) return;

  for (const p of state.players) p.spent += (p.doneAt >= 0 ? p.doneAt : state.tick) - state.phaseAt;
  if (writing) {
    vote(state);
    return;
  }
  if (kind === 'choice') scoreChoice(state);
  else if (kind === 'number') scoreNumber(state);
  else scoreLie(state);
  const { worth } = taskOf(state);
  for (const p of state.players) {
    if (p.good) p.hits++;
    else if (p.doneAt >= 0) p.misses++;
    p.gained = Math.max(-p.points, p.gained * worth);
    p.points += p.gained;
  }
  enter(state, 'reveal', RULES.revealTicks[kind]);
  state.events.push({ type: 'reveal' });
}

/** Zbiera fałszywki w jedną listę i miesza je z prawdą. Kto zmyślił to samo, jest współautorem. */
function vote(state: ExamState): void {
  const { truth, fakes } = lieOf(state);
  const options: Option[] = [{ text: truth, truth: true, by: [] }];
  state.players.forEach((p, id) => {
    if (p.doneAt < 0) return;
    const text = writtenBy(p);
    const same = options.find((o) => bare(o.text) === bare(text));
    if (same) same.by.push(id);
    else options.push({ text, truth: false, by: [id] });
  });
  for (const text of shuffle(state, fakes)) if (options.length < RULES.options && !options.some((o) => bare(o.text) === bare(text))) options.push({ text, truth: false, by: [] });
  state.options = shuffle(state, options);
  for (const p of state.players) p.answer = p.doneAt = -1;
  enter(state, 'vote', RULES.voteTicks);
  state.events.push({ type: 'vote' });
}

function scoreChoice(state: ExamState): void {
  const right = rightOf(state);
  const good = state.players.filter((p) => p.doneAt >= 0 && p.answer === right);
  state.players.forEach((p, id) => {
    p.good = good.includes(p);
    // Kto odpowiedział w tym samym ticku, ten ma to samo miejsce.
    if (p.good) p.gained = RULES.right + (RULES.fast[good.filter((o) => o.doneAt < p.doneAt).length] ?? 0);
    else if (p.doneAt >= 0) p.gained = -(p.gift ? RULES.giftWrong : RULES.wrong);
    if (p.card < 0) return;
    const followers = state.players.filter((o, other) => other !== id && o.doneAt > p.cardAt && o.answer === p.card);
    p.gained += Math.min(RULES.cards, followers.length) * RULES.card;
    if (p.card !== right) p.fooled += followers.length;
  });
}

function scoreNumber(state: ExamState): void {
  const [, truth] = numberOf(state);
  const off = state.players.map((p) => (p.doneAt >= 0 ? Math.abs(p.answer - truth) : Infinity));
  state.players.forEach((p, id) => {
    if (p.doneAt < 0) return;
    const rank = off.filter((o) => o < off[id]!).length;
    p.good = !rank;
    p.gained = (RULES.near[rank] ?? 0) + (off[id] ? 0 : RULES.exact);
  });
}

function scoreLie(state: ExamState): void {
  state.players.forEach((p, id) => {
    const picked = state.options[p.answer];
    p.good = Boolean(picked?.truth);
    if (p.good) p.gained += RULES.truth;
    for (const author of picked?.by ?? []) {
      if (author === id) continue;
      state.players[author]!.gained += RULES.fooled;
      state.players[author]!.fooled++;
    }
  });
}
