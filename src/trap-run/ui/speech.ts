import { GENERALS, voiceOf } from '../../data/generals.ts';
import { Talk } from '../../ui/talk.ts';
import { linesFor, type Moment } from '../data/voices.ts';
import { results } from '../sim/race.ts';
import type { GameEvent, Player, RunState } from '../sim/types.ts';

/** Czy biegnie pierwszy, a nikt jeszcze nie dobiegł. */
const leads = (runner: Player, state: RunState) => state.stormAt < 0 && state.players.every((p) => p.side === 'tower' || p.x <= runner.x);

/**
 * Generałowie odzywają się tylko w przełomowych chwilach: na starcie jeden, potem gdy wpadnie prowadzący, gdy jedna pułapka
 * łapie kolejnego albo gdy ktoś leci z wieży, a na koniec zwycięzca.
 */
export class Voices {
  private readonly talk = new Talk();
  private readonly onSay: (player: number, text: string) => void;

  constructor(onSay: (player: number, text: string) => void) {
    this.onSay = onSay;
  }

  reset(): void {
    this.talk.reset();
  }

  /** Do wywołania po każdym ticku. `hears` mówi, czy gracza słychać: kto jest za daleko, ten milczy. */
  onEvents(events: readonly GameEvent[], state: RunState, cast: readonly number[], now: number, hears: (player: number) => boolean): void {
    const say = (player: number, moment: Moment) => {
      if (!this.talk.busy(now) && hears(player)) this.say(player, moment, cast, now);
    };
    for (const e of events) {
      if (e.type === 'go' && e.round === 0) say(Math.floor(Math.random() * state.players.length), 'start');
      if (e.type === 'caught') {
        const victim = state.players[e.victim]!;
        const catches = state.traps[e.trap]!.caught.length;
        if (leads(victim, state)) say(e.victim, `caught-${e.kind}`);
        else if (catches > 1) say(e.owner, `got-${e.kind}`);
      }
      if (e.type === 'ditch' && leads(state.players[e.player]!, state)) say(e.player, 'own');
      if ((e.type === 'thrown' && e.player >= 0) || e.type === 'downed') say(e.player, 'threw');
      if (e.type === 'over') this.say(results(state).places.indexOf(1), 'win', cast, now);
    }
  }

  private say(player: number, moment: Moment, cast: readonly number[], now: number): void {
    const general = GENERALS[cast[player]!]!;
    const { own, common } = linesFor(voiceOf(general), moment);
    const text = this.talk.pick(general, own, common, now);
    if (text) this.onSay(player, text);
  }
}
