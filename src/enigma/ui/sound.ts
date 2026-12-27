import { Synth } from '../../ui/synth.ts';
import { PLACES, TICKS_PER_SECOND } from '../data/rules.ts';
import { placesOf, victimsOf } from '../sim/enigma.ts';
import type { EnigmaState, GameEvent } from '../sim/types.ts';

/** Dźwięki Enigmy. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_store';
  protected override readonly ground = 'step_concrete';

  onEvents(events: readonly GameEvent[], human: number, state: EnigmaState): void {
    const pan = (player: number) => (player / Math.max(1, state.players.length - 1)) * 1.4 - 0.7;
    for (const e of events) {
      if (e.type === 'go') this.opening();
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'cipher' && e.round) this.effect('jingle_round', 0.5);
      if (e.type === 'try') {
        const own = e.player === human;
        this.effect('typewriter_return', own ? 0.7 : 0.16, { pan: pan(e.player) });
        // Im więcej liter na swoim miejscu, tym wyżej brzęczy maszyna. Cudzej nie słychać, bo mogłaby zdradzić kłamstwo.
        if (own && e.placed < PLACES) this.tone({ from: 300 + e.placed * 110, time: 0.14, type: 'square', volume: 0.12 });
      }
      if (e.type === 'cracked') {
        const own = e.player === human;
        this.effect(own ? 'jingle_round' : 'shift_bell', own ? 0.8 : 0.45, { pan: pan(e.player) });
      }
      if (e.type === 'reveal') this.effect('drum_roll', 0.35);
      if (e.type === 'lies' && e.count) {
        this.effect('hammer_slam', 0.5, { rate: 1.3 });
        const fooled = state.players.some((_, id) => victimsOf(state, id).includes(human));
        if (fooled) this.effect('soup_splash', 0.6, { delay: 0.25 });
      }
      if (e.type === 'points' && state.players[human]!.gained) this.effect('coins', 0.7);
    }
  }

  /** Ostatnie sekundy na złamanie szyfru. */
  hurry(state: EnigmaState): void {
    const left = state.phaseEndsAt - state.tick;
    if (state.phase === 'crack' && left > 0 && left <= 10 * TICKS_PER_SECOND && left % TICKS_PER_SECOND === 0) this.tick(left === TICKS_PER_SECOND);
  }
}
