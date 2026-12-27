import { Synth } from '../../ui/synth.ts';
import { inGrace, placesOf } from '../sim/auction.ts';
import type { AuctionState, GameEvent } from '../sim/types.ts';

/** Dźwięki Przetargu: młotek, rosnąca cena i buty. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_store';
  private tickAt = 0;

  onEvents(events: readonly GameEvent[], human: number, state: AuctionState): void {
    for (const e of events) {
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'show') {
        this.effect('crate_drop', 0.8);
        this.effect('jingle_round', 0.4, { delay: 0.15 });
      }
      if (e.type === 'start') {
        this.effect('hammer_slam', 0.7);
        this.tickAt = 0;
      }
      if (e.type === 'sold') {
        this.effect('hammer_slam', 1);
        this.effect('hammer_slam', 0.8, { delay: 0.22 });
        if (e.player === human) this.effect('coins', 0.8, { delay: 0.4 });
      }
      if (e.type === 'unsold') this.effect('crowd_laugh', 0.5);
      if (e.type === 'open') {
        this.effect('crate_steal', 0.8);
        if (e.value >= 300) this.effect('crowd_gasp', 0.8, { delay: 0.1 });
        if (e.value <= 30) this.effect('crowd_laugh', 0.8, { delay: 0.2 });
        if (state.sale?.winner === human) this.effect(e.value >= state.sale.price ? 'exam_right' : 'exam_wrong', 0.7, { delay: 0.15 });
      }
      if (e.type === 'whisper' && (e.player === human || e.to === human)) this.effect('breath_out', 0.7, { rate: 1.3 });
      if (!('player' in e)) continue;
      const pan = Math.max(-0.7, Math.min(0.7, (e.player / Math.max(1, state.players.length - 1)) * 1.4 - 0.7));
      if (e.type === 'up') this.effect('paper_pull', e.player === human ? 0.7 : 0.3, { pan });
      if (e.type === 'down') this.effect('exam_card', e.player === human ? 0.8 : 0.45, { pan, rate: 0.8 });
      if (e.type === 'duck' && e.player === human) this.effect('whoosh_light', 0.5);
      if (e.type === 'throw') this.effect('hat_throw', 0.8, { pan });
      if (e.type === 'hit') this.effect('helmet_bonk', e.to === human ? 1 : 0.7, { pan });
      if (e.type === 'miss') this.effect('hat_miss', 0.6, { pan });
    }
    // Im wyższa cena, tym szybciej i wyżej stuka licznik.
    if (state.phase !== 'bid' || inGrace(state) || state.tick < this.tickAt) return;
    this.tickAt = state.tick + Math.max(4, 14 - state.price / 40);
    this.effect('tick', 0.45, { rate: 0.8 + Math.min(1.2, state.price / 500) });
  }
}
