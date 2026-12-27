import type { AnyRules } from './rules.ts';

/** Co wypadło w ostatnich partiach: numery słów, pytań, aren albo tras, osobno dla każdej minigry. */
export type Past = Record<string, number[]>;

const TRIES = 400;

/** Ziarno partii, w której jest najmniej tego, co już niedawno było. Od razu dopisuje do `past`, co z niego wyjdzie. */
export function freshSeed({ create, fresh }: AnyRules, players: number, past: Past, roll: () => number): number {
  let seed = roll();
  if (!fresh) return seed;
  const old = new Set(past[fresh.key]);
  let topics = fresh.topics(create(players, seed));
  let again = topics.filter((topic) => old.has(topic)).length;
  for (let i = 1; i < TRIES && again; i++) {
    const other = roll();
    const found = fresh.topics(create(players, other));
    const repeats = found.filter((topic) => old.has(topic)).length;
    if (repeats < again) [seed, topics, again] = [other, found, repeats];
  }
  past[fresh.key] = [...(past[fresh.key] ?? []), ...topics].slice(-fresh.memory);
  return seed;
}
