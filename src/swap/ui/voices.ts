import { bubbleTime, spoken } from '../../data/clips.ts';
import { GENERALS } from '../../data/generals.ts';
import { COMMON_LINES, OWN_LINES, type Moment, type OwnMoment } from '../../data/voices.ts';
import type { GameEvent } from '../sim/types.ts';

export type Speech = { player: number; text: string; since: number; until: number };

/** Kwestie są wspólne dla całej gry, a część mówi o strzelaniu i zbieraniu czapek. Tu by nie pasowały. */
const ELSEWHERE = /nab[oó]j|nabite|trafi|czap|wychyl|mapę|światełko|do ręki|wróg|jebnąłem|^Jeden|niepotrzebna/i;
const fits = (list: readonly string[] = []) => list.filter((line) => !ELSEWHERE.test(line));
/** Jak często bot się odzywa. Człowiekowi jego generał odpowiada częściej. */
const CHANCE: Partial<Record<Moment, number>> = { start: 0.25, kill: 0.45, die: 0.4, back: 0.3, tackle: 0.04, self: 1, win: 1 };
const REMEMBERED = 14;
/** Więcej dymków naraz zasłoniłoby parkiet. */
const AT_ONCE = 2;

/** Decyduje, kto co i kiedy mówi. Mówi gracz, więc generał spod czapki, a nie z munduru. */
export class Voices {
  speeches: Speech[] = [];
  private readonly recent: string[] = [];
  private readonly onSay: (speech: Speech, general: number) => void;

  constructor(onSay: (speech: Speech, general: number) => void) {
    this.onSay = onSay;
  }

  reset(): void {
    this.speeches = [];
  }

  onEvents(events: readonly GameEvent[], playerIn: (body: number) => number, cast: readonly number[], human: number, now: number): void {
    this.speeches = this.speeches.filter((s) => s.until > now);
    const maybe = (player: number, moment: Moment) => {
      const mine = player === human;
      if (Math.random() < CHANCE[moment]! * (mine ? 2 : 1) && (mine || this.speeches.length < AT_ONCE)) this.say(player, moment, cast, now);
    };
    for (const e of events) {
      if (e.type === 'go') cast.forEach((_, id) => maybe(id, 'start'));
      if (e.type === 'stand') maybe(playerIn(e.body), 'back');
      if (e.type === 'hit' && e.player !== e.victim) maybe(e.player, 'tackle');
      if (e.type !== 'knockout') continue;
      if (e.player === e.victim) maybe(e.victim, 'self');
      else {
        maybe(e.victim, 'die');
        maybe(e.player, 'kill');
      }
    }
  }

  say(player: number, moment: Moment, cast: readonly number[], now: number): void {
    const general = GENERALS[cast[player]!]!;
    const lists = [fits(OWN_LINES[general.name]![moment as OwnMoment]), fits(COMMON_LINES[moment])].map((list) => spoken(general.name, list).filter((line) => !this.recent.includes(line)));
    if (Math.random() < 0.4) lists.reverse();
    const fresh = lists.find((list) => list.length);
    // Lepiej zmilczeć niż powtórzyć żart sprzed chwili.
    if (!fresh) return;
    const line = fresh[Math.floor(Math.random() * fresh.length)]!;
    this.recent.push(line);
    if (this.recent.length > REMEMBERED) this.recent.shift();
    const text = general.loud ? line.toUpperCase() : line;
    const speech = { player, text, since: now, until: now + bubbleTime(general.name, line, 1300 + text.length * 32) };
    this.speeches = this.speeches.filter((s) => s.player !== player);
    this.speeches.push(speech);
    this.onSay(speech, cast[player]!);
  }
}
