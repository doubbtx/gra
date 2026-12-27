import { TYPES } from '../data/parts.ts';
import { BULLET, isWhole, typeOf } from '../sim/assembly.ts';
import type { AssemblyState, Bench } from '../sim/types.ts';

/** Co zrobić z tym, co jest w ręku: włożyć, obrócić albo najpierw włożyć (`first`) lub zdjąć (`off`) coś innego, rodzaju `type`. */
export type Advice = { kind: 'put' | 'turn' | 'first' | 'off'; type: number };
export type Step = { type: number; state: 'done' | 'ready' | 'later' };

const byPlace = (a: number, b: number): number => TYPES[a]!.stack - TYPES[b]!.stack || TYPES[a]!.level - TYPES[b]!.level;
/** Rodzaje części w tej broni po kolei, w jakiej mogą wchodzić: z każdej strony od środka. */
const typesOf = (state: Pick<AssemblyState, 'parts' | 'size'>): number[] => state.parts.slice(0, state.size).map((part) => part.type).sort(byPlace);

/** Lista części broni i co z nich już siedzi. Nie zdradza, że siedzi część z innej broni. */
export function stepsOf(state: Pick<AssemblyState, 'parts' | 'size'>, bench: Bench): Step[] {
  const on = bench.on.map((i) => state.parts[i]!.type);
  return typesOf(state).map((type, i, all) => {
    const done = on.includes(type);
    const waits = all.slice(0, i).some((below) => TYPES[below]!.stack === TYPES[type]!.stack && !on.includes(below));
    return { type, state: done ? 'done' : waits ? 'later' : 'ready' };
  });
}

export function adviceFor(state: Pick<AssemblyState, 'parts' | 'size'>, bench: Bench): Advice | null {
  const { held } = bench;
  if (held < 0) return null;
  const missing = stepsOf(state, bench).filter((step) => step.state !== 'done');
  if (held === BULLET) return isWhole(state, bench) ? { kind: 'put', type: -1 } : { kind: 'first', type: missing[0]?.type ?? -1 };
  const { type } = state.parts[held]!;
  const { stack, level } = TYPES[type]!;
  const over = bench.on.map((i) => typeOf(state.parts[i]!)).filter((other) => other.stack === stack && other.level >= level).sort((a, b) => b.level - a.level)[0];
  if (over) return { kind: 'off', type: TYPES.indexOf(over) };
  const under = missing.find((step) => TYPES[step.type]!.stack === stack && TYPES[step.type]!.level < level);
  if (under) return { kind: 'first', type: under.type };
  return { kind: bench.turns[held] ? 'turn' : 'put', type };
}
