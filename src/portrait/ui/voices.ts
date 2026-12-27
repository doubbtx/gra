import { GENERALS, voiceOf } from '../../data/generals.ts';
import { COMMON_LINES, OWN_LINES, type OwnMoment } from '../../data/voices.ts';
import { Talk } from '../../ui/talk.ts';

/** Kwestie są wspólne dla całej gry, a część mówi o umieraniu i zbieraniu czapek. Tu by nie pasowały. */
const ELSEWHERE = /nab[oó]j|nabite|czap|wychyl|we mnie|poleżę|zajebali|umiera/i;
const fits = (list: readonly string[] = []) => list.filter((line) => !ELSEWHERE.test(line));

/** Generałowie patrzą i zapamiętują, więc nikt im nie przeszkadza. Na koniec odzywa się zwycięzca. */
export class Voices {
  private readonly talk = new Talk();
  private readonly onSay: (text: string, general: number) => void;

  constructor(onSay: (text: string, general: number) => void) {
    this.onSay = onSay;
  }

  reset(): void {
    this.talk.reset();
  }

  win(general: number, now: number): void {
    const who = GENERALS[general]!;
    const text = this.talk.pick(who, fits(OWN_LINES[voiceOf(who)]?.['win' as OwnMoment]), fits(COMMON_LINES.win), now);
    if (text) this.onSay(text, general);
  }
}
