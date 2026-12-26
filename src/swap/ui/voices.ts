import { bubbleTime, spoken } from '../../data/clips.ts';
import { GENERALS, voiceOf } from '../../data/generals.ts';
import { COMMON_LINES, OWN_LINES, type Moment, type OwnMoment } from '../../data/voices.ts';
import type { GameEvent, SwapState } from '../sim/types.ts';

export type Speech = { player: number; text: string; since: number; until: number };

/** Kwestie są wspólne dla całej gry, a część mówi o strzelaniu i zbieraniu czapek. Tu by nie pasowały. */
const ELSEWHERE = /nab[oó]j|nabite|trafi|czap|wychyl|mapę|światełko|do ręki|wróg|jebnąłem|^Jeden|niepotrzebna/i;
const fits = (list: readonly string[] = []) => list.filter((line) => !ELSEWHERE.test(line));
/** Tyle milisekund ciszy mija między jedną kwestią a drugą, kogokolwiek. Nie czeka tylko zwycięzca. */
const QUIET_MS = 8000;
const REMEMBERED = 14;

/**
 * Decyduje, kto co i kiedy mówi. Mówi gracz, więc generał spod czapki, a nie z munduru. Odzywają się tylko w przełomowych
 * chwilach: jeden na starcie, potem gdy padnie albo wyleci prowadzący albo ktoś załatwi się sam, i na koniec zwycięzca.
 */
export class Voices {
  speeches: Speech[] = [];
  private readonly recent: string[] = [];
  private spokeAt = -Infinity;
  /** Punkty sprzed ticku, bo po nokaucie są już inne. */
  private points: number[] = [];
  private readonly onSay: (speech: Speech, general: number) => void;

  constructor(onSay: (speech: Speech, general: number) => void) {
    this.onSay = onSay;
  }

  reset(): void {
    this.speeches = [];
    this.points = [];
    this.spokeAt = -Infinity;
  }

  /** Do wywołania po każdym ticku. */
  onEvents(events: readonly GameEvent[], state: SwapState, cast: readonly number[], human: number, now: number): void {
    this.speeches = this.speeches.filter((s) => s.until > now);
    const say = (player: number, moment: Moment) => {
      if (now - this.spokeAt >= QUIET_MS) this.say(player, moment, cast, now);
    };
    const best = Math.max(1, ...this.points);
    for (const e of events) {
      if (e.type === 'go') say(Math.floor(Math.random() * cast.length), 'start');
      if (e.type !== 'knockout' && e.type !== 'out') continue;
      // Kto wyskoczył sam, nie ma winnego.
      if (e.player < 0 || e.player === e.victim) say(e.victim, 'self');
      else if (this.points[e.victim] === best) {
        // Mówi jeden z dwóch. Człowiek ma pierwszeństwo, bo jego generał mówi do niego.
        if (e.player === human || (e.victim !== human && Math.random() < 0.5)) say(e.player, 'kill');
        else say(e.victim, 'die');
      }
    }
    this.points = state.players.map((p) => p.points);
  }

  say(player: number, moment: Moment, cast: readonly number[], now: number): void {
    const general = GENERALS[cast[player]!]!;
    const voice = voiceOf(general);
    const lists = [fits(OWN_LINES[voice]![moment as OwnMoment]), fits(COMMON_LINES[moment])].map((list) => spoken(voice, list).filter((line) => !this.recent.includes(line)));
    if (Math.random() < 0.4) lists.reverse();
    const fresh = lists.find((list) => list.length);
    // Lepiej zmilczeć niż powtórzyć żart sprzed chwili.
    if (!fresh) return;
    const line = fresh[Math.floor(Math.random() * fresh.length)]!;
    this.recent.push(line);
    if (this.recent.length > REMEMBERED) this.recent.shift();
    const text = general.loud ? line.toUpperCase() : line;
    const speech = { player, text, since: now, until: now + bubbleTime(voice, line, 1300 + text.length * 32) };
    this.speeches = this.speeches.filter((s) => s.player !== player);
    this.speeches.push(speech);
    this.spokeAt = now;
    this.onSay(speech, cast[player]!);
  }
}
