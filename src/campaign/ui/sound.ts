import { Synth } from '../../ui/synth.ts';
import type { CampaignEvent } from '../sim/types.ts';

/** Dźwięki makiety: figurki, płotki i skrzynie na drewnianym stole. */
export class MapSound extends Synth {
  onEvent(type: CampaignEvent['type'], mine: boolean): void {
    const v = mine ? 1 : 0.6;
    if (type === 'take') this.thud(0.45 * v);
    if (type === 'breach') {
      // Pękające sztachety.
      for (let i = 0; i < 3; i++) this.hiss({ time: 0.05, volume: 0.5 * v, from: 1900 - i * 350, filter: 'bandpass', sharp: 2.5, delay: i * 0.055 });
      this.thud(0.35 * v);
    }
    if (type === 'blocked') this.bonk(0.6 * v);
    if (type === 'trapped') {
      this.hiss({ time: 0.04, volume: 0.6 * v, from: 3200, filter: 'bandpass', sharp: 4 });
      this.tone({ from: 240, to: 60, time: 0.35, type: 'sine', volume: 0.45 * v, delay: 0.05 });
    }
    if (type === 'item' || type === 'crate') this.tone({ from: 392, to: 588, time: 0.14, volume: 0.25 });
    if (type === 'over') this.fanfare([523, 659, 784, 1047], 0.13);
  }

  /** Jedno stuknięcie bębna przy losowaniu minigry. */
  reel(last: boolean): void {
    if (last) this.fanfare([523, 784], 0.1);
    else this.tone({ from: 880, to: 700, time: 0.03, type: 'square', volume: 0.08 });
  }

  /** Klik w prowincję albo przycisk. */
  tap(): void {
    this.tone({ from: 620, to: 480, time: 0.04, volume: 0.2 });
  }
}
