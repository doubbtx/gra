import { Synth } from '../../ui/synth.ts';
import { THINGS } from '../data/things.ts';
import { dealNow, offersOf, placesOf, scoopOf } from '../sim/auction.ts';
import type { AuctionState, GameEvent } from '../sim/types.ts';

/** Dźwięki Przetargu. Słychać tylko te skrzynie, które gracz ma przed sobą. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_depot';
  protected override readonly music = 'music_table';

  onEvents(events: readonly GameEvent[], human: number, state: AuctionState): void {
    const row = [...offersOf(state, human), human];
    const side = (seller: number) => (row.indexOf(seller) / Math.max(1, row.length - 1)) * 1.2 - 0.6;
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'pack') {
        this.effect('crate_drop', 0.7);
        if (e.round) this.effect('jingle_round', 0.4, { delay: 0.15 });
      }
      if (e.type === 'choose' && e.player === human) this.effect('paddle_down', 0.5);
      if (e.type === 'bribe' && e.player === human) this.effect('whisper', 0.8);
      if (e.type === 'ready') this.effect('crate_nails', e.player === human ? 0.9 : 0.15);
      if (e.type === 'look') this.effect('gavel', 0.45);
      if (e.type === 'check' && e.player === human) {
        this.effect('paddle_down', 0.7, { pan: side(row[e.side]!) });
        this.effect(e.fits ? 'price_tick' : 'crowd_gasp', e.fits ? 0.7 : 0.4, { delay: 0.16, rate: e.fits ? 1.5 : 1 });
      }
      if (e.type === 'start') this.effect('gavel', 0.8);
      if (e.type === 'raise' && row.includes(e.seller)) {
        const mine = e.player === human;
        const pan = side(e.seller);
        this.effect('paddle_up', mine ? 0.8 : 0.4, { pan });
        // Im wyższa cena, tym wyżej stuka licznik.
        this.effect('price_tick', mine ? 0.5 : 0.3, { pan, delay: 0.05, rate: 0.8 + Math.min(1.2, e.price / 500) });
        if (e.seller === human) this.effect('coins', 0.25, { delay: 0.08 });
      }
      if (e.type === 'going' && row.includes(e.seller)) this.effect('gavel', e.left > 1 ? 0.25 : 0.4, { pan: side(e.seller) });
      if (e.type === 'sold' && row.includes(e.seller)) {
        this.effect('gavel', 0.9, { pan: side(e.seller) });
        if (e.seller === human) this.effect('coins', 0.8, { delay: 0.25 });
      }
      if (e.type === 'unsold' && row.includes(e.seller)) this.effect('crowd_laugh', 0.4, { pan: side(e.seller) });
      if (e.type === 'show') {
        this.effect('crate_burst', 0.9);
        const scoop = scoopOf(state);
        if (scoop >= 0) this.effect(dealNow(state, scoop).price > THINGS[dealNow(state, scoop).item]!.value ? 'crowd_laugh' : 'crowd_gasp', 0.7, { delay: 0.25 });
        const gain = state.players.reduce((sum, { deal }) => sum + (deal.leader === human ? THINGS[deal.item]!.value - deal.price : 0), 0);
        if (gain) this.effect(gain > 0 ? 'profit' : 'loss', 0.7, { delay: 0.5 });
      }
      if (e.type === 'duck' && e.player === human) this.effect('whoosh_light', 0.5);
      if (e.type === 'throw') this.effect('boot_throw', e.player === human || e.to === human ? 0.9 : 0.35);
      if (e.type === 'hit') this.effect('boot_hit', e.player === human || e.to === human ? 1 : 0.4);
      if (e.type === 'miss') this.effect('boot_miss', e.player === human || e.to === human ? 0.8 : 0.3);
    }
  }
}
