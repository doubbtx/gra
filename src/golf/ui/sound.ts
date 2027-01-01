import { Synth } from '../../ui/synth.ts';
import { placesOf, type Golf, type Event } from '../sim/golf.ts';
export class Sound extends Synth {
  protected override readonly scene = 'amb_meadow';
  onEvents(events: readonly Event[], human: number, state: Golf) {
    for (const e of events) {
      const mine = e.player === human || e.victim === human;
      const volume = mine ? 0.8 : 0.14;
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'fire' || e.type === 'blast') this.effect('cannon', volume);
      if (e.type === 'mine') this.effect('mine_blast', volume);
      // Gwizd pocisku ma słyszeć każdy, kto właśnie leci.
      if (e.type === 'shell') this.effect('shell_whistle', mine || state.players[human]?.flying ? 0.6 : 0.2);
      if (e.type === 'umbrella') this.effect('chute_open', mine ? 0.5 : 0.08);
      if (e.type === 'cup') this.effect('crowd_cheer', volume);
      if (e.type === 'land' || e.type === 'mud' || e.type === 'wall' || e.type === 'roof' || e.type === 'gate' || e.type === 'sail' || e.type === 'train' || e.type === 'crash')
        this.effect('body_thud', volume);
      if (e.type === 'out') this.effect('body_fall', volume);
      if (e.type === 'cow') this.effect('cow', volume);
      if (e.type === 'ice' && mine) this.effect('ice_slip', 0.5);
      if (e.type === 'flip' || e.type === 'hay') this.effect('gun_spring_fly', volume);
      if (e.type === 'shift') this.effect('shift_bell', 0.32);
      if (e.type === 'hurry') this.effect('cheeky_whistle', 0.6);
    }
  }
}
