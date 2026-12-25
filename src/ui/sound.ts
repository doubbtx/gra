import type { GameEvent, MatchState } from '../sim/types.ts';
import { Synth } from './synth.ts';

/** Dźwięki Jednego naboju. */
export class Sound extends Synth {
  /** Własne zdarzenia słychać wyraźnie, cudze ciszej, im dalej. */
  onEvents(events: readonly GameEvent[], state: MatchState, human: number, yaw: number): void {
    const me = state.players[human]!;
    const near = (x: number, y: number) => {
      const d = Math.hypot(x - me.x, y - me.y);
      return Math.max(0.12, 0.6 - d / 1600);
    };
    const side = (x: number, y: number) => {
      const d = Math.max(60, Math.hypot(x - me.x, y - me.y));
      return (-(x - me.x) * Math.sin(yaw) + (y - me.y) * Math.cos(yaw)) / d;
    };
    for (const e of events) {
      if (e.type === 'start') this.fanfare([392, 523, 659, 784], 0.09);
      if (e.type === 'over') this.fanfare([784, 659, 784, 1047], 0.14);
      if (e.type === 'click' && e.player === human) this.tone({ from: 900, to: 500, time: 0.05, type: 'square', volume: 0.25 });
      if (e.type === 'shot') {
        const v = e.player === human ? 1 : near(e.x, e.y);
        const pan = e.player === human ? 0 : side(e.x, e.y);
        this.burst(0.16, v, 2600, pan);
        this.tone({ from: 190, to: 50, time: 0.14, volume: v, pan });
      }
      if (e.type === 'bounce') this.tone({ from: 1500 + Math.random() * 500, to: 900, time: 0.09, volume: near(e.x, e.y) * 0.6, pan: side(e.x, e.y) });
      if (e.type === 'tackle') {
        const v = e.player === human || e.victim === human ? 1 : near(e.x, e.y);
        this.burst(0.12, v * 0.8, 700, side(e.x, e.y));
        this.tone({ from: 140, to: 60, time: 0.12, type: 'square', volume: v * 0.4, pan: side(e.x, e.y) });
      }
      if (e.type === 'hit') {
        const v = e.shooter === human || e.victim === human ? 0.8 : near(e.x, e.y) * 0.6;
        // Trafiony generał odlatuje z gwizdem.
        this.tone({ from: e.victim === human ? 700 : 380, to: e.victim === human ? 120 : 1500, time: 0.5, type: 'sine', volume: v });
        this.burst(0.08, v, 1800);
      }
      if (e.type === 'knock') {
        const v = e.shooter === human || e.victim === human ? 0.7 : near(e.x, e.y) * 0.5;
        for (let i = 0; i < 3; i++) this.tone({ from: 900 - i * 160, to: 500, time: 0.09, volume: v, delay: i * 0.05, pan: side(e.x, e.y) });
      }
      if (e.type === 'bullet' && e.player === human) {
        this.tone({ from: 520, time: 0.04, type: 'square', volume: 0.3 });
        this.tone({ from: 780, time: 0.06, type: 'square', volume: 0.3, delay: 0.06 });
      }
      if (e.type === 'hat' && e.player === human) {
        const step = Math.min(12, me.hats.length);
        this.tone({ from: 440 * 2 ** (step / 12), to: 660 * 2 ** (step / 12), time: 0.14, volume: 0.6 });
      }
      if (e.type === 'charge' && e.player === human) this.burst(0.18, 0.5, 1200);
    }
  }

  tick(last: boolean): void {
    this.tone({ from: last ? 880 : 587, time: 0.09, type: 'square', volume: 0.3 });
  }
}
