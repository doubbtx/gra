import { Synth } from '../../ui/synth.ts';
import type { GameEvent } from '../sim/types.ts';

/** Dźwięki Zamiany. `pan` mówi, z której strony sali słychać dane ciało. */
export class Sound extends Synth {
  onEvents(events: readonly GameEvent[], human: number, myBody: number, pan: (body: number) => number): void {
    for (const e of events) {
      if (e.type === 'go') this.fanfare([392, 523, 659, 784], 0.09);
      if (e.type === 'over') this.fanfare([784, 659, 784, 1047], 0.14);
      if (e.type === 'swing' && e.body === myBody) this.burst(0.07, 0.35, 1500);
      if (e.type === 'dash' && e.body === myBody) this.burst(0.16, 0.45, 900);
      if (e.type === 'lift' && e.body === myBody) this.tone({ from: 300, to: 420, time: 0.08, type: 'square', volume: 0.25 });
      if (e.type === 'heal' && e.body === myBody) this.tone({ from: 660, to: 880, time: 0.1, volume: 0.3 });
      if (e.type === 'hit') {
        const near = e.player === human || e.victim === human ? 1 : 0.35;
        this.burst(0.1, near * 0.9, e.chair ? 2200 : 700, pan(e.body));
        this.tone({ from: e.victim === human ? 240 : 170, to: 60, time: 0.12, type: 'square', volume: near * 0.4, pan: pan(e.body) });
      }
      if (e.type === 'crash') for (let i = 0; i < 3; i++) this.tone({ from: 700 - i * 150, to: 200, time: 0.07, type: 'square', volume: 0.14, delay: i * 0.04 });
      if (e.type === 'knockout') {
        const near = e.player === human || e.victim === human ? 0.8 : 0.3;
        this.tone({ from: e.victim === human ? 500 : 900, to: e.victim === human ? 90 : 300, time: 0.45, type: 'sine', volume: near, pan: pan(e.body) });
        if (e.player === human && e.victim !== human) for (const [i, from] of [659, 880].entries()) this.tone({ from, time: 0.12, volume: 0.5, delay: 0.1 + i * 0.08 });
      }
      if (e.type === 'swap') {
        // Czapki lecą w górę, a lądują na innym dźwięku.
        this.tone({ from: 260, to: 1100, time: 0.55, type: 'sine', volume: 0.7 });
        this.burst(0.4, 0.4, 3000);
        this.tone({ from: 1100, to: 330, time: 0.35, type: 'sine', volume: 0.6, delay: 0.6 });
      }
    }
  }

  tick(last: boolean): void {
    this.tone({ from: last ? 880 : 587, time: 0.09, type: 'square', volume: 0.3 });
  }
}
