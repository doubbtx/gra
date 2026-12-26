import { GENERALS, voiceOf } from '../../data/generals.ts';
import { COMMON_LINES, OWN_LINES, type Moment, type OwnMoment } from '../../data/voices.ts';
import { Talk } from '../../ui/talk.ts';
import type { GameEvent, SwapState } from '../sim/types.ts';

/** Kwestie są wspólne dla całej gry, a część mówi o strzelaniu i zbieraniu czapek. Tu by nie pasowały. */
const ELSEWHERE = /nab[oó]j|nabite|trafi|czap|wychyl|mapę|światełko|do ręki|wróg|jebnąłem|^Jeden|niepotrzebna/i;
const fits = (list: readonly string[] = []) => list.filter((line) => !ELSEWHERE.test(line));

/**
 * Decyduje, kto co i kiedy mówi. Mówi gracz, więc generał spod czapki, a nie z munduru. Odzywają się tylko w przełomowych
 * chwilach: jeden na starcie, potem gdy padnie albo wyleci prowadzący albo ktoś załatwi się sam, i na koniec zwycięzca.
 */
export class Voices {
  private readonly talk = new Talk();
  /** Punkty sprzed ticku, bo po nokaucie są już inne. */
  private points: number[] = [];
  private readonly onSay: (player: number, text: string) => void;

  constructor(onSay: (player: number, text: string) => void) {
    this.onSay = onSay;
  }

  reset(): void {
    this.points = [];
    this.talk.reset();
  }

  /** Do wywołania po każdym ticku. */
  onEvents(events: readonly GameEvent[], state: SwapState, cast: readonly number[], human: number, now: number): void {
    const say = (player: number, moment: Moment) => {
      if (!this.talk.busy(now)) this.say(player, moment, cast, now);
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
    const text = this.talk.pick(general, fits(OWN_LINES[voiceOf(general)]![moment as OwnMoment]), fits(COMMON_LINES[moment]), now);
    if (text) this.onSay(player, text);
  }
}
