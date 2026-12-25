import { GENERALS } from '../data/generals.ts';
import { COMMON_LINES, OWN_LINES, type Moment } from '../data/voices.ts';
import type { GameEvent, MatchState } from '../sim/types.ts';

export type Bubble = {
  player: number;
  text: string;
  since: number;
  until: number;
  /** Miejsce zgonu. Bez niego dymek idzie za graczem. */
  at: { x: number; y: number } | null;
};

/** Jak często bot się odzywa. Człowiekowi jego generał odpowiada zawsze. */
const CHANCE: Record<Moment, number> = {
  start: 0.4, kill: 0.8, miss: 0.5, die: 0.8, self: 1, tackle: 0.35, knocked: 0.6, back: 0.35, empty: 0, win: 1,
};
/** Tyle czasu ma strzał, żeby w kogoś trafić, zanim strzelec zacznie kląć. */
const MISS_AFTER = 700;

/** Decyduje, który generał co i kiedy wykrzykuje. */
export class Voices {
  bubbles: Bubble[] = [];
  private readonly pending = new Map<number, number>();
  private readonly lastLine = new Map<number, string>();
  private readonly onSay: (bubble: Bubble) => void;

  constructor(onSay: (bubble: Bubble) => void) {
    this.onSay = onSay;
  }

  reset(): void {
    this.bubbles = [];
    this.pending.clear();
  }

  onEvents(events: readonly GameEvent[], state: MatchState, cast: readonly number[], human: number, now: number): void {
    const say = (player: number, moment: Moment, at: Bubble['at'] = null) => {
      if (player === human || Math.random() < CHANCE[moment]) this.say(player, moment, cast, now, at);
    };
    for (const e of events) {
      if (e.type === 'start') for (const p of state.players) say(p.id, 'start');
      if (e.type === 'shot') this.pending.set(e.player, now + MISS_AFTER);
      if (e.type === 'click' && e.player === human) say(human, 'empty');
      if (e.type === 'tackle') say(e.player, 'tackle');
      if (e.type === 'spawn') say(e.player, 'back');
      if (e.type === 'knock') {
        this.pending.delete(e.shooter);
        say(e.victim, 'knocked');
      }
      if (e.type === 'hit') {
        this.pending.delete(e.shooter);
        this.pending.delete(e.victim);
        const at = { x: e.x, y: e.y };
        if (e.shooter === e.victim) say(e.victim, 'self', at);
        else {
          say(e.victim, 'die', at);
          if (state.players[e.shooter]!.alive) say(e.shooter, 'kill');
        }
      }
    }
    for (const [player, when] of this.pending) {
      if (now < when) continue;
      this.pending.delete(player);
      if (state.players[player]!.alive) say(player, 'miss');
    }
    this.bubbles = this.bubbles.filter((b) => b.until > now);
  }

  say(player: number, moment: Moment, cast: readonly number[], now: number, at: Bubble['at'] = null): void {
    const own = OWN_LINES[GENERALS[cast[player]!]!.name]!;
    const lines = moment === 'kill' || moment === 'miss' || moment === 'die' ? own[moment] : COMMON_LINES[moment];
    const fresh = lines.filter((line) => line !== this.lastLine.get(player));
    const text = fresh[Math.floor(Math.random() * fresh.length)]!;
    this.lastLine.set(player, text);
    const bubble = { player, text, since: now, until: now + 1300 + text.length * 32, at };
    this.bubbles = this.bubbles.filter((b) => b.player !== player);
    this.bubbles.push(bubble);
    this.onSay(bubble);
  }
}
