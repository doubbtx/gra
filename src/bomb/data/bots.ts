import type { Difficulty } from '../../data/bots.ts';
import type { Kind } from './rules.ts';

export type BotSkill = {
  /** Mnożnik czasu na przeczytanie strony i zrobienie klapki. */
  pace: number;
  /** Jak często wychodzi mu nie to, co trzeba. */
  slips: number;
  /** Komu robi psikusy: prowadzącemu, komukolwiek albo nikomu. */
  pranks: 'leader' | 'anyone' | 'nobody';
  /** Tylko jeden rodzaj psikusa, do pomiaru. */
  only?: number;
  /** `rush` klika byle co, a `idle` nic nie robi. */
  way?: 'rush' | 'idle';
};

export const BOT_SKILLS: Record<Difficulty | 'rush' | 'skim' | 'slow' | 'peaceful' | 'thief' | 'ripper' | 'dimmer' | 'idle', BotSkill> = {
  easy: { pace: 1.75, slips: 0.2, pranks: 'anyone' },
  normal: { pace: 1.25, slips: 0.12, pranks: 'leader' },
  hard: { pace: 1.04, slips: 0.07, pranks: 'leader' },
  rush: { pace: 0.1, slips: 0, pranks: 'anyone', way: 'rush' },
  skim: { pace: 0.8, slips: 0.4, pranks: 'leader' },
  slow: { pace: 2, slips: 0.02, pranks: 'leader' },
  peaceful: { pace: 1, slips: 0.06, pranks: 'nobody' },
  thief: { pace: 1, slips: 0.06, pranks: 'leader', only: 0 },
  ripper: { pace: 1, slips: 0.06, pranks: 'leader', only: 1 },
  dimmer: { pace: 1, slips: 0.06, pranks: 'leader', only: 2 },
  idle: { pace: 1, slips: 0, pranks: 'nobody', way: 'idle' },
};

/** Ile ticków zajmuje klapka: czytanie strony i samo grzebanie. */
export const WORK: Record<Kind, { read: number; hands: number }> = {
  wires: { read: 520, hands: 40 },
  dial: { read: 460, hands: 110 },
  signs: { read: 400, hands: 45 },
  button: { read: 280, hands: 60 },
  levers: { read: 440, hands: 120 },
  crank: { read: 330, hands: 200 },
};

export const HABITS = {
  /** Szukanie strony w spisie treści. */
  search: 130,
  /** Kto już raz czytał tę stronę, robi to szybciej. */
  known: 0.62,
  /** Po ciemku praca idzie tyle razy wolniej. */
  dark: 3,
};
