import { bubbleTime, spoken } from '../../data/clips.ts';
import { GENERALS, voiceOf } from '../../data/generals.ts';
import { COMMON_LINES, OWN_LINES, type OwnMoment } from '../../data/voices.ts';

export type Speech = { text: string; recruit: number; since: number; until: number };

/** Kwestie są wspólne dla całej gry, a część mówi o strzelaniu, umieraniu i zbieraniu czapek. Tu by nie pasowały. */
const ELSEWHERE = /nab[oó]j|nabite|trafi|czap|wychyl|we mnie|poleżę|zajebali|umiera/i;
/** Tyle milisekund ciszy mija między jedną kwestią a drugą, kogokolwiek. Nie czeka tylko zwycięzca. */
const QUIET_MS = 8000;
const REMEMBERED = 14;

/**
 * Generałowie odzywają się tylko bez przebrania: gdy wpadnie ktoś, kto prowadzi, i na koniec zwycięzca.
 * Ukryty generał milczy, bo dymek albo głos zdradziłby, gdzie stoi.
 */
export class Voices {
  speeches: Speech[] = [];
  private readonly recent: string[] = [];
  private spokeAt = -Infinity;
  private readonly onSay: (text: string, general: number, recruit: number) => void;

  constructor(onSay: (text: string, general: number, recruit: number) => void) {
    this.onSay = onSay;
  }

  reset(): void {
    this.speeches = [];
    this.spokeAt = -Infinity;
  }

  /** `led` mówi, czy złapany prowadził. */
  caught(general: number, recruit: number, led: boolean, now: number): void {
    if (led && now - this.spokeAt >= QUIET_MS) this.say(general, recruit, 'die', now);
  }

  say(general: number, recruit: number, moment: 'die' | 'win', now: number): void {
    const { loud } = GENERALS[general]!;
    const voice = voiceOf(GENERALS[general]!);
    const lists = [OWN_LINES[voice]?.[moment as OwnMoment] ?? [], COMMON_LINES[moment]].map((list) => spoken(voice, list.filter((line) => !ELSEWHERE.test(line))).filter((line) => !this.recent.includes(line)));
    if (Math.random() < 0.4) lists.reverse();
    const fresh = lists.find((list) => list.length);
    // Lepiej zmilczeć niż powtórzyć żart sprzed chwili.
    if (!fresh) return;
    const line = fresh[Math.floor(Math.random() * fresh.length)]!;
    this.recent.push(line);
    if (this.recent.length > REMEMBERED) this.recent.shift();
    const text = loud ? line.toUpperCase() : line;
    this.speeches = [{ text, recruit, since: now, until: now + bubbleTime(voice, line, 1300 + text.length * 32) }];
    this.spokeAt = now;
    this.onSay(text, general, recruit);
  }
}
