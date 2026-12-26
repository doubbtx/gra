import { GENERALS, voiceOf } from '../data/generals.ts';
import { COMMON_LINES, OWN_LINES, type Moment, type OwnMoment } from '../data/voices.ts';
import type { GameEvent, MatchState } from '../sim/types.ts';
import { Talk } from './talk.ts';

type Place = { x: number; y: number };

/** Od tylu zdobytych czapek strata stosu jest wydarzeniem. */
const TALL = 4;

/**
 * Decyduje, który generał co i kiedy wykrzykuje. Odzywają się tylko w przełomowych chwilach: jeden na starcie, potem gdy
 * ktoś straci wysoki stos, gdy oberwie prowadzący, gdy ktoś załatwi sam siebie i na koniec zwycięzca.
 */
export class Voices {
  private readonly talk = new Talk();
  /** `at` to miejsce zgonu. Bez niego głos idzie za graczem. */
  private readonly onSay: (player: number, text: string, at: Place | null) => void;
  /** Ile kto miał czapek tick wcześniej, bo po trafieniu stos już leży na ziemi. */
  private stacks: number[] = [];

  constructor(onSay: (player: number, text: string, at: Place | null) => void) {
    this.onSay = onSay;
  }

  reset(): void {
    this.stacks = [];
    this.talk.reset();
  }

  /** Do wywołania po każdym ticku. */
  onEvents(events: readonly GameEvent[], state: MatchState, cast: readonly number[], human: number, now: number): void {
    const say = (player: number, moment: Moment, at: Place | null = null) => {
      if (!this.talk.busy(now)) this.say(player, moment, cast, now, at);
    };
    const tallest = Math.max(1, ...this.stacks);
    for (const e of events) {
      if (e.type === 'start') say(Math.floor(Math.random() * state.players.length), 'start');
      if (e.type === 'knock' && e.count >= TALL) say(e.victim, 'knocked');
      if (e.type !== 'hit') continue;
      const at = { x: e.x, y: e.y };
      const stack = this.stacks[e.victim] ?? 0;
      if (e.shooter === e.victim) say(e.victim, 'self', at);
      else if (stack >= TALL || stack === tallest) {
        // Mówi jeden z dwóch. Człowiek ma pierwszeństwo, bo jego generał mówi do niego.
        const gloat = state.players[e.shooter]!.alive && (e.shooter === human || (e.victim !== human && Math.random() < 0.5));
        if (gloat) say(e.shooter, 'kill');
        else say(e.victim, 'die', at);
      }
    }
    this.stacks = state.players.map((p) => p.hats.length);
  }

  say(player: number, moment: Moment, cast: readonly number[], now: number, at: Place | null = null): void {
    const general = GENERALS[cast[player]!]!;
    const text = this.talk.pick(general, OWN_LINES[voiceOf(general)]![moment as OwnMoment] ?? [], COMMON_LINES[moment], now);
    if (text) this.onSay(player, text, at);
  }
}
