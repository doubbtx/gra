import { nextRandom } from '../../sim/rng.ts';
import { TAILS, trapsOf } from '../data/spelling.ts';
import type { Level } from '../data/words.ts';
import { answerOf, canBlot, encode, IDLE_INPUT, isBlotted, isJammed, missing, sumOf, taskOf } from './dictation.ts';
import type { DictationState, Input } from './types.ts';

type Range = readonly [from: number, to: number];
export type BotSkill = {
  /** Ile ticków słucha, zanim zacznie, i ile zajmuje jedna litera. Litera z ogonkiem trwa dłużej. */
  listen: Range;
  pace: Range;
  /** Jak często zastanawia się przy trudnym miejscu, na przykład „rz” czy „ż”. */
  doubt: number;
  /** Jak długo patrzy na kartkę, zanim ją odda. */
  check: Range;
  /** Jak często robi byka i jak często go potem znajduje. */
  slip: Record<Level, number>;
  fix: number;
  /** Jak często pisze byka, gdy kleks zasłoni mu kartkę. */
  smudge: number;
  /** Jak często rzuca w prowadzącego, a nie w kogokolwiek. */
  aim: number;
};

export type BotMind = {
  skill: BotSkill;
  rng: number;
  round: number;
  /** Co chce napisać i ile liter już wystukał. */
  plan: string;
  typed: number;
  /** Kiedy następna litera i kiedy rzuci kleksem. */
  next: number;
  tossAt: number;
  jams: number;
  blots: number;
};

export const createBot = (skill: BotSkill, seed: number): BotMind => ({ skill, rng: seed | 0, round: -1, plan: '', typed: 0, next: 0, tossAt: 0, jams: 0, blots: 0 });

const between = (mind: BotMind, [from, to]: Range): number => Math.round(from + nextRandom(mind) * (to - from));

/** Prawdziwy byk: „ż” zamiast „rz” albo zgubiony ogonek. */
export function misspell(word: string, dice: { rng: number }): string {
  const traps = trapsOf(word);
  const trap = traps[Math.min(traps.length - 1, Math.floor(nextRandom(dice) * traps.length))];
  if (!trap) return word.slice(0, -1);
  const wrong = trap.wrong[Math.min(trap.wrong.length - 1, Math.floor(nextRandom(dice) * trap.wrong.length))]!;
  return word.slice(0, trap.at) + wrong + word.slice(trap.at + trap.length);
}

export function botInput(mind: BotMind, state: DictationState, player: number): Input {
  const { skill } = mind;
  const me = state.players[player]!;
  if (state.phase !== 'write') return IDLE_INPUT;
  const answer = answerOf(state);
  if (mind.round !== state.round) {
    mind.round = state.round;
    const slips = nextRandom(mind) < skill.slip[taskOf(state).level] * (me.crib ? 0.7 : 1);
    mind.plan = slips ? misspell(answer, mind) : answer;
    mind.typed = 0;
    mind.next = state.tick + between(mind, skill.listen);
    mind.tossAt = state.tick + between(mind, [90, 240]);
    mind.jams = me.jams;
    mind.blots = 0;
  }

  const input: Input = { ...IDLE_INPUT, sheet: state.round };
  if (me.ink && state.tick >= mind.tossAt) {
    mind.tossAt = state.tick + 20;
    const open = state.players.flatMap((_, id) => (id !== player && canBlot(state, id) ? [id] : []));
    if (open.length) {
      const leader = open.reduce((best, id) => (state.players[id]!.points > state.players[best]!.points ? id : best));
      input.whom = nextRandom(mind) < skill.aim ? leader : open[Math.min(open.length - 1, Math.floor(nextRandom(mind) * open.length))]!;
      input.toss = true;
    }
  }
  if (me.doneAt >= 0 || isJammed(state, me)) return input;

  // Maszyna się zacięła, więc szuka byka.
  if (me.jams > mind.jams) {
    mind.jams = me.jams;
    mind.plan = nextRandom(mind) < skill.fix ? answer : misspell(answer, mind);
    mind.typed = mind.plan.length;
    mind.next = state.tick + between(mind, [50, 130]);
  }
  if (me.blots > mind.blots) {
    mind.blots = me.blots;
    if (nextRandom(mind) < skill.smudge) mind.plan = misspell(answer, mind);
  }
  // Kogo nie było, ten nie słyszał słowa i dopiero po powrocie pyta o nie jeszcze raz.
  if (me.away) mind.next = Math.max(mind.next, state.tick + skill.listen[1]);
  if (state.tick >= mind.next) {
    if (mind.typed < mind.plan.length) {
      const doubts = trapsOf(mind.plan).some(({ at }) => at === mind.typed) && nextRandom(mind) < skill.doubt;
      const slow = TAILS.includes(mind.plan[mind.typed]!) ? 1.7 : 1;
      mind.typed++;
      mind.next = state.tick + between(mind, mind.typed === mind.plan.length ? skill.check : skill.pace) * slow * (isBlotted(state, me) ? 1.8 : 1) + (doubts ? between(mind, [35, 140]) : 0);
    } else if (me.sum < 0 && !missing(me, mind.plan)) {
      input.send = true;
      input.sum = sumOf(encode(mind.plan));
    }
  }
  const { slot, letters } = missing(me, mind.plan.slice(0, mind.typed)) ?? { slot: 0, letters: me.chunks[0]! };
  return { ...input, slot, letters };
}
