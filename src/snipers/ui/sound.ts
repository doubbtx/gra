import { Synth } from '../../ui/synth.ts';
import type { Effect } from '../../ui/effects.ts';
import type { Kind } from '../data/rules.ts';
import { placesOf } from '../sim/snipers.ts';
import type { GameEvent, SniperState } from '../sim/types.ts';

const HITS: Record<Kind, Effect> = { pot: 'target_pot', gnome: 'target_gnome', plate: 'target_steel', dummy: 'target_dummy', board: 'target_dummy', gold: 'target_gold', barrel: 'target_steel', bell: 'cow_bell' };

/** Dźwięki Zawodów snajperskich. */
export class Sound extends Synth {
  protected override readonly scene = 'amb_meadow';

  /** `side` mówi, z której strony ekranu słychać miejsce na łące. */
  onEvents(events: readonly GameEvent[], human: number, state: SniperState, side: (x: number, y: number) => number): void {
    for (const e of events) {
      if (e.type === 'go') this.opening();
      if (e.type === 'over') this.finale(placesOf(state)[human]!, state.players.length);
      if (e.type === 'shot') {
        const pan = Math.max(-0.8, Math.min(0.8, (e.player - human) * 0.3));
        if (e.player === human) {
          this.effect('sniper_shot', 0.95, { wet: 0.1 });
          this.effect('sniper_bolt', 0.5, { delay: 0.45, wet: 0.05 });
        } else this.effect('sniper_shot_far', 0.35, { pan, wet: 0.2 });
      }
      if (e.type === 'hold' && e.player === human) this.effect(e.on ? 'breath_hold' : 'breath_out', 0.3, { wet: 0 });
      if (e.type === 'hit') this.knock(e.kind, e.player === human, side(e.x, e.y));
      if (e.type === 'ground' && e.player === human) this.hiss({ time: 0.12, volume: 0.2, from: 700, to: 200, pan: side(e.x, e.y), wet: 0.25 });
      if (e.type === 'smoke') this.effect('smoke_barrel', 0.6, { wet: 0.2 });
      if (e.type === 'cows' && e.by !== human) for (const delay of [1.8, 4.6]) this.effect('cow', 0.45, { delay, wet: 0.2 });
      if (e.type === 'cow' && e.player === human) this.effect('cow', 0.8, { wet: 0.2 });
      if (e.type === 'gold') for (const [i, from] of [784, 988, 1175].entries()) this.tone({ from, time: 0.3, type: 'sine', volume: 0.2, delay: i * 0.09, wet: 0.4 });
      if (e.type === 'wind') this.effect('wind_gust', 0.35, { wet: 0.1 });
    }
  }

  private knock(kind: Kind, mine: boolean, pan: number): void {
    this.effect(HITS[kind], mine || kind === 'bell' ? 0.75 : 0.24, { pan, wet: 0.2 });
    // Własne trafienie ma być słychać zawsze, nawet z siedmiuset metrów.
    if (mine) for (const [i, from] of [880, 1175].entries()) this.tone({ from, time: 0.13, type: 'sine', volume: 0.24, delay: 0.08 + i * 0.07 });
  }
}
