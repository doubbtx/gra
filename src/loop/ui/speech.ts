import { GENERALS, voiceOf } from '../../data/generals.ts';
import { Talk } from '../../ui/talk.ts';
import { linesFor, type Moment } from '../data/voices.ts';
import { placesOf } from '../sim/loop.ts';
import type { GameEvent, LoopState } from '../sim/types.ts';

/** Na początku zmiany mówi jeden generał, w trakcie ten, komu ktoś wytrącił albo ukradł ciężką skrzynię, a na końcu zwycięzca. */
export class Voices {
  private readonly talk = new Talk();
  private readonly onSay: (player: number, text: string) => void;

  constructor(onSay: (player: number, text: string) => void) {
    this.onSay = onSay;
  }

  reset(): void {
    this.talk.reset();
  }

  onEvents(events: readonly GameEvent[], state: LoopState, cast: readonly number[], now: number): void {
    for (const e of events) {
      if (e.type === 'go') this.say(Math.floor(Math.random() * cast.length), e.round ? 'again' : 'start', cast, now);
      if (e.type === 'shoved' && e.crate >= 0 && state.crates[e.crate]!.kind === 'heavy') {
        const victim = state.actors[e.victim]!;
        if (victim.tape < 0) this.say(victim.owner, 'lost', cast, now);
      }
      if (e.type === 'steal' && state.crates[e.crate]!.kind === 'heavy') this.say(e.victim, 'lost', cast, now);
      if (e.type !== 'over') continue;
      this.reset();
      this.say(placesOf(state).indexOf(1), 'win', cast, now);
    }
  }

  private say(player: number, moment: Moment, cast: readonly number[], now: number): void {
    if (this.talk.busy(now)) return;
    const general = GENERALS[cast[player]!]!;
    const { own, common } = linesFor(voiceOf(general), moment);
    const text = this.talk.pick(general, own, common, now);
    if (text) this.onSay(player, text);
  }
}
