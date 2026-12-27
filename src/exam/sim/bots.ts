import { encode, missing, sumOf } from '../../dictation/sim/dictation.ts';
import { nextRandom } from '../../sim/rng.ts';
import { answersOf, canPick, canShow, crossedOf, IDLE_INPUT, isOpen, lieOf, numberOf, rightOf, taskOf, turnOf } from './exam.ts';
import type { ExamState, Input } from './types.ts';

type Range = readonly [from: number, to: number];
export type BotSkill = {
  /** Jak często zna dobrą odpowiedź i jak często pozna prawdę wśród fałszywek. */
  know: number;
  truth: number;
  /** Jak bardzo myli się na oko, jako część skali. */
  spread: number;
  /** Ile ticków czyta i ile zajmuje mu zmyślanie. */
  read: Range;
  write: Range;
  /** Jak często strzela, gdy nie wie, i jak często wierzy wtedy cudzej kartce. */
  guess: number;
  trust: number;
  /** Jak często podnosi kartkę i jak często pisze na niej prawdę. */
  card: number;
  honest: number;
};

export type BotMind = { skill: BotSkill; rng: number; turn: number; at: number; knows: boolean; showAt: number };
export const createBot = (skill: BotSkill, seed: number): BotMind => ({ skill, rng: seed | 0, turn: -1, at: 0, knows: false, showAt: 0 });

const between = (mind: BotMind, [from, to]: Range): number => Math.round(from + nextRandom(mind) * (to - from));
const pick = <T>(mind: BotMind, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(nextRandom(mind) * list.length))]!;

/** Boty zaglądają do odpowiedzi tylko wtedy, gdy wypadnie im, że ją znają. */
export function botInput(mind: BotMind, state: ExamState, player: number): Input {
  const { skill } = mind;
  if (!isOpen(state)) return IDLE_INPUT;
  const me = state.players[player]!;
  const { kind } = taskOf(state);
  const writing = kind === 'lie' && state.phase === 'ask';
  const turn = turnOf(state);
  if (mind.turn !== turn) {
    mind.turn = turn;
    mind.knows = nextRandom(mind) < (state.phase === 'vote' ? skill.truth : skill.know);
    // Kto nie wie, ten zwleka i patrzy, czy ktoś nie podniesie kartki.
    mind.at = state.tick + between(mind, writing ? skill.write : skill.read) + (mind.knows || writing ? 0 : between(mind, [30, 230]));
    mind.showAt = 0;
  }
  const input: Input = { ...IDLE_INPUT, turn };
  // Kogo nie było, ten musi najpierw przeczytać pytanie.
  if (me.away) mind.at = Math.max(mind.at, state.tick + skill.read[0]);
  if (me.doneAt >= 0) {
    if (!mind.showAt) mind.showAt = nextRandom(mind) < skill.card ? state.tick + between(mind, [20, 90]) : Infinity;
    if (state.tick >= mind.showAt && canShow(state, player)) {
      input.hold = true;
      input.show = nextRandom(mind) < skill.honest ? me.answer : pick(mind, answersOf(state).flatMap((_, i) => (i === me.answer ? [] : [i])));
    }
    return input;
  }
  if (state.tick < mind.at) return input;

  if (writing) {
    const { fakes } = lieOf(state);
    const text = fakes[(player + state.asked[state.round]!) % fakes.length]!;
    const part = missing(me, text);
    return part ? { ...input, ...part } : { ...input, letters: me.chunks[0]!, send: me.sum < 0, sum: sumOf(encode(text)) };
  }
  if (kind === 'number') {
    const [, truth, , from, to] = numberOf(state);
    const off = (nextRandom(mind) + nextRandom(mind) - 1) * skill.spread * (mind.knows ? 0.15 : 1) * (to - from);
    return { ...input, send: true, value: Math.max(from, Math.min(to, Math.round(truth + off))) };
  }
  input.send = true;
  const crossed = crossedOf(state, player);
  if (state.phase === 'vote') {
    const open = state.options.flatMap((o, i) => (canPick(state, player, i) && !crossed.includes(i) ? [{ i, truth: o.truth }] : []));
    input.value = (mind.knows ? open.find((o) => o.truth)! : pick(mind, open)).i;
    return input;
  }
  const cards = state.players.flatMap((p) => (p.card >= 0 && !crossed.includes(p.card) ? [p.card] : []));
  if (mind.knows) input.value = rightOf(state);
  else if (cards.length && nextRandom(mind) < skill.trust) input.value = pick(mind, cards);
  else if (nextRandom(mind) < skill.guess) input.value = pick(mind, [0, 1, 2, 3].filter((i) => !crossed.includes(i)));
  else {
    // Nie wie, więc woli poczekać na czyjąś kartkę albo oddać pustą.
    mind.at = state.tick + 100;
    return { ...input, send: false };
  }
  return input;
}
