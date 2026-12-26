import { Synth } from '../../ui/synth.ts';
import type { CampaignEvent } from '../sim/types.ts';

/** Dźwięki makiety: figurki, płotki i skrzynie na drewnianym stole. */
export class MapSound extends Synth {
  protected override readonly scene = 'amb_map';
  protected override readonly music = 'music_menu';

  onEvent(type: CampaignEvent['type'], mine: boolean): void {
    const v = mine ? 1 : 0.6;
    if (type === 'take' && !this.effect('map_take', 0.8 * v)) this.clunk(0.45 * v);
    if (type === 'breach' && !this.effect('map_fence', 0.9 * v)) {
      // Pękające sztachety.
      for (let i = 0; i < 3; i++) this.hiss({ time: 0.05, volume: 0.5 * v, from: 1900 - i * 350, filter: 'bandpass', sharp: 2.5, delay: i * 0.055 });
      this.clunk(0.35 * v);
    }
    if (type === 'blocked' && !this.effect('map_block', 0.8 * v)) this.bonk(0.6 * v);
    if (type === 'trapped' && !this.effect('map_trap', 0.9 * v)) {
      this.hiss({ time: 0.04, volume: 0.6 * v, from: 3200, filter: 'bandpass', sharp: 4 });
      this.tone({ from: 240, to: 60, time: 0.35, type: 'sine', volume: 0.45 * v, delay: 0.05 });
    }
    if ((type === 'item' || type === 'crate') && !this.effect('map_item', 0.8)) this.tone({ from: 392, to: 588, time: 0.14, volume: 0.25 });
    if (type === 'over' && !this.effect('jingle_win', 0.8, { wet: 0.2 })) this.fanfare([523, 659, 784, 1047], 0.13);
  }

  /** Marsz na apel z medalami. Gra raz i cichnie, a w menu wraca zwykła muzyka. */
  parade(): void {
    this.play('music_results', false);
  }

  /** Werbel, który kończy się za `seconds`, w chwili ogłoszenia złotego medalu. */
  roll(seconds: number): void {
    this.effect('drum_roll', 0.6, { ends: seconds });
  }

  /** Podnosi się żaluzja sklepu. */
  open(): void {
    this.effect('shop_open', 0.6);
  }

  /** Zapłacone. */
  pay(): void {
    if (!this.effect('coins', 0.9)) this.tap();
  }

  /** Medal wbity w mundur. Złoty dzwoni. */
  medal(gold: boolean): void {
    if (this.effect(gold ? 'medal_gold' : 'medal', 0.9)) return;
    this.clunk(gold ? 0.5 : 0.35);
    this.tone({ from: gold ? 1760 : 940, to: gold ? 1740 : 880, time: gold ? 0.5 : 0.09, type: 'sine', volume: gold ? 0.22 : 0.16, delay: 0.05 });
    if (gold) this.fanfare([659, 784, 1047], 0.09);
  }

  /** Jedno stuknięcie bębna przy losowaniu minigry. */
  reel(last: boolean): void {
    if (this.effect(last ? 'reel_stop' : 'reel_tick', last ? 0.9 : 0.6)) return;
    if (last) this.fanfare([523, 784], 0.1);
    else this.tone({ from: 880, to: 700, time: 0.03, type: 'square', volume: 0.08 });
  }

  /** Klik w prowincję albo przycisk. */
  tap(): void {
    if (!this.effect('ui_tap', 0.8)) this.tone({ from: 620, to: 480, time: 0.04, volume: 0.2 });
  }
}
