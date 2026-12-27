import { nextRandom } from '../../sim/rng.ts';
import { BOOZE, KILOS, RULES, SOCKS, TRAP } from '../data/rules.ts';
import { canChoose, IDLE_INPUT, isOut, NOBODY, rattles, ratesOf, turnOf, weightOf } from './smuggle.ts';
import type { Input, SmuggleState } from './types.ts';

type Range = readonly [min: number, max: number];
export type BotSkill = { noise: number; memory: number; scale: number; habit: number; pack: Range; choose: Range; dog: number };

/** Nawyk bota, w złotych dokładanych do każdej możliwości. Dzięki temu po kilku kursach wiadomo, kto jaki jest. */
type Habit = readonly [socks: number, booze: number, trap: number, open: number];
const HABITS: readonly Habit[] = [
  [0, 34, -8, 0], // przemytnik
  [0, -8, 34, 0], // myśliwy
  [28, 0, 0, -10], // porządny
  [0, 6, 6, 22], // wścibski
  [6, 14, 0, -22], // ostrożny z cudzym
];

export type BotMind = { skill: BotSkill; rng: number; habit: number; key: string; at: number; pick: number; dog: number };

const between = (mind: BotMind, [min, max]: Range): number => min + Math.floor(nextRandom(mind) * (max - min));

export function createBot(skill: BotSkill, seed: number): BotMind {
  const mind: BotMind = { skill, rng: seed | 0, habit: 0, key: '', at: 0, pick: -1, dog: -1 };
  mind.habit = Math.floor(nextRandom(mind) * HABITS.length);
  return mind;
}

/** Jak często ktoś woził bimber i podpuchę, wygładzone o to, co wozi się zwykle. */
function pastOf(state: SmuggleState, player: number, memory: number): { booze: number; trap: number } {
  const past = state.phase === 'reveal' ? [] : state.players[player]!.history;
  const count = (item: number) => past.filter((x) => x === item).length * memory;
  const all = past.length * memory + 2.4;
  return { booze: (count(BOOZE) + 0.85) / all, trap: (count(TRAP) + 0.85) / all };
}

/** Jak bardzo waga pasuje do rzeczy: 1 to przeciętnie. Kto nie umie patrzeć na wagę, dla tego każda pasuje podobnie. */
function fit(item: number, kilos: number, scale: number): number {
  const ways = Math.max(0.4, 6 - Math.abs(kilos - KILOS[item]! - 7));
  return 1 + (ways / 3.3 - 1) * scale;
}

/** Szansa, że to, co brzęczy, to bimber. Rozkaz dnia zachęca wszystkich do tego samego. */
function boozeOdds(state: SmuggleState, player: number, { memory, scale }: BotSkill, kilos = weightOf(state.players[player]!)): number {
  const rates = ratesOf(state);
  const past = pastOf(state, player, memory);
  const booze = past.booze * (rates.booze / 70) * fit(BOOZE, kilos, scale);
  const trap = past.trap * (rates.trap / 30) * fit(TRAP, kilos, scale);
  const plain = rates.loud ? 0 : Math.max(0, 1 - past.booze - past.trap) * fit(SOCKS, kilos, scale);
  return booze / (booze + trap + plain);
}

/** Ile osób otworzy przeciętną walizkę, która brzęczy, a gdy nie słychać żadnej, to po prostu przeciętną. */
function crowd(state: SmuggleState): number {
  const { loud, lazy } = ratesOf(state);
  return (loud ? 0.85 : 0.5) + (lazy ? 0.35 : 0);
}

function packing(mind: BotMind, state: SmuggleState, id: number): number {
  const rates = ratesOf(state);
  const { scale, noise, habit } = mind.skill;
  const { kilos } = state.players[id]!;
  // Ile osób tu zajrzy: ciężka walizka kusi, tak samo jak ktoś, kto ciągle wozi bimber. Podpuchę mijają.
  const eyes = (item: number) => crowd(state) * (1 + scale * (1.9 * boozeOdds(state, id, mind.skill, kilos[item]) - 0.85));
  const few = eyes(BOOZE);
  const alone = 1 / (1 + few + (few * few) / 2 + (few * few * few) / 6);
  const worth = [rates.socks, rates.booze * alone, rates.trap * eyes(TRAP)];
  const bias = HABITS[mind.habit]!;
  let best = SOCKS;
  let top = -Infinity;
  for (const item of [SOCKS, BOOZE, TRAP]) {
    const value = worth[item]! + bias[item]! * habit * (rates.booze / 70) + (nextRandom(mind) - 0.5) * 2 * noise;
    if (value > top) [best, top] = [item, value];
  }
  return best;
}

/** Wybiera cudzą walizkę. `known` to walizka, którą obwąchał pies. */
function choosing(mind: BotMind, state: SmuggleState, id: number): { pick: number; unsure: boolean } {
  const rates = ratesOf(state);
  const { memory, noise, habit } = mind.skill;
  const me = state.players[id]!;
  const others = crowd(state) * 1.1;
  let pick = NOBODY;
  let top = -rates.lazy;
  let unsure = true;
  state.players.forEach((p, whom) => {
    if (whom === id || (rates.loud && !rattles(state, whom))) return;
    const sniffed = me.sniff === whom;
    const odds = sniffed ? Number(p.item === BOOZE) : boozeOdds(state, whom, mind.skill);
    const trap = sniffed ? Number(p.item === TRAP) : rates.loud ? 1 - odds : pastOf(state, whom, memory).trap;
    // Pewny bimber jest wart tyle samo, ilu by się na niego nie rzuciło, bo i tak coś z niego będzie.
    const value = (odds * rates.booze) / (1 + others * odds) - trap * rates.trap + (sniffed ? 0 : HABITS[mind.habit]![3] * habit + (nextRandom(mind) - 0.5) * 2 * noise);
    if (value > top) [pick, top, unsure] = [whom, value, !sniffed];
  });
  return { pick, unsure };
}

export function botInput(mind: BotMind, state: SmuggleState, id: number): Input {
  const me = state.players[id]!;
  const turn = turnOf(state);
  const idle = { ...IDLE_INPUT, turn };
  if (isOut(state, me)) return idle;
  if (state.phase === 'pack') {
    const key = `p${state.round}`;
    if (mind.key !== key) {
      mind.key = key;
      mind.at = state.tick + between(mind, mind.skill.pack);
      mind.pick = packing(mind, state, id);
    }
    return me.item < 0 && state.tick >= mind.at ? { ...idle, item: mind.pick, pack: true } : idle;
  }
  if (!canChoose(state)) return idle;
  const key = `c${state.round}/${me.sniff}`;
  if (mind.key !== key) {
    mind.key = key;
    mind.at = state.tick + (me.sniff < 0 ? between(mind, mind.skill.choose) : 50);
    const { pick, unsure } = choosing(mind, state, id);
    mind.pick = pick;
    // Psa szkoda na byle co, ale w ostatnich kursach nie ma już na co czekać.
    const eager = mind.skill.dog + (state.round >= RULES.rounds - 2 ? 0.45 : 0);
    mind.dog = me.dogs > 0 && unsure && pick !== NOBODY && nextRandom(mind) < eager ? pick : -1;
    // Pies pokazał, że to nie to, więc szukać dalej nie ma kiedy.
  }
  if (mind.dog >= 0 && me.dogs > 0 && state.tick >= mind.at) return { ...idle, nose: mind.dog, sniff: true };
  return me.open < 0 && state.tick >= mind.at ? { ...idle, whom: mind.pick, open: true } : idle;
}
