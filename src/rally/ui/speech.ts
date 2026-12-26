import { bubbleTime, spoken } from '../../data/clips.ts';
import { GENERALS, voiceOf } from '../../data/generals.ts';
import { linesFor, type Moment } from '../data/voices.ts';
import { placesOf } from '../sim/race.ts';
import type { GameEvent, RallyState } from '../sim/types.ts';

export type Speech = { player: number; text: string; since: number; until: number };

/** Generałowie odzywają się tylko w przełomowych chwilach. Tyle milisekund ciszy mija między jedną kwestią a drugą. */
const QUIET_MS = 8000;
const REMEMBERED = 10;

/** Na starcie mówi jeden generał, w trakcie ten, kto wykręcił bączka prowadzącemu, albo sam prowadzący, a na końcu zwycięzca. */
export class Voices {
  speeches: Speech[] = [];
  private readonly recent: string[] = [];
  private readonly onSay: (speech: Speech) => void;
  private spokeAt = -Infinity;

  constructor(onSay: (speech: Speech) => void) {
    this.onSay = onSay;
  }

  reset(): void {
    this.speeches = [];
    this.spokeAt = -Infinity;
  }

  /** `near` mówi, czy gracza widać. Z daleka i zza pleców nikt nie zagaduje, bo nie byłoby wiadomo, kto to. */
  onEvents(events: readonly GameEvent[], state: RallyState, cast: readonly number[], now: number, near: (player: number) => boolean): void {
    this.speeches = this.speeches.filter((s) => s.until > now);
    for (const e of events) {
      if (e.type === 'go') this.anyone(state.racers.map((r) => [r.id, 'start']), cast, now, near);
      if (e.type === 'spin' && placesOf(state)[e.player] === 1) this.anyone(e.by === e.player ? [[e.player, 'spun']] : [[e.by, 'hit'], [e.player, 'spun']], cast, now, near);
      if (e.type !== 'over') continue;
      this.reset();
      this.say(placesOf(state).indexOf(1), 'win', cast, now);
    }
  }

  private anyone(who: readonly (readonly [player: number, moment: Moment])[], cast: readonly number[], now: number, near: (player: number) => boolean): void {
    const seen = who.filter(([player]) => near(player));
    const [player, moment] = seen[Math.floor(Math.random() * seen.length)] ?? [];
    if (player !== undefined) this.say(player, moment!, cast, now);
  }

  private say(player: number, moment: Moment, cast: readonly number[], now: number): void {
    if (now - this.spokeAt < QUIET_MS) return;
    const general = GENERALS[cast[player]!]!;
    const voice = voiceOf(general);
    const { own, common } = linesFor(voice, moment);
    const lists = [own, common].map((list) => spoken(voice, list).filter((line) => !this.recent.includes(line)));
    if (Math.random() < 0.4) lists.reverse();
    const fresh = lists.find((list) => list.length);
    if (!fresh) return;
    const line = fresh[Math.floor(Math.random() * fresh.length)]!;
    this.recent.push(line);
    if (this.recent.length > REMEMBERED) this.recent.shift();
    const text = general.loud ? line.toUpperCase() : line;
    const speech = { player, text, since: now, until: now + (moment === 'win' ? 6000 : bubbleTime(voice, line, 1300 + text.length * 32)) };
    this.speeches = [speech];
    this.spokeAt = now;
    this.onSay(speech);
  }
}
