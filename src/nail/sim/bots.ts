import { nextRandom } from '../../sim/rng.ts';
import { type BotSkill, HABITS } from '../data/bots.ts';
import { RULES } from '../data/rules.ts';
import { canFist, canPick, IDLE_INPUT, leanOf, nailOf, needs, sinceGo } from './nail.ts';
import type { Input, NailState } from './types.ts';

export type BotMind = {
  rng: number;
  skill: BotSkill;
  /** Gwóźdź, o którym myśli. */
  nail: number;
  /** Tick, w którym da się nabrać na fałszywy ruch. */
  jumpAt: number;
  /** Milisekunda następnego uderzenia i który to gwóźdź. */
  at: number;
  side: number;
  fistAt: number;
  pickAt: number;
  /** Fałszywe ruchy i pięści, na które już nie zareagował. */
  seen: number;
};

const NEVER = 1_000_000;
export const createBot = (skill: BotSkill, seed: number): BotMind => ({ rng: seed, skill, nail: -1, jumpAt: NEVER, at: -1, side: 0, fistAt: NEVER, pickAt: 0, seen: -1 });

/** Rozrzut mniej więcej jak u ludzi: najczęściej blisko średniej, od -1 do 1. */
const wobble = (mind: BotMind): number => (nextRandom(mind) + nextRandom(mind) + nextRandom(mind)) / 1.5 - 1;
const react = (mind: BotMind, extra = 0): number => Math.round(Math.max(RULES.human + 20, mind.skill.react + extra + wobble(mind) * mind.skill.spread * 1.8));

export function botInput(mind: BotMind, state: NailState, id: number): Input {
  const { skill } = mind;
  const p = state.players[id]!;
  if (skill.way === 'idle' || state.phase === 'over') return IDLE_INPUT;
  const nail = nailOf(state);
  if (state.phase === 'score') return p.picks ? choose(mind, state, id) : IDLE_INPUT;
  if (p.done || state.phase === 'show') return IDLE_INPUT;
  const now = sinceGo(state);
  if (mind.nail !== state.nail) {
    Object.assign(mind, { nail: state.nail, jumpAt: NEVER, at: -1, side: nail.side, fistAt: NEVER, seen: -1 });
    if (skill.fists && p.fists && nextRandom(mind) < HABITS.fist) mind.fistAt = state.phaseAt + 20 + Math.floor(nextRandom(mind) * 110);
    if (skill.way === 'guesser') mind.at = Math.round(wobble(mind) * 1400);
  }
  if (skill.way === 'masher') return state.tick % 9 ? IDLE_INPUT : { ...IDLE_INPUT, hit: true, side: state.tick % 2, ms: Math.round(now) };
  if (state.tick >= mind.fistAt && canFist(state, id)) {
    mind.fistAt = NEVER;
    return { ...IDLE_INPUT, fist: true };
  }
  if (state.phase === 'wait') {
    if (skill.way === 'guesser' && now >= mind.at && nail.kind !== 'knock') return hit(0, now);
    // Każdy fałszywy ruch to jedna okazja, żeby się nabrać.
    const since = state.tick - state.phaseAt;
    const slam = state.slam.by !== id && state.slam.at === state.tick - 1;
    if (slam || nail.fakes.some(([at]) => at === since)) if (nextRandom(mind) < skill.jumpy) mind.jumpAt = state.tick + Math.round((react(mind) * 60) / 1000);
    return state.tick >= mind.jumpAt ? hit(nail.kind === 'pair' ? Math.floor(nextRandom(mind) * 2) : 0, now) : IDLE_INPUT;
  }
  if (skill.way === 'guesser' && nail.kind !== 'knock') {
    if (mind.at < 0) mind.at = Math.round(nextRandom(mind) * 400);
  } else if (mind.at < 0) mind.at = first(mind, state, id);
  if (now < mind.at) return IDLE_INPUT;
  const order = hit(mind.side, mind.at);
  mind.at = following(mind, state, id, mind.at);
  return order;
}

const hit = (side: number, ms: number): Input => ({ ...IDLE_INPUT, hit: true, side, ms: Math.round(ms) });

/** Kiedy uderzy pierwszy raz po sygnale. */
function first(mind: BotMind, state: NailState, id: number): number {
  const nail = nailOf(state);
  const { trouble } = state.players[id]!;
  const extra = trouble === 2 ? HABITS.elbow : trouble === 3 ? HABITS.steam : 0;
  if (nail.kind === 'knock') return Math.round(nail.beat * 3 + wobble(mind) * mind.skill.feel * 1.8 + extra * 0.5 * wobble(mind));
  // Śrubę widać dopiero po chwili, więc czasem ręka jest szybsza.
  if (nail.kind === 'screw') return nextRandom(mind) < mind.skill.jumpy * 3 ? react(mind) : NEVER;
  if (nail.kind !== 'pair') return react(mind, extra);
  if (nextRandom(mind) < mind.skill.jumpy * HABITS.wrong) mind.side = 1 - nail.side;
  return react(mind, extra + HABITS.choice);
}

/** Kiedy uderzy następny raz. */
function following(mind: BotMind, state: NailState, id: number, last: number): number {
  const nail = nailOf(state);
  const p = state.players[id]!;
  if (nail.kind === 'bent') {
    // Czeka, aż gwóźdź przejdzie przez pion, najwcześniej po ćwierci sekundy od ostatniego uderzenia.
    const start = p.first < 0 ? last : p.first;
    let at = last + 240 + Math.floor(nextRandom(mind) * 60);
    while (Math.abs(leanOf(at - start)) > 0.06) at += 10;
    return Math.round(at + wobble(mind) * mind.skill.feel * 1.5);
  }
  if (nail.kind === 'long') {
    let at = Math.max(last + HABITS.beat + Math.floor(nextRandom(mind) * 40), p.lock + 60);
    for (const [from, to] of nail.backs)
      // Zobaczyć rękę trzeba, zanim dojdzie do gwoździa. Kto się zagapi, uderza jeszcze raz.
      if (at >= from && at < to && nextRandom(mind) > mind.skill.jumpy * 2.5) at = to + Math.round(react(mind) * 0.6);
    return at;
  }
  return p.hits + 1 < needs(nail.kind, p) ? last + RULES.gap + 20 + Math.floor(nextRandom(mind) * 50) : NEVER;
}

function choose(mind: BotMind, state: NailState, id: number): Input {
  if (mind.skill.aims === 'nobody') return IDLE_INPUT;
  if (mind.pickAt < state.phaseAt) mind.pickAt = state.phaseAt + 40 + Math.floor(nextRandom(mind) * 60);
  if (state.tick < mind.pickAt) return IDLE_INPUT;
  const open = state.players.map((_, other) => other).filter((other) => canPick(state, id, other));
  if (!open.length) return IDLE_INPUT;
  const best = Math.max(...open.map((other) => state.players[other]!.points));
  const aims = mind.skill.aims === 'leader' ? open.filter((other) => state.players[other]!.points === best) : open;
  return { ...IDLE_INPUT, pick: true, whom: aims[Math.floor(nextRandom(mind) * aims.length)]! };
}
