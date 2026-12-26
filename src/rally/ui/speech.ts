import { GENERALS, voiceOf } from '../../data/generals.ts';
import { Talk } from '../../ui/talk.ts';
import { linesFor, type Moment } from '../data/voices.ts';
import { placesOf } from '../sim/race.ts';
import type { GameEvent, RallyState } from '../sim/types.ts';

/** Na starcie mówi jeden generał, w trakcie ten, kto wykręcił bączka prowadzącemu, albo sam prowadzący, a na końcu zwycięzca. */
export class Voices {
  private readonly talk = new Talk();
  private readonly onSay: (player: number, text: string) => void;

  constructor(onSay: (player: number, text: string) => void) {
    this.onSay = onSay;
  }

  reset(): void {
    this.talk.reset();
  }

  /** `near` mówi, czy gracza widać. Z daleka i zza pleców nikt nie zagaduje, bo nie byłoby wiadomo, kto to. */
  onEvents(events: readonly GameEvent[], state: RallyState, cast: readonly number[], now: number, near: (player: number) => boolean): void {
    for (const e of events) {
      if (e.type === 'go') this.anyone(state.racers.map((r) => [r.id, 'start']), cast, now, near);
      if ((e.type === 'spin' || e.type === 'knock') && placesOf(state)[e.player] === 1) this.anyone(e.type === 'spin' ? [[e.player, 'spun']] : [[e.by, 'hit'], [e.player, 'spun']], cast, now, near);
      if (e.type === 'wreck') this.anyone(e.by === e.player ? [[e.player, 'spun']] : [[e.by, 'hit'], [e.player, 'spun']], cast, now, near);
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
    if (this.talk.busy(now)) return;
    const general = GENERALS[cast[player]!]!;
    const { own, common } = linesFor(voiceOf(general), moment);
    const text = this.talk.pick(general, own, common, now);
    if (text) this.onSay(player, text);
  }
}
