import { bubbleTime, spoken } from '../data/clips.ts';
import { GENERALS, voiceOf } from '../data/generals.ts';
import { COMMON_LINES, OWN_LINES, type Moment, type OwnMoment } from '../data/voices.ts';
import type { GameEvent, MatchState } from '../sim/types.ts';

export type Bubble = {
  player: number;
  text: string;
  since: number;
  until: number;
  /** Miejsce zgonu. Bez niego dymek idzie za graczem. */
  at: { x: number; y: number } | null;
};

/** Tyle milisekund ciszy mija między jedną kwestią a drugą, kogokolwiek. Nie czeka tylko zwycięzca. */
export const QUIET_MS = 8000;
/** Od tylu zdobytych czapek strata stosu jest wydarzeniem. */
const TALL = 4;
/** Jak często generał mówi coś swojego, a nie wspólnego dla wszystkich. */
const OWN_CHANCE = 0.6;
/** Tyle ostatnich kwestii, kogokolwiek, nie może się powtórzyć. */
const REMEMBERED = 14;

/**
 * Decyduje, który generał co i kiedy wykrzykuje. Odzywają się tylko w przełomowych chwilach: jeden na starcie, potem gdy
 * ktoś straci wysoki stos, gdy oberwie prowadzący, gdy ktoś załatwi sam siebie i na koniec zwycięzca.
 */
export class Voices {
  bubbles: Bubble[] = [];
  private readonly recent: string[] = [];
  private readonly onSay: (bubble: Bubble) => void;
  private spokeAt = -Infinity;
  /** Ile kto miał czapek tick wcześniej, bo po trafieniu stos już leży na ziemi. */
  private stacks: number[] = [];

  constructor(onSay: (bubble: Bubble) => void) {
    this.onSay = onSay;
  }

  reset(): void {
    this.bubbles = [];
    this.stacks = [];
    this.spokeAt = -Infinity;
  }

  /** Do wywołania po każdym ticku. */
  onEvents(events: readonly GameEvent[], state: MatchState, cast: readonly number[], human: number, now: number): void {
    const say = (player: number, moment: Moment, at: Bubble['at'] = null) => {
      if (now - this.spokeAt >= QUIET_MS) this.say(player, moment, cast, now, at);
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
    this.bubbles = this.bubbles.filter((b) => b.until > now);
  }

  say(player: number, moment: Moment, cast: readonly number[], now: number, at: Bubble['at'] = null): void {
    const general = GENERALS[cast[player]!]!;
    const voice = voiceOf(general);
    const own = OWN_LINES[voice]![moment as OwnMoment];
    // Mówi tylko to, co ma nagrane swoim głosem.
    const lists = [own ?? [], COMMON_LINES[moment]].map((list) => spoken(voice, list).filter((line) => !this.recent.includes(line)));
    if (Math.random() >= OWN_CHANCE) lists.reverse();
    const fresh = lists.find((list) => list.length);
    // Lepiej zmilczeć niż powtórzyć żart sprzed chwili.
    if (!fresh) return;
    const line = fresh[Math.floor(Math.random() * fresh.length)]!;
    this.recent.push(line);
    if (this.recent.length > REMEMBERED) this.recent.shift();
    const text = general.loud ? line.toUpperCase() : line;
    const bubble = { player, text, since: now, until: now + bubbleTime(voice, line, 1300 + text.length * 32), at };
    this.bubbles = this.bubbles.filter((b) => b.player !== player);
    this.bubbles.push(bubble);
    this.spokeAt = now;
    this.onSay(bubble);
  }
}
