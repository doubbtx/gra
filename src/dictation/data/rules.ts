import type { Level } from './words.ts';

export const TICKS_PER_SECOND = 60;
const seconds = (s: number) => Math.round(s * TICKS_PER_SECOND);

export type Task = {
  level: Level;
  /** Ile jest czasu na napisanie i ile zostaje, gdy ktoś już napisał. */
  ticks: number;
  rushTicks: number;
  /** Jak długo widać, kto co napisał. */
  revealTicks: number;
  /** Ile razy liczą się punkty. */
  worth: number;
};
const word = (level: Level, time: number): Task => ({ level, ticks: seconds(time), rushTicks: seconds(6), revealTicks: seconds(3.4), worth: 1 });

export const RULES = {
  countdownTicks: seconds(3),
  /** Nowa kartka, zanim padnie słowo. */
  readyTicks: seconds(1),
  tasks: [
    word('medium', 14),
    word('medium', 14),
    word('hard', 15),
    word('hard', 15),
    word('hard', 15),
    word('hard', 15),
    { level: 'sentence', ticks: seconds(34), rushTicks: seconds(12), revealTicks: seconds(6), worth: 2 },
  ] as readonly Task[],
  /** Od tego zadania szczekaczka trzeszczy, a pani Halinka się spieszy. */
  noisy: 3,
  /** Punkty za dobrze napisane słowo, dodatek za brak byka po drodze i dodatek dla najszybszych. Pisownia ma znaczyć więcej niż szybkie palce. */
  right: 2,
  clean: 2,
  fast: [2, 1],
  /** Zacięta maszyna po błędzie. Ze ściągą zacina się na dłużej. */
  jamTicks: seconds(2),
  cribJamTicks: seconds(4),
  /** Kleks dostaje ten, kto napisał pierwszy, i ten, kto jest ostatni w tabeli. Tyle można ich mieć naraz. */
  ink: 2,
  /** Jak długo kleks zasłania kartkę, ile potem jest spokoju i ile razy w jednym zadaniu można oberwać. */
  blotTicks: seconds(3),
  shieldTicks: seconds(1.5),
  blots: 2,
} as const;
