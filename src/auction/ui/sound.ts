import { Synth } from '../../ui/synth.ts';
import { kindOf } from '../data/things.ts';
import { crateOf, onTable, placesOf } from '../sim/auction.ts';
import type { AuctionState, GameEvent } from '../sim/types.ts';

/** Dźwięki Przetargu. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_depot';
  protected override readonly music = 'music_table';

  onEvents(events: readonly GameEvent[], human: number, state: AuctionState): void {
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'pack') {
        this.effect('crate_drop', 0.7);
        if (e.round) this.effect('jingle_round', 0.4, { delay: 0.15 });
      }
      const ours = 'player' in e && crateOf(state, human).owners.includes(e.player);
      if (e.type === 'put' && ours) this.effect('crate_pick', e.player === human ? 0.6 : 0.3);
      if (e.type === 'take' && ours) this.effect('paddle_down', e.player === human ? 0.5 : 0.25);
      if (e.type === 'ready') this.effect('crate_nails', e.player === human ? 0.9 : 0.15);
      if (e.type === 'lot') {
        this.effect('crate_drop', 0.9, { delay: 0.4 });
        this.effect('gavel', 0.5, { delay: 0.75 });
      }
      if (e.type === 'reveal') {
        const kind = kindOf(e.item);
        const calm = state.phase === 'spill';
        this.effect(e.slot ? 'whoosh_light' : 'crate_burst', e.slot ? 0.4 : 0.6);
        this.effect('body_thud', 0.4, { delay: 0.4, rate: kind === 2 ? 1.2 : 0.95 });
        if (kind === 0) this.effect('crowd_gasp', calm ? 0.35 : 0.7, { delay: 0.3 });
        if (kind === 3) this.effect('crowd_laugh', calm ? 0.3 : 0.6, { delay: 0.35 });
        // Kto prowadzi, ten słyszy, czy właśnie zyskał, czy wpadł.
        if (state.leader === human && (kind === 0 || kind === 3)) this.effect(kind ? 'cue_minus' : 'cue_point', 0.55, { delay: 0.4 });
      }
      if (e.type === 'raise') {
        const mine = e.player === human;
        this.effect('paddle_up', mine ? 0.8 : 0.45);
        // Im wyższa cena, tym wyżej stuka licznik.
        this.effect('price_tick', mine ? 0.6 : 0.4, { delay: 0.05, rate: 0.8 + Math.min(1.2, e.price / 1000) });
        if (e.big) this.effect('coins', mine ? 0.5 : 0.3, { delay: 0.06 });
      }
      if (e.type === 'late' && e.player === human) this.effect('dial_click', 0.5, { rate: 0.7 });
      if (e.type === 'going') this.effect('gavel', e.left > 1 ? 0.35 : 0.55);
      if (e.type === 'sold') this.effect('gavel', 1);
      if (e.type === 'unsold') this.effect('crowd_laugh', 0.5);
      if (e.type === 'count') {
        const gain = e.worth - e.price;
        if (onTable(state).owners.includes(human)) this.effect('coins', 0.8);
        if (e.buyer < 0) continue;
        if (e.buyer === human) this.effect(gain >= 0 ? 'profit' : 'loss', 0.8);
        this.effect(gain >= 0 ? 'crowd_cheer' : 'crowd_laugh', Math.min(0.7, 0.25 + Math.abs(gain) / 900), { delay: 0.1 });
      }
      if (e.type === 'duck' && e.player === human) this.effect('whoosh_light', 0.5);
      if (e.type === 'throw') this.effect('boot_throw', e.player === human || e.to === human ? 0.9 : 0.45);
      if (e.type === 'hit') this.effect('boot_hit', e.player === human || e.to === human ? 1 : 0.6);
      if (e.type === 'miss') this.effect('boot_miss', e.player === human || e.to === human ? 0.8 : 0.4);
    }
  }
}
