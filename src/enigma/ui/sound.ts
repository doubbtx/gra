import { Synth } from '../../ui/synth.ts';
import { TICKS_PER_SECOND } from '../data/rules.ts';
import { cipherOf, placesOf, victimsOf } from '../sim/enigma.ts';
import type { EnigmaState, GameEvent } from '../sim/types.ts';

/** Dźwięki Enigmy. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_bunker';
  protected override readonly ground = 'step_concrete';

  onEvents(events: readonly GameEvent[], human: number, state: EnigmaState): void {
    const pan = (player: number) => (player / Math.max(1, state.players.length - 1)) * 1.4 - 0.7;
    for (const e of events) {
      if (e.type === 'go') this.opening();
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'cipher' && e.round) this.effect('jingle_round', 0.5);
      if (e.type === 'try') {
        const own = e.player === human;
        this.effect(own ? 'enigma_rotor' : 'enigma_report', own ? 0.8 : 0.22, { pan: pan(e.player) });
        // Im więcej liter na swoim miejscu, tym wyżej brzęczy maszyna. Cudzej nie słychać, bo mogłaby zdradzić kłamstwo.
        if (own && e.placed < cipherOf(state).places) this.tone({ from: 300 + e.placed * 110, time: 0.14, type: 'square', volume: 0.12 });
      }
      if (e.type === 'cracked') {
        const own = e.player === human;
        this.effect('enigma_crack', own ? 0.9 : 0.5, { pan: pan(e.player) });
        if (own) this.effect('jingle_round', 0.6, { delay: 0.5 });
      }
      if (e.type === 'reveal') this.effect('drum_roll', 0.35);
      if (e.type === 'lies' && e.count) {
        this.effect('enigma_nose', 0.7);
        const fooled = state.players.flatMap((_, id) => victimsOf(state, id));
        if (fooled.length) this.effect('enigma_smoke', fooled.includes(human) ? 0.9 : 0.4, { delay: 0.3 });
      }
      if (e.type === 'points' && state.players[human]!.gained) this.effect('coins', 0.7);
    }
  }

  /** Wciśnięty klawisz maszyny. */
  key(): void {
    this.effect('enigma_key', 0.6, { wet: 0.03 });
  }

  /** Ostatnie sekundy na złamanie szyfru. */
  hurry(state: EnigmaState): void {
    const left = state.phaseEndsAt - state.tick;
    if (state.phase === 'crack' && left > 0 && left <= 10 * TICKS_PER_SECOND && left % TICKS_PER_SECOND === 0) this.tick(left === TICKS_PER_SECOND);
  }
}
