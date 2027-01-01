import { Synth } from '../../ui/synth.ts';
import { inGrace, placesOf } from '../sim/auction.ts';
import type { AuctionState, GameEvent } from '../sim/types.ts';

/** Dźwięki Przetargu: młotek, rosnąca cena i buty. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_depot';
  protected override readonly music = 'music_table';
  private tickAt = 0;

  onEvents(events: readonly GameEvent[], human: number, state: AuctionState): void {
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'show') {
        this.effect('crate_drop', 0.7);
        this.effect('jingle_round', 0.4, { delay: 0.15 });
      }
      if (e.type === 'start') {
        this.effect('gavel', 0.7);
        this.tickAt = 0;
      }
      if (e.type === 'sold') {this.effect('crate_nails',.7,{delay:.42});
        this.effect('gavel', 1);
        this.effect('gavel', 0.8, { delay: 0.22 });
        if (e.player === human) this.effect('coins', 0.8, { delay: 0.4 });
      }
      if (e.type === 'unsold') this.effect('crowd_laugh', 0.5);
      if (e.type === 'open') {
        this.effect('crate_burst', 0.8);
        if (e.value >= 300) this.effect('crowd_gasp', 0.8, { delay: 0.1 });
        if (e.value <= 30) this.effect('crowd_laugh', 0.8, { delay: 0.2 });
        if (state.sale?.winner === human) this.effect(e.value >= state.sale.price ? 'profit' : 'loss', 0.7, { delay: 0.15 });
      }
      if (e.type === 'whisper' && (e.player === human || e.to === human)) this.effect('whisper', 0.7);
      if (!('player' in e)) continue;
      const pan = Math.max(-0.7, Math.min(0.7, (e.player / Math.max(1, state.players.length - 1)) * 1.4 - 0.7));
      if (e.type === 'up') this.effect('paddle_up', e.player === human ? 0.7 : 0.3, { pan });
      if (e.type === 'down') this.effect('paddle_down', e.player === human ? 0.8 : 0.45, { pan });
      if (e.type === 'duck' && e.player === human) this.effect('whoosh_light', 0.5);
      if (e.type === 'throw') this.effect('boot_throw', 0.8, { pan });
      if (e.type === 'hit') this.effect('boot_hit', e.to === human ? 1 : 0.7, { pan });
      if (e.type === 'miss') this.effect('boot_miss', 0.7, { pan });
    }
    // Im wyższa cena, tym szybciej i wyżej stuka licznik.
    if (state.phase !== 'bid' || inGrace(state) || state.tick < this.tickAt) return;
    this.tickAt = state.tick + Math.max(4, 14 - state.price / 40);
    this.effect('price_tick', 0.45, { rate: 0.8 + Math.min(1.2, state.price / 500) });
  }
}
