import { Synth } from '../../ui/synth.ts';
import { BALLROOM } from '../data/hall.ts';
import type { GameEvent } from '../sim/types.ts';

/** Dźwięki Zamiany. `pan` mówi, z której strony sali słychać dane ciało. */
export class Sound extends Synth {
  onEvents(events: readonly GameEvent[], human: number, myBody: number, pan: (body: number) => number): void {
    for (const e of events) {
      if (e.type === 'go') this.fanfare([392, 523, 659, 784], 0.09);
      if (e.type === 'over') this.fanfare([784, 659, 784, 1047], 0.14);
      if (e.type === 'swing') this.whoosh(e.body === myBody ? 0.5 : 0.12, pan(e.body));
      if (e.type === 'dash') this.whoosh(e.body === myBody ? 0.8 : 0.2, pan(e.body));
      if (e.type === 'throw') this.whoosh(e.body === myBody ? 0.9 : 0.4, pan(e.body));
      // Krzesło skrobie nogami po parkiecie.
      if (e.type === 'lift' && e.body === myBody) this.hiss({ time: 0.12, volume: 0.35, from: 900, to: 1500, filter: 'bandpass', sharp: 3, attack: 0.02 });
      if (e.type === 'heal' && e.body === myBody) this.tone({ from: 660, to: 880, time: 0.12, type: 'sine', volume: 0.16 });
      if (e.type === 'hit') {
        const near = e.player === human || e.victim === human ? 1 : 0.35;
        this.thud(near, pan(e.body));
        // Plaśnięcie rękawicy. Bez niego uderzenie brzmi jak spadający worek.
        this.hiss({ time: 0.05, volume: near * 0.5, from: 2600, to: 900, filter: 'bandpass', sharp: 0.9, pan: pan(e.body) });
      }
      if (e.type === 'block') this.bonk(e.player === human || e.body === myBody ? 0.55 : 0.12, pan(e.body));
      if (e.type === 'crash') this.crash((e.x / BALLROOM.width) * 1.4 - 0.7);
      if (e.type === 'knockout') {
        const near = e.player === human || e.victim === human ? 0.9 : 0.35;
        this.bonk(near, pan(e.body));
        // Ciało ląduje na parkiecie chwilę po ciosie.
        this.tone({ from: 95, to: 38, time: 0.24, type: 'sine', volume: near, delay: 0.23, pan: pan(e.body), wet: 0.3 });
        this.hiss({ time: 0.16, volume: near * 0.8, from: 420, to: 120, delay: 0.23, pan: pan(e.body), wet: 0.3 });
        if (e.player === human && e.victim !== human) for (const [i, from] of [659, 880].entries()) this.tone({ from, time: 0.14, type: 'sine', volume: 0.3, delay: 0.12 + i * 0.09 });
      }
      if (e.type === 'swap') {
        // Czapki lecą w górę, a lądują miękko na głowach.
        this.hiss({ time: 0.9, volume: 0.5, from: 300, to: 2200, filter: 'bandpass', sharp: 1.2, attack: 0.35, wet: 0.35 });
        this.tone({ from: 260, to: 780, time: 0.6, type: 'sine', volume: 0.35, wet: 0.35 });
        this.hiss({ time: 0.12, volume: 0.8, from: 520, to: 160, delay: 0.94 });
        this.tone({ from: 660, to: 330, time: 0.3, type: 'sine', volume: 0.35, delay: 0.94, wet: 0.3 });
      }
    }
  }

  /** Krzesło rozpada się na klepki. */
  private crash(pan: number): void {
    this.hiss({ time: 0.09, volume: 0.6, from: 1900, to: 500, pan, wet: 0.25 });
    for (let i = 0; i < 5; i++) this.hiss({ time: 0.045, volume: 0.45 - i * 0.07, from: 700 + Math.random() * 900, filter: 'bandpass', sharp: 7, delay: 0.03 + i * 0.05 + Math.random() * 0.03, pan, wet: 0.2 });
  }

  tick(last: boolean): void {
    this.tone({ from: last ? 880 : 587, time: 0.1, type: 'triangle', volume: 0.35 });
  }
}
