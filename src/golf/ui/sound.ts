import { Synth } from '../../ui/synth.ts';
import { placesOf, type Golf, type Event } from '../sim/golf.ts';
export class Sound extends Synth {
  protected override readonly scene = 'amb_meadow';
  onEvents(events: readonly Event[], human: number, state: Golf) {
    for (const e of events) {
      const volume = e.player === human || e.victim === human ? 0.8 : 0.14;
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'fire' || e.type === 'mine' || e.type === 'blast') this.effect('cannon', volume);
      if (e.type === 'cup') this.effect('crowd_cheer', volume);
      if (e.type === 'crash' || e.type === 'land' || e.type === 'mud' || e.type === 'wall' || e.type === 'gate' || e.type === 'sail' || e.type === 'train')
        this.effect('body_thud', volume);
      if (e.type === 'cow') this.effect('cow_bell', volume);
      if (e.type === 'flip' || e.type === 'hay') this.effect('gun_spring_fly', volume);
      if (e.type === 'shift') this.effect('shift_bell', 0.32);
    }
  }
}
