import { colorGap, GENERALS, OWN, voiceOf, type General } from '../data/generals.ts';
import { UNIFORMS } from '../wardrobe/data/options.ts';
import { guessAccusative, LIMITS } from '../wardrobe/data/own.ts';
import type { Look } from './messages.ts';

const uniform = (look: Look): string => (typeof look === 'number' ? GENERALS[look]! : look).uniform;
/** Jak daleko temu kolorowi do najbliższego zajętego. */
const room = (color: string, taken: readonly Look[]): number => Math.min(Infinity, ...taken.map((look) => colorGap(color, uniform(look))));
/** Bliższych kolorów nie da się odróżnić na mapie jednym rzutem oka. */
const SAME_COLOR = 70;

/**
 * Generał, w jakim gracz wejdzie do pokoju. Kolor munduru oznacza prowincje, więc nie może się powtórzyć:
 * kto przyszedł później, dostaje inny mundur, a gdy wybrał generała z gry, który jest już zajęty, innego generała.
 * Czapki mogą się powtarzać, bo mają kolor munduru.
 */
export function fitLook(look: Look, taken: readonly Look[]): Look {
  if (room(uniform(look), taken) >= SAME_COLOR) return look;
  if (typeof look === 'number') return freeGenerals(taken)[0] ?? look;
  const best = [...UNIFORMS].sort((a, b) => room(b[0], taken) - room(a[0], taken))[0]!;
  return { ...look, uniform: best[0] } satisfies General;
}

/** Generałowie z gry, których nikt nie ma. Najpierw ci, którzy najmniej przypominają kogoś z pokoju. */
export function freeGenerals(taken: readonly Look[]): number[] {
  return Array.from({ length: OWN }, (_, i) => i)
    .filter((i) => !taken.includes(i))
    .sort((a, b) => room(uniform(b), taken) - room(uniform(a), taken) || a - b);
}

/** Generał podpisany nickiem gracza. Mówi dalej swoim głosem. */
export function named(look: Look, nick: string): General {
  const general = typeof look === 'number' ? GENERALS[look]! : look;
  return { ...general, name: nick, nameAcc: guessAccusative(nick), voice: voiceOf(general) };
}

/** Dwie osoby z tym samym nickiem myliłyby się na każdym pasku, więc druga dostaje numer. */
export function fitNick(nick: string, taken: readonly string[]): string {
  const busy = new Set(taken.map((other) => other.toLowerCase()));
  if (!nick || !busy.has(nick.toLowerCase())) return nick;
  for (let n = 2; ; n++) {
    const next = `${nick.slice(0, LIMITS.name - 1 - String(n).length).trim()} ${n}`;
    if (!busy.has(next.toLowerCase())) return next;
  }
}
