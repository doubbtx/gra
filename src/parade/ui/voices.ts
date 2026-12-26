import { GENERALS, voiceOf } from '../../data/generals.ts';
import { COMMON_LINES, OWN_LINES, type OwnMoment } from '../../data/voices.ts';
import { Talk } from '../../ui/talk.ts';

/** Kwestie są wspólne dla całej gry, a część mówi o strzelaniu, umieraniu i zbieraniu czapek. Tu by nie pasowały. */
const ELSEWHERE = /nab[oó]j|nabite|trafi|czap|wychyl|we mnie|poleżę|zajebali|umiera/i;
const fits = (list: readonly string[] = []) => list.filter((line) => !ELSEWHERE.test(line));

/**
 * Generałowie odzywają się tylko bez przebrania: gdy wpadnie ktoś, kto prowadzi, i na koniec zwycięzca.
 * Ukryty generał milczy, bo głos zdradziłby, gdzie stoi.
 */
export class Voices {
  private readonly talk = new Talk();
  private readonly onSay: (text: string, general: number, recruit: number) => void;

  constructor(onSay: (text: string, general: number, recruit: number) => void) {
    this.onSay = onSay;
  }

  reset(): void {
    this.talk.reset();
  }

  /** `led` mówi, czy złapany prowadził. */
  caught(general: number, recruit: number, led: boolean, now: number): void {
    if (led && !this.talk.busy(now)) this.say(general, recruit, 'die', now);
  }

  say(general: number, recruit: number, moment: 'die' | 'win', now: number): void {
    const who = GENERALS[general]!;
    const text = this.talk.pick(who, fits(OWN_LINES[voiceOf(who)]?.[moment as OwnMoment]), fits(COMMON_LINES[moment]), now);
    if (text) this.onSay(text, general, recruit);
  }
}
